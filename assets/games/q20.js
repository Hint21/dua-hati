/* 20 Pertanyaan (q20) — tebak rahasia pasangan dengan ya/tidak, maksimal 20 kali. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const TOTAL = 4, MAX_ASK = 20;

  function roll(st, ctx) {
    const cats = ctx.arcade.q20 || [];
    if (!cats.length) return false;
    const c = cats[Math.floor(ctx.rng() * cats.length) % cats.length];
    st.cat = c.cat;
    st.secret = c.items[Math.floor(ctx.rng() * c.items.length) % c.items.length];
    return true;
  }

  P.register({
    id: 'q20',
    version: 1,
    init(ctx) {
      const st = { who: 0, round: 0, left: MAX_ASK, stage: 'ask', guess: '', cat: '', secret: '' };
      if (!roll(st, ctx)) st.stage = 'empty';
      return st;
    },
    handle(st, p, action, value, ctx) {
      if (st.stage === 'empty') { ctx.finish('Seri, belum ada kategori.'); return { ok: true }; }
      const asker = 1 - st.who, thinker = st.who;

      if (st.stage === 'ask') {
        if (p !== asker) return { ok: false, error: 'bukan giliranmu' };
        if (action === 'ask') {
          st.left -= 1;
          if (st.left <= 0) { st.left = 0; ctx.addRound(); st.stage = 'reveal'; return { ok: true }; }
          st.stage = 'answer';
          return { ok: true };
        }
        if (action === 'guess') { st.stage = 'guess'; return { ok: true }; }
        return { ok: false, error: 'aksi tidak tersedia' };
      }

      if (st.stage === 'answer') {
        if (p !== thinker) return { ok: false, error: 'bukan giliranmu' };
        if (['ya', 'tidak', 'mungkin'].indexOf(action) === -1) return { ok: false, error: 'aksi tidak tersedia' };
        st.stage = 'ask';
        return { ok: true };
      }

      if (st.stage === 'guess') {
        if (p !== asker) return { ok: false, error: 'bukan giliranmu' };
        if (action !== 'submit') return { ok: false, error: 'aksi tidak tersedia' };
        const text = U.norm(value);
        if (!text) return { ok: false, error: 'tebakan kosong' };
        if (text.length > 60) return { ok: false, error: 'tebakan terlalu panjang' };
        st.guess = text; st.stage = 'judge';
        return { ok: true };
      }

      if (st.stage === 'judge') {
        if (p !== thinker) return { ok: false, error: 'bukan giliranmu' };
        if (action !== 'tepat' && action !== 'meleset') return { ok: false, error: 'aksi tidak tersedia' };
        if (action === 'tepat') ctx.addPoint(asker);
        ctx.addRound();
        st.stage = 'reveal';
        return { ok: true };
      }

      if (st.stage === 'reveal') {
        if (p !== 0) return { ok: false, error: 'hanya host' };
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        st.round += 1; st.who = 1 - st.who; st.left = MAX_ASK; st.guess = ''; st.stage = 'ask';
        if (st.round >= TOTAL || !roll(st, ctx)) { ctx.finish(); }
        return { ok: true };
      }

      return { ok: false, error: 'aksi tidak tersedia' };
    },
    target(st) {
      if (st.stage === 'ask' || st.stage === 'guess') return { p: 1 - st.who, hand: true };
      if (st.stage === 'answer' || st.stage === 'judge') return { p: st.who, hand: true };
      return { p: 0, hand: false };
    },
    view(st, p, ctx) {
      const names = ctx.names();
      const asker = 1 - st.who, thinker = st.who;
      const base = { progress: 'Sisa ' + st.left + ' pertanyaan', turnTag: 'Ronde ' + (st.round + 1) + ' dari ' + TOTAL };
      if (st.stage === 'empty') return { kind: 'waiting', waiting: true, wait: 'Menunggu…' };

      if (st.stage === 'ask') {
        if (p !== asker) {
          return Object.assign({ kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[asker] + ' bertanya…' }, base);
        }
        return Object.assign({
          kind: 'choices', waiting: false, prompt: 'Kategori: ' + st.cat,
          note: 'Tanya pasangan dengan pertanyaan yang bisa dijawab ya atau tidak. Jangan menyebut kategori lagi.',
          choices: [
            { label: 'Sudah bertanya (−1)', action: 'ask', value: null },
            { label: 'Saya tahu jawabannya', action: 'guess', value: null }
          ]
        }, base);
      }

      if (st.stage === 'answer') {
        if (p !== thinker) {
          return Object.assign({ kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[thinker] + ' menjawab…' }, base);
        }
        return Object.assign({
          kind: 'choices', waiting: false, prompt: 'Rahasia: ' + st.secret,
          note: 'Jawab pertanyaan ' + names[asker] + ' dengan jujur — jangan bocorkan lebih dari yang ditanya.',
          choices: [
            { label: 'Ya', action: 'ya', value: null },
            { label: 'Tidak', action: 'tidak', value: null },
            { label: 'Mungkin', action: 'mungkin', value: null }
          ]
        }, base);
      }

      if (st.stage === 'guess') {
        if (p !== asker) {
          return Object.assign({ kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[asker] + ' menulis tebakan…' }, base);
        }
        return Object.assign({
          kind: 'typing', waiting: false, prompt: 'Tulis tebakanmu', stage: 'guess',
          placeholder: 'Misalnya: sendok', sendLabel: 'Kunci tebakan'
        }, base);
      }

      if (st.stage === 'judge') {
        if (p !== thinker) {
          return Object.assign({ kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[thinker] + ' menilai…' }, base);
        }
        return Object.assign({
          kind: 'choices', waiting: false, prompt: 'Tebakan: ' + st.guess,
          note: 'Rahasianya: ' + st.secret,
          choices: [
            { label: 'Tebakan cocok', action: 'tepat', value: null },
            { label: 'Belum cocok', action: 'meleset', value: null }
          ]
        }, base);
      }

      return Object.assign({
        kind: 'choices', waiting: false, prompt: 'Rahasianya: ' + st.secret,
        note: st.guess ? 'Tebakan ' + names[asker] + ': ' + st.guess : names[asker] + ' kehabisan pertanyaan.',
        choices: [{ label: 'Lanjut', action: 'next', value: null }]
      }, base);
    },
    auto(st) {
      if (st.stage === 'ask') return [st.left <= 17 ? 'guess' : 'ask', null];
      if (st.stage === 'answer') return ['ya', null];
      if (st.stage === 'guess') return ['submit', 'jawaban'];
      if (st.stage === 'judge') return ['tepat', null];
      return ['next', null];
    }
  });

  R.register({
    id: 'q20', kind: 'typing', version: 1,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Sistem memilih kategori dan satu rahasia; hanya penjawab yang melihat rahasianya.',
        'Penebak bertanya dengan pertanyaan ya-tidak; setiap pertanyaan mengurangi jatah 20.',
        'Penjawab menjawab Ya, Tidak, atau Mungkin dengan jujur.',
        'Kapan saja penebak boleh menulis tebakan; penjawab menilai tepat atau belum.'
      ],
      menang: 'Tebakan tepat memberi satu poin ke penebak. Empat ronde, peran bertukar tiap ronde.',
      tips: 'Mulai dari pertanyaan luas (benda atau bukan?) sebelum menyempit. Jatah 20 cepat habis kalau menebak acak.'
    },
    render(ui, v, ctx) {
      if (v.phase === 'end') return ui.generic(v, ctx);
      ui.question(v.prompt);
      if (v.kind === 'waiting') { if (v.wait) ui.note(v.wait); return; }
      if (v.note) ui.note(v.note);
      if (v.kind === 'typing') {
        ui.textInput({ placeholder: v.placeholder, sendLabel: v.sendLabel, maxLength: 60, label: 'Tebakan' },
          txt => ctx.act('submit', txt));
        return;
      }
      ui.choiceList(v.choices, ctx);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
