/* UNO Berdua (uno) — 108 kartu, 7 kartu di tangan, habiskan kartu untuk menang. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const COLORS = ['merah', 'kuning', 'hijau', 'biru'];
  const LABEL = { lewati: '⊘', balik: '⇄', ambil2: '+2', warna: '★', ambil4: '+4' };
  const COLOR_NAME = { merah: 'Merah', kuning: 'Kuning', hijau: 'Hijau', biru: 'Biru' };
  const SHAPE = { merah: '●', kuning: '▲', hijau: '■', biru: '◆' };

  function buildDeck() {
    const d = [];
    COLORS.forEach(c => {
      d.push({ c: c, v: '0' });
      for (let n = 1; n <= 9; n++) { d.push({ c: c, v: String(n) }); d.push({ c: c, v: String(n) }); }
      ['lewati', 'balik', 'ambil2'].forEach(v => { d.push({ c: c, v: v }); d.push({ c: c, v: v }); });
    });
    for (let k = 0; k < 4; k++) { d.push({ c: 'hitam', v: 'warna' }); d.push({ c: 'hitam', v: 'ambil4' }); }
    return d;
  }

  function canPlay(card, top, color) {
    if (card.c === 'hitam') return true;
    if (card.c === color) return true;
    return card.v === top.v;
  }

  function playable(hand, top, color) {
    const out = [];
    hand.forEach((c, i) => { if (canPlay(c, top, color)) out.push(i); });
    return out;
  }

  function drawOne(st, rng) {
    if (!st.deck.length) {
      const rest = st.discard.slice(0, -1);
      st.discard = st.discard.slice(-1);
      st.deck = U.shuffle(rest, rng);
    }
    return st.deck.length ? st.deck.pop() : null;
  }

  P.register({
    id: 'uno',
    version: 1,
    init(ctx) {
      const deck = U.shuffle(buildDeck(), ctx.rng);
      const hands = [deck.splice(0, 7), deck.splice(0, 7)];
      let top = deck.pop();
      while (top && top.c === 'hitam') { deck.unshift(top); top = deck.pop(); }
      return {
        deck, discard: [top], hands, top, color: top.c, turn: 0,
        needColor: false, over: false, last: 'Kartu atas: ' + top.c + ' ' + (LABEL[top.v] || top.v) + '.'
      };
    },
    handle(st, p, action, value, ctx) {
      if (st.over) return { ok: false, error: 'permainan sudah selesai' };
      if (p !== st.turn) return { ok: false, error: 'bukan giliranmu' };
      const names = ctx.names();
      const foe = 1 - p;
      if (st.needColor) {
        if (action !== 'color') return { ok: false, error: 'pilih warna dulu' };
        if (COLORS.indexOf(value) === -1) return { ok: false, error: 'warna tidak valid' };
        st.color = value; st.needColor = false;
        st.turn = foe;
        st.last = names[p] + ' memilih warna ' + COLOR_NAME[value] + '.';
        return { ok: true };
      }
      if (action === 'draw') {
        if (playable(st.hands[p], st.top, st.color).length) return { ok: false, error: 'masih ada kartu yang bisa dimainkan' };
        const c = drawOne(st, ctx.rng);
        if (c) st.hands[p].push(c);
        st.turn = foe;
        st.last = names[p] + (c ? ' mengambil satu kartu.' : ' tidak bisa mengambil — tumpukan habis.') + ' Giliran ' + names[foe] + '.';
        return { ok: true };
      }
      if (action !== 'play') return { ok: false, error: 'aksi tidak tersedia' };
      const idx = U.clampInt(value, 0, st.hands[p].length - 1);
      if (idx < 0) return { ok: false, error: 'kartu tidak valid' };
      const card = st.hands[p][idx];
      if (!canPlay(card, st.top, st.color)) return { ok: false, error: 'kartu tidak cocok warna atau angka' };
      st.hands[p].splice(idx, 1);
      st.top = card;
      st.discard.push(card);
      if (!st.hands[p].length) {
        st.over = true;
        ctx.addPoint(p); ctx.addRound();
        ctx.finish(names[p] + ' menang! Kartu habis lebih dulu.');
        return { ok: true };
      }
      if (card.c === 'hitam') {
        st.needColor = true;
        st.last = names[p] + ' memainkan kartu hitam ' + (LABEL[card.v] || '') + '. Pilih warna.';
        return { ok: true };
      }
      st.color = card.c;
      if (card.v === 'ambil2') {
        for (let k = 0; k < 2; k++) { const c = drawOne(st, ctx.rng); if (c) st.hands[foe].push(c); }
        st.last = names[p] + ' memainkan +2 — ' + names[foe] + ' mengambil dua kartu dan kehilangan giliran.';
      } else if (card.v === 'lewati' || card.v === 'balik') {
        st.last = names[p] + ' memainkan ' + (card.v === 'lewati' ? 'lewati' : 'balik') + ' — ' + names[foe] + ' kehilangan giliran.';
      } else {
        st.last = names[p] + ' memainkan ' + card.c + ' ' + card.v + '.';
        st.turn = foe;
      }
      return { ok: true };
    },
    target(st) { return { p: st.turn, hand: false }; },
    view(st, p, ctx) {
      const names = ctx.names();
      const mine = p === st.turn;
      const play = playable(st.hands[p], st.top, st.color);
      const choices = [];
      if (mine) {
        if (st.needColor) COLORS.forEach(c => choices.push({ label: 'Pilih ' + COLOR_NAME[c], action: 'color', value: c }));
        else if (!play.length) choices.push({ label: 'Ambil kartu', action: 'draw', value: null });
      }
      return {
        kind: 'board', waiting: false,
        prompt: mine ? 'Giliran ' + names[p] + (st.needColor ? ' — pilih warna' : ' — mainkan satu kartu') : 'Menunggu ' + names[st.turn],
        note: st.last,
        turnTag: 'Giliran: ' + names[st.turn],
        progress: 'Kartu ' + names[0] + ': ' + st.hands[0].length + ' · ' + names[1] + ': ' + st.hands[1].length,
        board: {
          type: 'uno', hand: st.hands[p].map(c => ({ c: c.c, v: c.v })), top: { c: st.top.c, v: st.top.v },
          color: st.color, turn: st.turn, count: [st.hands[0].length, st.hands[1].length],
          names, play: play, mine: mine && !st.needColor
        },
        choices: choices
      };
    },
    auto(st, p) {
      if (st.needColor) {
        const tally = {};
        st.hands[p].forEach(c => { if (c.c !== 'hitam') tally[c.c] = (tally[c.c] || 0) + 1; });
        let best = COLORS[0];
        COLORS.forEach(c => { if ((tally[c] || 0) > (tally[best] || 0)) best = c; });
        return ['color', best];
      }
      const play = playable(st.hands[p], st.top, st.color);
      if (!play.length) return ['draw', null];
      // Dahulukan kartu berwarna, kartu hitam disimpan untuk keadaan mendesak.
      let pick = play[0];
      for (const i of play) {
        if (st.hands[p][i].c !== 'hitam') { pick = i; break; }
      }
      return ['play', pick];
    }
  });

  R.register({
    id: 'uno', kind: 'board', version: 1,
    how: {
      alat: 'Satu HP · 108 kartu, 7 kartu per tangan',
      steps: [
        'Kartu atas menentukan warna dan angka yang boleh dimainkan.',
        'Mainkan satu kartu yang cocok warna atau angkanya. Kartu hitam boleh dimainkan kapan saja.',
        'Kalau tidak ada yang cocok, tekan Ambil kartu — giliran langsung pindah.',
        'Kartu lewati, balik, dan +2 membuat lawan kehilangan giliran; +4 langsung memberi dua hal itu sekaligus.'
      ],
      menang: 'Yang kartunya habis lebih dulu menang, dapat satu poin.',
      tips: 'Simpan kartu hitam sampai tanganmu tinggal satu kartu — kartu hitam tidak pernah ditolak.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const b = v.board;
      const CLS = { merah: 'red', kuning: 'yellow', hijau: 'green', biru: 'blue' };
      const mkCard = (c, can, i) => {
        const cls = c.c === 'hitam' ? 'wild' : CLS[c.c];
        const btn = ui.btn('', 'uno-card ' + cls + (b.mine && can ? ' playable' : ' blocked'), () => {
          if (b.mine && can) ctx.act('play', i);
        });
        const vv = LABEL[c.v] || c.v;
        btn.appendChild(ui.el('span', 'corner tl', vv));
        btn.appendChild(ui.el('span', 'big', vv));
        btn.appendChild(ui.el('span', 'corner br', vv));
        btn.setAttribute('aria-label', 'Kartu ' + c.c + ' ' + vv);
        if (!b.mine || !can) btn.disabled = true;
        return btn;
      };
      const hand = ui.el('div', 'hand');
      b.hand.forEach((c, i) => {
        const can = c.c === 'hitam' || c.c === b.color || c.v === b.top.v;
        hand.appendChild(mkCard(c, can, i));
      });
      ui.body.appendChild(hand);
      const row = ui.el('div', 'deck-row');
      const pile = ui.el('div', 'pile', '');
      pile.appendChild(ui.el('span', '', 'Kartu atas'));
      const topCls = b.top.c === 'hitam' ? 'wild' : CLS[b.top.c];
      const topCard = ui.el('div', 'uno-card ' + topCls, '');
      topCard.appendChild(ui.el('span', 'big', LABEL[b.top.v] || b.top.v));
      pile.appendChild(topCard);
      row.appendChild(pile);
      const colorPile = ui.el('div', 'pile', '');
      colorPile.appendChild(ui.el('span', '', 'Warna aktif'));
      const sw = ui.el('div', 'color-swatch ' + CLS[b.color], '');
      sw.setAttribute('aria-label', 'Warna aktif ' + b.color);
      colorPile.appendChild(sw);
      row.appendChild(colorPile);
      ui.body.appendChild(row);
      if (v.choices.length) ui.choiceList(v.choices, ctx);
      if (v.note) ui.note(v.note);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
