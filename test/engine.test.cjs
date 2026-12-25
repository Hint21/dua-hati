// Tes mesin aturan Dua Hati (tanpa DOM). Jalankan: node test/engine.test.cjs
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const failures = [];
const ok = (c, msg) => { if (c) pass++; else { fail++; failures.push(msg); } };

function boot() {
  const sb = {};
  sb.window = sb;
  vm.createContext(sb);
  const files = ['content/themes.js', 'content/manis.js', 'content/kenalan.js', 'content/deep.js', 'content/kenangan.js', 'content/masadepan.js', 'content/lucu.js', 'content/romantis.js', 'content/harian.js', 'engine.js'];
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });
  return sb;
}
let sb;
try { sb = boot(); } catch (e) { console.log('GAGAL memuat:', e.message); process.exit(1); }
const E = sb.DuaEngine;

function mk(opts = {}) {
  const timers = [];
  let changes = 0;
  const session = E.createSession({
    mode: opts.mode || 'local', names: opts.names || ['Ayu', 'Bima'], scores: opts.scores || [0, 0], rounds: opts.rounds || 0, hist: opts.hist || [],
    theme: opts.theme || 'manis', lvl: opts.lvl || 'ringan', rng: opts.rng || (() => 0),
    timeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    onChange: () => { changes++; },
  });
  return { session, timers, changes: () => changes };
}
const view = (s, p) => JSON.stringify(s.viewFor(p));
const hasAction = (s, p, action) => s.viewFor(p).choices.some(c => c.action === action);

// --- 1. Deck: tema, level, campur, validasi
{
  const { session: s } = mk({ theme: 'manis', lvl: 'ringan' });
  const r = s.act(0, 'start', 'truth');
  ok(r.ok, 'start truth ok');
  const pool = sb.DUA_CONTENT.manis.truth.r;
  ok(s.s.deck.length === 10, 'manis truth ringan: 10 kartu (ada ' + s.s.deck.length + ')');
  ok(s.s.deck.every(c => pool.includes(c)), 'deck truth berasal dari pool manis ringan');
  ok(new Set(s.s.deck).size === s.s.deck.length, 'deck tanpa duplikat');
  ok(s.viewFor(0).prompt.startsWith('Jujur: ') || s.viewFor(0).prompt.startsWith('Tantangan: '), 'prompt truth diformat Jujur/Tantangan: ' + s.viewFor(0).prompt);
  ok(s.viewFor(0).progress === 'Kartu 1 dari 10', 'progress kartu 1 dari 10: ' + s.viewFor(0).progress);

  s.act(0, 'menu');
  s.act(0, 'theme', 'romantis'); s.act(0, 'level', 'berani');
  s.act(0, 'start', 'truth');
  ok(s.s.theme === 'romantis' && s.s.lvl === 'berani', 'tema & level berubah');
  ok(s.s.deck.length === 5 && s.s.deck.every(c => sb.DUA_CONTENT.romantis.truth.b.includes(c)), 'romantis berani: 5 kartu dari pool berani');

  s.act(0, 'menu'); s.act(0, 'theme', 'mix'); s.act(0, 'level', 'ringan');
  s.act(0, 'start', 'quiz');
  const allQuiz = Object.keys(sb.DUA_CONTENT).flatMap(id => sb.DUA_CONTENT[id].quiz.r);
  ok(s.s.deck.length === 10 && s.s.deck.every(c => allQuiz.includes(c)), 'mix quiz: 10 kartu acak dari semua tema');

  ok(!s.act(0, 'start', 'ngawur').ok, 'start game tak dikenal ditolak');
  ok(!s.act(0, 'theme', 'ngawur').ok, 'tema tak dikenal ditolak');
  ok(!s.act(0, 'level', 'gila').ok, 'level tak dikenal ditolak');
  ok(!s.act(1, 'theme', 'deep').ok, 'tamu tidak bisa ganti tema');
}

