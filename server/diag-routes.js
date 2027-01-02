'use strict';
/* ============================================================
   规则诊断（与 nyaa 同机制）：面板下发任务 → 节点 Agent 真实 TCP connect 目标
   → 回收耗时，前端按 nyaa 的「诊断结果」弹窗结构渲染。

   返回结构：
   {
     task_count: 4,
     inbound:  { gid, gn, result: [{ name, result }] },
     outbounds:{ gid, gn, result: [...] } | null,
     backend:  ['发出任务 4', '发出失败 0', '回收任务 4']
   }
   ============================================================ */
module.exports = (api) => {
  const { db, on, ok, fail, now, siteGet } = api;

  db.exec(`CREATE TABLE IF NOT EXISTS diag_tasks(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rule_id INTEGER DEFAULT 0, group_id INTEGER DEFAULT 0, device_id INTEGER DEFAULT 0,
    kind TEXT DEFAULT 'in', targets TEXT DEFAULT '[]', status TEXT DEFAULT 'queued',
    created INTEGER DEFAULT 0, sent_at INTEGER DEFAULT 0, done_at INTEGER DEFAULT 0, result TEXT DEFAULT ''
  )`);
  try { db.exec('CREATE INDEX IF NOT EXISTS idx_diag_group ON diag_tasks(group_id, status)'); } catch (e) {}

  const DEF_TP = { tls: 8443, tls_simple: 8443, ws: 8080, http: 8081 };
  const ONLINE_MS = 60000;
  const WAIT_MS = 2200;           /* 诊断请求最多等节点这么久 */
  const POLL_MAX = 25;            /* agent 长轮询最长挂起秒数 */
  const hideIp = () => Number(siteGet('diagnose_hide_ip', 1)) !== 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* 挂在长轮询上的 agent 请求：group_id -> [{res, deviceId, resolve, timer}] */
  const waiters = new Map();

  const packTask = (t) => ({
    id: t.id, rule_id: t.rule_id, kind: t.kind,
    targets: (() => { try { return JSON.parse(t.targets || '[]'); } catch (e) { return []; } })(),
  });

  /* 取该设备的一个排队任务。
     之前这里有一条「找不到自己设备就领组内任意任务」的兜底，导致多台机器互相抢任务，
     A 机器的耗时被算到 B 机器名下（表现为同一台机器数值高高低低、时有时无），现在只允许
     领自己的；解析不到设备（deviceId=0）的只能领未绑定设备的任务。 */
  function takeTask(gid, deviceId) {
    const t = deviceId
      ? db.prepare(`SELECT * FROM diag_tasks WHERE group_id = ? AND device_id = ? AND status = 'queued' ORDER BY id LIMIT 1`).get(gid, deviceId)
      : db.prepare(`SELECT * FROM diag_tasks WHERE group_id = ? AND device_id = 0 AND status = 'queued' ORDER BY id LIMIT 1`).get(gid);
    if (!t) return null;
    db.prepare('UPDATE diag_tasks SET status = ?, sent_at = ?, device_id = ? WHERE id = ?')
      .run('sent', now(), deviceId || t.device_id, t.id);
    return db.prepare('SELECT * FROM diag_tasks WHERE id = ?').get(t.id);
  }

  function detach(gid, w) {
    if (w.timer) { clearTimeout(w.timer); w.timer = null; }
    const arr = waiters.get(gid);
    if (!arr) return;
    const i = arr.indexOf(w);
    if (i >= 0) arr.splice(i, 1);
    if (!arr.length) waiters.delete(gid);
  }

  /* 把排队任务推给正在长轮询的 agent（多个设备都挂着时要一次全推完，
     否则第二个设备要等下一个长轮询（20 秒）才能拿到任务，结果就是迟迟不回收） */
  function dispatch(gid) {
    const arr = (waiters.get(gid) || []).slice();
    let sent = 0;
    for (const w of arr) {
      const t = takeTask(gid, w.deviceId);
      if (!t) continue;
      detach(gid, w);
      if (!w.res.writableEnded) ok(w.res, { task: packTask(t) });
      try { w.resolve(); } catch (e) {}
      sent += 1;
    }
    return sent > 0;
  }

  /* ---------------- Agent 端：领任务 / 回结果 ---------------- */
  const clientIp = (ctx) => (ctx.req.headers['x-real-ip'] || ctx.req.socket.remoteAddress || '').replace('::ffff:', '');

  on('GET', '/api/v1/agent/task', (ctx) => {
    const g = db.prepare('SELECT * FROM device_groups WHERE token = ?').get(String(ctx.query.token || ''));
    if (!g) return fail(ctx.res, 'token 无效', 401);
    const ip = clientIp(ctx);
    const dev = ip ? db.prepare('SELECT * FROM devices WHERE group_id = ? AND ip = ?').get(g.id, ip) : null;
    const deviceId = dev ? dev.id : 0;
    if (dev) db.prepare('UPDATE devices SET last_seen = ? WHERE id = ?').run(now(), dev.id);

    const t = takeTask(g.id, deviceId);
    if (t) return ok(ctx.res, { task: packTask(t) });

    const wait = Math.min(POLL_MAX, Math.max(1, Number(ctx.query.wait || 15)));
    return new Promise((resolve) => {
      const w = { res: ctx.res, deviceId, resolve, timer: null };
      w.timer = setTimeout(() => {
        detach(g.id, w);
        if (!ctx.res.writableEnded) ok(ctx.res, { task: null });
        resolve();
      }, wait * 1000);
      const arr = waiters.get(g.id) || [];
      arr.push(w);
      waiters.set(g.id, arr);
      ctx.res.on('close', () => { detach(g.id, w); resolve(); });
    });
  });

  on('POST', '/api/v1/agent/diag', (ctx) => {
    const g = db.prepare('SELECT * FROM device_groups WHERE token = ?').get(String(ctx.body.token || ''));
    if (!g) return fail(ctx.res, 'token 无效', 401);
    const t = db.prepare('SELECT * FROM diag_tasks WHERE id = ? AND group_id = ?')
      .get(Number(ctx.body.task_id || 0), g.id);
    if (!t) return fail(ctx.res, '任务不存在', 404);
    db.prepare('UPDATE diag_tasks SET status = ?, done_at = ?, result = ? WHERE id = ?')
      .run('done', now(), JSON.stringify(ctx.body.results || []), t.id);
    ok(ctx.res, {});
  });

  /* ---------------- 诊断主流程 ---------------- */
  function entryTargets(rule) {
    if (rule.out_group_id) {
      const og = db.prepare('SELECT * FROM device_groups WHERE id = ?').get(rule.out_group_id);
      if (og) {
        const ip = api.outDeviceIp(og.id);
        if (ip) {
          const proto = String(og.protocol || 'none');
          const port = proto !== 'none'
            ? Number(og.tunnel_port || DEF_TP[proto] || 8443)
            : Number(rule.relay_port || 0);
          if (port) return [`${ip}:${port}`];
        }
      }
    }
    return [`${rule.target_addr}:${rule.target_port}`];
  }

  async function runDiagnose(rule) {
    const hide = hideIp();
    const plan = [{ gid: rule.group_id, kind: 'in', targets: entryTargets(rule), ids: [] }];
    if (rule.out_group_id) {
      plan.push({ gid: rule.out_group_id, kind: 'out', targets: [`${rule.target_addr}:${rule.target_port}`], ids: [] });
    }

    /* 清理 10 分钟前的任务，避免表膨胀 */
    db.prepare('DELETE FROM diag_tasks WHERE created < ?').run(now() - 10 * 60 * 1000);

    for (const p of plan) {
      /* 只给真实公网设备发任务：本机回环、内网地址、同 IP 重复注册的都不发，
         否则会出现一个组列出两条设备、其中一条永远不回传（弹窗里就多出一行 0/1 未回传） */
      const devs = db.prepare(`SELECT id, ip FROM devices WHERE group_id = ? AND last_seen > ?
        AND ip <> '' AND ip <> '127.0.0.1' AND ip <> '::1'
        AND ip NOT LIKE '10.%' AND ip NOT LIKE '192.168.%'
        ORDER BY id`).all(p.gid, now() - ONLINE_MS);
      const seen = new Set();
      for (const d of devs) {
        const key = String(d.ip || d.id);
        if (seen.has(key)) continue;
        seen.add(key);
        const info = db.prepare(`INSERT INTO diag_tasks(rule_id,group_id,device_id,kind,targets,status,created)
          VALUES(?,?,?,?,?,?,?)`)
          .run(Number(rule.id) || 0, p.gid, d.id, p.kind, JSON.stringify(p.targets), 'queued', now());
        p.ids.push(Number(info.lastInsertRowid));
      }
    }

    /* 先推给已经挂着的长轮询 agent；没有挂着的会在 agent 下次轮询时领走 */
    for (const p of plan) if (p.ids.length) dispatch(p.gid);

    const allIds = plan.flatMap((p) => p.ids);
    if (allIds.length) {
      const deadline = Date.now() + WAIT_MS;
      for (;;) {
        const done = db.prepare(`SELECT COUNT(*) c FROM diag_tasks WHERE id IN (${allIds.map(() => '?').join(',')}) AND status = 'done'`)
          .get(...allIds).c;
        if (done >= allIds.length) break;
        if (Date.now() > deadline) break;
        await sleep(80);
      }
    }

    const buildSide = (p) => {
      if (!p.ids.length) return null;
      const g = db.prepare('SELECT name FROM device_groups WHERE id = ?').get(p.gid) || {};
      const rows = p.ids.map((tid) => {
        const t = db.prepare('SELECT * FROM diag_tasks WHERE id = ?').get(tid) || {};
        let rs = [];
        try { rs = JSON.parse(t.result || '[]'); } catch (e) { rs = []; }
        const total = p.targets.length;
        const good = rs.filter((x) => x && x.ok).length;
        const lines = [`目标地址数: ${t.status === 'done' ? good : 0}/${total}`];
        if (!rs.length) {
          const a0 = p.targets[0] || '';
          lines.push(`[0] 节点未回传结果 地址: ${hide ? '[地址已隐藏]' : a0}`);
        }
        rs.forEach((x, i) => {
          const addr = hide ? '[地址已隐藏]' : String(x.addr || p.targets[i] || '');
          if (x && x.ok) lines.push(`[${i}] 用时 ${Number(x.ms) || 0} ms 地址: ${addr}`);
          else lines.push(`[${i}] 连接失败${x && x.err ? '（' + x.err + '）' : ''} 地址: ${addr}`);
        });
        return { name: String(t.device_id || 0), result: lines.join('\n') };
      });
      return { gid: p.gid, gn: g.name || '', result: rows };
    };

    const sent = allIds.length
      ? db.prepare(`SELECT COUNT(*) c FROM diag_tasks WHERE id IN (${allIds.map(() => '?').join(',')}) AND status IN ('sent','done')`)
        .get(...allIds).c
      : 0;
    const recv = allIds.length
      ? db.prepare(`SELECT COUNT(*) c FROM diag_tasks WHERE id IN (${allIds.map(() => '?').join(',')}) AND status = 'done'`)
        .get(...allIds).c
      : 0;

    return {
      task_count: allIds.length,
      inbound: buildSide(plan[0]),
      outbounds: plan[1] ? buildSide(plan[1]) : null,
      backend: [`发出任务 ${allIds.length}`, `发出失败 ${Math.max(0, allIds.length - sent)}`, `回收任务 ${recv}`],
    };
  }

  /* 站点设置：诊断结果里是否隐藏 IP（与 nyaa diagnose_hide_ip 一致，默认隐藏） */
  on('GET', '/api/v1/admin/diagnose-settings', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权限', 403);
    ok(ctx.res, { diagnose_hide_ip: Number(siteGet('diagnose_hide_ip', 1)) });
  });
  on('PUT', '/api/v1/admin/diagnose-settings', (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权限', 403);
    api.siteSet('diagnose_hide_ip', Number(ctx.body.diagnose_hide_ip || 0) ? 1 : 0);
    ok(ctx.res, { diagnose_hide_ip: Number(siteGet('diagnose_hide_ip', 1)) });
  });

  /* 用户端：诊断自己名下的规则 */
  on('POST', '/api/v1/user/rules/:id/diagnose', async (ctx) => {
    const u = ctx.user;
    if (!u) return fail(ctx.res, '请先登录', 401);
    const r = db.prepare('SELECT * FROM rules WHERE id = ?').get(Number(ctx.params.id));
    if (!r) return fail(ctx.res, '规则不存在', 404);
    if (u.role !== 'admin' && Number(r.user_id) !== Number(u.id)) return fail(ctx.res, '无权访问', 403);
    ok(ctx.res, await runDiagnose(r));
  });

  /* 管理端：按规则 id 诊断任意用户规则 */
  on('POST', '/api/v1/admin/rules/:id/diagnose', async (ctx) => {
    if (!ctx.user || ctx.user.role !== 'admin') return fail(ctx.res, '无权限', 403);
    const r = db.prepare('SELECT * FROM rules WHERE id = ?').get(Number(ctx.params.id));
    if (!r) return fail(ctx.res, '规则不存在', 404);
    ok(ctx.res, await runDiagnose(r));
  });
};
