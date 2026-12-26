/* ==========================================================================
   DUA HATI — registry permainan (Tahap 4)
   Satu tempat untuk mendaftarkan permainan. Setiap game punya adapter di
   assets/games/<id>.js yang mendaftar ke sini.

   Kontrak adapter:
     id       : wajib, sama dengan id di window.DUA_GAMES
     kind     : 'choices' | 'quiz' | 'memory'  (cara render bawaan)
     version  : nomor revisi adapter
     how      : { alat, steps[], menang, tips }  — isi sheet detail
     render?(ui, view, ctx) : override penuh bila kind tidak cukup

   Engine tetap di engine.js (state + aturan). Registry hanya tahu cara
   MENAMPILKAN, sehingga game baru tidak perlu menyentuh renderView di app.js.
   ========================================================================== */
(function (W) {
  'use strict';

  var KINDS = ['choices', 'quiz', 'memory', 'typing', 'board', 'hunt', 'rank', 'clue', 'move', 'slide', 'arcade'];
  var items = Object.create(null);
  var order = [];

  function isHow(how) {
    return !!how && Array.isArray(how.steps) && how.steps.length > 0;
  }

  function register(def) {
    if (!def || typeof def.id !== 'string' || !def.id) return false;
    var id = def.id;
    var kind = KINDS.indexOf(def.kind) === -1 ? 'choices' : def.kind;
    var entry = {
      id: id,
      kind: kind,
      version: typeof def.version === 'number' ? def.version : 1,
      how: isHow(def.how) ? def.how : null,
      render: typeof def.render === 'function' ? def.render : null
    };
    if (!items[id]) order.push(id);
    items[id] = entry;
    return true;
  }

  function get(id) { return items[id] || null; }
  function has(id) { return !!items[id]; }
  function list() { return order.map(function (id) { return items[id]; }); }
  function size() { return order.length; }

  function howTo(id) {
    var ad = get(id);
    return (ad && ad.how) ? ad.how : null;
  }

  // Resolusi render. `view.kind` dari engine adalah sumber kebenaran fase
  // (memory/input berubah jadi 'waiting' saat ronde selesai), jadi ia menang
  // atas deklarasi adapter. Adapter hanya boleh override lewat render().
  function render(ui, view, ctx) {
    if (!view) return;
    if (view.kind === 'memory' && ui.memoryGrid) return ui.memoryGrid(view, ctx);
    if (view.kind === 'input' && ui.secretInput) return ui.secretInput(view, ctx);
    var ad = get(view.game);
    if (ad && ad.render) return ad.render(ui, view, ctx);
    return ui.generic(view, ctx);
  }

  W.DUA_REGISTRY = {
    KINDS: KINDS,
    register: register,
    get: get,
    has: has,
    list: list,
    size: size,
    howTo: howTo,
    render: render
  };
})(typeof window !== 'undefined' ? window : globalThis);
