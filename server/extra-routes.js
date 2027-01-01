'use strict';
/* 补充接口：nyaa「管理 > 推送通知」与「管理 > 邀请记录」对应的数据来源。
   由 ws-routes.js 末尾 require 进来，避免改动 server.js 的路由注册表。 */

module.exports = (api) => {
  const { db, on, ok, fail, now } = api;

  /* 通知表（旧库自动创建） */
  db.prepare(`CREATE TABLE IF NOT EXISTS notices(
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, content TEXT,
    enabled INTEGER DEFAULT 1, created_by INTEGER, created_at INTEGER)`).run();

  const isAdmin = (ctx) => !!(ctx.user && ctx.user.role === 'admin');

  /* 用户可见的通知列表 */
  on('GET', '/api/v1/user/notices', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const list = db.prepare('SELECT id,title,content,enabled,created_at FROM notices WHERE enabled=1 ORDER BY id DESC LIMIT 50').all();
    ok(ctx.res, { list });
  });

  /* 管理端：列表 */
  on('GET', '/api/v1/admin/notices', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    ok(ctx.res, { list: db.prepare('SELECT * FROM notices ORDER BY id DESC LIMIT 200').all() });
  });

  /* 管理端：新增 */
  on('POST', '/api/v1/admin/notices', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    const b = ctx.body || {};
    const title = String(b.title || '').trim();
    if (!title) return fail(ctx.res, '标题不能为空');
    const r = db.prepare('INSERT INTO notices(title,content,enabled,created_by,created_at) VALUES(?,?,?,?,?)')
      .run(title, String(b.content || ''), Number(b.enabled) === 0 ? 0 : 1, ctx.user.id, now());
    ok(ctx.res, { id: Number(r.lastInsertRowid) });
  });

  /* 管理端：编辑 / 启停 */
  on('PUT', '/api/v1/admin/notices/:id', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    const id = Number(ctx.params.id);
    const n = db.prepare('SELECT * FROM notices WHERE id = ?').get(id);
    if (!n) return fail(ctx.res, '通知不存在', 404);
    const b = ctx.body || {};
    const pick = (v, d) => (v === undefined ? d : v);
    db.prepare('UPDATE notices SET title=?, content=?, enabled=? WHERE id=?')
      .run(String(pick(b.title, n.title)), String(pick(b.content, n.content)), Number(pick(b.enabled, n.enabled)) ? 1 : 0, id);
    ok(ctx.res, {});
  });

  /* 管理端：删除 */
  on('DELETE', '/api/v1/admin/notices/:id', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    db.prepare('DELETE FROM notices WHERE id = ?').run(Number(ctx.params.id));
    ok(ctx.res, {});
  });

  /* 设备组拖拽排序：按前端行顺序写 sort（1..n），列表接口按 sort 排序即可持久 */
  on('POST', '/api/v1/admin/devices/groups/sort', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    const ids = ((ctx.body && ctx.body.ids) || []).map(Number).filter(Boolean);
    if (!ids.length) return fail(ctx.res, '缺少 ids');
    const up = db.prepare('UPDATE device_groups SET sort = ? WHERE id = ?');
    ids.forEach((id, i) => up.run(i + 1, id));
    ok(ctx.res, { count: ids.length });
  });

  /* 邀请记录：用户维度（本人邀请的） */
  on('GET', '/api/v1/user/invites', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const rows = db.prepare(`SELECT i.id, i.inviter_id, i.invitee_id, i.reward, i.created_at,
        u.username AS invitee_name
      FROM invites i LEFT JOIN users u ON u.id = i.invitee_id
      WHERE i.inviter_id = ? ORDER BY i.id DESC LIMIT 200`).all(ctx.user.id);
    const total = rows.reduce((s, r) => s + Number(r.reward || 0), 0);
    ok(ctx.res, { list: rows, total_reward: total, invite_code: ctx.user.invite_code || '' });
  });

  /* 重置本人邀请码：生成新的 6 位码（不含易混淆字符），返回新码 */
  on('POST', '/api/v1/user/invite/reset', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    const AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const gen = () => {
      let s = '';
      for (let i = 0; i < 6; i++) s += AB[Math.floor(Math.random() * AB.length)];
      return s;
    };
    let code = gen();
    for (let i = 0; i < 8; i++) {
      if (!db.prepare('SELECT id FROM users WHERE invite_code = ?').get(code)) break;
      code = gen();
    }
    db.prepare('UPDATE users SET invite_code = ? WHERE id = ?').run(code, ctx.user.id);
    ok(ctx.res, { invite_code: code });
  });

  /* ===== 推送通知配置（Telegram 通道 + 设备离线通知） =====
     site 表 key=push_config，结构：
     {telegram:{enabled,token,webhook},
      offline:{grace:{enabled,value},keep:{enabled,value},groups:{"<groupId>":{grace:{...},keep:{...}}}}} */
  const PUSH_KEY = 'push_config';
  const defPush = {
    telegram: { enabled: false, token: '', webhook: '' },
    offline: {
      grace: { enabled: false, value: 20 },
      keep: { enabled: false, value: 86400 },
      groups: {}
    }
  };
  const readPush = () => {
    const row = db.prepare('SELECT value FROM site WHERE key = ?').get(PUSH_KEY);
    let cfg = null;
    try { cfg = JSON.parse((row && row.value) || 'null'); } catch (e) { cfg = null; }
    if (!cfg || typeof cfg !== 'object') return JSON.parse(JSON.stringify(defPush));
    const d = JSON.parse(JSON.stringify(defPush));
    const t = cfg.telegram || {};
    d.telegram.enabled = !!t.enabled;
    d.telegram.token = String(t.token || '');
    d.telegram.webhook = String(t.webhook || '');
    const o = cfg.offline || {};
    ['grace', 'keep'].forEach((k) => {
      const src = o[k] || {};
      d.offline[k] = {
        enabled: !!src.enabled,
        value: Math.max(1, Number(src.value) || d.offline[k].value)
      };
    });
    const gs = o.groups && typeof o.groups === 'object' ? o.groups : {};
    Object.keys(gs).forEach((gid) => {
      const g = gs[gid] || {};
      d.offline.groups[gid] = {
        grace: { enabled: !!(g.grace && g.grace.enabled), value: Math.max(1, Number(g.grace && g.grace.value) || 20) },
        keep: { enabled: !!(g.keep && g.keep.enabled), value: Math.max(1, Number(g.keep && g.keep.value) || 86400) }
      };
    });
    return d;
  };

  on('GET', '/api/v1/admin/push-config', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    ok(ctx.res, readPush());
  });

  on('PUT', '/api/v1/admin/push-config', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    const b = ctx.body || {};
    const cur = readPush();
    const t = b.telegram;
    if (t && typeof t === 'object') {
      cur.telegram.enabled = !!t.enabled;
      if (t.token !== undefined) cur.telegram.token = String(t.token || '').trim();
      if (t.webhook !== undefined) cur.telegram.webhook = String(t.webhook || '').trim();
      if (cur.telegram.enabled && !cur.telegram.token) return fail(ctx.res, '启用 Telegram Bot 前请先填写 Bot Token');
    }
    const o = b.offline;
    if (o && typeof o === 'object') {
      ['grace', 'keep'].forEach((k) => {
        const src = o[k];
        if (!src || typeof src !== 'object') return;
        cur.offline[k].enabled = !!src.enabled;
        if (src.value !== undefined) cur.offline[k].value = Math.max(1, Number(src.value) || cur.offline[k].value);
      });
      if (o.groups && typeof o.groups === 'object') {
        Object.keys(o.groups).forEach((gid) => {
          const g = o.groups[gid] || {};
          ['grace', 'keep'].forEach((k) => {
            const src = g[k];
            if (!src || typeof src !== 'object') return;
            const prev = (cur.offline.groups[gid] && cur.offline.groups[gid][k]) || { enabled: false, value: k === 'grace' ? 20 : 86400 };
            cur.offline.groups[gid] = cur.offline.groups[gid] || {};
            cur.offline.groups[gid][k] = {
              enabled: !!src.enabled,
              value: Math.max(1, Number(src.value === undefined ? prev.value : src.value) || prev.value)
            };
          });
        });
      }
    }
    db.prepare('INSERT INTO site(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
      .run(PUSH_KEY, JSON.stringify(cur));
    ok(ctx.res, cur);
  });

  /* 邀请记录：管理端全量 */
  on('GET', '/api/v1/admin/invites', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    const rows = db.prepare(`SELECT i.id, i.inviter_id, i.invitee_id, i.reward, i.created_at,
        a.username AS inviter_name, b.username AS invitee_name
      FROM invites i LEFT JOIN users a ON a.id = i.inviter_id LEFT JOIN users b ON b.id = i.invitee_id
      ORDER BY i.id DESC LIMIT 500`).all();
    ok(ctx.res, { list: rows });
  });

  /* 邀请记录：管理端删除单条 */
  on('DELETE', '/api/v1/admin/invites/:id', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    const r = db.prepare('DELETE FROM invites WHERE id = ?').run(Number(ctx.params.id));
    ok(ctx.res, { removed: Number(r.changes || 0) });
  });

  /* ===== TLS 入站（站点级） =====
     site 表 key=tls_entry，值形如 {"enabled":true,"domain":"*.example.com","port":443,"mode":"acme"}
     规则页「TLS 入站: 未开启」点开就是这个面板；管理员可改，普通用户只读。 */
  const TLS_KEY = 'tls_entry';
  const readTls = () => {
    const row = db.prepare('SELECT value FROM site WHERE key = ?').get(TLS_KEY);
    let cfg = {};
    try { cfg = JSON.parse((row && row.value) || '{}') || {}; } catch (e) { cfg = {}; }
    return {
      enabled: !!cfg.enabled,
      domain: String(cfg.domain || ''),
      port: Number(cfg.port || 443),
      mode: cfg.mode === 'manual' ? 'manual' : 'acme',
      note: String(cfg.note || ''),
    };
  };

  on('GET', '/api/v1/user/tls-entry', (ctx) => {
    if (!ctx.user) return fail(ctx.res, '请先登录', 401);
    ok(ctx.res, Object.assign(readTls(), { is_admin: isAdmin(ctx) }));
  });

  on('GET', '/api/v1/admin/tls-entry', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    ok(ctx.res, Object.assign(readTls(), { is_admin: true }));
  });

  on('PUT', '/api/v1/admin/tls-entry', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    const b = ctx.body || {};
    const cur = readTls();
    const domain = b.domain === undefined ? cur.domain : String(b.domain || '').trim();
    const enabled = b.enabled === undefined ? cur.enabled : !!Number(b.enabled) || b.enabled === true;
    if (enabled && !domain) return fail(ctx.res, '启用 TLS 入站需要先填入口域名');
    const next = {
      enabled,
      domain,
      port: Math.max(1, Math.min(65535, Number(b.port === undefined ? cur.port : b.port) || 443)),
      mode: (b.mode === undefined ? cur.mode : b.mode) === 'manual' ? 'manual' : 'acme',
      note: b.note === undefined ? cur.note : String(b.note || ''),
    };
    db.prepare('INSERT INTO site(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
      .run(TLS_KEY, JSON.stringify(next));
    ok(ctx.res, next);
  });

  /* 管理端：强制用户下线（清空该用户所有会话） */
  on('POST', '/api/v1/admin/users/:id/kick', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    const id = Number(ctx.params.id);
    const u = db.prepare('SELECT id,username FROM users WHERE id = ?').get(id);
    if (!u) return fail(ctx.res, '用户不存在', 404);
    const r = db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    ok(ctx.res, { username: u.username, removed: Number(r.changes || 0) });
  });

  /* 管理端：清空流量（设备组维度，group_id 省略即全站） */
  on('POST', '/api/v1/admin/clear-traffic', (ctx) => {
    if (!isAdmin(ctx)) return fail(ctx.res, '无权访问', 403);
    const gid = ctx.body && ctx.body.group_id ? Number(ctx.body.group_id) : 0;
    const r = gid
      ? db.prepare('UPDATE rules SET used_bytes = 0, raw_bytes = 0 WHERE group_id = ?').run(gid)
      : db.prepare('UPDATE rules SET used_bytes = 0, raw_bytes = 0').run();
    ok(ctx.res, { cleared: Number(r.changes || 0), group_id: gid || null });
  });
};
