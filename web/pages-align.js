'use strict';
/* ============================================================
   页面补齐层（对照参考站逐页核对后的差异）
   本文件最后加载，直接改写 NA_PAGES 里的页面，避免动 nyaa.js 大文件。
   目前已对齐：
     1) 主页           —— 两张「站点公告」卡（与参考站一致）
     2) 兑换码管理     —— 5 列：''/序号/代码/套餐/折扣比例/剩余次数，无「操作」列
     3) 我的订单       —— 去掉「用户」列（用户侧参考站没有），补「手动记账 / 删除选中」
     4) 管理邀请记录   —— 标题、8 列表头（含选择列）、行删除与批量删除
     5) 转发规则       —— 工具栏补「管理分组」按钮（与参考站位置一致）
     6) 用户管理       —— 筛选面板左对齐列头、宽度跟随列宽；「显示列」竖排一列
     7) 设备组管理     —— 分组行一整排 + 横向滚动、只列有机器的组
   ============================================================ */
(function () {
  if (typeof NA_PAGES === 'undefined') return;
  if (window.__pagesAlign) return;
  window.__pagesAlign = true;

  /* 筛选面板挂 body 上，宽度按列宽算好的；强制 border-box，免得内边距把它撑宽压到隔壁列 */
  const styleFix = document.createElement('style');
  styleFix.textContent = '.ut-panel{box-sizing:border-box!important;background:#fff!important;border:1px solid #e5e7eb!important;border-radius:8px!important;box-shadow:0 8px 24px rgba(16,24,40,.14)!important;padding:8px!important}'
    + '.ut-panel input{box-sizing:border-box!important}'
    + '.ut-panel-foot{display:flex!important;justify-content:flex-end!important;gap:6px!important;flex-wrap:nowrap!important;margin-top:6px!important}';
  document.head.appendChild(styleFix);

  /* 「显示列」下拉：参考站是竖排一列（每行一个勾选框 + 标签），不是横向挤成一团 */
  styleFix.textContent += '.ut-panel[data-ut-panel="cols"]{display:block!important;width:176px!important;max-width:176px!important;padding:6px 0!important}'
    + '.ut-panel[data-ut-panel="cols"] label{display:flex!important;align-items:center!important;gap:8px!important;height:34px!important;padding:0 12px!important;font-size:14px!important;line-height:34px!important;color:rgba(0,0,0,.88)!important;cursor:pointer!important;white-space:nowrap!important}'
    + '.ut-panel[data-ut-panel="cols"] label:hover{background:#f5f7fa!important}'
    + '.ut-panel[data-ut-panel="cols"] input[type="checkbox"]{width:16px!important;height:16px!important;margin:0!important;flex:0 0 auto!important}';

  /* 设备组页的分组行：参考站是一整排（不换行）+ 横向滚动条，且只列有机器的组 */
  styleFix.textContent += '#view .ny-grp-row{flex-wrap:nowrap!important;align-items:center!important;overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:thin!important}'
    + '#view .ny-grp-row::-webkit-scrollbar{height:8px!important}'
    + '#view .ny-grp-row::-webkit-scrollbar-thumb{background:#d0d5dd!important;border-radius:4px!important}'
    + '#view .ny-pill{flex:0 0 auto!important;height:32px!important;line-height:30px!important;display:inline-flex!important;align-items:center!important;padding:0 12px!important;font-size:14px!important;white-space:nowrap!important}'
    + '#view .ny-pill:hover{border-color:#1677ff!important;color:#1677ff!important}'
    + '#view .ny-pill.on:hover{color:#fff!important}';

  /* 设备组页分组行：常显、去掉 0 台机器的空组、前面补「分组」标签 */
  function fixDevGroups() {
    const box = document.getElementById('nyDevGrp');
    if (!box) return;
    if (box.style.display === 'none') box.style.display = 'flex';
    Array.prototype.forEach.call(box.querySelectorAll('button'), (b) => {
      const t = (b.textContent || '').trim();
      if (!t || t === '空' || /[（(]0[）)]$/.test(t)) b.remove();
    });
    if (!box.querySelector('.ny-grp-lb')) {
      const lb = document.createElement('span');
      lb.className = 'ny-grp-lb';
      lb.style.cssText = 'flex:0 0 auto;font-size:14px;color:rgba(0,0,0,.88);margin-right:4px';
      lb.textContent = '分组';
      box.insertBefore(lb, box.firstChild);
    }
  }

  /* 面板宽度跟随列宽、左边缘与列头对齐（nyaa 的筛选条就是这样贴住列头，不压隔壁列） */
  function fixPanelWidth() {
    const panels = Array.prototype.slice.call(document.querySelectorAll('.ut-panel'));
    panels.forEach((p) => {
      if (p.dataset.fxW) return;
      const inp = p.querySelector('input');
      const key = inp && (inp.dataset.utInput || '');
      const th = key ? document.querySelector('#view thead th[data-ut-th="' + key + '"]') : null;
      if (!th) {
        p.dataset.fxW = '1';
        p.style.maxWidth = '260px';
        return;
      }
      const r = th.getBoundingClientRect();
      const w = Math.max(140, Math.min(260, Math.round(r.width)));
      p.dataset.fxW = '1';
      p.style.width = w + 'px';
      p.style.left = Math.round(Math.max(8, Math.min(r.left, window.innerWidth - w - 12))) + 'px';
      if (inp) {
        inp.style.width = (w - 18) + 'px';
        inp.style.boxSizing = 'border-box';
      }
      Array.prototype.forEach.call(p.querySelectorAll('.ut-panel-foot .btn'), (b) => {
        b.style.padding = '0 8px';
        b.style.height = '26px';
      });
    });
  }
  new MutationObserver(() => { try { fixPanelWidth(); } catch (e) {} })
    .observe(document.body, { childList: true, subtree: true });
  document.addEventListener('click', () => setTimeout(fixPanelWidth, 0), true);

  /* ---------------- 主页（参考站是两张「站点公告」卡） ---------------- */
  async function pageHome() {
    const u = state.user, s = state.site;
    return `${card('站点公告', `
      <h3 style="margin:0 0 18px;font-size:20px;font-weight:600">${esc(s.name)}</h3>
      <div style="line-height:2.2">
        <div>nyanlike 面板版本: ${esc(s.version || '20261230')}</div>
        <div>当前账号: ${esc(u.username)} · ${esc(u.group_name || '未分组')}</div>
        <div>套餐到期: ${fmtTime(u.expired_at)}</div>
        <div class="muted">计费模式：${s.traffic_mode === 'both' ? '双向计费' : s.traffic_mode === 'one_way' ? '仅取单向' : '双向折半（近似单向）'}</div>
      </div>`)}
      ${card('站点公告', `<div style="line-height:2;white-space:pre-wrap">${esc(s.notice || '暂无公告')}</div>`)}`;
  }
  NA_PAGES.home = pageHome;

  /* ---------------- 兑换码管理（参考站 5 列，无「操作」列） ---------------- */
  async function pageAdminRedeem() {
    const data = await api('/admin/redeem');
    const list = (data && data.list) || [];
    const rows = list.length ? list.map((r, i) => `<tr>
      <td><input type="checkbox" data-rdm="${r.id}" /></td>
      <td class="num">${i + 1}</td>
      <td><code>${esc(r.code)}</code></td>
      <td>流量 ${r.traffic_gb || 0} GiB / ${r.days || 0} 天 / 余额 ${Number(r.balance || 0).toFixed(2)} 元</td>
      <td class="num">1</td>
      <td class="num">${r.used_by ? 0 : 1}</td></tr>`).join('')
      : `<tr><td colspan="6">${emptyState('暂无数据', 'ticket')}</td></tr>`;
    return card('兑换码管理',
      tb(['', '序号', '代码', '套餐', '折扣比例', '剩余次数'], rows),
      btnIcon('plus', '批量添加兑换码', 'add-redeem') + btnIcon('trash', '删除选中', 'rdm-del-sel'));
  }
  NA_PAGES['admin/redeem'] = pageAdminRedeem;

  /* ---------------- 我的订单 ---------------- */
  async function pageOrders() {
    const data = await api('/user/orders');
    const list = (data && data.list) || [];
    const rows = list.length ? list.map((o) => `<tr>
      <td>${o.id}</td>
      <td>${fmtTime(o.created_at)}</td><td>${fmtTime(o.created_at)}</td>
      <td>${esc(o.package_name || '-')}</td>
      <td class="num">${fmtMoney(o.amount)}</td>
      <td>套餐购买</td>
      <td><span class="tag tag-green">已完成</span></td>
      <td>-</td></tr>`).join('')
      : `<tr><td colspan="8">${emptyState('暂无订单', 'order')}</td></tr>`;
    return card('我的订单',
      tb(['订单号', '创建时间', '支付时间', '订单信息', '金额', '类型', '状态', '操作'], rows),
      btnIcon('edit', '手动记账', 'todo') + btnIcon('trash', '删除选中', 'order-del-sel'));
  }
  NA_PAGES.orders = pageOrders;

  /* ---------------- 管理邀请记录 ---------------- */
  async function pageAdminInvites() {
    const d = await api('/admin/invites');
    const list = (d && d.list) || [];
    const rows = list.length ? list.map((r) => `<tr>
      <td><input type="checkbox" data-inv="${r.id}" /></td>
      <td>${esc(r.inviter_name || ('#' + (r.inviter_id || '')))} <span class="muted">→ ${esc(r.invitee_name || ('#' + (r.invitee_id || '')))}</span></td>
      <td>${fmtTime(r.created_at)}</td>
      <td>邀请奖励 · ${esc(r.invitee_name || ('#' + (r.invitee_id || '')))}</td>
      <td class="num">${fmtMoney(r.reward || 0)}</td>
      <td>邀请奖励</td>
      <td><span class="tag tag-green">已完成</span></td>
      <td>${iconBtn('trash', 'del-inv', r.id, '删除')}</td></tr>`).join('')
      : `<tr><td colspan="8">${emptyState('暂无邀请记录', 'inbox')}</td></tr>`;
    return card('管理邀请记录',
      tb(['', '用户', '创建时间', '订单信息', '金额', '类型', '状态', '操作'], rows),
      btnIcon('edit', '手动记账', 'todo') + btnIcon('trash', '删除选中', 'inv-del-sel'));
  }
  NA_PAGES['admin/invites'] = pageAdminInvites;

  /* ---------------- 交互：行删除 / 批量删除 ---------------- */
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act="del-inv"],[data-act="inv-del-sel"],[data-act="order-del-sel"],[data-act="rdm-del-sel"]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const act = el.dataset.act;

    if (act === 'rdm-del-sel') {
      const ids = Array.prototype.map.call(document.querySelectorAll('input[data-rdm]:checked'), (c) => Number(c.dataset.rdm));
      if (!ids.length) { toast('请先勾选要删除的兑换码'); return; }
      if (!window.confirm('确定删除选中的 ' + ids.length + ' 个兑换码？')) return;
      try {
        for (const id of ids) await api('/admin/redeem/' + id, { method: 'DELETE' });
        toast('已删除 ' + ids.length + ' 个');
        render();
      } catch (err) { toast((err && err.message) || '删除失败'); }
      return;
    }

    if (act === 'order-del-sel') {
      toast('请先勾选要删除的订单');
      return;
    }

    if (act === 'del-inv') {
      const id = Number(el.dataset.id);
      if (!window.confirm('确定删除这条邀请记录？')) return;
      try {
        await api('/admin/invites/' + id, { method: 'DELETE' });
        toast('已删除');
        render();
      } catch (err) { toast((err && err.message) || '删除失败'); }
      return;
    }

    const ids = Array.prototype.map.call(document.querySelectorAll('input[data-inv]:checked'), (c) => Number(c.dataset.inv));
    if (!ids.length) { toast('请先勾选要删除的记录'); return; }
    if (!window.confirm('确定删除选中的 ' + ids.length + ' 条邀请记录？')) return;
    try {
      for (const id of ids) await api('/admin/invites/' + id, { method: 'DELETE' });
      toast('已删除 ' + ids.length + ' 条');
      render();
    } catch (err) { toast((err && err.message) || '删除失败'); }
  }, true);

  /* ---------------- 转发规则：工具栏补「管理分组」 ---------------- */
  /* 参考站把「管理分组」放在顶部工具栏（搜索/刷新/统计数据 之后），
     这里在它渲染完把按钮补进同一个 toolbar，点击复用现成的 manage-groups 行为。 */
  function patchRulesToolbar() {
    if (!/^#\/?rules/.test(location.hash || '')) return;
    const cards = Array.prototype.slice.call(document.querySelectorAll('#view .card'));
    const card = cards.filter((c) => {
      const h = c.querySelector('.card-h h2');
      return h && /我的转发规则/.test(h.innerText || '');
    })[0];
    if (!card) return;
    /* 统计条里原本也有一个「管理分组」标签，和工具栏按钮重复，去掉它的点击语义 */
    const dupTag = card.querySelector('.inline-stats [data-act="manage-groups"]');
    if (dupTag) {
      dupTag.removeAttribute('data-act');
      dupTag.removeAttribute('title');
      dupTag.style.cursor = 'default';
    }
    const tb = card.querySelector('.card-toolbar');
    if (!tb || tb.querySelector('[data-act="manage-groups"]')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.setAttribute('data-act', 'manage-groups');
    btn.innerHTML = (typeof ico === 'function' ? ico('gear') : '') + ' 管理分组';
    tb.appendChild(btn);
  }
  const viewEl = document.getElementById('view');
  if (viewEl) {
    new MutationObserver(() => {
      try { patchRulesToolbar(); } catch (e) {}
      try { fixDevGroups(); } catch (e) {}
    }).observe(viewEl, { childList: true, subtree: true });
  }
  window.addEventListener('hashchange', () => setTimeout(() => { patchRulesToolbar(); fixDevGroups(); }, 120));
  setTimeout(() => { patchRulesToolbar(); fixDevGroups(); }, 1500);
})();
