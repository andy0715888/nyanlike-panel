#!/usr/bin/env node
'use strict';
/* ============================================================
   nyaa → NyanLike 数据同步（一次性迁移，可重复跑）
   通过 nyaa 面板 API 拉取：用户组 / 设备组 / 套餐 / 用户 / 转发规则，
   映射写入本面板的 SQLite（默认 server/data/panel.db）。

   用法：
     node tools/import-nyaa.js --nyaa https://www.nbjxpass.top --user admin --pass ***
     node tools/import-nyaa.js ... --apply                 # 真正写入
     node tools/import-nyaa.js ... --apply --fresh         # 先清空再写入
     node tools/import-nyaa.js ... --apply --db /opt/nyanlike-panel/server/data/panel.db

   说明：
   - 默认 dry-run，只打印统计，不碰数据库
   - 端口严格保留（listen_port -> port），同一入口组重复端口会跳过并报告
   - nyaa 密码是它们的加密方式，无法解密；迁移后的用户密码统一设为 --default-password
   - 管理员账号密码设为 --admin-password，避免把自己锁在门外
   ============================================================ */

const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const argv = process.argv.slice(2);
function arg(name, dflt) {
  const i = argv.findIndex((a) => a === '--' + name);
  if (i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--')) return argv[i + 1];
  return argv.includes('--' + name) ? true : dflt;
}

const NYAA = String(arg('nyaa', 'https://www.nbjxpass.top')).replace(/\/+$/, '');
const USER = String(arg('user', 'admin'));
const PASS = String(arg('pass', ''));
const DB = String(arg('db', path.resolve(__dirname, '..', 'server', 'data', 'panel.db')));
const APPLY = !!arg('apply', false);
const FRESH = !!arg('fresh', false);
const DEFAULT_PW = String(arg('default-password', 'nyanlike123'));
const ADMIN_PW = String(arg('admin-password', 'admin12345'));
const ONLY = String(arg('only', '') || '');

if (!PASS) {
  console.error('缺少 --pass（nyaa 管理员密码）');
  process.exit(1);
}

const GB = 1024 ** 3;
const log = (...a) => console.log(...a);
const hashPw = (pw) => crypto.scryptSync(String(pw), 'nyanlike-salt', 32).toString('hex');
/* nyaa 的 speed_limit 单位是 bytes/s，面板用 Mbps */
const toMbps = (v) => Math.round((Number(v || 0) / 125000) * 100) / 100;
/* nyaa 的 expire 一律是秒（含 253392451749 这种“永久”值），>1e12 的才当毫秒处理 */
const toMs = (v) => { const n = Number(v || 0); if (!n) return 0; return n > 1e12 ? Math.round(n) : n * 1000; };
const parseCfg = (s) => { try { return JSON.parse(s || '{}'); } catch (e) { return {}; } };
const parseTime = (s) => {
  if (!s) return Date.now();
  const t = Date.parse(String(s).replace(' CST', '+08:00').replace(' ', 'T'));
  return Number.isFinite(t) ? t : Date.now();
};

async function api(tk, p, method, body) {
  const res = await fetch(NYAA + p, {
    method: method || 'GET',
    headers: Object.assign({ Authorization: tk || '' }, body ? { 'Content-Type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined,
  });
  const txt = await res.text();
  let j;
  try { j = JSON.parse(txt); } catch (e) { throw new Error(p + ' 返回非 JSON: ' + txt.slice(0, 120)); }
  if (j.code !== 0) throw new Error(p + ' -> ' + (j.msg || j.message || res.status));
  return j.data;
}

async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let idx = 0;
  const workers = new Array(Math.min(limit, list.length)).fill(0).map(async () => {
    for (;;) {
      const i = idx++;
      if (i >= list.length) return;
      out[i] = await fn(list[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

const roleOf = (type, cfg) => {
  const t = String(type || '');
  if (/ChainOutbound/.test(t)) return 'chain';
  if (/Outbound/.test(t)) return 'out';
  if (/AgentOnly/.test(t)) return 'monitor';
  if (Number(cfg.direct_policy) === 2) return 'in_direct';
  return 'in';
};
const policyOf = (v) => (Number(v) === 2 ? 'force' : Number(v) === 1 ? 'optional' : 'no');
const statusOf = (s) => (/Normal/.test(String(s || '')) ? 'active' : 'disabled');

(async function main() {
  log(`[1/6] 登录 nyaa: ${NYAA}`);
  const tk = await api('', '/api/v1/auth/login', 'POST', { username: USER, password: PASS });
  log('      token ok');

  log('[2/6] 拉用户组 / 设备组 / 套餐 / 用户');
  const [ugroups, dgroups, plans, users] = await Promise.all([
    api(tk, '/api/v1/admin/usergroup'),
    api(tk, '/api/v1/admin/devicegroup'),
    api(tk, '/api/v1/admin/shop/plan'),
    api(tk, '/api/v1/admin/user/info'),
  ]);
  log(`      用户组 ${ugroups.length} / 设备组 ${dgroups.length} / 套餐 ${plans.length} / 用户 ${users.length}`);

  log('[3/6] 拉每个用户的转发规则（并发 8）');
  let done = 0;
  const fwdAll = [];
  await mapLimit(users, 8, async (u) => {
    try {
      const list = await api(tk, `/api/v1/admin/user/${u.id}/forward`);
      if (Array.isArray(list)) fwdAll.push(...list);
    } catch (e) { log(`      ! user ${u.id} 规则拉取失败: ${e.message}`); }
    done++;
    if (done % 50 === 0) log(`      进度 ${done}/${users.length}, 已收规则 ${fwdAll.length}`);
  });
  log(`      共 ${fwdAll.length} 条规则`);

  log('[4/6] 映射到本地结构');
  const mappedGroups = ugroups.map((g) => ({
    id: g.id, name: String(g.name || ''), sort: Number(g.show_order || 0), multiplier: 1, max_rules: 3,
  }));
  const mappedDev = dgroups.map((g) => {
    const cfg = parseCfg(g.config);
    return {
      id: g.id, name: String(g.name || ''), role: roleOf(g.type, cfg),
      port_range: String(g.port_range || '10000-60000'),
      multiplier: Number(g.ratio || 0) || 1,
      note: String(g.config || ''),
      sort: Number(g.show_order || g.display_num || 0),
      token: String(g.token || ''),
      protocol: String(cfg.protocol || 'none'),
      tunnel_sni: String(cfg.sni || cfg.tunnel_sni || ''),
      tunnel_port: Number(cfg.tunnel_port || 0) || 0,
      connect_addr: String(g.connect_host || ''),
      restrict_out: String(g.allowed_out || ''),
      user_groups: String(g.enable_for_gid || ''),
      direct_policy: policyOf(cfg.direct_policy),
      hide_probe: g.hide_status ? 'non_admin' : 'none',
      udp_smart: cfg.udp_smart_bind === false ? 0 : 1,
    };
  });
  const mappedPkg = plans.map((p) => ({
    id: p.id, name: String(p.name || ''), type: /Day/.test(String(p.type || '')) ? 'day' : 'month',
    group_id: Number(p.group_id || 0),
    traffic_gb: Number(p.traffic || 0) / GB, max_rules: Number(p.max_rules || 0),
    speed_mbps: toMbps(p.speed_limit), price: Number(p.price || 0),
    days: /Day/.test(String(p.type || '')) ? 1 : 30,
    hidden: p.hide ? 1 : 0, sort: Number(p.show_order || 0),
  }));
  const mappedUsers = users.map((u) => ({
    id: u.id, username: String(u.username || ''),
    role: u.admin ? 'admin' : 'user',
    group_id: Number(u.group_id || 0),
    package_id: Number(u.plan_id || 0),
    expired_at: toMs(u.expire),
    traffic_total: Number(u.traffic_enable || 0), traffic_used: Number(u.traffic_used || 0),
    max_rules: Number(u.max_rules || 0), speed_mbps: toMbps(u.speed_limit),
    balance: Number(u.balance || 0), invite_code: String(u.invite_code || ''),
    created_at: Date.now(),
  }));

  const portSeen = new Set();
  const dupPorts = [];
  const mappedRules = [];
  for (const r of fwdAll) {
    const cfg = parseCfg(r.config);
    const dests = Array.isArray(cfg.dest) ? cfg.dest : [];
    const first = String(dests[0] || '');
    const i = first.lastIndexOf(':');
    const addr = i > 0 ? first.slice(0, i) : first;
    const port = i > 0 ? Number(first.slice(i + 1)) : 0;
    const gk = `${r.device_group_in}:${r.listen_port}`;
    if (portSeen.has(gk)) { dupPorts.push(`${gk} #${r.id}`); continue; }
    portSeen.add(gk);
    mappedRules.push({
      id: r.id, user_id: Number(r.uid || 0), name: String(r.name || ''),
      group_id: Number(r.device_group_in || 0), port: Number(r.listen_port || 0),
      target_addr: addr, target_port: port, protocol: 'tcp',
      status: statusOf(r.status),
      used_bytes: Number(r.traffic_used || 0), raw_bytes: Number(r.traffic_used || 0),
      speed_mbps: toMbps(cfg.speed_limit),
      out_group_id: Number(r.device_group_out || 0), relay_port: 0,
      note: dests.length > 1 ? '其他目标: ' + dests.slice(1).join(', ') : '',
      created_at: parseTime(r.display_updated_at), sort: 0,
    });
  }

  log('[5/6] 统计');
  log(`      用户组 ${mappedGroups.length}`);
  log(`      设备组 ${mappedDev.length}（入口 ${mappedDev.filter((g) => /^in/.test(g.role)).length} / 出口 ${mappedDev.filter((g) => g.role === 'out').length} / 其他 ${mappedDev.filter((g) => !/^in|^out/.test(g.role)).length}）`);
  const withProto = mappedDev.filter((g) => g.protocol !== 'none');
  log(`      带隧道协议的设备组 ${withProto.length}: ` + withProto.map((g) => `${g.id}=${g.protocol}`).join(', '));
  log(`      套餐 ${mappedPkg.length} / 用户 ${mappedUsers.length} / 规则 ${mappedRules.length}`);
  const direct = mappedRules.filter((r) => !r.out_group_id).length;
  log(`      规则里直出 ${direct} 条，走隧道出口 ${mappedRules.length - direct} 条`);
  if (dupPorts.length) log(`      ! 重复端口跳过 ${dupPorts.length} 条: ` + dupPorts.slice(0, 10).join(' | '));
  const badRules = mappedRules.filter((r) => !r.group_id || !r.port);
  if (badRules.length) log(`      ! 缺少入口组或端口 ${badRules.length} 条`);

  if (!APPLY) {
    log('[6/6] dry-run 结束（加 --apply 才会写入数据库）');
    log('      目标库: ' + DB);
    return;
  }

  log('[6/6] 写入 ' + DB);
  const db = new DatabaseSync(DB);
  db.exec('PRAGMA journal_mode = WAL');
  const ensureCol = (t, c, d) => {
    const cols = db.prepare(`PRAGMA table_info(${t})`).all().map((x) => x.name);
    if (!cols.includes(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${d}`);
  };
  for (const c of [['protocol', "TEXT DEFAULT 'none'"], ['tunnel_port', 'INTEGER DEFAULT 0'], ['tunnel_sni', "TEXT DEFAULT ''"]]) {
    ensureCol('device_groups', c[0], c[1]);
  }
  for (const c of [['connect_addr', "TEXT DEFAULT ''"], ['restrict_out', "TEXT DEFAULT ''"], ['user_groups', "TEXT DEFAULT ''"],
    ['direct_policy', "TEXT DEFAULT 'optional'"], ['hide_probe', "TEXT DEFAULT 'none'"], ['udp_smart', 'INTEGER DEFAULT 1']]) {
    ensureCol('device_groups', c[0], c[1]);
  }

  db.exec('BEGIN');
  try {
    if (FRESH) {
      db.exec('DELETE FROM rules; DELETE FROM users; DELETE FROM groups; DELETE FROM packages; DELETE FROM device_groups;');
    }
    const gIns = db.prepare(`INSERT INTO groups(id,name,sort,multiplier,max_rules) VALUES(?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,sort=excluded.sort,multiplier=excluded.multiplier,max_rules=excluded.max_rules`);
    for (const g of mappedGroups) gIns.run(g.id, g.name, g.sort, g.multiplier, g.max_rules);

    const dIns = db.prepare(`INSERT INTO device_groups(id,name,role,port_range,multiplier,note,sort,token,
      protocol,tunnel_port,tunnel_sni,connect_addr,restrict_out,user_groups,direct_policy,hide_probe,udp_smart)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,role=excluded.role,port_range=excluded.port_range,
      multiplier=excluded.multiplier,note=excluded.note,sort=excluded.sort,token=excluded.token,
      protocol=excluded.protocol,tunnel_port=excluded.tunnel_port,tunnel_sni=excluded.tunnel_sni,
      connect_addr=excluded.connect_addr,restrict_out=excluded.restrict_out,user_groups=excluded.user_groups,
      direct_policy=excluded.direct_policy,hide_probe=excluded.hide_probe,udp_smart=excluded.udp_smart`);
    for (const g of mappedDev) {
      dIns.run(g.id, g.name, g.role, g.port_range, g.multiplier, g.note, g.sort, g.token,
        g.protocol, g.tunnel_port, g.tunnel_sni, g.connect_addr, g.restrict_out, g.user_groups,
        g.direct_policy, g.hide_probe, g.udp_smart);
    }

    const pIns = db.prepare(`INSERT INTO packages(id,name,type,group_id,traffic_gb,max_rules,speed_mbps,price,days,hidden,sort)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,type=excluded.type,group_id=excluded.group_id,
      traffic_gb=excluded.traffic_gb,max_rules=excluded.max_rules,speed_mbps=excluded.speed_mbps,
      price=excluded.price,days=excluded.days,hidden=excluded.hidden,sort=excluded.sort`);
    for (const p of mappedPkg) {
      pIns.run(p.id, p.name, p.type, p.group_id, p.traffic_gb, p.max_rules, p.speed_mbps, p.price, p.days, p.hidden, p.sort);
    }

    const uIns = db.prepare(`INSERT INTO users(id,username,password,role,group_id,package_id,expired_at,traffic_total,
      traffic_used,max_rules,speed_mbps,balance,invite_code,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET username=excluded.username,role=excluded.role,group_id=excluded.group_id,
      package_id=excluded.package_id,expired_at=excluded.expired_at,traffic_total=excluded.traffic_total,
      traffic_used=excluded.traffic_used,max_rules=excluded.max_rules,speed_mbps=excluded.speed_mbps,
      balance=excluded.balance,invite_code=excluded.invite_code`);
    for (const u of mappedUsers) {
      const pw = u.role === 'admin' ? hashPw(ADMIN_PW) : hashPw(DEFAULT_PW);
      uIns.run(u.id, u.username, pw, u.role, u.group_id, u.package_id, u.expired_at, u.traffic_total,
        u.traffic_used, u.max_rules, u.speed_mbps, u.balance, u.invite_code, u.created_at);
    }

    const rIns = db.prepare(`INSERT INTO rules(id,user_id,name,group_id,port,target_addr,target_port,protocol,status,
      raw_bytes,used_bytes,tag,sort,created_at,note,speed_mbps,out_group_id,relay_port)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id,name=excluded.name,group_id=excluded.group_id,
      port=excluded.port,target_addr=excluded.target_addr,target_port=excluded.target_port,protocol=excluded.protocol,
      status=excluded.status,raw_bytes=excluded.raw_bytes,used_bytes=excluded.used_bytes,note=excluded.note,
      speed_mbps=excluded.speed_mbps,out_group_id=excluded.out_group_id`);
    for (const r of mappedRules) {
      rIns.run(r.id, r.user_id, r.name, r.group_id, r.port, r.target_addr, r.target_port, r.protocol, r.status,
        r.raw_bytes, r.used_bytes, '', r.sort, r.created_at, r.note, r.speed_mbps, r.out_group_id, r.relay_port);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    console.error('写入失败，已回滚:', e.message);
    process.exit(1);
  }
  log('完成。迁移后请：① 确认设备组密钥/隧道协议 ② 通知用户重设密码 ③ 在各节点重跑对接命令');
})();
