// Tes Tahap 6: 5 game puzzle & kerja sama (aturan plugin, solvability, tampilan, privasi).
// Jalankan: NODE_PATH=%TEMP%\duahati-test\node_modules node test/games.puzzle.test.cjs
const fs = require('fs'), path = require('path'), vm = require('vm');
const { boot, stopServer } = require('./helpers.cjs');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
const failures = [];
const ok = (c, m) => { if (c) pass++; else { fail++; failures.push(m); console.log('FAIL', m); } };

const NEW = ['escape', 'codewords', 'codebreaker', 'maze', 'slidepuzzle'];
const KIND = { escape: 'choices', codewords: 'choices', codebreaker: 'choices', maze: 'move', slidepuzzle: 'slide' };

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
const ARCADE = SB.DUA_ARCADE;

function mk(id, opts) {
  const o = opts || {};
  const s = E.createSession({ names: ['Ayu', 'Bima'], rng: o.rng || mulberry(11), timeout: () => {} });
  const r = s.act(0, 'start', id);
  return { s, r };
}

const stOf = s => s.s.pstate;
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

// BFS jarak terpendek di labirin (cadangan bila data maze diubah).
const DIR4 = { u: [-1, 0], r: [0, 1], d: [1, 0], l: [0, -1] };
function mazeDistance(m) {
  const g = m.grid.map(r => r.split(''));
  const key = (r, c) => r * 100 + c;
  const seen = { [key(m.start[0], m.start[1])]: 1 };
  const q = [[m.start[0], m.start[1], 0]];
  while (q.length) {
    const [r, c, d] = q.shift();
    if (r === m.goal[0] && c === m.goal[1]) return d;
    Object.keys(DIR4).forEach(k => {
      const nr = r + DIR4[k][0], nc = c + DIR4[k][1];
      if (!g[nr] || g[nr][nc] !== '.' || seen[key(nr, nc)]) return;
      seen[key(nr, nc)] = 1;
      q.push([nr, nc, d + 1]);
    });
  }
  return -1;
}

