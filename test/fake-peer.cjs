// PeerJS palsu in-memory untuk tes online (tanpa jaringan).
// Meniru API PeerJS 1.5.4 yang dipakai aplikasi: Peer(id), connect(id), event open/connection/data/close/error.
function makeFakePeer() {
  const registry = new Map();
  const log = [];
  let seq = 0;
  const later = fn => setTimeout(fn, 0);

  class Emitter {
    constructor() { this._h = {}; }
    on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; }
    emit(ev, ...args) { (this._h[ev] || []).slice().forEach(fn => { try { fn(...args); } catch (e) { console.error('FakePeer handler error', ev, e); } }); }
  }

  class FakeConn extends Emitter {
    constructor(peerId, remoteId) {
      super();
      this.peer = peerId; this.remote = remoteId;
      this.open = false; this.closed = false; this.other = null;
    }
    send(data) {
      if (this.closed || !this.open) return;
      const copy = JSON.parse(JSON.stringify(data));
      log.push({ from: this.peer, to: this.remote, data: copy });
      const other = this.other;
      later(() => { if (other && !other.closed) other.emit('data', JSON.parse(JSON.stringify(copy))); });
    }
    close() {
      if (this.closed) return;
      this.closed = true;
      const other = this.other;
      if (other && !other.closed) {
        other.closed = true;
        later(() => other.emit('close'));
      }
      later(() => this.emit('close'));
    }
  }

  class Peer extends Emitter {
    constructor(id, opts) {
      super();
      this.id = id || ('fake-' + (++seq) + '-' + Math.random().toString(36).slice(2, 8));
      this.destroyed = false; this.disconnected = false;
      this._conns = [];
      Peer.instances.push(this);
      later(() => {
        if (this.destroyed) return;
        if (registry.has(this.id)) { this.emit('error', { type: 'unavailable-id', message: 'ID taken' }); return; }
        registry.set(this.id, this);
        this.emit('open', this.id);
      });
    }
    connect(target) {
      const c = new FakeConn(this.id, target);
      this._conns.push(c);
      later(() => {
        if (this.destroyed) return;
        if (!registry.has(target)) {
          c.closed = true;
          this.emit('error', { type: 'peer-unavailable', message: 'Could not connect to peer ' + target });
          return;
        }
        const tp = registry.get(target);
        const back = new FakeConn(target, this.id);
        c.other = back; back.other = c;
        tp._conns.push(back);
        tp.emit('connection', back);
        later(() => {
          if (c.closed || back.closed) return;
          c.open = true; back.open = true;
          c.emit('open'); back.emit('open');
        });
      });
      return c;
    }
    reconnect() {
      if (this.destroyed) return;
      this.disconnected = false;
      later(() => { if (!this.destroyed) this.emit('open', this.id); });
    }
    // simulasi broker putus (tanpa menutup koneksi data)
    _drop() { this.disconnected = true; later(() => this.emit('disconnected')); }
    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      if (registry.get(this.id) === this) registry.delete(this.id);
      this._conns.slice().forEach(c => c.close());
      later(() => this.emit('close'));
    }
  }
  Peer.instances = [];
  return { Peer, registry, log };
}

module.exports = { makeFakePeer };
