'use strict';
/* 账号路由：登录 / 注册 / 游客站点信息 / 用户信息 / 改密码 */
module.exports = (api) => {
  const { db, on, ok, fail, now, rnd, hashPw, publicUser, siteAll, siteGet, siteSet, DAY, GB } = api;

  const SESSION_TTL = 7 * DAY;

  function newSession(userId) {
    const token = rnd(24);
    db.prepare('INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES(?,?,?,?)')
      .run(token, userId, now(), now() + SESSION_TTL);
    return token;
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
    ok(ctx.res, { token: newSession(u.id), user: publicUser(u) });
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
    if (siteGet('invite_only', false) && !String(b.invite || '').trim()) return fail(ctx.res, '本站仅限邀请注册，请填写邀请码');
    if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(name)) return fail(ctx.res, '用户名已存在');

    let inviter = null;
    if (String(b.invite || '').trim()) {
      inviter = db.prepare('SELECT * FROM users WHERE invite_code = ?').get(String(b.invite).trim());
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
    ok(ctx.res, { id: info.lastInsertRowid, invite_code: db.prepare('SELECT invite_code FROM users WHERE id = ?').get(info.lastInsertRowid).invite_code });
  });

  on('GET', '/api/v1/user/info', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    ok(ctx.res, publicUser(ctx.user));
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
};
