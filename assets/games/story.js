/* Adapter: Cerita Kita (story) — satu pencerita per kartu. */
(function (W) {
  'use strict';
  if (!W.DUA_REGISTRY) return;
  W.DUA_REGISTRY.register({
    id: 'story',
    kind: 'choices',
    version: 1,
    how: {
      alat: 'Satu HP · satu pencerita per kartu',
      steps: [
        'Pencerita membaca topik dengan suara keras.',
        'Dia bercerita bebas — satu menit atau lebih, sesukanya.',
        'Pendengar boleh bertanya satu hal setelah cerita selesai.',
        'Tekan "Selesai" untuk memberi poin ke pencerita.'
      ],
      menang: 'Tidak ada yang kalah; poin menandai siapa yang bercerita.',
      tips: 'Jangan buru-buru. Sunyi sebentar itu bagian dari cerita.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
