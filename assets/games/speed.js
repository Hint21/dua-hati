/* Kecepatan Kategori (speed) — satu huruf, satu kategori, satu kesempatan. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  function judge(st, card, ctx) {
    for (let k = 0; k < 2; k++) {
      const w = U.letters(st.answers[k]);
      const pass = w.length > 0 && w.charAt(0) === String(card.letter).toLowerCase();
      st.ok[k] = pass;
      if (pass) ctx.addPoint(k);
    }
    ctx.addRound();
    st.stage = 'reveal';
  }

  P.register({
    id: 'speed',
    version: 1,
    init(ctx) {
      return { deck: U.take(ctx.arcade.speed, 5, ctx.rng), i: 0, who: 0, answers: ['', ''], ok: [false, false], stage: 'type' };
    },
    handle(st, p, action, value, ctx) {
      const card = st.deck[st.i];
      if (!card) { ctx.finish(); return { ok: true }; }
      if (st.stage === 'reveal') {
        if (p !== 0) return { ok: false, error: 'hanya host' };
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        st.i += 1; st.who = 0; st.answers = ['', '']; st.ok = [false, false]; st.stage = 'type';
        if (st.i >= st.deck.length) ctx.finish();
        return { ok: true };
      }
      if (p !== st.who) return { ok: false, error: 'bukan giliranmu' };
      if (action !== 'submit') return { ok: false, error: 'aksi tidak tersedia' };
      const text = String(value == null ? '' : value).trim().slice(0, 24);
      if (!text) return { ok: false, error: 'tulis jawaban dulu' };
      st.answers[st.who] = text;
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
      const head = 'Kategori: ' + card.cat + ' · huruf ' + card.letter;
      if (st.stage === 'reveal') {
        return {
          kind: 'choices', waiting: false, prompt: head,
          answers: [
            { name: names[0], text: st.answers[0], ok: st.ok[0] },
            { name: names[1], text: st.answers[1], ok: st.ok[1] }
          ],
          choices: [{ label: 'Lanjut', action: 'next', value: null }],
          progress: 'Kategori ' + (st.i + 1) + ' dari ' + st.deck.length,
          turnTag: 'Hasil putaran'
        };
      }
      if (p !== st.who) {
        return { kind: 'waiting', waiting: true, prompt: head, wait: 'Menunggu ' + names[st.who] + ' menjawab…' };
      }
      return {
        kind: 'typing', waiting: false, prompt: head, stage: 'type',
        note: 'Jawaban harus diawali huruf ' + card.letter + '. Satu kesempatan, tidak boleh ganti.',
        placeholder: 'Awali dengan ' + card.letter + '…', sendLabel: 'Kunci jawaban',
        progress: 'Kategori ' + (st.i + 1) + ' dari ' + st.deck.length,
        turnTag: 'Giliran: ' + names[st.who]
      };
    },
    auto(st) {
      if (st.stage === 'reveal') return ['next', null];
      const card = st.deck[st.i] || { letter: 'A' };
      return ['submit', card.letter + 'anda'];
    }
  });

  R.register({
    id: 'speed', kind: 'typing', version: 1,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Muncul satu kategori dan satu huruf awalan.',
        'Pemain pertama menulis satu jawaban yang diawali huruf itu, lalu mengunci.',
        'HP diserahkan; pasangan menjawab kategori yang sama.',
        'Jawaban yang benar diawali huruf itu mendapat satu poin.'
      ],
      menang: 'Poin terbanyak setelah lima kategori. Jawaban kosong atau salah awalan tidak dapat poin.',
      tips: 'Jangan menunggu jawaban sempurna. Satu kata aneh yang benar awalannya tetap satu poin.'
    },
    render(ui, v, ctx) {
      if (v.phase === 'end') return ui.generic(v, ctx);
      ui.question(v.prompt);
      if (v.kind === 'waiting') { if (v.wait) ui.note(v.wait); return; }
      if (v.stage === 'reveal') {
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
      if (v.kind === 'typing') {
        ui.textInput({ placeholder: v.placeholder, sendLabel: v.sendLabel, maxLength: 24, label: 'Jawaban kategori' },
          txt => ctx.act('submit', txt));
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
