#!/usr/bin/env node
'use strict';
/* ============================================================
   NyanLike 节点 Agent（支持 A+B 双机隧道 + 按规则/账号限速）
   在入口/出口服务器上运行：拉取规则 -> 下发 iptables + tc -> 上报流量

   用法:
     node agent.js --server http://panel:8080 --token xxxx
     node agent.js ... --dry-run     只打印命令（Windows 调试）
     node agent.js ... --simulate    不走 iptables，模拟流量（本地演示）
   ============================================================ */

const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const os = require('node:os');
const fs = require('node:fs');
const { execSync } = require('node:child_process');

const argv = process.argv.slice(2);
function arg(name, dflt) {
  const i = argv.findIndex((a) => a === '--' + name);
  if (i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--')) return argv[i + 1];
  return argv.includes('--' + name) ? true : dflt;
}
const SERVER = String(arg('server', process.env.PANEL_SERVER || '')).replace(/\/+$/, '');
const TOKEN = String(arg('token', process.env.PANEL_TOKEN || ''));
const INTERVAL = Number(arg('interval', 15)) * 1000;
const DRY = !!arg('dry-run', false) || process.platform === 'win32';
const SIMULATE = !!arg('simulate', false);
const VERSION = 'agent-20270102b';

if (!SERVER || !TOKEN) {
  console.error('缺少参数：--server http://面板地址 --token 设备组密钥');
  process.exit(1);
}

/* ---------------- HTTP ---------------- */
function req(method, p, body, timeoutMs) {
  return new Promise((resolve, reject) => {
    const u = new URL(SERVER + p);
    const lib = u.protocol === 'https:' ? https : http;
    const data = body ? JSON.stringify(body) : null;
    const r = lib.request(u, {
      method,
      headers: Object.assign({ 'Content-Type': 'application/json' }, data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
      timeout: Number(timeoutMs) || 15000,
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

/* ---------------- 系统命令 ---------------- */
function run(cmd) {
  if (DRY) {
    console.log('[dry]', cmd);
    return { ok: true, out: '' };
  }
  try {
    return { ok: true, out: execSync(cmd, { stdio: ['ignore', 'pipe', 'pipe'] }).toString() };
  } catch (e) {
    return { ok: false, out: (e.stdout || '').toString() };
  }
}
function has(cmd) {
  // 仅用于「存在即跳过」的判断
  return run(cmd + ' >/dev/null 2>&1').ok;
}

const detectIface = () => {
  if (process.platform !== 'linux') return 'eth0';
  try { return execSync("ip route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i==\"dev\") print $(i+1)}'").toString().trim() || 'eth0'; }
  catch { return 'eth0'; }
};
const IFACE = detectIface();

const CH = (id) => 'NYF_' + id;   // 入口规则链（计数）
const RH = (id) => 'NYR_' + id;   // 出口中转链
/* 限速用 htb 类号，偏移 100 避开 default 类 */
const CID = (id) => 100 + Number(id);
const DEF_CLASS = 9999;

function ensureGlobal() {
  if (process.platform === 'linux') {
    run('sysctl -w net.ipv4.ip_forward=1');
    if (!has(`iptables -t nat -C POSTROUTING -o ${IFACE} -j MASQUERADE`)) {
      run(`iptables -t nat -A POSTROUTING -o ${IFACE} -j MASQUERADE`);
    }
  }
  /* 连接标记：PREROUTING 先还原，POSTROUTING 再还原，供 tc fw 过滤使用 */
  if (!has('iptables -t mangle -C PREROUTING -j CONNMARK --restore-mark')) {
    run('iptables -t mangle -I PREROUTING 1 -j CONNMARK --restore-mark');
  }
  if (!has('iptables -t mangle -C POSTROUTING -j CONNMARK --restore-mark')) {
    run('iptables -t mangle -A POSTROUTING -j CONNMARK --restore-mark');
  }
  /* htb 根队列：必须有 default 类，否则未分类流量会被丢弃（会断开 SSH！） */
  const q = run(`tc qdisc show dev ${IFACE}`);
  if (!DRY && !/htb/.test(q.out)) {
    run(`tc qdisc add dev ${IFACE} root handle 1: htb default ${DEF_CLASS}`);
  } else if (DRY) {
    run(`tc qdisc add dev ${IFACE} root handle 1: htb default ${DEF_CLASS}`);
  }
  if (DRY || !has(`tc class show dev ${IFACE} | grep -q '1:${DEF_CLASS}'`)) {
    run(`tc class replace dev ${IFACE} parent 1: classid 1:${DEF_CLASS} htb rate 10000mbit ceil 10000mbit burst 1m`);
  }
}

/* ---------------- 入口规则 ---------------- */
function applyEntry(r) {
  const ch = CH(r.id);
  const proto = r.protocol === 'both' ? 'tcp' : r.protocol;
  const proto2 = r.protocol === 'both';
  const target = `${r.target_addr}:${r.target_port}`;

  run(`iptables -t nat -N ${ch}`);
  run(`iptables -t nat -F ${ch}`);
  run(`iptables -t nat -A ${ch} -p ${proto} -j DNAT --to-destination ${target}`);
  if (proto2) run(`iptables -t nat -A ${ch} -p udp -j DNAT --to-destination ${target}`);
  for (const p of proto2 ? ['tcp', 'udp'] : [proto]) {
    if (!has(`iptables -t nat -C PREROUTING -p ${p} --dport ${r.port} -j ${ch}`)) {
      run(`iptables -t nat -I PREROUTING 1 -p ${p} --dport ${r.port} -j ${ch}`);
    }
    /* 标记写到连接上（追加到 restore-mark 之后生效） */
    if (!has(`iptables -t mangle -C PREROUTING -p ${p} --dport ${r.port} -j CONNMARK --set-mark 0x${r.id}`)) {
      run(`iptables -t mangle -A PREROUTING -p ${p} --dport ${r.port} -j CONNMARK --set-mark 0x${r.id}`);
    }
  }

  /* filter：放行 + 计数（conntrack 按原始目的端口统计双向字节） */
  run(`iptables -N ${ch}`);
  run(`iptables -F ${ch}`);
  run(`iptables -A ${ch} -m conntrack --ctorigdstport ${r.port} -j ACCEPT`);
  if (!has(`iptables -C FORWARD -j ${ch}`)) run(`iptables -I FORWARD 1 -j ${ch}`);

  /* 限速：htb 类 + fw 过滤 */
  if (r.speed > 0) {
    if (!has(`tc class show dev ${IFACE} | grep -q '1:${CID(r.id)}'`)) {
      run(`tc class add dev ${IFACE} parent 1: classid 1:${CID(r.id)} htb rate ${r.speed}mbit ceil ${r.speed}mbit burst 32k`);
    }
    if (!has(`tc filter show dev ${IFACE} parent 1: | grep -q '1:${CID(r.id)}'`)) {
      run(`tc filter add dev ${IFACE} parent 1: protocol all handle ${r.id} fw classid 1:${CID(r.id)}`);
    }
  }
}

/* ---------------- 出口中转 ---------------- */
function applyRelay(r) {
  const ch = RH(r.id);
  const proto = r.protocol === 'both' ? 'tcp' : r.protocol;
  const target = `${r.target_addr}:${r.target_port}`;
  run(`iptables -t nat -N ${ch}`);
  run(`iptables -t nat -F ${ch}`);
  run(`iptables -t nat -A ${ch} -p ${proto} -j DNAT --to-destination ${target}`);
  if (r.protocol === 'both') run(`iptables -t nat -A ${ch} -p udp -j DNAT --to-destination ${target}`);
  for (const p of r.protocol === 'both' ? ['tcp', 'udp'] : [proto]) {
    if (!has(`iptables -t nat -C PREROUTING -p ${p} --dport ${r.port} -j ${ch}`)) {
      run(`iptables -t nat -I PREROUTING 1 -p ${p} --dport ${r.port} -j ${ch}`);
    }
  }
  run(`iptables -N ${ch}`);
  run(`iptables -F ${ch}`);
  run(`iptables -A ${ch} -j ACCEPT`);
  if (!has(`iptables -C FORWARD -j ${ch}`)) run(`iptables -I FORWARD 1 -j ${ch}`);
}

/* ---------------- 清理 ---------------- */
function removeRule(id, port, kind) {
  const ch = kind === 'relay' ? RH(id) : CH(id);
  for (const p of ['tcp', 'udp']) {
    run(`iptables -t nat -D PREROUTING -p ${p} --dport ${port} -j ${ch}`);
    run(`iptables -t mangle -D PREROUTING -p ${p} --dport ${port} -j CONNMARK --set-mark 0x${id}`);
  }
  run(`iptables -D FORWARD -j ${ch}`);
  run(`iptables -t nat -F ${ch}`);
  run(`iptables -t nat -X ${ch}`);
  run(`iptables -F ${ch}`);
  run(`iptables -X ${ch}`);
  run(`tc filter del dev ${IFACE} parent 1: handle ${id}`);
  run(`tc class del dev ${IFACE} classid 1:${CID(id)}`);
}

function readBytes(id) {
  if (DRY && !SIMULATE) return 0;
  const out = run(`iptables -v -x -n -L ${CH(id)}`).out;
  let bytes = 0;
  for (const l of out.split('\n')) {
    const m = l.trim().match(/^\s*(\d+)\s+(\d+)/);
    if (m) bytes = Math.max(bytes, Number(m[1]));
  }
  return bytes;
}

/* 节点地区（国家码）：agent 侧查询一次，缓存 6 小时 */
const geo = { region4: '', region6: '', at: 0 };
function getJson(url, timeout = 5000) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (!done) { done = true; resolve(v); } };
    try {
      const u = new URL(url);
      const lib = u.protocol === 'https:' ? https : http;
      const req = lib.get(u, { timeout }, (res) => {
        let buf = '';
        res.on('data', (c) => (buf += c));
        res.on('end', () => { try { fin(JSON.parse(buf)); } catch (e) { fin(null); } });
      });
      req.on('error', () => fin(null));
      req.on('timeout', () => { req.destroy(); fin(null); });
    } catch (e) { fin(null); }
  });
}
async function refreshGeo(ip4, ip6) {
  if (ip4) {
    const j = await getJson(`http://ip-api.com/json/${encodeURIComponent(ip4)}?fields=status,countryCode`);
    if (j && j.status === 'success' && j.countryCode) geo.region4 = j.countryCode;
  }
  if (ip6) {
    const j = await getJson(`http://ip-api.com/json/${encodeURIComponent(ip6)}?fields=status,countryCode`);
    if (j && j.status === 'success' && j.countryCode) geo.region6 = j.countryCode;
  }
  geo.at = Date.now();
}

const ipCache = { ip4: '', ip6: '', at: 0 };
function refreshIps() {
  const nowMs = Date.now();
  if (nowMs - ipCache.at < 5 * 60 * 1000 && ipCache.ip4) return;
  ipCache.ip4 = primaryIp(4);
  ipCache.ip6 = primaryIp(6);
  ipCache.at = nowMs;
  if (nowMs - geo.at > 6 * 3600 * 1000) refreshGeo(ipCache.ip4, ipCache.ip6).catch(() => {});
}

/* ---------------- 监控指标 ---------------- */
let lastCpuSample = null;
function cpuPct() {
  try {
    const line = fs.readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number);
    const idle = (line[3] || 0) + (line[4] || 0);
    const total = line.reduce((a, b) => a + (b || 0), 0);
    const prev = lastCpuSample;
    lastCpuSample = { idle, total };
    if (!prev) return 0;
    const dt = total - prev.total;
    if (dt <= 0) return 0;
    return Math.max(0, Math.min(100, (1 - (idle - prev.idle) / dt) * 100));
  } catch (e) { return 0; }
}
function memPct() {
  try {
    const txt = fs.readFileSync('/proc/meminfo', 'utf8');
    const total = Number((txt.match(/MemTotal:\s+(\d+)/) || [])[1] || 0);
    const avail = Number((txt.match(/MemAvailable:\s+(\d+)/) || [])[1] || 0);
    if (!total || !avail) return 0;
    return Math.max(0, Math.min(100, ((total - avail) / total) * 100));
  } catch (e) { return 0; }
}
function diskPct() {
  try {
    if (typeof fs.statfsSync !== 'function') return 0;
    const st = fs.statfsSync('/');
    const total = Number(st.blocks || 0);
    const avail = Number(st.bavail || 0);
    if (!total) return 0;
    return Math.max(0, Math.min(100, ((total - avail) / total) * 100));
  } catch (e) { return 0; }
}
function primaryIp(v) {
  if (process.platform !== 'linux' || DRY) return '';
  try {
    return execSync(`ip -${v} -o addr show scope global 2>/dev/null | awk '{print $4}' | cut -d/ -f1 | head -n1`)
      .toString().trim();
  } catch (e) { return ''; }
}
function netBytes() {
  if (process.platform !== 'linux') return { up: 0, down: 0 };
  try {
    for (const line of fs.readFileSync('/proc/net/dev', 'utf8').split('\n')) {
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      if (line.slice(0, idx).trim() !== IFACE) continue;
      const f = line.slice(idx + 1).trim().split(/\s+/).map(Number);
      return { down: f[0] || 0, up: f[8] || 0 };
    }
  } catch (e) {}
  return { up: 0, down: 0 };
}
function collectMetrics() {
  const net = netBytes();
  return {
    cpu: cpuPct(), mem: memPct(), disk: diskPct(), uptime: Math.round(os.uptime()),
    ip4: ipCache.ip4, ip6: ipCache.ip6,
    region4: geo.region4, region6: geo.region6,
    net_up: net.up, net_down: net.down,
    version: VERSION, os: os.platform(),
  };
}

/* ---------------- 诊断：真实 TCP connect（与 nyan 一致，节点侧实测） ---------------- */
function pingOnce(addr, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const s = String(addr || '').trim();
    const i = s.lastIndexOf(':');
    if (i <= 0) return resolve({ addr: s, ok: false, ms: -1, err: '地址无效' });
    const host = s.slice(0, i).replace(/^\[|\]$/g, '');
    const port = Number(s.slice(i + 1));
    if (!host || !port) return resolve({ addr: s, ok: false, ms: -1, err: '地址无效' });
    const t0 = Date.now();
    let done = false;
    const sock = new net.Socket();
    const fin = (okFlag, err) => {
      if (done) return;
      done = true;
      const ms = Date.now() - t0;
      try { sock.destroy(); } catch (e) {}
      resolve({ addr: s, ok: okFlag, ms: okFlag ? ms : -1, err: okFlag ? '' : String(err || '') });
    };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => fin(true));
    sock.once('timeout', () => fin(false, '超时'));
    sock.once('error', (e) => fin(false, (e && (e.code || e.message)) || '连接失败'));
    try { sock.connect(port, host); } catch (e) { fin(false, e.message); }
  });
}

