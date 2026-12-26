/* ==========================================================================
   DUA HATI — instruksi cadangan per kategori
   Sejak Tahap 4 instruksi per-game tinggal di adapter masing-masing
   (assets/games/<id>.js → how). File ini hanya cadangan untuk permainan yang
   belum punya adapter, dipilih lewat kategori.
   ========================================================================== */
(function (W) {
  'use strict';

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

  function catOf(id) {
    var meta = (W.DUA_CATALOG && W.DUA_CATALOG.meta) ? W.DUA_CATALOG.meta(id) : null;
    return (meta && meta.cat) ? meta.cat : 'pasangan';
  }

  // Urutan: adapter registry → kategori → pasangan.
  function get(id) {
    var R = W.DUA_REGISTRY;
    if (R && typeof R.howTo === 'function') {
      var how = R.howTo(id);
      if (how && how.steps && how.steps.length) return how;
    }
    return BY_CAT[catOf(id)] || BY_CAT.pasangan;
  }

  function has(id) {
    var R = W.DUA_REGISTRY;
    if (R && typeof R.howTo === 'function' && R.howTo(id)) return true;
    return false;
  }

  W.DUA_STEPS = { get: get, has: has, byCat: BY_CAT };
})(typeof window !== 'undefined' ? window : globalThis);
