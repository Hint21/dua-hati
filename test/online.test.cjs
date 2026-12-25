// Tes mode online Dua Hati (dua jendela jsdom + PeerJS palsu in-memory).
// Jalankan: NODE_PATH=<node_modules jsdom> node test/online.test.cjs
const { boot, stopServer } = require('./helpers.cjs');
const { makeFakePeer } = require('./fake-peer.cjs');

let pass = 0, fail = 0; const failures = [];
const ok = (c, m) => { if (c) pass++; else { fail++; failures.push(m); console.log('FAIL', m); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, label, ms = 4000) {
  const t0 = Date.now(); let last;
  while (Date.now() - t0 < ms) {
    try { const v = fn(); if (v) return v; } catch (e) { last = e; }
    await wait(10);
  }
  throw new Error('Timeout menunggu: ' + label + (last ? ' (' + last.message + ')' : ''));
}

const fake = makeFakePeer();
const live = [];
async function open(opts = {}) {
  const t = await boot(opts);
  t.window.Peer = fake.Peer;
  live.push(t);
  return t;
}
const mem = t => [...t.$('gameBody').querySelectorAll('.mem')];
const state = t => t.app().online && t.app().online.status;

(async () => {
  const h = await open();
  let g = null, g2 = null, g3 = null, g4 = null;
  try {
    // --- 1. Host buat room: kode 5 huruf, hash, room panel ---
    h.document.querySelector('[data-mode="online"]').click();
    h.$('oname').value = 'Ayu';
    h.$('createRoom').click();
    await waitFor(() => state(h) && state(h).state === 'waiting' && h.$('roomCode').textContent.length === 5, 'host membuat room');
    const code = h.$('roomCode').textContent;
    ok(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/.test(code), 'host: kode 5 huruf tanpa karakter ambigu: ' + code);
    ok(h.window.location.hash === '#room=' + code, 'host: hash menjadi #room=KODE: ' + h.window.location.hash);
    ok(h.visible('roomPanel') && h.visible('roomCode') && h.visible('copyCode') && h.visible('copyLink'), 'host: panel room tampil');
    ok(/Menunggu/.test(h.$('roomStatus').textContent), 'host: status menunggu tamu: ' + h.$('roomStatus').textContent);
    h.$('copyCode').click();
    await waitFor(() => h.toast().length > 0, 'toast salin kode');
    ok(h.toast().includes(code) || /disalin/i.test(h.toast()), 'host: tombol salin kode memberi umpan balik: ' + h.toast());

    // --- 2. Tamu buka link #room=KODE lalu join ---
    g = await open({ hash: '#room=' + code });
    ok(g.document.querySelector('[data-mode="online"]').classList.contains('on'), 'tamu: hash membuka tab online');
    ok(g.$('jcode').value === code, 'tamu: kode terisi dari hash');
    g.$('oname').value = 'Bima';
    g.$('joinRoom').click();
    await waitFor(() => state(g) && state(g).state === 'connected', 'tamu terhubung');
    await waitFor(() => state(h) && state(h).state === 'connected' && state(h).guestName === 'Bima', 'host melihat tamu terhubung');
    ok(g.$('roomStatus').textContent.includes('Ayu'), 'tamu: nama host tampil: ' + g.$('roomStatus').textContent);
    ok(h.app().online.engine.s.names[1] === 'Bima', 'host: nama tamu masuk sesi');
    ok(h.$('roomStatus').textContent.includes('Bima'), 'host: status sebut nama tamu: ' + h.$('roomStatus').textContent);

    // --- 3. Truth or Dare: sinkron, giliran, skor ---
    h.document.querySelector('[data-game="truth"]').click();
    await waitFor(() => /^(Jujur|Tantangan):/.test(g.q()), 'tamu melihat kartu truth');
    ok(h.visible('play') && g.visible('play'), 'truth: host & tamu sama-sama di layar main');
    ok(g.buttons().some(b => b.textContent.trim() === 'Selesai') === false, 'truth: tamu tidak punya tombol saat giliran host');
    ok(h.buttons().some(b => b.textContent.trim() === 'Selesai'), 'truth: host punya tombol Selesai');
    ok(g.$('turnTag').textContent.includes('Ayu'), 'truth: tamu melihat giliran Ayu: ' + g.$('turnTag').textContent);
    const card1 = h.q();
    ok(g.q() === card1, 'truth: kartu host & tamu sama');
    h.clickText('Selesai');
    await waitFor(() => state(g) && g.q() !== card1 && g.$('turnTag').textContent.includes('Bima'), 'tamu menerima kartu berikutnya');
    ok(h.app().online.engine.s.scores.join() === '1,0', 'truth: host skor 1-0');
    ok(g.app().online.view.scores.join() === '1,0', 'truth: tamu menerima skor 1-0');
    ok(g.buttons().some(b => b.textContent.trim() === 'Selesai'), 'truth: giliran tamu -> tamu punya tombol');
    ok(!h.buttons().some(b => b.textContent.trim() === 'Selesai'), 'truth: host menunggu saat giliran tamu');
    g.clickText('Selesai');
    await waitFor(() => g.app().online.view.scores.join() === '1,1', 'skor tamu tersinkron setelah aksi tamu');
    ok(h.app().online.engine.s.scores.join() === '1,1', 'truth: skor host 1-1');

    // --- 4. Quiz: rahasia tidak bocor, penebak host & tamu ---
    h.$('back').click();
    await waitFor(() => h.visible('home') && g.app().online.view.phase === 'menu', 'kembali ke menu tersinkron');
    h.document.querySelector('[data-game="quiz"]').click();
    await waitFor(() => h.$('gameBody').querySelector('input[type=password]'), 'host menulis jawaban rahasia');
    ok(!g.$('gameBody').querySelector('input[type=password]'), 'quiz: tamu tidak diminta menulis jawaban host');
    const secretA = 'nasi goreng rahasia';
    const inpA = h.$('gameBody').querySelector('input[type=password]');
    inpA.value = secretA;
    h.clickText('Kunci jawaban');
    await waitFor(() => g.buttons().some(b => b.textContent.trim() === 'Sudah menebak, buka jawaban'), 'tamu diminta menebak');
    ok(g.q().includes('ucapkan tebakanmu'), 'quiz: tamu melihat instruksi menebak: ' + g.q());
    ok(!JSON.stringify(fake.log).includes(secretA), 'quiz: jawaban rahasia host tidak ada di pesan ke tamu sebelum reveal');
    ok(!g.document.body.textContent.includes(secretA), 'quiz: jawaban rahasia host tidak tampil di DOM tamu sebelum reveal');
    g.clickText('Sudah menebak, buka jawaban');
    await waitFor(() => g.q() === 'Jawabannya: ' + secretA, 'jawaban rahasia dibuka ke tamu');
    ok(g.buttons().some(b => b.textContent.trim() === 'Tebakan cocok'), 'quiz: tamu menilai tebakan');
    g.clickText('Tebakan cocok');
    await waitFor(() => h.app().online.engine.s.scores.join() === '1,2', 'poin penebak tamu');
    await waitFor(() => g.app().online.view.scores.join() === '1,2', 'skor tamu 1-2');
    ok(g.app().online.view.scores.join() === '1,2', 'quiz: skor tamu tersinkron setelah menebak benar');
    // kartu berikutnya: tamu jadi subjek
    await waitFor(() => g.$('gameBody').querySelector('input[type=password]'), 'tamu jadi subjek quiz');
    ok(!h.$('gameBody').querySelector('input[type=password]'), 'quiz: host tidak menulis jawaban tamu');
    const secretB = 'kopi susu';
    g.$('gameBody').querySelector('input[type=password]').value = secretB;
    g.clickText('Kunci jawaban');
    await waitFor(() => h.buttons().some(b => b.textContent.trim() === 'Sudah menebak, buka jawaban'), 'host diminta menebak');
    const toGuest = fake.log.filter(m => m.data && (m.data.t === 'view' || m.data.t === 'welcome') && m.from === 'duahati-v1-' + code);
    ok(!JSON.stringify(toGuest).includes(secretB), 'quiz: jawaban rahasia tamu tidak ada di pesan view ke tamu sebelum reveal');
    h.clickText('Sudah menebak, buka jawaban');
    await waitFor(() => g.q() === 'Jawabannya: ' + secretB, 'tamu melihat jawabannya sendiri');
    ok(!g.buttons().some(b => b.textContent.trim() === 'Tebakan cocok'), 'quiz: tamu tidak menilai tebakannya sendiri');
    h.clickText('Tebakan cocok');
    await waitFor(() => h.app().online.engine.s.scores.join() === '2,2', 'poin penebak host');
    await waitFor(() => g.app().online.view.scores.join() === '2,2', 'skor tamu 2-2');
    ok(g.app().online.view.scores.join() === '2,2', 'quiz: skor 2-2 tersinkron');

    // --- 5. Rather: pilihan rahasia, dua arah, aksi liar ditolak ---
    h.$('back').click();
    await waitFor(() => h.visible('home') && g.app().online.view.phase === 'menu', 'menu sebelum rather');
    h.document.querySelector('[data-game="rather"]').click();
    await waitFor(() => h.choices().length === 2 && g.choices().length === 2, 'pilihan rather tampil di keduanya');
    ok(g.q() === 'Pilih yang mana?', 'rather: tamu melihat prompt pilihan tanpa bocoran: ' + g.q());
    const optA = h.choices()[0].textContent;
    const optB = h.choices()[1].textContent;
    h.choices()[0].click();
    await waitFor(() => !h.choices().length || h.q() !== 'Pilih yang mana?', 'host memilih');
    await wait(40);
    ok(g.choices().length === 2 && g.q() === 'Pilih yang mana?', 'rather: pilihan host tidak bocor ke tamu');
    ok(state(h).state === 'connected', 'rather: koneksi tetap sehat');
    // aksi liar dari tamu saat belum memilih & bukan giliran yang sah -> diabaikan
    const hEngine = h.app().online.engine;
    const snap = JSON.stringify(hEngine.s);
    g.app().online.api.send('done', null);
    g.app().online.api.send('pick', 99);
    g.app().online.api.send('pick', '0');
    g.app().online.api.send('tidak-ada', 1);
    await wait(60);
    ok(JSON.stringify(hEngine.s) === snap, 'tamu: aksi bukan giliran / nilai salah diabaikan, state host tidak berubah');
    g.clickText(optA);
    await waitFor(() => h.q().startsWith('Kompak!') && g.q().startsWith('Kompak!'), 'rather: kompak terlihat di keduanya');
    ok(h.app().online.engine.s.scores.join() === '3,3', 'rather: kompak -> keduanya +1 (3,3)');
    // pilih ganda dari tamu tidak menimpa pilihan
    g.app().online.api.send('pick', 1);
    await wait(50);
    ok(h.app().online.engine.s.scores.join() === '3,3' && h.app().online.engine.s.phase === 'reveal', 'tamu: pick ganda ditolak');
    ok(!g.buttons().some(b => b.textContent.trim() === 'Lanjut'), 'rather: tombol Lanjut hanya untuk host');
    h.clickText('Lanjut');
    // ronde kedua, tamu memilih lebih dulu
    await waitFor(() => h.choices().length === 2 && g.choices().length === 2, 'ronde 2 rather');
    const c2 = g.choices().map(b => b.textContent);
    g.choices()[0].click();
    await waitFor(() => g.q() !== 'Pilih yang mana?' || g.choices().length === 0, 'tamu memilih duluan');
    await wait(40);
    ok(g.app().online.view.picks === undefined || !JSON.stringify(g.app().online.view).includes('"picks"'), 'rather: view tamu tidak membawa field picks');
    ok(h.choices().length === 2 && h.q() === 'Pilih yang mana?', 'rather: pilihan tamu tidak bocor ke host sebelum host memilih');
    const guestPickLabel = c2[0];
    // kirim pick ganda berbeda dari tamu -> tidak boleh menimpa
    g.app().online.api.send('pick', c2.indexOf(guestPickLabel) === 0 ? 1 : 0);
    await wait(40);
    const hostOther = h.choices().find(b => b.textContent !== guestPickLabel);
    hostOther.click();
    await waitFor(() => h.q().startsWith('Beda:') && g.q().startsWith('Beda:'), 'rather: beda terlihat di keduanya');
    ok(h.app().online.engine.s.scores.join() === '3,3', 'rather: beda -> tanpa poin (3,3)');
    const guestViewReveal = g.q();
    ok(guestViewReveal.startsWith('Beda:'), 'rather: hasil beda sesuai pilihan asli tamu: ' + guestViewReveal);
    h.clickText('Lanjut');
    await waitFor(() => h.choices().length === 2, 'ronde 3 rather');

    // --- 6. Memory online: 16 kartu sinkron sampai selesai ---
    h.$('back').click();
    await waitFor(() => h.visible('home'), 'menu sebelum memory');
    h.document.querySelector('[data-game="memory"]').click();
    await waitFor(() => mem(h).length === 16 && mem(g).length === 16, 'memory tampil di keduanya');
    ok(mem(g).every(b => b.textContent === '♡'), 'memory online: tamu tidak melihat emoji kartu tertutup');
    const vals = h.app().online.engine.s.mem.vals.slice();
    const snapMem = JSON.stringify(h.app().online.engine.s.mem.st);
    g.app().online.api.send('flip', 0);
    g.app().online.api.send('flip', 15);
    await wait(60);
    ok(JSON.stringify(h.app().online.engine.s.mem.st) === snapMem, 'memory online: tamu bukan giliran -> flip ditolak');
    // host cocok sepasang
    const j = vals.findIndex((v, k) => k > 0 && v === vals[0]);
    mem(h)[0].click();
    await waitFor(() => mem(g)[0].textContent === vals[0], 'kartu host terbuka tersinkron ke tamu');
    mem(h)[j].click();
    await waitFor(() => mem(g)[0].textContent === vals[0] && mem(g)[j].textContent === vals[0] && g.app().online.view.progress === 'Skor 1 - 0', 'pasangan cocok tersinkron');
    ok(h.app().online.engine.s.turn === 0, 'memory: cocok -> giliran tetap host');
    // host mismatch -> lock -> timeout -> giliran tamu
    const b = vals.findIndex((v, k) => k !== 0 && k !== j && vals[k] !== vals[0]);
    const c = vals.findIndex((v, k) => k !== 0 && k !== j && k !== b && vals[k] !== vals[0] && vals[k] !== vals[b]);
    mem(h)[b].click(); mem(h)[c].click();
    await waitFor(() => h.app().online.engine.s.mem.lock === true, 'memory: mismatch terkunci');
    await waitFor(() => g.app().online.view.canFlip === false, 'tamu melihat status terkunci');
    g.app().online.api.send('flip', c);
    await wait(40);
    ok(h.app().online.engine.s.turn === 0 && h.app().online.engine.s.mem.st[c] === 1, 'memory online: tamu tidak bisa flip saat lock');
    await waitFor(() => h.app().online.engine.s.turn === 1 && h.app().online.engine.s.mem.lock === false, 'timer mismatch selesai -> giliran tamu', 3000);
    await waitFor(() => g.app().online.view.canFlip === true && mem(g)[b].textContent === '♡' && mem(g)[c].textContent === '♡', 'tamu menerima giliran & kartu tertutup');
    // selesaikan sisa pasangan (giliran tamu tetap selama cocok)
    const seen = new Map(), pairs = [];
    vals.forEach((v, k) => { if (k === 0 || k === j) return; if (seen.has(v)) pairs.push([seen.get(v), k]); else seen.set(v, k); });
    ok(pairs.length === 7, 'memory: 7 pasangan tersisa');
    for (const [x, y] of pairs) {
      await waitFor(() => mem(g)[x].textContent === '♡' && g.app().online.view.canFlip === true, 'giliran tamu siap');
      mem(g)[x].click();
      await waitFor(() => mem(g)[x].textContent === vals[x], 'kartu tamu pertama terbuka');
      mem(g)[y].click();
      await waitFor(() => h.app().online.engine.s.mem.st[y] === 2, 'pasangan tamu cocok di host');
    }
    await waitFor(() => h.app().online.engine.s.phase === 'end' && g.app().online.view.phase === 'end', 'memory online selesai');
    ok(h.app().online.engine.s.scores.join() === '4,10', 'memory online: skor akhir host 4-10: ' + h.app().online.engine.s.scores.join());
    ok(g.app().online.view.scores.join() === '4,10' && g.app().online.view.result === 'Bima menang!', 'memory online: hasil tamu sinkron: ' + g.app().online.view.scores.join() + ' / ' + g.app().online.view.result);
    ok(!g.buttons().some(b => b.textContent.trim() === 'Main lagi'), 'memory online: tombol Main lagi hanya host');
    h.clickText('Main lagi');
    await waitFor(() => g.app().online.view.phase === 'mem' && mem(g).length === 16 && mem(g).every(b => b.textContent === '♡'), 'Main lagi tersinkron ke tamu');
    ok(h.app().online.engine.s.scores.join() === '4,10', 'Main lagi: skor total tetap');
    h.$('back').click();
    await waitFor(() => h.visible('home') && g.app().online.view.phase === 'menu', 'Ganti game / kembali ke menu tersinkron');

    // --- 7. Tamu putus lalu join ulang -> lanjut state terbaru ---
    h.document.querySelector('[data-game="truth"]').click();
    await waitFor(() => g.app().online.view.phase === 'prompt', 'truth mulai');
    h.clickText('Selesai');
    await waitFor(() => h.app().online.engine.s.scores.join() === '5,10', 'host main satu kartu');
    const beforeScores = h.app().online.engine.s.scores.join();
    const beforeCard = h.q();
    g.app().online.api.peer.destroy();
    await waitFor(() => state(h).state === 'guest-left', 'host mendeteksi tamu putus');
    ok(/terputus/i.test(h.$('roomStatus').textContent), 'host: status tamu terputus: ' + h.$('roomStatus').textContent);
    await waitFor(() => g.visible('connModal'), 'tamu melihat overlay koneksi');
    g.$('leaveConn').click();
    ok(!g.visible('roomPanel'), 'tamu keluar room -> panel room hilang');
    g.$('jcode').value = code;
    g.$('oname').value = 'Bima';
    g.$('joinRoom').click();
    await waitFor(() => state(g).state === 'connected' && state(h).state === 'connected' && state(h).guestName === 'Bima', 'tamu join ulang');
    await waitFor(() => g.q() === h.q() && g.q().includes(beforeCard), 'tamu menerima view terbaru setelah join ulang');
    ok(g.app().online.view.scores.join() === beforeScores, 'join ulang: skor berlanjut ' + beforeScores);
    ok(g.app().online.view.turn === 1 && g.buttons().some(b => b.textContent.trim() === 'Selesai'), 'join ulang: giliran tamu tetap berlanjut');
    g.clickText('Selesai');
    await waitFor(() => h.app().online.engine.s.scores.join() === '5,11', 'tamu lanjut main setelah join ulang');

    // --- 8. Room penuh: tamu kedua ditolak ---
    g2 = await open({ hash: '#room=' + code });
    g2.$('oname').value = 'Citra';
    g2.$('joinRoom').click();
    await waitFor(() => g2.visible('connModal') && /penuh/i.test(g2.$('connMsg').textContent), 'tamu kedua ditolak room penuh');
    ok(state(h).state === 'connected' && state(h).guestName === 'Bima', 'room penuh: host & tamu pertama tetap terhubung');
    ok(state(g).state === 'connected', 'room penuh: tamu pertama tidak terganggu');

    // --- 9. Kode salah -> not-found ---
    g3 = await open();
    g3.document.querySelector('[data-mode="online"]').click();
    g3.$('jcode').value = 'ZZZZZ';
    g3.$('oname').value = 'Dodi';
    g3.$('joinRoom').click();
    await waitFor(() => g3.visible('connModal') && /tidak ditemukan/i.test(g3.$('connMsg').textContent), 'kode salah -> room tidak ditemukan');

    // --- 10. Nama tamu berisi HTML tidak dieksekusi ---
    g.app().online.api.peer.destroy();
    await waitFor(() => state(h).state === 'guest-left', 'tamu pertama keluar sebelum tes XSS');
    g4 = await open({ hash: '#room=' + code });
    g4.$('oname').value = '<img src=x onerror=alert(1)>';
    g4.$('joinRoom').click();
    await waitFor(() => state(h).state === 'connected' && state(h).guestName.startsWith('<img'), 'tamu dengan nama HTML bergabung');
    ok(!h.document.querySelector('img'), 'xss: nama tamu HTML tidak menjadi elemen img');
    ok(h.$('roomStatus').textContent.includes('<img'), 'xss: nama tamu tampil sebagai teks');
    ok(h.app().online.engine.s.names[1].length <= 18 && h.app().online.engine.s.names[1].startsWith('<img'), 'xss: nama tamu dipotong ≤ 18 huruf');
    await waitFor(() => g4.app().online && g4.app().online.view && g4.app().online.view.names[1].startsWith('<img'), 'view tamu dengan nama');
    ok(g4.app().online.view.names[1].startsWith('<img'), 'xss: view tamu berisi nama sebagai string biasa');

    // --- 11. Host keluar -> tamu dapat overlay host-left ---
    h.$('leaveRoom').click();
    await waitFor(() => g4.visible('connModal') && g4.$('connMsg').textContent.includes('Host keluar'), 'tamu menerima host-left');
    ok(/host keluar/i.test(g4.$('connMsg').textContent), 'host keluar: pesan overlay jelas: ' + g4.$('connMsg').textContent);
    ok(!h.visible('roomPanel') && h.visible('onlineSetup'), 'host keluar: kembali ke setup online');
    ok(!/#room=/.test(h.window.location.hash), 'host keluar: hash room dibersihkan: ' + h.window.location.hash);
    ok(g4.visible('retryConn') && g4.visible('leaveConn'), 'tamu: overlay punya tombol coba lagi & keluar');
  } catch (e) {
    fail++; failures.push('ERROR: ' + (e && e.stack || e)); console.log('ERROR TES:', e && e.stack || e);
  }

  // --- 12. makeCode & sanitasi helper ---
  try {
    const t = await open();
    const mk = t.window.DuaOnline && t.window.DuaOnline.makeCode;
    ok(typeof mk === 'function', 'DuaOnline.makeCode tersedia');
    if (mk) {
      const codes = new Set();
      for (let i = 0; i < 60; i++) codes.add(mk());
      ok(codes.size === 60 && [...codes].every(c => /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/.test(c)), 'makeCode: 60 kode unik format benar');
    }
    ok(t.window.DuaOnline && t.window.DuaOnline.PREFIX === 'duahati-v1-', 'DuaOnline.PREFIX = duahati-v1-');
    // kode tabrakan -> host mencoba kode baru (unavailable-id)
    if (t.window.DuaOnline) {
      const F = fake.Peer, taken = 'ABCDE';
      const dummy = new F('duahati-v1-' + taken);
      await waitFor(() => fake.registry.has('duahati-v1-' + taken), 'id sibuk terdaftar');
      const eng = t.window.DuaEngine.createSession({ mode: 'online', names: ['A', 'B'] });
      const codes = [], statuses = [];
      const api = t.window.DuaOnline.host({
        code: taken, hostName: 'A', engine: eng, PeerCtor: F,
        onCode(c) { codes.push(c); }, onStatus(st) { statuses.push(st); },
      });
      await waitFor(() => statuses.some(s => s.state === 'waiting'), 'host dapat kode baru setelah tabrakan');
      ok(codes.length === 1 && codes[0] !== taken && /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/.test(codes[0]), 'tabrakan kode -> kode baru valid: ' + codes.join());
      ok(api.code === codes[0], 'api.code mengikuti kode baru');
      api.destroy('left');
      dummy.destroy();
    }
  } catch (e2) {
    fail++; failures.push('ERROR makeCode: ' + (e2 && e2.message)); console.log('ERROR makeCode:', e2 && e2.message);
  }

  // --- 13. Room yatim, host bisu (timeout), reconnect host & tamu ---
  try {
    const t = await open();
    const O = t.window.DuaOnline, F = fake.Peer, E3 = t.window.DuaEngine;
    const eng = E3.createSession({ mode: 'online', names: ['A', 'B'] });
    const hs = [], gs = [], gclose = [];
    const api = O.host({ code: 'HSTAB', hostName: 'A', engine: eng, PeerCtor: F, onStatus(s) { hs.push(s.state); } });
    await waitFor(() => hs.includes('waiting'), 'host iso: siap menunggu');
    const gj = O.join({
      code: 'HSTAB', name: 'B', PeerCtor: F, timeoutMs: 800,
      onStatus(s) { gs.push(s.state); }, onClose(r) { gclose.push(r); },
    });
    await waitFor(() => gs.includes('connected'), 'tamu iso: terhubung');
    ok(hs.includes('connected'), 'host iso: melaporkan connected saat tamu masuk');
    // host kehilangan sinyal broker lalu pulih
    api.peer._drop();
    await waitFor(() => hs.includes('reconnecting'), 'host iso: melaporkan reconnecting');
    await waitFor(() => hs.lastIndexOf('connected') > hs.indexOf('reconnecting'), 'host iso: pulih ke connected setelah reconnect');
    // tamu kehilangan sinyal broker lalu pulih (dulu nyangkut di reconnecting)
    gj.peer._drop();
    await waitFor(() => gs.includes('reconnecting'), 'tamu iso: melaporkan reconnecting');
    await waitFor(() => gs.lastIndexOf('connected') > gs.indexOf('reconnecting'), 'tamu iso: kembali connected, tidak nyangkut');
    // host hilang -> kode lama jadi room yatim
    api.destroy('left');
    await waitFor(() => !fake.registry.has('duahati-v1-HSTAB'), 'id room lama dilepas');
    const yc = [];
    O.join({ code: 'HSTAB', name: 'C', PeerCtor: F, timeoutMs: 800, onClose(r) { yc.push(r); } });
    await waitFor(() => yc.length === 1, 'join ke room yatim ditutup');
    ok(yc[0] === 'not-found', 'room yatim -> not-found: ' + yc[0]);
    // host yang id-nya masih hidup tapi tidak pernah menyambut -> timeout, bukan menggantung
    const zombie = new F('duahati-v1-ZZZZZ');
    await waitFor(() => fake.registry.has('duahati-v1-ZZZZZ'), 'host zombie terdaftar');
    const zc = [], zs = [];
    O.join({ code: 'ZZZZZ', name: 'D', PeerCtor: F, timeoutMs: 150, onStatus(s) { zs.push(s.state); }, onClose(r) { zc.push(r); } });
    await waitFor(() => zc.length === 1, 'join ke host bisu berakhir timeout', 3000);
    ok(zc[0] === 'not-found', 'host bisu -> not-found setelah timeout: ' + zc[0]);
    ok(zs.includes('connecting') && !zs.includes('connected'), 'host bisu: status tidak pernah connected');
    zombie.destroy();
    // kode tidak valid langsung ditolak lokal, tanpa menyentuh jaringan
    const bc = [];
    O.join({ code: 'ABC', name: 'E', PeerCtor: F, onClose(r) { bc.push(r); } });
    await waitFor(() => bc.length === 1, 'kode pendek ditolak langsung');
    ok(bc[0] === 'not-found', 'kode < 5 karakter -> not-found: ' + bc[0]);
    // kode room dari luar yang kotor tidak dipakai mentah sebagai id PeerJS
    const dirtyStatus = [];
    const dirty = O.host({ code: 'a b!c', hostName: 'X', engine: eng, PeerCtor: F, onStatus(s) { dirtyStatus.push(s.state); } });
    await waitFor(() => dirtyStatus.includes('waiting'), 'host dengan kode kotor tetap membuka room');
    ok(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/.test(dirty.code), 'kode kotor diganti kode valid: ' + dirty.code);
    dirty.destroy('left');
  } catch (e3) {
    fail++; failures.push('ERROR iso online: ' + (e3 && e3.message)); console.log('ERROR iso online:', e3 && e3.stack || e3);
  }

  console.log(`\nHASIL: ${pass} lulus, ${fail} gagal`);
  if (fail) { console.log('GAGAL:'); failures.slice(0, 30).forEach(f => console.log(' - ' + f)); }
  live.forEach(t => { try { t.close(); } catch (e) {} });
  await stopServer();
  process.exit(fail ? 1 : 0);
})().catch(async e => { console.error('ERROR TES:', e && e.stack || e); await stopServer(); process.exit(2); });
