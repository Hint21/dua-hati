/* Tebak Emoji (emoji) — deretan emoji, satu frasa, empat pilihan. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  function build(pool, rng) {
    return U.take(pool, 4, rng).map(item => {
      const decoys = U.shuffle(pool.filter(o => o.a !== item.a), rng)
        .slice(0, 3).map(o => o.a);
      while (decoys.length < 3) decoys.push('Jawaban lain ' + (decoys.length + 1));
      return { q: item.q, a: item.a, opts: U.shuffle([item.a].concat(decoys), rng) };
    });
  }

  function judge(st, card, ctx) {
    for (let k = 0; k < 2; k++) {
      const idx = st.picks[k];
      const pass = idx !== null && card.opts[idx] === card.a;
      st.ok[k] = pass;
      if (pass) ctx.addPoint(k);
    }
    ctx.addRound();
    st.stage = 'reveal';
  }

  P.register({
    id: 'emoji',
    version: 1,
    init(ctx) {
      return { deck: build(ctx.arcade.emoji || [], ctx.rng), i: 0, who: 0, picks: [null, null], ok: [false, false], stage: 'pick' };
    },
    handle(st, p, action, value, ctx) {
      const card = st.deck[st.i];
      if (!card) { ctx.finish(); return { ok: true }; }
      if (st.stage === 'reveal') {
        if (p !== 0) return { ok: false, error: 'hanya host' };
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        st.i += 1; st.who = 0; st.picks = [null, null]; st.ok = [false, false]; st.stage = 'pick';
        if (st.i >= st.deck.length) ctx.finish();
        return { ok: true };
      }
      if (p !== st.who) return { ok: false, error: 'bukan giliranmu' };
      if (action !== 'pick') return { ok: false, error: 'aksi tidak tersedia' };
      const idx = U.clampInt(value, 0, card.opts.length - 1);
      if (idx < 0) return { ok: false, error: 'pilihan tidak valid' };
      if (st.picks[st.who] !== null) return { ok: false, error: 'sudah memilih' };
      st.picks[st.who] = idx;
      if (st.who === 0) { st.who = 1; return { ok: true }; }
      judge(st, card, ctx);
      return { ok: true };
    },
    target(st) {
      return st.stage === 'reveal' ? { p: 0, hand: false } : { p: st.who, hand: true };
    },
    view(st, p, ctx) {
      const names = ctx.names();
      const card = st.deck[Math.min(st.i, st.deck.length - 1)];
      if (!card) return { kind: 'waiting', waiting: true, wait: 'Menunggu…' };
      const base = {
        progress: 'Emoji ' + (st.i + 1) + ' dari ' + st.deck.length,
        turnTag: 'Giliran: ' + names[st.stage === 'reveal' ? 0 : st.who]
      };
      if (st.stage === 'reveal') {
        return Object.assign({
          kind: 'choices', waiting: false, prompt: card.q,
          note: 'Jawaban: ' + card.a,
          answers: [
            { name: names[0], text: card.opts[st.picks[0]], ok: st.ok[0] },
            { name: names[1], text: card.opts[st.picks[1]], ok: st.ok[1] }
          ],
          choices: [{ label: 'Lanjut', action: 'next', value: null }]
        }, base);
      }
      if (p !== st.who) {
        return Object.assign({
          kind: 'waiting', waiting: true, prompt: card.q,
          wait: 'Menunggu ' + names[st.who] + ' memilih…'
        }, base);
      }
      return Object.assign({
        kind: 'choices', waiting: false, prompt: card.q, stage: 'pick',
        note: 'Pilih satu jawaban.', 
        choices: card.opts.map((label, idx) => ({ label: String(label), action: 'pick', value: idx }))
      }, base);
    },
    auto(st) {
      if (st.stage === 'reveal') return ['next', null];
      const card = st.deck[st.i];
      const idx = card ? card.opts.indexOf(card.a) : 0;
      return ['pick', idx < 0 ? 0 : idx];
    }
  });

  R.register({
    id: 'emoji', kind: 'choices', version: 1,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Deretan emoji muncul sebagai petunjuk satu frasa atau situasi.',
        'Pemain pertama memilih satu dari empat jawaban, lalu HP diserahkan.',
        'Pasangan memilih jawabannya sendiri tanpa melihat pilihan pertama.',
        'Jawaban benar memberi satu poin untuk masing-masing pemilih yang tepat.'
      ],
      menang: 'Poin terbanyak setelah empat deret emoji.',
      tips: 'Baca emoji sebagai satu adegan, bukan per kata. Jawaban paling harfiah biasanya bukan jebakannya.'
    },
    render(ui, v, ctx) {
      if (v.phase === 'end') return ui.generic(v, ctx);
      ui.question(v.prompt);
      if (v.kind === 'waiting') { if (v.wait) ui.note(v.wait); return; }
      if (v.stage === 'reveal') {
        if (v.note) ui.note(v.note);
        const box = ui.row('answer-list');
        (v.answers || []).forEach(a => {
          const line = ui.el('div', 'answer-line' + (a.ok ? ' ok' : ' bad'));
          line.appendChild(ui.el('b', null, a.name + ': '));
          line.appendChild(ui.el('span', null, a.text || '(kosong)'));
          line.appendChild(ui.el('span', 'mark', a.ok ? '✓' : '✗'));
          box.appendChild(line);
        });
        ui.choiceList(v.choices, ctx);
        return;
      }
      if (v.note) ui.note(v.note);
      ui.choiceList(v.choices, ctx);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
