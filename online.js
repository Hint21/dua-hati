// Transport online Dua Hati di atas PeerJS (host = pemain 0, tamu = pemain 1).
// Tidak menyentuh DOM; UI memakai window.DuaOnline.host/join.
(function (W) {
  'use strict';
  const PREFIX = 'duahati-v1-';
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/;
  const NAME_MAX = 18, VALUE_MAX = 200;
  const noop = () => {};

  function makeCode(rnd) {
    const r = typeof rnd === 'function' ? rnd : Math.random;
    let out = '';
    for (let i = 0; i < 5; i++) {
      const x = Math.min(0.999999, Math.max(0, Number(r()) || 0));
      out += ALPHA[Math.floor(x * ALPHA.length)];
    }
    return out;
  }

  function cleanName(v, fallback) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, NAME_MAX) || fallback;
  }

  function decode(data) {
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch (e) { return null; }
    }
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  }

  // Kirim saat koneksi sudah terbuka (PeerJS bisa mengirim event 'connection' sebelum kanal siap).
  function sendRaw(conn, msg) {
    if (!conn) return;
    const doSend = () => { try { conn.send(msg); } catch (e) { /* koneksi sudah tertutup */ } };
    if (conn.open) { doSend(); return; }
    if (typeof conn.on === 'function') {
      let done = false;
      conn.on('open', () => { if (done) return; done = true; doSend(); });
    }
  }

  function host(opts) {
    opts = opts || {};
    const engine = opts.engine;
    const hostName = cleanName(opts.hostName, 'Pemain 1');
    const Ctor = opts.PeerCtor || W.Peer;
    const onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : noop;
    const onClose = typeof opts.onClose === 'function' ? opts.onClose : noop;
    const onCode = typeof opts.onCode === 'function' ? opts.onCode : noop;

    // Kode room dari luar (mis. URL) tidak boleh dipercaya mentah: id PeerJS kotor
    // membuat 'invalid-id' dan room tak pernah terbuka.
    const wanted = String(opts.code || '').toUpperCase();
    let code = CODE_RE.test(wanted) ? wanted : makeCode();
    let peer = null, guest = null, guestOpen = false, guestName = '', destroyed = false, tries = 0;

    function status(state, extra) {
      if (destroyed) return;
      const st = Object.assign({ state }, extra || {});
      onStatus(st);
    }

    function rejectFull(conn) {
      let sent = false;
      const go = () => {
        if (sent) return;
        sent = true;
        try { conn.send({ t: 'full' }); } catch (e) { /* abaikan */ }
        setTimeout(() => { try { conn.close(); } catch (e) { /* abaikan */ } }, 40);
      };
      if (conn.open) go();
      else if (typeof conn.on === 'function') conn.on('open', go);
    }

    function handleConnection(conn) {
      if (destroyed) { try { conn.close(); } catch (e) { /* abaikan */ } return; }
      if (guest && guestOpen) { rejectFull(conn); return; }

      conn.on('data', raw => {
        if (destroyed) return;
        const msg = decode(raw);
        if (!msg) return;
        if (msg.t === 'hello') {
          if (guest && guestOpen && guest !== conn) { rejectFull(conn); return; }
          const nm = cleanName(msg.name, 'Pemain 2');
          guest = conn; guestOpen = true; guestName = nm;
          try { engine.act(0, 'guestName', nm); } catch (e) { /* nama gagal disimpan, tetap lanjut */ }
          sendRaw(conn, { t: 'welcome', hostName, view: engine.viewFor(1) });
          status('connected', { guestName: nm });
          return;
        }
        if (msg.t === 'act') {
          if (conn !== guest) return;
          const action = msg.action;
          if (typeof action !== 'string' || !action || action.length > 30) return;
          let value = msg.value;
          if (value === undefined || value === null) value = null;
          else if (typeof value === 'string') value = value.slice(0, VALUE_MAX);
          else if (typeof value === 'number') { if (!isFinite(value)) return; }
          else return;
          let r;
          try { r = engine.act(1, action, value); } catch (e) { return; }
          if (r && r.ok) broadcast();
          return;
        }
      });

      conn.on('close', () => {
        if (guest !== conn) return;
        guest = null; guestOpen = false;
        if (!destroyed) status('guest-left', { guestName });
      });
    }

    function createPeer() {
      try { peer = new Ctor(PREFIX + code); }
      catch (e) { status('error', { error: 'Library online belum termuat. Muat ulang halaman.' }); return; }
      peer.on('open', () => {
        if (destroyed) return;
        tries = 0;
        // Setelah broker tersambung ulang, pertahankan status yang benar:
        // tamu yang masih terhubung tetap 'connected', bukan nyangkut 'reconnecting'.
        if (guest && guestOpen) status('connected', { guestName });
        else status('waiting');
      });
      peer.on('connection', conn => handleConnection(conn));
      peer.on('error', err => {
        if (destroyed) return;
        const type = err && err.type;
        if (type === 'unavailable-id' && tries < 3) {
          tries++;
          try { peer.destroy(); } catch (e) { /* abaikan */ }
          code = makeCode();
          onCode(code);
          createPeer();
          return;
        }
        status('error', { error: 'Koneksi online bermasalah: ' + (err && (err.message || err.type) || 'coba lagi') });
      });
      peer.on('disconnected', () => {
        if (destroyed) return;
        status('reconnecting');
        try { peer.reconnect(); } catch (e) { /* abaikan */ }
      });
      // Broker menutup peer secara permanen (bukan sekadar sinyal putus):
      // tanpa handler ini host diam saja seolah room masih hidup.
      peer.on('close', () => {
        if (destroyed) return;
        status('error', { error: 'Koneksi ke server online terputus. Muat ulang halaman lalu buat room baru.' });
      });
    }

    // Game realtime (mis. Badminton) mengirim snapshot maksimal 15 Hz supaya
    // kanal data tidak banjir; game giliran tetap dikirim seketika.
    function isRealtime() {
      try {
        const s = engine.s;
        return !!(s && s.plugin && s.plugin.realtime);
      } catch (e) { return false; }
    }

    let rtSnap = null;
    function broadcast() {
      if (destroyed) return;
      if (!(guest && guestOpen)) return;
      const view = engine.viewFor(1);
      if (isRealtime()) {
        const S = W.DuaSnap;
        if (!rtSnap && S && typeof S.snapshotter === 'function') {
          rtSnap = S.snapshotter(v => sendRaw(guest, { t: 'view', view: v }));
        }
        if (rtSnap) { rtSnap.push(view); return; }
      }
      sendRaw(guest, { t: 'view', view });
    }

    function destroy(reason) {
      if (destroyed) return;
      destroyed = true;
      const c = guest, p = peer;
      guest = null; guestOpen = false;
      if (c) {
        try { c.send({ t: 'bye', reason: reason || 'host-left' }); } catch (e) { /* abaikan */ }
        setTimeout(() => { try { c.close(); } catch (e) { /* abaikan */ } }, 40);
      }
      if (p) setTimeout(() => { try { p.destroy(); } catch (e) { /* abaikan */ } }, 80);
      onClose(reason || 'host-left');
    }

    createPeer();
    return {
      broadcast, destroy,
      get code() { return code; },
      get peer() { return peer; },
    };
  }

  function join(opts) {
    opts = opts || {};
    const code = String(opts.code || '').trim().toUpperCase();
    const name = cleanName(opts.name, 'Pemain 2');
    const Ctor = opts.PeerCtor || W.Peer;
    const onView = typeof opts.onView === 'function' ? opts.onView : noop;
    const onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : noop;
    const onClose = typeof opts.onClose === 'function' ? opts.onClose : noop;
    const timeoutMs = typeof opts.timeoutMs === 'number' ? opts.timeoutMs : 12000;
    let peer = null, conn = null, closed = false, welcomed = false, timer = null, tried = false;
    let hostNameSeen = 'Pemain 1';

    function finish(reason) {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      const c = conn, p = peer;
      try { if (c) c.close(); } catch (e) { /* abaikan */ }
      try { if (p) p.destroy(); } catch (e) { /* abaikan */ }
      onClose(reason);
    }

    function sayHello() {
      if (closed || !conn) return;
      try { conn.send({ t: 'hello', name }); }
      catch (e) { finish('network'); }
    }

    function onData(raw) {
      if (closed) return;
      const msg = decode(raw);
      if (!msg) return;
      if (msg.t === 'welcome') {
        welcomed = true;
        clearTimeout(timer);
        hostNameSeen = cleanName(msg.hostName, 'Pemain 1');
        onStatus({ state: 'connected', hostName: hostNameSeen });
        if (msg.view && typeof msg.view === 'object') onView(msg.view);
        return;
      }
      if (msg.t === 'view') {
        if (welcomed && msg.view && typeof msg.view === 'object') onView(msg.view);
        return;
      }
      if (msg.t === 'full') { finish('full'); return; }
      if (msg.t === 'bye') { finish('bye'); return; }
    }

    if (!CODE_RE.test(code)) {
      setTimeout(() => { if (!closed) { closed = true; onClose('not-found'); } }, 0);
      return { send: () => false, leave() { closed = true; }, get peer() { return null; } };
    }
    if (typeof Ctor !== 'function') {
      setTimeout(() => { if (!closed) { closed = true; onClose('network'); } }, 0);
      return { send: () => false, leave() { closed = true; }, get peer() { return null; } };
    }

    onStatus({ state: 'connecting' });
    try { peer = new Ctor(); }
    catch (e) {
      setTimeout(() => { if (!closed) { closed = true; onClose('network'); } }, 0);
      return { send: () => false, leave() { closed = true; }, get peer() { return null; } };
    }
    peer.on('open', () => {
      if (closed) return;
      if (tried) {
        // Sinyal sudah tersambung lagi setelah putus: koneksi data P2P biasanya
        // masih hidup, jadi jangan biarkan UI nyangkut di 'reconnecting'.
        if (welcomed) onStatus({ state: 'connected', hostName: hostNameSeen });
        return;
      }
      tried = true;
      try { conn = peer.connect(PREFIX + code, { reliable: true }); }
      catch (e) { finish('network'); return; }
      if (conn.open) sayHello(); else conn.on('open', sayHello);
      conn.on('data', onData);
      conn.on('close', () => {
        if (closed) return;
        finish(welcomed ? 'host-left' : 'not-found');
      });
      conn.on('error', () => { if (!closed && !welcomed) finish('not-found'); });
      timer = setTimeout(() => { if (!closed && !welcomed) finish('not-found'); }, timeoutMs);
    });
    peer.on('error', err => {
      if (closed) return;
      const type = err && err.type;
      if (type === 'peer-unavailable') { finish('not-found'); return; }
      if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
        onStatus({ state: 'error', error: 'Koneksi online bermasalah. Periksa jaringan lalu coba lagi.' });
        if (!welcomed) finish('network');
        return;
      }
      if (!welcomed) onStatus({ state: 'error', error: 'Koneksi online bermasalah: ' + (err && (err.message || type) || 'coba lagi') });
    });
    peer.on('disconnected', () => {
      if (closed) return;
      onStatus({ state: 'reconnecting' });
      try { peer.reconnect(); } catch (e) { /* abaikan */ }
    });
    peer.on('close', () => {
      if (closed) return;
      finish(welcomed ? 'host-left' : 'network');
    });

    return {
      send(action, value) {
        if (closed || !welcomed || !conn) return false;
        if (typeof action !== 'string' || !action) return false;
        let v = value;
        if (v === undefined) v = null;
        if (typeof v === 'string') v = v.slice(0, VALUE_MAX);
        else if (v !== null && typeof v !== 'number') v = null;
        try { conn.send({ t: 'act', action, value: v }); return true; }
        catch (e) { return false; }
      },
      leave() {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        const c = conn, p = peer;
        try { if (c) c.close(); } catch (e) { /* abaikan */ }
        try { if (p) p.destroy(); } catch (e) { /* abaikan */ }
      },
      get peer() { return peer; },
    };
  }

  W.DuaOnline = { host, join, makeCode, PREFIX };
})(typeof window !== 'undefined' ? window : globalThis);