// --- 2. Truth/prompt: giliran, poin, skip, selesai, riwayat
{
  const { session: s, timers } = mk();
  s.act(0, 'start', 'truth');
  ok(s.s.phase === 'prompt' && s.s.turn === 0, 'truth mulai phase prompt giliran 0');
  ok(s.viewFor(0).kind === 'choices' && hasAction(s, 0, 'done') && hasAction(s, 0, 'skip'), 'pemain giliran dapat pilihan Selesai & Lewati');
  ok(s.viewFor(1).kind === 'waiting' && s.viewFor(1).choices.length === 0, 'pemain lain menunggu tanpa pilihan');
  ok(!s.act(1, 'done').ok, 'pemain bukan giliran tidak bisa Selesai');
  ok(!s.act(0, 'flip', 0).ok, 'aksi salah fase ditolak');
  ok(s.act(0, 'done').ok, 'Selesai ok');
  ok(s.s.scores[0] === 1 && s.s.scores[1] === 0 && s.s.got[0] === 1 && s.s.turn === 1 && s.s.i === 1, 'Selesai: +1 untuk Ayu, giliran pindah, kartu maju');
  ok(s.act(1, 'skip').ok && s.s.scores[1] === 0 && s.s.turn === 0 && s.s.i === 2, 'Lewati: tanpa poin, giliran kembali');
  let guard = 0;
  while (s.s.phase === 'prompt' && guard++ < 20) s.act(s.s.turn, 'done');
  ok(s.s.phase === 'end', 'semua kartu habis -> end');
  ok(s.viewFor(0).prompt.includes('menang') || /Seri|Tidak ada poin/.test(s.viewFor(0).prompt), 'hasil akhir berisi pemenang/seri: ' + s.viewFor(0).prompt);
  ok(hasAction(s, 0, 'again') && hasAction(s, 0, 'menu'), 'host dapat Main lagi / Ganti game');
  ok(s.viewFor(1).choices.length === 0 && s.viewFor(1).kind === 'waiting', 'tamu tidak dapat tombol hasil');
  ok(s.s.hist.length === 1 && s.s.hist[0].includes('Truth or Dare') && s.s.hist[0].includes('menang'), 'riwayat tercatat: ' + s.s.hist[0]);
  const totalBefore = s.s.scores[0] + s.s.scores[1];
  ok(s.act(0, 'again').ok && s.s.phase === 'prompt' && s.s.i === 0 && s.s.got[0] === 0 && s.s.scores[0] + s.s.scores[1] === totalBefore, 'Main lagi mengulang kartu tanpa reset skor total');
  // Riwayat maksimal 10
  for (let g = 0; g < 12; g++) {
    s.act(0, 'menu'); s.act(0, 'start', 'mission');
    while (s.s.phase === 'prompt') s.act(s.s.turn, 'done');
  }
  ok(s.s.hist.length === 10, 'riwayat maksimal 10 (ada ' + s.s.hist.length + ')');
  ok(s.s.rounds === 0, 'rounds truth/mission tidak bertambah (hanya memory)');
}

// --- 3. Story, mission, spicy memakai alur prompt
for (const g of ['story', 'mission', 'spicy']) {
  const { session: s } = mk({ theme: 'lucu' });
  s.act(0, 'start', g);
  ok(s.s.phase === 'prompt' && s.viewFor(0).prompt === s.s.deck[0], g + ': prompt menampilkan kartu apa adanya');
  s.act(0, 'done');
  ok(s.s.scores[0] === 1 && s.s.turn === 1, g + ': selesai memberi poin ke pemain giliran');
}

// --- 4. Quiz: rahasia tidak bocor, validasi, poin penebak, giliran bergantian
{
  const { session: s } = mk({ theme: 'harian' });
  s.act(0, 'start', 'quiz');
  const secret = 'rahasiaNasiGoreng123';
  ok(s.s.phase === 'quizAnswer' && hasAction(s, 0, 'answer') && s.viewFor(0).kind === 'input', 'quiz: subjek dapat input jawaban');
  ok(!hasAction(s, 1, 'answer') && s.viewFor(1).kind === 'waiting', 'quiz: bukan subjek tidak bisa menjawab');
  ok(!s.act(1, 'answer', secret).ok, 'quiz: pemain lain tidak bisa mengisi jawaban');
  ok(!s.act(0, 'answer', '').ok && !s.act(0, 'answer', '   ').ok, 'quiz: jawaban kosong ditolak');
  ok(!s.act(0, 'answer', 'a'.repeat(121)).ok, 'quiz: jawaban >120 ditolak');
  ok(!view(s, 1).includes(secret), 'quiz: view penebak tidak memuat rahasia saat menjawab');
  ok(s.act(0, 'answer', secret).ok && s.s.phase === 'quizGuess', 'quiz: jawaban dikunci -> quizGuess');
  ok(hasAction(s, 1, 'reveal') && !hasAction(s, 0, 'reveal'), 'quiz: hanya penebak dapat tombol buka jawaban');
  ok(!view(s, 1).includes(secret), 'quiz: rahasia belum ada di view penebak sebelum reveal');
  ok(!s.act(0, 'reveal').ok, 'quiz: subjek tidak bisa reveal');
  ok(s.act(1, 'reveal').ok && s.s.phase === 'quizReveal', 'quiz: reveal ok');
  ok(s.viewFor(1).prompt === 'Jawabannya: ' + secret, 'quiz: rahasia tampil setelah reveal');
  ok(hasAction(s, 1, 'correct') && hasAction(s, 1, 'wrong') && !hasAction(s, 0, 'correct'), 'quiz: hanya penebak menilai tebakan');
  ok(!s.act(0, 'correct').ok, 'quiz: subjek tidak bisa menilai');
  ok(s.act(1, 'correct').ok, 'quiz: tebakan cocok ok');
  ok(s.s.scores[0] === 0 && s.s.scores[1] === 1 && s.s.turn === 1 && s.s.i === 1, 'quiz: poin untuk penebak, giliran pindah ke penebak');
  ok(s.s.phase === 'quizAnswer' && hasAction(s, 1, 'answer'), 'quiz: kartu berikutnya subjek = penebak sebelumnya');
  // Jawaban salah -> tanpa poin
  s.act(1, 'answer', 'jawabanB');
  s.act(0, 'reveal');
  ok(s.act(0, 'wrong').ok, 'quiz: tebakan meleset ok');
  ok(s.s.scores[0] === 0 && s.s.scores[1] === 1 && s.s.turn === 0 && s.s.i === 2, 'quiz: tebakan salah tanpa poin, giliran kembali');
}

