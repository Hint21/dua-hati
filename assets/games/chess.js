/* Catur Berdua (chess) — aturan lengkap: bidak, skak, skakmat, seri, promosi, en passant, kastil. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR'.split('');
  const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const BD = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const RD = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const GLYPH = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const VALUE = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

  const colOf = p => p === '.' ? '' : (p === p.toUpperCase() ? 'w' : 'b');
  const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const other = c => c === 'w' ? 'b' : 'w';

  function attacked(b, sq, by) {
    const r = Math.floor(sq / 8), c = sq % 8;
    const p = by === 'w' ? 'P' : 'p';
    const pr = by === 'w' ? 1 : -1;   // bidak putih menyerang dari baris bawahnya
    for (const dc of [-1, 1]) {
      const rr = r + pr, cc = c + dc;
      if (on(rr, cc) && b[rr * 8 + cc] === p) return true;
    }
    const kn = by === 'w' ? 'N' : 'n';
    for (const [dr, dc] of KN) { const rr = r + dr, cc = c + dc; if (on(rr, cc) && b[rr * 8 + cc] === kn) return true; }
    const kg = by === 'w' ? 'K' : 'k';
    for (const [dr, dc] of KG) { const rr = r + dr, cc = c + dc; if (on(rr, cc) && b[rr * 8 + cc] === kg) return true; }
    const R = by === 'w' ? 'R' : 'r', B = by === 'w' ? 'B' : 'b', Q = by === 'w' ? 'Q' : 'q';
    for (const [dr, dc] of RD) {
      let rr = r + dr, cc = c + dc;
      while (on(rr, cc)) {
        const q = b[rr * 8 + cc];
        if (q !== '.') { if (q === R || q === Q) return true; break; }
        rr += dr; cc += dc;
      }
    }
    for (const [dr, dc] of BD) {
      let rr = r + dr, cc = c + dc;
      while (on(rr, cc)) {
        const q = b[rr * 8 + cc];
        if (q !== '.') { if (q === B || q === Q) return true; break; }
        rr += dr; cc += dc;
      }
    }
    return false;
  }

  function kingSq(b, col) {
    const k = col === 'w' ? 'K' : 'k';
    for (let i = 0; i < 64; i++) if (b[i] === k) return i;
    return -1;
  }

  function inCheck(b, col) {
    const k = kingSq(b, col);
    return k >= 0 && attacked(b, k, other(col));
  }

  function pseudo(st) {
    const b = st.b, col = st.turn, foe = other(col), out = [];
    const push = (f, t, extra) => out.push(Object.assign({ f, t, promo: false, ep: false, castle: null }, extra || {}));
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (p === '.' || colOf(p) !== col) continue;
      const r = Math.floor(i / 8), c = i % 8, up = p.toUpperCase();
      if (up === 'P') {
        const dir = col === 'w' ? -1 : 1;
        const startRow = col === 'w' ? 6 : 1;
        const lastRow = col === 'w' ? 0 : 7;
        const r1 = r + dir;
        if (on(r1, c) && b[r1 * 8 + c] === '.') {
          push(i, r1 * 8 + c, { promo: r1 === lastRow });
          const r2 = r + dir * 2;
          if (r === startRow && b[r2 * 8 + c] === '.') push(i, r2 * 8 + c);
        }
        for (const dc of [-1, 1]) {
          const cc = c + dc;
          if (!on(r1, cc)) continue;
          const t = r1 * 8 + cc;
          if (b[t] !== '.' && colOf(b[t]) === foe) push(i, t, { promo: r1 === lastRow });
          else if (t === st.ep && b[t] === '.') push(i, t, { ep: true });
        }
        continue;
      }
      const steps = up === 'N' ? KN : up === 'K' ? KG : up === 'B' ? BD : up === 'R' ? RD : BD.concat(RD);
      for (const [dr, dc] of steps) {
        let rr = r + dr, cc = c + dc;
        while (on(rr, cc)) {
          const t = rr * 8 + cc, q = b[t];
          if (q === '.') push(i, t);
          else { if (colOf(q) === foe) push(i, t); break; }
          if (up === 'N' || up === 'K') break;
          rr += dr; cc += dc;
        }
      }
      if (up === 'K') {
        const row = col === 'w' ? 7 : 0, base = row * 8;
        const rook = col === 'w' ? 'R' : 'r';
        const canK = col === 'w' ? st.castle.wk : st.castle.bk;
        const canQ = col === 'w' ? st.castle.wq : st.castle.bq;
        if (canK && b[base + 7] === rook && b[base + 5] === '.' && b[base + 6] === '.' &&
          !attacked(b, base + 4, foe) && !attacked(b, base + 5, foe)) push(base + 4, base + 6, { castle: 'K' });
        if (canQ && b[base] === rook && b[base + 1] === '.' && b[base + 2] === '.' && b[base + 3] === '.' &&
          !attacked(b, base + 4, foe) && !attacked(b, base + 3, foe)) push(base + 4, base + 2, { castle: 'Q' });
      }
    }
    return out;
  }

  function apply(st, m) {
    const b = st.b.slice();
    const p = b[m.f], col = colOf(p);
    b[m.f] = '.';
    if (m.ep) b[m.t + (col === 'w' ? 8 : -8)] = '.';
    b[m.t] = m.promo ? (col === 'w' ? 'Q' : 'q') : p;
    if (m.castle === 'K') { const rf = col === 'w' ? 63 : 7, rt = col === 'w' ? 61 : 5; b[rt] = b[rf]; b[rf] = '.'; }
    if (m.castle === 'Q') { const rf = col === 'w' ? 56 : 0, rt = col === 'w' ? 59 : 3; b[rt] = b[rf]; b[rf] = '.'; }
    const castle = Object.assign({}, st.castle);
    if (p === 'K') { castle.wk = false; castle.wq = false; }
    if (p === 'k') { castle.bk = false; castle.bq = false; }
    if (m.f === 63 || m.t === 63) castle.wk = false;
    if (m.f === 56 || m.t === 56) castle.wq = false;
    if (m.f === 7 || m.t === 7) castle.bk = false;
    if (m.f === 0 || m.t === 0) castle.bq = false;
    const ep = (p === 'P' || p === 'p') && Math.abs(m.t - m.f) === 16 ? (m.f + m.t) / 2 : -1;
    return { b, ep, castle };
  }

  function legal(st) {
    const col = st.turn, foe = other(col), out = [];
    pseudo(st).forEach(m => {
      const nx = apply(st, m);
      if (!inCheck(nx.b, col)) out.push(m);
    });
    return out;
  }

  function quiet(b) {
    let n = 0;
    for (let i = 0; i < 64; i++) if (b[i] !== '.' && b[i].toUpperCase() !== 'K') n++;
    return n === 0;
  }

  P.register({
    id: 'chess',
    version: 1,
    init() {
      return {
        b: START.slice(), turn: 'w', ep: -1, castle: { wk: true, wq: true, bk: true, bq: true },
        ply: 0, maxPly: 100, sel: -1, over: false, last: 'Putih jalan duluan — pilih bidak lalu petak tujuan.'
      };
    },
    handle(st, p, action, value, ctx) {
      if (st.over) return { ok: false, error: 'permainan sudah selesai' };
      if (p !== (st.turn === 'w' ? 0 : 1)) return { ok: false, error: 'bukan giliranmu' };
      const names = ctx.names();
      if (action === 'pick') {
        const sq = U.clampInt(value, 0, 63);
        if (sq < 0) return { ok: false, error: 'petak tidak valid' };
        if (colOf(st.b[sq]) !== st.turn) return { ok: false, error: 'itu bukan bidakmu' };
        st.sel = sq;
        return { ok: true };
      }
      if (action === 'clear') { st.sel = -1; return { ok: true }; }
      if (action !== 'move') return { ok: false, error: 'aksi tidak tersedia' };
      if (st.sel < 0) return { ok: false, error: 'pilih bidak dulu' };
      const to = U.clampInt(Array.isArray(value) ? value[1] : value, 0, 63);
      if (to < 0) return { ok: false, error: 'petak tujuan tidak valid' };
      const m = legal(st).find(x => x.f === st.sel && x.t === to);
      if (!m) return { ok: false, error: 'langkah tidak sah' };
      const nx = apply(st, m);
      st.b = nx.b; st.ep = nx.ep; st.castle = nx.castle;
      st.ply++; st.sel = -1; st.turn = other(st.turn);
      const who = st.turn === 'w' ? 0 : 1;
      const can = legal(st);
      st.last = names[1 - who] + ' melangkah. ' + names[who] + (can.length ? ' jalan.' : (inCheck(st.b, st.turn) ? ' skakmat!' : ' tidak punya langkah — seri.'));
      if (!can.length) {
        st.over = true;
        if (inCheck(st.b, st.turn)) {
          ctx.addPoint(1 - who); ctx.addRound();
          ctx.finish(names[1 - who] + ' menang! Skakmat.');
        } else {
          ctx.addRound();
          ctx.finish('Skakmat tidak terjadi — papan terkunci. Seri!');
        }
        return { ok: true };
      }
      if (quiet(st.b)) {
        st.over = true; ctx.addRound();
        ctx.finish('Tinggal dua raja — seri!');
        return { ok: true };
      }
      if (st.ply >= st.maxPly) {
        st.over = true; ctx.addRound();
        ctx.finish('Seratus langkah tanpa pemenang — seri!');
        return { ok: true };
      }
      return { ok: true };
    },
    target(st) { return { p: st.turn === 'w' ? 0 : 1, hand: false }; },
    view(st, p, ctx) {
      const names = ctx.names();
      const actor = st.turn === 'w' ? 0 : 1;
      const mine = p === actor;
      return {
        kind: 'board', waiting: false,
        prompt: mine ? 'Giliran ' + names[p] + ' — pilih bidak lalu petak tujuan' : 'Menunggu ' + names[actor] + ' melangkah',
        note: st.last + (inCheck(st.b, st.turn) ? ' ' + names[actor] + ' sedang diskak!' : ''),
        turnTag: 'Giliran: ' + names[actor] + ' (' + (st.turn === 'w' ? 'putih' : 'hitam') + ')',
        progress: 'Langkah ' + st.ply + '/' + st.maxPly,
        board: { type: 'chess', b: st.b.slice(), turn: st.turn, sel: st.sel, mine: mine, glyph: GLYPH },
        choices: []
      };
    },
    auto(st, p) {
      const can = legal(st);
      if (!can.length) return ['clear', null];
      let best = can[0], bestScore = -1;
      can.forEach(m => {
        const gain = st.b[m.t] !== '.' ? (VALUE[st.b[m.t].toUpperCase()] || 0) * 10 : 0;
        const sc = gain + m.t * 0.01 + (m.promo ? 50 : 0) + (m.castle ? 5 : 0);
        if (sc > bestScore) { bestScore = sc; best = m; }
      });
      if (st.sel !== best.f) {
        // Dua aksi berurutan dibutuhkan; sel diisi lewat pick, lalu move.
        return ['pick', best.f];
      }
      return ['move', [best.f, best.t]];
    }
  });

  R.register({
    id: 'chess', kind: 'board', version: 1,
    how: {
      alat: 'Satu HP · papan 8×8',
      steps: [
        'Putih jalan duluan. Tekan bidakmu, lalu tekan petak tujuan.',
        'Semua langkah sah menurut aturan catur: bidak, promosi, en passant, dan kastil.',
        'Kamu tidak boleh membuat raja sendiri diskak.',
        'Skakmat, papan terkunci, tinggal dua raja, atau 100 langkah tanpa pemenang mengakhiri permainan.'
      ],
      menang: 'Yang berhasil men-skakmat lawan menang dan dapat satu poin. Seri tidak memberi poin.',
      tips: 'Kuasai empat petak tengah dengan bidak dulu. Catur cepat kalah kalau raja dan benteng belum disandarkan.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const b = v.board;
      const wrap = ui.el('div', 'chess-wrap');
      const grid = ui.el('div', 'chess-board');
      for (let i = 0; i < 64; i++) {
        const r = Math.floor(i / 8), c = i % 8;
        const p = b.b[i];
        const white = p !== '.' && p === p.toUpperCase();
        const cls = 'chess-sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark') + (i === b.sel ? ' sel' : '');
        const cell = ui.btn('', cls, () => {
          if (!b.mine) return;
          if (b.sel >= 0) ctx.act('move', [b.sel, i]);
          else if (p !== '.' && white === (b.turn === 'w')) ctx.act('pick', i);
        });
        if (p !== '.') cell.appendChild(ui.el('span', white ? 'w' : 'b', b.glyph[p]));
        if (r === 7) cell.appendChild(ui.el('span', 'coord', String.fromCharCode(97 + c)));
        cell.setAttribute('aria-label', (p === '.' ? 'Petak kosong ' : 'Bidak ' + p + ' di ') + String.fromCharCode(97 + c) + (8 - r));
        grid.appendChild(cell);
      }
      wrap.appendChild(grid);
      ui.body.appendChild(wrap);
      if (v.note) ui.note(v.note);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
