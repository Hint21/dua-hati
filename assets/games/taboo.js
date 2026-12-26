/* Taboo Berdua (taboo) — jelaskan kata tanpa menyebut tiga kata terlarang. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  function nextCard(st, ctx) {
    st.i += 1; st.who = 1 - st.who; st.stage = 'clue';
    if (st.i >= st.deck.length) { ctx.finish(); }
  }

  P.register({
    id: 'taboo',
    version: 1,
    init(ctx) {
      return { deck: U.take(ctx.arcade.taboo, 8, ctx.rng), i: 0, who: 0, stage: 'clue' };
    },
    handle(st, p, action, value, ctx) {
      const card = st.deck[st.i];
      if (!card) { ctx.finish(); return { ok: true }; }
      if (st.stage === 'clue') {
        if (p !== st.who) return { ok: false, error: 'bukan giliranmu' };
        if (action !== 'clue') return { ok: false, error: 'aksi tidak tersedia' };
        st.stage = 'judge';
        return { ok: true };
      }
      if (p !== 1 - st.who) return { ok: false, error: 'bukan giliranmu' };
      if (action === 'kena') { ctx.addPoint(1 - st.who); ctx.addRound(); nextCard(st, ctx); return { ok: true }; }
      if (action === 'lewat') { ctx.addRound(); nextCard(st, ctx); return { ok: true }; }
      return { ok: false, error: 'aksi tidak tersedia' };
    },
    target(st) {
      return st.stage === 'clue' ? { p: st.who, hand: true } : { p: 1 - st.who, hand: true };
    },
    view(st, p, ctx) {
      const names = ctx.names();
      const card = st.deck[Math.min(st.i, st.deck.length - 1)];
      if (!card) return { kind: 'waiting', waiting: true, wait: 'Menunggu…' };
      if (st.stage === 'clue') {
        if (p !== st.who) {
          return { kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[st.who] + ' menyiapkan petunjuk…' };
        }
        return {
          kind: 'clue', waiting: false, prompt: 'Jelaskan kata ini', kata: card.kata, larangan: card.larangan.slice(),
          note: 'Tiga kata di bawah tidak boleh disebut — termasuk bentuk turunannya.',
          choices: [{ label: 'Sudah memberi petunjuk', action: 'clue', value: null }],
          progress: 'Kata ' + (st.i + 1) + ' dari ' + st.deck.length,
          turnTag: 'Juru petunjuk: ' + names[st.who]
        };
      }
      if (p !== 1 - st.who) {
        return { kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[1 - st.who] + ' menebak…' };
      }
      return {
        kind: 'choices', waiting: false,
        prompt: 'Tebak kata yang dijelaskan ' + names[st.who],
        note: 'Ucapkan tebakanmu dengan suara keras, lalu tandai hasilnya.',
        choices: [
          { label: 'Tebakan cocok', action: 'kena', value: null },
          { label: 'Belum cocok', action: 'lewat', value: null }
        ],
        progress: 'Kata ' + (st.i + 1) + ' dari ' + st.deck.length,
        turnTag: 'Penebak: ' + names[1 - st.who]
      };
    },
    auto(st) {
      if (st.stage === 'clue') return ['clue', null];
      return [st.i % 2 === 0 ? 'kena' : 'lewat', null];
    }
  });

  R.register({
    id: 'taboo', kind: 'choices', version: 1,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Juru petunjuk melihat satu kata besar dan tiga kata terlarang.',
        'Jelaskan katanya tanpa menyebut kata itu sendiri atau tiga kata terlarang.',
        'Serahkan HP; penebak mengucapkan tebakannya dengan suara keras.',
        'Penebak menandai "Tebakan cocok" atau "Belum cocok", lalu giliran bertukar.'
      ],
      menang: 'Setiap tebakan tepat memberi satu poin ke penebak. Poin terbanyak saat kata habis menang.',
      tips: 'Pakai cerita atau perbandingan, bukan sinonim. Kalau mentok, lewati — tidak ada hukuman.'
    },
    render(ui, v, ctx) {
      if (v.phase === 'end') return ui.generic(v, ctx);
      if (v.kind === 'clue') {
        ui.question(v.prompt);
        const card = ui.el('div', 'clue-card');
        card.appendChild(ui.el('div', 'clue-word', v.kata));
        const forb = ui.el('div', 'forbidden');
        (v.larangan || []).forEach(w => forb.appendChild(ui.el('span', 'forbid-chip', w)));
        card.appendChild(forb);
        ui.body.appendChild(card);
        if (v.note) ui.note(v.note);
        ui.choiceList(v.choices, ctx);
        return;
      }
      ui.question(v.prompt);
      if (v.kind === 'waiting') { if (v.wait) ui.note(v.wait); return; }
      if (v.note) ui.note(v.note);
      ui.choiceList(v.choices, ctx);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
