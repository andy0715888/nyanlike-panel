#!/usr/bin/env node
'use strict';
/* ============================================================
   NyanLike 隧道守护进程（A+B 双机隧道数据面）
   - 入口机：把规则端口用 tls / tls_simple / ws / http 封装到出口
   - 出口机：开一个隧道端口（默认 tls 8443 / ws 8080 / http 8081），
              收到握手按 rule id 查表回源
   - 与 agent.js 分工：agent.js 负责直出（iptables + tc），本进程只做隧道，
     所以隧道规则不会出现在 agent 的 rules 里，不会打架。

   用法:
     node tunneld.js --server http://面板:8080 --token 设备组密钥
     node tunneld.js ... --dry-run   只打印不监听
   ============================================================ */

const http = require('node:http');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const { startEntryTunnel, startExitTunnel, ensureCert } = require('./tunnel');

const argv = process.argv.slice(2);
function arg(name, dflt) {
  const i = argv.findIndex((a) => a === '--' + name);
  if (i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--')) return argv[i + 1];
  return argv.includes('--' + name) ? true : dflt;
}
const SERVER = String(arg('server', process.env.PANEL_SERVER || '')).replace(/\/+$/, '');
const TOKEN = String(arg('token', process.env.PANEL_TOKEN || ''));
const INTERVAL = Number(arg('interval', 15)) * 1000;
const DRY = !!arg('dry-run', false);
const VERSION = 'tunneld-20261231a';

if (!SERVER || !TOKEN) {
  console.error('缺少参数：--server http://面板地址 --token 设备组密钥');
  process.exit(1);
}

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

/* ---------------- HTTP ---------------- */
function req(method, p, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(SERVER + p);
    const lib = u.protocol === 'https:' ? https : http;
    const data = body ? JSON.stringify(body) : null;
    const r = lib.request(u, {
      method,
      headers: Object.assign({ 'Content-Type': 'application/json' }, data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
      timeout: 15000,
    }, (res) => {
      let buf = '';
      res.on('data', (c) => (buf += c));
      res.on('end', () => {
        try {
          const j = JSON.parse(buf);
          if (j.code !== 0) return reject(new Error(j.message || 'api error'));
          resolve(j.data);
        } catch (e) { reject(new Error('bad response: ' + buf.slice(0, 120))); }
      });
    });
    r.on('timeout', () => r.destroy(new Error('timeout')));
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

/* ---------------- 状态 ---------------- */
const entries = new Map();   // ruleId -> { port, key, srv }
const exits = new Map();     // "proto:port" -> server
const ruleTargets = new Map(); // 出口：ruleId -> "ip:port"
let reported = {};           // ruleId -> 上次上报的累计字节

function stopEntry(id) {
  const e = entries.get(id);
  if (!e) return;
  try { e.srv.close(); } catch (err) {}
  entries.delete(id);
  log(`[entry] #${id} 已停止`);
}

function stopExit(key) {
  const s = exits.get(key);
  if (!s) return;
  try { s.close(); } catch (err) {}
  exits.delete(key);
}

async function sync() {
  const cfg = await req('GET', `/api/v1/agent/config?token=${encodeURIComponent(TOKEN)}`);

  /* 出口回源表 */
  ruleTargets.clear();
  for (const r of cfg.relays || []) ruleTargets.set(Number(r.id), `${r.target_addr}:${r.target_port}`);
  for (const [k, v] of Object.entries(cfg.targets || {})) ruleTargets.set(Number(k), String(v));

  /* 入口隧道规则（服务端单独下发，不含直出规则） */
  const want = new Map((cfg.tunnel_rules || []).map((r) => [Number(r.id), r]));
  for (const id of Array.from(entries.keys())) {
    if (!want.has(id)) stopEntry(id);
  }
  for (const [id, r] of want) {
    const key = `${r.tunnel.proto}:${r.tunnel.host}:${r.tunnel.port}`;
    const prev = entries.get(id);
    if (prev && prev.port === r.port && prev.key === key) continue;
    if (prev) stopEntry(id);
    if (DRY) { log(`[dry][entry] #${id} :${r.port} -> ${key}`); continue; }
    const srv = startEntryTunnel({ port: r.port, ruleId: id, tunnel: r.tunnel, log });
    entries.set(id, { port: r.port, key, srv });
  }

  /* 出口隧道服务 */
  const wantExit = new Map((cfg.tunnels || []).map((t) => [`${t.proto}:${t.port}`, t]));
  for (const k of Array.from(exits.keys())) {
    if (!wantExit.has(k)) { stopExit(k); log(`[exit] ${k} 已停止`); }
  }
  for (const [k, t] of wantExit) {
    if (exits.has(k)) continue;
    if (DRY) { log(`[dry][exit] ${k}`); continue; }
    const srv = startExitTunnel({
      proto: t.proto, port: t.port, token: TOKEN,
      certDir: path.join(__dirname, 'data'),
      getTarget: (id) => ruleTargets.get(Number(id)),
      log,
    });
    if (srv) exits.set(k, srv);
  }

  if ((cfg.pending || []).length) {
    log('[pending]', cfg.pending.map((x) => `#${x.id} ${x.reason}`).join(', '));
  }
  return cfg;
}

async function report() {
  const stats = {};
  for (const [id, e] of entries) {
    const total = Math.round(e.srv.bytes || 0);
    if (total > (reported[id] || 0)) stats[id] = { total };
  }
  if (!Object.keys(stats).length) return;
  await req('POST', '/api/v1/agent/report', { token: TOKEN, stats });
  for (const id of Object.keys(stats)) reported[id] = Math.round((entries.get(Number(id)).srv.bytes || 0));
}

(async function main() {
  log(`NyanLike tunneld ${VERSION}  系统=${os.platform()}  面板=${SERVER}`);
  /* 出口机启动前先把证书准备好，免得第一条 TLS 连接才发现缺 openssl */
  try { ensureCert(path.join(__dirname, 'data')); } catch (e) {}
  await sync();
  setInterval(async () => {
    try {
      await sync();
      await report();
    } catch (e) {
      log('[loop]', e.message);
    }
  }, Math.max(5, INTERVAL / 1000) * 1000);

  const bye = () => {
    log('退出，关闭隧道监听…');
    for (const id of Array.from(entries.keys())) stopEntry(id);
    for (const k of Array.from(exits.keys())) stopExit(k);
    process.exit(0);
  };
  process.on('SIGINT', bye);
  process.on('SIGTERM', bye);
})();