// --- 5. Rather/This: pilihan rahasia, kompak/beda, next hanya host
for (const g of ['rather', 'this']) {
  const { session: s } = mk({ theme: 'romantis' });
  s.act(0, 'start', g);
  const [optA, optB] = s.s.deck[0].split('/');
  ok(s.s.phase === 'pick' && s.viewFor(0).prompt === 'Pilih yang mana?', g + ': fase pick');
  ok(hasAction(s, 0, 'pick') && hasAction(s, 1, 'pick'), g + ': keduanya bisa memilih');
  ok(s.viewFor(0).choices.map(c => c.label).join('|') === optA + '|' + optB, g + ': pilihan tampil sesuai kartu');
  ok(!s.act(0, 'pick', 2).ok && !s.act(0, 'pick', 'x').ok, g + ': pilihan tidak valid ditolak');
  ok(s.act(0, 'pick', 0).ok && s.s.phase === 'pick', g + ': pilihan pertama disimpan, belum reveal');
  ok(s.viewFor(0).choices.length === 0 && s.viewFor(1).choices.length === 2, g + ': setelah memilih, pemain itu menunggu');
  ok(!s.viewFor(1).note.includes(optA) || s.viewFor(1).note === '' || !/Pilihan/.test(s.viewFor(1).note), g + ': catatan lawan tidak membocorkan pilihan');
  ok(!s.act(0, 'pick', 1).ok, g + ': tidak bisa memilih dua kali');
  ok(s.act(1, 'pick', 0).ok && s.s.phase === 'reveal', g + ': pilihan kedua -> reveal');
  ok(s.s.scores[0] === 1 && s.s.scores[1] === 1, g + ': kompak -> keduanya +1');
  ok(s.viewFor(0).prompt === 'Kompak! ' + optA, g + ': hasil kompak benar: ' + s.viewFor(0).prompt);
  ok(hasAction(s, 0, 'next') && !hasAction(s, 1, 'next'), g + ': hanya host dapat Lanjut');
  ok(!s.act(1, 'next').ok, g + ': tamu tidak bisa Lanjut');
  ok(s.act(0, 'next').ok && s.s.turn === 1 && s.s.i === 1 && s.s.phase === 'pick', g + ': Lanjut -> giliran pindah, kartu maju');
  // beda
  const [optA2, optB2] = s.s.deck[1].split('/');
  s.act(0, 'pick', 0); s.act(1, 'pick', 1);
  ok(s.s.phase === 'reveal' && s.viewFor(0).prompt === 'Beda: ' + optA2 + ' vs ' + optB2, g + ': hasil beda benar: ' + s.viewFor(0).prompt);
  const sc = s.s.scores.slice();
  s.act(0, 'next');
  ok(s.s.scores[0] === sc[0] && s.s.scores[1] === sc[1], g + ': beda -> tanpa poin');
}

