'use strict';
/* ============================================================
   NyanLike 隧道模块（A+B 双机）
   承载协议：tls / tls_simple / ws / http

   入口：监听用户端口 -> 用上述协议连出口 -> 出口回源到真实目标
   握手：通道建立后先发一行 JSON（\n 结尾）
     {"v":1,"rule":123,"token":"xxxx","target":"1.2.3.4:443"}
   出口按 rule 查本地规则表拿真实目标（不信入口给的目标）。
   ============================================================ */

const net = require('node:net');
const tls = require('node:tls');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execSync } = require('node:child_process');

const WS_PATH = '/nyanlike-tunnel';

/* ---------------- 自签证书（TLS 隧道） ---------------- */
function ensureCert(dir) {
  const key = path.join(dir, 'tunnel-key.pem');
  const crt = path.join(dir, 'tunnel-crt.pem');
  try {
    if (fs.existsSync(key) && fs.existsSync(crt)) return { key: fs.readFileSync(key), cert: fs.readFileSync(crt) };
  } catch (e) {}
  try {
    fs.mkdirSync(dir, { recursive: true });
    execSync(
      `openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj "/CN=nyanlike" ` +
        `-keyout "${key}" -out "${crt}" 2>/dev/null`,
      { stdio: 'ignore' }
    );
    return { key: fs.readFileSync(key), cert: fs.readFileSync(crt) };
  } catch (e) {
    return null;
  }
}

/* ---------------- WebSocket 极简帧（binary） ---------------- */
function wsEncode(buf, mask) {
  const len = buf.length;
  let head;
  if (len < 126) head = Buffer.from([0x82, (mask ? 0x80 : 0) | len]);
  else if (len < 65536) {
    head = Buffer.alloc(4); head[0] = 0x82; head[1] = (mask ? 0x80 : 0) | 126; head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10); head[0] = 0x82; head[1] = (mask ? 0x80 : 0) | 127;
    head.writeUInt32BE(0, 2); head.writeUInt32BE(len, 6);
  }
  if (!mask) return Buffer.concat([head, buf]);
  const m = crypto.randomBytes(4);
  const payload = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) payload[i] = buf[i] ^ m[i & 3];
  return Buffer.concat([head, m, payload]);
}

/* 增量解码：返回 {frames, rest}；frames 里 null 表示 close */
function wsDecode(chunk) {
  const frames = [];
  let off = 0;
  while (chunk.length - off >= 2) {
    const b0 = chunk[off], b1 = chunk[off + 1];
    const opcode = b0 & 0x0f;
    const hasMask = !!(b1 & 0x80);
    let len = b1 & 0x7f, p = off + 2;
    if (len === 126) { if (chunk.length - p < 2) break; len = chunk.readUInt16BE(p); p += 2; }
    else if (len === 127) { if (chunk.length - p < 8) break; len = Number(chunk.readBigUInt64BE(p)); p += 8; }
    let mkey = null;
    if (hasMask) { if (chunk.length - p < 4) break; mkey = chunk.slice(p, p + 4); p += 4; }
    if (chunk.length - p < len) break;
    let payload = chunk.slice(p, p + len);
    if (mkey) { const out = Buffer.allocUnsafe(len); for (let i = 0; i < len; i++) out[i] = payload[i] ^ mkey[i & 3]; payload = out; }
    if (opcode === 0x8) { frames.push(null); break; }
    if (opcode === 0x1 || opcode === 0x2 || opcode === 0x0) frames.push(payload);
    off = p + len;
  }
  return { frames, rest: chunk.slice(off) };
}

