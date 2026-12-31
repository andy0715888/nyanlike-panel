'use strict';
/* 节点状态实时推送：零依赖 WebSocket（RFC6455 子集，只做服务端推送 + 心跳/关闭）
   与 nyaa 一致：节点每 2 秒上报 → 面板立刻把最新快照 push 给所有打开节点状态页的客户端 */
const crypto = require('node:crypto');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const OP_TEXT = 0x1;
const OP_CLOSE = 0x8;
const OP_PING = 0x9;
const OP_PONG = 0xa;

function encodeFrame(payload, opcode) {
  if (opcode == null) opcode = OP_TEXT; /* 漏传 opcode 会变成 0x80（FIN=1 + continuation），浏览器报 unexpected continuation frame */
  const len = payload.length;
  let head;
  if (len < 126) {
    head = Buffer.alloc(2);
    head[0] = 0x80 | opcode;
    head[1] = len;
  } else if (len < 65536) {
    head = Buffer.alloc(4);
    head[0] = 0x80 | opcode;
    head[1] = 126;
    head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10);
    head[0] = 0x80 | opcode;
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([head, payload]);
}

module.exports = (api) => {
  const { db, now, onUpgrade } = api;
  const clients = new Set();

  function userFromToken(tk) {
    const key = String(tk || '');
    if (!key) return null;
    const s = db.prepare('SELECT * FROM sessions WHERE token = ?').get(key);
    if (!s || s.expires_at < now()) return null;
    return db.prepare('SELECT * FROM users WHERE id = ?').get(s.user_id) || null;
  }

  function drop(c) {
    clients.delete(c);
    try { c.sock.destroy(); } catch (e) {}
  }
  function write(c, buf) {
    try { c.sock.write(buf); } catch (e) { drop(c); }
  }
  function pushJson(c, obj) { write(c, encodeFrame(Buffer.from(JSON.stringify(obj)))); }

  /* 浏览器只会发 close/ping，这里做最小解析 */
  function onClientData(c, buf) {
    let off = 0;
    while (off + 2 <= buf.length) {
      const opcode = buf[off] & 0x0f;
      const masked = (buf[off + 1] & 0x80) === 0x80;
      let len = buf[off + 1] & 0x7f;
      let p = off + 2;
      if (len === 126) { if (buf.length < p + 2) return; len = buf.readUInt16BE(p); p += 2; }
      else if (len === 127) { if (buf.length < p + 8) return; len = Number(buf.readBigUInt64BE(p)); p += 8; }
      if (masked) { if (buf.length < p + 4) return; p += 4; }
      if (buf.length < p + len) return;
      if (opcode === OP_CLOSE) { drop(c); return; }
      if (opcode === OP_PING) write(c, encodeFrame(Buffer.alloc(0), OP_PONG));
      off = p + len;
    }
  }

  onUpgrade('/api/v1/ws/monitor', (req, socket) => {
    let tk = '';
    try { tk = new URL(req.url, 'http://x').searchParams.get('token') || ''; } catch (e) {}
    const u = userFromToken(tk);
    const key = String(req.headers['sec-websocket-key'] || '');
    if (!u || !key) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      try { socket.destroy(); } catch (e) {}
      return;
    }
    const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
      + 'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n');
    socket.setNoDelay(true);
    const c = { sock: socket, user: u, since: now() };
    clients.add(c);
    socket.on('data', (buf) => onClientData(c, buf));
    socket.on('close', () => drop(c));
    socket.on('end', () => drop(c));
    socket.on('error', () => drop(c));
    /* http 解析器在 upgrade 时会把 socket 挂起，这里恢复读取 */
    try { socket.resume(); } catch (e) {}
    pushJson(c, { type: 'hello', ts: now() });
    try { pushJson(c, { type: 'monitor', data: api.monitorBuild() }); } catch (e) {}
  });

  /* 2 秒对齐节点上报节奏：有变化就推，没变化不发 */
  let lastPayload = '';
  setInterval(() => {
    if (!clients.size) return;
    let snap;
    try { snap = JSON.stringify({ type: 'monitor', data: api.monitorBuild() }); } catch (e) { return; }
    if (snap === lastPayload) return;
    lastPayload = snap;
    const buf = encodeFrame(Buffer.from(snap), OP_TEXT);
    for (const c of clients) write(c, buf);
  }, 2000).unref();

  /* 心跳保活，清理死连接 */
  setInterval(() => {
    for (const c of clients) {
      if (now() - c.since > 6 * 3600 * 1000) { drop(c); continue; }
      write(c, encodeFrame(Buffer.alloc(0), OP_PING));
    }
  }, 30000).unref();

  api.wsClients = () => clients.size;

  /* 补充接口：nyaa「推送通知」「邀请记录」 */
  require('./extra-routes')(api);
};
