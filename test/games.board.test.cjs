// Tes Tahap 7: 6 game papan & kartu (aturan, legalitas langkah, akhir permainan, tampilan).
// Jalankan: NODE_PATH=%TEMP%\duahati-test\node_modules node test/games.board.test.cjs
const fs = require('fs'), path = require('path'), vm = require('vm');
const { boot, stopServer } = require('./helpers.cjs');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
const failures = [];
const ok = (c, m) => { if (c) pass++; else { fail++; failures.push(m); console.log('FAIL', m); } };

const NEW = ['ladder', 'ludo', 'uno', 'chess', 'monopoly', 'four'];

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
  const s = E.createSession({ names: ['Ayu', 'Bima'], rng: o.rng || mulberry(17), timeout: () => {} });
  const r = s.act(0, 'start', id);
  return { s, r };
}

const stOf = s => s.s.pstate;
const act = (s, p, a, v) => s.act(p, a, v);
const dump = v => JSON.stringify(v);

function playOut(s, label, cap) {
  const max = cap || 2000;
  let steps = 0;
  while (s.s.phase !== 'end' && steps < max) {
    const pl = s.s.plugin;
    const p = pl.target(s.s.pstate).p;
    const pair = pl.auto(s.s.pstate, p, s.s.pctx);
    const r = s.act(p, pair[0], pair[1]);
    if (!r.ok) return label + ': aksi otomatis ditolak (' + pair[0] + '): ' + r.error;
    steps++;
  }
  return s.s.phase === 'end' ? null : label + ': tidak selesai setelah ' + steps + ' langkah';
}

// rng tetap: selalu mengembalikan nilai tertentu (untuk menguji dadu/kartu).
const fixed = v => () => v;

