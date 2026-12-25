// Efek visual & suara Dua Hati — tanpa menyentuh state permainan.
// Konfeti hati, emoji melayang, getaran, dan SFX WebAudio (aman kalau API tidak tersedia).
(function (W, D) {
  'use strict';
  const HEARTS = ['💗', '💖', '💘', '💕', '✨', '🩷'];
  const PARADE = ['💗', '💖', '✨', '🎉', '⭐', '💘', '🩷', '🌟'];
  let muted = false;
  let layer = null;
  let ac = null;

  function reduceMotion() {
    try { return !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }

  function ensureLayer() {
    if (layer && layer.parentNode) return layer;
    layer = D.getElementById('fxLayer');
    if (!layer) {
      layer = D.createElement('div');
      layer.id = 'fxLayer';
      layer.className = 'fx-layer';
      layer.setAttribute('aria-hidden', 'true');
      D.body.appendChild(layer);
    }
    return layer;
  }

  function spawn(chars, count, kind) {
    if (reduceMotion()) return;
    const host = ensureLayer();
    const w = W.innerWidth || 900, h = W.innerHeight || 700;
    const n = Math.max(1, count | 0);
    for (let i = 0; i < n; i++) {
      const p = D.createElement('span');
      p.className = 'fx-p' + (kind === 'rise' ? ' rise' : '');
      p.textContent = chars[Math.floor(Math.random() * chars.length)];
      if (kind === 'rise') {
        p.style.left = (8 + Math.random() * 84) + '%';
        p.style.bottom = (6 + Math.random() * 18) + '%';
        p.style.setProperty('--dx', ((Math.random() * 2 - 1) * 90).toFixed(0) + 'px');
        p.style.setProperty('--dy', (-(h * (0.35 + Math.random() * 0.35))).toFixed(0) + 'px');
      } else {
        p.style.left = (36 + Math.random() * 28) + '%';
        p.style.top = (30 + Math.random() * 18) + '%';
        p.style.setProperty('--dx', ((Math.random() * 2 - 1) * (w * 0.32)).toFixed(0) + 'px');
        p.style.setProperty('--dy', ((Math.random() * 2 - 1) * (h * 0.34) - 80).toFixed(0) + 'px');
      }
      p.style.setProperty('--rot', ((Math.random() * 720 - 360) | 0) + 'deg');
      p.style.setProperty('--sz', (16 + Math.random() * 14).toFixed(0) + 'px');
      p.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's';
      host.appendChild(p);
      const node = p;
      setTimeout(() => { if (node.parentNode) node.parentNode.removeChild(node); }, 1700);
    }
  }

  function audio() {
    if (ac) return ac;
    const C = W.AudioContext || W.webkitAudioContext;
    if (!C) return null;
    try { ac = new C(); } catch (e) { ac = null; }
    return ac;
  }

  function tone(freq, at, dur, type, vol) {
    const c = audio();
    if (!c || muted) return;
    try {
      if (c.state === 'suspended' && typeof c.resume === 'function') c.resume();
      const o = c.createOscillator(), g = c.createGain();
      const t0 = c.currentTime + at;
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.07, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) { /* audio tidak tersedia */ }
  }

  const SOUNDS = {
    click: () => tone(520, 0, 0.06, 'triangle', 0.05),
    pop: () => tone(700, 0, 0.05, 'sine', 0.04),
    flip: () => tone(420, 0, 0.07, 'sine', 0.05),
    good: () => { tone(660, 0, 0.12, 'triangle', 0.08); tone(880, 0.09, 0.16, 'triangle', 0.08); },
    bad: () => { tone(300, 0, 0.12, 'sawtooth', 0.05); tone(220, 0.1, 0.18, 'sawtooth', 0.05); },
    start: () => { tone(440, 0, 0.1, 'sine', 0.06); tone(660, 0.08, 0.12, 'sine', 0.06); },
    badge: () => { tone(784, 0, 0.12, 'triangle', 0.07); tone(988, 0.1, 0.14, 'triangle', 0.07); tone(1319, 0.22, 0.2, 'triangle', 0.07); },
    win: () => { [523, 659, 784, 1047].forEach((f, k) => tone(f, k * 0.11, 0.22, 'triangle', 0.08)); },
    tick: () => tone(880, 0, 0.04, 'square', 0.03),
  };

  function sound(name) {
    const fn = SOUNDS[name];
    if (!fn || muted) return;
    try { fn(); } catch (e) { /* abaikan */ }
  }

  function vibrate(pattern) {
    if (reduceMotion()) return;
    try { if (typeof W.navigator.vibrate === 'function') W.navigator.vibrate(pattern); } catch (e) { /* abaikan */ }
  }

  function floatEmoji(ch) {
    if (reduceMotion()) return;
    const host = ensureLayer();
    const p = D.createElement('span');
    p.className = 'fx-float';
    p.textContent = ch || '💗';
    p.style.left = (18 + Math.random() * 64) + '%';
    p.style.bottom = (18 + Math.random() * 22) + '%';
    host.appendChild(p);
    setTimeout(() => { if (p.parentNode) p.parentNode.removeChild(p); }, 1400);
  }

  function confetti(n) { spawn(PARADE, n || 30, 'burst'); }
  function hearts(n) { spawn(HEARTS, n || 10, 'rise'); }
  function celebrate() { confetti(60); sound('win'); }
  function setMuted(v) { muted = !!v; }
  function isMuted() { return muted; }

  W.DuaFx = { sound, vibrate, confetti, hearts, floatEmoji, celebrate, setMuted, isMuted };
})(typeof window !== 'undefined' ? window : globalThis, document);
