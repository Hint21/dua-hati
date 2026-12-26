/* Topik Obrolan (talk) — satu topik, dua jawaban, satu pertanyaan lanjutan. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const ROUNDS = 10;

  P.register({
    id: 'talk',
    version: 1,
    init(ctx) {
      return { deck: U.take(ctx.arcade.talk, ROUNDS, ctx.rng), i: 0, stage: 'a', turn: 0, done: 0 };
    },
    handle(st, p, action, value, ctx) {
      if (st.stage === 'done') {
        if (p !== 0) return { ok: false, error: 'hanya host' };
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        st.i += 1; st.stage = 'a'; st.turn = 0;
        if (st.i >= st.deck.length) { ctx.finish(); return { ok: true }; }
        return { ok: true };
      }
      const who = st.stage === 'a' ? st.turn : 1 - st.turn;
      if (p !== who) return { ok: false, error: 'bukan giliranmu' };
      if (action !== 'done') return { ok: false, error: 'aksi tidak tersedia' };
      if (st.stage === 'a') { st.stage = 'b'; return { ok: true }; }
      ctx.addPoint(0); ctx.addPoint(1); ctx.addRound();
      st.done += 1; st.stage = 'done';
      return { ok: true };
    },
    target(st) {
      if (st.stage === 'done') return { p: 0, hand: false };
      return { p: st.stage === 'a' ? st.turn : 1 - st.turn, hand: true };
    },
    view(st, p, ctx) {
      const names = ctx.names();
      const card = st.deck[Math.min(st.i, st.deck.length - 1)] || { q: '—', next: '' };
      if (st.stage === 'done') {
        return {
          kind: 'choices', waiting: false, prompt: card.q,
          note: 'Pertanyaan lanjutan: ' + card.next,
          choices: [{ label: 'Lanjut', action: 'next', value: null }],
          progress: 'Topik ' + st.done + ' dari ' + st.deck.length,
          turnTag: 'Keduanya sudah bercerita'
        };
      }
      const who = st.stage === 'a' ? st.turn : 1 - st.turn;
      if (p !== who) {
        return { kind: 'waiting', waiting: true, prompt: card.q, wait: 'Menunggu ' + names[who] + ' bercerita…' };
      }
      return {
        kind: 'choices', waiting: false, prompt: card.q,
        note: st.stage === 'a' ? 'Ceritakan jawabanmu, lalu tekan Selesai.' : 'Sekarang giliranmu menjawab topik yang sama.',
        choices: [{ label: 'Selesai', action: 'done', value: null }],
        progress: 'Topik ' + (st.i + 1) + ' dari ' + st.deck.length,
        turnTag: 'Giliran: ' + names[who]
      };
    },
    auto(st) { return [st.stage === 'done' ? 'next' : 'done', null]; }
  });

  R.register({
    id: 'talk', kind: 'choices', version: 1,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Topik muncul di layar; pemain pertama menceritakan jawabannya.',
        'HP diserahkan ke pasangan, yang menjawab topik yang sama.',
        'Sesudah dua jawaban, muncul pertanyaan lanjutan untuk didiskusikan.',
        'Tekan Lanjut untuk topik berikutnya.'
      ],
      menang: 'Poin diberikan berdua setiap topik selesai — ini permainan kompak, bukan lomba.',
      tips: 'Jawab jujur, jangan buru-buru. Pertanyaan lanjutan biasanya lebih seru daripada topiknya.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
