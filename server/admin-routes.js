'use strict';
/* 管理端路由：仪表盘、站点、用户、用户组、套餐、订单、兑换码、设备组、规则总览 */
module.exports = (api) => {
  const { db, on, ok, fail, siteAll, siteSet, siteGet, publicUser, now, rnd, hashPw,
    PORT, trafficFactor } = api;

  /* 用户端路由也在这里挂上，保持 server.js 简洁 */
  require('./user-routes')(api);

  /* 启动时清理指向已删除设备组的孤儿设备（删组或导入旧库后残留，会以“离线”幽灵行混进设备列表） */
  try {
    const pr = db.prepare('DELETE FROM devices WHERE group_id NOT IN (SELECT id FROM device_groups)').run();
    if (pr && pr.changes) console.log(`已清理孤儿设备 ${pr.changes} 台`);
  } catch (e) { console.error('[devices prune]', e.message); }

  function adminOnly(ctx) {
    if (!ctx.user || ctx.user.role !== 'admin') { fail(ctx.res, '无权限', 403); return false; }
    return true;
  }

  on('GET', '/api/v1/admin/dashboard', (ctx) => {
    if (!adminOnly(ctx)) return;
    const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() + 8 * 3600 * 1000 - 86400000).toISOString().slice(0, 10);
    const sumDay = (d) => db.prepare('SELECT SUM(bytes) s FROM stat_day WHERE day = ?').get(d).s || 0;
    const t0 = new Date(today + 'T00:00:00+08:00').getTime();
    const y0 = t0 - 86400000;
    const recharge = (from, to) => db.prepare('SELECT SUM(amount) s FROM orders WHERE created_at >= ? AND created_at < ?')
      .get(from, to).s || 0;
    const userRank = db.prepare(`SELECT s.user_id, s.bytes, u.username FROM stat_day s LEFT JOIN users u ON u.id = s.user_id
      WHERE s.day = ? ORDER BY s.bytes DESC LIMIT 8`).all(today);
    ok(ctx.res, {
      today_traffic: sumDay(today), yesterday_traffic: sumDay(yesterday),
      today_recharge: recharge(t0, t0 + 86400000), yesterday_recharge: recharge(y0, y0 + 86400000),
      month_recharge: db.prepare('SELECT SUM(amount) s FROM orders WHERE created_at >= ?')
        .get(new Date(today.slice(0, 7) + '-01T00:00:00+08:00').getTime()).s || 0,
      users: db.prepare('SELECT COUNT(*) c FROM users').get().c,
      active_users: db.prepare('SELECT COUNT(*) c FROM users WHERE expired_at > ?').get(now()).c,
      rules: db.prepare('SELECT COUNT(*) c FROM rules').get().c,
      online_devices: db.prepare('SELECT COUNT(*) c FROM devices WHERE last_seen > ?').get(now() - 60000).c,
      user_rank: userRank,
      node_rank: [{ id: 0, name: '全部入口', bytes: sumDay(today) }],
    });
  });

  on('GET', '/api/v1/admin/site', (ctx) => {
    if (!adminOnly(ctx)) return;
    ok(ctx.res, { site: siteAll() });
  });
  on('PUT', '/api/v1/admin/site', (ctx) => {
    if (!adminOnly(ctx)) return;
    const patch = ctx.body || {};
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'init') continue;
      siteSet(k, v);
    }
    ok(ctx.res, { site: siteAll() });
  });

  on('GET', '/api/v1/admin/users', (ctx) => {
    if (!adminOnly(ctx)) return;
    const q = ctx.query.q || '';
    const page = Math.max(1, Number(ctx.query.page || 1));
    const size = Math.min(100, Number(ctx.query.size || 30));
    const where = q ? 'WHERE username LIKE ?' : '';
    const args = q ? [`%${q}%`] : [];
    const total = db.prepare(`SELECT COUNT(*) c FROM users ${where}`).get(...args).c;
    const rows = db.prepare(`SELECT * FROM users ${where} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .all(...args, size, (page - 1) * size);
    ok(ctx.res, { total, page, size, list: rows.map((u) => publicUser(u)) });
  });
  on('GET', '/api/v1/admin/users/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(ctx.params.id));
    if (!u) return fail(ctx.res, '用户不存在', 404);
    ok(ctx.res, publicUser(u));
  });
  on('POST', '/api/v1/admin/users', (ctx) => {
    if (!adminOnly(ctx)) return;
    const b = ctx.body;
    const name = String(b.username || '').trim();
    if (!name) return fail(ctx.res, '用户名不能为空');
    if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(name)) return fail(ctx.res, '用户名已存在');
    const info = db.prepare(`INSERT INTO users(username,password,role,group_id,expired_at,traffic_total,traffic_used,max_rules,speed_mbps,balance,invite_code,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(name, hashPw(b.password || '123456'), b.role === 'admin' ? 'admin' : 'user',
        Number(b.group_id || 2), Number(b.expired_at || 0), Number(b.traffic_gb || 0) * 1024 ** 3, 0,
        Number(b.max_rules || 3), Number(b.speed_mbps || 0), Number(b.balance || 0), rnd(6), now());
    ok(ctx.res, { id: info.lastInsertRowid });
  });
  on('PUT', '/api/v1/admin/users/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    const id = Number(ctx.params.id);
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!u) return fail(ctx.res, '用户不存在', 404);
    const b = ctx.body;
    const expired = b.expired_at !== undefined ? Number(b.expired_at) : u.expired_at;
    const total = b.traffic_gb !== undefined ? Number(b.traffic_gb) * 1024 ** 3 : u.traffic_total;
    const used = b.traffic_used_gb !== undefined ? Number(b.traffic_used_gb) * 1024 ** 3 : u.traffic_used;
    db.prepare(`UPDATE users SET group_id=?, package_id=?, expired_at=?, traffic_total=?, traffic_used=?, max_rules=?,
      speed_mbps=?, balance=?, note=? WHERE id=?`).run(
      Number(b.group_id ?? u.group_id), Number(b.package_id ?? u.package_id), expired, total, used,
      Number(b.max_rules ?? u.max_rules), Number(b.speed_mbps ?? (u.speed_mbps || 0)),
      Number(b.balance ?? u.balance), String(b.note ?? u.note), id);
    if (b.password) db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashPw(b.password), id);
    ok(ctx.res, {});
  });
  on('DELETE', '/api/v1/admin/users/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    db.prepare('DELETE FROM users WHERE id = ?').run(Number(ctx.params.id));
    db.prepare('DELETE FROM rules WHERE user_id = ?').run(Number(ctx.params.id));
    ok(ctx.res, {});
  });

  on('GET', '/api/v1/admin/groups', (ctx) => {
    if (!adminOnly(ctx)) return;
    const rows = db.prepare('SELECT * FROM groups ORDER BY sort, id').all();
    ok(ctx.res, {
      list: rows.map((g) => Object.assign({}, g, {
        user_count: db.prepare('SELECT COUNT(*) c FROM users WHERE group_id = ?').get(g.id).c,
      })),
    });
  });
  on('POST', '/api/v1/admin/groups', (ctx) => {
    if (!adminOnly(ctx)) return;
    const b = ctx.body;
    const info = db.prepare('INSERT INTO groups(name,sort,multiplier,max_rules) VALUES(?,?,?,?)')
      .run(String(b.name || '新用户组'), Number(b.sort || 0), Number(b.multiplier || 1), Number(b.max_rules || 3));
    ok(ctx.res, { id: info.lastInsertRowid });
  });
  on('PUT', '/api/v1/admin/groups/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    const b = ctx.body;
    db.prepare('UPDATE groups SET name=?, sort=?, multiplier=?, max_rules=? WHERE id=?').run(
      String(b.name || ''), Number(b.sort || 0), Number(b.multiplier || 1), Number(b.max_rules || 3), Number(ctx.params.id));
    ok(ctx.res, {});
  });
  on('DELETE', '/api/v1/admin/groups/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    db.prepare('DELETE FROM groups WHERE id = ?').run(Number(ctx.params.id));
    ok(ctx.res, {});
  });

  on('GET', '/api/v1/admin/packages', (ctx) => {
    if (!adminOnly(ctx)) return;
    ok(ctx.res, { list: db.prepare('SELECT * FROM packages ORDER BY sort, id').all() });
  });
  on('POST', '/api/v1/admin/packages', (ctx) => {
    if (!adminOnly(ctx)) return;
    const b = ctx.body;
    const info = db.prepare(`INSERT INTO packages(name,type,group_id,traffic_gb,max_rules,speed_mbps,price,days,hidden,sort)
      VALUES(?,?,?,?,?,?,?,?,?,?)`).run(String(b.name || '新套餐'), b.type || 'month', Number(b.group_id || 0),
      Number(b.traffic_gb || 0), Number(b.max_rules || 1), Number(b.speed_mbps || 0), Number(b.price || 0),
      Number(b.days || 30), b.hidden ? 1 : 0, Number(b.sort || 0));
    ok(ctx.res, { id: info.lastInsertRowid });
  });
  on('PUT', '/api/v1/admin/packages/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    const b = ctx.body;
    db.prepare(`UPDATE packages SET name=?,type=?,group_id=?,traffic_gb=?,max_rules=?,speed_mbps=?,price=?,days=?,hidden=?,sort=? WHERE id=?`)
      .run(String(b.name || ''), b.type || 'month', Number(b.group_id || 0), Number(b.traffic_gb || 0),
        Number(b.max_rules || 1), Number(b.speed_mbps || 0), Number(b.price || 0), Number(b.days || 30),
        b.hidden ? 1 : 0, Number(b.sort || 0), Number(ctx.params.id));
    ok(ctx.res, {});
  });
  on('DELETE', '/api/v1/admin/packages/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    db.prepare('DELETE FROM packages WHERE id = ?').run(Number(ctx.params.id));
    ok(ctx.res, {});
  });

  on('GET', '/api/v1/admin/orders', (ctx) => {
    if (!adminOnly(ctx)) return;
    const page = Math.max(1, Number(ctx.query.page || 1));
    const size = 30;
    const total = db.prepare('SELECT COUNT(*) c FROM orders').get().c;
    const rows = db.prepare(`SELECT o.*, u.username FROM orders o LEFT JOIN users u ON u.id = o.user_id
      ORDER BY o.id DESC LIMIT ? OFFSET ?`).all(size, (page - 1) * size);
    ok(ctx.res, { total, page, size, list: rows });
  });

  on('GET', '/api/v1/admin/redeem', (ctx) => {
    if (!adminOnly(ctx)) return;
    const rows = db.prepare(`SELECT r.*, u.username FROM redeem r LEFT JOIN users u ON u.id = r.used_by
      ORDER BY r.id DESC LIMIT 200`).all();
    ok(ctx.res, { list: rows });
  });
  on('POST', '/api/v1/admin/redeem', (ctx) => {
    if (!adminOnly(ctx)) return;
    const b = ctx.body;
    const count = Math.min(200, Math.max(1, Number(b.count || 1)));
    const batch = 'B' + Date.now().toString(36).toUpperCase();
    const codes = [];
    for (let i = 0; i < count; i++) {
      const code = 'NY' + rnd(6).toUpperCase();
      db.prepare('INSERT INTO redeem(code,traffic_gb,days,balance,created_at,batch) VALUES(?,?,?,?,?,?)')
        .run(code, Number(b.traffic_gb || 0), Number(b.days || 0), Number(b.balance || 0), now(), batch);
      codes.push(code);
    }
    ok(ctx.res, { codes, batch });
  });
  on('DELETE', '/api/v1/admin/redeem/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    db.prepare('DELETE FROM redeem WHERE id = ?').run(Number(ctx.params.id));
    ok(ctx.res, {});
  });

  /* 对接命令里的面板地址：优先站点设置，其次当前访问域名，保证复制出去就能用 */
  function panelBase(ctx) {
    const hostHdr = String(ctx.req.headers['x-forwarded-host'] || ctx.req.headers.host || '').split(',')[0].trim();
    const protoHdr = String(ctx.req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const fromHost = hostHdr ? `${protoHdr || 'http'}://${hostHdr}` : '';
    const saved = String(siteGet('panel_url', '') || '').replace(/\/+$/, '');
    if (saved && !/^https?:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(saved)) return saved;
    return fromHost || saved || `http://127.0.0.1:${PORT}`;
  }

  on('GET', '/api/v1/admin/devices', (ctx) => {
    if (!adminOnly(ctx)) return;
    const gs = db.prepare('SELECT * FROM device_groups ORDER BY sort, id').all();
    const panel = panelBase(ctx);
    const list = gs.map((g) => {
      const devs = db.prepare('SELECT * FROM devices WHERE group_id = ? ORDER BY id').all(g.id);
      const used = db.prepare('SELECT SUM(used_bytes) s FROM rules WHERE group_id = ?').get(g.id).s || 0;
      return Object.assign({}, g, {
        online: devs.filter((d) => d.last_seen > now() - 60000).length,
        total: devs.length,
        used_bytes: used,
        rule_count: db.prepare('SELECT COUNT(*) c FROM rules WHERE group_id = ?').get(g.id).c,
        devices: devs.map((d) => ({ id: d.id, ip: d.ip, name: d.name, version: d.version, os: d.os, last_seen: d.last_seen, online: d.last_seen > now() - 60000 })),
        install: `curl -fsSL ${panel}/agent/install.sh | bash -s -- --server ${panel} --token ${g.token}`,
      });
    });
    ok(ctx.res, { list });
  });
  on('POST', '/api/v1/admin/devices/groups', (ctx) => {
    if (!adminOnly(ctx)) return;
    const b = ctx.body;
    const info = db.prepare(`INSERT INTO device_groups(name,role,port_range,multiplier,note,sort,token)
      VALUES(?,?,?,?,?,?,?)`).run(String(b.name || '新节点'), b.role || 'in', String(b.port_range || '10000-60000'),
      Number(b.multiplier || 1), String(b.note || ''), Number(b.sort || 0), rnd(12));
    ok(ctx.res, { id: info.lastInsertRowid });
  });
  on('PUT', '/api/v1/admin/devices/groups/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    const b = ctx.body;
    db.prepare('UPDATE device_groups SET name=?,role=?,port_range=?,multiplier=?,note=?,sort=? WHERE id=?').run(
      String(b.name || ''), b.role || 'in', String(b.port_range || ''), Number(b.multiplier || 1),
      String(b.note || ''), Number(b.sort || 0), Number(ctx.params.id));
    ok(ctx.res, {});
  });
  on('POST', '/api/v1/admin/devices/groups/:id/token', (ctx) => {
    if (!adminOnly(ctx)) return;
    db.prepare('UPDATE device_groups SET token = ? WHERE id = ?').run(rnd(12), Number(ctx.params.id));
    const t = db.prepare('SELECT token FROM device_groups WHERE id = ?').get(Number(ctx.params.id));
    ok(ctx.res, { token: t.token });
  });
  on('DELETE', '/api/v1/admin/devices/groups/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    const gid = Number(ctx.params.id);
    db.prepare('DELETE FROM device_groups WHERE id = ?').run(gid);
    db.prepare('DELETE FROM rules WHERE group_id = ?').run(gid);
    /* 一并清掉该组的节点记录，避免删组后设备列表里留下永远离线的幽灵行 */
    db.prepare('DELETE FROM devices WHERE group_id = ?').run(gid);
    ok(ctx.res, {});
  });

  on('GET', '/api/v1/admin/rules', (ctx) => {
    if (!adminOnly(ctx)) return;
    const rows = db.prepare(`SELECT r.*, u.username, g.name gname FROM rules r
      LEFT JOIN users u ON u.id = r.user_id LEFT JOIN device_groups g ON g.id = r.group_id
      ORDER BY r.id DESC LIMIT 500`).all();
    ok(ctx.res, { list: rows });
  });
  on('DELETE', '/api/v1/admin/rules/:id', (ctx) => {
    if (!adminOnly(ctx)) return;
    db.prepare('DELETE FROM rules WHERE id = ?').run(Number(ctx.params.id));
    ok(ctx.res, {});
  });
};
