'use strict';
/* 菜单按参考站（nyaa）一比一对齐：
   - 用户菜单：节点状态 (旧) / 节点状态 (新) 两项，点击在新窗口打开独立页（/tz.html、/tz2.html）
   - 管理菜单：补「推送通知」「邀请记录」，去掉自创的「规则总览」
   - 新增页面：推送通知（增删改 + 启停）、邀请记录 */

(function () {
  NA_ICONS.inbox = '<path d="M2 9.5h3.2l1 2h3.6l1-2H14v3.2a1.3 1.3 0 0 1-1.3 1.3H3.3A1.3 1.3 0 0 1 2 12.7z"/><path d="M2 9.5 3.6 3.4h8.8L14 9.5"/>';
  NA_ICONS.bell = '<path d="M8 2.2a3.4 3.4 0 0 0-3.4 3.4v2.5L3.3 10.4h9.4L11.4 8.1V5.6A3.4 3.4 0 0 0 8 2.2z"/><path d="M6.6 12.3a1.5 1.5 0 0 0 2.8 0"/>';

  const NAV = [
    ['home', '主页', 'home'],
    ['profile', '个人中心', 'user'],
    ['rules', '转发规则', 'list'],
    ['shop', '商城', 'bag'],
    ['orders', '我的订单', 'order'],
    ['tzold', '节点状态 (旧)', 'link'],
    ['tznew', '节点状态 (新)', 'link'],
  ];
  const NADMIN = [
    ['admin/dashboard', '仪表盘', 'chart'],
    ['admin/site', '站点设置', 'gear'],
    ['admin/notices', '推送通知', 'bell'],
    ['admin/users', '用户管理', 'people'],
    ['admin/groups', '用户组管理', 'tag'],
    ['admin/orders', '订单管理', 'order'],
    ['admin/packages', '套餐管理', 'box'],
    ['admin/redeem', '兑换码管理', 'ticket'],
    ['admin/devices', '设备组管理', 'server'],
    ['admin/invites', '邀请记录', 'inbox'],
  ];

  const TZ = { tzold: '/tz.html', tznew: '/tz2.html?v=2' };

  window.renderMenu = function () {
    const cur = location.hash.replace(/^#\//, '') || 'home';
    const nav = document.getElementById('menu');
    if (!nav) return;
    const one = (k, l, i) => {
      const act = TZ[k] ? 'open-tz' : 'nav';
      const id = TZ[k] || k;
      return `<div class="menu-item ${cur === k ? 'active' : ''}" data-act="${act}" data-id="${id}">${ico(i)}<span>${esc(l)}</span></div>`;
    };
    let html = NAV.map(([k, l, i]) => one(k, l, i)).join('');
    if (state.user && state.user.role === 'admin') {
      const closed = !!state.menuAdminClosed;
      html += `<div class="menu-group ${closed ? 'closed' : ''}" data-act="menu-admin-toggle"><span>管理</span><span class="chev">${ico('chevron')}</span></div>`;
      html += NADMIN.map(([k, l, i]) =>
        `<div class="menu-item ${cur === k ? 'active' : ''} ${closed ? 'hidden' : ''}" data-act="nav" data-id="${k}">${ico(i)}<span>${esc(l)}</span></div>`).join('');
    }
    nav.innerHTML = html;
  };

  /* ---------------- 页面：推送通知（管理端） ---------------- */
  let NOTICES = [];

  async function pageAdminNotices() {
    const d = await api('/admin/notices');
    NOTICES = (d && d.list) || [];
    const rows = NOTICES.map((n) => `<tr>
      <td>${n.id}</td>
      <td>${esc(n.title || '')}</td>
      <td>${esc(String(n.content || '').replace(/\r?\n/g, ' ').slice(0, 80))}</td>
      <td>${Number(n.enabled) ? '启用' : '停用'}</td>
      <td>${fmtTime(n.created_at)}</td>
      <td class="op-cell"><div class="rule-op">
        ${iconBtn('edit', 'notice-edit', n.id, '编辑')}
        ${iconBtn(Number(n.enabled) ? 'pause' : 'play', 'notice-toggle', n.id, Number(n.enabled) ? '停用' : '启用')}
        ${iconBtn('trash', 'notice-del', n.id, '删除', 'danger')}
      </div></td></tr>`).join('');
    return card('推送通知', tb(['ID', '标题', '内容', '状态', '创建时间', '操作'], rows),
      `${btnIcon('plus', '新增通知', 'notice-new')}${btnIcon('refresh', '刷新', 'reload')}`);
  }

  function noticeForm(n, isNew) {
    openModal({
      title: isNew ? '新增通知' : `编辑通知 (#${n.id})`,
      okText: '保存',
      body: `<div class="field"><label>标题</label><input class="input" name="title" value="${esc(n.title || '')}" placeholder="通知标题" /></div>
        <div class="field"><label>内容</label><textarea class="input" name="content" rows="5" placeholder="通知内容">${esc(n.content || '')}</textarea></div>
        <div class="field"><label>状态</label>
          <select class="input" name="enabled">
            <option value="1"${Number(n.enabled) !== 0 ? ' selected' : ''}>启用</option>
            <option value="0"${Number(n.enabled) === 0 ? ' selected' : ''}>停用</option>
          </select>
        </div>`,
      onOk: async (form) => {
        const fd = new FormData(form);
        const body = {
          title: String(fd.get('title') || '').trim(),
          content: String(fd.get('content') || ''),
          enabled: Number(fd.get('enabled') || 0),
        };
        if (!body.title) { toast('标题不能为空', 'err'); return false; }
        if (isNew) await api('/admin/notices', { method: 'POST', body });
        else await api('/admin/notices/' + n.id, { method: 'PUT', body });
        toast('已保存');
        render();
        return true;
      },
    });
  }

  NA_PAGES['admin/notices'] = pageAdminNotices;

  /* ---------------- 页面：邀请记录（管理端） ---------------- */
  async function pageAdminInvites() {
    const d = await api('/admin/invites');
    const list = (d && d.list) || [];
    const rows = list.map((r) => `<tr>
      <td>${r.id}</td>
      <td>${esc(r.inviter_name || ('#' + (r.inviter_id || '')))}</td>
      <td>${esc(r.invitee_name || ('#' + (r.invitee_id || '')))}</td>
      <td>${fmtMoney(r.reward || 0)}</td>
      <td>${fmtTime(r.created_at)}</td></tr>`).join('');
    return card('邀请记录', tb(['ID', '邀请人', '被邀请人', '奖励', '时间'], rows),
      btnIcon('refresh', '刷新', 'reload'));
  }

  NA_PAGES['admin/invites'] = pageAdminInvites;

  /* ---------------- 交互 ---------------- */
  document.addEventListener('click', async function (e) {
    const tz = e.target.closest('[data-act="open-tz"]');
    if (tz) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      window.open(tz.dataset.id, '_blank');
      return;
    }
    const el = e.target.closest('[data-act="notice-new"],[data-act="notice-edit"],[data-act="notice-toggle"],[data-act="notice-del"]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const act = el.dataset.act;
    const id = Number(el.dataset.id);
    const n = NOTICES.find((x) => Number(x.id) === id);

    if (act === 'notice-new') { noticeForm({ enabled: 1 }, true); return; }
    if (!n) return;

    if (act === 'notice-edit') { noticeForm(n, false); return; }

    if (act === 'notice-toggle') {
      await api('/admin/notices/' + id, { method: 'PUT', body: { enabled: Number(n.enabled) ? 0 : 1 } });
      toast(Number(n.enabled) ? '已停用' : '已启用');
      render();
      return;
    }

    if (act === 'notice-del') {
      openModal({
        title: '删除通知',
        okText: '确定删除',
        body: `<div style="font-size:13px;color:#434343">确定删除通知「${esc(n.title || '')}」？删除后用户端不再显示。</div>`,
        onOk: async () => {
          await api('/admin/notices/' + id, { method: 'DELETE' });
          toast('已删除');
          render();
          return true;
        },
      });
    }
  }, true);

  /* 首屏渲染可能早于本文件执行，这里按新菜单立即重绘一次并做两次兜底 */
  const redrawMenu = () => { try { window.renderMenu(); } catch (e) {} };
  redrawMenu();
  setTimeout(redrawMenu, 300);
  setTimeout(redrawMenu, 1500);
})();
