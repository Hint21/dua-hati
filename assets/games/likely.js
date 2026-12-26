/* Adapter: Siapa Paling Mungkin (likely) — pilih nama, buka bersama. */
(function (W) {
  'use strict';
  if (!W.DUA_REGISTRY) return;
  W.DUA_REGISTRY.register({
    id: 'likely',
    kind: 'choices',
    version: 1,
    handoff: true,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Kartu berisi pertanyaan "siapa yang lebih mungkin…".',
        'Setiap pemain memilih satu nama, bergantian tanpa melihat.',
        'Setelah dua pilihan masuk, hasilnya dibuka.',
        'Sama = kompak.'
      ],
      menang: 'Poin dari setiap pilihan yang sama.',
      tips: 'Ini bukan ujian — pilih insting pertama.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
