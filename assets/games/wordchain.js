/* Rantai Kata (wordchain) — sambung kata dari huruf terakhir. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const LIMIT = 13; // kata pembuka + 12 sambungan

  function lastLetter(word) {
    const w = U.letters(word);
    return w ? w.charAt(w.length - 1) : '';
  }

  P.register({
    id: 'wordchain',
    version: 1,
    init(ctx) {
      const starts = ctx.arcade.wordchain || ['Cinta'];
      const first = starts[Math.floor(ctx.rng() * starts.length) % starts.length] || 'Cinta';
      return { chain: [first], used: [U.letters(first)], who: 0, stage: 'type' };
    },
    handle(st, p, action, value, ctx) {
      const names = ctx.names();
      if (p !== st.who) return { ok: false, error: 'bukan giliranmu' };
      if (action === 'surrender') {
        ctx.addPoint(1 - st.who);
        ctx.finish(names[1 - st.who] + ' menang! ' + names[st.who] + ' menyerah.');
        return { ok: true };
      }
      if (action !== 'submit') return { ok: false, error: 'aksi tidak tersedia' };
      const w = U.letters(value);
      if (!w) return { ok: false, error: 'tulis satu kata' };
      if (w.length < 3) return { ok: false, error: 'minimal 3 huruf' };
      if (w.length > 18) return { ok: false, error: 'maksimal 18 huruf' };
      if (st.used.indexOf(w) !== -1) return { ok: false, error: 'kata itu sudah dipakai' };
      const need = lastLetter(st.chain[st.chain.length - 1]);
      if (w.charAt(0) !== need) return { ok: false, error: 'harus diawali huruf ' + need.toUpperCase() };
      st.chain.push(w); st.used.push(w);
      ctx.addPoint(st.who); ctx.addRound();
      st.who = 1 - st.who;
      if (st.chain.length >= LIMIT) { ctx.finish(); return { ok: true }; }
      return { ok: true };
    },
    target(st) {
      return { p: st.who, hand: true };
    },
    view(st, p, ctx) {
      const names = ctx.names();
      const need = lastLetter(st.chain[st.chain.length - 1]);
      const tail = st.chain.slice(-5);
      const base = {
        progress: st.chain.length + ' kata dalam rantai',
        turnTag: 'Giliran: ' + names[st.who],
        chain: tail, need: need.toUpperCase(), total: st.chain.length
      };
      if (p !== st.who) {
        return Object.assign({ kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[st.who] + ' menyambung…' }, base);
      }
      return Object.assign({
        kind: 'typing', waiting: false,
        prompt: 'Sambung dari huruf ' + need.toUpperCase(),
        note: 'Satu kata, minimal 3 huruf, tidak boleh dipakai dua kali. Menyerah berarti poin untuk pasangan.',
        placeholder: 'Kata berawalan ' + need.toUpperCase() + '…', sendLabel: 'Sambung',
        surrender: true
      }, base);
    },
    auto(st) {
      const need = lastLetter(st.chain[st.chain.length - 1]);
      const n = st.used.length;
      const tail = String.fromCharCode(97 + (n % 26)) + String.fromCharCode(97 + (Math.floor(n / 26) % 26));
      return ['submit', need + 'kata' + tail];
    }
  });

  R.register({
    id: 'wordchain', kind: 'typing', version: 1,
    how: {
      alat: 'Satu HP · serah-terima perangkat',
      steps: [
        'Satu kata pembuka muncul, misalnya "Cinta".',
        'Pemain bergiliran menyambung kata yang diawali huruf terakhir kata sebelumnya.',
        'Kata harus minimal tiga huruf dan tidak boleh diulang.',
        'Kalau tidak bisa, tekan Menyerah — poin untuk pasangan.'
      ],
      menang: 'Setiap kata yang sah bernilai satu poin. Rantai berakhir setelah 12 sambungan atau saat ada yang menyerah.',
      tips: 'Kata benda sehari-hari paling aman. Huruf sulit seperti Q atau X sering jadi penentu.'
    },
    render(ui, v, ctx) {
      if (v.phase === 'end') return ui.generic(v, ctx);
      ui.question(v.prompt);
      const chain = ui.el('div', 'chain-strip');
      (v.chain || []).forEach((w, idx, arr) => {
        chain.appendChild(ui.el('span', 'chain-word' + (idx === arr.length - 1 ? ' last' : ''), w));
        if (idx < arr.length - 1) chain.appendChild(ui.el('span', 'chain-arrow', '→'));
      });
      ui.body.appendChild(chain);
      if (v.kind === 'waiting') { if (v.wait) ui.note(v.wait); return; }
      if (v.note) ui.note(v.note);
      if (v.kind === 'typing') {
        ui.textInput({ placeholder: v.placeholder, sendLabel: v.sendLabel, maxLength: 18, label: 'Kata sambungan' },
          txt => ctx.act('submit', txt));
        if (v.surrender) {
          const r = ui.row('quiet-row');
          r.appendChild(ui.btn('Menyerah', 'btn quiet small', () => ctx.act('surrender', null)));
        }
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
