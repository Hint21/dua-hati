/* Blind Ranking (ranking) — urutkan 5 hal tanpa melihat urutan pasangan. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const PER = 5;

  function settle(st, ctx) {
    let match = 0;
    for (let k = 0; k < PER; k++) if (st.order[0][k] === st.order[1][k]) match++;
    st.match += match;
    ctx.addPoint(0, match); ctx.addPoint(1, match); ctx.addRound();
    st.lastMatch = match;
    st.stage = 'reveal';
  }

  P.register({
    id: 'ranking',
    version: 1,
    init(ctx) {
      return { deck: U.take(ctx.arcade.ranking, 4, ctx.rng), i: 0, who: 0, order: [[], []], stage: 'pick', match: 0, lastMatch: 0 };
    },
    handle(st, p, action, value, ctx) {
      const card = st.deck[st.i];
      if (!card) { ctx.finish('Seri, daftar peringkatnya habis!'); return { ok: true }; }
      if (st.stage === 'reveal') {
        if (p !== 0) return { ok: false, error: 'hanya host' };
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        st.i += 1; st.who = 0; st.order = [[], []]; st.stage = 'pick';
        if (st.i >= st.deck.length) {
          ctx.finish('Seri, kalian kompak ' + st.match + ' dari ' + (st.deck.length * PER) + ' posisi!');
        }
        return { ok: true };
      }
      if (p !== st.who) return { ok: false, error: 'bukan giliranmu' };
      if (action !== 'pick') return { ok: false, error: 'aksi tidak tersedia' };
      const idx = U.clampInt(value, 0, card.items.length - 1);
      if (idx < 0) return { ok: false, error: 'pilihan tidak valid' };
      if (st.order[st.who].indexOf(idx) !== -1) return { ok: false, error: 'sudah diurutkan' };
      st.order[st.who].push(idx);
      if (st.order[st.who].length < card.items.length) return { ok: true };
      if (st.who === 0) { st.who = 1; return { ok: true }; }
      settle(st, ctx);
      return { ok: true };
    },
    target(st) {
      if (st.stage === 'reveal') return { p: 0, hand: false };
      return { p: st.who, hand: true };
    },
    view(st, p, ctx) {
      const names = ctx.names();
      const card = st.deck[Math.min(st.i, st.deck.length - 1)];
      if (!card) return { kind: 'waiting', waiting: true, wait: 'Menunggu…' };
      if (st.stage === 'reveal') {
        const a = st.order[0].map(idx => card.items[idx]);
        const b = st.order[1].map(idx => card.items[idx]);
        return {
          kind: 'choices', waiting: false, prompt: card.topik, stage: 'reveal',
          note: 'Posisi sama: ' + st.lastMatch + ' dari ' + PER,
          orders: [{ name: names[0], items: a }, { name: names[1], items: b }],
          choices: [{ label: 'Lanjut', action: 'next', value: null }],
          progress: 'Topik ' + (st.i + 1) + ' dari ' + st.deck.length,
          turnTag: 'Bandingkan urutan'
        };
      }
      if (p !== st.who) {
        return {
          kind: 'waiting', waiting: true, prompt: card.topik,
          wait: 'Menunggu ' + names[st.who] + ' menyusun urutan…'
        };
      }
      const mine = st.order[st.who];
      return {
        kind: 'rank', waiting: false, prompt: card.topik, stage: 'pick',
        note: 'Tekan dari paling atas ke paling bawah. Urutan pasangan tidak terlihat sampai selesai.',
        items: card.items.map((label, idx) => ({ idx, label, rank: mine.indexOf(idx) + 1 })),
        progress: 'Terpilih ' + mine.length + ' dari ' + card.items.length,
        turnTag: 'Giliran: ' + names[st.who]
      };
    },
    auto(st) {
      if (st.stage === 'reveal') return ['next', null];
      const card = st.deck[st.i] || { items: [] };
      for (let idx = 0; idx < card.items.length; idx++) {
        if (st.order[st.who].indexOf(idx) === -1) return ['pick', idx];
      }
      return ['pick', 0];
    }
  });

  R.register({
    id: 'ranking', kind: 'choices', version: 1,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Topik peringkat muncul, misalnya "hal paling bikin nyaman saat kencan".',
        'Pemain pertama menekan lima pilihan dari paling atas ke paling bawah.',
        'HP diserahkan; pasangan menyusun urutannya sendiri tanpa melihat urutan pertama.',
        'Layar membandingkan kedua urutan dan menghitung posisi yang sama.'
      ],
      menang: 'Setiap posisi yang sama memberi satu poin untuk berdua. Skornya kompak, bukan lomba.',
      tips: 'Jangan menebak urutan pasangan. Urutkan menurut perasaanmu sendiri, hasilnya lebih jujur dan lebih seru dibahas.'
    },
    render(ui, v, ctx) {
      if (v.phase === 'end') return ui.generic(v, ctx);
      ui.question(v.prompt);
      if (v.kind === 'waiting') { if (v.wait) ui.note(v.wait); return; }
      if (v.stage === 'reveal') {
        if (v.note) ui.note(v.note);
        const box = ui.row('rank-reveal');
        (v.orders || []).forEach(col => {
          const c = ui.el('div', 'rank-col');
          c.appendChild(ui.el('b', null, col.name));
          col.items.forEach((label, idx) => c.appendChild(ui.el('div', 'rank-line', (idx + 1) + '. ' + label)));
          box.appendChild(c);
        });
        ui.choiceList(v.choices, ctx);
        return;
      }
      if (v.note) ui.note(v.note);
      const list = ui.el('div', 'ranklist');
      (v.items || []).forEach(it => {
        const b = ui.btn((it.rank ? it.rank + '. ' : '· ') + it.label, 'rank-item' + (it.rank ? ' on' : ''), () => {
          if (!it.rank) ctx.act('pick', it.idx);
        });
        b.setAttribute('data-rank', String(it.idx));
        list.appendChild(b);
      });
      ui.body.appendChild(list);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
