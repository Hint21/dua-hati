// Audit menyeluruh mesin permainan Dua Hati: 9 game x 9 tema x 2 level.
// Tidak menguji DOM; fokus pada dead-end, giliran, skor, privasi, dan validasi aksi.
// Jalankan: node test/audit.cjs
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');

const sb = {};
sb.window = sb;
vm.createContext(sb);
const FILES = ['content/themes.js', 'content/manis.js', 'content/kenalan.js', 'content/deep.js', 'content/kenangan.js',
  'content/masadepan.js', 'content/lucu.js', 'content/romantis.js', 'content/harian.js', 'engine.js'];
for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });

const E = sb.DuaEngine, CONTENT = sb.DUA_CONTENT, THEMES = sb.DUA_THEMES.map(t => t.id);
// Sweep mesin kartu (fase prompt/quiz/pick/mem). 10 game plugin kreatif
// diuji terpisah di test/games.creative.test.cjs karena punya fase sendiri.
const CARD_IDS = ['quiz', 'truth', 'rather', 'this', 'likely', 'memory', 'mission', 'spicy', 'story'];
const GAMES = Object.keys(sb.DUA_GAMES).filter(id => CARD_IDS.indexOf(id) !== -1);
const DEAL = E.DEAL;

let pass = 0, fail = 0;
const failures = [];
function ok(cond, msg) { if (cond) pass++; else { fail++; failures.push(msg); console.log('FAIL', msg); } }

// Sesi ringan dengan timer palsu supaya lock memory bisa dikendalikan.
function mk(opts = {}) {
  const timers = [];
  const s = E.createSession({
    mode: opts.mode || 'local', names: opts.names || ['Ayu', 'Bima'], scores: opts.scores || [0, 0], rounds: 0, hist: [],
    theme: opts.theme || 'mix', lvl: opts.lvl || 'ringan',
    rng: opts.rng || Math.random,
    timeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
  });
  return { s, timers };
}

const actorOf = st => {
  switch (st.phase) {
    case 'quizGuess': case 'quizReveal': return 1 - st.turn;
    case 'reveal': case 'end': case 'menu': return 0;
    default: return st.turn;
  }
};

function poolOf(game, theme, lvl) {
  const k = lvl === 'berani' ? 'b' : 'r';
  if (theme === 'mix') return Object.keys(CONTENT).reduce((a, id) => a.concat((CONTENT[id][game] && CONTENT[id][game][k]) || []), []);
  return CONTENT[theme][game][k];
}

// Satu langkah permainan; mengembalikan nama aksi yang dipakai.
function step(s, opt) {
  const st = s.s, p = actorOf(st);
  if (st.phase === 'prompt') return (s.act(p, 'done').ok ? 'done' : 'REJECTED');
  if (st.phase === 'quizAnswer') return (s.act(p, 'answer', opt.secret || 'jawaban-' + st.i).ok ? 'answer' : 'REJECTED');
  if (st.phase === 'quizGuess') return (s.act(p, 'reveal').ok ? 'reveal' : 'REJECTED');
  if (st.phase === 'quizReveal') return (s.act(p, opt.correct === false ? 'wrong' : 'correct').ok ? 'judge' : 'REJECTED');
  if (st.phase === 'pick') {
    const undecided = [0, 1].filter(k => st.picks[k] === null);
    if (!undecided.length) return (s.act(0, 'next').ok ? 'next' : 'REJECTED');
    const who = undecided[0];
    const v = opt.beda ? (who === 0 ? 0 : 1) : 0;
    return (s.act(who, 'pick', v).ok ? 'pick' : 'REJECTED');
  }
  if (st.phase === 'reveal') return (s.act(0, 'next').ok ? 'next' : 'REJECTED');
  if (st.phase === 'mem') {
    const mem = st.mem;
    for (let a = 0; a < mem.vals.length; a++) {
      if (mem.st[a] !== 0) continue;
      for (let b = a + 1; b < mem.vals.length; b++) {
        if (mem.st[b] === 0 && mem.vals[b] === mem.vals[a]) {
          if (!s.act(p, 'flip', a).ok) return 'REJECTED';
          if (!s.act(p, 'flip', b).ok) return 'REJECTED';
          return 'flip';
        }
      }
    }
    return 'NO_PAIR';
  }
  if (st.phase === 'end') return (s.act(0, 'again').ok ? 'again' : 'REJECTED');
  return 'UNKNOWN_PHASE';
}