// --- 6. Likely
{
  const { session: s } = mk({ theme: 'manis' });
  s.act(0, 'start', 'likely');
  const card = s.s.deck[0];
  ok(s.viewFor(0).prompt === 'Siapa yang lebih mungkin: ' + card, 'likely: prompt memuat pertanyaan');
  ok(s.viewFor(0).choices.map(c => c.label).join('|') === 'Ayu|Bima', 'likely: pilihan = nama pemain');
  s.act(0, 'pick', 1); s.act(1, 'pick', 1);
  ok(s.viewFor(0).prompt === 'Kompak! Siapa yang lebih mungkin: ' + card + ' → Bima', 'likely: hasil kompak menyebut pertanyaan + nama: ' + s.viewFor(0).prompt);
  ok(s.s.scores.join() === '1,1', 'likely: kompak +1 keduanya');
  s.act(0, 'next');
  s.act(0, 'pick', 0); s.act(1, 'pick', 1);
  ok(s.viewFor(0).prompt === 'Beda: Ayu vs Bima', 'likely: hasil beda: ' + s.viewFor(0).prompt);
}

// --- 7. Memory: lock, timeout, giliran, selesai, timer basi
{
  const { session: s, timers } = mk({ theme: 'lucu' });
  s.act(0, 'start', 'memory');
  const vals = s.s.mem.vals.slice();
  ok(s.s.phase === 'mem' && vals.length === 16, 'memory: 16 kartu');
  ok(vals.filter((v, i) => vals.indexOf(v) !== i).length === 8 && new Set(vals).size === 8, 'memory: 8 pasang emoji unik');
  ok(s.viewFor(0).memory.length === 16 && s.viewFor(0).memory.every(c => c.label === '♡' && c.state === 0), 'memory: kartu tertutup tidak membocorkan emoji');
  ok(s.viewFor(0).canFlip === true && s.viewFor(1).canFlip === false, 'memory: hanya pemain giliran bisa membuka');
  ok(!s.act(1, 'flip', 0).ok, 'memory: bukan giliran ditolak');
  ok(!s.act(0, 'flip', 16).ok && !s.act(0, 'flip', -1).ok && !s.act(0, 'flip', 'a').ok, 'memory: indeks tidak valid ditolak');
  const a = 0, m1 = vals.findIndex((v, i) => i !== a && v === vals[a]);
  const b = vals.findIndex((v, i) => i !== a && i !== m1 && v !== vals[a]);
  const c = vals.findIndex((v, i) => i !== a && i !== m1 && i !== b && v !== vals[b]);
  ok(s.act(0, 'flip', a).ok, 'memory: buka kartu pertama');
  ok(s.viewFor(0).memory[a].label === vals[a] && s.viewFor(0).memory[a].state === 1, 'memory: kartu terbuka terlihat');
  ok(!s.act(0, 'flip', a).ok, 'memory: kartu yang sama tidak bisa dibuka dua kali');
  ok(s.act(0, 'flip', m1).ok, 'memory: buka pasangannya');
  ok(s.s.mem.st[a] === 2 && s.s.mem.st[m1] === 2 && s.s.scores[0] === 1 && s.s.rounds === 1 && s.s.turn === 0, 'memory: cocok -> poin, rounds +1, giliran tetap');
  ok(s.viewFor(0).progress === 'Skor 1 - 0', 'memory: progress skor');
  // mismatch
  s.act(0, 'flip', b); s.act(0, 'flip', c);
  ok(s.s.mem.lock === true && s.viewFor(0).canFlip === false, 'memory: mismatch -> lock');
  ok(timers.length === 1 && timers[0].ms === 800, 'memory: timer 800ms dijadwalkan');
  ok(!s.act(0, 'flip', m1).ok, 'memory: tidak bisa membuka kartu saat lock');
  timers[0].fn();
  ok(s.s.mem.st[b] === 0 && s.s.mem.st[c] === 0 && s.s.mem.lock === false && s.s.turn === 1, 'memory: setelah 800ms kartu tertutup, giliran pindah');
  ok(s.viewFor(1).canFlip === true, 'memory: pemain kedua sekarang bisa membuka');
  // timer basi setelah ganti game
  s.act(1, 'flip', b); s.act(1, 'flip', c);
  ok(timers.length === 2, 'memory: timer mismatch kedua ada');
  const stale = timers[1];
  s.act(0, 'menu'); s.act(0, 'start', 'truth');
  const before = JSON.stringify(s.viewFor(0));
  stale.fn();
  ok(JSON.stringify(s.viewFor(0)) === before && s.s.phase === 'prompt' && s.s.turn === 0, 'memory: timer basi tidak mengubah game baru');
  // selesaikan memory (game baru)
  s.act(0, 'menu'); s.act(0, 'start', 'memory');
  const v2 = s.s.mem.vals.slice();
  const seen = new Map(); const pairs = [];
  v2.forEach((v, i) => { if (seen.has(v)) pairs.push([seen.get(v), i]); else seen.set(v, i); });
  for (const [x, y] of pairs) { s.act(s.s.turn, 'flip', x); s.act(s.s.turn, 'flip', y); }
  ok(s.s.phase === 'end', 'memory: semua pasangan cocok -> end');
  ok(s.s.got[0] + s.s.got[1] === 8 && s.s.scores[0] + s.s.scores[1] === 9, 'memory: 8 pasangan menambah 8 poin (total sebelumnya 1)');
  ok(s.viewFor(0).progress === 'Selesai' && /menang|Seri/.test(s.viewFor(0).prompt), 'memory: hasil akhir tampil');
}

