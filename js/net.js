/* DOS LLAVES — red (PeerJS, WebRTC, sin servidor propio) */
const Net = {
  mode: 'solo', peer: null, conn: null, code: null,

  newCode() {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let s = '';
    for (let i = 0; i < 4; i++) s += abc[Math.floor(Math.random() * abc.length)];
    return s;
  },

  host(code, onEvent) {
    this.mode = 'host';
    this.code = code;
    this.close();
    this.code = code;
    try {
      this.peer = new Peer('dosllaves-' + code, { debug: 0 });
    } catch (e) { onEvent('err:init'); return; }
    this.peer.on('open', () => onEvent('ready'));
    this.peer.on('connection', c => {
      if (this.conn && this.conn.open) { try { c.close(); } catch (e) {} return; }
      this.conn = c;
      c.on('open', () => onEvent('guest'));
      c.on('data', d => onEvent('data', d));
      c.on('close', () => onEvent('guestgone'));
      c.on('error', () => onEvent('guestgone'));
    });
    this.peer.on('error', e => onEvent('err:' + (e && e.type ? e.type : 'unknown')));
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
  },

  join(code, onEvent) {
    this.mode = 'guest';
    this.code = code;
    this.close();
    this.code = code;
    try {
      this.peer = new Peer({ debug: 0 });
    } catch (e) { onEvent('err:init'); return; }
    this.peer.on('open', () => {
      try {
        this.conn = this.peer.connect('dosllaves-' + code, { reliable: true, serialization: 'json' });
      } catch (e) { onEvent('err:conn'); return; }
      this.conn.on('open', () => onEvent('ok'));
      this.conn.on('data', d => onEvent('data', d));
      this.conn.on('close', () => onEvent('hostgone'));
      this.conn.on('error', () => onEvent('hostgone'));
    });
    this.peer.on('error', e => onEvent('err:' + (e && e.type ? e.type : 'unknown')));
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
  },

  send(o) {
    try { if (this.conn && this.conn.open) this.conn.send(o); } catch (e) {}
  },

  close() {
    try { if (this.conn) this.conn.close(); } catch (e) {}
    try { if (this.peer) this.peer.destroy(); } catch (e) {}
    this.conn = null;
    this.peer = null;
  }
};