// Pastikan pemain yang berhak selalu punya aksi yang bisa dipakai (tidak dead-end).
function noDeadEnd(s, label) {
  const st = s.s;
  if (st.phase === 'mem' && st.mem.lock) {
    ok(s.timers.length > 0, label + ': memory lock punya timer penutup (tidak dead-end)');
    return;
  }
  if (st.phase === 'pick') {
    const undecided = [0, 1].filter(k => st.picks[k] === null);
    if (undecided.length) ok(s.viewFor(undecided[0]).choices.length === 2, label + ': pick memberi 2 pilihan ke pemain yang belum memilih');
    else ok(s.viewFor(0).choices.length > 0, label + ': pick selesai memberi tombol Lanjut ke host');
    return;
  }
  const p = actorOf(st);
  const v = s.viewFor(p);
  if (v.kind === 'choices') ok(v.choices.length > 0, label + ': ' + st.phase + ' punya minimal 1 tombol untuk pemain giliran');
  else if (v.kind === 'input') ok(v.choices.length > 0, label + ': quizAnswer punya tombol kunci jawaban');
  else if (v.kind === 'memory') ok(v.canFlip === true, label + ': memory, pemain giliran bisa membuka kartu');
  else ok(false, label + ': ' + st.phase + ' tidak memberi aksi ke pemain yang berhak (kind=' + v.kind + ')');
}

// --- 1. Sapuan penuh: semua tema x game x level bisa diselesaikan ---
const phasesSeen = {};
const variety = [];
for (const theme of THEMES) {
  for (const game of GAMES) {
    for (const lvl of ['ringan', 'berani']) {
      const label = theme + '/' + game + '/' + lvl;
      const { s, timers } = mk({ theme, lvl });
      const start = s.act(0, 'start', game);
      ok(start.ok, label + ': game bisa dimulai');
      if (!start.ok) continue;

      const st = s.s;
      if (game !== 'memory') {
        const pool = poolOf(game, theme, lvl);
        ok(st.deck.length === Math.min(DEAL, pool.length), label + ': deck ' + Math.min(DEAL, pool.length) + ' kartu (ada ' + st.deck.length + ')');
        ok(new Set(st.deck).size === st.deck.length, label + ': deck tanpa duplikat');
        ok(st.deck.every(c => pool.indexOf(c) !== -1), label + ': semua kartu dari pool tema+level');
        ok(st.deck.every(c => typeof c === 'string' && c.trim().length > 0), label + ': tidak ada kartu kosong');
        variety.push({ theme, game, lvl, pool: pool.length, deck: st.deck.length });
      } else {
        ok(st.phase === 'mem' && st.mem.vals.length === 16, label + ': memory 16 kartu');
        ok(new Set(st.mem.vals).size === 8, label + ': memory 8 pasangan unik');
      }

      const startTurn = st.turn;
      let steps = 0;
      while (st.phase !== 'end' && steps < 400) {
        noDeadEnd({ s: st, viewFor: s.viewFor.bind(s), timers }, label);
        const r = step(s, { secret: 'RAHASIA-' + steps });
        if (r === 'REJECTED' || r === 'NO_PAIR' || r === 'UNKNOWN_PHASE') { ok(false, label + ': langkah ditolak mesin (' + r + ' di fase ' + st.phase + ')'); break; }
        phasesSeen[game] = phasesSeen[game] || new Set();
        phasesSeen[game].add(st.phase === 'end' ? 'end' : (r === 'judge' ? 'quizReveal' : r === 'next' ? 'reveal' : r === 'flip' ? 'mem' : st.phase));
        steps++;
      }
      ok(st.phase === 'end', label + ': permainan selesai tanpa dead-end (' + steps + ' langkah)');
      ok(!!st.result && /menang|Seri/.test(st.result), label + ': hasil akhir jelas: ' + st.result);
      ok(st.hist.length === 1 && st.hist[0].indexOf(sb.DUA_GAMES[game].title) === 0, label + ': riwayat tercatat sekali');
      ok(st.scores[0] === st.got[0] && st.scores[1] === st.got[1], label + ': skor sama dengan poin ronde (' + st.scores + ' vs ' + st.got + ')');
      if (game === 'memory') ok(st.got[0] + st.got[1] === 8, label + ': memory total 8 pasangan');
      else if (game === 'rather' || game === 'this' || game === 'likely') {
        // Kedua pemain selalu memilih opsi yang sama di audit ini -> kompak tiap kartu.
        ok(st.got[0] === st.deck.length && st.got[1] === st.deck.length, label + ': kompak tiap kartu memberi poin ke keduanya (' + st.got + ')');
      } else ok(st.got[0] + st.got[1] === st.deck.length, label + ': total poin = jumlah kartu (' + st.got + ' / ' + st.deck.length + ')');
      if (game !== 'memory') ok(st.i === st.deck.length && st.turn === (startTurn + st.deck.length) % 2, label + ': giliran akhir mengikuti jumlah kartu');

      // Main lagi: kartu ulang, skor total tetap.
      const total = st.scores[0] + st.scores[1];
      ok(s.act(0, 'again').ok, label + ': Main lagi bisa dimulai');
      ok(st.scores[0] + st.scores[1] === total, label + ': Main lagi tidak menghapus skor total');
      ok(s.act(0, 'menu').ok, label + ': bisa kembali ke menu dari permainan berjalan');
    }
  }
}

