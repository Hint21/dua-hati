/* Puzzle Foto Bersama (slidepuzzle) — geser delapan keping sampai urut, bergantian. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const SIDE = 3, CELLS = SIDE * SIDE, BUDGET = 60, SCRAMBLE = 7;
  const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, 0];

  function neighbors(idx) {
    const r = Math.floor(idx / SIDE), c = idx % SIDE, out = [];
    if (r > 0) out.push(idx - SIDE);
    if (r < SIDE - 1) out.push(idx + SIDE);
    if (c > 0) out.push(idx - 1);
    if (c < SIDE - 1) out.push(idx + 1);
    return out;
  }

  function swap(cells, a, b) {
    const next = cells.slice();
    const t = next[a]; next[a] = next[b]; next[b] = t;
    return next;
  }

  // BFS dari susunan sekarang ke susunan selesai. Dipakai `auto()` supaya tes
  // dan mode demo tidak perlu menebak-nebak langkah.
  function solve(cells) {
    const start = cells.join(',');
    if (start === SOLVED.join(',')) return [];
    const prev = { [start]: null };
    let q = [cells.slice()];
    let guard = 0;
    while (q.length && guard < 120000) {
      const nextQ = [];
      for (const cur of q) {
        guard++;
        const blank = cur.indexOf(0);
        for (const nb of neighbors(blank)) {
          const next = swap(cur, blank, nb);
          const key = next.join(',');
          if (prev[key] !== undefined) continue;
          prev[key] = { from: cur.join(','), tile: nb };
          if (key === SOLVED.join(',')) {
            const path = [];
            let k = key;
            while (prev[k]) { path.push(prev[k].tile); k = prev[k].from; }
            return path.reverse();
          }
          nextQ.push(next);
        }
      }
      q = nextQ;
    }
    return [];
  }

  P.register({
    id: 'slidepuzzle',
    version: 1,
    init(ctx) {
      let cells = SOLVED.slice(), blank = CELLS - 1;
      for (let k = 0; k < SCRAMBLE; k++) {
        const opts = neighbors(blank).filter(nb => nb !== blank);
        const pick = opts[Math.floor(ctx.rng() * opts.length)] || opts[0];
        cells = swap(cells, blank, pick);
        blank = pick;
      }
      if (cells.join(',') === SOLVED.join(',')) cells = swap(cells, CELLS - 1, CELLS - 2);
      return { cells: cells, moves: 0, budget: BUDGET, stage: 'geser', who: 0, lastOk: false };
    },
    handle(st, p, action, value, ctx) {
      if (st.stage !== 'geser') {
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        ctx.finish(st.lastOk
          ? 'Puzzle selesai dalam ' + st.moves + ' geseran!'
          : 'Belum selesai, batas geseran habis. Coba lagi?');
        return { ok: true };
      }
      if (action !== 'move') return { ok: false, error: 'aksi tidak tersedia' };
      const idx = U.clampInt(value, -1, CELLS - 1);
      if (idx < 0) return { ok: false, error: 'keping tidak valid' };
      const blank = st.cells.indexOf(0);
      if (neighbors(blank).indexOf(idx) === -1) return { ok: false, error: 'keping itu tidak bersebelahan dengan kotak kosong' };
      st.cells = swap(st.cells, blank, idx);
      st.moves += 1;
      st.who = 1 - st.who;
      if (st.cells.join(',') === SOLVED.join(',')) {
        st.lastOk = true; st.stage = 'reveal';
        ctx.addPoint(0); ctx.addPoint(1); ctx.addRound();
        return { ok: true };
      }
      if (st.moves >= st.budget) { st.lastOk = false; st.stage = 'reveal'; ctx.addRound(); }
      return { ok: true };
    },
    target() { return { p: 0, hand: false }; },
    view(st, p, ctx) {
      const base = {
        cells: st.cells.slice(), moves: st.moves, budget: st.budget,
        progress: 'Geseran ' + st.moves + ' dari ' + st.budget,
        turnTag: 'Keping kosong: ' + (st.cells.indexOf(0) + 1)
      };
      if (st.stage === 'geser') {
        return Object.assign({
          kind: 'slide', waiting: false,
          prompt: 'Susun angka 1 sampai 8 berurutan',
          note: 'Tekan keping yang bersebelahan dengan kotak kosong untuk menggesernya. Bergantian, jangan rebutan.',
          blank: st.cells.indexOf(0)
        }, base);
      }
      return Object.assign({
        kind: 'choices', waiting: false,
        prompt: st.lastOk ? 'Puzzle selesai!' : 'Geseran habis',
        note: st.lastOk ? 'Kalian susun dengan ' + st.moves + ' geseran.' : 'Belum urut semua. Coba lagi.',
        choices: [{ label: 'Lihat hasil', action: 'next', value: null }]
      }, base);
    },
    auto(st) {
      if (st.stage !== 'geser') return ['next', null];
      const path = solve(st.cells);
      return ['move', path.length ? path[0] : st.cells.indexOf(0)];
    }
  });

  R.register({
    id: 'slidepuzzle', kind: 'slide', version: 1,
    how: {
      alat: 'Satu HP · papan geser 3×3',
      steps: [
        'Delapan keping angka dan satu kotak kosong di papan 3×3.',
        'Tekan keping di sebelah kotak kosong untuk menggesernya ke ruang kosong itu.',
        'Kalian bergantian menggeser — satu orang satu langkah, lalu pasangan.',
        'Susun angka 1–8 berurutan, kotak kosong di pojok kanan bawah.'
      ],
      menang: 'Papan urut sebelum batas geseran habis = satu poin untuk kalian berdua.',
      tips: 'Selesaikan baris paling atas dulu, lalu baris kedua; jangan memutar keping yang sudah benar.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const grid = ui.el('div', 'slide-grid');
      (v.cells || []).forEach((val, idx) => {
        const empty = val === 0;
        const b = ui.btn(empty ? '' : String(val), 'slide-cell' + (empty ? ' empty' : ''), () => {
          if (v.kind !== 'slide') return;
          ctx.act('move', idx);
        });
        b.setAttribute('data-cell', String(idx));
        b.setAttribute('aria-label', empty ? 'Kotak kosong' : 'Keping ' + val);
        if (empty) b.setAttribute('aria-disabled', 'true');
        grid.appendChild(b);
      });
      ui.body.appendChild(grid);
      if (v.note) ui.note(v.note);
      if (v.kind === 'choices') ui.choiceList(v.choices, ctx);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
