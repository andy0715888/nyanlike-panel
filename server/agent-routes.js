'use strict';
/* 节点端路由： hello / config / report / heartbeat */
module.exports = (api) => {
  const { db, on, ok, fail, now, trafficFactor, outDeviceIp, ruleSpeed } = api;

  /* 账号路由也在这里挂上，避免改动主文件 */
  require('./auth-routes')(api);
  /* 节点监控路由（设备指标 + /monitor 页面数据） */
  require('./monitor-routes')(api);

  /* 隧道参数：协议 / 隧道端口 / 隧道 SNI 补在设备组上（旧库自动补列） */
  for (const sql of [
    "ALTER TABLE device_groups ADD COLUMN protocol TEXT DEFAULT 'none'",
    'ALTER TABLE device_groups ADD COLUMN tunnel_port INTEGER DEFAULT 0',
    "ALTER TABLE device_groups ADD COLUMN tunnel_sni TEXT DEFAULT ''",
  ]) { try { db.exec(sql); } catch (e) {} }
  const groupTunnel = (gid) => db.prepare('SELECT protocol,tunnel_port,tunnel_sni FROM device_groups WHERE id = ?').get(Number(gid))
    || { protocol: 'none', tunnel_port: 0, tunnel_sni: '' };

  /* 规则变更版本号：rules 表上挂触发器维护 rules_rev，节点每 2 秒只问这个几十字节的小接口，
     版本变了才去拉 75KB 的全量 config —— 所以新建/改目标/删规则能像 nyan 一样 2~3 秒生效。
     注意：流量上报每 2 秒都会 UPDATE rules 的 raw_bytes/used_bytes，这类不影响下发的更新
     必须排除，否则版本号永远在变、节点会不停拉全量。这里用 WHEN 条件只盯会改变节点行为的列。 */
  db.exec('CREATE TABLE IF NOT EXISTS rules_rev (gid INTEGER PRIMARY KEY, rev INTEGER NOT NULL DEFAULT 0)');
  for (const t of ['trg_rules_rev_ins', 'trg_rules_rev_upd', 'trg_rules_rev_del', 'trg_users_rev_upd']) {
    db.exec(`DROP TRIGGER IF EXISTS ${t}`);
  }
  const bump = (expr) => `INSERT INTO rules_rev(gid,rev) VALUES(${expr},1) ON CONFLICT(gid) DO UPDATE SET rev = rev + 1;`;
  db.exec(`CREATE TRIGGER trg_rules_rev_ins AFTER INSERT ON rules BEGIN
    ${bump('NEW.group_id')}
  END`);
  db.exec(`CREATE TRIGGER trg_rules_rev_upd AFTER UPDATE ON rules
    WHEN NEW.port IS NOT OLD.port OR NEW.target_addr IS NOT OLD.target_addr
      OR NEW.target_port IS NOT OLD.target_port OR NEW.protocol IS NOT OLD.protocol
      OR NEW.status IS NOT OLD.status OR NEW.group_id IS NOT OLD.group_id
      OR NEW.out_group_id IS NOT OLD.out_group_id OR NEW.relay_port IS NOT OLD.relay_port
      OR NEW.targets IS NOT OLD.targets
    BEGIN
      ${bump('NEW.group_id')}
      ${bump('OLD.group_id')}
      ${bump('COALESCE(NEW.out_group_id,0)')}
    END`);
  db.exec(`CREATE TRIGGER trg_rules_rev_del AFTER DELETE ON rules BEGIN
    ${bump('OLD.group_id')}
  END`);
  /* 账号限速（users.speed_mbps）改了，该用户的规则要重下发 */
  db.exec(`CREATE TRIGGER trg_users_rev_upd AFTER UPDATE ON users
    WHEN NEW.speed_mbps IS NOT OLD.speed_mbps
    BEGIN
      ${bump('0')}
    END`);

  const clientIp = (ctx) => (ctx.req.headers['x-real-ip'] || ctx.req.socket.remoteAddress || '').replace('::ffff:', '');

  on('POST', '/api/v1/agent/hello', (ctx) => {
    const { token, version, os } = ctx.body;
    const g = db.prepare('SELECT * FROM device_groups WHERE token = ?').get(String(token || ''));
    if (!g) return fail(ctx.res, 'token 无效', 401);
    const ip = clientIp(ctx);
    let d = db.prepare('SELECT * FROM devices WHERE group_id = ? AND ip = ?').get(g.id, ip);
    if (!d) {
      const info = db.prepare('INSERT INTO devices(group_id,ip,name,last_seen,version,os) VALUES(?,?,?,?,?,?)')
        .run(g.id, ip, ip, now(), version || '', os || '');
      d = db.prepare('SELECT * FROM devices WHERE id = ?').get(info.lastInsertRowid);
    } else {
      db.prepare('UPDATE devices SET last_seen=?, version=?, os=? WHERE id=?').run(now(), version || '', os || '', d.id);
    }
    ok(ctx.res, {
      device_id: d.id,
      group: { id: g.id, name: g.name, role: g.role, port_range: g.port_range, multiplier: g.multiplier },
    });
  });

  /* 删除单台设备记录（探针页掉线机器的「删除」按钮）。
     只删面板里这条记录，不动节点上的程序；节点 agent 还在跑的话，下一次心跳会按（组, IP）
     重新插入，页面就自动恢复显示，不需要重装。 */
  on('DELETE', '/api/v1/admin/devices/:id', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权访问', 403);
    const d = db.prepare('SELECT * FROM devices WHERE id = ?').get(Number(ctx.params.id));
    if (!d) return fail(ctx.res, '设备不存在', 404);
    db.prepare('DELETE FROM devices WHERE id = ?').run(d.id);
    try { db.prepare('DELETE FROM diag_tasks WHERE device_id = ?').run(d.id); } catch (e) {}
    ok(ctx.res, { id: d.id });
  });

  /* 设备组隧道参数（前端 tunnel-ui.js 读写） */
  on('GET', '/api/v1/admin/devices/groups/:id/tunnel', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权访问', 403);
    ok(ctx.res, groupTunnel(ctx.params.id));
  });
  on('PUT', '/api/v1/admin/devices/groups/:id/tunnel', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权访问', 403);
    const b = ctx.body || {};
    db.prepare('UPDATE device_groups SET protocol=?, tunnel_port=?, tunnel_sni=? WHERE id=?')
      .run(String(b.protocol || 'none'), Number(b.tunnel_port || 0), String(b.tunnel_sni || ''), Number(ctx.params.id));
    ok(ctx.res, {});
  });

  /* 轻量版本探测：节点每 2 秒问一次，变了才拉全量 config */
  on('GET', '/api/v1/agent/config_ver', (ctx) => {
    const g = db.prepare('SELECT * FROM device_groups WHERE token = ?').get(String(ctx.query.token || ''));
    if (!g) return fail(ctx.res, 'token 无效', 401);
    const total = db.prepare('SELECT COALESCE(SUM(rev),0) r FROM rules_rev').get().r || 0;
    const dev = db.prepare('SELECT COUNT(*) c FROM devices').get().c || 0;
    /* 组参数与设备数也进版本号：隧道参数改了、出口机器上下线都能触发重拉 */
    ok(ctx.res, { ver: [total, dev, g.multiplier, g.protocol, g.tunnel_port, g.tunnel_sni, Math.floor(now() / 3600000)].join('.') });
  });

  on('GET', '/api/v1/agent/config', (ctx) => {
    const g = db.prepare('SELECT * FROM device_groups WHERE token = ?').get(String(ctx.query.token || ''));
    if (!g) return fail(ctx.res, 'token 无效', 401);
    const DEF_TP = { tls: 8443, tls_simple: 8443, ws: 8080, http: 8081 };
    const entries = db.prepare(`SELECT r.*, u.speed_mbps user_speed FROM rules r
      LEFT JOIN users u ON u.id = r.user_id
      WHERE r.group_id = ? AND r.status = 'active'`).all(g.id);
    const rules = [];
    const tunnelRules = [];
    const pending = [];
    for (const r of entries) {
      let addr = r.target_addr, port = r.target_port, tunnel = null;
      if (r.out_group_id) {
        const og = db.prepare('SELECT * FROM device_groups WHERE id = ?').get(r.out_group_id) || {};
        const tc = groupTunnel(r.out_group_id);
        const proto = String(tc.protocol || 'none');
        const ip = outDeviceIp(r.out_group_id);
        if (proto !== 'none') {
          /* 隧道模式：这条规则不交给 agent（不做 iptables），由 tunneld 用协议封装到出口 */
          if (!ip) { pending.push({ id: r.id, reason: '出口设备离线/未接入' }); continue; }
          tunnel = {
            proto, host: ip, port: Number(tc.tunnel_port || DEF_TP[proto] || 8443),
            sni: String(tc.tunnel_sni || ''), token: String(og.token || ''),
          };
          tunnelRules.push({ id: r.id, port: r.port, tunnel });
          continue;
        }
        if (!ip || !r.relay_port) { pending.push({ id: r.id, reason: !ip ? '出口设备离线/未接入' : '缺少中转端口' }); continue; }
        addr = ip; port = r.relay_port;
      }
      rules.push({
        id: r.id, port: r.port, target_addr: addr, target_port: port,
        protocol: r.protocol, speed: ruleSpeed(r, r.user_speed), tunnel,
      });
    }
    /* 隧道模式：出口只开一个隧道端口（tls/ws/http），规则目标按 handshake 里的 rule id 查本地表 */
    const gtc = groupTunnel(g.id);
    const gp = String(gtc.protocol || 'none');
    const tunnels = gp !== 'none' ? [{ proto: gp, port: Number(gtc.tunnel_port || DEF_TP[gp] || 8443) }] : [];
    /* 隧道模式下出口仍需要「rule id -> 真实目标」这张表（不开放端口，只按握手查表） */
    const targets = {};
    if (gp !== 'none') {
      for (const r of db.prepare(`SELECT id,target_addr,target_port FROM rules
        WHERE out_group_id = ? AND status = 'active'`).all(g.id)) {
        targets[r.id] = `${r.target_addr}:${r.target_port}`;
      }
    }
    /* 直连模式（protocol=none）：出口保留每规则 relay_port 的 DNAT 老通道 */
    const relays = gp !== 'none' ? [] : db.prepare(`SELECT r.* FROM rules r
      WHERE r.out_group_id = ? AND r.status = 'active' AND r.relay_port > 0`).all(g.id)
      .map((r) => ({
        id: r.id, port: r.relay_port, target_addr: r.target_addr, target_port: r.target_port,
        protocol: r.protocol, speed: 0, tunnel: false,
      }));
    ok(ctx.res, { rules, tunnel_rules: tunnelRules, relays, tunnels, targets, pending, role: g.role, multiplier: g.multiplier, server_time: now() });
  });

  on('POST', '/api/v1/agent/report', (ctx) => {
    const g = db.prepare('SELECT * FROM device_groups WHERE token = ?').get(String(ctx.body.token || ''));
    if (!g) return fail(ctx.res, 'token 无效', 401);
    const stats = ctx.body.stats || {};
    const day = new Date(now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    for (const [idStr, rawObj] of Object.entries(stats)) {
      const id = Number(idStr);
      const raw = Number((rawObj && rawObj.total) || rawObj || 0);
      const r = db.prepare('SELECT * FROM rules WHERE id = ? AND group_id = ?').get(id, g.id);
      if (!r) continue;
      const factor = trafficFactor(g.multiplier);
      const newUsed = raw * factor;
      // 节点重启后 iptables 计数器会归零：raw 回退时按新计数器重新起算
      const prevUsed = r.used_bytes || 0;
      const delta = raw < (r.raw_bytes || 0) ? newUsed : Math.max(0, newUsed - prevUsed);
      const accUsed = prevUsed + delta;
      db.prepare('UPDATE rules SET raw_bytes = ?, used_bytes = ? WHERE id = ?').run(raw, accUsed, id);
      if (delta <= 0) continue;
      const u = db.prepare('SELECT * FROM users WHERE id = ?').get(r.user_id);
      if (u) {
        const used = u.traffic_used + delta;
        db.prepare('UPDATE users SET traffic_used = ? WHERE id = ?').run(used, u.id);
        db.prepare(`INSERT INTO stat_day(day,user_id,bytes) VALUES(?,?,?)
           ON CONFLICT(day,user_id) DO UPDATE SET bytes = bytes + excluded.bytes`).run(day, u.id, delta);
        if (u.traffic_total > 0 && used >= u.traffic_total) {
          db.prepare(`UPDATE rules SET status = 'exceeded' WHERE user_id = ? AND status = 'active'`).run(u.id);
        }
      }
    }
    ok(ctx.res, {});
  });

  on('POST', '/api/v1/agent/heartbeat', (ctx) => {
    const g = db.prepare('SELECT * FROM device_groups WHERE token = ?').get(String(ctx.body.token || ''));
    if (!g) return fail(ctx.res, 'token 无效', 401);
    const ip = clientIp(ctx);
    let d = db.prepare('SELECT * FROM devices WHERE group_id = ? AND ip = ?').get(g.id, ip);
    if (!d && ip) {
      const info = db.prepare('INSERT INTO devices(group_id,ip,name,last_seen) VALUES(?,?,?,?)')
        .run(g.id, ip, ip, now());
      d = db.prepare('SELECT * FROM devices WHERE id = ?').get(info.lastInsertRowid);
    }
    if (!d) return ok(ctx.res, {});

    const t = now();
    const m = ctx.body.metrics || {};
    const num = (v) => {
      if (v === undefined || v === null || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };
    const sets = ['last_seen = ?'];
    const vals = [t];
    const set = (col, v) => { if (v !== null && v !== undefined) { sets.push(`${col} = ?`); vals.push(v); } };

    const cpu = num(m.cpu), mem = num(m.mem), disk = num(m.disk), uptime = num(m.uptime);
    set('cpu', cpu === null ? null : Math.max(0, Math.min(100, cpu)));
    set('mem', mem === null ? null : Math.max(0, Math.min(100, mem)));
    set('disk', disk === null ? null : Math.max(0, Math.min(100, disk)));
    set('uptime', uptime === null ? null : Math.max(0, Math.round(uptime)));
    if (m.ip4) { set('ip4', String(m.ip4).slice(0, 64)); if (!d.ip) set('ip', String(m.ip4).slice(0, 64)); }
    if (m.ip6) set('ip6', String(m.ip6).slice(0, 64));
    if (m.region4 && /^[A-Za-z]{2}$/.test(String(m.region4))) set('region4', String(m.region4).toUpperCase());
    if (m.region6 && /^[A-Za-z]{2}$/.test(String(m.region6))) set('region6', String(m.region6).toUpperCase());
    if (m.version) set('version', String(m.version).slice(0, 40));
    if (m.os) set('os', String(m.os).slice(0, 20));

    /* 网卡累计字节 → 实时速率 + 累计流量。三重防御，否则累计会被灌成天文数字：
       1) agent 读不到网卡时会报 0，这种 0 不是真的归零，直接忽略样本，
          避免下一次真实值被当成一次“整机累计”的巨额增量（这正是 13.88TB 的来源）；
       2) 计数器回退（机器重启）只重新起算，不再把当前累计整段加进去；
       3) 单次增量超过 100Gbps×dt 视为异常跳变（例如网卡名切换），只更新基准、不记账。 */
    const prevT = Number(d.last_metrics || 0);
    const dt = prevT > 0 && t > prevT ? (t - prevT) / 1000 : 0;
    const MAX_BPS = 100 * 1024 * 1024 * 1024;   // 100Gbps
    const capBytes = dt > 0 ? (MAX_BPS / 8) * dt : 0;
    const nu = num(m.net_up), nd = num(m.net_down);
    let touchedNet = false;
    const accNet = (v, netCol, trafficCol, speedCol, lastCol) => {
      if (v === null) return;
      const prev = Number(d[netCol] || 0);
      if (v === 0 && prev > 0) return;
      let inc = prevT > 0 && v > prev ? v - prev : 0;
      if (capBytes > 0 && inc > capBytes) inc = 0;
      set(trafficCol, Number(d[trafficCol] || 0) + inc);
      set(netCol, v);
      set(lastCol, v);
      set(speedCol, dt > 0 ? Math.min(100000, (inc * 8) / dt / 1e6) : 0);
      touchedNet = true;
    };
    accNet(nu, 'net_up', 'traffic_up', 'speed_up', 'last_net_up');
    accNet(nd, 'net_down', 'traffic_down', 'speed_down', 'last_net_down');
    if (touchedNet) set('last_metrics', t);

    db.prepare(`UPDATE devices SET ${sets.join(', ')} WHERE id = ?`).run(...vals, d.id);
    ok(ctx.res, {});
  });
};
