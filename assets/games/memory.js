/* Adapter: Memori Hati (memory) — papan kartu pasangan simbol. */
(function (W) {
  'use strict';
  if (!W.DUA_REGISTRY) return;
  W.DUA_REGISTRY.register({
    id: 'memory',
    kind: 'memory',
    version: 1,
    how: {
      alat: 'Satu HP · papan kartu',
      steps: [
        'Semua kartu tertutup. Buka dua kartu per giliran.',
        'Kalau simbolnya sama, kartu tetap terbuka dan kamu dapat poin.',
        'Kalau beda, kartu tertutup lagi dan giliran pindah.',
        'Lanjutkan sampai semua pasangan ketemu.'
      ],
      menang: 'Pasangan terbanyak saat papan habis.',
      tips: 'Hafal posisi kartu yang sudah dibuka pasanganmu.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
