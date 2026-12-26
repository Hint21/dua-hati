/* Word Battle (wordbattle) — huruf diacak, siapa cepat menebak kata aslinya. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  function scramble(word, rng) {
    const src = String(word).toUpperCase();
    let out = src;
    for (let t = 0; t < 12 && out === src; t++) out = U.shuffle(src.split(''), rng).join('');
    return out;
  }

  function judge(st, card, ctx) {
    for (let k = 0; k < 2; k++) {
      const pass = U.letters(st.guesses[k]) === U.letters(card.kata);
      st.ok[k] = pass;
      if (pass) ctx.addPoint(k);
    }
    ctx.addRound();
    st.stage = 'reveal';
  }

  P.register({
    id: 'wordbattle',
    version: 1,
    init(ctx) {
      const deck = U.take(ctx.arcade.wordbattle, 4, ctx.rng);
      return {
        deck, i: 0, who: 0, guesses: ['', ''], ok: [false, false], stage: 'guess',
        acak: deck.length ? scramble(deck[0].kata, ctx.rng) : ''
      };
    },
    handle(st, p, action, value, ctx) {
      const card = st.deck[st.i];
      if (!card) { ctx.finish(); return { ok: true }; }
      if (st.stage === 'reveal') {
        if (p !== 0) return { ok: false, error: 'hanya host' };
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        st.i += 1; st.who = 0; st.guesses = ['', '']; st.ok = [false, false]; st.stage = 'guess';
        if (st.i >= st.deck.length) { ctx.finish(); return { ok: true }; }
        st.acak = scramble(st.deck[st.i].kata, ctx.rng);
        return { ok: true };
      }
      if (p !== st.who) return { ok: false, error: 'bukan giliranmu' };
      if (action !== 'submit') return { ok: false, error: 'aksi tidak tersedia' };
      const text = String(value == null ? '' : value).trim().slice(0, 20);
      if (!text) return { ok: false, error: 'tulis tebakan dulu' };
      st.guesses[st.who] = text;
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
      if (st.stage === 'reveal') {
        return {
          kind: 'choices', waiting: false, prompt: 'Kata aslinya: ' + card.kata,
          answers: [
            { name: names[0], text: st.guesses[0], ok: st.ok[0] },
            { name: names[1], text: st.guesses[1], ok: st.ok[1] }
          ],
          choices: [{ label: 'Lanjut', action: 'next', value: null }],
          progress: 'Kata ' + (st.i + 1) + ' dari ' + st.deck.length,
          turnTag: 'Hasil putaran'
        };
      }
      if (p !== st.who) {
        return {
          kind: 'waiting', waiting: true, prompt: st.acak,
          wait: 'Menunggu ' + names[st.who] + ' menebak…'
        };
      }
      return {
        kind: 'typing', waiting: false, prompt: st.acak, stage: 'guess',
        note: 'Petunjuk: ' + card.hint + '. Satu kesempatan, tidak boleh ganti.',
        placeholder: 'Kata aslinya…', sendLabel: 'Kunci tebakan',
        progress: 'Kata ' + (st.i + 1) + ' dari ' + st.deck.length,
        turnTag: 'Giliran: ' + names[st.who]
      };
    },
    auto(st) {
      if (st.stage === 'reveal') return ['next', null];
      const card = st.deck[st.i];
      return ['submit', card ? card.kata : 'kata'];
    }
  });

  R.register({
    id: 'wordbattle', kind: 'typing', version: 1,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Huruf sebuah kata diacak dan ditampilkan bersama petunjuk singkat.',
        'Pemain pertama menulis kata aslinya, lalu mengunci jawaban.',
        'HP diserahkan; pasangan menebak kata yang sama.',
        'Jawaban benar memberi satu poin untuk masing-masing penebak yang tepat.'
      ],
      menang: 'Poin terbanyak setelah empat kata. Salah ketik tetap dihitung salah.',
      tips: 'Cari dulu akhiran yang familiar, baru susun sisanya. Petunjuk biasanya membocorkan konteks katanya.'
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
        ui.textInput({ placeholder: v.placeholder, sendLabel: v.sendLabel, maxLength: 20, label: 'Tebakan kata' },
          txt => ctx.act('submit', txt));
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
