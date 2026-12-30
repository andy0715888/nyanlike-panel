'use strict';
/* 节点监控：设备指标落库 + /api/v1/monitor 供「节点状态」页使用 */
const http = require('node:http');

module.exports = (api) => {
  const { db, on, ok, fail, now, rnd } = api;

  /* 设备表补充监控字段（旧库自动升级） */
  const cols = new Set(db.prepare('PRAGMA table_info(devices)').all().map((c) => c.name));
  const need = {
    cpu: 'REAL DEFAULT 0', mem: 'REAL DEFAULT 0', disk: 'REAL DEFAULT 0', uptime: 'INTEGER DEFAULT 0',
    ip4: "TEXT DEFAULT ''", ip6: "TEXT DEFAULT ''", region4: "TEXT DEFAULT ''", region6: "TEXT DEFAULT ''",
    speed_up: 'REAL DEFAULT 0', speed_down: 'REAL DEFAULT 0',
    net_up: 'REAL DEFAULT 0', net_down: 'REAL DEFAULT 0',
    traffic_up: 'REAL DEFAULT 0', traffic_down: 'REAL DEFAULT 0',
    last_net_up: 'REAL DEFAULT 0', last_net_down: 'REAL DEFAULT 0', last_metrics: 'INTEGER DEFAULT 0',
  };
  for (const [c, def] of Object.entries(need)) {
    if (!cols.has(c)) db.exec(`ALTER TABLE devices ADD COLUMN ${c} ${def}`);
  }

  /* 设备组补充字段（旧库自动升级；新库由 server.js 建表后同样补齐） */
  const gcols = new Set(db.prepare('PRAGMA table_info(device_groups)').all().map((c) => c.name));
  const gneed = {
    user_groups: "TEXT DEFAULT ''", connect_addr: "TEXT DEFAULT ''", restrict_out: "TEXT DEFAULT ''",
    direct_policy: "TEXT DEFAULT 'optional'", udp_smart: 'INTEGER DEFAULT 1', hide_probe: "TEXT DEFAULT 'none'",
  };
  for (const [c, def] of Object.entries(gneed)) {
    if (!gcols.has(c)) db.exec(`ALTER TABLE device_groups ADD COLUMN ${c} ${def}`);
  }

  const ONLINE_MS = 90 * 1000;
  const regionCache = new Map();
  const pendingIp = new Set();

  /* 用 ip-api 取国家码（离线/被墙时静默失败，页面显示 - ） */
  function resolveIp(ip) {
    if (!ip || pendingIp.has(ip)) return;
    pendingIp.add(ip);
    let req;
    const timer = setTimeout(() => { pendingIp.delete(ip); try { req && req.destroy(); } catch (e) {} }, 4000);
    try {
      req = http.get(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,countryCode`, { timeout: 3500 }, (res) => {
        let buf = '';
        res.on('data', (c) => (buf += c));
        res.on('end', () => {
          clearTimeout(timer);
          pendingIp.delete(ip);
          try {
            const j = JSON.parse(buf);
            if (j.status === 'success' && /^[A-Z]{2}$/.test(j.countryCode || '')) {
              regionCache.set(ip, j.countryCode);
              db.prepare('UPDATE devices SET region4 = ? WHERE ip4 = ?').run(j.countryCode, ip);
              db.prepare('UPDATE devices SET region6 = ? WHERE ip6 = ?').run(j.countryCode, ip);
            }
          } catch (e) {}
        });
      });
      req.on('error', () => { clearTimeout(timer); pendingIp.delete(ip); });
    } catch (e) { clearTimeout(timer); pendingIp.delete(ip); }
  }

  function build() {
    const gs = db.prepare('SELECT * FROM device_groups ORDER BY sort, id').all();
    let total = 0;
    let onlineCnt = 0;
    const groups = gs.map((g) => {
      const devs = db.prepare('SELECT * FROM devices WHERE group_id = ? ORDER BY id').all(g.id);
      const items = devs.map((d) => {
        const ip4 = d.ip4 || d.ip || '';
        const ip6 = d.ip6 || '';
        if (!regionCache.has(ip4)) resolveIp(ip4);
        if (ip6 && !regionCache.has(ip6)) resolveIp(ip6);
        const on = (d.last_seen || 0) > now() - ONLINE_MS;
        return {
          id: d.id, name: d.name || ip4, ip: d.ip, ip4, ip6,
          region4: d.region4 || regionCache.get(ip4) || '',
          region6: d.region6 || (ip6 ? regionCache.get(ip6) || '' : ''),
          online: on, version: d.version || '', os: d.os || '', last_seen: d.last_seen || 0,
          speed_up: Number(d.speed_up || 0), speed_down: Number(d.speed_down || 0),
          uptime: Number(d.uptime || 0),
          traffic_up: Number(d.traffic_up || 0), traffic_down: Number(d.traffic_down || 0),
          cpu: Number(d.cpu || 0), mem: Number(d.mem || 0), disk: Number(d.disk || 0),
        };
      });
      total += items.length;
      onlineCnt += items.filter((i) => i.online).length;
      return {
        id: g.id, name: g.name, role: g.role, port_range: g.port_range, multiplier: g.multiplier, note: g.note || '',
        total: items.length, online: items.filter((i) => i.online).length,
        speed_up: items.filter((i) => i.online).reduce((a, b) => a + b.speed_up, 0),
        speed_down: items.filter((i) => i.online).reduce((a, b) => a + b.speed_down, 0),
        devices: items,
      };
    });
    return { groups, total, online: onlineCnt, ts: now() };
  }

  const monitor = (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    ok(ctx.res, build());
  };
  on('GET', '/api/v1/monitor', monitor);
  on('GET', '/api/v1/admin/monitor', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权访问', 403);
    monitor(ctx);
  });

  /* 设备组的完整字段（nyaa 同款编辑弹窗使用） */
  const devGroupBody = (b) => [
    String(b.name || '新节点'), String(b.role || 'in'), String(b.port_range || ''),
    Number(b.multiplier || 1), String(b.note || ''), Number(b.sort || 0),
    String(b.user_groups || ''), String(b.connect_addr || ''), String(b.restrict_out || ''),
    String(b.direct_policy || 'optional'), b.udp_smart === false || b.udp_smart === 0 ? 0 : 1,
    String(b.hide_probe || 'none'),
  ];
  on('POST', '/api/v1/admin/devices/groups/create', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权访问', 403);
    const info = db.prepare(`INSERT INTO device_groups(name,role,port_range,multiplier,note,sort,
      user_groups,connect_addr,restrict_out,direct_policy,udp_smart,hide_probe,token)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...devGroupBody(ctx.body), rnd(16));
    ok(ctx.res, { id: Number(info.lastInsertRowid) });
  });
  on('PUT', '/api/v1/admin/devices/groups/:id/form', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权访问', 403);
    db.prepare(`UPDATE device_groups SET name=?,role=?,port_range=?,multiplier=?,note=?,sort=?,
      user_groups=?,connect_addr=?,restrict_out=?,direct_policy=?,udp_smart=?,hide_probe=?
      WHERE id=?`).run(...devGroupBody(ctx.body), Number(ctx.params.id));
    ok(ctx.res, {});
  });

  api.monitorBuild = build;
};
