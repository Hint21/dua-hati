/* Empat Sejajar (four) — jatuhkan keping, empat sebaris menang. 7x6. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const COLS = 7, ROWS = 6;
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  const at = (cells, r, c) => cells[r * COLS + c];
  const set = (cells, r, c, v) => { cells[r * COLS + c] = v; };

  function lowest(cells, c) {
    for (let r = ROWS - 1; r >= 0; r--) if (at(cells, r, c) === 0) return r;
    return -1;
  }

  function winner(cells, r, c) {
    const v = at(cells, r, c);
    if (!v) return 0;
    for (const [dr, dc] of DIRS) {
      let n = 1;
      for (const s of [1, -1]) {
        let rr = r + dr * s, cc = c + dc * s;
        while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && at(cells, rr, cc) === v) {
          n++; rr += dr * s; cc += dc * s;
        }
      }
      if (n >= 4) return v;
    }
    return 0;
  }

  // Satu langkah coba di salinan papan: beri nilai untuk auto & petunjuk.
  function scoreMove(cells, c, me) {
    const r = lowest(cells, c);
    if (r < 0) return -1;
    const copy = cells.slice();
    set(copy, r, c, me);
    if (winner(copy, r, c) === me) return 1000;
    const foe = me === 1 ? 2 : 1;
    const block = cells.slice();
    set(block, r, c, foe);
    if (winner(block, r, c) === foe) return 500;
    return 3 - Math.abs(3 - c);
  }

  P.register({
    id: 'four',
    version: 1,
    init() {
      return { cells: new Array(COLS * ROWS).fill(0), turn: 0, over: false, dropped: 0, winRow: -1 };
    },
    handle(st, p, action, value, ctx) {
      if (st.over) return { ok: false, error: 'permainan sudah selesai' };
      if (p !== st.turn) return { ok: false, error: 'bukan giliranmu' };
      if (action !== 'drop') return { ok: false, error: 'aksi tidak tersedia' };
      const c = U.clampInt(value, 0, COLS - 1);
      if (c < 0) return { ok: false, error: 'kolom tidak valid' };
      const r = lowest(st.cells, c);
      if (r < 0) return { ok: false, error: 'kolom sudah penuh' };
      set(st.cells, r, c, st.turn + 1);
      st.dropped++;
      const w = winner(st.cells, r, c);
      if (w) {
        st.over = true;
        ctx.addPoint(p);
        ctx.addRound();
        ctx.finish(ctx.names()[p] + ' menang! Empat keping sejajar.');
        return { ok: true };
      }
      if (st.dropped >= COLS * ROWS) {
        st.over = true;
        ctx.addRound();
        ctx.finish('Papan penuh — seri!');
        return { ok: true };
      }
      st.turn = 1 - st.turn;
      return { ok: true };
    },
    target(st) { return { p: st.turn, hand: false }; },
    view(st, p, ctx) {
      const names = ctx.names();
      return {
        kind: 'board', waiting: false,
        prompt: p === st.turn ? 'Giliran ' + names[p] + ' — pilih kolom' : 'Menunggu ' + names[st.turn],
        note: st.turn === 0 ? 'Keping ' + names[0] + ' bulat ●, keping ' + names[1] + ' silang ✕.' : 'Keping ' + names[1] + ' silang ✕, keping ' + names[0] + ' bulat ●.',
        turnTag: 'Giliran: ' + names[st.turn],
        progress: 'Jatuh ' + st.dropped + '/' + (COLS * ROWS),
        board: { type: 'four', cols: COLS, rows: ROWS, cells: st.cells.slice(), turn: st.turn, mine: p },
        choices: []
      };
    },
    auto(st, p) {
      let best = -1, bestScore = -1;
      const me = st.turn + 1;
      for (let c = 0; c < COLS; c++) {
        const sc = scoreMove(st.cells, c, me);
        if (sc > bestScore) { bestScore = sc; best = c; }
      }
      return ['drop', best];
    }
  });

  R.register({
    id: 'four', kind: 'board', version: 1,
    how: {
      alat: 'Satu HP · papan 7×6',
      steps: [
        'Kalian bergiliran menjatuhkan satu keping ke kolom pilihan.',
        'Keping jatuh sampai dasar kolom — pilih kolom yang belum penuh.',
        'Empat keping sejajar mendatar, menegak, atau diagonal langsung menang.',
        'Kalau papan penuh tanpa empat sejajar, permainan seri.'
      ],
      menang: 'Sambungkan empat keping lebih dulu. Pemenang mendapat satu poin.',
      tips: 'Rebut kolom tengah dulu — dari tengah kamu punya tiga arah diagonal sekaligus.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const b = v.board;
      const grid = ui.el('div', 'four-grid');
      for (let c = 0; c < b.cols; c++) {
        const col = ui.el('div', 'four-col');
        const full = b.cells[c] !== 0;
        const drop = ui.btn('⬇', 'four-drop', () => { if (!full) ctx.act('drop', c); });
        drop.setAttribute('aria-label', 'Jatuhkan keping di kolom ' + (c + 1));
        if (full) drop.disabled = true;
        col.appendChild(drop);
        for (let r = 0; r < b.rows; r++) {
          const val = b.cells[r * b.cols + c];
          const cell = ui.btn('', 'four-cell', () => { if (!full) ctx.act('drop', c); });
          cell.appendChild(ui.el('span', 'disc' + (val === 1 ? ' p0' : val === 2 ? ' p1' : '')));
          cell.setAttribute('aria-label', 'Kolom ' + (c + 1) + ' baris ' + (r + 1) +
            (val === 1 ? ' keping pemain 1' : val === 2 ? ' keping pemain 2' : ' kosong'));
          col.appendChild(cell);
        }
        grid.appendChild(col);
      }
      ui.body.appendChild(grid);
      if (v.note) ui.note(v.note);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