// --- 2. Fase yang wajib muncul per game ---
const expectPhases = {
  prompt: ['done'], quiz: ['answer', 'reveal', 'judge'], rather: ['pick', 'next'], this: ['pick', 'next'],
  likely: ['pick', 'next'], memory: ['flip'],
};
ok((phasesSeen.quiz || new Set()).has('quizReveal') && (phasesSeen.quiz || new Set()).has('end'), 'quiz melewati semua fase (answer, guess, reveal, end)');
ok((phasesSeen.rather || new Set()).has('pick') && (phasesSeen.rather || new Set()).has('reveal'), 'rather melewati pick + reveal');
ok((phasesSeen.memory || new Set()).has('mem'), 'memory melewati fase mem');
ok((phasesSeen.truth || new Set()).has('prompt'), 'truth melewati fase prompt');

// --- 3. Variasi kartu: pool boleh beririsan antar tema, tapi satu deck tidak boleh kembar ---
let overlap = 0;
for (const game of GAMES) {
  for (const lvl of ['ringan', 'berani']) {
    const pool = poolOf(game, 'mix', lvl);
    const dup = pool.length - new Set(pool).size;
    overlap += dup;
    for (let n = 0; n < 25; n++) {
      const { s } = mk({ theme: 'mix', lvl });
      s.act(0, 'start', game);
      if (s.s.deck.length) ok(new Set(s.s.deck).size === s.s.deck.length, 'mix/' + game + '/' + lvl + ': deck tanpa kartu kembar (percobaan ' + (n + 1) + ')');
    }
  }
}
ok(overlap > 0, 'audit mencatat ' + overlap + ' kartu beririsan antar tema di pool mix (dinetralkan oleh dedupe deck)');
const narrow = variety.filter(v => v.pool <= DEAL);
ok(narrow.length > 0, 'audit mencatat ' + narrow.length + ' kombinasi tema/game/level dengan pool <= ' + DEAL + ' (kartu terulang tiap main)');

// --- 4. Privasi: rahasia quiz & pilihan pick tidak bocor ke lawan ---
{
  const { s } = mk({ theme: 'manis' });
  s.act(0, 'start', 'quiz');
  const secret = 'ZZRAHASIAZZ';
  s.act(0, 'answer', secret);
  ok(!JSON.stringify(s.viewFor(1)).includes(secret), 'quiz: rahasia tidak ada di view penebak sebelum reveal');
  ok(!JSON.stringify(s.viewFor(0)).includes('picks'), 'quiz: view tidak membawa field picks');
  s.act(1, 'reveal');
  ok(s.viewFor(1).prompt.includes(secret), 'quiz: rahasia muncul setelah reveal');
  ok(s.viewFor(1).prompt === 'Jawabannya: ' + secret, 'quiz: format reveal persis "Jawabannya: <isi>"');
}
{
  const { s } = mk({ theme: 'romantis' });
  s.act(0, 'start', 'rather');
  s.act(0, 'pick', 1);
  const other = JSON.stringify(s.viewFor(1));
  ok(s.viewFor(1).picks === undefined, 'rather: field picks tidak dikirim ke lawan');
  ok(!/"(picks|chosen|secret)":/.test(other), 'rather: pilihan lawan tidak bocor lewat field internal');
  ok(s.viewFor(1).kind === 'choices' && s.viewFor(1).choices.length === 2, 'rather: lawan tetap melihat 2 pilihan sampai dia memilih');
  s.act(1, 'pick', 1);
  ok(s.s.phase === 'reveal' && s.s.scores.join() === '1,1', 'rather: kompak menambah poin keduanya');
}

