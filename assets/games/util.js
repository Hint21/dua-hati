/* Utilitas kecil untuk aturan permainan arcade (Tahap 5+). */
(function (W) {
  'use strict';

  function shuffle(arr, rng) {
    const a = arr.slice();
    const r = typeof rng === 'function' ? rng : Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function take(pool, n, rng) {
    return shuffle(Array.isArray(pool) ? pool : [], rng).slice(0, Math.max(0, n));
  }

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  // Huruf kecil tanpa spasi/tanda baca — untuk validasi rantai kata & tebakan.
  function letters(s) {
    return norm(s).replace(/[^a-z]/g, '');
  }

  function clampInt(v, lo, hi) {
    const n = Math.floor(Number(v));
    return isFinite(n) && n >= lo && n <= hi ? n : -1;
  }

  W.DUA_GAME_UTIL = { shuffle, take, norm, letters, clampInt };
})(typeof window !== 'undefined' ? window : globalThis);
