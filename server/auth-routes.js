'use strict';
/* 账号路由：登录 / 注册 / 游客站点信息 / 用户信息 / 改密码 / 用户端规则列表 */
module.exports = (api) => {
  const { db, on, ok, fail, now, rnd, hashPw, publicUser, siteAll, siteGet, DAY, GB } = api;

  const SESSION_TTL = 7 * DAY;

  function newSession(userId) {
    const token = rnd(24);
    db.prepare('INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES(?,?,?,?)')
      .run(token, userId, now(), now() + SESSION_TTL);
    return token;
  }

  /* 用户信息（含当前规则数，供主页/个人中心展示） */
  function userInfoWithCount(u) {
    const pub = publicUser(u);
    pub.rule_count = db.prepare('SELECT COUNT(*) c FROM rules WHERE user_id = ?').get(u.id).c;
    return pub;
  }

  /* 游客可读的站点信息（不含后台私密项） */
  on('GET', '/api/v1/guest/site_info', (ctx) => {
    const all = siteAll();
    delete all.init;
    delete all.panel_url;
    ok(ctx.res, Object.assign({
      name: 'NyanLike 转发面板', notice: '', allow_register: true, invite_only: false,
      traffic_mode: 'half', allow_user_out: true, allow_lg: true, min_recharge: 1,
    }, all));
  });

  on('POST', '/api/v1/auth/login', (ctx) => {
    const b = ctx.body || {};
    const name = String(b.username || '').trim();
    const pw = String(b.password || '');
    if (!name || !pw) return fail(ctx.res, '用户名和密码不能为空');
    const u = db.prepare('SELECT * FROM users WHERE username = ?').get(name);
    if (!u || u.password !== hashPw(pw)) return fail(ctx.res, '用户名或密码错误', 401);
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now(), u.id);
    u.last_login_at = now();
    ok(ctx.res, { token: newSession(u.id), user: userInfoWithCount(u) });
  });

  on('POST', '/api/v1/auth/logout', (ctx) => {
    const h = ctx.req.headers.authorization || '';
    if (h.startsWith('Bearer ')) db.prepare('DELETE FROM sessions WHERE token = ?').run(h.slice(7));
    ok(ctx.res, {});
  });

  on('POST', '/api/v1/auth/register', (ctx) => {
    const b = ctx.body || {};
    const name = String(b.username || '').trim();
    const pw = String(b.password || '');
    if (!/^[A-Za-z0-9_-]{3,20}$/.test(name)) return fail(ctx.res, '用户名需为 3-20 位字母、数字或下划线');
    if (pw.length < 6) return fail(ctx.res, '密码至少 6 位');
    if (!siteGet('allow_register', true)) return fail(ctx.res, '本站暂未开放注册，请联系管理员');
    const invite = String(b.invite || '').trim();
    if (siteGet('invite_only', false) && !invite) return fail(ctx.res, '本站仅限邀请注册，请填写邀请码');
    if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(name)) return fail(ctx.res, '用户名已存在');

    let inviter = null;
    if (invite) {
      inviter = db.prepare('SELECT * FROM users WHERE invite_code = ?').get(invite);
      if (!inviter) return fail(ctx.res, '邀请码无效');
    }

    const groupId = Number(siteGet('default_group_id', 2) || 2);
    const g = db.prepare('SELECT * FROM groups WHERE id = ?').get(groupId) || { max_rules: 3 };
    const trialDays = Number(siteGet('register_trial_days', 1) || 0);
    const trialGb = Number(siteGet('register_trial_gb', 5) || 0);
    const expired = trialDays > 0 ? now() + trialDays * DAY : 0;

    const info = db.prepare(`INSERT INTO users(username,password,role,group_id,expired_at,traffic_total,max_rules,speed_mbps,balance,invite_code,invited_by,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      name, hashPw(pw), 'user', groupId, expired, trialGb * GB, Number(g.max_rules || 3), 0, 0,
      rnd(6), inviter ? inviter.id : 0, now());

    if (inviter) {
      const reward = Number(siteGet('invite_reward', 0) || 0);
      db.prepare('INSERT INTO invites(inviter_id,invitee_id,reward,created_at) VALUES(?,?,?,?)')
        .run(inviter.id, info.lastInsertRowid, reward, now());
      if (reward > 0) db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(reward, inviter.id);
    }
    ok(ctx.res, { id: info.lastInsertRowid });
  });

  on('GET', '/api/v1/user/info', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    ok(ctx.res, userInfoWithCount(ctx.user));
  });

  on('POST', '/api/v1/user/password', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const b = ctx.body || {};
    if (ctx.user.password !== hashPw(String(b.old_password || ''))) return fail(ctx.res, '原密码错误');
    const np = String(b.new_password || '');
    if (np.length < 6) return fail(ctx.res, '新密码至少 6 位');
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashPw(np), ctx.user.id);
    ok(ctx.res, {});
  });

  /* 用户端规则列表（含分组/出口/在线设备数/账号限速） */
  on('GET', '/api/v1/user/rules', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const u = ctx.user;
    const rows = db.prepare(`SELECT r.*, g.name group_name, g.multiplier, g.connect_addr, og.name out_group_name
      FROM rules r
      LEFT JOIN device_groups g ON g.id = r.group_id
      LEFT JOIN device_groups og ON og.id = r.out_group_id
      WHERE r.user_id = ? ORDER BY r.sort, r.id`).all(u.id);
    const online = (gid) => db.prepare('SELECT COUNT(*) c FROM devices WHERE group_id = ? AND last_seen > ?')
      .get(gid, now() - 60000).c;
    const list = rows.map((r) => ({
      id: r.id, name: r.name || ('规则#' + r.id), tag: r.tag || '', status: r.status,
      group_id: r.group_id, group_name: r.group_name || '-', multiplier: r.multiplier || 1,
      port: r.port, target: `${r.target_addr}:${r.target_port}`,
      target_addr: r.target_addr, target_port: r.target_port, protocol: r.protocol,
      connect_addr: r.connect_addr || '',
      out_group_id: r.out_group_id || 0, out_group_name: r.out_group_name || '',
      relay_port: r.relay_port || 0, speed_mbps: r.speed_mbps || 0,
      used_bytes: r.used_bytes || 0, device_count: online(r.group_id),
    }));
    const groups = db.prepare('SELECT id, name, role, multiplier FROM device_groups ORDER BY sort, id').all();
    ok(ctx.res, {
      list, groups,
      stats: {
        traffic_used: u.traffic_used, traffic_total: u.traffic_total, expired_at: u.expired_at,
        rule_count: list.length, max_rules: u.max_rules, speed_mbps: u.speed_mbps || 0,
      },
    });
  });
};
