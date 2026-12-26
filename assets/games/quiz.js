/* Adapter: Seberapa Kenal (quiz) — jawaban rahasia + tebakan. */
(function (W) {
  'use strict';
  if (!W.DUA_REGISTRY) return;
  W.DUA_REGISTRY.register({
    id: 'quiz',
    kind: 'quiz',
    version: 1,
    handoff: true,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Pemain pertama menulis jawaban rahasia tentang dirinya, lalu mengunci.',
        'HP diserahkan ke pasangan untuk menebak.',
        'Jawaban tebakan dibuka berdampingan dengan jawaban asli.',
        'Pemberi jawaban menilai: cocok atau belum cocok.'
      ],
      menang: 'Tebakan tepat memberi poin ke penebak; salah tidak.',
      tips: 'Jawaban rahasia tidak dikirim ke layar lawan sebelum waktunya — aman dilihat.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
