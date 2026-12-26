/* Adapter: Jujur atau Tantangan (truth) — render pilihan, satu HP bergiliran. */
(function (W) {
  'use strict';
  if (!W.DUA_REGISTRY) return;
  W.DUA_REGISTRY.register({
    id: 'truth',
    kind: 'choices',
    version: 1,
    how: {
      alat: 'Satu HP · kartu tema',
      steps: [
        'Pemain yang dapat giliran membaca kartu Jujur atau Tantangan dengan suara keras.',
        'Kalau sudah dilakukan, tekan "Selesai" untuk mengambil poin.',
        'Kalau tidak mau, tekan "Lewati" — tanpa poin, tanpa drama.',
        'Giliran pindah ke pasangan, kartu berikutnya muncul.'
      ],
      menang: 'Pemain dengan poin terbanyak saat kartu habis.',
      tips: 'Level "Berani" membuka kartu yang lebih terbuka. Baca dulu sebelum maju.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
