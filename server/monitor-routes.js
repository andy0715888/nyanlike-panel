'use strict';
/* 节点监控：设备指标落库 + /api/v1/monitor 供「节点状态」页使用 */
const http = require('node:http');

module.exports = (api) => {
  const { db, on, ok, fail, now, rnd, siteGet } = api;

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
    /* nyaa 的「高级编辑」编辑的就是这段 config JSON；allowed_in / down_sec / fallback_group 是编辑弹窗里的出口字段 */
    config: "TEXT DEFAULT '{}'", allowed_in: "TEXT DEFAULT ''", down_sec: 'INTEGER DEFAULT 60',
    fallback_group: 'INTEGER DEFAULT 0',
  };
  for (const [c, def] of Object.entries(gneed)) {
    if (!gcols.has(c)) db.exec(`ALTER TABLE device_groups ADD COLUMN ${c} ${def}`);
  }

  /* 迁移：nyaa 导入时把设备组 config JSON 整段写进了 note，这里搬到 config，note 恢复成真正的备注 */
  try {
    const rows = db.prepare("SELECT id,note,config FROM device_groups WHERE note LIKE '{%'").all();
    for (const r of rows) {
      let obj = null;
      try { obj = JSON.parse(r.note); } catch (e) { obj = null; }
      if (!obj || typeof obj !== 'object') continue;
      const cur = String(r.config || '').trim();
      if (!cur || cur === '{}') {
        db.prepare('UPDATE device_groups SET config = ?, note = ? WHERE id = ?').run(JSON.stringify(obj, null, 2), '', r.id);
      } else {
        db.prepare('UPDATE device_groups SET note = ? WHERE id = ?').run('', r.id);
      }
    }
  } catch (e) { /* 老库无 config 列时忽略 */ }

  /* 规则表补充字段（nyaa 添加规则弹窗里的高级选项） */
  const rcols = new Set(db.prepare('PRAGMA table_info(rules)').all().map((c) => c.name));
  const rneed = {
    lb: "TEXT DEFAULT 'random'", accept_proxy: 'INTEGER DEFAULT 0', send_proxy: 'INTEGER DEFAULT 0',
    ip_limit: 'INTEGER DEFAULT 0', conn_limit: 'INTEGER DEFAULT 0', targets: "TEXT DEFAULT ''",
  };
  for (const [c, def] of Object.entries(rneed)) {
    if (!rcols.has(c)) db.exec(`ALTER TABLE rules ADD COLUMN ${c} ${def}`);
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
  const cfgStr = (v) => {
    if (v == null) return '{}';
    if (typeof v === 'string') return v.trim() || '{}';
    try { return JSON.stringify(v, null, 2); } catch (e) { return '{}'; }
  };
  const devGroupBody = (b) => [
    String(b.name || '新节点'), String(b.role || 'in'), String(b.port_range || ''),
    Number(b.multiplier || 1), String(b.note || ''), Number(b.sort || 0),
    String(b.user_groups || ''), String(b.connect_addr || ''), String(b.restrict_out || ''),
    String(b.direct_policy || 'optional'), b.udp_smart === false || b.udp_smart === 0 ? 0 : 1,
    String(b.hide_probe || 'none'),
    cfgStr(b.config), String(b.allowed_in || ''), Number(b.down_sec || 60), Number(b.fallback_group || 0),
  ];
  on('POST', '/api/v1/admin/devices/groups/create', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权访问', 403);
    const info = db.prepare(`INSERT INTO device_groups(name,role,port_range,multiplier,note,sort,
      user_groups,connect_addr,restrict_out,direct_policy,udp_smart,hide_probe,
      config,allowed_in,down_sec,fallback_group,token)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...devGroupBody(ctx.body), rnd(16));
    ok(ctx.res, { id: Number(info.lastInsertRowid) });
  });
  on('PUT', '/api/v1/admin/devices/groups/:id/form', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权访问', 403);
    db.prepare(`UPDATE device_groups SET name=?,role=?,port_range=?,multiplier=?,note=?,sort=?,
      user_groups=?,connect_addr=?,restrict_out=?,direct_policy=?,udp_smart=?,hide_probe=?,
      config=?,allowed_in=?,down_sec=?,fallback_group=?
      WHERE id=?`).run(...devGroupBody(ctx.body), Number(ctx.params.id));
    ok(ctx.res, {});
  });

  /* 「高级编辑」：直接改设备组 config JSON（nyaa 同款，非法 JSON 直接拒绝） */
  on('PUT', '/api/v1/admin/devices/groups/:id/config', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权访问', 403);
    const raw = ctx.body && ctx.body.config;
    const str = typeof raw === 'string' ? raw : JSON.stringify(raw == null ? {} : raw);
    let obj;
    try { obj = JSON.parse(str); } catch (e) { return fail(ctx.res, '输入的JSON无效。', 400); }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return fail(ctx.res, '输入的JSON无效。', 400);
    db.prepare('UPDATE device_groups SET config = ? WHERE id = ?').run(JSON.stringify(obj, null, 2), Number(ctx.params.id));
    ok(ctx.res, {});
  });

  /* 「查看节点配置（调试用）」：nyaa 用 /api/v1/client/config_v2?token= 直接新窗口打开原始配置 */
  on('GET', '/api/v1/client/config_v2', (ctx) => {
    const t = String((ctx.query && ctx.query.token) || '');
    const g = db.prepare('SELECT * FROM device_groups WHERE token = ?').get(t);
    if (!g) return fail(ctx.res, 'token 无效', 401);
    let cfg = {};
    try { cfg = JSON.parse(g.config || '{}'); } catch (e) { cfg = {}; }
    ok(ctx.res, Object.assign({}, cfg, {
      group_id: g.id, name: g.name, role: g.role, port_range: g.port_range, multiplier: g.multiplier,
      protocol: cfg.protocol || g.protocol || 'none',
      tunnel_port: Number(cfg.tunnel_port || g.tunnel_port || 0), tunnel_sni: cfg.sni || g.tunnel_sni || '',
      connect_addr: g.connect_addr || '', allowed_in: g.allowed_in || '', allowed_out: g.restrict_out || '',
      down_sec: Number(g.down_sec || 60), fallback_group: Number(g.fallback_group || 0),
    }));
  });

  /* 「添加规则」弹窗用：可选入口设备组（带倍率与设备数，用于「无设备」标记） */
  on('GET', '/api/v1/user/rules/entry-groups', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const allowOut = typeof siteGet === 'function' ? siteGet('allow_user_out', true) : true;
    const gs = db.prepare('SELECT * FROM device_groups ORDER BY sort, id').all()
      .filter((g) => g.role === 'in' || g.role === 'in_direct' || (g.role === 'out' && allowOut));
    const list = gs.map((g) => ({
      id: g.id, name: g.name, role: g.role, port_range: g.port_range, multiplier: g.multiplier,
      protocol: g.protocol || 'none',
      tunnel_port: Number(g.tunnel_port || 0), tunnel_sni: g.tunnel_sni || '',
      devices: db.prepare('SELECT COUNT(*) c FROM devices WHERE group_id = ?').get(g.id).c || 0,
      online: db.prepare('SELECT COUNT(*) c FROM devices WHERE group_id = ? AND last_seen > ?')
        .get(g.id, now() - ONLINE_MS).c || 0,
    }));
    ok(ctx.res, { list });
  });

  /* 「统计数据」弹窗：用户维度的今日/昨日/累计流量（stat_day 由节点上报时按天累加） */
  on('GET', '/api/v1/user/stats', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const day = (off) => new Date(Date.now() + 8 * 3600 * 1000 - off * 86400000).toISOString().slice(0, 10);
    const sum = (d) => db.prepare('SELECT SUM(bytes) s FROM stat_day WHERE day = ? AND user_id = ?')
      .get(d, ctx.user.id).s || 0;
    const total = db.prepare('SELECT SUM(used_bytes) s FROM rules WHERE user_id = ?').get(ctx.user.id).s || 0;
    ok(ctx.res, { today: sum(day(0)), yesterday: sum(day(1)), total_used: total });
  });

  /* 「清空流量」：勾选了就清勾选的规则，没勾选就清本人所有规则 */
  on('POST', '/api/v1/user/rules/clear', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const list = ((ctx.body && ctx.body.ids) || []).map(Number).filter(Boolean);
    if (list.length) {
      for (const id of list) {
        const r = db.prepare('SELECT id FROM rules WHERE id = ? AND user_id = ?').get(id, ctx.user.id);
        if (r) db.prepare('UPDATE rules SET used_bytes = 0, raw_bytes = 0 WHERE id = ?').run(id);
      }
    } else {
      db.prepare('UPDATE rules SET used_bytes = 0, raw_bytes = 0 WHERE user_id = ?').run(ctx.user.id);
    }
    ok(ctx.res, { cleared: list.length || 'all' });
  });

  /* 读取单条规则的高级选项（编辑弹窗回填用） */
  on('GET', '/api/v1/user/rules/:id/ext', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const r = db.prepare('SELECT targets,lb,accept_proxy,send_proxy,ip_limit,conn_limit FROM rules WHERE id = ? AND user_id = ?')
      .get(Number(ctx.params.id), ctx.user.id);
    if (!r) return fail(ctx.res, '规则不存在', 404);
    ok(ctx.res, r);
  });

  /* 规则高级选项：负载均衡策略 / Proxy Protocol / IP 与连接数限制 / 多目标地址 */
  on('PUT', '/api/v1/user/rules/:id/ext', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const r = db.prepare('SELECT * FROM rules WHERE id = ? AND user_id = ?').get(Number(ctx.params.id), ctx.user.id);
    if (!r) return fail(ctx.res, '规则不存在', 404);
    const b = ctx.body || {};
    const pick = (v, d) => (v === undefined ? d : v);
    db.prepare('UPDATE rules SET targets=?, lb=?, accept_proxy=?, send_proxy=?, ip_limit=?, conn_limit=? WHERE id=?')
      .run(String(pick(b.targets, r.targets || '')), String(pick(b.lb, r.lb || 'random')),
        Number(pick(b.accept_proxy, r.accept_proxy || 0)) ? 1 : 0,
        Number(pick(b.send_proxy, r.send_proxy || 0)) ? 1 : 0,
        Math.max(0, Number(pick(b.ip_limit, r.ip_limit || 0)) || 0),
        Math.max(0, Number(pick(b.conn_limit, r.conn_limit || 0)) || 0), r.id);
    ok(ctx.res, {});
  });

  api.monitorBuild = build;
};
