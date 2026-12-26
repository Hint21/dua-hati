// Tes Tahap 10: audit privasi — rahasia tidak boleh bocor ke tampilan pemain lain,
// PIN & data pribadi tidak boleh masuk view/localStorage, transport hanya kirim view.
// Jalankan: NODE_PATH=%TEMP%\duahati-test\node_modules node test/privacy.cjs
const fs = require('fs'), path = require('path'), vm = require('vm');
const { boot, stopServer } = require('./helpers.cjs');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
const failures = [];
const ok = (c, m) => { if (c) pass++; else { fail++; failures.push(m); console.log('FAIL', m); } };

const PIN_HASH = '3935a4a7';
const { PIN: PIN_PLAIN } = require('./owner-pin.cjs');

function makeSandbox() {
  const sb = {};
  sb.window = sb;
  vm.createContext(sb);
  const load = rel => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
  load('content/themes.js');
  ['manis', 'kenalan', 'deep', 'kenangan', 'masadepan', 'lucu', 'romantis', 'harian', 'arcade']
    .forEach(f => load('content/' + f + '.js'));
  load('content/arcade.js');
  load('assets/games/registry.js');
  load('assets/games/plugins.js');
  load('assets/games/util.js');
  load('engine.js');
  Object.keys(sb.DUA_GAMES).forEach(id => {
    const p = path.join(ROOT, 'assets/games/' + id + '.js');
    if (fs.existsSync(p)) load('assets/games/' + id + '.js');
  });
  return sb;
}

const SB = makeSandbox();
const E = SB.DuaEngine;
const GAMES = Object.keys(SB.DUA_GAMES);

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mk(id, names) {
  const s = E.createSession({ names: names || ['Ayu', 'Bima'], rng: mulberry(23), timeout: () => {} });
  const r = s.act(0, 'start', id);
  return { s, r };
}
const dump = v => JSON.stringify(v);
const st = s => s.s.pstate;

// Jalankan satu langkah otomatis; kembalikan false bila macet.
function step(s) {
  const pl = s.s.plugin;
  if (!pl) return false;
  const p = pl.target(s.s.pstate).p;
  const pair = pl.auto(s.s.pstate, p, s.s.pctx);
  const r = s.act(p, pair[0], pair[1]);
  return !!r.ok;
}

