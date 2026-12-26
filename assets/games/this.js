/* Adapter: Aku atau Kamu (this) — pertanyaan A/B, kompak atau beda. */
(function (W) {
  'use strict';
  if (!W.DUA_REGISTRY) return;
  W.DUA_REGISTRY.register({
    id: 'this',
    kind: 'choices',
    version: 1,
    handoff: true,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Kartu menampilkan pertanyaan pilihan: A atau B.',
        'Pemain pertama memilih diam-diam, lalu menyerahkan HP.',
        'Pasangan memilih, jawaban dibuka bersama.',
        'Pilihan sama berarti kalian kompak.'
      ],
      menang: 'Kompak terbanyak sampai kartu habis.',
      tips: 'Pilih cepat. Kebanyakan mikir justru bikin beda.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
