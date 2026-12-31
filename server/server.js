'use strict';
/* ============================================================
   NyanLike 转发面板 - 后端主程序（零依赖：Node 18+ 内置 http + node:sqlite）
   启动：node server/server.js   -> http://127.0.0.1:8080
   ============================================================ */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const PORT = Number(process.env.PORT || 8080);
const VERSION = '20261231b';
const GB = 1024 ** 3;
const DAY = 86400000;

const db = new DatabaseSync(path.join(DATA_DIR, 'panel.db'));
db.exec('PRAGMA journal_mode = WAL');

/* ---------------- schema ---------------- */
db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  group_id INTEGER DEFAULT 1,
  package_id INTEGER DEFAULT 0,
  expired_at INTEGER DEFAULT 0,
  traffic_total REAL DEFAULT 0,
  traffic_used REAL DEFAULT 0,
  max_rules INTEGER DEFAULT 3,
  speed_mbps REAL DEFAULT 0,
  balance REAL DEFAULT 0,
  note TEXT DEFAULT '',
  invite_code TEXT,
  invited_by INTEGER DEFAULT 0,
  created_at INTEGER,
  last_login_at INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS groups(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, sort INTEGER DEFAULT 0,
  multiplier REAL DEFAULT 1, max_rules INTEGER DEFAULT 3
);
CREATE TABLE IF NOT EXISTS packages(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, type TEXT DEFAULT 'month',
  group_id INTEGER DEFAULT 0, traffic_gb REAL DEFAULT 0, max_rules INTEGER DEFAULT 0,
  speed_mbps REAL DEFAULT 0,
  price REAL DEFAULT 0, days INTEGER DEFAULT 30, hidden INTEGER DEFAULT 0, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, package_id INTEGER,
  package_name TEXT, amount REAL DEFAULT 0, status TEXT DEFAULT 'paid', created_at INTEGER
);
CREATE TABLE IF NOT EXISTS redeem(
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, traffic_gb REAL DEFAULT 0,
  days INTEGER DEFAULT 0, balance REAL DEFAULT 0, used_by INTEGER DEFAULT 0,
  used_at INTEGER DEFAULT 0, created_at INTEGER, batch TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS device_groups(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, role TEXT DEFAULT 'in',
  port_range TEXT DEFAULT '10000-60000', multiplier REAL DEFAULT 1, note TEXT DEFAULT '',
  sort INTEGER DEFAULT 0, token TEXT
);
CREATE TABLE IF NOT EXISTS devices(
  id INTEGER PRIMARY KEY AUTOINCREMENT, group_id INTEGER, ip TEXT, name TEXT DEFAULT '',
  last_seen INTEGER DEFAULT 0, version TEXT DEFAULT '', os TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS rules(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, name TEXT DEFAULT '',
  group_id INTEGER, port INTEGER, target_addr TEXT, target_port INTEGER,
  protocol TEXT DEFAULT 'tcp', status TEXT DEFAULT 'active',
  raw_bytes REAL DEFAULT 0, used_bytes REAL DEFAULT 0, tag TEXT DEFAULT '',
  sort INTEGER DEFAULT 0, created_at INTEGER, note TEXT DEFAULT '',
  speed_mbps REAL DEFAULT 0, out_group_id INTEGER DEFAULT 0, relay_port INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS stat_day(
  day TEXT, user_id INTEGER, bytes REAL DEFAULT 0, PRIMARY KEY(day, user_id)
);
CREATE TABLE IF NOT EXISTS site(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS invites(
  id INTEGER PRIMARY KEY AUTOINCREMENT, inviter_id INTEGER, invitee_id INTEGER,
  reward REAL DEFAULT 0, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS sessions(
  token TEXT PRIMARY KEY, user_id INTEGER, created_at INTEGER, expires_at INTEGER
);
`);

/* 旧库平滑升级：按需补列 */
function ensureColumn(table, col, def) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
}
ensureColumn('users', 'speed_mbps', 'REAL DEFAULT 0');
ensureColumn('packages', 'speed_mbps', 'REAL DEFAULT 0');
ensureColumn('rules', 'speed_mbps', 'REAL DEFAULT 0');
ensureColumn('rules', 'out_group_id', 'INTEGER DEFAULT 0');
ensureColumn('rules', 'relay_port', 'INTEGER DEFAULT 0');

/* ---------------- helpers ---------------- */
const now = () => Date.now();
const fmtGB = (b) => `${(Number(b || 0) / GB).toFixed(2)} GiB`;
const hashPw = (pw) => crypto.scryptSync(String(pw), 'nyanlike-salt', 32).toString('hex');
const rnd = (n = 16) => crypto.randomBytes(n).toString('hex');
const genCode = () => 'NY' + crypto.randomBytes(6).toString('hex').toUpperCase();

function siteAll() {
  const rows = db.prepare('SELECT key, value FROM site').all();
  const o = {};
  for (const r of rows) {
    try { o[r.key] = JSON.parse(r.value); } catch { o[r.key] = r.value; }
  }
  return o;
}
function siteGet(k, dflt) {
  const r = db.prepare('SELECT value FROM site WHERE key = ?').get(k);
  if (!r) return dflt;
  try { return JSON.parse(r.value); } catch { return r.value; }
}
function siteSet(k, v) {
  db.prepare('INSERT INTO site(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    .run(k, JSON.stringify(v));
}

/* 计费流量换算：raw = 上行+下行 的原始字节；按站点模式和节点倍率折算 */
function trafficFactor(mult) {
  const mode = siteGet('traffic_mode', 'half');
  const f = mode === 'both' ? 1 : 0.5;
  return f * (Number(mult) || 1);
}

/* 出口设备 IP：取该组设备中最近上报的那台 */
function outDeviceIp(groupId) {
  const d = db.prepare('SELECT ip FROM devices WHERE group_id = ? ORDER BY last_seen DESC LIMIT 1').get(groupId);
  return d ? d.ip : '';
}

/* 规则实际限速：规则自身 > 用户 > 0(不限) */
function ruleSpeed(r, userSpeed) {
  return Number(r.speed_mbps || 0) || Number(userSpeed || 0) || 0;
}

/* ---------------- seed ---------------- */
function seed() {
  if (!db.prepare('SELECT 1 FROM site WHERE key = ?').get('init')) {
    siteSet('init', 1);
    siteSet('name', 'NyanLike 转发面板');
    siteSet('notice', '欢迎使用。单向计费：入口流量按 ×2、出口流量按 ×0.5 折算。');
    siteSet('allow_register', true);
    siteSet('invite_only', false);
    siteSet('min_recharge', 1);
    siteSet('traffic_mode', 'half'); // both | one_way | half
    siteSet('allow_lg', true);
    siteSet('allow_user_out', true);
    siteSet('version', VERSION);
  }
  if (!db.prepare('SELECT 1 FROM users WHERE role = ?').get('admin')) {
    db.prepare(`INSERT INTO users(username,password,role,group_id,expired_at,traffic_total,max_rules,balance,created_at)
      VALUES(?,?,?,?,?,?,?,?,?)`)
      .run('admin', hashPw('admin12345'), 'admin', 999, 253402300799000, 9999 * GB, 9999, 0, now());
  }
  if (!db.prepare('SELECT 1 FROM groups').get()) {
    db.prepare('INSERT INTO groups(name,sort,multiplier,max_rules) VALUES(?,?,?,?)').run('⚙️管理', 1, 1, 9999);
    db.prepare('INSERT INTO groups(name,sort,multiplier,max_rules) VALUES(?,?,?,?)').run('🎬普通转发', 2, 1, 5);
    db.prepare('INSERT INTO groups(name,sort,multiplier,max_rules) VALUES(?,?,?,?)').run('🎥直播专线', 3, 1, 2);
  }
  if (!db.prepare('SELECT 1 FROM packages').get()) {
    const ins = db.prepare(`INSERT INTO packages(name,type,group_id,traffic_gb,max_rules,price,days,hidden,sort)
      VALUES(?,?,?,?,?,?,?,?,?)`);
    ins.run('体验日卡 5G/1规则', 'day', 2, 5, 1, 3, 1, 0, 1);
    ins.run('普通月卡 100G/3规则', 'month', 2, 100, 3, 20, 30, 0, 2);
    ins.run('普通月卡 400G/6规则', 'month', 2, 400, 6, 25, 30, 0, 3);
    ins.run('直播专线 300G/2规则', 'month', 3, 300, 2, 388, 30, 0, 4);
    ins.run('直播专线 无限流量/2规则', 'month', 3, 9999, 2, 588, 30, 0, 5);
  }
  if (!db.prepare('SELECT 1 FROM device_groups').get()) {
    const ins = db.prepare(`INSERT INTO device_groups(name,role,port_range,multiplier,note,sort,token)
      VALUES(?,?,?,?,?,?,?)`);
    ins.run('🔥香港共享入口', 'in', '10000-60000', 2, '入口节点，可选直出', 1, rnd(12));
    ins.run('⭐香港定制①入口', 'in', '10000-60000', 2, '入口节点，可选直出', 2, rnd(12));
    ins.run('💎香港出口①', 'out', '10000-60000', 1, '出口节点，用于中转', 3, rnd(12));
  }
}
seed();

/* ---------------- http plumbing ---------------- */
function send(res, code, obj, headers) {
  const body = JSON.stringify(obj);
  res.writeHead(code, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  }, headers || {}));
  res.end(body);
}
function ok(res, data) { send(res, 200, { code: 0, data }); }
function fail(res, msg, code = 400) { send(res, code, { code: 1, message: String(msg) }); }

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.sh': 'text/plain; charset=utf-8', '.ico': 'image/x-icon',
};
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/web/index.html';
  const file = path.join(ROOT, rel.replace(/^\/+/, ''));
  if (!file.startsWith(ROOT)) return fail(res, 'forbidden', 403);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return fail(res, 'not found', 404);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let buf = '';
    req.on('data', (c) => {
      buf += c;
      if (buf.length > 2 * 1024 * 1024) { reject(new Error('body too large')); req.destroy(); }
    });
    req.on('end', () => {
      if (!buf) return resolve({});
      try { resolve(JSON.parse(buf)); } catch { resolve({}); }
    });
    req.on('error', reject);
  });
}

/* ---------------- auth ---------------- */
const SESSION_TTL = 7 * DAY;
function currentUser(req) {
  const h = req.headers.authorization || '';
  const tk = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!tk) return null;
  const s = db.prepare('SELECT * FROM sessions WHERE token = ?').get(tk);
  if (!s || s.expires_at < now()) return null;
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(s.user_id);
  return u || null;
}
function publicUser(u) {
  return {
    id: u.id, uid: u.id, username: u.username, role: u.role,
    group_id: u.group_id,
    group_name: (db.prepare('SELECT name FROM groups WHERE id = ?').get(u.group_id) || {}).name || '',
    package_id: u.package_id,
    package_name: (db.prepare('SELECT name FROM packages WHERE id = ?').get(u.package_id) || {}).name || '',
    expired_at: u.expired_at, traffic_total: u.traffic_total, traffic_used: u.traffic_used,
    max_rules: u.max_rules, balance: u.balance, note: u.note,
    speed_mbps: u.speed_mbps || 0,
    invite_code: u.invite_code, invited_by: u.invited_by,
    created_at: u.created_at, last_login_at: u.last_login_at,
  };
}

/* ---------------- domain logic ---------------- */
function ruleCount(userId) {
  return db.prepare('SELECT COUNT(*) c FROM rules WHERE user_id = ?').get(userId).c;
}
function userExpired(u) { return u.expired_at > 0 && u.expired_at < now(); }
function trafficExceeded(u) { return u.traffic_total > 0 && u.traffic_used >= u.traffic_total; }

const BANNED_PORTS = [22, 23, 25, 53, 80, 443, 3306, 6379, 8080];

/* 端口随机分配（与 nyaa 一致：新建规则时在端口范围内随机挑一个未占用的，不做连续递增） */
function allocatePort(group, excludeId) {
  const range = String(group.port_range || '10000-60000').split('-');
  const lo = Math.max(1, Number(range[0]) || 10000);
  const hi = Math.min(65535, Number(range[1]) || 60000);
  const span = Math.max(0, hi - lo);
  const taken = new Set();
  const rows = db.prepare(`SELECT id, port, relay_port FROM rules
    WHERE (group_id = ? OR out_group_id = ?) AND id != ?`).all(group.id, group.id, excludeId || 0);
  for (const r of rows) {
    if (r.port) taken.add(r.port);
    if (r.relay_port) taken.add(r.relay_port);
  }
  const pick = () => (span > 0 ? lo + Math.floor(Math.random() * (span + 1)) : lo);
  for (let i = 0; i < 500; i++) {
    const p = pick();
    if (taken.has(p) || BANNED_PORTS.includes(p)) continue;
    return p;
  }
  /* 端口段几乎用满时，退回线性扫描兜底 */
  for (let p = lo; p <= hi; p++) {
    if (taken.has(p) || BANNED_PORTS.includes(p)) continue;
    return p;
  }
  return 0;
}

function applyPackage(u, pkg) {
  // 叠加套餐：流量、时长、用户组、规则数、限速
  const base = Math.max(u.expired_at || 0, now());
  let expired = base;
  if (pkg.days > 0) expired = base + pkg.days * DAY;
  const trafficTotal = pkg.traffic_gb > 0 ? pkg.traffic_gb * GB : u.traffic_total;
  const group = pkg.group_id || u.group_id;
  const maxRules = pkg.max_rules > 0 ? pkg.max_rules : u.max_rules;
  const speed = Number(pkg.speed_mbps || 0) > 0 ? Number(pkg.speed_mbps) : u.speed_mbps;
  db.prepare('UPDATE users SET expired_at=?, traffic_total=?, group_id=?, max_rules=?, speed_mbps=?, package_id=? WHERE id=?')
    .run(expired, trafficTotal, group, maxRules, speed, pkg.id, u.id);
  db.prepare('UPDATE rules SET status = ? WHERE user_id = ? AND status = ?').run('active', u.id, 'expired');
}

/* ---------------- 路由注册表 ---------------- */
const routes = [];
const upgradeRoutes = [];
const on = (method, pattern, fn, opt = {}) => routes.push({ method, pattern, fn, opt });
/* WebSocket（ws://）升级入口注册表，节点状态页实时推送用 */
const onUpgrade = (pathname, fn) => upgradeRoutes.push({ pathname, fn });

/* 把内部能力交给拆出去的管理端/节点端路由模块 */
const api = {
  db, on, ok, fail, siteGet, siteSet, siteAll, publicUser, now, rnd,
  hashPw, fmtGB, trafficFactor, outDeviceIp, ruleSpeed, allocatePort, GB, DAY,
  PORT, VERSION, genCode, ruleCount, userExpired, trafficExceeded, onUpgrade,
};

require('./admin-routes')(api);
require('./agent-routes')(api);
/* 规则诊断（面板下发 → 节点真实 TCP connect → 回收） */
require('./diag-routes')(api);
/* 节点状态页 WebSocket 实时推送（需在 monitor-routes 之后，用到 api.monitorBuild） */
require('./ws-routes')(api);

/* ---------------- dispatcher ---------------- */
function matchRoute(r, method, pathname) {
  if (r.method !== method) return null;
  const pp = r.pattern.split('/');
  const ap = pathname.split('/');
  if (pp.length !== ap.length) return null;
  const params = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(ap[i]);
    else if (pp[i] !== ap[i]) return null;
  }
  return params;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const pathname = url.pathname;
  if (pathname.startsWith('/api/')) {
    const method = req.method === 'HEAD' ? 'GET' : req.method;
    let params = null, route = null;
    for (const r of routes) {
      const p = matchRoute(r, method, pathname);
      if (p) { route = r; params = p; break; }
    }
    if (!route) return fail(res, '接口不存在', 404);
    let body = {};
    if (method === 'POST' || method === 'PUT' || method === 'DELETE') body = await readBody(req);
    const ctx = {
      req, res, params, body,
      query: Object.fromEntries(url.searchParams.entries()),
      user: currentUser(req),
    };
    try {
      const ret = route.fn(ctx);
      if (ret && typeof ret.then === 'function') await ret;
    } catch (e) {
      console.error('[api]', pathname, e);
      if (!res.headersSent) fail(res, '服务器内部错误: ' + e.message, 500);
    }
    return;
  }
  serveStatic(req, res, pathname);
});

/* 定时清理过期会话 */
setInterval(() => {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now());
}, 3600 * 1000);

/* WebSocket 升级：节点状态页实时推送（ws://host/api/v1/ws/monitor?token=xxx） */
server.on('upgrade', (req, socket) => {
  let pathname = '';
  try { pathname = new URL(req.url, 'http://x').pathname; } catch (e) {}
  const h = upgradeRoutes.find((r) => r.pathname === pathname);
  if (!h) {
    socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    try { socket.destroy(); } catch (e) {}
    return;
  }
  try { h.fn(req, socket); } catch (e) {
    console.error('[ws]', pathname, e.message);
    try { socket.destroy(); } catch (e2) {}
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`NyanLike 转发面板已启动: http://127.0.0.1:${PORT}`);
  console.log('默认管理员: admin / admin12345 （首次登录后请改密码）');
});
