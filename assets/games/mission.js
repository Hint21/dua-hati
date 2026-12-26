/* Adapter: Misi Berdua (mission) — misi kecil yang dikerjakan bersama. */
(function (W) {
  'use strict';
  if (!W.DUA_REGISTRY) return;
  W.DUA_REGISTRY.register({
    id: 'mission',
    kind: 'choices',
    version: 1,
    how: {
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
  });
})(typeof window !== 'undefined' ? window : globalThis);