// --- 8. Nama, guestName, paksa kartu, batas panjang
{
  const { session: s } = mk();
  ok(s.act(0, 'names', ['  Ayu  ', '<b>Bima</b>']).ok && s.s.names[0] === 'Ayu' && s.s.names[1] === '<b>Bima</b>', 'names di-trim, HTML tetap string');
  ok(!s.act(1, 'names', ['A', 'B']).ok, 'tamu tidak bisa ganti nama');
  ok(s.act(0, 'guestName', '  Citra  ').ok && s.s.names[1] === 'Citra', 'guestName di-set oleh host');
  ok(!s.act(1, 'guestName', 'Hack').ok, 'tamu tidak bisa set guestName');
  s.act(0, 'guestName', 'x'.repeat(50));
  ok(s.s.names[1].length === 18, 'guestName dipotong 18 huruf');
  s.act(0, 'names', ['', '   ']);
  ok(s.s.names[0] === 'Pemain 1' && s.s.names[1] === 'Pemain 2', 'nama kosong -> default');
  ok(s.act(0, 'start', 'story').ok && s.s.turn === 0, 'mulai story');
  s.setForced('  Kartu paksa dari owner  ');
  ok(s.s.phase === 'prompt' && s.viewFor(0).prompt === 'Kartu paksa dari owner', 'kartu paksa dipakai untuk kartu saat ini');
  s.act(0, 'done');
  ok(s.viewFor(0).prompt !== 'Kartu paksa dari owner', 'kartu paksa hanya sekali pakai');
  s.setForced('y'.repeat(300));
  ok(s.s.forced.length === 160, 'kartu paksa dipotong 160');
  s.setForced('   ');
  ok(s.s.forced === '', 'kartu paksa kosong diabaikan');
}

// --- 9. onChange & aksi tidak dikenal
{
  const { session: s, changes } = mk();
  const c0 = changes();
  s.act(0, 'start', 'truth');
  ok(changes() === c0 + 1, 'onChange dipanggil saat aksi sukses');
  const c1 = changes();
  s.act(1, 'done'); s.act(0, 'aksiAneh'); s.act(5, 'done'); s.act(0, 'pick', 0);
  ok(changes() === c1, 'onChange tidak dipanggil saat aksi ditolak');
  ok(!s.act(0, 'aksiAneh').ok, 'aksi tidak dikenal ditolak');
  ok(!s.act(5, 'done').ok, 'pemain tidak dikenal ditolak');
}

// --- 10. Deck "mix" tidak boleh memuat kartu kembar walau pool antar tema beririsan
{
  const all = Object.keys(sb.DUA_CONTENT).flatMap(id => sb.DUA_CONTENT[id].this.r);
  ok(all.length !== new Set(all).size, 'pool mix this/ringan memang beririsan antar tema (' + (all.length - new Set(all).size) + ' kartu)');
  for (let n = 0; n < 100; n++) {
    const s = E.createSession({ theme: 'mix', lvl: 'ringan', rng: Math.random });
    s.act(0, 'start', 'this');
    if (new Set(s.s.deck).size !== s.s.deck.length) { ok(false, 'deck mix berisi kartu kembar: ' + s.s.deck.join(' | ')); break; }
  }
  ok(true, 'deck mix 100 percobaan: tidak ada kartu kembar');
}

console.log(`\nHASIL: ${pass} lulus, ${fail} gagal`);
if (fail) { console.log('GAGAL:'); failures.slice(0, 30).forEach(f => console.log(' - ' + f)); }
process.exit(fail ? 1 : 0);
