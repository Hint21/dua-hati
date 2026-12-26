// Tes Tahap 8: Badminton Duel + protokol realtime (fisika 1/60, set 11 poin,
// best-of-three, snapshot 15 Hz, interpolasi, DOM).
// Jalankan: NODE_PATH=%TEMP%\duahati-test\node_modules node test/games.arcade.test.cjs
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
  ['manis', 'kenalan', 'deep', 'kenangan', 'masadepan', 'lucu', 'romantis', 'harian', 'arcade']
    .forEach(f => load('content/' + f + '.js'));
  load('assets/games/registry.js');
  load('assets/games/plugins.js');
  load('assets/games/util.js');
  load('assets/net-snap.js');
  load('engine.js');
  load('assets/games/badminton.js');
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
const E = SB.DuaEngine, SNAP = SB.DuaSnap;
const COURT = { w: 100, h: 60 }, PAD_H = 14, DT = 1 / 60;

function mk(opts) {
  const o = opts || {};
  const s = E.createSession({ names: ['Ayu', 'Bima'], rng: o.rng || mulberry(17), timeout: () => {} });
  const r = s.act(0, 'start', 'badminton');
  return { s, r };
}
const stOf = s => s.s.pstate;
const act = (s, p, a, v) => s.act(p, a, v);

// Sidik jari keadaan fisika: dipakai untuk membuktikan determinisme.
function finger(s) {
  const st = stOf(s);
  return JSON.stringify({
    kok: [st.kok.x.toFixed(4), st.kok.y.toFixed(4), st.kok.vx.toFixed(4), st.kok.vy.toFixed(4)],
    pad: st.pad.map(v => v.toFixed(4)), skor: st.skor, set: st.set, ticks: st.ticks, mode: st.mode
  });
}

// Beri satu angka pada pemain `w` dengan membuat kok keluar dari sisi lawannya.
// Pemukul ditaruh jauh dari lintasan supaya pasti meleset.
function givePoint(s, w) {
  const st = stOf(s);
  st.mode = 'rally';
  st.rally = 0;
  st.pad = [COURT.h - PAD_H / 2, COURT.h - PAD_H / 2];   // y = 53, kok di y 30
  st.kok = w === 1
    ? { x: 3, y: 30, vx: -100, vy: 0 }                   // keluar kiri → poin pemain 1
    : { x: COURT.w - 3, y: 30, vx: 100, vy: 0 };         // keluar kanan → poin pemain 0
  return act(s, 0, 'tick', 8);
}

