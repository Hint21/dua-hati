/* Protokol realtime Dua Hati: snapshot 15 Hz dari host + interpolasi di tamu.
   Tidak menyentuh DOM dan tidak memakai timer bawaan, supaya bisa diuji
   dengan jam palsu (setiap "detik" ditentukan pemanggil). */
(function (W) {
  'use strict';

  const SNAP_HZ = 15;
  const SNAP_MS = 1000 / SNAP_HZ;   // 66,67 ms
  const SNAP_MAX = SNAP_HZ * 2;     // tamu cukup menyimpan 2 detik riwayat

  const clamp01 = t => t < 0 ? 0 : t > 1 ? 1 : t;
  const lerp = (a, b, t) => a + (b - a) * t;

  // Penjaga laju: hanya mengirim bila jatah waktu sudah lewat.
  // `now` disuntik supaya tes tidak bergantung pada waktu nyata.
  function snapshotter(send, opts) {
    opts = opts || {};
    const hz = opts.hz || SNAP_HZ;
    const gap = 1000 / hz;
    const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
    let last = -Infinity, pending = null, sent = 0, dropped = 0;

    function kirim(view) {
      if (typeof send !== 'function') return false;
      try { send(view); sent++; last = now(); pending = null; return true; }
      catch (e) { return false; }
    }

    return {
      // Selalu simpan yang terbaru; kirim hanya kalau jatah waktu lewat.
      push(view) {
        const t = now();
        if (t - last >= gap) return kirim(view);
        pending = view;
        dropped++;
        return false;
      },
      // Dipanggil saat tick berikutnya tiba: mengirim snapshot yang tertahan.
      flush() {
        if (!pending) return false;
        const t = now();
        if (t - last < gap) return false;
        return kirim(pending);
      },
      get hz() { return hz; },
      get sent() { return sent; },
      get dropped() { return dropped; },
      get pending() { return pending; }
    };
  }

  // Interpolasi nilai angka pada dua snapshot. `t` 0 = prev, 1 = next.
  function interp(prev, next, t) {
    const a = clamp01(t);
    if (typeof prev === 'number' && typeof next === 'number') return lerp(prev, next, a);
    if (Array.isArray(prev) && Array.isArray(next)) {
      const out = new Array(Math.min(prev.length, next.length));
      for (let i = 0; i < out.length; i++) out[i] = interp(prev[i], next[i], a);
      return out;
    }
    if (prev && next && typeof prev === 'object' && typeof next === 'object') {
      const out = {};
      Object.keys(next).forEach(k => {
        out[k] = k in prev ? interp(prev[k], next[k], a) : next[k];
      });
      return out;
    }
    return next === undefined ? prev : next;
  }

  // Riwayat snapshot tamu: simpan dua terakhir, beri posisi yang sudah dihaluskan.
  function buffer(opts) {
    opts = opts || {};
    const max = opts.max || SNAP_MAX;
    const items = [];
    return {
      push(snap, ts) {
        const t = typeof ts === 'number' ? ts : Date.now();
        items.push({ ts: t, snap });
        while (items.length > max) items.shift();
        return items.length;
      },
      // delay ms: tamu sengaja menggambar sedikit ke belakang supaya ada dua
      // snapshot untuk diinterpolasi (menghindari gerak tersendat).
      at(nowTs, delay) {
        if (!items.length) return null;
        if (items.length === 1) return items[0].snap;
        const target = (typeof nowTs === 'number' ? nowTs : Date.now()) - (delay || 0);
        let a = items[0], b = items[items.length - 1];
        for (let i = 0; i < items.length - 1; i++) {
          if (items[i].ts <= target && items[i + 1].ts >= target) { a = items[i]; b = items[i + 1]; break; }
        }
        const span = b.ts - a.ts;
        const t = span > 0 ? (target - a.ts) / span : 1;
        return interp(a.snap, b.snap, t);
      },
      get size() { return items.length; },
      clear() { items.length = 0; }
    };
  }

  W.DuaSnap = { SNAP_HZ, SNAP_MS, SNAP_MAX, snapshotter, interp, buffer, lerp, clamp01 };
})(typeof window !== 'undefined' ? window : globalThis);