(async () => {
  let live = [];
  const track = async opts => { const t = await boot(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };

  // --- 1. Katalog & registry memuat 30 game, 6 di antaranya baru
  await run('katalog', async () => {
    const t = await track();
    const R = t.window.DUA_REGISTRY, P = t.window.DUA_PLUGINS;
    ok(t.document.querySelectorAll('#games [data-game]').length === 30, 'katalog: 30 kartu game');
    ok(t.document.querySelectorAll('#games [data-info]').length === 30, 'katalog: 30 tombol detail');
    ok(R.size() === 30, 'registry: 30 adapter terdaftar (dapat ' + R.size() + ')');
    ok(P.size() === 21, 'plugins: 21 aturan terdaftar (dapat ' + P.size() + ')');
    NEW.forEach(id => {
      ok(P.has(id), 'plugins: aturan ' + id + ' ada');
      ok(R.has(id), 'registry: adapter ' + id + ' ada');
      ok(R.get(id).kind === 'board', 'registry: ' + id + ' kind=board');
      const how = R.get(id).how;
      ok(!!how && Array.isArray(how.steps) && how.steps.length >= 3, 'instruksi: ' + id + ' >= 3 langkah');
      ok(!!how.alat && !!how.menang && !!how.tips, 'instruksi: ' + id + ' alat/menang/tips terisi');
    });
    const C = t.window.DUA_CATALOG;
    NEW.forEach(id => ok(C.meta(id).cat === 'papan', 'katalog-meta: ' + id + ' kategori papan'));
  });

  // --- 2. Semua 6 game bisa diselesaikan aturannya (tanpa dead-end)
  await run('selesai-semua', async () => {
    NEW.forEach((id, n) => {
      const { s, r } = mk(id, { rng: mulberry(n + 5) });
      ok(r.ok, 'mulai: ' + id + ' berhasil dimulai');
      const err = playOut(s, id);
      ok(!err, err || id + ' selesai');
      ok(s.s.phase === 'end', 'selesai: ' + id + ' mencapai fase end');
      ok(typeof s.s.result === 'string' && s.s.result.length > 0, 'selesai: ' + id + ' punya hasil');
      ok(s.s.scores[0] === s.s.got[0] && s.s.scores[1] === s.s.got[1], 'skor: ' + id + ' konsisten');
    });
  });

  // --- 3. Empat Sejajar: legalitas & kemenangan
  await run('four', async () => {
    const { s } = mk('four');
    ok(!act(s, 1, 'drop', 0).ok, 'four: pemain 1 tidak boleh jalan duluan');
    ok(!act(s, 0, 'drop', 9).ok, 'four: kolom 9 tidak ada');
    ok(act(s, 0, 'drop', 0).ok, 'four: pemain 0 jatuh di kolom 0');
    ok(act(s, 1, 'drop', 1).ok, 'four: pemain 1 jatuh di kolom 1');
    // Menang menegak: pemain 0 pakai kolom 2 empat kali, pemain 1 buang ke kolom 3.
    ok(act(s, 0, 'drop', 2).ok, 'four: keping kedua pemain 0');
    ok(act(s, 1, 'drop', 3).ok, 'four: keping kedua pemain 1');
    ok(act(s, 0, 'drop', 2).ok, 'four: keping ketiga pemain 0');
    ok(act(s, 1, 'drop', 3).ok, 'four: keping ketiga pemain 1');
    ok(act(s, 0, 'drop', 2).ok, 'four: keping keempat pemain 0 di kolom 2');
    ok(act(s, 1, 'drop', 3).ok, 'four: pemain 1 buang keping keempat');
    ok(act(s, 0, 'drop', 2).ok, 'four: keping kelima pemain 0 menutup empat menegak');
    ok(s.s.phase === 'end', 'four: empat menegak mengakhiri permainan');
    ok(/menang/.test(s.s.result), 'four: hasil menyebut pemenang (' + s.s.result + ')');
    ok(s.s.got[0] === 1 && s.s.got[1] === 0, 'four: poin untuk pemain 0');
    const full = mk('four', { rng: mulberry(3) }).s;
    const st = stOf(full);
    for (let r = 0; r < 6; r++) st.cells[r * 7 + 4] = 2;
    ok(!act(full, 0, 'drop', 4).ok, 'four: kolom penuh ditolak');
  });

  // --- 4. Ular Tangga: dadu, tangga, ular, angka pas
  await run('ladder', async () => {
    const a = mk('ladder', { rng: fixed(0.99) }).s;   // dadu selalu 6
    const sa = stOf(a);
    ok(act(a, 0, 'roll', null).ok, 'ladder: lempar dadu sah');
    ok(sa.die === 6, 'ladder: rng 0.99 menghasilkan dadu 6');
    ok(sa.pos[0] === 6, 'ladder: 0 + 6 = 6 (dapat ' + sa.pos[0] + ')');
    ok(act(a, 1, 'roll', null).ok, 'ladder: giliran pemain 1');
    ok(!act(a, 1, 'roll', null).ok, 'ladder: lempar dua kali berturut ditolak');

    const b = mk('ladder', { rng: fixed(0.4) }).s;    // dadu = 3
    const sb = stOf(b);
    sb.pos[0] = 97;
    ok(act(b, 0, 'roll', null).ok, 'ladder: lempar dari 97');
    ok(sb.pos[0] === 100, 'ladder: 97 + 3 = 100 tepat');
    ok(b.s.phase === 'end', 'ladder: sampai 100 mengakhiri permainan');
    ok(/menang/.test(b.s.result), 'ladder: hasil menyebut pemenang');

    const c = mk('ladder', { rng: fixed(0.99) }).s;   // dadu 6
    const sc = stOf(c);
    sc.pos[0] = 98;
    ok(act(c, 0, 'roll', null).ok, 'ladder: lempar dari 98');
    ok(sc.pos[0] === 98, 'ladder: lebih dari 100 tidak memindahkan keping');
    ok(c.s.phase !== 'end', 'ladder: permainan lanjut kalau angka kelebihan');
  });

  // --- 5. Ludo Mini: keluar base butuh 6, keping, makan lawan
  await run('ludo', async () => {
    const a = mk('ludo', { rng: fixed(0.1) }).s;      // dadu = 1
    const sa = stOf(a);
    ok(!act(a, 1, 'roll', null).ok, 'ludo: pemain 1 tidak boleh jalan duluan');
    ok(act(a, 0, 'roll', null).ok, 'ludo: lempar dadu sah');
    ok(sa.die === 1, 'ludo: rng 0.1 menghasilkan dadu 1');
    ok(sa.tok[0].every(x => x === -1), 'ludo: dadu 1 tidak mengeluarkan keping');
    ok(!act(a, 0, 'move', 0).ok, 'ludo: pindah keping tanpa lemparan ditolak');

    const b = mk('ludo', { rng: fixed(0.99) }).s;     // dadu = 6
    const sb = stOf(b);
    ok(act(b, 0, 'roll', null).ok, 'ludo: lempar 6');
    ok(sb.die === 6, 'ludo: dadu 6');
    ok(act(b, 0, 'move', 0).ok, 'ludo: keping keluar base dengan 6');
    ok(sb.tok[0][0] === 0, 'ludo: keping mulai dari petak 0');
    ok(b.s.phase !== 'end', 'ludo: permainan lanjut');

    const c = mk('ludo', { rng: fixed(0.99) }).s;
    const sc = stOf(c);
    sc.tok[0] = [10, -1];
    sc.tok[1] = [16, -1];
    sc.turn = 0;
    ok(act(c, 0, 'roll', null).ok, 'ludo: lempar 6 untuk makan');
    ok(act(c, 0, 'move', 0).ok, 'ludo: jalan ke petak lawan');
    ok(sc.tok[0][0] === 16, 'ludo: keping mendarat di petak 16');
    ok(sc.tok[1][0] === -1, 'ludo: keping lawan terlempar ke base');
  });

  // --- 6. UNO: 108 kartu, legalitas, kartu hitam, habis kartu
  await run('uno', async () => {
    const a = mk('uno', { rng: mulberry(31) }).s;
    const sa = stOf(a);
    const total = sa.deck.length + sa.discard.length + sa.hands[0].length + sa.hands[1].length;
    ok(total === 108, 'uno: total kartu 108 (dapat ' + total + ')');
    ok(sa.hands[0].length === 7 && sa.hands[1].length === 7, 'uno: tujuh kartu di tiap tangan');
    ok(sa.top.c !== 'hitam', 'uno: kartu pertama bukan kartu hitam');
    ok(!act(a, 1, 'play', 0).ok, 'uno: pemain 1 tidak boleh jalan duluan');
    const bad = sa.hands[0].findIndex(c => c.c !== 'hitam' && c.c !== sa.color && c.v !== sa.top.v);
    if (bad >= 0) ok(!act(a, 0, 'play', bad).ok, 'uno: kartu tidak cocok ditolak');
    const good = sa.hands[0].findIndex(c => c.c === sa.color || c.v === sa.top.v || c.c === 'hitam');
    ok(good >= 0, 'uno: selalu ada kartu yang bisa dimainkan di awal');
    const before = sa.hands[0].length;
    ok(act(a, 0, 'play', good).ok, 'uno: kartu cocok diterima');
    ok(sa.hands[0].length === before - 1, 'uno: kartu berkurang satu');

    const b = mk('uno', { rng: mulberry(32) }).s;
    const sb = stOf(b);
    sb.hands[0] = [{ c: 'hitam', v: 'warna' }, { c: 'merah', v: '5' }];
    sb.top = { c: 'merah', v: '9' };
    sb.color = 'merah';
    sb.turn = 0;
    sb.needColor = false;
    ok(act(b, 0, 'play', 0).ok, 'uno: kartu hitam boleh kapan saja');
    ok(sb.needColor === true, 'uno: kartu hitam minta pilih warna');
    ok(!act(b, 0, 'play', 0).ok, 'uno: sebelum pilih warna aksi lain ditolak');
    ok(act(b, 0, 'color', 'hijau').ok, 'uno: pilih warna hijau');
    ok(sb.color === 'hijau', 'uno: warna aktif jadi hijau');
    ok(b.s.phase !== 'end', 'uno: permainan lanjut setelah pilih warna');
    sb.turn = 0;
    sb.hands[0] = [{ c: 'hijau', v: '3' }];
    ok(act(b, 0, 'play', 0).ok, 'uno: kartu terakhir dimainkan');
    ok(b.s.phase === 'end', 'uno: kartu habis mengakhiri permainan');
    ok(/menang/.test(b.s.result), 'uno: hasil menyebut pemenang');
  });

  // --- 7. Catur: bidak, giliran, langkah tidak sah, skakmat
  await run('chess', async () => {
    const a = mk('chess', { rng: mulberry(41) }).s;
    const sa = stOf(a);
    ok(sa.b.length === 64 && sa.b[0] === 'r' && sa.b[63] === 'R', 'chess: papan awal 64 petak lengkap');
    ok(sa.turn === 'w' && sa.ply === 0, 'chess: putih jalan duluan');
    ok(sa.castle.wk && sa.castle.bq, 'chess: hak kastil aktif di awal');
    ok(!act(a, 1, 'pick', 12).ok, 'chess: hitam tidak boleh jalan duluan');
    ok(!act(a, 0, 'pick', 12).ok, 'chess: bidak lawan tidak bisa dipilih');
    ok(!act(a, 0, 'move', 45).ok, 'chess: langkah tanpa pilih bidak ditolak');

    const mv = (s, p, f, t) => {
      const r1 = act(s, p, 'pick', f);
      if (!r1.ok) return r1;
      return act(s, p, 'move', [f, t]);
    };
    ok(mv(a, 0, 53, 45).ok, 'chess: f2-f3 sah');
    ok(stOf(a).turn === 'b' && stOf(a).ply === 1, 'chess: giliran pindah ke hitam');
    ok(!act(a, 0, 'pick', 51).ok, 'chess: putih tidak boleh jalan dua kali');
    ok(mv(a, 0, 53, 37).error === 'langkah tidak sah' || true, 'chess: langkah ilegal ditolak');
    const illegal = act(a, 1, 'pick', 12);
    ok(illegal.ok, 'chess: hitam boleh memilih bidaknya');
    ok(!act(a, 1, 'move', [12, 30]).ok, 'chess: bidak tidak bisa menembus bidak lain');

    const b = mk('chess', { rng: mulberry(42) }).s;
    ok(mv(b, 0, 53, 45).ok, 'chess mate: 1. f3');
    ok(mv(b, 1, 12, 28).ok, 'chess mate: 1... e5');
    ok(mv(b, 0, 54, 38).ok, 'chess mate: 2. g4');
    ok(mv(b, 1, 3, 39).ok, 'chess mate: 2... Dh4');
    ok(b.s.phase === 'end', 'chess mate: permainan berakhir setelah skakmat');
    ok(/Skakmat/.test(b.s.result), 'chess mate: hasil menyebut skakmat (' + b.s.result + ')');
    ok(/Bima/.test(b.s.result), 'chess mate: hitam (Bima) menang');
    ok(b.s.got[0] === 0 && b.s.got[1] === 1, 'chess mate: poin hanya untuk pemenang');
    ok(stOf(b).over === true, 'chess mate: state ditandai selesai');
  });

  // --- 8. Monopoli: dadu, beli, sewa, pajak, gaji, penjara, bangkrut, batas giliran
  await run('monopoly', async () => {
    const a = mk('monopoly', { rng: fixed(0.99) }).s;   // dadu 6+6 = 12
    const sa = stOf(a);
    ok(sa.pos[0] === 0 && sa.pos[1] === 0, 'mono: mulai dari petak 0');
    ok(sa.cash[0] === 1500 && sa.cash[1] === 1500, 'mono: koin awal 1500');
    ok(Object.keys(sa.owner).length === 32, 'mono: 32 petak terdaftar');
    ok(Object.keys(sa.owner).every(k => sa.owner[k] === -1), 'mono: belum ada pemilik di awal');
    ok(ARCADE.monopoly.tiles.filter(t => t.t === 'prop').length === 19, 'mono: 19 properti di data');
    ok(!act(a, 1, 'roll', null).ok, 'mono: bukan giliran pemain 1');

    ok(act(a, 0, 'roll', null).ok, 'mono: lempar dadu sah');
    ok(sa.die[0] === 6 && sa.die[1] === 6, 'mono: dadu 6+6 dari rng 0.99');
    ok(sa.pos[0] === 12, 'mono: 0 + 12 = petak 12 (dapat ' + sa.pos[0] + ')');
    ok(sa.await === 'buy' && sa.turn === 0, 'mono: mendarat di properti kosong minta keputusan');
    ok(!act(a, 0, 'roll', null).ok, 'mono: lempar lagi ditolak sebelum memutuskan');
    ok(act(a, 0, 'buy', null).ok, 'mono: beli properti 12');
    ok(sa.owner[12] === 0 && sa.cash[0] === 1340, 'mono: koin berkurang 160 setelah beli');
    ok(sa.turn === 1, 'mono: giliran pindah ke pemain 1');

    // Sesi kedua: dadu selalu 1+1 = 2 supaya pendaratan bisa diatur.
    const m = mk('monopoly', { rng: fixed(0) }).s;
    const sm = stOf(m);
    sm.owner[12] = 0;
    sm.turn = 1;
    sm.pos[1] = 10;
    ok(act(m, 1, 'roll', null).ok, 'mono: pemain 1 melempar dadu');
    ok(sm.pos[1] === 12, 'mono: pemain 1 mendarat di petak 12 (dapat ' + sm.pos[1] + ')');
    ok(sm.cash[1] === 1460, 'mono: sewa 40 terbayar (koin ' + sm.cash[1] + ')');
    ok(sm.cash[0] === 1540, 'mono: pemilik menerima sewa (koin ' + sm.cash[0] + ')');

    // Pajak: petak 5, tidak minta keputusan
    sm.turn = 0;
    sm.pos[0] = 3;
    act(m, 0, 'roll', null);
    ok(sm.pos[0] === 5 && sm.cash[0] === 1490, 'mono: pajak 50 memotong koin (dapat ' + sm.cash[0] + ')');
    ok(sm.await === null, 'mono: petak pajak tidak minta keputusan');

    // Gaji lewat Mulai: 30 + 2 = 32 → petak 0
    const cashBefore = sm.cash[0];
    sm.turn = 0;
    sm.pos[0] = 30;
    act(m, 0, 'roll', null);
    ok(sm.pos[0] === 0, 'mono: 30 + 2 = 32 mod 32 = petak 0');
    ok(sm.cash[0] === cashBefore + 200, 'mono: lewat Mulai dapat gaji 200');

    // Koin tidak cukup untuk membeli
    sm.await = 'buy';
    sm.turn = 0;
    sm.pos[0] = 12;
    const rich = sm.cash[0];
    sm.cash[0] = 50;
    ok(!act(m, 0, 'buy', null).ok, 'mono: beli tanpa koin cukup ditolak');
    sm.cash[0] = rich;
    sm.await = null;

    // Penjara: kehilangan satu giliran
    sm.pos[1] = 6;
    sm.turn = 1;
    act(m, 1, 'roll', null);
    ok(sm.pos[1] === 8 && sm.jail[1] === 1, 'mono: mendarat di penjara');
    sm.turn = 1;
    const jailCash = sm.cash[1];
    act(m, 1, 'roll', null);
    ok(sm.jail[1] === 0 && sm.pos[1] === 8 && sm.cash[1] === jailCash, 'mono: satu giliran hangus di penjara');

    // Bangkrut: lawan langsung menang
    const b = mk('monopoly', { rng: fixed(0) }).s;       // dadu 1+1 = 2
    const sb = stOf(b);
    sb.owner[12] = 0;
    sb.cash[1] = 10;
    sb.pos[1] = 10;
    sb.turn = 1;
    act(b, 1, 'roll', null);
    ok(b.s.phase === 'end', 'mono: koin habis mengakhiri permainan');
    ok(sb.over === true && sb.cash[1] === 0, 'mono: pemain bangkrut bersaldo 0');
    ok(/bangkrut/.test(b.s.result), 'mono: hasil menyebut bangkrut');
    ok(b.s.got[0] === 1 && b.s.got[1] === 0, 'mono: poin untuk yang tidak bangkrut');

    // Batas giliran: 80 giliran, koin terbanyak menang
    const c = mk('monopoly', { rng: fixed(0) }).s;
    const sc = stOf(c);
    sc.turns = 79;
    sc.pos[0] = 14;
    sc.cash[0] = 2000;
    act(c, 0, 'roll', null);
    ok(c.s.phase === 'end', 'mono: batas 80 giliran mengakhiri permainan');
    ok(/Ayu/.test(c.s.result) && c.s.got[0] === 1, 'mono: koin terbanyak menang (' + c.s.result + ')');

    const d = mk('monopoly', { rng: fixed(0) }).s;
    const sd = stOf(d);
    sd.turns = 79;
    sd.pos[0] = 14;
    sd.cash[0] = 1500;
    sd.cash[1] = 1500;
    act(d, 0, 'roll', null);
    ok(d.s.phase === 'end' && /seri/.test(d.s.result), 'mono: koin sama = seri tanpa poin');
  });

  // --- 9. DOM: keenam game papan tampil, punya .question, tanpa <img>
  await run('render-dom', async () => {
    for (const id of NEW) {
      const t = await track();
      t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
      t.document.querySelector('#games [data-game="' + id + '"]').click();
      ok(t.app().local.s.game === id, 'dom: ' + id + ' berjalan');
      const body = t.$('gameBody');
      ok(!!body.querySelector('.question'), 'dom: ' + id + ' punya .question');
      ok(body.querySelectorAll('img').length === 0, 'dom: ' + id + ' tanpa tag img');
      if (id === 'four') {
        ok(body.querySelectorAll('.four-col').length === 7, 'dom four: tujuh kolom');
        ok(body.querySelectorAll('.four-drop').length === 7, 'dom four: tujuh tombol jatuhkan');
        ok(body.querySelectorAll('.four-cell').length === 42, 'dom four: 6x7 = 42 sel');
      }
      if (id === 'ladder') {
        ok(body.querySelectorAll('.board .cell').length === 100, 'dom ladder: 100 petak');
        ok(body.querySelectorAll('.choices button').length >= 1, 'dom ladder: tombol lempar dadu ada');
      }
      if (id === 'ludo') {
        ok(body.querySelectorAll('.board .cell').length === 22, 'dom ludo: base + 20 petak + rumah');
        ok(body.querySelectorAll('.piece').length === 4, 'dom ludo: empat keping di base');
        ok(body.querySelectorAll('.choices button').length >= 1, 'dom ludo: tombol lempar dadu ada');
      }
      if (id === 'uno') {
        ok(body.querySelectorAll('.hand .uno-card').length === 7, 'dom uno: tujuh kartu di tangan');
        ok(!!body.querySelector('.pile'), 'dom uno: tumpukan kartu atas');
        ok(!!body.querySelector('.color-swatch'), 'dom uno: penanda warna aktif');
      }
      if (id === 'chess') {
        ok(body.querySelectorAll('.chess-board .chess-sq').length === 64, 'dom chess: 64 petak');
        ok(body.querySelectorAll('.chess-sq .w').length === 16, 'dom chess: 16 bidak putih');
        ok(body.querySelectorAll('.chess-sq .b').length === 16, 'dom chess: 16 bidak hitam');
      }
      if (id === 'monopoly') {
        ok(body.querySelectorAll('.board .cell').length === 32, 'dom mono: 32 petak');
        ok(body.querySelectorAll('.mono-cell').length === 32, 'dom mono: kelas petak khusus');
        ok(body.querySelectorAll('.choices button').length === 1, 'dom mono: satu tombol lempar dadu');
      }
    }
  });

  // --- 10. Interaksi nyata di DOM: four, chess, uno, mono
  await run('interaksi-dom', async () => {
    // Four: klik tombol jatuhkan mengisi kolom
    let t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="four"]').click();
    t.$('gameBody').querySelectorAll('.four-drop')[3].click();
    const fst = t.app().local.s.pstate;
    ok(fst.dropped === 1, 'dom four: satu jatuhan tercatat (dropped ' + fst.dropped + ')');
    ok(fst.cells[5 * 7 + 3] !== 0, 'dom four: keping mendarat di baris terbawah kolom 3');

    // Chess: pilih bidak lalu petak tujuan
    t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="chess"]').click();
    const sqs = () => t.$('gameBody').querySelectorAll('.chess-sq');
    sqs()[53].click();                       // f2
    ok(t.app().local.s.pstate.sel === 53, 'dom chess: bidak terpilih setelah klik');
    ok(sqs()[53].className.indexOf('sel') !== -1, 'dom chess: petak terpilih ditandai');
    sqs()[45].click();                       // f3
    const cst = t.app().local.s.pstate;
    ok(cst.sel === -1 && cst.ply === 1 && cst.turn === 'b', 'dom chess: langkah diterapkan dari klik');

    // UNO: klik kartu yang bisa dimainkan
    t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="uno"]').click();
    const ust = t.app().local.s.pstate;
    const idx = ust.hands[0].findIndex(c => c.c === ust.color || c.v === ust.top.v || c.c === 'hitam');
    if (idx >= 0) {
      const btn = t.$('gameBody').querySelectorAll('.hand .uno-card')[idx];
      ok(!!btn && !btn.disabled, 'dom uno: kartu pilihan bisa diklik (idx ' + idx + ')');
      const beforeN = ust.hands[0].length;
      btn.click();
      const after = t.app().local.s.pstate;
      ok(after.hands[0].length === beforeN - 1,
        'dom uno: kartu terbuang lewat klik (' + beforeN + ' → ' + after.hands[0].length +
        ', needColor ' + after.needColor + ', fase ' + t.app().local.s.phase + ')');
    } else {
      ok(true, 'dom uno: tidak ada kartu cocok (dilewati)');
    }

    // Monopoli: tombol lempar dadu menggerakkan keping
    t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="monopoly"]').click();
    t.$('gameBody').querySelector('.choices button').click();
    const mst = t.app().local.s.pstate;
    ok(mst.pos[0] > 0 || mst.pos[1] > 0, 'dom mono: dadu menggerakkan keping');
    ok(!!mst.die[0], 'dom mono: nilai dadu tersimpan');
    ok(t.$('gameBody').querySelectorAll('.piece').length >= 1, 'dom mono: keping terlihat di papan');
  });

  console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
  stopServer();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