(async () => {
  let live = [];
  const track = async opts => { const t = await boot(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };
  const noLoop = w => { w.DUA_NO_AUTO_LOOP = true; };

  // --- 1. Katalog: badminton jadi game ke-31, adapter arkade
  await run('katalog', async () => {
    const t = await track({ beforeParse: noLoop });
    const R = t.window.DUA_REGISTRY, P = t.window.DUA_PLUGINS, C = t.window.DUA_CATALOG;
    ok(t.document.querySelectorAll('#games [data-game]').length === 31, 'katalog: 31 kartu game');
    ok(R.size() === 31, 'registry: 31 adapter terdaftar (dapat ' + R.size() + ')');
    ok(P.size() === 22, 'plugins: 22 aturan terdaftar (dapat ' + P.size() + ')');
    ok(P.has('badminton'), 'plugins: aturan badminton ada');
    ok(P.get('badminton').realtime === true, 'plugins: badminton ditandai realtime');
    ok(R.get('badminton').kind === 'arcade', 'registry: badminton kind=arcade');
    const how = R.get('badminton').how;
    ok(!!how && Array.isArray(how.steps) && how.steps.length >= 3, 'instruksi: >= 3 langkah');
    ok(!!how.alat && !!how.menang && !!how.tips, 'instruksi: alat/menang/tips terisi');
    ok(C.meta('badminton').cat === 'arkade', 'katalog-meta: badminton kategori arkade');
    ok(C.meta('badminton').players === 2, 'katalog-meta: badminton dua pemain');
    ok(!!t.window.DUA_ARCADE.badminton, 'arcade: data badminton termuat');
    ok(t.window.DUA_ARCADE.badminton.setPoin === 11 && t.window.DUA_ARCADE.badminton.setMenang === 2,
      'arcade: set 11 poin, menang 2 set');
  });

  // --- 2. Fisika deterministik: aksi sama → keadaan sama, persis
  await run('fisika-deterministik', async () => {
    const jalankan = () => {
      const { s } = mk({ rng: mulberry(7) });
      act(s, 0, 'serve', null);
      for (let i = 0; i < 40; i++) {
        act(s, i % 2, 'move', 20 + (i % 5) * 4);
        act(s, 0, 'tick', 3);
      }
      return finger(s);
    };
    const a = jalankan(), b = jalankan();
    ok(a === b, 'fisika: dua sesi identik menghasilkan keadaan identik');
    const st = stOf(mk().s);
    ok(st.kok.x === COURT.w / 2 && st.kok.y === COURT.h / 2, 'fisika: kok mulai di tengah lapangan');
    ok(st.pad[0] === COURT.h / 2 && st.pad[1] === COURT.h / 2, 'fisika: pemukul mulai di tengah');
    ok(st.setPoin === 11 && st.setMenang === 2, 'fisika: salinan aturan dari data arcade');

    // Kok memantul di dinding atas/bawah, tidak pernah keluar lapangan.
    const { s } = mk();
    act(s, 0, 'serve', null);
    const st2 = stOf(s);
    let aman = true;
    for (let i = 0; i < 120; i++) {
      act(s, 0, 'tick', 1);
      if (st2.mode !== 'rally') break;
      if (st2.kok.y < 0 || st2.kok.y > COURT.h) aman = false;
    }
    ok(aman, 'fisika: kok tidak pernah keluar lapangan secara vertikal');
  });

  // --- 3. Pemukul: gerak dibatasi ukuran lapangan
  await run('pemukul', async () => {
    const { s } = mk();
    const st = stOf(s);
    ok(act(s, 0, 'move', 30).ok, 'pemukul: gerak angka diterima');
    ok(st.pad[0] === 30, 'pemukul: posisi tersimpan apa adanya');
    act(s, 0, 'move', -50);
    ok(st.pad[0] === PAD_H / 2, 'pemukul: mentok atas di ' + (PAD_H / 2) + ' (dapat ' + st.pad[0] + ')');
    act(s, 0, 'move', 999);
    ok(st.pad[0] === COURT.h - PAD_H / 2, 'pemukul: mentok bawah (' + st.pad[0] + ')');
    act(s, 0, 'move', { p: 1, y: 12 });
    ok(st.pad[1] === 12, 'pemukul: aksi bergaya {p,y} menggerakkan pemain 1');
    ok(st.pad[0] === COURT.h - PAD_H / 2, 'pemukul: pemain 0 tidak ikut bergeser');
    ok(!act(s, 0, 'move', 'tengah').ok, 'pemukul: posisi bukan angka ditolak');
    ok(!act(s, 0, 'move', NaN).ok, 'pemukul: NaN ditolak');
    ok(!act(s, 0, 'tick_tidak_ada', 1).ok, 'aksi asing ditolak');
  });

  // --- 4. Servis: hanya pemegang servis, hanya saat kok mati
  await run('servis', async () => {
    const { s } = mk();
    const st = stOf(s);
    ok(st.mode === 'serve', 'servis: permainan mulai dalam mode servis');
    ok(!act(s, 1, 'serve', null).ok, 'servis: pemain 1 tidak boleh servis duluan');
    ok(act(s, 0, 'serve', null).ok, 'servis: pemain 0 melakukan servis');
    ok(st.mode === 'rally', 'servis: mode berubah jadi rally');
    ok(st.kok.vx > 0, 'servis: kok melaju ke kanan setelah servis pemain 0');
    ok(!act(s, 0, 'serve', null).ok, 'servis: servis kedua saat rally ditolak');

    // Servis pemain 1 melaju ke kiri, dan sudutnya deterministik dari jumlah tick.
    const b = mk().s;
    const sb = stOf(b);
    sb.server = 1; sb.ticks = 5;
    ok(act(b, 1, 'serve', null).ok, 'servis: pemain 1 melakukan servis');
    ok(sb.kok.vx < 0, 'servis: kok melaju ke kiri setelah servis pemain 1');
    ok(sb.kok.vy === ((5 % 7) - 3) * 7, 'servis: sudut dari jumlah tick, bukan acak');
    ok(/servis/i.test(sb.last), 'servis: catatan menyebut servis (' + sb.last + ')');
  });

  // --- 5. Tick: dijeda berhenti, satu aksi maksimal 30 langkah
  await run('tick', async () => {
    const { s } = mk();
    const st = stOf(s);
    ok(act(s, 0, 'tick', 10).ok, 'tick: tick saat kok mati tidak error');
    ok(st.ticks === 0, 'tick: waktu tidak maju saat mode servis');

    act(s, 0, 'serve', null);
    act(s, 0, 'tick', 500);
    ok(st.ticks === 30, 'tick: satu aksi dibatasi 30 langkah (dapat ' + st.ticks + ')');

    ok(act(s, 0, 'pause', null).ok, 'tick: jeda diterima');
    const beku = st.ticks;
    ok(st.paused === true, 'tick: status jeda tersimpan');
    ok(act(s, 0, 'tick', 5).ok, 'tick: tick saat jeda tidak error');
    ok(st.ticks === beku, 'tick: waktu beku saat dijeda');
    ok(act(s, 0, 'resume', null).ok, 'tick: lanjut diterima');
    ok(act(s, 0, 'tick', 2).ok, 'tick: jalan lagi setelah lanjut');
    ok(st.ticks === beku + 2, 'tick: dua langkah setelah lanjut (dapat ' + st.ticks + ')');
  });

  // --- 6. Angka & set: 11 poin menutup set, skor kembali 0, ronde tercatat
  await run('skor-set', async () => {
    const { s } = mk();
    const st = stOf(s);
    givePoint(s, 1);
    ok(st.skor[1] === 1, 'skor: pemain 1 dapat 1 angka (dapat ' + st.skor[1] + ')');
    ok(st.mode === 'serve', 'skor: mode kembali ke servis');
    ok(st.server === 0, 'skor: yang kalah rally melakukan servis');
    ok(/mencetak angka/.test(st.last), 'skor: catatan menyebut angka (' + st.last + ')');

    const b = mk().s;
    const sb = stOf(b);
    sb.skor = [10, 4];
    givePoint(b, 0);
    ok(sb.set[0] === 1, 'set: 11 poin menutup set pertama (dapat ' + sb.set[0] + ')');
    ok(sb.skor[0] === 0 && sb.skor[1] === 0, 'set: skor kembali 0–0');
    ok(b.s.rounds === 1, 'set: satu ronde tercatat (dapat ' + b.s.rounds + ')');
    ok(b.s.phase !== 'end', 'set: permainan lanjut setelah set pertama');
    ok(/Set untuk Ayu/.test(sb.last), 'set: catatan menyebut pemenang set (' + sb.last + ')');

    // 10–10 tetap harus dua angka selisih? Tidak: aturan di sini murni 11 poin.
    const c = mk().s;
    const sc = stOf(c);
    sc.skor = [10, 10];
    givePoint(c, 1);
    ok(sc.set[1] === 1 && sc.skor[0] === 0, 'set: 11 poin lawan juga menutup set');
  });

  // --- 7. Best-of-three: dua set lebih dulu menang, permainan berakhir
  await run('best-of-three', async () => {
    const { s } = mk();
    const st = stOf(s);
    st.set = [1, 0];
    st.skor = [10, 3];
    givePoint(s, 0);
    ok(st.over === true, 'menang: permainan ditandai selesai');
    ok(st.mode === 'over', 'menang: mode menjadi over');
    ok(s.s.phase === 'end', 'menang: fase end');
    ok(s.s.got[0] === 1 && s.s.got[1] === 0, 'menang: satu poin untuk pemain 0');
    ok(s.s.scores[0] === s.s.got[0], 'menang: skor konsisten dengan got');
    ok(/Ayu menang! 2–0 set/.test(s.s.result), 'menang: hasil menyebut skor set (' + s.s.result + ')');
    ok(!act(s, 0, 'tick', 1).ok, 'menang: aksi setelah selesai ditolak');

    // Kalau lawan yang menyamakan, set ketiga tetap dimainkan.
    const b = mk().s;
    const sb = stOf(b);
    sb.set = [1, 1];
    sb.skor = [5, 10];
    givePoint(b, 1);
    ok(sb.set[1] === 2 && sb.over === true, 'menang: best-of-three selesai di set ketiga');
    ok(b.s.got[1] === 1 && b.s.got[0] === 0, 'menang: poin untuk pemain 1');
  });

  // --- 8. Protokol realtime: snapshot 15 Hz + interpolasi tamu
  await run('snap-protokol', async () => {
    ok(SNAP.SNAP_HZ === 15, 'snap: laju 15 Hz');
    ok(Math.abs(SNAP.SNAP_MS - 1000 / 15) < 1e-9, 'snap: jarak antar snapshot 66,67 ms');

    let clock = 0, terkirim = [];
    const s = SNAP.snapshotter(v => terkirim.push(v), { now: () => clock });
    ok(s.push({ x: 0 }) === true, 'snap: push pertama langsung kirim');
    ok(s.sent === 1, 'snap: jumlah kiriman 1');
    clock = 10; s.push({ x: 1 });
    clock = 20; s.push({ x: 2 });
    ok(s.sent === 1, 'snap: dalam jendela 66 ms tidak mengirim lagi');
    ok(s.dropped === 2, 'snap: dua snapshot tertahan (dapat ' + s.dropped + ')');
    ok(s.pending && s.pending.x === 2, 'snap: yang tertahan adalah yang terbaru');
    ok(s.flush() === false, 'snap: flush sebelum jatah waktu ditolak');
    clock = 70;
    ok(s.flush() === true, 'snap: flush setelah 66 ms mengirim');
    ok(s.sent === 2 && terkirim[1].x === 2, 'snap: snapshot terbaru yang dikirim');
    ok(s.pending === null, 'snap: antrean kosong setelah flush');
    ok(s.flush() === false, 'snap: flush tanpa antrean tidak mengirim');

    // Pengirim yang melempar error tidak boleh menjatuhkan host.
    let n = 0;
    const bad = SNAP.snapshotter(() => { n++; throw new Error('jaringan putus'); }, { now: () => n * 1000 });
    ok(bad.push({ x: 1 }) === false, 'snap: pengirim error → push mengembalikan false');
    ok(bad.sent === 0, 'snap: pengirim error tidak dihitung terkirim');
    ok(n === 1, 'snap: pengirim tetap dipanggil sekali');

    // Interpolasi angka, larik, dan objek bersarang.
    ok(SNAP.lerp(10, 20, 0.5) === 15, 'snap: lerp 10→20 di 0,5 = 15');
    ok(SNAP.clamp01(-4) === 0 && SNAP.clamp01(9) === 1, 'snap: clamp01 membatasi 0..1');
    ok(SNAP.interp(0, 10, 0.25) === 2.5, 'snap: interp angka');
    ok(SNAP.interp(0, 10, 3) === 10, 'snap: interp t di atas 1 dijepit');
    const arr = SNAP.interp([0, 10], [10, 20], 0.5);
    ok(arr[0] === 5 && arr[1] === 15, 'snap: interp larik');
    const obj = SNAP.interp({ a: { x: 0 }, b: 1 }, { a: { x: 8 }, b: 3 }, 0.5);
    ok(obj.a.x === 4 && obj.b === 2, 'snap: interp objek bersarang');
    ok(SNAP.interp({ a: 1 }, { b: 2 }, 0.5).b === 2, 'snap: interp objek mengikuti kunci snapshot terbaru');

    // Riwayat tamu: simpan terbatas, beri posisi yang dihaluskan.
    const buf = SNAP.buffer({ max: 4 });
    ok(buf.push({ x: 0 }, 0) === 1, 'snap: buffer menerima snapshot pertama');
    buf.push({ x: 10 }, 100);
    buf.push({ x: 20 }, 200);
    ok(buf.size === 3, 'snap: buffer menyimpan 3 snapshot');
    ok(buf.at(200, 100).x === 10, 'snap: at() menggambar 100 ms ke belakang (dapat ' + buf.at(200, 100).x + ')');
    const mid = buf.at(150, 0);
    ok(mid.x === 15, 'snap: at() menginterpolasi di tengah (dapat ' + mid.x + ')');
    buf.push({ x: 30 }, 300); buf.push({ x: 40 }, 400); buf.push({ x: 50 }, 500);
    ok(buf.size === 4, 'snap: buffer memotong ke batas max (dapat ' + buf.size + ')');
    buf.clear();
    ok(buf.size === 0 && buf.at(0, 0) === null, 'snap: buffer kosong mengembalikan null');
    const satu = SNAP.buffer();
    satu.push({ x: 7 }, 0);
    ok(satu.at(999, 0).x === 7, 'snap: satu snapshot dipakai apa adanya');
  });

  // --- 9. DOM: lapangan, pemukul, kok, HUD, tombol
  await run('render-dom', async () => {
    const t = await track({ beforeParse: noLoop });
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="badminton"]').click();
    ok(t.app().local.s.game === 'badminton', 'dom: badminton berjalan');
    const body = t.$('gameBody');
    ok(!!body.querySelector('.question'), 'dom: punya .question');
    ok(/servis/i.test(t.q()), 'dom: pertanyaan menyebut servis (' + t.q() + ')');
    ok(body.querySelectorAll('img').length === 0, 'dom: tanpa tag img');
    ok(body.querySelectorAll('.court').length === 1, 'dom: satu lapangan');
    ok(body.querySelectorAll('.court .court-net').length === 1, 'dom: ada net di tengah');
    ok(body.querySelectorAll('.court .paddle').length === 2, 'dom: dua pemukul');
    ok(body.querySelectorAll('.court .shuttle').length === 1, 'dom: satu kok');
    ok(body.querySelectorAll('.court-hud span').length === 3, 'dom: HUD set, skor, kendali');
    ok(body.querySelectorAll('.court-pad .court-btn').length === 4, 'dom: empat tombol pemukul');
    ok(body.querySelectorAll('.choices button').length === 1, 'dom: satu tombol aksi (servis)');
    const court = body.querySelector('.court');
    ok(/Lapangan badminton/.test(court.getAttribute('aria-label') || ''), 'dom: lapangan punya aria-label');
    ok(/Skor Ayu 0, Bima 0/.test(court.getAttribute('aria-label') || ''), 'dom: aria-label menyebut skor');
    const pad0 = body.querySelector('.paddle.p0');
    ok(!!pad0 && /%$/.test(pad0.style.top), 'dom: pemukul 0 diposisikan persen');
    ok(pad0.style.left === '3%', 'dom: pemukul 0 di kiri (' + pad0.style.left + ')');
    ok(body.querySelector('.paddle.p1').style.left === '97%', 'dom: pemukul 1 di kanan');

    // Servis milik pemain 1 → satu HP berpindah tangan ke pemain 1.
    const s = t.app().local.s;
    s.pstate.server = 1;
    s.pctx.changed();
    const btn = t.$('gameBody').querySelector('.choices button');
    ok(btn.textContent.trim() === 'Servis', 'dom: tombol tetap bernama Servis');
    ok(s.pstate.mode === 'serve', 'dom: masih dalam mode servis');
    const hud = t.$('gameBody').querySelectorAll('.court-hud span');
    ok(/Servis: Bima/.test(hud[2].textContent), 'dom: HUD menyebut pemegang servis (Bima)');
    ok(btn.disabled !== true, 'dom: Servis aktif untuk pemegang servis');
    ok(t.app().localTarget ? t.app().localTarget().p === 1 : true, 'dom: giliran pindah ke pemain 1');
    btn.click();
    ok(s.pstate.mode === 'rally', 'dom: servis pemain 1 diterima lewat tombol');
    ok(s.pstate.kok.vx < 0, 'dom: kok melaju ke kiri setelah servis Bima');
  });

  // --- 10. Interaksi DOM: geser pemukul, servis, jeda, lanjut
  await run('interaksi-dom', async () => {
    const t = await track({ beforeParse: noLoop });
    t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
    t.document.querySelector('#games [data-game="badminton"]').click();
    const body = t.$('gameBody');
    const st = () => t.app().local.s.pstate;

    const awal = st().pad[0];
    body.querySelector('.court-btn.up0').click();
    ok(st().pad[0] < awal, 'klik: tombol ▲ menggeser pemukul 0 ke atas (' + st().pad[0].toFixed(2) + ')');
    body.querySelector('.court-btn.down0').click();
    ok(Math.abs(st().pad[0] - awal) < 1e-9, 'klik: tombol ▼ mengembalikan pemukul 0 ke tengah');
    const p1awal = st().pad[1];
    body.querySelector('.court-btn.up1').click();
    ok(st().pad[1] < p1awal, 'klik: tombol ▲ pemain 1 menggerakkan pemukul kanan');

    t.$('gameBody').querySelector('.choices button').click();
    ok(st().mode === 'rally', 'klik: Servis memulai rally');
    ok(st().kok.vx !== 0, 'klik: kok bergerak setelah servis');
    const acts = t.$('gameBody').querySelector('.choices button');
    ok(acts.textContent.trim() === 'Jeda', 'klik: tombol berubah jadi Jeda saat rally');

    acts.click();
    ok(st().paused === true, 'klik: Jeda menghentikan permainan');
    const lanjut = t.$('gameBody').querySelector('.choices button');
    ok(lanjut.textContent.trim() === 'Lanjutkan', 'klik: tombol berubah jadi Lanjutkan');
    lanjut.click();
    ok(st().paused === false, 'klik: Lanjutkan meneruskan permainan');
    ok(t.$('toast').textContent === '' || !/ditutup|error|tidak valid/i.test(t.$('toast').textContent),
      'klik: tidak ada toast error (' + t.$('toast').textContent + ')');
    ok(t.errors.length === 0, 'klik: tanpa error skrip di halaman');
  });

  console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
  stopServer();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
