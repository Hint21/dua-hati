/* Temukan Jalan Bersama (maze) — dua kepala, satu jalur, langkah terbatas. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const DIRS = { u: [-1, 0], r: [0, 1], d: [1, 0], l: [0, -1] };
  const EXTRA = 8;   // toleransi langkah di atas jalur terpendek

  function parse(entry) {
    const rows = (entry && entry.grid) || [];
    return rows.map(r => String(r).split(''));
  }

  function open(cells, r, c) {
    return !!cells[r] && cells[r][c] === '.';
  }

  // BFS: pastikan ada jalan dari start ke goal dan hitung langkah terpendek.
  function shortest(cells, start, goal) {
    const key = (r, c) => r * 100 + c;
    const q = [[start[0], start[1], 0]];
    const seen = { [key(start[0], start[1])]: 1 };
    while (q.length) {
      const [r, c, d] = q.shift();
      if (r === goal[0] && c === goal[1]) return d;
      Object.keys(DIRS).forEach(k => {
        const nr = r + DIRS[k][0], nc = c + DIRS[k][1];
        if (!open(cells, nr, nc) || seen[key(nr, nc)]) return;
        seen[key(nr, nc)] = 1;
        q.push([nr, nc, d + 1]);
      });
    }
    return -1;
  }

  function pickMap(ctx) {
    const list = (ctx.arcade.maze || []).slice();
    for (let k = 0; k < list.length; k++) {
      const entry = list[(Math.floor(ctx.rng() * list.length) + k) % list.length];
      const cells = parse(entry);
      const start = entry.start || [0, 0];
      const goal = entry.goal || [cells.length - 1, (cells[0] || []).length - 1];
      if (!open(cells, start[0], start[1]) || !open(cells, goal[0], goal[1])) continue;
      const best = shortest(cells, start, goal);
      if (best < 0) continue;
      return { entry, cells, start, goal, best };
    }
    return null;
  }

  P.register({
    id: 'maze',
    version: 1,
    init(ctx) {
      const map = pickMap(ctx);
      const cells = map ? map.cells : [['.', '.', '.'], ['.', '.', '.'], ['.', '.', '.']];
      const start = map ? map.start : [0, 0];
      const goal = map ? map.goal : [2, 2];
      const budget = (map ? map.best : 4) + EXTRA;
      return {
        name: map ? map.entry.name || 'Labirin' : 'Labirin',
        cells, pos: start.slice(), goal: goal.slice(),
        steps: 0, budget: budget, best: map ? map.best : 4,
        stage: 'walk', who: 0, lastOk: false
      };
    },
    handle(st, p, action, value, ctx) {
      if (st.stage !== 'walk') {
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        ctx.finish(st.lastOk
          ? 'Kalian sampai di ujung dalam ' + st.steps + ' langkah!'
          : 'Langkah habis di tengah jalan. Coba lagi?');
        return { ok: true };
      }
      if (action !== 'go') return { ok: false, error: 'aksi tidak tersedia' };
      const d = DIRS[value];
      if (!d) return { ok: false, error: 'arah tidak dikenal' };
      const nr = st.pos[0] + d[0], nc = st.pos[1] + d[1];
      if (!open(st.cells, nr, nc)) return { ok: false, error: 'itu dinding' };
      st.pos = [nr, nc];
      st.steps += 1;
      st.who = 1 - st.who;
      if (nr === st.goal[0] && nc === st.goal[1]) {
        st.lastOk = true; st.stage = 'reveal';
        ctx.addPoint(0); ctx.addPoint(1); ctx.addRound();
        return { ok: true };
      }
      if (st.steps >= st.budget) {
        st.lastOk = false; st.stage = 'reveal'; ctx.addRound();
      }
      return { ok: true };
    },
    target() { return { p: 0, hand: false }; },
    view(st, p, ctx) {
      const base = {
        cells: st.cells, pos: st.pos.slice(), goal: st.goal.slice(), name: st.name,
        steps: st.steps, budget: st.budget,
        progress: 'Langkah ' + st.steps + ' dari ' + st.budget,
        turnTag: 'Jalan terpendek: ' + st.best
      };
      if (st.stage === 'walk') {
        return Object.assign({
          kind: 'move', waiting: false,
          prompt: 'Cari jalan ke pintu keluar',
          note: 'Arahkan bersama. Dinding tidak bisa ditembus, langkah cuma ' + st.budget + '.',
          choices: [
            { label: '⬆ Atas', action: 'go', value: 'u' },
            { label: '➡ Kanan', action: 'go', value: 'r' },
            { label: '⬇ Bawah', action: 'go', value: 'd' },
            { label: '⬅ Kiri', action: 'go', value: 'l' }
          ]
        }, base);
      }
      return Object.assign({
        kind: 'choices', waiting: false,
        prompt: st.lastOk ? 'Sampai di pintu keluar!' : 'Langkah habis',
        note: st.lastOk
          ? 'Kalian pakai ' + st.steps + ' langkah; jalur terpendek ' + st.best + '.'
          : 'Belum sampai pintu keluar. Coba labirin lain.',
        choices: [{ label: 'Lihat hasil', action: 'next', value: null }]
      }, base);
    },
    auto(st, p, ctx) {
      if (st.stage !== 'walk') return ['next', null];
      // Hitung arah pertama jalur terpendek dari posisi sekarang.
      const cells = st.cells, goal = st.goal;
      const key = (r, c) => r * 100 + c;
      const prev = {};
      const q = [st.pos.slice()];
      const seen = { [key(st.pos[0], st.pos[1])]: 1 };
      while (q.length) {
        const [r, c] = q.shift();
        if (r === goal[0] && c === goal[1]) break;
        Object.keys(DIRS).forEach(k => {
          const nr = r + DIRS[k][0], nc = c + DIRS[k][1];
          if (!open(cells, nr, nc) || seen[key(nr, nc)]) return;
          seen[key(nr, nc)] = 1;
          prev[key(nr, nc)] = [r, c, k];
          q.push([nr, nc]);
        });
      }
      let cur = goal.slice(), first = null;
      while (prev[key(cur[0], cur[1])]) {
        const step = prev[key(cur[0], cur[1])];
        first = step[2];
        cur = [step[0], step[1]];
        if (cur[0] === st.pos[0] && cur[1] === st.pos[1]) break;
      }
      return ['go', first || 'r'];
    }
  });

  R.register({
    id: 'maze', kind: 'move', version: 1,
    how: {
      alat: 'Satu HP · labirin 7×7',
      steps: [
        'Kalian mulai dari pojok dan harus mencapai pintu keluar yang bertanda.',
        'Tekan arah untuk melangkah satu petak. Dinding menolak langkahmu.',
        'Langkah dibatasi sedikit di atas jalur terpendek — jadi jangan memutar terlalu jauh.',
        'Sampai di pintu keluar bersama-sama, satu poin untuk berdua.'
      ],
      menang: 'Sampai di pintu keluar sebelum langkah habis = satu poin untuk kalian berdua.',
      tips: 'Tempel satu tangan di dinding lalu ikuti terus — cara lama ini sering lebih cepat daripada menebak arah.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const grid = ui.el('div', 'maze-grid');
      grid.style.gridTemplateColumns = 'repeat(' + ((v.cells && v.cells[0] ? v.cells[0].length : 7)) + ', 1fr)';
      (v.cells || []).forEach((row, r) => {
        row.forEach((ch, c) => {
          const isMe = v.pos && v.pos[0] === r && v.pos[1] === c;
          const isGoal = v.goal && v.goal[0] === r && v.goal[1] === c;
          const cls = 'maze-cell' + (ch === '#' ? ' wall' : ' free') + (isMe ? ' me' : '') + (isGoal ? ' goal' : '');
          const label = ch === '#' ? 'Dinding' : isMe ? 'Kamu di sini' : isGoal ? 'Pintu keluar' : 'Jalan';
          const cell = ui.el('span', cls, ch === '#' ? '' : isMe ? '●' : isGoal ? '★' : '');
          cell.setAttribute('aria-label', label);
          grid.appendChild(cell);
        });
      });
      ui.body.appendChild(grid);
      if (v.note) ui.note(v.note);
      if (v.kind === 'move') {
        const pad = ui.el('div', 'maze-pad');
        v.choices.forEach(ch => pad.appendChild(ui.btn(ch.label, 'choice', () => ctx.act(ch.action, ch.value))));
        ui.body.appendChild(pad);
        return;
      }
      if (v.kind === 'choices') ui.choiceList(v.choices, ctx);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
