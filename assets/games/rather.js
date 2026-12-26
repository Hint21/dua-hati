/* Adapter: Lebih Baik Mana (rather) — pilih A/B diam-diam, serah perangkat. */
(function (W) {
  'use strict';
  if (!W.DUA_REGISTRY) return;
  W.DUA_REGISTRY.register({
    id: 'rather',
    kind: 'choices',
    version: 1,
    handoff: true,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'HP diserahkan ke pemain pertama, dia memilih diam-diam.',
        'Setelah memilih, serahkan HP ke pasangan tanpa memberi petunjuk.',
        'Setelah dua-duanya memilih, jawaban dibuka bersama.',
        'Pilihan sama = kompak, dua-duanya dapat poin.'
      ],
      menang: 'Poin terbanyak setelah semua kartu habis.',
      tips: 'Jangan mengintip. Kartu ini soal jujur-jujuran, bukan soal menang.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
