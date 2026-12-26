/* Monopoli Keliling (monopoly) — 32 petak, 19 properti, sewa, pajak, kartu kesempatan. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const CARDS = [
    { t: 'cash', n: 50, text: 'Kamu menemukan uang di jalan — +50 koin.' },
    { t: 'cash', n: -50, text: 'Kamu mentraktir pasangan — -50 koin.' },
    { t: 'move', n: 3, text: 'Jalan kaki cepat — maju 3 petak.' },
    { t: 'move', n: -2, text: 'Ketinggalan dompet — mundur 2 petak.' }
  ];

  function cfg(ctx) {
    const d = ctx.arcade.monopoly || {};
    return {
      tiles: d.tiles || [],
      cash: d.cash || 1500,
      salary: d.salary || 200,
      maxTurns: d.maxTurns || 80
    };
  }

  function settle(st, p, amount, ctx, to) {
    // Bayar sejumlah koin; kalau tidak cukup, pemain bangkrut dan lawan menang.
    const names = ctx.names();
    st.cash[p] -= amount;
    if (st.cash[p] < 0) {
      const foe = 1 - p;
      st.cash[foe] += Math.max(0, st.cash[p] + amount);
      st.cash[p] = 0;
      st.over = true;
      st.last = names[p] + ' tidak sanggup membayar ' + amount + ' — bangkrut.';
      ctx.addPoint(foe); ctx.addRound();
      ctx.finish(names[foe] + ' menang! ' + names[p] + ' bangkrut.');
      return false;
    }
    if (to != null && to !== p) st.cash[to] += amount;   // sewa masuk ke pemilik properti
    return true;
  }

  function land(st, p, ctx) {
    const d = cfg(ctx), names = ctx.names();
    const idx = st.pos[p];
    const tile = d.tiles[idx];
    if (!tile) return true;
    if (tile.t === 'prop') {
      const own = st.owner[idx];
      if (own === -1) { st.await = 'buy'; st.last = names[p] + ' mendarat di ' + tile.name + ' — belum ada pemiliknya.'; return true; }
      if (own === p) { st.last = names[p] + ' mendarat di propertinya sendiri: ' + tile.name + '.'; return true; }
      st.last = names[p] + ' mendarat di ' + tile.name + ' milik ' + names[own] + ' — bayar sewa ' + tile.rent + '.';
      return settle(st, p, tile.rent, ctx, own);
    }
    if (tile.t === 'tax') {
      st.last = names[p] + ' kena ' + tile.name + ' — bayar ' + tile.amount + '.';
      return settle(st, p, tile.amount, ctx);
    }
    if (tile.t === 'jail') {
      st.jail[p] = 1;
      st.last = names[p] + ' masuk ' + tile.name + ' — kehilangan giliran berikutnya.';
      return true;
    }
    if (tile.t === 'chance') {
      const card = CARDS[Math.floor(ctx.rng() * CARDS.length)];
      st.last = card.text;
      if (card.t === 'cash') return settle(st, p, -card.n, ctx);
      const size = d.tiles.length;
      const np = (idx + card.n + size) % size;
      st.pos[p] = np;
      if (np < idx) st.cash[p] += d.salary;
      return land(st, p, ctx);
    }
    st.last = names[p] + ' berhenti di ' + tile.name + '.';
    return true;
  }

  function finishByTurns(st, ctx) {
    const names = ctx.names();
    st.over = true;
    ctx.addRound();
    const a = st.cash[0], b = st.cash[1];
    if (a === b) { ctx.finish('Koin sama banyak (' + a + ') — seri!'); return; }
    const w = a > b ? 0 : 1;
    ctx.addPoint(w);
    ctx.finish(names[w] + ' menang! Koin terbanyak: ' + st.cash[w] + ' vs ' + st.cash[1 - w] + '.');
  }

  P.register({
    id: 'monopoly',
    version: 1,
    init(ctx) {
      const d = cfg(ctx);
      const owner = {};
      for (let i = 0; i < d.tiles.length; i++) owner[i] = -1;
      return {
        pos: [0, 0], cash: [d.cash, d.cash], owner, turn: 0, die: [0, 0],
        await: null, jail: [0, 0], turns: 0, over: false,
        last: 'Tekan Lempar dadu. Koin awal ' + d.cash + ' untuk masing-masing.'
      };
    },
    handle(st, p, action, value, ctx) {
      if (st.over) return { ok: false, error: 'permainan sudah selesai' };
      if (p !== st.turn) return { ok: false, error: 'bukan giliranmu' };
      const d = cfg(ctx), names = ctx.names();
      if (st.await === 'buy') {
        if (action === 'buy') {
          const idx = st.pos[p], tile = d.tiles[idx];
          if (!tile || tile.t !== 'prop') return { ok: false, error: 'tidak ada properti di petak ini' };
          if (st.owner[idx] !== -1) return { ok: false, error: 'properti ini sudah dimiliki' };
          if (st.cash[p] < tile.price) return { ok: false, error: 'koin tidak cukup' };
          st.cash[p] -= tile.price;
          st.owner[idx] = p;
          st.await = null;
          st.last = names[p] + ' membeli ' + tile.name + ' seharga ' + tile.price + '.';
          st.turn = 1 - p;
          return { ok: true };
        }
        if (action === 'skip') {
          st.await = null;
          st.last = names[p] + ' melewati kesempatan membeli.';
          st.turn = 1 - p;
          return { ok: true };
        }
        return { ok: false, error: 'putuskan beli atau lewati dulu' };
      }
      if (action !== 'roll') return { ok: false, error: 'aksi tidak tersedia' };
      st.turns++;
      if (st.jail[p] > 0) {
        st.jail[p]--;
        st.last = names[p] + ' masih tertahan di penjara — giliran hangus.';
        st.turn = 1 - p;
        if (st.turns >= d.maxTurns) finishByTurns(st, ctx);
        return { ok: true };
      }
      const d1 = 1 + Math.floor(ctx.rng() * 6), d2 = 1 + Math.floor(ctx.rng() * 6);
      st.die = [d1, d2];
      const size = d.tiles.length;
      const raw = st.pos[p] + d1 + d2;
      if (raw >= size) { st.cash[p] += d.salary; }
      st.pos[p] = raw % size;
      st.last = names[p] + ' dapat ' + d1 + ' + ' + d2 + ' = ' + (d1 + d2) + '.';
      const ok = land(st, p, ctx);
      if (ok && !st.over && st.await !== 'buy') {
        if (st.turns >= d.maxTurns) { finishByTurns(st, ctx); return { ok: true }; }
        st.turn = 1 - p;
      }
      return { ok: true };
    },
    target(st) { return { p: st.turn, hand: false }; },
    view(st, p, ctx) {
      const names = ctx.names();
      const d = cfg(ctx);
      const mine = p === st.turn;
      const choices = [];
      if (mine && !st.over) {
        if (st.await === 'buy') {
          const tile = d.tiles[st.pos[p]];
          choices.push({ label: 'Beli ' + tile.name + ' (' + tile.price + ')', action: 'buy', value: null });
          choices.push({ label: 'Lewati', action: 'skip', value: null });
        } else {
          choices.push({ label: 'Lempar dadu', action: 'roll', value: null });
        }
      }
      return {
        kind: 'board', waiting: false,
        prompt: mine ? (st.await === 'buy' ? 'Mau beli properti ini?' : 'Giliran ' + names[p] + ' — lempar dadu') : 'Menunggu ' + names[st.turn],
        note: st.last,
        turnTag: 'Giliran: ' + names[st.turn],
        progress: names[0] + ': ' + st.cash[0] + ' · ' + names[1] + ': ' + st.cash[1] + ' · Ronde ' + Math.floor(st.turns / 2) + '/' + Math.floor(d.maxTurns / 2),
        board: {
          type: 'monopoly', tiles: d.tiles.map(t => ({ t: t.t, name: t.name, price: t.price || 0, rent: t.rent || 0, amount: t.amount || 0 })),
          pos: st.pos.slice(), cash: st.cash.slice(), owner: Object.assign({}, st.owner), turn: st.turn, die: st.die.slice(), names
        },
        choices
      };
    },
    auto(st, p, ctx) {
      if (st.await === 'buy') {
        const d = cfg(ctx);
        const tile = d.tiles[st.pos[p]];
        if (tile && st.cash[p] >= tile.price + 100) return ['buy', null];
        return ['skip', null];
      }
      return ['roll', null];
    }
  });

  R.register({
    id: 'monopoly', kind: 'board', version: 1,
    how: {
      alat: 'Satu HP · papan 32 petak',
      steps: [
        'Kalian mulai dari petak Mulai dengan 1.500 koin. Tekan Lempar dadu untuk berjalan.',
        'Mendarat di properti tanpa pemilik: pilih Beli kalau koin cukup, atau Lewati.',
        'Mendarat di properti lawan berarti membayar sewa. Pajak mengurangi koin, kartu kesempatan bisa memberi atau mengambil.',
        'Lewat petak Mulai dapat 200 koin. Petak Penjara membuatmu kehilangan satu giliran.'
      ],
      menang: 'Kalau lawan bangkrut kamu langsung menang. Setelah 80 giliran, pemilik koin terbanyak menang.',
      tips: 'Beli properti murah di dekat Mulai — lawanmu lebih sering melewatinya daripada petak jauh.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const b = v.board;
      const wrap = ui.el('div', 'board-scroll');
      const grid = ui.el('div', 'board');
      grid.style.gridTemplateColumns = 'repeat(8, minmax(0, 1fr))';
      b.tiles.forEach((t, i) => {
        const own = b.owner[i];
        const cell = ui.el('div', 'cell mono-cell' + (t.t === 'prop' ? ' prop' : '') + (own === 0 ? ' hl' : own === 1 ? ' sel' : ''));
        cell.appendChild(ui.el('span', 'num', String(i)));
        cell.appendChild(ui.el('span', 'label', t.name + (t.price ? ' · ' + t.price : '')));
        if (b.pos[0] === i) cell.appendChild(ui.el('i', 'piece p0', ''));
        if (b.pos[1] === i) cell.appendChild(ui.el('i', 'piece p1', ''));
        cell.setAttribute('aria-label', 'Petak ' + i + ' ' + t.name + (own === -1 ? '' : ' milik ' + b.names[own]) +
          (b.pos[0] === i ? ' — keping ' + b.names[0] : '') + (b.pos[1] === i ? ' — keping ' + b.names[1] : ''));
        grid.appendChild(cell);
      });
      wrap.appendChild(grid);
      ui.body.appendChild(wrap);
      const bar = ui.el('div', 'note', b.names[0] + ': ' + b.cash[0] + ' koin · ' + b.names[1] + ': ' + b.cash[1] +
        ' koin · Dadu ' + (b.die[0] || '–') + ' + ' + (b.die[1] || '–'));
      bar.style.marginTop = '12px';
      ui.body.appendChild(bar);
      if (v.choices.length) ui.choiceList(v.choices, ctx);
      if (v.note) ui.note(v.note);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
