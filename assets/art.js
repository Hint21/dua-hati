/* ==========================================================================
   DUA HATI — Aset vektor orisinal (tanpa gambar eksternal, tanpa hotlink)
   Semua bentuk digambar di sini sebagai SVG string. Deterministik per id,
   jadi satu game selalu mendapat ilustrasi yang sama di semua perangkat.
   ========================================================================== */
(function (W) {
  'use strict';

  /* ---------- util ---------- */
  function hash(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rnd(seed, n) { return ((hash(seed + '#' + n) >>> 8) % 1000) / 1000; }
  function pick(seed, n, list) { return list[Math.floor(rnd(seed, n) * list.length) % list.length]; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  /* ---------- palet per kategori (warna dari token, bukan acak) ---------- */
  const PALETTE = {
    couple:   { bg: '#FFE8F0', a: '#E85D86', b: '#8170C9', soft: '#FFC9DA', ink: '#7C3F55' },
    creative: { bg: '#EFEAFF', a: '#8170C9', b: '#E85D86', soft: '#D6CCFB', ink: '#4A3D7A' },
    puzzle:   { bg: '#E4F4EE', a: '#3E9679', b: '#E85D86', soft: '#C2E7D9', ink: '#255C49' },
    board:    { bg: '#FDF1DE', a: '#E7A54B', b: '#8170C9', soft: '#F7DEB4', ink: '#7A5520' },
    arcade:   { bg: '#FFE0E9', a: '#E85D86', b: '#3E9679', soft: '#FFC2D4', ink: '#7C3F55' }
  };

  /* ---------- wordmark ---------- */
  function brandMark() {
    return '<svg class="brand-mark" viewBox="0 0 40 34" aria-hidden="true" focusable="false">' +
      '<path class="bm-a" d="M14.6 3.1c-3.7 0-6.6 2.9-6.6 6.5 0 4.8 5.3 8.9 6.6 9.9 1.3-1 6.6-5.1 6.6-9.9 0-3.6-2.9-6.5-6.6-6.5z"/>' +
      '<path class="bm-b" d="M25.4 8.3c-3.2 0-5.8 2.6-5.8 5.8 0 4.3 4.7 7.9 5.8 8.8 1.1-.9 5.8-4.5 5.8-8.8 0-3.2-2.6-5.8-5.8-5.8z" opacity=".92"/>' +
      '<path class="bm-link" d="M19.4 12.9c1.6 1.4 3.3 2.6 5.2 3.5"/>' +
      '</svg>';
  }

  /* ---------- ikon (garis, konsisten 24x24, stroke 2) ---------- */
  const ICONS = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    heart: '<path d="M12 20s-7-4.4-7-9a4 4 0 017-2.6A4 4 0 0119 11c0 4.6-7 9-7 9z"/>',
    copy: '<rect x="9" y="9" width="10" height="10" rx="2"/><path d="M15 5H7a2 2 0 00-2 2v8"/>',
    sound: '<path d="M4 10v4h3l4 3V7L7 10H4z"/><path d="M15 9a4 4 0 010 6"/><path d="M17.5 6.5a7.5 7.5 0 010 11"/>',
    mute: '<path d="M4 10v4h3l4 3V7L7 10H4z"/><path d="M15 10l5 5M20 10l-5 5"/>',
    moon: '<path d="M20 14.5A8 8 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>',
    timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 2"/><path d="M9 2.5h6"/>',
    back: '<path d="M10 5l-7 7 7 7"/><path d="M3 12h17"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    gamepad: '<rect x="2.5" y="7.5" width="19" height="9.5" rx="4.5"/><path d="M8 10.5v4M6 12.5h4"/><circle cx="16.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="18.8" cy="14.2" r="1.2" fill="currentColor" stroke="none"/>',
    user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 21c0-4.1 3.4-6.5 7.5-6.5s7.5 2.4 7.5 6.5"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    wifi: '<path d="M3 9a13 13 0 0118 0"/><path d="M6.5 12.5a8.5 8.5 0 0111 0"/><circle cx="12" cy="18" r="1.6" fill="currentColor" stroke="none"/>',
    device: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 18.5h3"/>',
    board: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    cards: '<rect x="3.5" y="6" width="9" height="13" rx="2"/><rect x="11.5" y="5" width="9" height="13" rx="2"/>',
    pencil: '<path d="M4 20l4.5-1 9-9a2.1 2.1 0 00-3-3l-9 9z"/>',
    camera: '<rect x="3" y="7" width="18" height="12" rx="3"/><circle cx="12" cy="13" r="3.4"/><path d="M8.5 7l1.5-2h4l1.5 2"/>',
    chat: '<path d="M4 5h16v11H9l-4 3.5V5z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/>',
    refresh: '<path d="M20 12a8 8 0 11-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>',
    flag: '<path d="M6 3v18"/><path d="M6 4h11l-2 3.5L17 11H6z"/>',
    trophy: '<path d="M7 4h10v4a5 5 0 01-10 0V4z"/><path d="M7 5.5H4.5V8a3 3 0 003 3"/><path d="M17 5.5h2.5V8a3 3 0 01-3 3"/><path d="M12 13v4M9 21h6"/>',
    shuffle: '<path d="M3 7h4l9 10h5"/><path d="M3 17h4l9-10h5"/><path d="M18 4l3 3-3 3"/><path d="M18 14l3 3-3 3"/>',
    drag: '<circle cx="9" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.4" fill="currentColor" stroke="none"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 114.2 2c-.9.7-1.8 1.2-1.8 2.6"/><circle cx="12" cy="17.4" r="1" fill="currentColor" stroke="none"/>'
  };

  function icon(name, cls) {
    const body = ICONS[name];
    if (!body) return '';
    return '<svg' + (cls ? ' class="' + esc(cls) + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  /* ---------- ilustrasi permainan ---------- */
  // Motif kecil yang membedakan satu game dari game lain di kategori yang sama.
  const MOTIF = {
    quiz: 'question', truth: 'spark', rather: 'scales', this: 'split', likely: 'eyes',
    memory: 'tiles', mission: 'target', spicy: 'flame', story: 'book',
    talk: 'bubble', ranking: 'podium', photo: 'camera', draw: 'pencil',
    taboo: 'no', q20: 'qmark', speed: 'bolt', wordchain: 'chain', wordbattle: 'letters',
    emoji: 'emoji', escape: 'key', codewords: 'grid4', codebreaker: 'dots',
    maze: 'maze', slidepuzzle: 'puzzle',
    ladder: 'ladder', ludo: 'dice', uno: 'cards', chess: 'knight',
    monopoly: 'city', four: 'four', badminton: 'shuttle'
  };

  function motifSvg(kind, p, cy) {
    const a = p.a, b = p.b, ink = p.ink, s = p.soft;
    switch (kind) {
      case 'question': return '<text x="112" y="62" font-size="34" font-weight="900" fill="' + a + '" font-family="ui-rounded,system-ui">?</text>';
      case 'spark': return '<path d="M112 30l3.4 8.6L124 42l-8.6 3.4L112 54l-3.4-8.6L100 42l8.6-3.4z" fill="' + a + '"/>';
      case 'scales': return '<path d="M100 44h24M112 36v22" stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round"/><circle cx="100" cy="50" r="5" fill="' + a + '"/><circle cx="124" cy="50" r="5" fill="' + b + '"/>';
      case 'split': return '<circle cx="103" cy="46" r="9" fill="' + a + '"/><circle cx="121" cy="46" r="9" fill="' + b + '" opacity=".9"/>';
      case 'eyes': return '<ellipse cx="103" cy="46" rx="6" ry="7" fill="' + ink + '"/><ellipse cx="121" cy="46" rx="6" ry="7" fill="' + ink + '"/><circle cx="104" cy="44" r="2" fill="#fff"/><circle cx="122" cy="44" r="2" fill="#fff"/>';
      case 'tiles': return '<rect x="98" y="34" width="13" height="13" rx="3" fill="' + a + '"/><rect x="113" y="34" width="13" height="13" rx="3" fill="' + s + '"/><rect x="98" y="49" width="13" height="13" rx="3" fill="' + s + '"/><rect x="113" y="49" width="13" height="13" rx="3" fill="' + b + '"/>';
      case 'target': return '<circle cx="112" cy="48" r="14" fill="none" stroke="' + a + '" stroke-width="3"/><circle cx="112" cy="48" r="7" fill="none" stroke="' + b + '" stroke-width="3"/><circle cx="112" cy="48" r="2.4" fill="' + ink + '"/>';
      case 'flame': return '<path d="M112 30c8 8 10 13 6 18-2 3-5 4-6 6-1-2-4-3-6-6-4-5-2-10 6-18z" fill="' + a + '"/>';
      case 'book': return '<path d="M98 36h13v26H98z" fill="' + s + '"/><path d="M111 36h13v26h-13z" fill="' + a + '"/><path d="M111 36v26" stroke="' + ink + '" stroke-width="2"/>';
      case 'bubble': return '<rect x="96" y="32" width="30" height="20" rx="7" fill="' + a + '"/><path d="M104 52l-2 7 8-7z" fill="' + a + '"/><circle cx="104" cy="42" r="1.8" fill="#fff"/><circle cx="111" cy="42" r="1.8" fill="#fff"/><circle cx="118" cy="42" r="1.8" fill="#fff"/>';
      case 'podium': return '<rect x="96" y="46" width="10" height="16" rx="2" fill="' + s + '"/><rect x="108" y="36" width="10" height="26" rx="2" fill="' + a + '"/><rect x="120" y="51" width="10" height="11" rx="2" fill="' + b + '"/>';
      case 'camera': return '<rect x="96" y="36" width="32" height="22" rx="5" fill="' + a + '"/><circle cx="112" cy="47" r="7" fill="' + p.bg + '"/><circle cx="112" cy="47" r="3.4" fill="' + ink + '"/><rect x="119" y="39" width="5" height="3" rx="1" fill="#fff"/>';
      case 'pencil': return '<path d="M96 58l3-8 18-18 5 5-18 18z" fill="' + a + '"/><path d="M114 32l5 5" stroke="#fff" stroke-width="2"/><circle cx="99" cy="52" r="2" fill="' + ink + '"/>';
      case 'no': return '<circle cx="112" cy="47" r="14" fill="none" stroke="' + a + '" stroke-width="4"/><path d="M102 37l20 20" stroke="' + a + '" stroke-width="4" stroke-linecap="round"/>';
      case 'qmark': return '<text x="104" y="62" font-size="34" font-weight="900" fill="' + b + '" font-family="ui-rounded,system-ui">?</text><text x="122" y="44" font-size="16" font-weight="900" fill="' + a + '" font-family="ui-rounded,system-ui">20</text>';
      case 'bolt': return '<path d="M114 28l-12 22h8l-3 18 13-23h-8z" fill="' + a + '"/>';
      case 'chain': return '<circle cx="103" cy="47" r="6" fill="none" stroke="' + a + '" stroke-width="4"/><circle cx="121" cy="47" r="6" fill="none" stroke="' + b + '" stroke-width="4"/><path d="M109 47h6" stroke="' + ink + '" stroke-width="3"/>';
      case 'letters': return '<text x="97" y="58" font-size="20" font-weight="900" fill="' + a + '" font-family="ui-rounded,system-ui">A</text><text x="110" y="58" font-size="20" font-weight="900" fill="' + b + '" font-family="ui-rounded,system-ui">B</text><text x="122" y="58" font-size="14" font-weight="900" fill="' + ink + '" font-family="ui-rounded,system-ui">C</text>';
      case 'emoji': return '<circle cx="112" cy="47" r="14" fill="' + s + '"/><circle cx="107" cy="43" r="1.9" fill="' + ink + '"/><circle cx="117" cy="43" r="1.9" fill="' + ink + '"/><path d="M105 52c2 3 5 4 7 4s5-1 7-4" stroke="' + ink + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
      case 'key': return '<circle cx="103" cy="45" r="7" fill="none" stroke="' + a + '" stroke-width="3.4"/><path d="M110 48l12 12M118 56l4-4M122 60l4-4" stroke="' + a + '" stroke-width="3.4" stroke-linecap="round"/>';
      case 'grid4': return '<rect x="98" y="33" width="13" height="13" rx="2.5" fill="' + a + '"/><rect x="114" y="33" width="13" height="13" rx="2.5" fill="' + s + '"/><rect x="98" y="49" width="13" height="13" rx="2.5" fill="' + s + '"/><rect x="114" y="49" width="13" height="13" rx="2.5" fill="' + ink + '"/>';
      case 'dots': return '<circle cx="101" cy="40" r="4" fill="' + a + '"/><circle cx="114" cy="40" r="4" fill="' + b + '"/><circle cx="127" cy="40" r="4" fill="' + s + '"/><circle cx="101" cy="54" r="4" fill="' + s + '"/><circle cx="114" cy="54" r="4" fill="' + a + '"/><circle cx="127" cy="54" r="4" fill="' + b + '"/>';
      case 'maze': return '<path d="M96 34h32v28H96z" fill="none" stroke="' + p.soft + '" stroke-width="2"/><path d="M101 40h10v8h8v8h-12v5" fill="none" stroke="' + a + '" stroke-width="3" stroke-linecap="round"/><circle cx="102" cy="40" r="2.6" fill="' + b + '"/>';
      case 'puzzle': return '<rect x="96" y="30" width="17" height="17" rx="3" fill="' + a + '"/><rect x="115" y="30" width="17" height="17" rx="3" fill="' + s + '"/><rect x="96" y="49" width="17" height="17" rx="3" fill="' + s + '"/><rect x="115" y="49" width="17" height="17" rx="3" fill="' + b + '" opacity=".35"/>';
      case 'ladder': return '<path d="M103 62V34M121 62V34" stroke="' + a + '" stroke-width="3.4" stroke-linecap="round"/><path d="M103 42h18M103 50h18M103 58h18" stroke="' + b + '" stroke-width="3" stroke-linecap="round"/>';
      case 'dice': return '<rect x="98" y="32" width="28" height="28" rx="7" fill="' + a + '"/><circle cx="107" cy="41" r="2.6" fill="#fff"/><circle cx="117" cy="51" r="2.6" fill="#fff"/><circle cx="117" cy="41" r="2.6" fill="#fff"/><circle cx="107" cy="51" r="2.6" fill="#fff"/>';
      case 'cards': return '<rect x="98" y="36" width="17" height="24" rx="3" fill="' + s + '" transform="rotate(-10 106 48)"/><rect x="110" y="36" width="17" height="24" rx="3" fill="' + a + '" transform="rotate(8 118 48)"/><text x="115" y="53" font-size="12" font-weight="900" fill="#fff" font-family="ui-rounded,system-ui">7</text>';
      case 'knight': return '<path d="M104 58h18v-6h-3v-5c0-3-2-5-4-6l-4-6-1 5 3 3-4 1-4 5 3 2 3-2v3h-7z" fill="' + ink + '"/>';
      case 'city': return '<rect x="96" y="42" width="9" height="20" rx="1.5" fill="' + s + '"/><rect x="107" y="32" width="10" height="30" rx="1.5" fill="' + a + '"/><rect x="119" y="46" width="9" height="16" rx="1.5" fill="' + b + '"/><circle cx="112" cy="38" r="1.4" fill="#fff"/><circle cx="112" cy="44" r="1.4" fill="#fff"/>';
      case 'four': return '<circle cx="103" cy="56" r="6" fill="' + a + '"/><circle cx="114" cy="56" r="6" fill="' + a + '"/><circle cx="125" cy="56" r="6" fill="' + a + '"/><circle cx="114" cy="45" r="6" fill="' + b + '"/><circle cx="125" cy="45" r="6" fill="' + b + '"/><circle cx="103" cy="34" r="6" fill="' + b + '"/>';
      case 'shuttle': return '<path d="M96 40c8-6 18-6 26 0-8 6-18 6-26 0z" fill="' + a + '"/><circle cx="122" cy="46" r="5" fill="' + s + '"/><path d="M100 58c6-2 12-8 16-14" stroke="' + b + '" stroke-width="2" stroke-dasharray="3 3" fill="none"/>';
      default: return '<circle cx="112" cy="47" r="13" fill="' + s + '"/>';
    }
  }

  function sceneArt(cat, p, seed) {
    const a = p.a, b = p.b, s = p.soft, ink = p.ink;
    if (cat === 'arcade') {
      // lapangan + garis gerak
      return '<path d="M14 78h104" stroke="' + ink + '" stroke-width="2" opacity=".25"/>' +
        '<path d="M66 26v52" stroke="' + ink + '" stroke-width="2" opacity=".3" stroke-dasharray="4 4"/>' +
        '<circle cx="30" cy="58" r="9" fill="' + a + '"/><rect x="26" y="66" width="8" height="14" rx="3" fill="' + a + '"/>' +
        '<circle cx="130" cy="58" r="9" fill="' + b + '"/><rect x="126" y="66" width="8" height="14" rx="3" fill="' + b + '"/>' +
        '<path d="M46 40c10-8 22-8 32 0" stroke="' + s + '" stroke-width="5" fill="none" stroke-linecap="round"/>';
    }
    if (cat === 'board') {
      let g = '';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
        g += '<rect x="' + (18 + c * 12) + '" y="' + (30 + r * 11) + '" width="10" height="9" rx="2" fill="' + ((r + c) % 2 ? s : '#ffffff') + '" opacity="' + ((r + c) % 2 ? '.9' : '.65') + '"/>';
      }
      return g + '<circle cx="28" cy="72" r="5" fill="' + a + '"/><circle cx="80" cy="72" r="5" fill="' + b + '"/>';
    }
    if (cat === 'puzzle') {
      return '<rect x="16" y="30" width="34" height="34" rx="6" fill="' + s + '"/>' +
        '<rect x="54" y="30" width="34" height="34" rx="6" fill="' + a + '" opacity=".22"/>' +
        '<rect x="16" y="68" width="34" height="34" rx="6" fill="' + b + '" opacity=".22"/>' +
        '<path d="M30 64a10 10 0 0010-10" stroke="' + a + '" stroke-width="4" fill="none" stroke-linecap="round"/>';
    }
    if (cat === 'creative') {
      return '<circle cx="34" cy="50" r="20" fill="' + s + '"/>' +
        '<rect x="20" y="66" width="56" height="12" rx="6" fill="' + a + '" opacity=".25"/>' +
        '<rect x="46" y="72" width="34" height="9" rx="4.5" fill="' + b + '" opacity=".3"/>' +
        '<path d="M40 44l10 10M50 44l-10 10" stroke="' + ink + '" stroke-width="2" opacity=".2" stroke-linecap="round"/>';
    }
    // couple: dua bentuk abstrak saling melengkapi
    return '<circle cx="46" cy="52" r="20" fill="' + a + '" opacity=".85"/>' +
      '<circle cx="70" cy="52" r="20" fill="' + b + '" opacity=".7"/>' +
      '<path d="M58 46c0 6-5 10-7 11-2-1-7-5-7-11a4 4 0 017-2.7A4 4 0 0158 46z" fill="#fff" opacity=".75"/>';
  }

  function gameArt(game) {
    const id = String(game && (game.id || game) || '');
    const meta = (typeof game === 'object' && game) || {};
    const cat = PALETTE[meta.category] ? meta.category : pick(id, 1, Object.keys(PALETTE));
    const p = PALETTE[cat];
    const motif = MOTIF[id] || 'default';
    const rot = (rnd(id, 2) * 6 - 3).toFixed(2);
    const uid = 'ga' + (hash(id) % 100000);
    return '<svg viewBox="0 0 160 100" role="img" aria-label="Ilustrasi ' + esc(meta.title || id) + '" focusable="false">' +
      '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + p.bg + '"/><stop offset="1" stop-color="' + p.soft + '"/></linearGradient></defs>' +
      '<rect width="160" height="100" fill="url(#' + uid + ')"/>' +
      '<g transform="rotate(' + rot + ' 90 50)">' + sceneArt(cat, p, id) + '</g>' +
      '<g>' + motifSvg(motif, p, 47) + '</g>' +
      '</svg>';
  }

  /* ---------- ilustrasi hero: dua pemain terhubung dunia digital ---------- */
  function heroArt() {
    return '<svg viewBox="0 0 320 260" role="img" aria-label="Dua pemain terhubung lewat dunia digital" focusable="false">' +
      '<defs>' +
      '<linearGradient id="hg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD6E4"/><stop offset="1" stop-color="#FFB3CB"/></linearGradient>' +
      '<linearGradient id="hg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#DCD2FF"/><stop offset="1" stop-color="#BFB0F2"/></linearGradient>' +
      '</defs>' +
      '<ellipse cx="160" cy="232" rx="118" ry="16" fill="#E85D86" opacity=".10"/>' +
      '<circle cx="160" cy="118" r="86" fill="none" stroke="#E85D86" stroke-width="1.5" opacity=".18" stroke-dasharray="5 7"/>' +
      '<circle cx="160" cy="118" r="60" fill="none" stroke="#8170C9" stroke-width="1.5" opacity=".16" stroke-dasharray="3 6"/>' +
      // pemain kiri
      '<g><rect x="34" y="150" width="52" height="70" rx="14" fill="url(#hg1)"/>' +
      '<circle cx="60" cy="118" r="20" fill="#E85D86"/>' +
      '<circle cx="54" cy="115" r="2.4" fill="#fff"/><circle cx="66" cy="115" r="2.4" fill="#fff"/>' +
      '<path d="M55 124c3 3 7 3 10 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></g>' +
      // pemain kanan
      '<g><rect x="234" y="150" width="52" height="70" rx="14" fill="url(#hg2)"/>' +
      '<circle cx="260" cy="118" r="20" fill="#8170C9"/>' +
      '<circle cx="254" cy="115" r="2.4" fill="#fff"/><circle cx="266" cy="115" r="2.4" fill="#fff"/>' +
      '<path d="M255 124c3 3 7 3 10 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></g>' +
      // jembatan hati
      '<path d="M96 118c18-26 46-38 64-38s46 12 64 38" stroke="#E85D86" stroke-width="2.5" fill="none" stroke-dasharray="6 6" opacity=".55"/>' +
      '<path d="M160 128c0-10 8-17 14-18 6 1 14 8 14 18 0 12-14 20-14 20s-14-8-14-20z" fill="#E85D86" opacity=".9" transform="translate(-14 -4)"/>' +
      '<path d="M160 126c0-8 7-14 12-15 5 1 12 7 12 15 0 10-12 17-12 17s-12-7-12-17z" fill="#8170C9" opacity=".88" transform="translate(6 -12) scale(.85)"/>' +
      // kartu / elemen game melayang
      '<g opacity=".95"><rect x="20" y="52" width="22" height="30" rx="5" fill="#fff" stroke="#F0DCE5"/>' +
      '<text x="31" y="73" font-size="14" font-weight="900" fill="#E85D86" text-anchor="middle" font-family="ui-rounded,system-ui">♡</text></g>' +
      '<g opacity=".95"><rect x="276" y="40" width="24" height="24" rx="6" fill="#fff" stroke="#F0DCE5"/>' +
      '<circle cx="288" cy="52" r="4" fill="#8170C9"/></g>' +
      '<g opacity=".8"><circle cx="120" cy="46" r="4" fill="#E7A54B"/><circle cx="196" cy="32" r="3" fill="#3E9679"/><circle cx="252" cy="88" r="3.5" fill="#E85D86"/></g>' +
      '</svg>';
  }

  function emptyArt(kind) {
    const k = kind || 'search';
    return '<svg class="empty-art" viewBox="0 0 120 120" role="img" aria-label="Ilustrasi kosong" focusable="false">' +
      '<circle cx="60" cy="60" r="46" fill="#FFE0E9" opacity=".55"/>' +
      '<circle cx="60" cy="60" r="34" fill="#fff" opacity=".7"/>' +
      (k === 'search'
        ? '<circle cx="55" cy="55" r="14" fill="none" stroke="#E85D86" stroke-width="4"/><path d="M66 66l12 12" stroke="#E85D86" stroke-width="4" stroke-linecap="round"/>'
        : '<path d="M60 76c0-9 7-15 12-16 5 1 12 7 12 16 0 11-12 18-12 18s-12-7-12-18z" fill="#E85D86" opacity=".55" transform="translate(-14 -12)"/>') +
      '</svg>';
  }

  function resultArt(kind) {
    const win = kind === 'win', draw = kind === 'draw';
    const main = win ? '#3E9679' : draw ? '#E7A54B' : '#8170C9';
    return '<svg class="result-art" viewBox="0 0 140 140" role="img" aria-label="Ilustrasi hasil" focusable="false">' +
      '<circle cx="70" cy="70" r="54" fill="' + main + '" opacity=".12"/>' +
      '<circle cx="70" cy="70" r="40" fill="' + main + '" opacity=".18"/>' +
      (win ? '<path d="M50 74l14 14 26-30" stroke="' + main + '" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
        : draw ? '<path d="M52 78h36M70 52v14" stroke="' + main + '" stroke-width="7" fill="none" stroke-linecap="round"/>'
        : '<path d="M70 92c0-12 10-20 16-21 6 1 16 9 16 21 0 14-16 24-16 24s-16-10-16-24z" fill="' + main + '" opacity=".85" transform="translate(-16 -14) scale(.9)"/>') +
      '</svg>';
  }

  function handoffArt() {
    return '<svg class="handoff-art" viewBox="0 0 120 120" role="img" aria-label="Serahkan perangkat" focusable="false">' +
      '<rect x="34" y="18" width="52" height="84" rx="12" fill="#EEE9FF"/>' +
      '<rect x="41" y="28" width="38" height="62" rx="8" fill="#fff"/>' +
      '<path d="M60 62c0-6 5-10 8-11 3 1 8 5 8 11 0 7-8 11-8 11s-8-4-8-11z" fill="#E85D86" opacity=".8" transform="translate(-8 -4)"/>' +
      '<path d="M16 70c10 8 22 12 34 12" stroke="#8170C9" stroke-width="3" fill="none" stroke-linecap="round" stroke-dasharray="4 5"/>' +
      '<path d="M24 62l-9 8 9 8" stroke="#8170C9" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
  }

  W.DuaArt = { icon, brandMark, gameArt, heroArt, emptyArt, resultArt, handoffArt, esc, hash, PALETTE };
})(typeof window !== 'undefined' ? window : globalThis);
