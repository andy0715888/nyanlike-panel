'use strict';
/* ============================================================
   页面补齐层（对照参考站逐页核对后的差异）
   本文件最后加载，直接改写 NA_PAGES 里的页面，避免动 nyaa.js 大文件。
   目前已对齐：
     1) 我的订单       —— 去掉「用户」列（用户侧参考站没有），补「手动记账 / 删除选中」
     2) 管理邀请记录   —— 标题、8 列表头（含选择列）、行删除与批量删除
     3) 个人中心       —— 用户信息 12 行 + 账户设置（自动续费/重置密码）+ 邀请注册 + 邀请注册链接
     4) 用户组弹窗     —— 只有「名称」一项，按钮「确定」
     5) 主页公告       —— 按 HTML 渲染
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

  /* 个人中心 / 通用控件：与参考站一致的间距、图标框、勾选框尺寸 */
  styleFix.textContent += '#view .ny-info-row{display:flex;align-items:center;gap:12px;min-height:38px;font-size:14px}'
    + '#view .ny-info-lb{flex:0 0 auto;min-width:96px;font-weight:600;color:rgba(0,0,0,.88)}'
    + '#view .ny-info-vl{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:rgba(0,0,0,.65)}'
    + '#view .ny-info-row .btn{height:28px;padding:0 10px;font-size:13px}'
    + '#view .ny-set-title{font-size:16px;font-weight:600;color:rgba(0,0,0,.88);margin:0 0 6px}'
    + '#view .ny-set-desc{font-size:14px;color:rgba(0,0,0,.65);border-left:3px solid #e5e7eb;padding-left:10px;line-height:1.9;margin:0 0 12px}'
    + '#view .ny-switch{position:relative;display:inline-block;width:44px;height:22px;margin:2px 0 0}'
    + '#view .ny-switch input{opacity:0;width:0;height:0}'
    + '#view .ny-switch span{position:absolute;inset:0;background:#d9d9d9;border-radius:22px;transition:.2s;cursor:pointer}'
    + '#view .ny-switch span::after{content:"";position:absolute;width:18px;height:18px;left:2px;top:2px;background:#fff;border-radius:50%;transition:.2s}'
    + '#view .ny-switch input:checked + span{background:#1677ff}'
    + '#view .ny-switch input:checked + span::after{transform:translateX(22px)}'
    + '#view .ny-pw-form .input{display:block;width:100%;max-width:680px;height:40px;margin:0 0 12px}'
    + '#view .ny-inv-link{font-size:14px;background:#fafafa;border:1px solid #f0f0f0;border-radius:6px;padding:10px 12px;word-break:break-all}'
    + '#view .btn-danger{background:#ff4d4f!important;border-color:#ff4d4f!important;color:#fff!important}'
    + '#view .icon-btn{width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;border:1px solid #e5e7eb;border-radius:6px;background:#fff;color:rgba(0,0,0,.65);cursor:pointer;margin-right:6px;padding:0}'
    + '#view .icon-btn:hover{border-color:#1677ff;color:#1677ff}'
    + '#view .icon-btn.danger:hover{border-color:#ff4d4f;color:#ff4d4f}'
    + '#view input[type="checkbox"]{width:18px!important;height:18px!important;cursor:pointer}'
    + '#view .notice-html img{max-width:100%}'
    + '#view .notice-html a{color:#1677ff}';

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
      </div>`) }
      ${card('站点公告', `<div class="notice-html" style="line-height:2">${s.notice || '暂无公告'}</div>`)}`;
  }
  NA_PAGES.home = pageHome;

  /* ---------------- 个人中心（参考站：用户信息 12 行 + 账户设置 + 邀请注册 + 邀请注册链接） ---------------- */
  function infoRow(label, value) {
    return `<div class="ny-info-row"><span class="ny-info-lb">${label}</span><span class="ny-info-vl">${value}</span></div>`;
  }
  async function pageProfile() {
    const u = state.user;
    let inv = { list: [], total_reward: 0, invite_code: u.invite_code || '' };
    try { inv = await api('/user/invites'); } catch (e) {}
    const code = esc(inv.invite_code || u.invite_code || '-');
    const link = location.origin + '/#/register?code=' + encodeURIComponent(inv.invite_code || u.invite_code || '');
    return `${card('用户信息', `
      ${infoRow('用户名', esc(u.username))}
      ${infoRow('用户类型', u.role === 'admin' ? '管理员' : '普通用户')}
      ${infoRow('用户组', esc(u.group_name || '未分组'))}
      ${infoRow('套餐', esc(u.package_name || '无'))}
      ${infoRow('套餐失效', fmtTime(u.expired_at))}
      ${infoRow('续费价格', `${fmtMoney(u.package_price || 0)} ${btnIcon('refresh', '立即续费', 'todo')}`)}
      ${infoRow('流量', `${fmtGB(u.traffic_used)} / ${u.traffic_total ? fmtGB(u.traffic_total) : '不限'}`)}
      ${infoRow('最大规则数', u.max_rules)}
      ${infoRow('IP 限制', u.ip_limit || 0)}
      ${infoRow('钱包余额', `${fmtMoney(u.balance)} ${btnIcon('wallet', '充值', 'todo')}`)}
      ${infoRow('Telegram 关联', `${esc(u.telegram || '未关联')} ${btnIcon('link', '关联', 'todo')} ${btnIcon('trash', '取消关联', 'todo', null, 'danger')}`)}
      ${infoRow('推送信息', btnIcon('gear', '设置', 'todo'))}`)}
    ${card('账户设置', `
      <div class="ny-set-title">自动续费</div>
      <div class="ny-set-desc">如果您的套餐临近到期，或者流量用完，系统将自动续费。请保证余额充足，否则会续费失败。</div>
      <label class="ny-switch"><input type="checkbox" data-act="auto-renew" /><span></span></label>
      <div class="ny-set-title" style="margin-top:22px">重置密码</div>
      <div class="ny-set-desc">如果您的密码已泄漏，可以在这里重置。重置操作会强制下线您在其他地方的登录。</div>
      <form data-form="password2" class="ny-pw-form">
        <input class="input" name="old_password" type="password" placeholder="当前密码" required />
        <input class="input" name="new_password" type="password" placeholder="新密码，留空随机生成。" />
        <input class="input" name="confirm_password" type="password" placeholder="确认新密码" />
        <button class="btn btn-danger" type="submit">重置密码</button>
      </form>`)}
    ${card('邀请注册', `
      ${infoRow('邀请人数', String(inv.list ? inv.list.length : 0))}
      ${infoRow('累计奖励', fmtMoney(inv.total_reward || 0))}
      ${infoRow('我的邀请码', `<code>${code}</code>`)}
      ${infoRow('可用余额', `${fmtMoney(u.balance)} ${btnIcon('money', '划转余额', 'todo')}`)}`)}
    ${card('邀请注册链接', `
      <div class="ny-inv-link"><code>${esc(link)}</code></div>
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
        ${btnIcon('copy', '复制链接', 'copy-inv-link')}
        ${btnIcon('refresh', '重置邀请码', 'todo')}
        ${btnIcon('inbox', '查看邀请记录', 'todo')}
      </div>`)}`;
  }
  NA_PAGES.profile = pageProfile;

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

  /* ---------------- 用户组弹窗：参考站只有「名称」一项 ---------------- */
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act="edit-group"],[data-act="add-group"]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const isEdit = el.dataset.act === 'edit-group';
    const g = isEdit ? (state.adminGroups || []).find((x) => x.id === Number(el.dataset.id)) : null;
    openModal({
      title: isEdit ? ('编辑用户组 ' + (g ? g.name : '') + ' (#' + (g ? g.id : '') + ')') : '添加用户组',
      okText: '确定',
      body: '<div class="field"><label>名称</label><input class="input" name="name" value="' + (g ? esc(g.name) : '') + '" placeholder="请输入名称" /></div>',
      onOk: async (form) => {
        const name = String(new FormData(form).get('name') || '').trim();
        if (!name) { toast('请输入名称'); return false; }
        if (g) await api('/admin/groups/' + g.id, { method: 'PUT', body: { name: name, sort: g.sort, max_rules: g.max_rules, multiplier: g.multiplier } });
        else await api('/admin/groups', { method: 'POST', body: { name: name } });
        toast('已保存');
        render();
      },
    });
  }, true);

  /* ---------------- 重置密码：当前密码 / 新密码（留空随机生成） / 确认新密码 ---------------- */
  document.addEventListener('submit', async (e) => {
    const f = e.target.closest('form[data-form="password2"]');
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const fd = new FormData(f);
    const oldPw = String(fd.get('old_password') || '');
    let newPw = String(fd.get('new_password') || '');
    const cf = String(fd.get('confirm_password') || '');
    if (!oldPw) { toast('请输入当前密码'); return; }
    if (newPw && cf && newPw !== cf) { toast('两次输入的新密码不一致'); return; }
    if (newPw && newPw.length < 6) { toast('新密码至少 6 位'); return; }
    const rand = !newPw;
    if (rand) {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
      newPw = Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    }
    try {
      await api('/user/password', { method: 'POST', body: { old_password: oldPw, new_password: newPw } });
      toast(rand ? ('新密码：' + newPw + '（已复制）') : '密码已重置');
      if (rand && navigator.clipboard) navigator.clipboard.writeText(newPw).catch(() => {});
      f.reset();
    } catch (err) { toast((err && err.message) || '重置失败'); }
  }, true);

  /* ---------------- 邀请链接复制 ---------------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act="copy-inv-link"]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const code = document.querySelector('#view .ny-inv-link code');
    const txt = code ? code.textContent : '';
    if (!txt) return;
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('已复制邀请链接')).catch(() => toast('复制失败，请手动选中'));
    else toast('请手动复制');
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