/* 诊断耗时：同一目标连测 3 次取最小值。
   单次 TCP connect 会被 SYN 重传、内核队列、瞬时拥塞抬高（同一个同机房目标能一次 2ms、
   一次 159ms），取最小值才能像 nyan 那样给出稳定数值；连接失败（refused / 超时）不重试，
   避免白等几个超时周期。 */
async function tcpPing(addr, timeoutMs = 3000) {
  let best = null;
  for (let i = 0; i < 3; i++) {
    const r = await pingOnce(addr, timeoutMs);
    if (!r.ok) { if (!best) best = r; break; }
    if (!best || r.ms < best.ms) best = r;
  }
  return best || { addr: String(addr || ''), ok: false, ms: -1, err: '未执行' };
}

async function runDiagTask(task) {
  const targets = Array.isArray(task.targets) ? task.targets : [];
  const queue = targets.slice();
  const out = [];
  const workerCount = Math.max(1, Math.min(8, queue.length));
  await Promise.all(Array.from({ length: workerCount }, async () => {
    for (;;) {
      const a = queue.shift();
      if (a === undefined) return;
      out.push(await tcpPing(a));
    }
  }));
  const byAddr = new Map(out.map((r) => [r.addr, r]));
  return targets.map((a) => byAddr.get(a) || { addr: a, ok: false, ms: -1, err: '未执行' });
}