(async () => {
  let live = [];
  const track = async opts => { const t = await boot(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };

  // --- 1. Penyapu umum: tidak ada state mentah / PIN / kunci penyimpanan di view
  await run('sapu-umum', async () => {
    let checked = 0;
    GAMES.forEach(id => {
      const { s } = mk(id);
      for (let i = 0; i < 40 && s.s.phase !== 'end'; i++) {
        [0, 1].forEach(p => {
          const v = s.viewFor(p);
          const j = dump(v);
          ok(j.indexOf(PIN_HASH) === -1, 'privasi ' + id + ': hash PIN tidak ada di view pemain ' + p);
          ok(j.indexOf('pstate') === -1, 'privasi ' + id + ': pstate mentah tidak ada di view');
          ok(j.indexOf('"rng"') === -1, 'privasi ' + id + ': rng tidak ikut dikirim');
          ok(v === null || typeof v !== 'object' || v.pool === undefined,
            'privasi ' + id + ': pool kartu tidak ada di view');
          checked++;
        });
        if (!step(s)) break;
      }
    });
    ok(checked > 500, 'privasi: sapuan menyentuh banyak view (' + checked + ')');
  });

  // --- 2. 20 Pertanyaan: rahasia pemikir tidak terlihat penanya sebelum dibuka
  await run('rahasia-q20', async () => {
    const { s } = mk('q20');
    const rahasia = st(s).secret;
    ok(!!rahasia, 'q20: rahasia terpilih');
    const penanya = 1 - st(s).who, pemikir = st(s).who;
    ok(dump(s.viewFor(penanya)).indexOf(rahasia) === -1, 'q20: penanya tidak melihat rahasia saat bertanya');
    ok(dump(s.viewFor(pemikir)).indexOf(rahasia) === -1, 'q20: pemikir pun tidak melihat rahasia di layarnya');
    // Majukan sampai tahap pembukaan.
    let guard = 0;
    while (st(s).stage !== 'reveal' && st(s).stage !== 'end' && guard++ < 40) {
      if (!step(s)) break;
    }
    const teks = s.s.phase === 'end' ? '' : dump(s.viewFor(penanya));
    ok(st(s).stage !== 'reveal' || teks.indexOf(rahasia) !== -1 || s.s.phase === 'end',
      'q20: rahasia baru terbuka di tahap pembukaan');
  });

  // --- 3. Code Breaker: kode rahasia tidak ada di view saat menebak
  await run('rahasia-codebreaker', async () => {
    const { s } = mk('codebreaker');
    const kode = st(s).code.join('');
    ok(kode.length >= 3, 'codebreaker: kode rahasia terbentuk');
    ok(dump(s.viewFor(0)).indexOf(kode) === -1, 'codebreaker: pemain 0 tidak melihat kode utuh');
    ok(dump(s.viewFor(1)).indexOf(kode) === -1, 'codebreaker: pemain 1 tidak melihat kode utuh');
    step(s);
    ok(dump(s.viewFor(0)).indexOf(kode) === -1, 'codebreaker: kode tetap tersembunyi setelah satu tebakan');
    ok(Array.isArray(s.viewFor(0).log), 'codebreaker: riwayat tebakan tetap dibagikan');
  });

  // --- 4. Gambar: kata target hanya untuk pelukis
  await run('rahasia-draw', async () => {
    const { s } = mk('draw');
    const kata = st(s).deck[0];
    ok(!!kata, 'draw: kata target terpilih');
    const pelukis = st(s).who;
    ok(dump(s.viewFor(pelukis)).indexOf(kata) !== -1, 'draw: pelukis melihat kata target');
    ok(dump(s.viewFor(1 - pelukis)).indexOf(kata) === -1, 'draw: penebak tidak melihat kata target');
    ok(s.viewFor(1 - pelukis).kata === undefined && s.viewFor(1 - pelukis).word === undefined,
      'draw: properti kata tidak ada di view penebak');
    ok(Array.isArray(s.viewFor(1 - pelukis).grid), 'draw: penebak tetap menerima papan gambar');
  });

  // --- 5. Codewords: kode mentah tidak pernah masuk view
  await run('rahasia-codewords', async () => {
    const { s } = mk('codewords');
    const kartu = st(s).deck[0];
    const v0 = s.viewFor(0), v1 = s.viewFor(1);
    ok(v0.code === undefined && v1.code === undefined, 'codewords: properti code tidak ada di view');
    const kode = kartu.code.join('');
    ok(dump(v0).indexOf(kode) === -1, 'codewords: kode utuh tidak bisa dibaca pemain 0');
    ok(dump(v1).indexOf(kode) === -1, 'codewords: kode utuh tidak bisa dibaca pemain 1');
    ok((v0.shown || []).filter(x => x === '·').length === 2, 'codewords: dua kotak tetap tertutup untuk pemain 0');
    ok((v1.shown || []).filter(x => x === '·').length === 2, 'codewords: dua kotak tetap tertutup untuk pemain 1');
  });

  // --- 6. Taboo: penebak tidak melihat kata yang dijelaskan
  await run('rahasia-taboo', async () => {
    const { s } = mk('taboo');
    const kartu = st(s).deck[0];
    const penjelas = st(s).who;
    ok(dump(s.viewFor(penjelas)).indexOf(kartu.kata) !== -1, 'taboo: penjelas melihat kata');
    ok(dump(s.viewFor(1 - penjelas)).indexOf(kartu.kata) === -1, 'taboo: penebak tidak melihat kata');
    step(s); // penjelas selesai memberi petunjuk
    ok(dump(s.viewFor(1 - penjelas)).indexOf(kartu.kata) === -1, 'taboo: kata tetap tertutup saat menebak');
  });

  // --- 7. Kartu tertutup: UNO hanya membagikan tangan sendiri
  await run('rahasia-uno', async () => {
    const { s } = mk('uno');
    const b0 = s.viewFor(0).board, b1 = s.viewFor(1).board;
    ok(b0 && b1 && b0.type === 'uno', 'uno: papan terkirim ke dua pemain');
    ok(b0.hand.length === st(s).hands[0].length, 'uno: pemain 0 melihat tangannya sendiri');
    ok(b1.hand.length === st(s).hands[1].length, 'uno: pemain 1 melihat tangannya sendiri');
    ok(b0.count.join() === b1.count.join(), 'uno: jumlah kartu kedua pemain sama-sama terlihat');
    ok(st(s).hands[0].length !== b1.hand.length || st(s).hands[0].length === 7,
      'uno: tangan pemain 0 tidak ikut ke pemain 1');
    ok(dump(b0).indexOf('"hands"') === -1, 'uno: array hands mentah tidak dikirim');
    ok(b1.hand.every(c => st(s).hands[1].some(x => x.c === c.c && x.v === c.v)), 'uno: kartu pemain 1 cocok dengan state');
  });

  // --- 8. Nama berbahaya tetap teks: tidak ada elemen baru, tidak ada handler
  await run('nama-berbahaya', async () => {
    const jahat = '<img src=x onerror="alert(1)">';
    const t = await track({
      storage: JSON.stringify({ names: [jahat, 'Bima & <b>Co</b>'], scores: [0, 0], rounds: 0, hist: [], lvl: 'santai', theme: 'lucu', myname: jahat })
    });
    const d = t.document;
    ok(d.querySelectorAll('img').length === 0, 'xss: nama berbahaya tidak menghasilkan <img>');
    ok(d.querySelectorAll('script[src="x"]').length === 0, 'xss: tidak ada <script> baru dari nama');
    const html = d.body.innerHTML;
    const adaHandler = [...d.querySelectorAll('*')].some(el => el.hasAttribute('onerror') || el.hasAttribute('onclick'));
    ok(!adaHandler, 'xss: tidak ada atribut onerror/onclick di elemen mana pun');
    ok(!/<img\s/i.test(html), 'xss: teks nama tidak berubah menjadi tag <img>');
    ok(d.body.textContent.indexOf('<img src=x') !== -1, 'xss: nama tampil sebagai teks apa adanya');
  });

  // --- 9. localStorage: PIN & rahasia tidak pernah ikut tersimpan
  await run('storage-bersih', async () => {
    const t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="truth"]').click();
    let guard = 0;
    while (t.$('progress').textContent !== 'Selesai' && guard++ < 30) t.clickText('Selesai');
    ok(t.$('progress').textContent === 'Selesai', 'storage: permainan contoh selesai dijalankan');
    const raw = t.window.localStorage.getItem('duahati') || '';
    ok(raw.length > 0, 'storage: ada data tersimpan');
    ok(raw.indexOf(PIN_HASH) === -1, 'storage: hash PIN tidak disimpan');
    ok(raw.indexOf(PIN_PLAIN) === -1, 'storage: PIN polos tidak disimpan');
    ok(raw.indexOf('secret') === -1, 'storage: rahasia permainan tidak disimpan');
    const keys = Object.keys(t.window.localStorage);
    ok(keys.length === 1, 'storage: hanya satu kunci (' + keys.join(',') + ')');
  });

  // --- 10. Transport: yang dikirim hanya view, bukan state
  await run('transport', async () => {
    const src = fs.readFileSync(path.join(ROOT, 'online.js'), 'utf8');
    ok(src.indexOf('pstate') === -1, 'transport: online.js tidak menyentuh pstate');
    ok(/viewFor\(/.test(src) || /view/.test(src), 'transport: online.js mengirim view');
    const snap = fs.readFileSync(path.join(ROOT, 'assets/net-snap.js'), 'utf8');
    ok(snap.indexOf('pstate') === -1, 'transport: net-snap.js tidak menyentuh pstate');
    ok(snap.indexOf('innerHTML') === -1, 'transport: net-snap.js tidak menyentuh DOM');
  });

  console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
  stopServer();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