/* ---------------- 出口：隧道服务端 ---------------- */
function startExitTunnel(o) {
  const { proto, port, token, certDir, getTarget, log } = o;
  if (!port) return null;

  function handleConn(sock, transport) {
    sock.setNoDelay(true);
    let head = Buffer.alloc(0), ready = false, up = null;

    const sendOut = (b) => (transport === 'ws' ? sock.write(wsEncode(b, false)) : sock.write(b));
    const closeAll = () => { try { sock.destroy(); } catch (e) {} try { up && up.destroy(); } catch (e) {} };

    function downstream(buf) {
      if (ready) { if (up) up.write(buf); return; }
      head = Buffer.concat([head, buf]);
      const i = head.indexOf(0x0a);
      if (i < 0) { if (head.length > 4096) { log && log(`[exit:${proto}] handshake too long`); closeAll(); } return; }
      const line = head.slice(0, i).toString('utf8');
      const rest = head.slice(i + 1);
      let hs;
      try { hs = JSON.parse(line); } catch (e) { log && log(`[exit:${proto}] bad handshake`); closeAll(); return; }
      if (String(hs.token || '') !== String(token)) { log && log(`[exit:${proto}] bad token`); closeAll(); return; }
      const t = getTarget(Number(hs.rule));
      if (!t) { log && log(`[exit:${proto}] unknown rule #${hs.rule}`); closeAll(); return; }
      const idx = String(t).lastIndexOf(':');
      up = net.connect({ host: String(t).slice(0, idx), port: Number(String(t).slice(idx + 1)) });
      up.setNoDelay(true);
      up.on('connect', () => {
        ready = true;
        if (rest.length) sendOut(rest);
      });
      up.on('data', (c) => sendOut(c));
      up.on('error', () => closeAll());
      up.on('close', () => closeAll());
      sock.on('close', () => { try { up && up.destroy(); } catch (e) {} });
      sock.on('error', () => { try { up && up.destroy(); } catch (e) {} });
    }

    if (transport === 'ws') {
      let raw = Buffer.alloc(0);
      sock.on('data', (c) => {
        raw = Buffer.concat([raw, c]);
        const r = wsDecode(raw);
        raw = r.rest;
        for (const f of r.frames) {
          if (f === null) { closeAll(); return; }
          if (f.length) downstream(f);
        }
      });
    } else {
      sock.on('data', (c) => downstream(c));
    }
  }

  if (proto === 'ws') {
    const srv = http.createServer((req, res) => { res.writeHead(404); res.end(); });
    srv.on('upgrade', (req, socket) => {
      if (!String(req.url || '').startsWith(WS_PATH) || !req.headers['sec-websocket-key']) { socket.destroy(); return; }
      const accept = crypto.createHash('sha1')
        .update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
        .digest('base64');
      socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
      handleConn(socket, 'ws');
    });
    srv.listen(port, () => log && log(`[exit] WS 隧道监听 :${port}${WS_PATH}`));
    return srv;
  }

  if (proto === 'http') {
    const srv = http.createServer((req, res) => { res.writeHead(405); res.end(); });
    srv.on('connect', (req, socket) => {
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      handleConn(socket, 'http');
    });
    srv.listen(port, () => log && log(`[exit] HTTP 隧道监听 :${port}（CONNECT）`));
    return srv;
  }

  const cert = ensureCert(certDir);
  if (!cert) { log && log('[exit] 缺 openssl，无法生成证书，TLS 隧道不可用'); return null; }
  const srv = tls.createServer({ key: cert.key, cert: cert.cert }, (sock) => handleConn(sock, 'tls'));
  srv.listen(port, () => log && log(`[exit] TLS 隧道监听 :${port}`));
  return srv;
}

