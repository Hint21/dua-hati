/* ==========================================================================
   DUA HATI — registry ATURAN permainan (Tahap 5+)

   DUA_REGISTRY hanya tahu cara MENAMPILKAN. Engine lama punya fase tetap
   (prompt / quiz / pick / mem) yang tidak cukup untuk mekanik baru seperti
   ranking, menggambar, atau rantai kata. DUA_PLUGINS menyimpan ATURAN:
   state sendiri, validasi aksi sendiri, dan bentuk view sendiri.

   Kontrak:
     id       : wajib, sama dengan id di window.DUA_GAMES
     init(ctx)                       -> state (harus JSON-able)
     handle(st, p, action, value, ctx) -> {ok:true} | {ok:false,error}
     view(st, p, ctx)                -> potongan view engine
     target?(st)                     -> {p, hand}  (routing serah-terima lokal)
     auto?(st, p, ctx)               -> [action, value] untuk audit otomatis

   Engine memanggilnya hanya saat fase 'plugin'. Game lama tidak tersentuh.
   ========================================================================== */
(function (W) {
  'use strict';

  var items = Object.create(null);
  var order = [];

  function register(def) {
    if (!def || typeof def.id !== 'string' || !def.id) return false;
    if (typeof def.init !== 'function') return false;
    if (typeof def.handle !== 'function') return false;
    if (typeof def.view !== 'function') return false;
    if (!items[def.id]) order.push(def.id);
    items[def.id] = {
      id: def.id,
      version: typeof def.version === 'number' ? def.version : 1,
      init: def.init,
      handle: def.handle,
      view: def.view,
      target: typeof def.target === 'function' ? def.target : null,
      auto: typeof def.auto === 'function' ? def.auto : null,
      // Ditandai true untuk permainan yang butuh waktu berjalan terus
      // (badminton). online.js memakainya untuk mengirim snapshot 15 Hz,
      // bukan satu view per aksi.
      realtime: def.realtime === true
    };
    return true;
  }

  function get(id) { return items[id] || null; }
  function has(id) { return !!items[id]; }
  function list() { return order.map(function (id) { return items[id]; }); }
  function size() { return order.length; }

  W.DUA_PLUGINS = { register: register, get: get, has: has, list: list, size: size };
})(typeof window !== 'undefined' ? window : globalThis);
