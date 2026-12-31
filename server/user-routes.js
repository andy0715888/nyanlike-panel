'use strict';
/* 用户端路由：转发规则、节点状态、商城、订单、兑换码、邀请 */
module.exports = (api) => {
  const { db, on, ok, fail, siteGet, now, ruleSpeed, allocatePort, GB, DAY, fmtGB,
    ruleCount, userExpired, trafficExceeded } = api;

  /* 套餐生效（与 server.js 内 applyPackage 同口径）：流量/时长/用户组/规则数/限速 */
  function applyPackage(u, pkg) {
    const base = Math.max(u.expired_at || 0, now());
    const expired = pkg.days > 0 ? base + pkg.days * DAY : base;
    const trafficTotal = pkg.traffic_gb > 0 ? pkg.traffic_gb * GB : u.traffic_total;
    const group = pkg.group_id || u.group_id;
    const maxRules = pkg.max_rules > 0 ? pkg.max_rules : u.max_rules;
    const speed = Number(pkg.speed_mbps || 0) > 0 ? Number(pkg.speed_mbps) : u.speed_mbps;
    db.prepare('UPDATE users SET expired_at=?, traffic_total=?, group_id=?, max_rules=?, speed_mbps=?, package_id=? WHERE id=?')
      .run(expired, trafficTotal, group, maxRules, speed, pkg.id, u.id);
    db.prepare('UPDATE rules SET status = ? WHERE user_id = ? AND status = ?').run('active', u.id, 'expired');
  }

  on('POST', '/api/v1/user/rules', (ctx) => {
    const u = ctx.user;
    if (userExpired(u)) return fail(ctx.res, '账号已过期');
    if (trafficExceeded(u)) return fail(ctx.res, '流量已用尽');
    if (ruleCount(u.id) >= u.max_rules) return fail(ctx.res, `规则数已达上限（${u.max_rules}）`);
    const b = ctx.body;
    const group = db.prepare('SELECT * FROM device_groups WHERE id = ?').get(Number(b.group_id));
    if (!group) return fail(ctx.res, '入口节点不存在');
    if (group.role === 'out' && !siteGet('allow_user_out', true)) return fail(ctx.res, '站点未开放自带出口');
    let port = Number(b.port) || 0;
    if (port) {
      const dup = db.prepare('SELECT 1 FROM rules WHERE group_id = ? AND port = ?').get(group.id, port);
      if (dup) return fail(ctx.res, '该入口端口已被占用');
    } else {
      port = allocatePort(group);
      if (!port) return fail(ctx.res, '该节点端口段已用完');
    }
    const addr = String(b.target_addr || '').trim();
    if (!/^[a-zA-Z0-9._:-]+$/.test(addr)) return fail(ctx.res, '目标地址格式不正确');
    const tport = Number(b.target_port);
    if (!tport || tport < 1 || tport > 65535) return fail(ctx.res, '目标端口不正确');
    const protocol = ['tcp', 'udp', 'both'].includes(b.protocol) ? b.protocol : 'tcp';
    /* 出口中转：A(入口) -> B(出口) -> 目标 */
    const outGroupId = Number(b.out_group_id || 0);
    let relayPort = 0;
    if (outGroupId) {
      const og = db.prepare('SELECT * FROM device_groups WHERE id = ?').get(outGroupId);
      if (!og) return fail(ctx.res, '出口节点不存在');
      if (og.id === group.id) return fail(ctx.res, '出口节点不能与入口相同');
      relayPort = allocatePort(og);
      if (!relayPort) return fail(ctx.res, '出口节点端口段已用完');
    }
    const speed = Math.max(0, Number(b.speed_mbps || 0));
    const maxSort = db.prepare('SELECT MAX(sort) m FROM rules WHERE user_id = ?').get(u.id).m || 0;
    const info = db.prepare(`INSERT INTO rules(user_id,name,group_id,port,target_addr,target_port,protocol,status,tag,sort,created_at,note,speed_mbps,out_group_id,relay_port)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(u.id, String(b.name || '未命名').slice(0, 40), group.id, port, addr, tport, protocol,
        (b.status === 'paused' || b.status === 0 || b.status === '0' ? 'paused' : 'active'),
        String(b.tag || ''), maxSort + 1, now(), String(b.note || ''), speed, outGroupId, relayPort);
    ok(ctx.res, { id: info.lastInsertRowid, port, relay_port: relayPort });
  });

  on('PUT', '/api/v1/user/rules/:id', (ctx) => {
    const u = ctx.user;
    const r = db.prepare('SELECT * FROM rules WHERE id = ? AND user_id = ?').get(Number(ctx.params.id), u.id);
    if (!r) return fail(ctx.res, '规则不存在', 404);
    const b = ctx.body;
    const group = db.prepare('SELECT * FROM device_groups WHERE id = ?').get(Number(b.group_id || r.group_id));
    if (!group) return fail(ctx.res, '入口节点不存在');
    const port = Number(b.port || r.port);
    if (group.id !== r.group_id || port !== r.port) {
      const dup = db.prepare('SELECT 1 FROM rules WHERE group_id = ? AND port = ? AND id != ?').get(group.id, port, r.id);
      if (dup) return fail(ctx.res, '该入口端口已被占用');
    }
    const taddr = String(b.target_addr ?? r.target_addr).trim();
    const tport = Number(b.target_port ?? r.target_port);
    const protocol = ['tcp', 'udp', 'both'].includes(b.protocol) ? b.protocol : r.protocol;
    const outGroupId = b.out_group_id === undefined ? (r.out_group_id || 0) : Number(b.out_group_id || 0);
    let relayPort = r.relay_port || 0;
    if (outGroupId && outGroupId !== (r.out_group_id || 0)) {
      const og = db.prepare('SELECT * FROM device_groups WHERE id = ?').get(outGroupId);
      if (!og) return fail(ctx.res, '出口节点不存在');
      if (og.id === group.id) return fail(ctx.res, '出口节点不能与入口相同');
      relayPort = allocatePort(og, r.id);
      if (!relayPort) return fail(ctx.res, '出口节点端口段已用完');
    }
    if (!outGroupId) relayPort = 0;
    const speed = b.speed_mbps === undefined ? (r.speed_mbps || 0) : Math.max(0, Number(b.speed_mbps || 0));
    const status = b.status === undefined ? r.status
      : (b.status === 'paused' || b.status === 0 || b.status === '0' ? 'paused' : 'active');
    db.prepare('UPDATE rules SET name=?, group_id=?, port=?, target_addr=?, target_port=?, protocol=?, status=?, tag=?, note=?, speed_mbps=?, out_group_id=?, relay_port=? WHERE id=?')
      .run(String(b.name ?? r.name).slice(0, 40), group.id, port, taddr, tport, protocol, status,
        String(b.tag ?? r.tag), String(b.note ?? r.note), speed, outGroupId, relayPort, r.id);
    ok(ctx.res, {});
  });

  on('DELETE', '/api/v1/user/rules/:id', (ctx) => {
    const r = db.prepare('SELECT * FROM rules WHERE id = ? AND user_id = ?').get(Number(ctx.params.id), ctx.user.id);
    if (!r) return fail(ctx.res, '规则不存在', 404);
    db.prepare('DELETE FROM rules WHERE id = ?').run(r.id);
    ok(ctx.res, {});
  });

  on('POST', '/api/v1/user/rules/batch', (ctx) => {
    const { ids = [], action } = ctx.body;
    const u = ctx.user;
    const list = ids.map(Number).filter(Boolean);
    if (!list.length) return fail(ctx.res, '未选择规则');
    if (action === 'delete') {
      for (const id of list) {
        const r = db.prepare('SELECT * FROM rules WHERE id = ? AND user_id = ?').get(id, u.id);
        if (r) db.prepare('DELETE FROM rules WHERE id = ?').run(id);
      }
    } else if (action === 'start' || action === 'pause') {
      const st = action === 'start' ? 'active' : 'paused';
      for (const id of list) {
        const r = db.prepare('SELECT * FROM rules WHERE id = ? AND user_id = ?').get(id, u.id);
        if (r) db.prepare('UPDATE rules SET status = ? WHERE id = ?').run(st, id);
      }
    } else if (action === 'tag') {
      for (const id of list) {
        const r = db.prepare('SELECT * FROM rules WHERE id = ? AND user_id = ?').get(id, u.id);
        if (r) db.prepare('UPDATE rules SET tag = ? WHERE id = ?').run(String(ctx.body.tag || ''), id);
      }
    } else return fail(ctx.res, '不支持的操作');
    ok(ctx.res, {});
  });

  on('POST', '/api/v1/user/rules/sort', (ctx) => {
    const ids = (ctx.body.ids || []).map(Number);
    ids.forEach((id, i) => db.prepare('UPDATE rules SET sort = ? WHERE id = ? AND user_id = ?').run(i + 1, id, ctx.user.id));
    ok(ctx.res, {});
  });

  on('GET', '/api/v1/user/rules/export', (ctx) => {
    const rows = db.prepare(`SELECT r.*, g.name gname FROM rules r LEFT JOIN device_groups g ON g.id = r.group_id
      WHERE r.user_id = ? ORDER BY r.sort`).all(ctx.user.id);
    const lines = ['规则名,入口节点,入口端口,出口,协议,已用流量,状态'];
    for (const r of rows) {
      lines.push([r.name, r.gname, r.port, `${r.target_addr}:${r.target_port}`, r.protocol, fmtGB(r.used_bytes), r.status].join(','));
    }
    ok(ctx.res, { csv: lines.join('\n') });
  });

  /* 节点状态 */
  on('GET', '/api/v1/nodes', (ctx) => {
    const gs = db.prepare('SELECT * FROM device_groups ORDER BY sort, id').all();
    const list = gs.map((g) => {
      const devs = db.prepare('SELECT * FROM devices WHERE group_id = ? ORDER BY id').all(g.id);
      const online = devs.filter((d) => d.last_seen > now() - 60000);
      return {
        id: g.id, name: g.name, role: g.role, port_range: g.port_range, multiplier: g.multiplier,
        note: g.note, online: online.length, total: devs.length,
        devices: devs.map((d) => ({ ip: d.ip, online: d.last_seen > now() - 60000, version: d.version, os: d.os, last_seen: d.last_seen })),
      };
    });
    ok(ctx.res, { list });
  });

  /* 商城 / 订单 / 兑换码 */
  on('GET', '/api/v1/shop/packages', (ctx) => {
    const rows = db.prepare('SELECT * FROM packages WHERE hidden = 0 ORDER BY sort, id').all();
    ok(ctx.res, {
      list: rows.map((p) => ({
        id: p.id, name: p.name, type: p.type, traffic_gb: p.traffic_gb, max_rules: p.max_rules,
        speed_mbps: p.speed_mbps || 0,
        price: p.price, days: p.days,
        group_name: (db.prepare('SELECT name FROM groups WHERE id = ?').get(p.group_id) || {}).name || '',
      })),
      balance: ctx.user.balance,
    });
  });

  on('POST', '/api/v1/shop/buy', (ctx) => {
    const u = ctx.user;
    const p = db.prepare('SELECT * FROM packages WHERE id = ?').get(Number(ctx.body.package_id));
    if (!p) return fail(ctx.res, '套餐不存在');
    if (u.balance < p.price) return fail(ctx.res, '余额不足，请先充值或使用兑换码');
    db.prepare('UPDATE users SET balance = balance - ? WHERE id = ?').run(p.price, u.id);
    db.prepare('INSERT INTO orders(user_id,package_id,package_name,amount,status,created_at) VALUES(?,?,?,?,?,?)')
      .run(u.id, p.id, p.name, p.price, 'paid', now());
    applyPackage(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id), p);
    ok(ctx.res, { ok: true });
  });

  on('GET', '/api/v1/user/orders', (ctx) => {
    const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(ctx.user.id);
    ok(ctx.res, { list: rows });
  });

  on('POST', '/api/v1/user/redeem', (ctx) => {
    const code = String(ctx.body.code || '').trim().toUpperCase();
    if (!code) return fail(ctx.res, '请输入兑换码');
    const c = db.prepare('SELECT * FROM redeem WHERE code = ?').get(code);
    if (!c) return fail(ctx.res, '兑换码不存在');
    if (c.used_by) return fail(ctx.res, '兑换码已被使用');
    const u = ctx.user;
    let expired = Math.max(u.expired_at || 0, now());
    if (c.days > 0) expired += c.days * DAY;
    const total = c.traffic_gb > 0 ? u.traffic_total + c.traffic_gb * GB : u.traffic_total;
    db.prepare('UPDATE users SET expired_at=?, traffic_total=?, balance = balance + ? WHERE id=?')
      .run(expired, total, Number(c.balance || 0), u.id);
    db.prepare('UPDATE redeem SET used_by = ?, used_at = ? WHERE id = ?').run(u.id, now(), c.id);
    ok(ctx.res, { traffic_gb: c.traffic_gb, days: c.days, balance: c.balance });
  });

  on('GET', '/api/v1/user/invites', (ctx) => {
    const rows = db.prepare(`SELECT i.*, u.username FROM invites i LEFT JOIN users u ON u.id = i.invitee_id
      WHERE i.inviter_id = ? ORDER BY i.id DESC`).all(ctx.user.id);
    ok(ctx.res, { list: rows, invite_code: ctx.user.invite_code });
  });
};
