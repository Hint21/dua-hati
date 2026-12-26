/* Ular Tangga (ladder) — papan 100 petak, tangga naik, ular turun, angka pas untuk menang. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  P.register({
    id: 'ladder',
    version: 1,
    init(ctx) {
      const d = ctx.arcade.ladder || {};
      const size = d.size || 100;
      const ladders = {}, snakes = {};
      Object.keys(d.ladders || {}).forEach(k => { ladders[k] = d.ladders[k]; });
      Object.keys(d.snakes || {}).forEach(k => { snakes[k] = d.snakes[k]; });
      return { size, ladders, snakes, pos: [0, 0], turn: 0, die: 0, last: 'Lempar dadu untuk mulai.', over: false, rolls: 0 };
    },
    handle(st, p, action, value, ctx) {
      if (st.over) return { ok: false, error: 'permainan sudah selesai' };
      if (p !== st.turn) return { ok: false, error: 'bukan giliranmu' };
      if (action !== 'roll') return { ok: false, error: 'aksi tidak tersedia' };
      const names = ctx.names();
      const die = 1 + Math.floor(ctx.rng() * 6);
      st.die = die; st.rolls++;
      const now = st.pos[p];
      const raw = now + die;
      let msg = names[p] + ' dapat ' + die + '.';
      if (raw > st.size) {
        st.last = msg + ' Butuh angka pas ' + (st.size - now) + ' — keping tetap di ' + now + '.';
        st.turn = 1 - st.turn;
        return { ok: true };
      }
      let to = raw;
      if (st.ladders[raw] != null) { to = st.ladders[raw]; msg += ' Naik tangga dari ' + raw + ' ke ' + to + '.'; }
      else if (st.snakes[raw] != null) { to = st.snakes[raw]; msg += ' Kena ular di ' + raw + ', turun ke ' + to + '.'; }
      else msg += ' Maju ke ' + to + '.';
      st.pos[p] = to;
      if (to === st.size) {
        st.over = true;
        st.last = msg + ' ' + names[p] + ' sampai 100 — menang!';
        ctx.addPoint(p);
        ctx.addRound();
        ctx.finish(names[p] + ' menang! Sampai petak 100 duluan.');
        return { ok: true };
      }
      st.last = msg;
      st.turn = 1 - st.turn;
      return { ok: true };
    },
    target(st) { return { p: st.turn, hand: false }; },
    view(st, p, ctx) {
      const names = ctx.names();
      const mine = p === st.turn;
      return {
        kind: 'board', waiting: false,
        prompt: mine ? 'Giliran ' + names[p] + ' — lempar dadu' : 'Menunggu ' + names[st.turn] + ' melempar',
        note: st.last,
        turnTag: 'Giliran: ' + names[st.turn],
        progress: names[0] + ' ' + st.pos[0] + ' · ' + names[1] + ' ' + st.pos[1],
        board: { type: 'ladder', size: st.size, ladders: st.ladders, snakes: st.snakes, pos: st.pos.slice(), die: st.die, names },
        choices: mine ? [{ label: 'Lempar dadu', action: 'roll', value: null }] : []
      };
    },
    auto() { return ['roll', null]; }
  });

  R.register({
    id: 'ladder', kind: 'board', version: 1,
    how: {
      alat: 'Satu HP · papan 100 petak',
      steps: [
        'Kalian bergiliran melempar dadu — angka 1 sampai 6.',
        'Keping maju sesuai angka. Mendarat di kaki tangga = naik, kepala ular = turun.',
        'Butuh angka yang pas untuk menginjak petak 100; lebih dari itu keping tetap diam.',
        'Yang pertama sampai tepat di petak 100 menang.'
      ],
      menang: 'Masuk petak 100 dengan angka pas. Pemenang dapat satu poin.',
      tips: 'Petak 98 ada ularnya — kalau kamu di 93–97 dan dapat angka besar, kamu cuma diam; sabar itu bagian dari strategi.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const b = v.board;
      const wrap = ui.el('div', 'board-scroll');
      const grid = ui.el('div', 'board');
      grid.style.gridTemplateColumns = 'repeat(10, minmax(0, 1fr))';
      for (let n = b.size; n >= 1; n--) {
        const up = b.ladders[n], down = b.snakes[n];
        const cell = ui.el('div', 'cell ladder-cell' + ((Math.floor((n - 1) / 10) % 2 === 1) ? ' alt' : '') + (up != null ? ' hl' : ''));
        cell.appendChild(ui.el('span', 'num', String(n)));
        if (up != null) cell.appendChild(ui.el('span', 'label', '↑' + up));
        if (down != null) cell.appendChild(ui.el('span', 'label', '↓' + down));
        if (b.pos[0] === n) cell.appendChild(ui.el('i', 'piece p0', ''));
        if (b.pos[1] === n) cell.appendChild(ui.el('i', 'piece p1', ''));
        cell.setAttribute('aria-label', 'Petak ' + n +
          (b.pos[0] === n ? ' — keping ' + b.names[0] : '') + (b.pos[1] === n ? ' — keping ' + b.names[1] : ''));
        grid.appendChild(cell);
      }
      wrap.appendChild(grid);
      ui.body.appendChild(wrap);
      const die = ui.el('div', 'note', 'Dadu terakhir: ' + (b.die ? b.die : '–'));
      die.style.marginTop = '12px';
      ui.body.appendChild(die);
      if (v.choices && v.choices.length) ui.choiceList(v.choices, ctx);
      if (v.note) ui.note(v.note);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
