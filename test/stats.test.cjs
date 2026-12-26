// Tes Tahap 9: penyimpanan berversi, migrasi data lama, statistik, lencana
// dinamis, favorit persisten, timer yang berhenti saat tab tersembunyi,
// dan hormat pada prefers-reduced-motion.
// Jalankan: NODE_PATH=%TEMP%\duahati-test\node_modules node test/stats.test.cjs
const fs = require('fs'), path = require('path'), vm = require('vm');
const { boot, stopServer } = require('./helpers.cjs');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
const failures = [];
const ok = (c, m) => { if (c) pass++; else { fail++; failures.push(m); console.log('FAIL', m); } };

function makeSandbox() {
  const sb = {};
  sb.window = sb;
  vm.createContext(sb);
  const load = rel => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sb, { filename: rel });
  load('content/themes.js');
  load('assets/store.js');
  load('assets/badges.js');
  return sb;
}

const SB = makeSandbox();
const ST = SB.DuaStore, BG = SB.DuaBadges, GAMES = SB.DUA_GAMES, THEMES = SB.DUA_THEMES;
const THEME_IDS = THEMES.map(t => t.id);
const store = raw => ST.parse(raw, { themes: THEME_IDS });
const json = s => JSON.parse(s);

// Data gaya lama (v1): tanpa `v`, tanpa stat/log/fav, hist masih teks.
const V1 = {
  names: ['Ayu', 'Bima'], scores: [3, 2], rounds: 7,
  hist: ['Truth or Dare: 3-2 (1/1/2026) — Ayu menang!', 'Uno: 1-1 — Seri, kalian kompak!'],
  anniv: '2024-02-14', lvl: 'berani', theme: 'deep', myname: 'Ayu',
  muted: true, dark: true, timer: true,
  badges: ['first', 'endgame'], played: { truth: 4, 'theme:deep': 1, _end: 9 }
};

