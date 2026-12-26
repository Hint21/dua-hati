/* ==========================================================================
   DUA HATI — instruksi singkat per permainan
   Dipakai layar detail (sheet) di app.js: cara main, alat, cara menang, tips.
   Tidak menyentuh state permainan; murni teks.
   ========================================================================== */
(function (W) {
  'use strict';

  var STEPS = {
    truth: {
      alat: 'Satu HP · kartu tema',
      steps: [
        'Pemain yang dapat giliran membaca kartu Jujur atau Tantangan dengan suara keras.',
        'Kalau sudah dilakukan, tekan "Selesai" untuk mengambil poin.',
        'Kalau tidak mau, tekan "Lewati" — tanpa poin, tanpa drama.',
        'Giliran pindah ke pasangan, kartu berikutnya muncul.'
      ],
      menang: 'Pemain dengan poin terbanyak saat kartu habis.',
      tips: 'Level "Berani" membuka kartu yang lebih terbuka. Baca dulu sebelum maju.'
    },
    rather: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'HP diserahkan ke pemain pertama, dia memilih diam-diam.',
        'Setelah memilih, serahkan HP ke pasangan tanpa memberi petunjuk.',
        'Setelah dua-duanya memilih, jawaban dibuka bersama.',
        'Pilihan sama = kompak, dua-duanya dapat poin.'
      ],
      menang: 'Poin terbanyak setelah semua kartu habis.',
      tips: 'Jangan mengintip. Kartu ini soal jujur-jujuran, bukan soal menang.'
    },
    quiz: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Pemain pertama menulis jawaban rahasia tentang dirinya, lalu mengunci.',
        'HP diserahkan ke pasangan untuk menebak.',
        'Jawaban tebakan dibuka berdampingan dengan jawaban asli.',
        'Pemberi jawaban menilai: cocok atau belum cocok.'
      ],
      menang: 'Tebakan tepat memberi poin ke penebak; salah tidak.',
      tips: 'Jawaban rahasia tidak dikirim ke layar lawan sebelum waktunya — aman dilihat.'
    },
    this: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Kartu menampilkan pertanyaan pilihan: A atau B.',
        'Pemain pertama memilih diam-diam, lalu menyerahkan HP.',
        'Pasangan memilih, jawaban dibuka bersama.',
        'Pilihan sama berarti kalian kompak.'
      ],
      menang: 'Kompak terbanyak sampai kartu habis.',
      tips: 'Pilih cepat. Kebanyakan mikir justru bikin beda.'
    },
    likely: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Kartu berisi pertanyaan "siapa yang lebih mungkin…".',
        'Setiap pemain memilih satu nama, bergantian tanpa melihat.',
        'Setelah dua pilihan masuk, hasilnya dibuka.',
        'Sama = kompak.'
      ],
      menang: 'Poin dari setiap pilihan yang sama.',
      tips: 'Ini bukan ujian — pilih insting pertama.'
    },
    spicy: {
      alat: 'Satu HP · sepakati batas dulu',
      steps: [
        'Baca kartu dengan suara pelan, hanya untuk berdua.',
        'Kerjakan atau lewati tanpa perlu menjelaskan.',
        'Tekan "Selesai" bila berani, "Lewati" bila tidak.',
        'Giliran berpindah ke pasangan.'
      ],
      menang: 'Bukan soal poin — soal seberapa jauh kalian berani.',
      tips: 'Kalau ragu, lewati. Batas aman selalu menang.'
    },
    memory: {
      alat: 'Satu HP · papan kartu',
      steps: [
        'Semua kartu tertutup. Buka dua kartu per giliran.',
        'Kalau simbolnya sama, kartu tetap terbuka dan kamu dapat poin.',
        'Kalau beda, kartu tertutup lagi dan giliran pindah.',
        'Lanjutkan sampai semua pasangan ketemu.'
      ],
      menang: 'Pasangan terbanyak saat papan habis.',
      tips: 'Hafal posisi kartu yang sudah dibuka pasanganmu.'
    },
    story: {
      alat: 'Satu HP · satu pencerita per kartu',
      steps: [
        'Pencerita membaca topik dengan suara keras.',
        'Dia bercerita bebas — satu menit atau lebih, sesukanya.',
        'Pendengar boleh bertanya satu hal setelah cerita selesai.',
        'Tekan "Selesai" untuk memberi poin ke pencerita.'
      ],
      menang: 'Tidak ada yang kalah; poin menandai siapa yang bercerita.',
      tips: 'Jangan buru-buru. Sunyi sebentar itu bagian dari cerita.'
    },
    mission: {
      alat: 'Satu HP · misi kecil berdua',
      steps: [
        'Kartu berisi misi kecil yang harus dilakukan bersama.',
        'Kerjakan misinya, lalu tekan "Selesai".',
        'Kalau tidak mungkin sekarang, tekan "Lewati".',
        'Giliran pindah ke pasangan.'
      ],
      menang: 'Poin dari misi yang berhasil dikerjakan.',
      tips: 'Misi paling kecil biasanya yang paling diingat.'
    }
  };

  var BY_CAT = {
    pasangan: {
      alat: 'Satu HP',
      steps: ['Baca kartu bergantian.', 'Kerjakan atau lewati.', 'Poin diberikan saat selesai.'],
      menang: 'Poin terbanyak saat kartu habis.',
      tips: 'Baca dulu, baru bertindak.'
    },
    kreatif: {
      alat: 'Satu HP',
      steps: ['Baca tantangan di kartu.', 'Kerjakan sesuai aturan yang tertulis.', 'Tekan "Selesai" bila berhasil.'],
      menang: 'Poin dari tantangan yang berhasil.',
      tips: 'Tidak ada jawaban salah di permainan kreatif.'
    },
    puzzle: {
      alat: 'Satu HP',
      steps: ['Amati papan atau petunjuk.', 'Lakukan satu langkah per giliran.', 'Selesaikan sebelum langkah habis.'],
      menang: 'Selesai dengan langkah paling sedikit.',
      tips: 'Catat langkah yang sudah dicoba.'
    },
    papan: {
      alat: 'Satu HP · satu papan',
      steps: ['Lempar dadu atau ambil kartu sesuai giliran.', 'Jalankan satu aksi per giliran.', 'Lanjut sampai ada pemenang.'],
      menang: 'Sesuai aturan papan yang dimainkan.',
      tips: 'Giliran selalu berpindah — jangan lupa menekan tombol giliran.'
    },
    arkade: {
      alat: 'Satu HP · layar sentuh',
      steps: ['Ikuti instruksi di layar.', 'Kendalikan pemain dengan tombol sentuh.', 'Selesaikan ronde untuk mendapat poin.'],
      menang: 'Skor tertinggi saat ronde habis.',
      tips: 'Layar kecil? Putar HP ke posisi mendatar.'
    }
  };

  function get(id) {
    if (STEPS[id]) return STEPS[id];
    var meta = (W.DUA_CATALOG && W.DUA_CATALOG.meta) ? W.DUA_CATALOG.meta(id) : null;
    var cat = meta && meta.cat ? meta.cat : 'pasangan';
    return BY_CAT[cat] || BY_CAT.pasangan;
  }

  W.DUA_STEPS = { get: get, has: function (id) { return !!STEPS[id]; } };
})(typeof window !== 'undefined' ? window : globalThis);