/* 长轮询领任务：面板有诊断需求时立即返回，否则最多挂 wait 秒 */
async function taskLoop() {
  for (;;) {
    try {
      const d = await req('GET', `/api/v1/agent/task?token=${encodeURIComponent(TOKEN)}&wait=20`, null, 30000);
      if (d && d.task) {
        const results = await runDiagTask(d.task);
        await req('POST', '/api/v1/agent/diag', { token: TOKEN, task_id: d.task.id, results });
        console.log(`[diag] 任务 #${d.task.id} ${d.task.kind}: `
          + results.map((r) => `${r.addr}=${r.ok ? r.ms + 'ms' : (r.err || 'fail')}`).join(' '));
      }
    } catch (e) {
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

/* ---------------- 主循环 ---------------- */
const applied = new Map();  // id -> {port, speed, kind}
const relays = new Map();
const simBytes = {};
let globalReady = false;

async function sync() {
  const cfg = await req('GET', `/api/v1/agent/config?token=${encodeURIComponent(TOKEN)}`);
  if (!globalReady) { ensureGlobal(); globalReady = true; }

  /* 入口规则 */
  const want = new Map(cfg.rules.map((r) => [Number(r.id), r]));
  for (const [id, info] of Array.from(applied)) {
    if (!want.has(id)) { removeRule(id, info.port, 'entry'); applied.delete(id); }
  }
  for (const [id, r] of want) {
    const prev = applied.get(id);
    if (!prev || prev.port !== r.port || prev.target !== `${r.target_addr}:${r.target_port}` || prev.speed !== r.speed) {
      if (prev) removeRule(id, prev.port, 'entry');
      applyEntry(r);
      applied.set(id, { port: r.port, target: `${r.target_addr}:${r.target_port}`, speed: r.speed });
      console.log(`[entry] #${id} :${r.port} -> ${r.target_addr}:${r.target_port}${r.speed ? `  限速 ${r.speed}Mbps` : ''}${r.tunnel ? '  (隧道)' : ''}`);
    }
  }

  /* 出口中转 */
  const wantR = new Map((cfg.relays || []).map((r) => [Number(r.id), r]));
  for (const [id, info] of Array.from(relays)) {
    if (!wantR.has(id)) { removeRule(id, info.port, 'relay'); relays.delete(id); }
  }
  for (const [id, r] of wantR) {
    const prev = relays.get(id);
    if (!prev || prev.port !== r.port || prev.target !== `${r.target_addr}:${r.target_port}`) {
      if (prev) removeRule(id, prev.port, 'relay');
      applyRelay(r);
      relays.set(id, { port: r.port, target: `${r.target_addr}:${r.target_port}` });
      console.log(`[relay] #${id} :${r.port} -> ${r.target_addr}:${r.target_port}`);
    }
  }

  if ((cfg.pending || []).length) {
    console.warn('[pending] 未下发:', cfg.pending.map((x) => `#${x.id} ${x.reason}`).join(', '));
  }
  return cfg;
}

async function report() {
  const stats = {};
  for (const id of applied.keys()) {
    if (SIMULATE) {
      simBytes[id] = (simBytes[id] || 0) + Math.floor(Math.random() * 900 + 100);
      stats[id] = { total: simBytes[id] };
    } else {
      stats[id] = { total: readBytes(id) };
    }
  }
  if (Object.keys(stats).length === 0) return;
  await req('POST', '/api/v1/agent/report', { token: TOKEN, stats });
}

(async function main() {
  console.log(`NyanLike Agent ${VERSION}  系统=${os.platform()}  面板=${SERVER}  网卡=${IFACE}`);
  const hello = await req('POST', '/api/v1/agent/hello', { token: TOKEN, version: VERSION, os: os.platform() });
  console.log(`[hello] 设备组: ${hello.group.name}  类型: ${hello.group.role}  倍率: ${hello.group.multiplier}`);
  await sync();
  refreshIps();
  /* 诊断任务通道（真实 TCP connect 回传耗时），与上报循环并行 */
  taskLoop().catch((e) => console.error('[task]', e.message));
  let tick = 0;
  let lastVer = '';
  const syncEvery = Math.max(1, Math.round(30000 / INTERVAL));
  const loop = setInterval(async () => {
    try {
      tick++;
      /* 每次循环只问一个「规则版本号」（一百多字节），变了才拉 75KB 的全量 config，
         这样面板上新建/改目标/删除规则，2~3 秒内就在本机生效；syncEvery 是给
         没有 config_ver 接口的旧面板留的兜底（30 秒一次）。 */
      let ver = '';
      try {
        const vd = await req('GET', `/api/v1/agent/config_ver?token=${encodeURIComponent(TOKEN)}`);
        ver = String((vd && vd.ver) || '');
      } catch (e) { ver = ''; }
      if (ver && ver !== lastVer) {
        lastVer = ver;
        await sync();
      } else if (tick % syncEvery === 0) {
        await sync();
      }
      await report();
      refreshIps();
      await req('POST', '/api/v1/agent/heartbeat', { token: TOKEN, metrics: collectMetrics() }).catch(() => {});
    } catch (e) {
      console.error('[loop]', e.message);
    }
  }, INTERVAL);
  process.on('SIGINT', () => {
    console.log('退出，清理转发规则…');
    clearInterval(loop);
    for (const [id, info] of applied) removeRule(id, info.port, 'entry');
    for (const [id, info] of relays) removeRule(id, info.port, 'relay');
    process.exit(0);
  });
})();
