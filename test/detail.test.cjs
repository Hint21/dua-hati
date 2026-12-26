// Tes Tahap 3: sheet detail + instruksi, game shell (HUD/meter), layar hasil,
// serah perangkat, dan status koneksi (banner/loading).
// Jalankan: NODE_PATH=<node_modules jsdom> node test/detail.test.cjs
const { boot, stopServer } = require('./helpers.cjs');
let pass = 0, fail = 0;
const failures = [];
const ok = (c, m) => { if (c) { pass++; } else { fail++; failures.push(m); console.log('FAIL', m); } };
const setProfile = (t, n1, n2) => { t.$('p1').value = n1; t.$('p2').value = n2; t.$('start').click(); };
const key = (t, k, shift) => t.document.body.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: k, shiftKey: !!shift, bubbles: true }));

(async () => {
  let live = [];
  const track = async opts => { const t = await boot(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };

  // --- 1. Kartu katalog tetap 9 game + tombol detail per kartu
  await run('kartu-info', async () => {
    const t = await track();
    ok(t.document.querySelectorAll('#games [data-game]').length === 30, 'katalog: tetap 30 tombol data-game');
    ok(t.document.querySelectorAll('#games [data-info]').length === 30, 'katalog: 30 tombol detail');
    const info = t.document.querySelector('#games [data-info="truth"]');
    ok(!!info && /Detail dan cara main/.test(info.getAttribute('aria-label') || ''), 'katalog: tombol detail punya label jelas');
    ok(t.document.querySelectorAll('#games img').length === 0, 'katalog: tanpa tag img');
  });

  // --- 2. Sheet detail: isi, fokus, Escape, fokus kembali
  await run('sheet-detail', async () => {
    const t = await track();
    setProfile(t, 'Ayu', 'Bima');
    const info = t.document.querySelector('#games [data-info="truth"]');
    info.click();
    ok(t.visible('gameDetail'), 'detail: sheet terbuka');
    ok(/Truth/i.test(t.$('gdTitle').textContent), 'detail: judul game tampil: ' + t.$('gdTitle').textContent);
    ok(t.document.querySelectorAll('#gdSteps li').length >= 3, 'detail: minimal 3 langkah cara main');
    ok(t.document.querySelectorAll('#gdSpecs .spec').length === 4, 'detail: 4 kotak spesifikasi');
    ok(/Pasangan/.test(t.$('gdCat').textContent), 'detail: kategori tampil: ' + t.$('gdCat').textContent);
    ok(t.document.activeElement === t.$('gdClose'), 'detail: fokus pindah ke tombol tutup');
    ok(t.document.querySelectorAll('#gameDetail img').length === 0, 'detail: tanpa tag img');
    key(t, 'Escape');
    ok(!t.visible('gameDetail'), 'detail: Escape menutup sheet');
    ok(t.document.activeElement === info, 'detail: fokus kembali ke tombol pemicu');
  });

  // --- 3. Main langsung dari sheet + favorit dari sheet
  await run('sheet-aksi', async () => {
    const t = await track();
    setProfile(t, 'Ayu', 'Bima');
    t.document.querySelector('#games [data-info="story"]').click();
    t.$('gdFav').click();
    ok(t.$('gdFav').getAttribute('aria-pressed') === 'true', 'detail: tombol favorit aktif');
    ok(/"fav":\["story"\]/.test(t.window.localStorage.getItem('duahati')), 'detail: favorit tersimpan di localStorage');
    ok(t.document.querySelector('#games [data-fav="story"]').classList.contains('on'), 'detail: kartu ikut terfavoritkan');
    t.document.querySelector('#games [data-info="story"]').click();
    t.$('gdPlay').click();
    ok(!t.visible('gameDetail'), 'detail: sheet tertutup setelah Main sekarang');
    ok(t.visible('play') && t.app().local.s.game === 'story', 'detail: Main sekarang memulai game yang benar');
  });

  // --- 4. Game shell: HUD pemain + meter progres
  await run('shell-hud', async () => {
    const t = await track();
    setProfile(t, 'Ayu', 'Bima');
    t.document.querySelector('[data-game="truth"]').click();
    const pills = [...t.document.querySelectorAll('#shellPlayers .player-pill')];
    ok(pills.length === 2, 'shell: 2 pil pemain');
    ok(pills[0].textContent.includes('Ayu') && pills[0].textContent.includes('0'), 'shell: pil pemain 1 nama + skor');
    ok(t.document.querySelector('#shellPlayers .player-pill.turn .name').textContent === 'Ayu', 'shell: giliran aktif ditandai');
    const n = t.app().local.s.deck.length;
    const p1 = Math.round(100 / n) + '%';
    const p2 = Math.round((200 / n)) + '%';
    ok(t.$('progFill').style.width === p1, 'shell: meter kartu 1 dari ' + n + ' = ' + p1 + ' (' + t.$('progFill').style.width + ')');
    t.clickText('Selesai');
    ok(t.$('progFill').style.width === p2, 'shell: meter maju ke ' + p2 + ' (' + t.$('progFill').style.width + ')');
    ok(t.document.querySelector('#shellPlayers .player-pill.turn .name').textContent === 'Bima', 'shell: penanda giliran pindah');
  });

  // --- 5. Layar hasil: pemenang, skor, ringkasan, aksi, bagikan
  await run('layar-hasil', async () => {
    const t = await track();
    setProfile(t, 'Ayu', 'Bima');
    t.document.querySelector('[data-game="truth"]').click();
    let guard = 0;
    while (t.$('progress').textContent !== 'Selesai' && guard++ < 20) t.clickText('Selesai');
    ok(t.$('progress').textContent === 'Selesai', 'hasil: game selesai');
    ok(t.$('progFill').style.width === '100%', 'hasil: meter penuh');
    const verdict = t.document.querySelector('.result .verdict');
    ok(!!verdict && /menang|Seri/.test(verdict.textContent), 'hasil: verdict tampil: ' + (verdict && verdict.textContent));
    const score = t.document.querySelector('.result .final-score');
    ok(!!score && /^\d+vs\d+$/.test(score.textContent.replace(/\s+/g, '')), 'hasil: skor akhir tampil: ' + (score && score.textContent));
    ok(t.document.querySelectorAll('.result-summary .line').length === 3, 'hasil: 3 baris ringkasan');
    ok(!!t.$('shareResult'), 'hasil: tombol bagikan ada');
    const btns = t.buttons().map(b => b.textContent.trim());
    ok(btns.includes('Main lagi') && btns.includes('Ganti game'), 'hasil: aksi Main lagi & Ganti game');
    ok(/^(Jujur|Tantangan):/.test(t.q()) === false && /menang|Seri/.test(t.q()), 'hasil: judul .question tetap teks hasil');
    t.clickText('Ganti game');
    ok(t.visible('home') && !t.visible('play'), 'hasil: Ganti game kembali ke beranda');
    ok(t.$('progFill').style.width === '100%', 'hasil: meter tetap 100% sampai keluar');
  });

  // --- 6. Serah perangkat: ilustrasi + teks kontrak tetap
  await run('serah-perangkat', async () => {
    const t = await track();
    setProfile(t, 'Ayu', 'Bima');
    t.document.querySelector('[data-game="rather"]').click();
    ok(/^Berikan perangkat ke Ayu$/.test(t.q()), 'serah: teks kontrak utuh: ' + t.q());
    const box = t.document.querySelector('#gameBody .handoff');
    ok(!!box, 'serah: pembungkus .handoff ada');
    ok(!!box.querySelector('.handoff-art svg'), 'serah: ilustrasi vektor ada');
    ok(t.document.querySelectorAll('#gameBody img').length === 0, 'serah: tanpa tag img');
    t.clickText('Saya Ayu');
    ok(t.choices().length === 2, 'serah: setelah serah, 2 pilihan');
  });

  // --- 7. Status koneksi: banner & loading tersembunyi secara bawaan
  await run('status-koneksi', async () => {
    const t = await track();
    ok(!t.visible('connBanner'), 'koneksi: banner reconnect tersembunyi saat lokal');
    ok(!t.visible('roomState'), 'koneksi: indikator loading room tersembunyi');
    ok(!!t.$('connBannerText') && !!t.$('connBannerRetry'), 'koneksi: banner punya teks + tombol coba lagi');
    ok(t.$('connTitle').textContent === 'Koneksi terputus', 'koneksi: judul modal status bawaan');
    ok(t.document.querySelector('#connModal .modal').getAttribute('role') === 'dialog', 'koneksi: modal status tetap dialog');
  });

  // --- 8. Tidak ada id duplikat setelah elemen baru ditambahkan
  await run('tanpa-id-duplikat', async () => {
    const t = await track();
    const ids = [...t.document.querySelectorAll('[id]')].map(el => el.id);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    ok(dup.length === 0, 'dom: tidak ada id duplikat' + (dup.length ? ' -> ' + [...new Set(dup)].join(', ') : ''));
    const steps = t.document.querySelectorAll('#gameDetail [id]').length;
    ok(steps >= 6, 'dom: sheet detail punya elemen ber-id lengkap (' + steps + ')');
  });

  await stopServer();
  console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { console.log('\nGagal:'); failures.forEach(f => console.log(' - ' + f)); process.exitCode = 1; }
})();
