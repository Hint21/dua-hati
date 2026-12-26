/* Adapter: Berani Sedikit (spicy) — kartu level berani, boleh dilewati. */
(function (W) {
  'use strict';
  if (!W.DUA_REGISTRY) return;
  W.DUA_REGISTRY.register({
    id: 'spicy',
    kind: 'choices',
    version: 1,
    how: {
      alat: 'Satu HP · sepakati batas dulu',
      steps: [
        'Baca kartu dengan suara pelan, hanya untuk berdua.',
        'Kerjakan atau lewati tanpa perlu menjelaskan.',
        'Tekan "Selesai" bila berani, "Lewati" bila tidak.',
        'Giliran berpindah ke pasangan.'
      ],
      menang: 'Bukan soal poin — soal seberapa jauh kalian berani.',
      tips: 'Kalau ragu, lewati. Batas aman selalu menang.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
