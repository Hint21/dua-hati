// Tes alur UI lokal Dua Hati (jsdom + server statis dari test/helpers.cjs).
// Jalankan: NODE_PATH=<node_modules jsdom> node test/flow.test.cjs
const { boot, stopServer } = require('./helpers.cjs');
const { PIN } = require('./owner-pin.cjs');
let pass = 0, fail = 0;
const failures = [];
const ok = (c, m) => { if (c) { pass++; } else { fail++; failures.push(m); console.log('FAIL', m); } };
const open = async opts => {
  const t = await boot(opts);
  if (opts && opts.hash) {
    // hash sudah ada di URL saat boot; route dijalankan app
  }
  return t;
};
const setProfile = (t, n1, n2) => { t.$('p1').value = n1; t.$('p2').value = n2; t.$('start').click(); };
const hasText = (t, s) => t.buttons().some(b => b.textContent.trim() === s);

(async () => {
  let live = [];
  const track = async opts => { const t = await open(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };

  // --- 1. Truth or Dare: nama, poin, giliran, selesai, riwayat, ganti game
  await run('truth', async () => {
    const t = await track(), { $ } = t;
    setProfile(t, 'Ayu', 'Bima');
    ok(t.app().local.s.names[0] === 'Ayu' && t.app().local.s.names[1] === 'Bima', 'truth: nama tersimpan di sesi');
    ok($('score1').textContent === '0' && $('score2').textContent === '0', 'truth: skor awal 0-0');
    t.document.querySelector('[data-game="truth"]').click();
    ok(t.visible('play') && !t.visible('home'), 'truth: layar permainan terbuka');
    ok($('turnTag').textContent.includes('Ayu'), 'truth: giliran pertama Ayu');
    ok(/^(Jujur|Tantangan):/.test(t.q()), 'truth: kartu tampil: ' + t.q());
    t.clickText('Selesai');
    ok($('score1').textContent === '1' && $('score2').textContent === '0', 'truth: Selesai -> poin untuk Ayu');
    ok($('turnTag').textContent.includes('Bima'), 'truth: giliran pindah ke Bima');
    t.clickText('Lewati');
    ok($('score1').textContent === '1' && $('score2').textContent === '0', 'truth: Lewati -> tanpa poin');
    ok($('turnTag').textContent.includes('Ayu'), 'truth: giliran kembali ke Ayu');
    let guard = 0;
    while ($('progress').textContent !== 'Selesai' && guard++ < 20) t.clickText('Selesai');
    ok($('progress').textContent === 'Selesai', 'truth: semua kartu habis -> layar hasil');
    ok(/menang|Seri/.test(t.q()), 'truth: hasil menampilkan pemenang/seri: ' + t.q());
    ok(hasText(t, 'Main lagi') && hasText(t, 'Ganti game'), 'truth: hasil punya tombol Main lagi & Ganti game');
    t.clickText('Ganti game');
    ok(t.visible('home') && !t.visible('play'), 'Ganti game: kembali ke menu');
    ok(($('hist').textContent || '').includes('Truth or Dare'), 'Riwayat: permainan tercatat');
  });

  // --- 2. Would You Rather: serah perangkat, kompak dapat poin, beda tidak
  await run('rather', async () => {
    const t = await track(), { $ } = t;
    setProfile(t, 'Ayu', 'Bima');
    t.document.querySelector('[data-game="rather"]').click();
    ok(/Berikan perangkat ke Ayu/.test(t.q()), 'rather: minta serah ke Ayu dulu');
    t.clickText('Saya Ayu');
    ok(t.choices().length === 2, 'rather: 2 pilihan');
    const pick = t.choices()[0].textContent;
    t.clickText(pick);
    ok(/Berikan perangkat ke Bima/.test(t.q()), 'rather: serah ke Bima');
    t.clickText('Saya Bima');
    t.clickText(pick);
    ok(t.q().startsWith('Kompak!'), 'rather: sepakat -> Kompak: ' + t.q());
    ok(+$('score1').textContent === 1 && +$('score2').textContent === 1, 'rather: kompak -> keduanya +1');
    t.clickText('Lanjut');
    ok($('turnTag').textContent.includes('Bima'), 'rather: giliran pindah ke Bima setelah kartu');
    t.clickText('Saya Bima');
    const first = t.choices()[0].textContent;
    t.clickText(first);
    t.clickText('Saya Ayu');
    const other = t.choices().find(b => b.textContent !== first);
    other.click();
    ok(t.q().startsWith('Beda:'), 'rather: beda -> Beda: ' + t.q());
    const s1 = +$('score1').textContent, s2 = +$('score2').textContent;
    ok(s1 === 1 && s2 === 1, 'rather: beda -> tanpa poin');
    t.clickText('Lanjut');
    ok(+$('score1').textContent === s1 && +$('score2').textContent === s2, 'rather: Lanjut tidak menambah poin');
  });

  // --- 3. Quiz: jawaban rahasia, serah perangkat, Enter mengunci, poin penebak
  await run('quiz', async () => {
    const t = await track(), { $ } = t;
    setProfile(t, 'Ayu', 'Bima');
    t.document.querySelector('[data-game="quiz"]').click();
    ok(/Berikan perangkat ke Ayu/.test(t.q()), 'quiz: serah ke Ayu');
    t.clickText('Saya Ayu');
    ok(!!$('gameBody').querySelector('input[type=password]'), 'quiz: input jawaban rahasia ada');
    t.clickText('Kunci jawaban');
    ok(t.toast() === 'Isi jawaban dulu', 'quiz: jawaban kosong ditolak: ' + t.toast());
    const inp = $('gameBody').querySelector('input[type=password]');
    inp.value = 'nasi goreng';
    inp.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    ok(!$('gameBody').querySelector('input[type=password]'), 'quiz: tombol Enter mengunci jawaban');
    ok(/Berikan perangkat ke Bima/.test(t.q()), 'quiz: serah ke Bima');
    t.clickText('Saya Bima');
    ok(t.q().includes('ucapkan tebakanmu'), 'quiz: Bima diminta menebak: ' + t.q());
    t.clickText('Sudah menebak, buka jawaban');
    ok(t.q() === 'Jawabannya: nasi goreng', 'quiz: jawaban rahasia dibuka: ' + t.q());
    t.clickText('Tebakan cocok');
    ok(+$('score2').textContent === 1, 'quiz: tebakan cocok -> poin untuk penebak');
    ok($('turnTag').textContent.includes('Bima'), 'quiz: giliran pindah ke Bima');
    ok(t.q().includes('Berikan perangkat ke Bima'), 'quiz: kartu berikutnya subjek Bima (bergantian)');
  });

  // --- 4. Who Is More Likely: hasil jelas (pertanyaan + nama)
  await run('likely', async () => {
    const t = await track();
    setProfile(t, 'Ayu', 'Bima');
    t.document.querySelector('[data-game="likely"]').click();
    t.clickText('Saya Ayu');
    t.clickText('Ayu');
    t.clickText('Saya Bima');
    ok(t.q().includes('Siapa yang lebih mungkin'), 'likely: pertanyaan tampil saat Bima memilih: ' + t.q());
    t.clickText('Ayu');
    ok(/^Kompak!.*Siapa yang lebih mungkin.*Ayu/.test(t.q()), 'likely: hasil sepakat menyebut pertanyaan + nama: ' + t.q());
  });

  // --- 5. Memory Match: mismatch ganti giliran, 8 pasangan -> +8, selesai
  await run('memory', async () => {
    const t = await track(), { $ } = t;
    setProfile(t, 'Ayu', 'Bima');
    t.document.querySelector('[data-game="memory"]').click();
    const mem = () => [...$('gameBody').querySelectorAll('.mem')];
    ok(mem().length === 16, 'memory: 16 kartu');
    const s = t.app().local.s;
    const vals = s.mem.vals.slice();
    const j = vals.findIndex((v, k) => k > 0 && v !== vals[0]);
    mem()[0].click();
    mem()[j].click();
    ok(s.mem.lock === true, 'memory: kartu beda -> lock');
    const lockedClick = mem().find((b, k) => k !== 0 && k !== j && vals[k] === vals[0]);
    if (lockedClick) lockedClick.click();
    ok(s.mem.st.filter(x => x === 2).length === 0, 'memory: klik saat lock diabaikan');
    const s1b = +$('score1').textContent, s2b = +$('score2').textContent;
    await t.sleep(950);
    ok($('turnTag').textContent.includes('Bima'), 'memory: mismatch -> giliran pindah ke Bima');
    ok(+$('score1').textContent === s1b && +$('score2').textContent === s2b, 'memory: mismatch -> tanpa poin');
    ok(mem().every(b => b.textContent === '♡'), 'memory: kartu mismatch tertutup lagi');
    const seen = new Map(), pairs = [];
    vals.forEach((v, k) => { if (seen.has(v)) pairs.push([seen.get(v), k]); else seen.set(v, k); });
    for (const [a, b] of pairs) { mem()[a].click(); mem()[b].click(); }
    ok(+$('score1').textContent + +$('score2').textContent === s1b + s2b + 8, 'memory: 8 pasangan -> total poin +8');
    ok($('progress').textContent === 'Selesai', 'memory: semua kartu cocok -> selesai');
    ok(/menang|Seri/.test(t.q()), 'memory: hasil akhir tampil: ' + t.q());
  });

  // --- 6. Tanggal jadian: hari ini = 0 hari (bahkan pukul 03:00 lokal)
  await run('tanggal', async () => {
    const t = await track(), w = t.window;
    const pad = n => String(n).padStart(2, '0');
    const real = new Date();
    const ymd = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    const fake = new Date(real.getFullYear(), real.getMonth(), real.getDate(), 3, 0, 0).getTime();
    const RealDate = w.Date;
    w.Date = class extends RealDate {
      constructor(...a) { a.length ? super(...a) : super(fake); }
      static now() { return fake; }
    };
    t.$('anniv').value = ymd(real);
    t.$('start').click();
    ok(t.$('turnLabel').textContent.includes('0 hari bersama'), 'tanggal: jadian hari ini = 0 hari: ' + t.$('turnLabel').textContent);
    ok(t.$('turnLabel').textContent.includes('Level 1'), 'level: total 0 poin -> Level 1');
    t.$('anniv').value = ymd(new Date(fake - 864e5));
    t.$('start').click();
    ok(t.$('turnLabel').textContent.includes('1 hari bersama'), 'tanggal: kemarin = 1 hari: ' + t.$('turnLabel').textContent);
  });

  // --- 7. Tema & level: chip, tersimpan, dipakai untuk deck
  await run('tema-level', async () => {
    const t = await track();
    ok(t.document.querySelectorAll('#themes [data-theme]').length === 9, 'tema: 9 chip tema');
    ok(t.document.querySelectorAll('#games [data-game]').length === 31, 'game: 31 kartu game');
    ok(!!t.document.querySelector('[data-game="story"]'), 'game: Cerita Berdua ada');
    t.document.querySelector('#themes [data-theme="romantis"]').click();
    t.document.querySelector('#levels [data-lvl="berani"]').click();
    ok(t.$('themeDesc').textContent.includes('Romantis'), 'tema: deskripsi berubah: ' + t.$('themeDesc').textContent);
    ok(t.document.querySelector('#themes [data-theme="romantis"]').classList.contains('on'), 'tema: chip terpilih aktif');
    ok(t.document.querySelector('#levels [data-lvl="berani"]').classList.contains('on'), 'level: chip terpilih aktif');
    const saved = t.window.localStorage.getItem('duahati');
    ok(/"theme":"romantis"/.test(saved) && /"lvl":"berani"/.test(saved), 'tema & level tersimpan: ' + saved);
    const t2 = await track({ storage: saved });
    ok(t2.document.querySelector('#themes [data-theme="romantis"]').classList.contains('on'), 'tema: chip aktif setelah reload');
    ok(t2.document.querySelector('#levels [data-lvl="berani"]').classList.contains('on'), 'level: chip berani aktif setelah reload');
    t2.$('start').click();
    t2.document.querySelector('[data-game="truth"]').click();
    const s = t2.app().local.s;
    ok(s.theme === 'romantis' && s.lvl === 'berani', 'tema & level dipakai sesi');
    ok(s.deck.length === 5 && s.deck.every(c => t2.window.DUA_CONTENT.romantis.truth.b.includes(c)), 'deck truth dari pool romantis berani (5 kartu)');
  });

  // --- 8. Cerita Berdua: kartu topik, poin, kembali ke beranda
  await run('story', async () => {
    const t = await track(), { $ } = t;
    t.$('start').click();
    t.document.querySelector('[data-game="story"]').click();
    ok(t.visible('play'), 'story: layar permainan terbuka');
    const s = t.app().local.s;
    ok(s.game === 'story' && s.phase === 'prompt' && t.q() === s.deck[0], 'story: topik cerita tampil apa adanya');
    ok($('gameTitle').textContent.includes('Cerita Berdua'), 'story: judul game: ' + $('gameTitle').textContent);
    t.clickText('Selesai');
    ok($('score1').textContent === '1', 'story: Selesai -> poin untuk pencerita');
    ok($('turnTag').textContent.includes('Pemain 2'), 'story: giliran pindah');
    $('back').click();
    ok(t.visible('home') && !t.visible('play'), 'back: kembali ke beranda');
  });

  // --- 9. Tab mode
  await run('tab-mode', async () => {
    const t = await track();
    t.document.querySelector('[data-mode="online"]').click();
    ok(t.visible('onlineSetup') && !t.visible('localSetup'), 'mode: tab online menampilkan panel online');
    t.document.querySelector('[data-mode="local"]').click();
    ok(t.visible('localSetup') && !t.visible('onlineSetup'), 'mode: tab satu perangkat kembali');
  });

  // --- 10. Toast di atas overlay
  await run('toast-z', async () => {
    const t = await track();
    const z = parseInt(t.window.getComputedStyle(t.$('toast')).zIndex, 10) || 0;
    ok(z >= 5, 'toast: z-index (' + z + ') di atas overlay (5)');
  });

  // --- 11. Panel owner: konfirmasi reset, poin, kartu paksa, reset, PIN route
  await run('owner', async () => {
    const t = await track();
    t.app().setOwner(true); t.app().gate();
    ok(t.visible('ownerPanel'), 'owner: panel bisa dibuka');
    ok(!!t.document.querySelector('#ownerModal [role]') || t.$('ownerModal').querySelector('.modal').getAttribute('role') === 'dialog', 'owner: modal punya role dialog');
    t.clickText('Reset hasil');
    ok(hasText(t, 'Yakin reset?'), 'owner: klik pertama minta konfirmasi');
    t.clickText('Tutup');
    t.app().gate();
    ok(hasText(t, 'Reset hasil') && !hasText(t, 'Yakin reset?'), 'owner: buka ulang panel -> tombol reset normal');

    t.$('ownerPlayer').value = '0'; t.$('ownerPoints').value = '5';
    t.clickText('Terapkan poin');
    ok(t.app().local.s.scores[0] === 5 && t.$('score1').textContent === '5', 'owner: tambah poin ke pemain 1');
    ok(/"scores":\[5,0\]/.test(t.window.localStorage.getItem('duahati')), 'owner: poin tersimpan');
    t.$('force').value = 'Kartu paksa dari owner';
    t.$('force').dispatchEvent(new t.window.Event('change', { bubbles: true }));
    t.clickText('Tutup');
    ok(t.app().local.s.forced === 'Kartu paksa dari owner', 'owner: kartu paksa tersimpan di sesi');
    t.$('start').click();
    t.document.querySelector('[data-game="story"]').click();
    ok(t.q() === 'Kartu paksa dari owner', 'owner: kartu paksa tampil di kartu pertama: ' + t.q());
    t.clickText('Selesai');
    ok(t.q() !== 'Kartu paksa dari owner', 'owner: kartu paksa hanya sekali');
    t.app().gate();
    t.clickText('Reset hasil'); t.clickText('Yakin reset?');
    ok(t.app().local.s.scores.join() === '0,0' && t.$('score1').textContent === '0' && t.visible('home'), 'owner: reset mengosongkan hasil & kembali ke beranda');
    ok(/"scores":\[0,0\]/.test(t.window.localStorage.getItem('duahati')), 'owner: reset tersimpan');

    const t2 = await track({ hash: '#kita-berdua' });
    ok(t2.visible('ownerModal'), 'owner: link #kita-berdua membuka PIN');
    // PIN salah: tidak membuka panel, ada umpan balik; PIN benar membuka panel
    t2.$('pin').value = '111111';
    t2.$('unlock').click();
    await t2.sleep(40);
    ok(!t2.visible('ownerPanel') && /salah/i.test(t2.toast()), 'owner: PIN salah ditolak dengan pesan: ' + t2.toast());
    t2.$('pin').value = PIN;
    t2.$('unlock').click();
    await t2.sleep(80);
    ok(t2.visible('ownerPanel') && !t2.visible('ownerModal'), 'owner: PIN benar membuka panel');
    // PIN tidak boleh muncul sebagai teks di DOM/halaman
    ok(!t2.document.body.textContent.includes(PIN), 'owner: PIN tidak pernah tampil di halaman');
    // 5x salah -> dibatasi 30 detik, PIN benar pun ditolak selama lock
    const t3 = await track({ hash: '#kita-berdua' });
    for (let i = 0; i < 5; i++) { t3.$('pin').value = '0' + i; t3.$('unlock').click(); await t3.sleep(25); }
    ok(/Tunggu 30 detik/.test(t3.toast()) && !t3.visible('ownerPanel'), 'owner: 5x salah -> terkunci 30 detik: ' + t3.toast());
    t3.$('pin').value = PIN;
    t3.$('unlock').click();
    await t3.sleep(60);
    ok(!t3.visible('ownerPanel') && /Tunggu \d+ detik lagi/.test(t3.toast()), 'owner: selama lock PIN benar tetap ditolak: ' + t3.toast());
    // Browser tanpa crypto.subtle (mis. http:// non-localhost) diberi pesan jelas, bukan "Kode salah"
    const t4 = await track({ hash: '#kita-berdua' });
    Object.defineProperty(t4.window.crypto, 'subtle', { value: undefined, configurable: true });
    t4.$('pin').value = PIN;
    t4.$('unlock').click();
    await t4.sleep(50);
    ok(!t4.visible('ownerPanel') && /HTTPS/i.test(t4.toast()), 'owner: tanpa crypto.subtle -> pesan HTTPS, bukan PIN salah: ' + t4.toast());
  });

  // --- 12. Nama / jawaban berisi HTML tidak dieksekusi
  await run('xss', async () => {
    const evil = '<img src=x onerror=alert(1)>';
    const t = await track({ storage: JSON.stringify({ names: [evil, 'B'], scores: [0, 0], rounds: 0, hist: [evil], anniv: '' }) });
    t.document.querySelector('[data-game="truth"]').click();
    ok(!t.document.querySelector('#gameBody img') && !t.document.querySelector('#hist img'), 'xss: nama/riwayat berisi HTML tetap teks biasa');
    ok(!!t.document.querySelector('#hist') && t.$('hist').textContent.includes('<img'), 'xss: riwayat tampil sebagai teks');
    const t2 = await track();
    t2.$('start').click();
    t2.document.querySelector('[data-game="quiz"]').click();
    t2.clickText('Saya Pemain 1');
    const ans = '<img src=x onerror=alert(1)>';
    t2.$('gameBody').querySelector('input[type=password]').value = ans;
    t2.clickText('Kunci jawaban');
    t2.clickText('Saya Pemain 2');
    t2.clickText('Sudah menebak, buka jawaban');
    ok(!t2.$('gameBody').querySelector('img') && t2.q() === 'Jawabannya: ' + ans, 'xss: jawaban quiz tetap teks biasa: ' + t2.q());
  });

  // --- 13. Timer berjeda saat dialog/tab, logo bisa keyboard, Escape menutup dialog
  await run('timer-a11y', async () => {
    const t = await track();
    t.$('timerToggle').click();
    t.document.querySelector('[data-game="truth"]').click();
    await t.sleep(30);
    const tag = () => t.$('timerTag').textContent;
    ok(!t.$('timerTag').classList.contains('hidden'), 'timer: tampil saat kartu dimulai: ' + tag());
    const before = tag();
    t.app().gate();
    ok(t.visible('ownerModal'), 'gate(): modal owner terbuka saat kartu berjalan');
    await t.sleep(1150);
    ok(tag() === before, 'timer: jeda selama dialog owner menutupi layar (' + before + ' -> ' + tag() + ')');
    t.document.body.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await t.sleep(30);
    ok(!t.visible('ownerModal') && t.visible('play'), 'owner: Escape menutup modal, layar main tetap');
    await t.sleep(1250);
    ok(tag() !== before, 'timer: lanjut berjalan setelah dialog ditutup (' + before + ' -> ' + tag() + ')');
    // tab tersembunyi (dibaca lewat document.hidden) tidak boleh menghabiskan waktu
    const hiddenBefore = tag();
    Object.defineProperty(t.document, 'hidden', { value: true, configurable: true });
    await t.sleep(1150);
    ok(tag() === hiddenBefore, 'timer: jeda saat tab tersembunyi (' + hiddenBefore + ' -> ' + tag() + ')');
    Object.defineProperty(t.document, 'hidden', { value: false, configurable: true });

    // logo: role=button + tabindex=0 harus bisa dipicu keyboard
    const t2 = await track();
    const logo = t2.document.querySelector('.logo');
    ok(logo.getAttribute('role') === 'button' && logo.getAttribute('tabindex') === '0', 'logo: punya role button & tabindex 0');
    for (let i = 0; i < 5; i++) logo.dispatchEvent(new t2.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    ok(t2.visible('ownerModal'), 'logo: 5x Enter membuka modal rahasia setara 5x klik');
    t2.document.body.dispatchEvent(new t2.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    ok(!t2.visible('ownerModal'), 'logo: Escape menutup modal PIN');
    for (let i = 0; i < 5; i++) logo.dispatchEvent(new t2.window.KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    ok(t2.visible('ownerModal'), 'logo: 5x Space juga membuka modal');
  });

  // --- 14. Aksesibilitas: dialog, focus trap, fokus kembali, aria-live, reduced motion ---
  await run('a11y', async () => {
    const t = await track();
    const toggle = t.$('timerToggle');
    toggle.focus();
    ok(t.document.activeElement === toggle, 'a11y: fokus awal di tombol toolbar');
    t.app().gate();
    ok(t.visible('ownerModal') && t.document.activeElement === t.$('pin'), 'a11y: membuka dialog memindahkan fokus ke input PIN');
    const dlgRole = t.document.querySelector('#ownerModal .modal');
    ok(dlgRole.getAttribute('role') === 'dialog' && dlgRole.getAttribute('aria-modal') === 'true', 'a11y: modal punya role dialog + aria-modal');
    // Tab dari elemen terakhir di dalam dialog harus berputar ke elemen pertama
    const focusables = [...t.document.querySelectorAll('#ownerModal button, #ownerModal input')].filter(el => !el.disabled && !el.classList.contains('hidden'));
    ok(focusables.length >= 2, 'a11y: dialog punya lebih dari satu elemen fokus');
    focusables[focusables.length - 1].focus();
    t.document.body.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    ok(t.document.activeElement === focusables[0], 'a11y: Tab di elemen terakhir berputar ke elemen pertama');
    focusables[0].focus();
    t.document.body.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }));
    ok(t.document.activeElement === focusables[focusables.length - 1], 'a11y: Shift+Tab di elemen pertama berputar ke elemen terakhir');
    t.document.body.dispatchEvent(new t.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    ok(!t.visible('ownerModal') && t.document.activeElement === toggle, 'a11y: fokus kembali ke tombol pemicu setelah dialog ditutup');

    // aria-live pada pertanyaan & status
    t.document.querySelector('[data-game="truth"]').click();
    const q = t.document.querySelector('#gameBody .question');
    ok(q.getAttribute('aria-live') === 'polite', 'a11y: pertanyaan punya aria-live polite');
    ok(t.$('toast').getAttribute('aria-live') === 'polite' && t.$('toast').getAttribute('role') === 'status', 'a11y: toast tetap region status');

    // CSS: target sentuh & reduced motion
    const html = t.document.documentElement.outerHTML;
    ok(/prefers-reduced-motion/.test(html), 'a11y: CSS menghormati prefers-reduced-motion');
    ok(/min-height:44px/.test(html), 'a11y: tombol kecil punya target sentuh minimal 44px');
    ok(/\.iconbtn\{width:44px;height:44px/.test(html), 'a11y: tombol ikon 44x44');

    // fx menghormati reduced motion saat runtime
    const t2 = await track();
    t2.window.matchMedia = () => ({ matches: true, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    t2.window.DuaFx.confetti(12);
    t2.window.DuaFx.floatEmoji('💗');
    ok(t2.document.querySelectorAll('#fxLayer .fx-p, #fxLayer .fx-float').length === 0, 'reduced motion: tidak ada partikel dibuat');
    t2.window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    t2.window.DuaFx.confetti(12);
    ok(t2.document.querySelectorAll('#fxLayer .fx-p').length > 0, 'motion normal: partikel tetap muncul');
  });

  console.log(`\nHASIL: ${pass} lulus, ${fail} gagal`);
  if (fail) { console.log('GAGAL:'); failures.slice(0, 30).forEach(f => console.log(' - ' + f)); }
  await stopServer();
  process.exit(fail ? 1 : 0);
})().catch(async e => { console.error('ERROR TES:', e && e.stack || e); await stopServer(); process.exit(2); });
