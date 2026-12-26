/* Ludo Mini (ludo) — dua keping per pemain, keluar base dengan angka 6, masuk house pas 20. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  function movable(st, p, die) {
    const out = [];
    const arr = st.tok[p];
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] === -1) { if (die === 6) out.push(i); continue; }
      if (arr[i] < st.track && arr[i] + die <= st.track) out.push(i);
    }
    return out;
  }

  function done(st, p) {
    return st.tok[p].every(x => x === st.track);
  }

  P.register({
    id: 'ludo',
    version: 1,
    init(ctx) {
      const d = ctx.arcade.ludo || {};
      const track = d.track || 20;
      const n = d.tokens || 2;
      const tok = [new Array(n).fill(-1), new Array(n).fill(-1)];
      return { track, tok, turn: 0, die: 0, rolled: false, over: false, last: 'Lempar dadu — angka 6 untuk keluar dari base.' };
    },
    handle(st, p, action, value, ctx) {
      if (st.over) return { ok: false, error: 'permainan sudah selesai' };
      if (p !== st.turn) return { ok: false, error: 'bukan giliranmu' };
      const names = ctx.names();
      if (action === 'roll') {
        if (st.rolled) return { ok: false, error: 'dadu sudah dilempar' };
        const die = 1 + Math.floor(ctx.rng() * 6);
        st.die = die; st.rolled = true;
        const can = movable(st, p, die);
        if (!can.length) {
          st.rolled = false; st.turn = 1 - st.turn;
          st.last = names[p] + ' dapat ' + die + ' — tidak ada keping yang bisa jalan.';
          return { ok: true };
        }
        st.last = names[p] + ' dapat ' + die + '. Pilih keping.';
        return { ok: true };
      }
      if (action !== 'move') return { ok: false, error: 'aksi tidak tersedia' };
      if (!st.rolled) return { ok: false, error: 'lempar dadu dulu' };
      const idx = U.clampInt(value, 0, st.tok[p].length - 1);
      if (idx < 0) return { ok: false, error: 'keping tidak valid' };
      const can = movable(st, p, st.die);
      if (can.indexOf(idx) === -1) return { ok: false, error: 'keping itu tidak bisa jalan' };
      const arr = st.tok[p];
      const foe = 1 - p;
      if (arr[idx] === -1) {
        arr[idx] = 0;
        st.last = names[p] + ' mengeluarkan keping ' + (idx + 1) + ' dari base.';
      } else {
        const to = arr[idx] + st.die;
        arr[idx] = to;
        st.last = names[p] + ' memindahkan keping ' + (idx + 1) + ' ke petak ' + to + '.';
        if (to < st.track) {
          for (let i = 0; i < st.tok[foe].length; i++) {
            if (st.tok[foe][i] === to) {
              st.tok[foe][i] = -1;
              st.last = names[p] + ' memakan keping ' + names[foe] + ' di petak ' + to + ' — kembali ke base.';
            }
          }
        }
      }
      if (done(st, p)) {
        st.over = true;
        ctx.addPoint(p); ctx.addRound();
        ctx.finish(names[p] + ' menang! Kedua keping masuk rumah.');
        return { ok: true };
      }
      st.rolled = false;
      // Angka 6 memberi lemparan tambahan (aturan klasik Ludo).
      if (st.die !== 6) st.turn = foe;
      else st.last += ' Angka 6 — lempar lagi.';
      return { ok: true };
    },
    target(st) { return { p: st.turn, hand: false }; },
    view(st, p, ctx) {
      const names = ctx.names();
      const mine = p === st.turn;
      const choices = [];
      if (mine) {
        if (!st.rolled) choices.push({ label: 'Lempar dadu', action: 'roll', value: null });
        else movable(st, p, st.die).forEach(i => choices.push({
          label: st.tok[p][i] === -1 ? 'Keluarkan keping ' + (i + 1) : 'Jalankan keping ' + (i + 1),
          action: 'move', value: i
        }));
      }
      return {
        kind: 'board', waiting: false,
        prompt: mine ? (st.rolled ? 'Giliran ' + names[p] + ' — pilih keping' : 'Giliran ' + names[p] + ' — lempar dadu') : 'Menunggu ' + names[st.turn],
        note: st.last,
        turnTag: 'Giliran: ' + names[st.turn],
        progress: names[0] + ': ' + st.tok[0].filter(x => x === st.track).length + ' rumah · ' + names[1] + ': ' + st.tok[1].filter(x => x === st.track).length + ' rumah',
        board: { type: 'ludo', track: st.track, tok: st.tok.map(a => a.slice()), turn: st.turn, die: st.die, names },
        choices: choices
      };
    },
    auto(st) {
      if (!st.rolled) return ['roll', null];
      const can = movable(st, st.turn, st.die);
      return ['move', can.length ? can[0] : 0];
    }
  });

  R.register({
    id: 'ludo', kind: 'board', version: 1,
    how: {
      alat: 'Satu HP · lintasan 20 petak, 2 keping',
      steps: [
        'Kalian punya dua keping di base dan bergiliran melempar dadu.',
        'Keping hanya keluar dari base kalau kamu dapat angka 6.',
        'Keping berjalan sesuai angka dadu; mendarat di petak yang sama dengan keping lawan mengirimnya balik ke base.',
        'Keping masuk rumah kalau pas sampai petak 20. Dapat angka 6 berarti boleh melempar lagi.'
      ],
      menang: 'Pemain yang kedua kepingnya sudah masuk rumah lebih dulu menang, dapat satu poin.',
      tips: 'Menahan keping di dekat rumah sering lebih menguntungkan daripada mengejar keping lawan — kamu butuh angka pas, bukan angka besar.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const b = v.board;
      const wrap = ui.el('div', 'board-scroll');
      const grid = ui.el('div', 'board');
      grid.style.gridTemplateColumns = 'repeat(6, minmax(0, 1fr))';
      const add = (label, extra, pawns) => {
        const cell = ui.el('div', 'cell' + (extra ? ' ' + extra : ''));
        cell.appendChild(ui.el('span', 'num', label));
        pawns.forEach(p => cell.appendChild(ui.el('i', 'piece p' + p, '')));
        cell.setAttribute('aria-label', 'Petak ' + label + (pawns.length ? ' — keping ' + pawns.map(p => b.names[p]).join(', ') : ''));
        grid.appendChild(cell);
      };
      const base = [];
      for (let p = 0; p < 2; p++) b.tok[p].forEach(x => { if (x === -1) base.push(p); });
      add('Base', 'alt', base);
      for (let s = 0; s < b.track; s++) {
        const pawns = [];
        for (let p = 0; p < 2; p++) if (b.tok[p].some(x => x === s)) pawns.push(p);
        add(String(s), (s % 2 ? 'alt' : ''), pawns);
      }
      const home = [];
      for (let p = 0; p < 2; p++) b.tok[p].forEach(x => { if (x === b.track) home.push(p); });
      add('Rumah', 'hl', home);
      wrap.appendChild(grid);
      ui.body.appendChild(wrap);
      const die = ui.el('div', 'note', 'Dadu: ' + (b.die ? b.die : '–') + ' · Base: ' + base.length + ' keping');
      die.style.marginTop = '12px';
      ui.body.appendChild(die);
      if (v.choices.length) ui.choiceList(v.choices, ctx);
      if (v.note) ui.note(v.note);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
