// Tes Tahap 5: 10 game kreatif (aturan plugin + tampilan + privasi).
// Jalankan: NODE_PATH=%TEMP%\duahati-test\node_modules node test/games.creative.test.cjs
const fs = require('fs'), path = require('path'), vm = require('vm');
const { boot, stopServer } = require('./helpers.cjs');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
const failures = [];
const ok = (c, m) => { if (c) pass++; else { fail++; failures.push(m); console.log('FAIL', m); } };

const NEW = ['talk', 'ranking', 'taboo', 'q20', 'speed', 'wordchain', 'wordbattle', 'emoji', 'draw', 'photo'];
const KIND = {
  talk: 'choices', ranking: 'choices', taboo: 'choices', q20: 'typing', speed: 'typing',
  wordchain: 'typing', wordbattle: 'typing', emoji: 'choices', draw: 'board', photo: 'hunt'
};

// ---------- sandbox mesin (tanpa DOM) ----------
function makeSandbox() {
  const sb = {};
  sb.window = sb;
  vm.createContext(sb);
  const load = rel => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
  load('content/themes.js');
  ['manis', 'kenalan', 'deep', 'kenangan', 'masadepan', 'lucu', 'romantis', 'harian', 'arcade']
    .forEach(f => load('content/' + f + '.js'));
  load('assets/games/registry.js');
  load('assets/games/plugins.js');
  load('assets/games/util.js');
  load('engine.js');
  NEW.forEach(f => load('assets/games/' + f + '.js'));
  return sb;
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SB = makeSandbox();
const E = SB.DuaEngine;

function mk(id, opts) {
  const o = opts || {};
  const s = E.createSession({ names: ['Ayu', 'Bima'], rng: o.rng || mulberry(11), timeout: () => {} });
  const r = s.act(0, 'start', id);
  return { s, r };
}

const stOf = s => s.s.pstate;
const actorOf = s => { const pl = s.s.plugin; return pl.target ? pl.target(s.s.pstate).p : 0; };
const act = (s, p, a, v) => s.act(p, a, v);
const dump = v => JSON.stringify(v);

function playOut(s, label) {
  let steps = 0;
  while (s.s.phase !== 'end' && steps < 500) {
    const pl = s.s.plugin;
    const p = pl.target(s.s.pstate).p;
    const pair = pl.auto(s.s.pstate, p, s.s.pctx);
    const r = s.act(p, pair[0], pair[1]);
    if (!r.ok) return label + ': aksi otomatis ditolak (' + pair[0] + ' di ' + s.s.pstate.stage + '): ' + r.error;
    steps++;
  }
  return s.s.phase === 'end' ? null : label + ': tidak selesai setelah ' + steps + ' langkah';
}

(async () => {
  let live = [];
  const track = async opts => { const t = await boot(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };
  const handoff = t => {
    const q = t.q();
    if (/Berikan perangkat/.test(q)) { const b = t.buttons().find(x => /^Saya /.test(x.textContent.trim())); if (b) b.click(); }
  };

  // --- 1. Katalog & registry memuat 19 game, 10 di antaranya baru
  await run('katalog', async () => {
    const t = await track();
    const R = t.window.DUA_REGISTRY, P = t.window.DUA_PLUGINS;
    ok(t.document.querySelectorAll('#games [data-game]').length === 24, 'katalog: 24 kartu game');
    ok(t.document.querySelectorAll('#games [data-info]').length === 24, 'katalog: 24 tombol detail');
    ok(R.size() === 24, 'registry: 24 adapter terdaftar (dapat ' + R.size() + ')');
    ok(P.size() >= NEW.length, 'plugins: minimal ' + NEW.length + ' aturan terdaftar (dapat ' + P.size() + ')');
    NEW.forEach(id => {
      ok(P.has(id), 'plugins: aturan ' + id + ' ada');
      ok(R.has(id), 'registry: adapter ' + id + ' ada');
      ok(R.get(id).kind === KIND[id], 'registry: ' + id + ' kind=' + KIND[id]);
      const how = R.get(id).how;
      ok(!!how && Array.isArray(how.steps) && how.steps.length >= 3, 'instruksi: ' + id + ' >= 3 langkah');
      ok(!!how.alat && !!how.menang && !!how.tips, 'instruksi: ' + id + ' alat/menang/tips terisi');
    });
  });

  // --- 2. Semua 10 game bisa diselesaikan aturannya (tanpa dead-end)
  await run('selesai-semua', async () => {
    NEW.forEach((id, n) => {
      const { s, r } = mk(id, { rng: mulberry(n + 3) });
      ok(r.ok, 'mulai: ' + id + ' berhasil dimulai');
      const err = playOut(s, id);
      ok(!err, err || 'main: ' + id + ' selesai');
      const st = s.s;
      ok(st.phase === 'end', 'main: ' + id + ' mencapai fase akhir');
      ok(/menang|Seri/.test(st.result), 'hasil: ' + id + ' jelas (' + st.result + ')');
      ok(st.scores[0] === st.got[0] && st.scores[1] === st.got[1], 'skor: ' + id + ' sinkron dengan poin ronde');
      ok(st.hist.length === 1 && st.hist[0].indexOf(SB.DUA_GAMES[id].title) === 0, 'riwayat: ' + id + ' tercatat sekali');
      const again = s.act(0, 'again');
      ok(again.ok && s.s.phase !== 'end', 'ulang: ' + id + ' bisa main lagi');
    });
  });

  // --- 3. Topik Obrolan: dua jawaban, poin berdua, giliran ketat
  await run('talk', async () => {
    const { s } = mk('talk', { rng: mulberry(5) });
    ok(stOf(s).stage === 'a', 'talk: mulai dari jawaban pertama');
    ok(!act(s, 1, 'done', null).ok, 'talk: pemain bukan giliran ditolak');
    ok(act(s, 0, 'done', null).ok, 'talk: pemain pertama menyelesaikan jawaban');
    ok(stOf(s).stage === 'b', 'talk: lanjut ke jawaban pasangan');
    ok(!act(s, 0, 'done', null).ok, 'talk: pemain pertama tidak bisa menjawab dua kali');
    ok(act(s, 1, 'done', null).ok, 'talk: pasangan menyelesaikan jawaban');
    ok(s.s.got[0] === 1 && s.s.got[1] === 1, 'talk: both dapat 1 poin per topik');
    ok(stOf(s).stage === 'done', 'talk: topik masuk fase lanjut');
    ok(!act(s, 1, 'next', null).ok, 'talk: hanya host yang menekan Lanjut');
    ok(act(s, 0, 'next', null).ok, 'talk: host melanjutkan topik');
  });

  // --- 4. Blind Ranking: tidak boleh memilih dua kali, cocok posisi dihitung
  await run('ranking', async () => {
    const { s } = mk('ranking', { rng: mulberry(9) });
    const st = stOf(s);
    ok(act(s, 1, 'pick', 0).ok === false, 'ranking: pemain bukan giliran ditolak');
    ok(act(s, 0, 'pick', 0).ok, 'ranking: pilih pertama diterima');
    ok(act(s, 0, 'pick', 0).ok === false, 'ranking: pilihan ganda ditolak');
    ok(act(s, 0, 'pick', 99).ok === false, 'ranking: indeks di luar daftar ditolak');
    for (let k = 1; k < 5; k++) act(s, 0, 'pick', k);
    ok(st.who === 1, 'ranking: setelah 5 pilihan giliran pindah');
    for (let k = 0; k < 5; k++) act(s, 1, 'pick', k);
    ok(st.stage === 'reveal', 'ranking: dua urutan selesai masuk pembandingan');
    ok(st.lastMatch === 5, 'ranking: urutan sama menghasilkan 5 posisi cocok');
    ok(s.s.got[0] === 5 && s.s.got[1] === 5, 'ranking: poin kompak diberikan berdua');
    ok(act(s, 0, 'next', null).ok, 'ranking: host bisa lanjut');
  });

  // --- 5. Taboo: kata rahasia tidak bocor ke penebak
  await run('taboo', async () => {
    const { s } = mk('taboo', { rng: mulberry(2) });
    const kata = stOf(s).deck[0].kata;
    ok(!!kata, 'taboo: ada kata untuk dijelaskan');
    ok(dump(s.viewFor(0)).indexOf(kata) !== -1, 'taboo: juru petunjuk melihat katanya');
    ok(dump(s.viewFor(1)).indexOf(kata) === -1, 'taboo: penebak tidak melihat kata (privasi)');
    ok(act(s, 1, 'clue', null).ok === false, 'taboo: penebak tidak bisa menekan tombol juru petunjuk');
    ok(act(s, 0, 'clue', null).ok, 'taboo: juru petunjuk selesai memberi petunjuk');
    ok(dump(s.viewFor(0)).indexOf(kata) === -1 || s.s.phase === 'plugin', 'taboo: kata tidak tampil setelah serah');
    ok(s.viewFor(1).kind === 'choices', 'taboo: penebak mendapat tombol penilaian');
    ok(act(s, 1, 'kena', null).ok, 'taboo: penebak menandai cocok');
    ok(s.s.got[1] === 1, 'taboo: poin ke penebak');
    ok(stOf(s).who === 1, 'taboo: peran juru petunjuk bertukar');
  });

  // --- 6. 20 Pertanyaan: rahasia tidak bocor, jatah berkurang, tebakan dinilai
  await run('q20', async () => {
    const { s } = mk('q20', { rng: mulberry(4) });
    const st = stOf(s);
    const secret = st.secret, asker = 1 - st.who, thinker = st.who;
    ok(!!secret, 'q20: rahasia dipilih');
    ok(dump(s.viewFor(asker)).indexOf(secret) === -1, 'q20: penebak tidak melihat rahasia');
    ok(dump(s.viewFor(thinker)).indexOf(secret) === -1, 'q20: rahasia belum tampil sebelum ditanya');
    ok(act(s, thinker, 'ask', null).ok === false, 'q20: penjawab tidak bisa bertanya');
    ok(act(s, asker, 'ask', null).ok, 'q20: penebak bertanya');
    ok(dump(s.viewFor(thinker)).indexOf(secret) !== -1, 'q20: penjawab melihat rahasia saat menjawab');
    ok(st.left === 19, 'q20: jatah berkurang jadi 19');
    ok(act(s, asker, 'ya', null).ok === false, 'q20: penebak tidak bisa menjawab sendiri');
    ok(act(s, thinker, 'ya', null).ok, 'q20: penjawab menjawab');
    ok(act(s, asker, 'guess', null).ok, 'q20: penebak masuk mode tebak');
    ok(act(s, asker, 'submit', '   ').ok === false, 'q20: tebakan kosong ditolak');
    ok(act(s, asker, 'submit', 'sendok').ok, 'q20: tebakan dikunci');
    ok(act(s, asker, 'tepat', null).ok === false, 'q20: penebak tidak menilai tebakannya sendiri');
    ok(act(s, thinker, 'tepat', null).ok, 'q20: penjawab menilai tepat');
    ok(s.s.got[asker] === 1, 'q20: poin ke penebak yang tepat');
    // jatah habis -> ronde berakhir tanpa poin
    const s2 = mk('q20', { rng: mulberry(4) }).s;
    let guard = 0;
    while (stOf(s2).stage !== 'reveal' && guard < 60) {
      const p2 = stOf(s2).who;
      if (stOf(s2).stage === 'ask') act(s2, 1 - p2, 'ask', null);
      else if (stOf(s2).stage === 'answer') act(s2, p2, 'tidak', null);
      else break;
      guard++;
    }
    ok(stOf(s2).stage === 'reveal' && stOf(s2).left === 0, 'q20: 20 pertanyaan habis = ronde berakhir');
  });

  // --- 7. Kecepatan Kategori: huruf awal menentukan poin
  await run('speed', async () => {
    const { s } = mk('speed', { rng: mulberry(6) });
    const st = stOf(s);
    const letter = st.deck[0].letter;
    ok(act(s, 1, 'submit', letter + 'apel').ok === false, 'speed: pemain bukan giliran ditolak');
    ok(act(s, 0, 'submit', '   ').ok === false, 'speed: jawaban kosong ditolak');
    const wrong = (letter.toLowerCase() === 'z' ? 'q' : 'z') + 'apel';
    ok(act(s, 0, 'submit', wrong).ok, 'speed: jawaban pertama diterima');
    ok(act(s, 1, 'submit', letter + 'anggur').ok, 'speed: jawaban pasangan diterima');
    ok(st.stage === 'reveal', 'speed: putaran masuk penilaian');
    const illegal = 0;
    ok(st.ok[illegal] === false, 'speed: awalan salah tidak dapat poin');
    ok(st.ok[1] === true, 'speed: awalan benar dapat poin');
    ok(s.s.got[1] === 1 && s.s.got[0] === 0, 'speed: poin hanya untuk yang benar');
  });

  // --- 8. Rantai Kata: validasi awalan, duplikat, dan menyerah
  await run('wordchain', async () => {
    const { s } = mk('wordchain', { rng: mulberry(8) });
    const st = stOf(s);
    const need = st.chain[0].slice(-1).toLowerCase();
    ok(act(s, 1, 'submit', 'apa').ok === false, 'wordchain: pemain bukan giliran ditolak');
    ok(act(s, 0, 'submit', 'ab').ok === false, 'wordchain: kata kurang dari 3 huruf ditolak');
    ok(act(s, 0, 'submit', 'zzz').ok === false, 'wordchain: awalan salah ditolak');
    const good = need + 'kata';
    ok(act(s, 0, 'submit', good).ok, 'wordchain: kata sah diterima');
    ok(st.chain.length === 2 && st.who === 1, 'wordchain: rantai bertambah, giliran pindah');
    ok(act(s, 1, 'submit', good).ok === false, 'wordchain: kata berulang ditolak');
    ok(act(s, 1, 'surrender', null).ok, 'wordchain: pemain giliran boleh menyerah');
    ok(s.s.phase === 'end' && /menang/.test(s.s.result), 'wordchain: menyerah memberi kemenangan ke pasangan');
    ok(s.s.got[0] === 2 && s.s.got[1] === 0, 'wordchain: poin kata + poin serah');
  });

  // --- 9. Word Battle: tebakan tepat dapat poin
  await run('wordbattle', async () => {
    const { s } = mk('wordbattle', { rng: mulberry(12) });
    const st = stOf(s);
    const kata = st.deck[0].kata;
    ok(st.acak !== kata, 'wordbattle: kata diacak, tidak sama dengan aslinya');
    ok(dump(s.viewFor(1)).indexOf(kata) === -1, 'wordbattle: kata asli tidak bocor sebelum penilaian');
    ok(act(s, 0, 'submit', kata).ok, 'wordbattle: jawaban pemain pertama');
    ok(act(s, 1, 'submit', 'salah').ok, 'wordbattle: jawaban pasangan');
    ok(st.ok[0] === true && st.ok[1] === false, 'wordbattle: hanya tebakan tepat dinilai benar');
    ok(s.s.got[0] === 1 && s.s.got[1] === 0, 'wordbattle: poin hanya untuk yang tepat');
  });

  // --- 10. Tebak Emoji: hanya opsi benar yang dapat poin
  await run('emoji', async () => {
    const { s } = mk('emoji', { rng: mulberry(13) });
    const st = stOf(s);
    const card = st.deck[0];
    const right = card.opts.indexOf(card.a);
    const wrong = right === 0 ? 1 : 0;
    ok(card.opts.length === 4, 'emoji: empat pilihan jawaban');
    ok(act(s, 0, 'pick', wrong).ok, 'emoji: pemain pertama memilih');
    ok(act(s, 1, 'pick', right).ok, 'emoji: pasangan memilih');
    ok(st.ok[0] === false && st.ok[1] === true, 'emoji: hanya pilihan tepat dinilai benar');
    ok(s.s.got[1] === 1 && s.s.got[0] === 0, 'emoji: poin ke pemilih yang tepat');
  });

  // --- 11. Gambar & Tebak: papan, aturan tinta, privasi kata
  await run('draw', async () => {
    const { s } = mk('draw', { rng: mulberry(14) });
    const st = stOf(s);
    const word = st.deck[0];
    ok(st.grid.length === 144, 'draw: papan 12x12 = 144 kotak');
    ok(dump(s.viewFor(1)).indexOf(word) === -1, 'draw: penebak tidak melihat kata');
    ok(dump(s.viewFor(0)).indexOf(word) !== -1, 'draw: penggambar melihat kata');
    ok(act(s, 1, 'paint', 0).ok === false, 'draw: penebak tidak bisa mewarnai');
    ok(act(s, 0, 'done', null).ok === false, 'draw: selesai ditolak kalau belum ada gambar');
    ok(act(s, 0, 'paint', 0).ok && act(s, 0, 'paint', 1).ok && act(s, 0, 'paint', 2).ok, 'draw: tiga kotak terwarnai');
    ok(st.grid[0] === 1, 'draw: kotak tersimpan di state');
    ok(act(s, 0, 'erase', 0).ok && st.grid[0] === 0, 'draw: kotak bisa dihapus');
    ok(act(s, 0, 'paint', 500).ok === false, 'draw: indeks di luar papan ditolak');
    act(s, 0, 'paint', 3); act(s, 0, 'paint', 4);
    ok(act(s, 0, 'done', null).ok, 'draw: selesai setelah ada gambar');
    ok(s.viewFor(1).kind === 'typing', 'draw: penebak dapat input tebakan');
    ok(act(s, 1, 'submit', 'gambar').ok, 'draw: tebakan dikunci');
    ok(act(s, 1, 'kena', null).ok === false, 'draw: penebak tidak menilai sendiri');
    ok(act(s, 0, 'kena', null).ok, 'draw: penggambar menilai');
    ok(s.s.got[1] === 1, 'draw: poin ke penebak yang tepat');
  });

  // --- 12. Photo Hunt: tandai benda, poin sesuai jumlah
  await run('photo', async () => {
    const { s } = mk('photo', { rng: mulberry(15) });
    const st = stOf(s);
    ok(st.lists[0].length === 6 && st.lists[1].length === 6, 'photo: tiap pemain dapat 6 benda');
    ok(st.lists[0].join('|') !== st.lists[1].join('|'), 'photo: daftar kedua pemain berbeda');
    ok(act(s, 1, 'found', 0).ok === false, 'photo: pemain bukan giliran ditolak');
    ok(act(s, 0, 'found', 0).ok && act(s, 0, 'found', 1).ok, 'photo: dua benda ditandai');
    ok(st.found[0].length === 2, 'photo: tanda tersimpan');
    ok(act(s, 0, 'found', 0).ok && st.found[0].length === 1, 'photo: tekan lagi membatalkan tanda');
    ok(act(s, 0, 'done', null).ok, 'photo: pemain pertama selesai');
    ok(act(s, 1, 'found', 3).ok, 'photo: pasangan menandai benda');
    ok(act(s, 1, 'done', null).ok, 'photo: pasangan selesai');
    ok(st.stage === 'reveal', 'photo: ronde masuk pembandingan');
    ok(s.s.got[0] === 1 && s.s.got[1] === 1, 'photo: poin = jumlah benda yang ditandai');
  });

  // --- 13. DOM: setiap game baru tampil, tanpa <img>, punya .question
  await run('render-dom', async () => {
    for (const id of NEW) {
      const t = await track();
      t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
      t.document.querySelector('#games [data-game="' + id + '"]').click();
      ok(t.app().local.s.game === id, 'dom: ' + id + ' berjalan');
      handoff(t);
      const body = t.$('gameBody');
      ok(!!body.querySelector('.question'), 'dom: ' + id + ' punya .question');
      ok(body.querySelectorAll('img').length === 0, 'dom: ' + id + ' tanpa tag img');
      if (KIND[id] === 'board') ok(body.querySelectorAll('.paint-cell').length === 144, 'dom: draw punya 144 kotak');
      if (KIND[id] === 'hunt') ok(body.querySelectorAll('.hunt-item').length === 6, 'dom: photo punya 6 benda');
      const vw = t.app().local.s.plugin.view(t.app().local.s.pstate, 0, t.app().local.s.pctx);
      if (vw.kind === 'typing') ok(!!body.querySelector('input.answer'), 'dom: ' + id + ' punya input teks');
      if (KIND[id] === 'choices') ok(body.querySelectorAll('.choices button, .rank-item').length >= 1, 'dom: ' + id + ' punya tombol');
      done();
    }
  });

  // --- 14. Interaksi nyata di DOM: gambar, rantai kata, dan serah-terima
  await run('interaksi-dom', async () => {
    const t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="draw"]').click();
    handoff(t);
    const cells = [...t.document.querySelectorAll('#gameBody .paint-cell')];
    cells[0].click(); cells[1].click(); cells[2].click();
    ok(t.document.querySelectorAll('#gameBody .paint-cell.on').length === 3, 'dom draw: tiga kotak menyala setelah diklik');
    t.clickRe(/Selesai menggambar/);
    ok(/Berikan perangkat/.test(t.q()), 'dom draw: serah perangkat ke penebak');
    done();

    const t2 = await track();
    t2.$('p1').value = 'Ayu'; t2.$('p2').value = 'Bima'; t2.$('start').click();
    t2.document.querySelector('#games [data-game="wordchain"]').click();
    handoff(t2);
    const need = t2.app().local.s.pstate.chain[0].slice(-1).toLowerCase();
    t2.document.querySelector('#gameBody input.answer').value = need + 'simpul';
    t2.clickRe(/^Sambung$/);
    const st2 = t2.app().local.s.pstate;
    ok(st2.chain.length === 2, 'dom wordchain: kata tersambung lewat input');
    ok(/Berikan perangkat/.test(t2.q()), 'dom wordchain: serah perangkat setelah menyambung');
    done();
  });

  // --- 15. Privasi view tamu (online) untuk game rahasia
  await run('privasi-online', async () => {
    const cases = [
      { id: 'taboo', secret: st => st.deck[0].kata },
      { id: 'q20', secret: st => st.secret },
      { id: 'draw', secret: st => st.deck[0] }
    ];
    cases.forEach(c => {
      const { s } = mk(c.id, { rng: mulberry(21) });
      const secret = c.secret(stOf(s));
      const forGuest = dump(s.viewFor(1));
      ok(secret && forGuest.indexOf(secret) === -1, 'privasi: ' + c.id + ' tidak membocorkan rahasia ke tamu (view pemain 1)');
    });
  });

  done();
  await stopServer();
  console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
})();
