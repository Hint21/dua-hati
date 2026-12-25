// Tes alur Dua Hati di jsdom. Jalankan: npm i jsdom && node test/flow.test.cjs
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const FILE = process.argv[2] || path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m); } };
const boot = (storage) => new JSDOM(html, {
  runScripts: 'dangerously', url: 'https://hint21.github.io/dua-hati/', pretendToBeVisual: true,
  beforeParse(w) { if (storage) w.localStorage.setItem('duahati', storage); },
});
const doc = d => d.window.document;
const $ = (d, id) => doc(d).getElementById(id);
const visible = (d, id) => !$(d, id).classList.contains('hidden');
const allButtons = d => [...doc(d).querySelectorAll('button')].filter(b => !b.closest('.hidden'));
const T = (d, s) => allButtons(d).find(b => b.textContent.trim() === s);
const TX = (d, re) => allButtons(d).find(b => re.test(b.textContent.trim()));
const click = (d, b) => { if (!b) throw new Error('tombol tidak ditemukan'); b.click(); };
const q = d => $(d, 'gameBody').querySelector('.question')?.textContent || '';
const choices = d => [...$(d, 'gameBody').querySelectorAll('.choices button')];
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  // --- 1. Truth or Dare: poin, ganti giliran, selesai, riwayat
  {
    const d = boot(), w = d.window;
    $(d, 'p1').value = 'Ayu'; $(d, 'p2').value = 'Bima';
    click(d, $(d, 'start'));
    ok($(d, 'score1').textContent === '0' && $(d, 'score2').textContent === '0', 'truth: skor awal 0-0');
    click(d, doc(d).querySelector('[data-game="truth"]'));
    ok(visible(d, 'play') && !visible(d, 'home'), 'truth: layar permainan terbuka');
    ok($(d, 'turnTag').textContent.includes('Ayu'), 'truth: giliran pertama Ayu');
    ok(/^(Jujur|Tantangan):/.test(q(d)), 'truth: kartu tampil');
    click(d, T(d, 'Selesai'));
    ok($(d, 'score1').textContent === '1' && $(d, 'score2').textContent === '0', 'truth: Selesai -> poin untuk Ayu');
    ok($(d, 'turnTag').textContent.includes('Bima'), 'truth: giliran pindah ke Bima');
    click(d, T(d, 'Lewati'));
    ok($(d, 'score1').textContent === '1' && $(d, 'score2').textContent === '0', 'truth: Lewati -> tanpa poin');
    ok($(d, 'turnTag').textContent.includes('Ayu'), 'truth: giliran kembali ke Ayu');
    let guard = 0;
    while ($(d, 'progress').textContent !== 'Selesai' && guard++ < 20) click(d, T(d, 'Selesai'));
    ok($(d, 'progress').textContent === 'Selesai', 'truth: semua kartu habis -> layar hasil');
    ok(/menang|Seri/.test(q(d)), 'truth: hasil menampilkan pemenang/seri: ' + q(d));
    ok(T(d, 'Main lagi') && T(d, 'Beranda'), 'truth: hasil punya tombol Main lagi & Beranda');
    click(d, T(d, 'Beranda'));
    ok(visible(d, 'home') && !visible(d, 'play'), 'Beranda: kembali ke menu');
    ok(($(d, 'hist').textContent || '').includes('Truth or Dare'), 'Riwayat: permainan tercatat');
  }

  // --- 2. Would You Rather: kompak dapat poin, beda tidak
  {
    const d = boot();
    $(d, 'p1').value = 'Ayu'; $(d, 'p2').value = 'Bima';
    click(d, $(d, 'start'));
    click(d, doc(d).querySelector('[data-game="rather"]'));
    ok(/Berikan perangkat ke Ayu/.test(q(d)), 'rather: minta serah ke Ayu dulu');
    click(d, T(d, 'Saya Ayu'));
    ok(choices(d).length === 2, 'rather: 2 pilihan');
    const pick = choices(d)[0].textContent;
    click(d, T(d, pick));
    ok(/Berikan perangkat ke Bima/.test(q(d)), 'rather: serah ke Bima');
    click(d, T(d, 'Saya Bima'));
    click(d, T(d, pick));
    ok(q(d).startsWith('Kompak!'), 'rather: sepakat -> Kompak');
    let s1 = +$(d, 'score1').textContent, s2 = +$(d, 'score2').textContent;
    click(d, T(d, 'Lanjut'));
    ok(+$(d, 'score1').textContent === s1 + 1 && +$(d, 'score2').textContent === s2 + 1, 'rather: kompak -> keduanya +1');
    ok($(d, 'turnTag').textContent.includes('Bima'), 'rather: giliran pindah ke Bima setelah kartu');
    click(d, T(d, 'Saya Bima'));
    const first = choices(d)[0].textContent;
    click(d, T(d, first));
    click(d, T(d, 'Saya Ayu'));
    const other = choices(d).find(b => b.textContent !== first);
    click(d, other);
    ok(q(d).startsWith('Beda:'), 'rather: beda -> Beda');
    s1 = +$(d, 'score1').textContent; s2 = +$(d, 'score2').textContent;
    click(d, T(d, 'Lanjut'));
    ok(+$(d, 'score1').textContent === s1 && +$(d, 'score2').textContent === s2, 'rather: beda -> tanpa poin');
  }

  // --- 3. Quiz: jawaban rahasia, pass device, Enter mengunci, poin penebak
  {
    const d = boot(), w = d.window;
    $(d, 'p1').value = 'Ayu'; $(d, 'p2').value = 'Bima';
    click(d, $(d, 'start'));
    click(d, doc(d).querySelector('[data-game="quiz"]'));
    ok(/Berikan perangkat ke Ayu/.test(q(d)), 'quiz: handoff ke Ayu');
    click(d, T(d, 'Saya Ayu'));
    ok(!!$(d, 'gameBody').querySelector('input[type=password]'), 'quiz: input jawaban rahasia ada');
    click(d, T(d, 'Kunci jawaban'));
    ok($(d, 'toast').textContent === 'Isi jawaban dulu', 'quiz: jawaban kosong ditolak');
    const inp = $(d, 'gameBody').querySelector('input[type=password]');
    inp.value = 'nasi goreng';
    inp.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const lockedByEnter = !$(d, 'gameBody').querySelector('input[type=password]');
    ok(lockedByEnter, 'quiz: tombol Enter mengunci jawaban');
    if (!lockedByEnter) click(d, T(d, 'Kunci jawaban'));
    ok(/Berikan perangkat ke Bima/.test(q(d)), 'quiz: serah ke Bima');
    click(d, T(d, 'Saya Bima'));
    ok(q(d).includes('ucapkan tebakanmu'), 'quiz: Bima diminta menebak');
    click(d, T(d, 'Sudah menebak, buka jawaban'));
    ok(q(d) === 'Jawabannya: nasi goreng', 'quiz: jawaban rahasia dibuka');
    const before = +$(d, 'score2').textContent;
    click(d, T(d, 'Tebakan cocok'));
    ok(+$(d, 'score2').textContent === before + 1, 'quiz: tebakan cocok -> poin untuk penebak');
    ok($(d, 'turnTag').textContent.includes('Bima'), 'quiz: giliran pindah ke Bima');
    ok(q(d).includes('Berikan perangkat ke Bima'), 'quiz: kartu berikutnya subjek Bima (bergantian)');
    click(d, $(d, 'back'));
  }

  // --- 4. Who Is More Likely: hasil harus jelas (ada pertanyaan + nama)
  {
    const d = boot();
    $(d, 'p1').value = 'Ayu'; $(d, 'p2').value = 'Bima';
    click(d, $(d, 'start'));
    click(d, doc(d).querySelector('[data-game="likely"]'));
    click(d, T(d, 'Saya Ayu'));
    click(d, T(d, 'Ayu'));
    click(d, T(d, 'Saya Bima'));
    ok(q(d).includes('Siapa yang lebih mungkin'), 'likely: pertanyaan tampil saat Bima memilih');
    click(d, T(d, 'Ayu'));
    ok(/^Kompak!.*Siapa yang lebih mungkin.*Ayu/.test(q(d)), 'likely: hasil sepakat menyebut pertanyaan + nama: ' + q(d));
  }

  // --- 5. Memory Match: mismatch ganti giliran, 8 pasangan -> total +8, selesai
  {
    const d = boot(), w = d.window;
    $(d, 'p1').value = 'Ayu'; $(d, 'p2').value = 'Bima';
    click(d, $(d, 'start'));
    click(d, doc(d).querySelector('[data-game="memory"]'));
    ok($(d, 'gameBody').querySelectorAll('.mem').length === 16, 'memory: 16 kartu');
    const deck = w.eval('deck.map(c=>c.v)');
    const s1before = +$(d, 'score1').textContent, s2before = +$(d, 'score2').textContent;
    const j = deck.findIndex((v, k) => k > 0 && v !== deck[0]);
    $(d, 'gameBody').querySelectorAll('.mem')[0].click();
    $(d, 'gameBody').querySelectorAll('.mem')[j].click();
    await sleep(950);
    ok($(d, 'turnTag').textContent.includes('Bima'), 'memory: mismatch -> giliran pindah ke Bima');
    ok(+$(d, 'score1').textContent === s1before && +$(d, 'score2').textContent === s2before, 'memory: mismatch -> tanpa poin');
    ok([...$(d, 'gameBody').querySelectorAll('.mem')].every(b => b.textContent === '♡'), 'memory: kartu mismatch tertutup lagi');
    const seen = new Map(), pairs = [];
    deck.forEach((v, k) => { if (seen.has(v)) pairs.push([seen.get(v), k]); else seen.set(v, k); });
    for (const [a, b] of pairs) {
      $(d, 'gameBody').querySelectorAll('.mem')[a].click();
      $(d, 'gameBody').querySelectorAll('.mem')[b].click();
    }
    ok(+$(d, 'score1').textContent + +$(d, 'score2').textContent === s1before + s2before + 8, 'memory: 8 pasangan -> total poin +8');
    ok($(d, 'progress').textContent === 'Selesai', 'memory: semua kartu cocok -> selesai');
    ok(/menang|Seri/.test(q(d)), 'memory: hasil akhir tampil: ' + q(d));
  }

  // --- 6. Tanggal jadian: hari ini = 0 hari (bahkan pukul 03:00 lokal)
  {
    const d = boot(), w = d.window;
    const pad = n => String(n).padStart(2, '0');
    const real = new Date();
    const ymd = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    const fake = new Date(real.getFullYear(), real.getMonth(), real.getDate(), 3, 0, 0).getTime();
    const RealDate = w.Date;
    w.Date = class extends RealDate {
      constructor(...a) { a.length ? super(...a) : super(fake); }
      static now() { return fake; }
    };
    $(d, 'anniv').value = ymd(real);
    click(d, $(d, 'start'));
    ok($(d, 'turnLabel').textContent.includes('0 hari bersama'), 'tanggal: jadian hari ini = 0 hari: ' + $(d, 'turnLabel').textContent);
    $(d, 'anniv').value = ymd(new Date(fake - 864e5));
    click(d, $(d, 'start'));
    ok($(d, 'turnLabel').textContent.includes('1 hari bersama'), 'tanggal: kemarin = 1 hari: ' + $(d, 'turnLabel').textContent);
  }

  // --- 7. Pilihan level tantangan tersimpan setelah reload
  {
    const d = boot(), w = d.window;
    $(d, 'level').value = 'berani';
    $(d, 'level').dispatchEvent(new w.Event('change', { bubbles: true }));
    const saved = w.localStorage.getItem('duahati');
    const d2 = boot(saved);
    ok($(d2, 'level').value === 'berani', 'level: pilihan "berani" tetap setelah reload');
  }

  // --- 8. Toast di atas overlay (pesan "Kode salah" tidak tertutup modal)
  {
    const d = boot();
    const z = parseInt(d.window.getComputedStyle($(d, 'toast')).zIndex, 10) || 0;
    ok(z >= 5, 'toast: z-index (' + z + ') di atas overlay (5)');
  }

  // --- 9. Panel owner: konfirmasi reset tidak nyangkut setelah panel ditutup
  {
    const d = boot(), w = d.window;
    w.eval('owner=true; gate()');
    ok(visible(d, 'ownerPanel'), 'owner: panel bisa dibuka (uji internal)');
    click(d, T(d, 'Reset hasil'));
    ok(!!T(d, 'Yakin reset?'), 'owner: klik pertama minta konfirmasi');
    click(d, T(d, 'Tutup'));
    w.eval('gate()');
    ok(!!T(d, 'Reset hasil') && !T(d, 'Yakin reset?'), 'owner: buka ulang panel -> tombol reset kembali normal');
  }

  // --- 10. Nama berisi HTML tidak dieksekusi
  {
    const evil = '<img src=x onerror=alert(1)>';
    const d = boot(JSON.stringify({ names: [evil, 'B'], scores: [0, 0], rounds: 0, hist: [evil], anniv: '' }));
    click(d, doc(d).querySelector('[data-game="truth"]'));
    ok(!doc(d).querySelector('#gameBody img') && !doc(d).querySelector('#hist img'), 'xss: nama/riwayat berisi HTML tetap teks biasa');
  }

  console.log(`\nHASIL: ${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERROR TES:', e.message); process.exit(2); });
