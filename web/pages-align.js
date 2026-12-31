'use strict';
/* ============================================================
   页面补齐层（对照参考站逐页核对后的差异）
   本文件最后加载，直接改写 NA_PAGES 里的页面，避免动 nyaa.js 大文件。
   已对齐：主页 / 商城 / 兑换码 / 我的订单 / 管理订单 / 管理邀请记录 /
          转发规则工具栏 / 用户管理筛选与显示列 / 设备组分组行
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

  /* 「显示列」下拉：参考站是竖排一列（每行一个勾选框 + 标签） */
  styleFix.textContent += '.ut-panel[data-ut-panel="cols"]{display:block!important;width:176px!important;max-width:176px!important;padding:6px 0!important}'
    + '.ut-panel[data-ut-panel="cols"] label{display:flex!important;align-items:center!important;gap:8px!important;height:34px!important;padding:0 12px!important;font-size:14px!important;line-height:34px!important;color:rgba(0,0,0,.88)!important;cursor:pointer!important;white-space:nowrap!important}'
    + '.ut-panel[data-ut-panel="cols"] label:hover{background:#f5f7fa!important}'
    + '.ut-panel[data-ut-panel="cols"] input[type="checkbox"]{width:16px!important;height:16px!important;margin:0!important;flex:0 0 auto!important}';

  /* 设备组页分组行：一整排（不换行）+ 横向滚动条 */
  styleFix.textContent += '#view .ny-grp-row{flex-wrap:nowrap!important;align-items:center!important;overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:thin!important}'
    + '#view .ny-grp-row::-webkit-scrollbar{height:8px!important}'
    + '#view .ny-grp-row::-webkit-scrollbar-thumb{background:#d0d5dd!important;border-radius:4px!important}'
    + '#view .ny-pill{flex:0 0 auto!important;height:32px!important;line-height:30px!important;display:inline-flex!important;align-items:center!important;padding:0 12px!important;font-size:14px!important;white-space:nowrap!important}'
    + '#view .ny-pill:hover{border-color:#1677ff!important;color:#1677ff!important}'
    + '#view .ny-pill.on:hover{color:#fff!important}';

  /* 设备组页分组行：常显、只留有机器的组、前面补「分组」标签 */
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

  /* 筛选面板宽度跟随列宽、左边缘与列头对齐 */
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

  /* ---------------- 商城（按钮文案与参考站一致：点击购买 (500 元) / 兑 换） ---------------- */
  async function pageShop() {
    const data = await api('/shop/packages');
    const price = (v) => (Number(v) % 1 === 0 ? String(Number(v)) : Number(v).toFixed(2));
    const pkgs = data.list.map((p) => `<div class="pkg">
      <h4>${esc(p.name)}</h4>
      <div class="rows">
        <div class="row"><span>类型</span><span>${typeText(p.type)}</span></div>
        <div class="row"><span>最大规则数</span><span>${p.max_rules}</span></div>
        <div class="row"><span>速率限制</span><span>${p.speed_mbps ? p.speed_mbps + ' Mbps' : '不限'}</span></div>
        <div class="row"><span>流量限制</span><span>${p.traffic_gb ? p.traffic_gb + ' GiB' : '不限'}</span></div>
        <div class="row"><span>用户组</span><span>${esc(p.group_name || '-')}</span></div>
        <div class="row"><span>有效期</span><span>${p.days || 0} 天</span></div>
      </div>
      <div class="foot">${btn('点击购买 (' + price(p.price) + ' 元)', 'buy', p.id, 'btn-primary')}</div>
    </div>`).join('');
    return `${card('我的钱包', `<div style="font-size:16px">钱包余额: <strong>${fmtMoney(data.balance)}</strong></div>`)}
    ${card('钱包充值', `
      <div class="row" style="display:flex;gap:8px;align-items:center;max-width:360px">
        <span class="chip">充值金额</span>
        <input class="input" type="number" value="100.00" style="width:150px" disabled />
        <span class="chip">CNY</span>
      </div>
      <div style="margin-top:12px">最小充值金额: ${fmtMoney(state.site ? state.site.min_recharge : 0)}</div>
      ${emptyState('站点未配置任何支付方式!')}`)}
    ${card('购买套餐', `<div class="pkg-grid">${pkgs || emptyState('暂无可购买套餐')}</div>`)}
    ${card('兑换套餐', `
      <form data-form="redeem" style="display:flex;gap:10px;flex-wrap:wrap;max-width:520px">
        <input class="input" name="code" placeholder="输入兑换码，例如 NYXXXXXX" style="flex:1;min-width:220px" required />
        <button class="btn btn-primary">兑 换</button>
      </form>`)}`;
  }
  NA_PAGES.shop = pageShop;

  /* ---------------- 管理订单（参考站 10 列，首列勾选，标题「管理订单」） ---------------- */
  async function pageAdminOrders(page = 1) {
    const data = await api('/admin/orders?page=' + page);
    const totalPages = Math.max(1, Math.ceil(data.total / (data.size || 30)));
    const rows = data.list.length ? data.list.map((o) => `<tr>
      <td><input type="checkbox" data-ord="${o.id}" /></td>
      <td>${o.id}</td><td>${esc(o.username || '-')}</td>
      <td>${fmtTime(o.created_at)}</td><td>${fmtTime(o.created_at)}</td>
      <td>${esc(o.package_name || '-')}</td><td class="num">${fmtMoney(o.amount)}</td>
      <td>套餐购买</td><td><span class="tag tag-green">已完成</span></td><td>-</td></tr>`).join('')
      : `<tr><td colspan="10">${emptyState('暂无订单', 'order')}</td></tr>`;
    return card('管理订单',
      tb(['', '订单号', '用户', '创建时间', '支付时间', '订单信息', '金额', '类型', '状态', '操作'], rows)
      + `<div class="card-toolbar" style="justify-content:center;margin:16px 0 0">
        ${btn('上一页', 'order-page', page - 1).replace('<button', `<button ${page <= 1 ? 'disabled' : ''}`)}
        <span class="muted" style="align-self:center">第 ${page} / ${totalPages} 页</span>
        ${btn('下一页', 'order-page', page + 1).replace('<button', `<button ${page >= totalPages ? 'disabled' : ''}`)}
      </div>`,
      btnIcon('edit', '手动记账', 'todo') + btnIcon('trash', '删除选中', 'todo'));
  }
  NA_PAGES['admin/orders'] = pageAdminOrders;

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
  function patchRulesToolbar() {
    if (!/^#\/?rules/.test(location.hash || '')) return;
    const cards = Array.prototype.slice.call(document.querySelectorAll('#view .card'));
    const card = cards.filter((c) => {
      const h = c.querySelector('.card-h h2');
      return h && /我的转发规则/.test(h.innerText || '');
    })[0];
    if (!card) return;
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