// --- 5. Fuzz penolakan aksi ilegal per fase ---
const unchanged = (s, p, action, value, label) => {
  const before = JSON.stringify(s.s);
  const r = s.act(p, action, value);
  const after = JSON.stringify(s.s);
  ok(r && r.ok === false, label + ': aksi ilegal ' + action + ' ditolak');
  ok(before === after, label + ': state tidak berubah oleh aksi ilegal ' + action);
};
{
  const { s } = mk({ theme: 'lucu' });
  unchanged(s, 1, 'theme', 'manis', 'menu');
  unchanged(s, 1, 'start', 'truth', 'menu');
  unchanged(s, 0, 'ngawur', null, 'menu');
  unchanged(s, 5, 'start', 'truth', 'menu');
  s.act(0, 'start', 'truth');
  unchanged(s, 1, 'done', null, 'prompt');
  unchanged(s, s.s.turn, 'answer', 'x', 'prompt');
  unchanged(s, s.s.turn, 'flip', 0, 'prompt');
  s.act(0, 'menu');
  s.act(0, 'start', 'quiz');
  unchanged(s, 1, 'answer', 'x', 'quizAnswer');
  unchanged(s, 0, 'reveal', null, 'quizAnswer');
  unchanged(s, 0, 'answer', '   ', 'quizAnswer');
  s.act(0, 'answer', 'ok');
  unchanged(s, 0, 'reveal', null, 'quizGuess');
  s.act(1, 'reveal');
  unchanged(s, 0, 'correct', null, 'quizReveal');
  unchanged(s, 0, 'wrong', null, 'quizReveal');
  s.act(1, 'wrong');
  s.act(0, 'menu');
  s.act(0, 'start', 'this');
  unchanged(s, 0, 'pick', 2, 'pick');
  unchanged(s, 0, 'pick', '0', 'pick');
  unchanged(s, 0, 'pick', null, 'pick');
  unchanged(s, 1, 'next', null, 'pick');
  s.act(0, 'pick', 0);
  unchanged(s, 0, 'pick', 1, 'pick-setelah-memilih');
  s.act(1, 'pick', 0);
  unchanged(s, 1, 'next', null, 'reveal');
  s.act(0, 'next');
  s.act(0, 'menu');
  s.act(0, 'start', 'memory');
  const turn = s.s.turn;
  unchanged(s, 1 - turn, 'flip', 0, 'mem');
  unchanged(s, turn, 'flip', -1, 'mem');
  unchanged(s, turn, 'flip', 16, 'mem');
  unchanged(s, turn, 'flip', 1.5, 'mem');
  unchanged(s, turn, 'flip', 'a', 'mem');
  unchanged(s, turn, 'done', null, 'mem');
}
// Aksi liar dari "tamu" tidak boleh lolos saat fase end.
{
  const { s } = mk({ theme: 'lucu' });
  s.act(0, 'start', 'story');
  while (s.s.phase !== 'end') s.act(s.s.turn, 'done');
  unchanged(s, 1, 'again', null, 'end');
  unchanged(s, 1, 'menu', null, 'end');
  unchanged(s, 0, 'done', null, 'end');
}

// --- 6. Memory: mismatch mengunci, timer menutup, giliran pindah ---
{
  const { s, timers } = mk({ theme: 'kenangan' });
  s.act(0, 'start', 'memory');
  const vals = s.s.mem.vals.slice();
  const a = 0, b = vals.findIndex((v, i) => i > 0 && v !== vals[0]);
  s.act(0, 'flip', a); s.act(0, 'flip', b);
  ok(s.s.mem.lock === true, 'memory: pasangan beda mengunci papan');
  ok(s.viewFor(0).canFlip === false && s.viewFor(1).canFlip === false, 'memory: saat lock tidak ada yang bisa membuka');
  ok(timers.length === 1 && timers[0].ms === 800, 'memory: jeda 800ms terjadwal');
  timers[0].fn();
  ok(s.s.mem.lock === false && s.s.turn === 1, 'memory: setelah jeda giliran pindah');
  ok(s.s.mem.st[a] === 0 && s.s.mem.st[b] === 0, 'memory: kartu mismatch menutup lagi');
  ok(s.viewFor(1).canFlip === true, 'memory: pemain kedua bisa membuka setelah jeda');
}

// --- 7. Ganti game di tengah jalan tidak menyisakan state lama ---
{
  const { s, timers } = mk({ theme: 'manis' });
  s.act(0, 'start', 'quiz');
  s.act(0, 'answer', 'rahasia');
  s.act(0, 'menu');
  ok(s.s.secret === '' && s.s.card === '' && s.s.phase === 'menu', 'menu membersihkan rahasia & kartu');
  s.act(0, 'start', 'rather');
  s.act(0, 'pick', 1);
  s.act(0, 'menu');
  ok(s.s.picks.join() === ',', 'menu membersihkan pilihan pick');
  s.act(0, 'start', 'memory');
  const vals = s.s.mem.vals.slice();
  const b = vals.findIndex((v, i) => i > 0 && v !== vals[0]);
  s.act(0, 'flip', 0); s.act(0, 'flip', b);
  const stale = timers[timers.length - 1];
  s.act(0, 'menu'); s.act(0, 'start', 'truth');
  const before = JSON.stringify(s.s);
  stale.fn();
  ok(JSON.stringify(s.s) === before, 'timer memory basi tidak mengubah game baru');
}

console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
console.log('Kombinasi diuji: ' + (THEMES.length * GAMES.length * 2) + ' (tema x game x level)');
console.log('Pool <= 10 kartu (kartu terulang tiap main): ' + narrow.length + ' kombinasi');
if (fail) { console.log('GAGAL:'); failures.slice(0, 40).forEach(f => console.log(' - ' + f)); }
process.exit(fail ? 1 : 0);