/* ---------------- 入口：连出口 ---------------- */
function connectTunnel(o) {
  return new Promise((resolve, reject) => {
    const { proto, host, port, sni, timeout = 8000 } = o;
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    const bad = (e) => { if (!settled) { settled = true; reject(e); } };

    if (proto === 'tls' || proto === 'tls_simple') {
      const sock = tls.connect({
        host, port, timeout, rejectUnauthorized: false,
        servername: proto === 'tls' ? (sni || host) : undefined,
      });
      sock.once('secureConnect', () => done({ sock, transport: 'raw' }));
      sock.once('error', bad);
      sock.once('timeout', () => bad(new Error('tls timeout')));
      return;
    }

    if (proto === 'ws') {
      const key = crypto.randomBytes(16).toString('base64');
      const sock = net.connect({ host, port });
      let buf = Buffer.alloc(0);
      sock.setNoDelay(true);
      sock.once('connect', () => sock.write(
        `GET ${WS_PATH} HTTP/1.1\r\nHost: ${host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`));
      sock.on('data', function onData(c) {
        buf = Buffer.concat([buf, c]);
        const i = buf.indexOf('\r\n\r\n');
        if (i < 0) { if (buf.length > 8192) bad(new Error('ws handshake too long')); return; }
        const headStr = buf.slice(0, i).toString();
        if (!/^HTTP\/1\.[01] 101/.test(headStr)) { sock.destroy(); return bad(new Error('ws not 101')); }
        sock.removeListener('data', onData);
        done({ sock, transport: 'ws', rest: buf.slice(i + 4) });
      });
      sock.once('error', bad);
      sock.setTimeout(timeout, () => bad(new Error('ws timeout')));
      return;
    }

    const sock = net.connect({ host, port });
    let buf = Buffer.alloc(0);
    sock.once('connect', () => sock.write(`CONNECT ${host}:${port} HTTP/1.1\r\nHost: ${host}:${port}\r\n\r\n`));
    sock.on('data', function onData(c) {
      buf = Buffer.concat([buf, c]);
      const i = buf.indexOf('\r\n\r\n');
      if (i < 0) { if (buf.length > 8192) bad(new Error('http handshake too long')); return; }
      if (!/^HTTP\/1\.[01] 200/.test(buf.slice(0, i).toString())) { sock.destroy(); return bad(new Error('http not 200')); }
      sock.removeListener('data', onData);
      done({ sock, transport: 'raw', rest: buf.slice(i + 4) });
    });
    sock.once('error', bad);
    sock.setTimeout(timeout, () => bad(new Error('http timeout')));
  });
}

/* ---------------- 入口：监听 + 编排 ---------------- */
function startEntryTunnel(o) {
  const { port, ruleId, tunnel, log } = o;
  const srv = net.createServer((client) => {
    client.setNoDelay(true);
    connectTunnel(tunnel)
      .then(({ sock, transport, rest }) => {
        sock.setNoDelay(true);
        sock.setTimeout(0);
        const hs = Buffer.from(JSON.stringify({ v: 1, rule: ruleId, token: tunnel.token }) + '\n', 'utf8');

        if (transport === 'ws') {
          sock.write(wsEncode(hs, true));
          let raw = Buffer.alloc(0);
          sock.on('data', (c) => {
            raw = Buffer.concat([raw, c]);
            const r = wsDecode(raw);
            raw = r.rest;
            for (const f of r.frames) {
              if (f === null) { client.destroy(); sock.destroy(); return; }
              if (f.length) { srv.bytes += f.length; client.write(f); }
            }
          });
          if (rest && rest.length) {
            const r0 = wsDecode(rest);
            for (const f of r0.frames) if (f && f.length) client.write(f);
          }
          client.on('data', (c) => { srv.bytes += c.length; sock.write(wsEncode(c, true)); });
        } else {
          sock.write(hs);
          if (rest && rest.length) client.write(rest);
          sock.on('data', (c) => { srv.bytes += c.length; client.write(c); });
          client.on('data', (c) => { srv.bytes += c.length; sock.write(c); });
        }

        client.on('error', () => sock.destroy());
        sock.on('error', () => client.destroy());
        client.on('close', () => sock.destroy());
        sock.on('close', () => client.destroy());
      })
      .catch((e) => {
        log && log(`[entry] #${ruleId} :${port} -> ${tunnel.proto}://${tunnel.host}:${tunnel.port} 失败: ${e.message}`);
        client.destroy();
      });
  });
  srv.bytes = 0;
  srv.listen(port, () => log && log(`[entry] #${ruleId} :${port} 隧道 ${tunnel.proto}://${tunnel.host}:${tunnel.port}${tunnel.sni ? ` SNI=${tunnel.sni}` : ''}`));
  return srv;
}

module.exports = { startEntryTunnel, startExitTunnel, ensureCert, wsEncode, wsDecode };