(async () => {
  let live = [];
  const track = async opts => { const t = await boot(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };

  // --- 1. Katalog & registry memuat 30 game, 5 di antaranya baru
  await run('katalog', async () => {
    const t = await track();
    const R = t.window.DUA_REGISTRY, P = t.window.DUA_PLUGINS;
    ok(t.document.querySelectorAll('#games [data-game]').length === 30, 'katalog: 30 kartu game');
    ok(t.document.querySelectorAll('#games [data-info]').length === 30, 'katalog: 30 tombol detail');
    ok(R.size() === 30, 'registry: 30 adapter terdaftar (dapat ' + R.size() + ')');
    ok(P.size() >= 21, 'plugins: minimal 21 aturan terdaftar (dapat ' + P.size() + ')');
    NEW.forEach(id => {
      ok(P.has(id), 'plugins: aturan ' + id + ' ada');
      ok(R.has(id), 'registry: adapter ' + id + ' ada');
      ok(R.get(id).kind === KIND[id], 'registry: ' + id + ' kind=' + KIND[id]);
      const how = R.get(id).how;
      ok(!!how && Array.isArray(how.steps) && how.steps.length >= 3, 'instruksi: ' + id + ' >= 3 langkah');
      ok(!!how.alat && !!how.menang && !!how.tips, 'instruksi: ' + id + ' alat/menang/tips terisi');
    });
  });

  // --- 2. Semua 5 game bisa diselesaikan aturannya (tanpa dead-end)
  await run('selesai-semua', async () => {
    NEW.forEach((id, n) => {
      const { s, r } = mk(id, { rng: mulberry(n + 3) });
      ok(r.ok, 'mulai: ' + id + ' berhasil dimulai');
      const err = playOut(s, id);
      ok(!err, err || 'main: ' + id + ' selesai');
      const st = s.s;
      ok(st.phase === 'end', 'main: ' + id + ' mencapai fase akhir');
      ok(/menang|Seri|Kompak|selesai|sampai|Kode|kode|Puzzle|langkah/i.test(st.result), 'hasil: ' + id + ' jelas (' + st.result + ')');
      ok(st.scores[0] === st.got[0] && st.scores[1] === st.got[1], 'skor: ' + id + ' sinkron dengan poin ronde');
      ok(st.hist.length === 1 && st.hist[0].indexOf(SB.DUA_GAMES[id].title) === 0, 'riwayat: ' + id + ' tercatat sekali');
      const again = s.act(0, 'again');
      ok(again.ok && s.s.phase !== 'end', 'ulang: ' + id + ' bisa main lagi');
    });
  });

  // --- 3. Audit solvability Mini Escape Room: semua ruang punya jawaban sah dan bisa dibuka
  await run('escape-solvability', async () => {
    const rooms = ARCADE.escape || [];
    ok(rooms.length >= 6, 'escape: data ruang cukup (ada ' + rooms.length + ')');
    rooms.forEach((r, i) => {
      ok(!!r.q && typeof r.q === 'string', 'escape: ruang ' + i + ' punya pertanyaan');
      ok(Array.isArray(r.opts) && r.opts.length === 4, 'escape: ruang ' + i + ' punya 4 opsi');
      ok(new Set(r.opts).size === r.opts.length, 'escape: ruang ' + i + ' opsi unik');
      ok(Number.isInteger(r.a) && r.a >= 0 && r.a < r.opts.length, 'escape: ruang ' + i + ' indeks jawaban sah');
      ok(!!r.explain, 'escape: ruang ' + i + ' punya penjelasan');
    });
    for (let seed = 1; seed <= 10; seed++) {
      const { s } = mk('escape', { rng: mulberry(seed) });
      const st = stOf(s);
      ok(st.rooms.length === 3, 'escape: tiga ruang per main (seed ' + seed + ')');
      let steps = 0;
      while (s.s.phase !== 'end' && steps < 40) {
        const room = st.rooms[st.i];
        if (st.stage === 'puzzle') act(s, 0, 'pick', room.a);
        else act(s, 0, 'next', null);
        steps++;
      }
      ok(s.s.phase === 'end', 'escape: selesai (seed ' + seed + ')');
      ok(s.s.got[0] === 3 && s.s.got[1] === 3, 'escape: tiga ruang terbuka = 3 poin berdua (seed ' + seed + ')');
      ok(/Kompak/.test(s.s.result), 'escape: hasil memuji kekompakan (seed ' + seed + '): ' + s.s.result);
    }
    // Jalur gagal: dua pilihan salah menutup ruang tanpa poin.
    const { s } = mk('escape', { rng: mulberry(3) });
    const st = stOf(s);
    const room = st.rooms[0];
    const wrong = (room.a + 1) % 4;
    ok(act(s, 0, 'pick', wrong).ok, 'escape: pilihan salah pertama diterima');
    ok(st.stage === 'puzzle' && st.tryLeft === 1, 'escape: masih satu percobaan tersisa');
    ok(act(s, 0, 'pick', wrong).ok, 'escape: pilihan salah kedua diterima');
    ok(st.stage === 'reveal' && st.lastOk === false, 'escape: percobaan habis menutup ruang');
    ok(s.s.got[0] === 0 && s.s.got[1] === 0, 'escape: ruang gagal tidak memberi poin');
    ok(act(s, 0, 'next').ok && st.i === 1 && st.stage === 'puzzle' && st.tryLeft === 2, 'escape: lanjut ke ruang berikutnya dengan jatah penuh');
    ok(act(s, 0, 'pick', 99).ok === false, 'escape: pilihan di luar daftar ditolak');
  });

  // --- 4. Kode Berdua: masing-masing hanya lihat separuh, isi separuh lawan
  await run('codewords', async () => {
    const { s } = mk('codewords', { rng: mulberry(31) });
    const st = stOf(s);
    const card = st.deck[0];
    ok(card.pool.length === 6 && card.code.length === 4, 'codewords: kode 4 kata, 6 pilihan');
    ok(card.code.every(w => card.pool.indexOf(w) !== -1), 'codewords: semua kata kode ada di pilihan');
    ok(st.stage === 'fill' && st.who === 0, 'codewords: pemain 0 mengisi dulu');
    const v0 = s.viewFor(0);
    ok(v0.shown[0] === card.code[0] && v0.shown[1] === card.code[1], 'codewords: pemain 0 melihat kotak 1-2');
    ok(v0.shown[2] === '·' && v0.shown[3] === '·', 'codewords: kotak 3-4 tersembunyi untuk pemain 0');
    ok(dump(v0).indexOf('·') !== -1 && dump(s.viewFor(1)).indexOf(card.code[2]) !== -1, 'codewords: pemain 1 memegang kotak 3-4');
    ok(act(s, 1, 'pick', 0).ok === false, 'codewords: pemain 1 belum boleh mengisi');
    ok(act(s, 0, 'pick', 99).ok === false, 'codewords: pilihan di luar daftar ditolak');
    ok(act(s, 0, 'pick', card.pool.indexOf(card.code[2])).ok, 'codewords: pemain 0 mengisi kotak 3');
    ok(act(s, 0, 'pick', card.pool.indexOf(card.code[3])).ok, 'codewords: pemain 0 mengisi kotak 4');
    ok(st.who === 1, 'codewords: giliran pindah ke pemain 1');
    ok(act(s, 1, 'pick', card.pool.indexOf(card.code[0])).ok, 'codewords: pemain 1 mengisi kotak 1');
    ok(act(s, 1, 'pick', card.pool.indexOf(card.code[1])).ok, 'codewords: pemain 1 mengisi kotak 2');
    ok(st.stage === 'reveal' && st.lastOk === true, 'codewords: empat kotak cocok = kode tepat');
    ok(s.viewFor(0).shown.join('|') === card.code.join('|'), 'codewords: kode dibuka setelah reveal');
    ok(s.s.got[0] === 0, 'codewords: poin baru diberikan setelah lanjut');
    ok(act(s, 0, 'next').ok && s.s.got[0] === 1 && s.s.got[1] === 1, 'codewords: kode tepat memberi poin berdua');
    // kode salah tidak memberi poin
    const st2 = stOf(s), c2 = st2.deck[st2.i];
    const bad = c2.pool.find(w => w !== c2.code[2]);
    act(s, 0, 'pick', c2.pool.indexOf(bad));
    act(s, 0, 'pick', c2.pool.indexOf(c2.code[3]));
    act(s, 1, 'pick', c2.pool.indexOf(c2.code[0]));
    act(s, 1, 'pick', c2.pool.indexOf(c2.code[1]));
    ok(st2.stage === 'reveal' && st2.lastOk === false, 'codewords: satu kotak salah = kode belum pas');
    act(s, 0, 'next');
    ok(s.s.got[0] === 1 && s.s.phase === 'end', 'codewords: kode salah tidak menambah poin');
  });

  // --- 5. Codebreaker: petunjuk posisi benar, tebakan berulang ditolak, kode pecah = poin berdua
  await run('codebreaker', async () => {
    const { s } = mk('codebreaker', { rng: mulberry(33) });
    const st = stOf(s);
    ok(st.candidates.length === 8, 'codebreaker: delapan kandidat tebakan');
    ok(new Set(st.candidates.map(c => c.join('|'))).size === 8, 'codebreaker: kandidat tanpa duplikat');
    ok(st.code.length === 4 && new Set(st.code).size === 4, 'codebreaker: kode empat simbol berbeda');
    const truthIdx = st.candidates.findIndex(c => c.join('|') === st.code.join('|'));
    ok(truthIdx >= 0, 'codebreaker: kode selalu ada di daftar kandidat (pasti bisa dipecahkan)');
    ok(act(s, 0, 'guess', 99).ok === false, 'codebreaker: indeks di luar daftar ditolak');
    const wrongIdx = st.candidates.findIndex((c, i) => i !== truthIdx);
    const guess = st.candidates[wrongIdx];
    let tepat = 0, sama = 0;
    for (let k = 0; k < 4; k++) if (guess[k] === st.code[k]) tepat++;
    guess.forEach(sym => { if (st.code.indexOf(sym) !== -1) sama++; });
    ok(act(s, 0, 'guess', wrongIdx).ok, 'codebreaker: tebakan pertama diterima');
    const log = (st.log || [])[0];
    ok(log.tepat === tepat && log.salah === sama - tepat, 'codebreaker: petunjuk sesuai hitungan (' + log.tepat + '/' + log.salah + ')');
    ok(st.left === 7, 'codebreaker: jatah berkurang satu');
    ok(act(s, 0, 'guess', wrongIdx).ok === false, 'codebreaker: tebakan yang sudah dicoba ditolak');
    ok(act(s, 0, 'guess', truthIdx).ok, 'codebreaker: tebakan tepat diterima');
    ok(st.stage === 'reveal' && st.lastOk === true, 'codebreaker: kode pecah');
    ok(s.s.got[0] === 1 && s.s.got[1] === 1, 'codebreaker: poin berdua untuk kode yang pecah');
    ok(act(s, 0, 'next').ok && s.s.phase === 'end', 'codebreaker: selesai setelah kode pecah');
    // Jatah habis tanpa memecahkan kode -> tanpa poin
    const { s: s2 } = mk('codebreaker', { rng: mulberry(34) });
    const st2 = stOf(s2);
    const tIdx = st2.candidates.findIndex(c => c.join('|') === st2.code.join('|'));
    const wIdx = st2.candidates.findIndex((c, i) => i !== tIdx);
    st2.left = 1;
    ok(act(s2, 0, 'guess', wIdx).ok, 'codebreaker: tebakan terakhir diterima');
    ok(st2.stage === 'reveal' && st2.lastOk === false, 'codebreaker: jatah habis menutup ronde');
    ok(s2.s.got[0] === 0 && s2.s.got[1] === 0, 'codebreaker: jatah habis tanpa poin');
    ok(/Kode tidak pecah/.test(s2.viewFor(0).prompt) || st2.stage === 'reveal', 'codebreaker: layar akhir jelas');
  });

  // --- 6. Temukan Jalan Bersama: dinding menolak, langkah terbatas, semua labirin bisa ditembus
  await run('maze', async () => {
    ok((ARCADE.maze || []).length >= 3, 'maze: data labirin cukup');
    (ARCADE.maze || []).forEach((m, i) => {
      ok(m.grid.length >= 5 && m.grid.every(r => r.length === m.grid[0].length), 'maze: labirin ' + i + ' berbentuk kotak');
      ok(mazeDistance(m) > 0, 'maze: labirin ' + i + ' punya jalan dari start ke goal (jarak ' + mazeDistance(m) + ')');
    });
    const { s } = mk('maze', { rng: mulberry(41) });
    const st = stOf(s);
    ok(st.budget === st.best + 8, 'maze: batas langkah = jalur terpendek + 8 (' + st.budget + ')');
    ok(st.pos.join(',') !== st.goal.join(','), 'maze: mulai tidak di pintu keluar');
    // Arah dinding ditolak, arah terbuka diterima.
    const [pr, pc] = st.pos;
    let wallDir = null, openDir = null;
    Object.keys(DIR4).forEach(d => {
      const nr = pr + DIR4[d][0], nc = pc + DIR4[d][1];
      if (!st.cells[nr] || st.cells[nr][nc] !== '.') wallDir = wallDir || d;
      else openDir = openDir || d;
    });
    ok(!!wallDir && act(s, 0, 'go', wallDir).ok === false, 'maze: arah dinding ditolak');
    ok(!!openDir && act(s, 0, 'go', openDir).ok === true, 'maze: arah terbuka diterima');
    ok(st.steps === 1 && act(s, 0, 'go', 'zz').ok === false, 'maze: langkah tercatat, arah asing ditolak');
    // Langkah habis -> ronde berakhir tanpa poin.
    const { s: s2 } = mk('maze', { rng: mulberry(42) });
    const st2 = stOf(s2);
    st2.budget = st2.steps + 1;
    const [r2, c2] = st2.pos;
    const open2 = Object.keys(DIR4).find(d => {
      const nr = r2 + DIR4[d][0], nc = c2 + DIR4[d][1];
      return st2.cells[nr] && st2.cells[nr][nc] === '.' && !(nr === st2.goal[0] && nc === st2.goal[1]);
    });
    ok(!!open2, 'maze: ada langkah sah untuk uji batas');
    if (open2) {
      act(s2, 0, 'go', open2);
      ok(st2.stage === 'reveal' && st2.lastOk === false, 'maze: langkah habis menutup ronde');
      ok(s2.s.got[0] === 0, 'maze: tidak sampai pintu = tanpa poin');
    }
    // Jalur BFS lewat auto -> sampai, poin berdua.
    const { s: s3 } = mk('maze', { rng: mulberry(43) });
    const err = playOut(s3, 'maze');
    ok(!err, err || 'maze: auto sampai pintu keluar');
    ok(s3.s.got[0] === 1 && s3.s.got[1] === 1, 'maze: sampai pintu = poin berdua');
  });

  // --- 7. Puzzle Foto Bersama: keping bersebelahan saja, susunan selalu bisa diselesaikan
  await run('slidepuzzle', async () => {
    const { s } = mk('slidepuzzle', { rng: mulberry(51) });
    const st = stOf(s);
    ok(st.cells.length === 9, 'slide: papan 3x3 = 9 kotak');
    ok(st.cells.slice().sort().join(',') === '0,1,2,3,4,5,6,7,8', 'slide: keping 1-8 + satu kotak kosong');
    ok(st.budget === 60, 'slide: batas 60 geseran');
    const blank = st.cells.indexOf(0);
    const far = st.cells.length - 1 - blank;
    const adjacent = [blank - 3, blank + 3, blank - 1, blank + 1].filter(i => i >= 0 && i < 9 && !(Math.abs(i - blank) === 1 && Math.floor(i / 3) !== Math.floor(blank / 3)));
    const notAdjacent = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(i => i !== blank && adjacent.indexOf(i) === -1);
    ok(notAdjacent.length > 0, 'slide: ada keping yang tidak bersebelahan');
    if (notAdjacent.length) ok(act(s, 0, 'move', notAdjacent[0]).ok === false, 'slide: keping jauh ditolak');
    ok(act(s, 0, 'move', adjacent[0]).ok, 'slide: keping bersebelahan diterima');
    ok(st.moves === 1 && st.cells.indexOf(0) === adjacent[0], 'slide: geseran berpindah kotak kosong');
    ok(act(s, 0, 'move', 99).ok === false, 'slide: indeks di luar papan ditolak');
    const err = playOut(s, 'slidepuzzle');
    ok(!err, err || 'slide: auto menyusun sampai urut');
    ok(s.s.got[0] === 1 && s.s.got[1] === 1, 'slide: puzzle selesai = poin berdua');
    ok(/selesai/.test(s.s.result), 'slide: hasil akhir jelas: ' + s.s.result);
    // Selalu bisa diselesaikan (paritas aman): 12 seed, auto harus menang.
    for (let seed = 1; seed <= 12; seed++) {
      const { s: sx } = mk('slidepuzzle', { rng: mulberry(60 + seed) });
      const e2 = playOut(sx, 'slide-' + seed);
      ok(!e2 && sx.s.got[0] === 1, e2 || ('slide: seed ' + seed + ' selesai'));
    }
  });

  // --- 8. DOM: setiap game baru tampil, punya .question, tanpa <img>
  await run('render-dom', async () => {
    for (const id of NEW) {
      const t = await track();
      t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
      t.document.querySelector('#games [data-game="' + id + '"]').click();
      ok(t.app().local.s.game === id, 'dom: ' + id + ' berjalan');
      const body = t.$('gameBody');
      ok(!!body.querySelector('.question'), 'dom: ' + id + ' punya .question');
      ok(body.querySelectorAll('img').length === 0, 'dom: ' + id + ' tanpa tag img');
      if (id === 'escape') ok(body.querySelectorAll('.choices button').length === 4, 'dom escape: empat pilihan');
      if (id === 'codewords') {
        ok(body.querySelectorAll('.code-slot').length === 4, 'dom codewords: empat kotak kode');
        ok(body.querySelectorAll('.choices button').length === 6, 'dom codewords: enam pilihan kata');
      }
      if (id === 'codebreaker') ok(body.querySelectorAll('.choices button').length === 8, 'dom codebreaker: delapan kandidat');
      if (id === 'maze') {
        ok(body.querySelectorAll('.maze-cell').length === 49, 'dom maze: papan 7x7 = 49 petak');
        ok(body.querySelectorAll('.maze-pad button').length === 4, 'dom maze: empat tombol arah');
        ok(body.querySelectorAll('.maze-cell.me').length === 1, 'dom maze: satu penanda posisi');
        ok(body.querySelectorAll('.maze-cell.goal').length === 1, 'dom maze: satu pintu keluar');
      }
      if (id === 'slidepuzzle') {
        ok(body.querySelectorAll('.slide-cell').length === 9, 'dom slide: sembilan keping');
        ok(body.querySelectorAll('.slide-cell.empty').length === 1, 'dom slide: satu kotak kosong');
      }
    }
  });

  // --- 9. Interaksi nyata di DOM: escape, maze, slide
  await run('interaksi-dom', async () => {
    // Escape: pilih opsi pertama -> state berubah (salah pilihan tetap memakai satu percobaan)
    let t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="escape"]').click();
    const body = t.$('gameBody');
    const before = JSON.stringify(t.app().local.s.pstate);
    body.querySelectorAll('.choices button')[0].click();
    ok(JSON.stringify(t.app().local.s.pstate) !== before, 'dom escape: klik pilihan mengubah state');
    ok(!!t.$('gameBody').querySelector('.question'), 'dom escape: layar tetap punya pertanyaan');

    // Maze: tombol arah yang dinding ditolak, yang terbuka menambah langkah
    t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="maze"]').click();
    const mst = t.app().local.s.pstate;
    const findBtn = re => [...t.$('gameBody').querySelectorAll('.maze-pad button')].find(b => re.test(b.textContent));
    const dirs = [['u', /Atas/], ['r', /Kanan/], ['d', /Bawah/], ['l', /Kiri/]];
    const D = { u: [-1, 0], r: [0, 1], d: [1, 0], l: [0, -1] };
    const startPos = mst.pos.slice();
    let moved = false;
    for (const [key, re] of dirs) {
      const nr = startPos[0] + D[key][0], nc = startPos[1] + D[key][1];
      const open = mst.cells[nr] && mst.cells[nr][nc] === '.' && !(nr === mst.goal[0] && nc === mst.goal[1]);
      if (!open) continue;
      findBtn(re).click();
      moved = true;
      break;
    }
    ok(moved && t.app().local.s.pstate.steps === 1, 'dom maze: satu langkah sah lewat tombol arah');

    // Slide: klik keping bersebelahan menggesernya
    t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="slidepuzzle"]').click();
    const sst = t.app().local.s.pstate;
    const blank = sst.cells.indexOf(0);
    const adj = [...t.$('gameBody').querySelectorAll('.slide-cell')].map((b, i) => i)
      .filter(i => Math.abs(i - blank) === 1 && Math.floor(i / 3) === Math.floor(blank / 3) ||
        (i !== blank && Math.abs(i - blank) === 3 && !(Math.abs(i - blank) === 1)));
    const pick = adj[0];
    t.$('gameBody').querySelectorAll('.slide-cell')[pick].click();
    ok(t.app().local.s.pstate.moves === 1, 'dom slide: geseran tercatat setelah klik');
  });

  // --- 10. Privasi view tamu (online): rahasia internal tidak ikut terkirim
  await run('privasi-online', async () => {
    const { s: sc } = mk('codewords', { rng: mulberry(71) });
    const stc = stOf(sc);
    ok(dump(sc.viewFor(1)).indexOf(stc.deck[0].code[0]) !== -1, 'privasi codewords: pemain 1 tetap pegang separuhnya');
    const vc0 = sc.viewFor(0);
    ok(vc0.code === undefined && vc0.shown[2] === '·' && vc0.shown[3] === '·', 'privasi codewords: separuh pemain 1 tidak bocor ke pemain 0');
    const { s: sb2 } = mk('codebreaker', { rng: mulberry(72) });
    const v = sb2.viewFor(1);
    ok(v.code === undefined, 'privasi codebreaker: field code tidak ada di view');
    ok(dump(v).indexOf('"code":[') === -1, 'privasi codebreaker: kode asli tidak terkirim sebelum reveal');
    ok(Array.isArray(v.choices) && v.choices.length === 8, 'privasi codebreaker: delapan kandidat tetap bagian publik');
    const { s: sm } = mk('maze', { rng: mulberry(73) });
    ok(sm.viewFor(1).goal && sm.viewFor(1).cells.length > 0, 'privasi maze: papan memang publik');
    const { s: se } = mk('escape', { rng: mulberry(74) });
    ok(dump(se.viewFor(1)).indexOf('a":') === -1, 'privasi escape: indeks jawaban tidak ikut di view');
    const { s: ss } = mk('slidepuzzle', { rng: mulberry(75) });
    ok(ss.viewFor(1).cells.length === 9, 'privasi slide: papan publik');
  });

  console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
  stopServer();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