(async () => {
  let live = [];
  const track = async opts => { const t = await boot(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };
  const stored = t => { try { return json(t.window.localStorage.getItem('duahati')); } catch (e) { return null; } };

  // --- 1. Versi & kunci penyimpanan
  await run('versi', async () => {
    ok(ST.VERSION === 2, 'store: versi skema 2');
    ok(ST.KEY === 'duahati', 'store: kunci localStorage tetap duahati');
    const d = ST.base();
    ok(d.v === 2, 'store: data bawaan bertanda v2');
    ok(Array.isArray(d.log) && d.log.length === 0, 'store: log kosong di data bawaan');
    ok(d.stat.sesi === 0 && d.stat.menang.join() === '0,0' && d.stat.seri === 0 && d.stat.koop === 0, 'store: statistik mulai dari nol');
    ok(Array.isArray(d.fav) && d.fav.length === 0, 'store: favorit kosong di data bawaan');
  });

  // --- 2. Migrasi v1 → v2: data lama tidak hilang
  await run('migrasi-v1', async () => {
    const S = store(JSON.stringify(V1));
    ok(S.v === 2, 'migrasi: data lama naik ke v2');
    ok(S.names.join() === 'Ayu,Bima', 'migrasi: nama dipertahankan');
    ok(S.scores.join() === '3,2', 'migrasi: skor dipertahankan');
    ok(S.rounds === 7, 'migrasi: ronde dipertahankan');
    ok(S.hist.length === 2 && S.hist[0].indexOf('Truth or Dare') === 0, 'migrasi: riwayat teks dipertahankan');
    ok(S.anniv === '2024-02-14' && S.myname === 'Ayu', 'migrasi: tanggal & nama pribadi dipertahankan');
    ok(S.lvl === 'berani' && S.theme === 'deep', 'migrasi: level & tema dipertahankan');
    ok(S.muted && S.dark && S.timer, 'migrasi: sakelar suara/gelap/timer dipertahankan');
    ok(S.badges.join() === 'first,endgame', 'migrasi: lencana dipertahankan');
    ok(S.played.truth === 4 && S.played._end === 9 && S.played['theme:deep'] === 1, 'migrasi: hitungan main dipertahankan');
    ok(Array.isArray(S.log) && S.log.length === 0, 'migrasi: log terstruktur mulai kosong');
    ok(S.stat.sesi === 0 && S.stat.menang.join() === '0,0', 'migrasi: statistik mulai dari nol');
    ok(Array.isArray(S.fav) && S.fav.length === 0, 'migrasi: favorit mulai kosong');
  });

  // --- 3. Data rusak / aneh tidak menjatuhkan aplikasi
  await run('data-rusak', async () => {
    const a = store('{bukan json');
    ok(a.names.join() === 'Pemain 1,Pemain 2', 'rusak: JSON rusak → nama bawaan');
    ok(a.scores.join() === '0,0' && a.rounds === 0, 'rusak: angka kembali nol');
    const b = store(42);
    ok(b.v === 2 && b.hist.length === 0, 'rusak: bukan objek → data bawaan');
    const c = store(null);
    ok(c.theme === 'mix', 'rusak: tanpa data → tema mix');
    const d = store({ names: ['', 'Bima'], scores: ['x', Infinity], rounds: 'banyak', hist: 'bukan larik', badges: [1, 'ok', null], played: { truth: -3, uno: '2' }, theme: 'tidak-ada' });
    ok(d.names[0] === 'Pemain 1' && d.names[1] === 'Bima', 'rusak: nama kosong diganti bawaan');
    ok(d.scores.join() === '0,0', 'rusak: skor bukan angka → 0');
    ok(d.rounds === 0, 'rusak: ronde bukan angka → 0');
    ok(Array.isArray(d.hist) && d.hist.length === 0, 'rusak: hist bukan larik → kosong');
    ok(d.badges.join() === 'ok', 'rusak: lencana bukan teks dibuang');
    ok(!d.played.truth && d.played.uno === 2, 'rusak: hitungan negatif dibuang, teks angka diterima');
    ok(d.theme === 'mix', 'rusak: tema tak dikenal → mix');
    const e = store({ names: ['Nama Yang Sangat Panjang Sekali Sampai Dua Puluh Huruf'] });
    ok(e.names[0].length === 18, 'rusak: nama dipotong 18 huruf');
  });

  // --- 4. Pemotongan isi berlebih
  await run('potong', async () => {
    const big = store({
      hist: Array.from({ length: 20 }, (_, i) => 'h' + i),
      badges: Array.from({ length: 80 }, (_, i) => 'b' + i),
      fav: Array.from({ length: 120 }, (_, i) => 'f' + i),
      log: Array.from({ length: 40 }, (_, i) => ({ game: 'g' + i, skor: [1, 0] })),
      played: { truth: 999999 }
    });
    ok(big.hist.length === 10, 'potong: riwayat teks maksimal 10');
    ok(big.badges.length === 60, 'potong: lencana maksimal 60');
    ok(big.fav.length === 80, 'potong: favorit maksimal 80');
    ok(big.log.length === 20, 'potong: log maksimal 20');
    ok(big.played.truth === 100000, 'potong: hitungan main dibatasi');
  });

  // --- 5. addResult: statistik, log, dan pemenang
  await run('addResult', async () => {
    const S = ST.base();
    const r1 = ST.addResult(S, { game: 'truth', title: 'Truth or Dare', got: [5, 2], result: 'Ayu menang!', at: '2026-12-26' });
    ok(S.stat.sesi === 1 && S.stat.menang[0] === 1 && S.stat.menang[1] === 0, 'hasil: sesi 1, menang pemain 0');
    ok(r1.menang === 0 && r1.seri === false, 'hasil: pemenang dilaporkan pemain 0');
    ok(S.stat.koop === 1, 'hasil: dua-duanya dapat poin = kompak');
    ok(S.log.length === 1 && S.log[0].game === 'truth' && S.log[0].title === 'Truth or Dare', 'hasil: log terstruktur terisi');
    ok(S.log[0].skor.join() === '5,2' && S.log[0].res === 'Ayu menang!', 'hasil: skor & keterangan tercatat');

    const r2 = ST.addResult(S, { game: 'uno', title: 'Uno', got: [2, 2], result: 'Seri, kalian kompak!' });
    ok(r2.seri === true && r2.menang === -1, 'hasil: seri dikenali');
    ok(S.stat.seri === 1 && S.stat.sesi === 2, 'hasil: seri menambah sesi');
    ok(S.stat.koop === 2, 'hasil: seri juga dihitung kompak');
    ok(S.log[0].game === 'uno', 'hasil: entri terbaru di depan');

    const r3 = ST.addResult(S, { game: 'four', title: 'Empat Sejajar', got: ['1', 0] });
    ok(r3.menang === 0 && S.stat.menang[0] === 2, 'hasil: skor berbentuk teks tetap dihitung');
    ok(S.stat.koop === 2, 'hasil: satu pemain nol poin tidak dihitung kompak');

    for (let i = 0; i < 25; i++) ST.addResult(S, { game: 'x' + i, got: [0, 1] });
    ok(S.log.length === 20, 'hasil: log dibatasi 20 entri');
    ok(S.stat.sesi === 28, 'hasil: sesi menumpuk tanpa batas log');

    const rusak = ST.base();
    ST.addResult(rusak, null);
    ok(rusak.stat.sesi === 1 && rusak.log.length === 1, 'hasil: info kosong tetap tercatat aman');

    const teks = ST.serialize(S);
    ok(typeof teks === 'string' && json(teks).stat.sesi === 28, 'hasil: serialize bisa dibaca balik');
    ok(ST.serialize(null).indexOf('"v":2') !== -1, 'hasil: serialize data kosong memakai bentuk bawaan');
  });

  // --- 6. Timer: berhenti saat tab tersembunyi / dialog terbuka
  await run('timer', async () => {
    ok(ST.fmt(30) === '0:30', 'timer: format 30 detik');
    ok(ST.fmt(9) === '0:09', 'timer: format dua digit');
    ok(ST.fmt(0) === '0:00', 'timer: format nol');
    let s = ST.tick({ left: 30 });
    ok(s.left === 29 && s.kind === 'tick', 'timer: 30 → 29 normal');
    s = ST.tick({ left: 11 });
    ok(s.left === 10 && s.kind === 'low', 'timer: 11 → 10 masuk zona low');
    s = ST.tick({ left: 1 });
    ok(s.left === 0 && s.kind === 'out', 'timer: 1 → habis');
    s = ST.tick({ left: 0 });
    ok(s.kind === 'out' && s.left === 0, 'timer: sudah habis tetap out');
    const h = ST.tick({ left: 20, hidden: true });
    ok(h.left === 20 && h.kind === 'idle', 'timer: tab tersembunyi → waktu berhenti');
    const o = ST.tick({ left: 20, overlay: true });
    ok(o.left === 20 && o.kind === 'idle', 'timer: dialog terbuka → waktu berhenti');
    const both = ST.tick({ left: 5, hidden: true, overlay: true });
    ok(both.left === 5 && both.kind === 'idle', 'timer: dua-duanya → tetap berhenti');
    ok(ST.tick({}).kind === 'out', 'timer: tanpa data dianggap habis, bukan error');
  });

  // --- 7. prefers-reduced-motion
  await run('gerak-minim', async () => {
    ok(ST.motionOk({ matches: true }) === false, 'gerak: reduce → animasi dimatikan');
    ok(ST.motionOk({ matches: false }) === true, 'gerak: tanpa preferensi → animasi boleh');
    ok(ST.motionOk(null) === true, 'gerak: matchMedia tidak ada → animasi boleh');
    ok(ST.motionOk(undefined) === true, 'gerak: undefined → animasi boleh');
  });

  // --- 8. Lencana dinamis dari katalog
  await run('lencana', async () => {
    const list = BG.list(GAMES);
    const ids = list.map(b => b.id);
    const gameCount = Object.keys(GAMES).length;
    ok(gameCount === 31, 'lencana: katalog 31 game (dapat ' + gameCount + ')');
    ok(list.length === BG.BASE.length + gameCount, 'lencana: 8 dasar + satu per game = ' + list.length);
    ok(BG.BASE.length === 8, 'lencana: delapan lencana perjalanan');
    ok(list[0].id === 'first' && list[7].id === 'endgame', 'lencana: lencana dasar tetap di depan');
    ok(list.every(b => b.id && b.icon && b.name && b.desc), 'lencana: setiap entri punya id/ikon/nama/deskripsi');
    ok(new Set(ids).size === ids.length, 'lencana: tidak ada id ganda');
    ok(ids.indexOf('main:truth') !== -1 && ids.indexOf('main:badminton') !== -1, 'lencana: satu lencana per game (truth, badminton)');
    const t = BG.find(GAMES, 'main:truth');
    ok(!!t && t.name === GAMES.truth.title && t.icon === GAMES.truth.emoji, 'lencana: nama & ikon diambil dari katalog');
    ok(/Mainkan Truth or Dare sekali/.test(t.desc), 'lencana: deskripsi menyebut nama game (' + t.desc + ')');
    ok(BG.find(GAMES, 'tidak-ada') === null, 'lencana: id asing mengembalikan null');
    ok(BG.list({}).length === 8, 'lencana: tanpa game tinggal lencana dasar');
    ok(BG.list(null).length === 8, 'lencana: daftar game kosong aman');
  });

  // --- 9. Halaman: data lama dimigrasi & disimpan kembali sebagai v2
  await run('boot-migrasi', async () => {
    const t = await track({ storage: JSON.stringify(V1) });
    ok(t.$('statSesi').textContent === '0', 'dom: sesi lama tidak dikarang ulang');
    ok(t.$('statMenang').textContent === '0 – 0', 'dom: menang mulai 0 – 0');
    ok(t.$('statSeri').textContent === '0' && t.$('statKoop').textContent === '0', 'dom: seri & kompak mulai 0');
    const bc = t.$('badgeCount').textContent;
    ok(new RegExp('^3/' + BG.list(GAMES).length + ' lencana$').test(bc), 'dom: hitungan lencana memakai daftar dinamis (' + bc + ')');
    ok(t.$('hist').textContent.includes('Truth or Dare'), 'dom: riwayat lama tetap tampil');
    ok(t.$('score1').textContent === '3' && t.$('score2').textContent === '2', 'dom: skor lama tetap tampil');

    // Setiap penyimpanan berikutnya menulis bentuk v2.
    t.document.querySelector('#games [data-fav="truth"]').click();
    const st = stored(t);
    ok(st && st.v === 2, 'dom: simpan berikutnya bertanda v2');
    ok(Array.isArray(st.log) && Array.isArray(st.fav) && !!st.stat, 'dom: bentuk v2 punya log/fav/stat');
    ok(st.fav.indexOf('truth') !== -1, 'dom: favorit tersimpan');
    ok(st.hist.length === 2 && st.names.join() === 'Ayu,Bima', 'dom: data lama tidak hilang setelah disimpan');
  });

  // --- 10. Halaman: main sampai selesai → statistik, log, lencana game
  await run('boot-statistik', async () => {
    const t = await track();
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="truth"]').click();
    let guard = 0;
    while (t.$('progress').textContent !== 'Selesai' && guard++ < 30) {
      if (guard <= 3) t.clickText('Selesai'); else t.clickText('Lewati');
    }
    ok(t.$('progress').textContent === 'Selesai', 'dom: permainan truth selesai');
    const st = stored(t);
    ok(st && st.v === 2, 'dom: tersimpan sebagai v2');
    ok(st.stat.sesi === 1, 'dom: satu sesi tercatat (dapat ' + (st && st.stat && st.stat.sesi) + ')');
    ok(st.stat.menang[0] === 1 && st.stat.menang[1] === 0, 'dom: kemenangan pemain 0 tercatat');
    ok(st.stat.seri === 0, 'dom: bukan seri');
    ok(st.stat.koop === 1, 'dom: dua-duanya dapat poin = kompak');
    ok(Array.isArray(st.log) && st.log.length === 1, 'dom: satu entri log');
    ok(st.log[0].game === 'truth' && st.log[0].title === 'Truth or Dare', 'dom: log menyimpan id & judul');
    ok(st.log[0].skor[0] === 2 && st.log[0].skor[1] === 1, 'dom: log menyimpan skor akhir');
    ok(st.badges.indexOf('main:truth') !== -1, 'dom: lencana main:truth terbuka');
    ok(st.badges.indexOf('first') !== -1, 'dom: lencana first terbuka');
    ok(st.played.truth === 1, 'dom: hitungan main truth naik');
    // Kembali ke beranda: kartu statistik ikut berubah.
    t.clickText('Ganti game');
    ok(t.$('statSesi').textContent === '1', 'dom: kartu sesi terisi setelah main');
    ok(t.$('statMenang').textContent === '1 – 0', 'dom: kartu menang terisi (dapat ' + JSON.stringify(t.$('statMenang').textContent) + ')');
    ok(t.$('statKoop').textContent === '1', 'dom: kartu kompak terisi');
  });

  // --- 11. Favorit & riwayat tetap ada setelah halaman dimuat ulang
  await run('boot-favorit', async () => {
    const t = await track();
    const favs = t.document.querySelectorAll('#games .fav-btn');
    ok(favs.length === 31, 'dom: setiap kartu punya tombol favorit');
    t.document.querySelector('#games [data-fav="emoji"]').click();
    ok(t.document.querySelectorAll('#games .fav-btn.on').length === 1, 'dom: favorit tertanda');
    const st = stored(t);
    ok(st.fav.join() === 'emoji', 'dom: favorit tersimpan (dapat ' + (st && st.fav && st.fav.join()) + ')');
    t.close();
    live = live.filter(x => x !== t);

    const t2 = await track({ storage: JSON.stringify(st) });
    ok(t2.document.querySelectorAll('#games .fav-btn.on').length === 1, 'dom: favorit bertahan setelah muat ulang');
    t2.document.querySelector('#games [data-fav="emoji"]').click();
    ok(t2.document.querySelectorAll('#games .fav-btn.on').length === 0, 'dom: favorit bisa dilepas');
    ok(stored(t2).fav.length === 0, 'dom: pelepasan favorit tersimpan');
  });

  // --- 12. Gelap, suara, dan timer tetap tersimpan (regresi penyimpanan)
  await run('boot-sakelar', async () => {
    const t = await track({ storage: JSON.stringify({ names: ['Ayu', 'Bima'], dark: true, muted: true, timer: true, theme: 'lucu' }) });
    ok(t.document.documentElement.classList.contains('dark'), 'dom: mode gelap dipulihkan');
    ok(t.app().local.s.theme === 'lucu', 'dom: tema dipulihkan');
    t.document.querySelector('#games [data-fav="truth"]').click();
    const st = stored(t);
    ok(st && st.muted === true && st.timer === true, 'dom: sakelar suara/timer tetap di data');
    ok(st.v === 2, 'dom: data baru disimpan bertanda v2 saat ada perubahan');
  });

  console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
  stopServer();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
