'use strict';
/* NyanPass 界面复刻层：浅色顶栏 + 白色侧栏 + antd 卡片/表格/工具条。
   本文件在原有前端之后加载，覆盖 render / renderMenu / renderTopbar 并重写全部页面。 */

/* ---------------- 图标 ---------------- */
const NA_ICONS = {
  home: '<path d="M2.5 6.8 8 2.6l5.5 4.2V13H10v-3.2H6V13H2.5z"/>',
  user: '<circle cx="8" cy="5.2" r="2.6"/><path d="M3.2 13.4c.4-2.6 2.4-4 4.8-4s4.4 1.4 4.8 4"/>',
  list: '<path d="M3 4.5h10M3 8h10M3 11.5h10"/>',
  bag: '<path d="M3.2 5.8h9.6l.9 7.6H2.3z"/><path d="M5.8 5.8a2.2 2.2 0 014.4 0"/>',
  order: '<circle cx="8" cy="8" r="5.6"/><path d="M8 4.6v3.6l2.6 1.6"/>',
  link: '<path d="M6.4 9.6a3.4 3.4 0 010-4.8l1.8-1.8a2.8 2.8 0 014 4l-1 1"/><path d="M9.6 6.4a3.4 3.4 0 010 4.8l-1.8 1.8a2.8 2.8 0 01-4-4l1-1"/>',
  gear: '<circle cx="8" cy="8" r="2.4"/><path d="M8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1"/>',
  chart: '<path d="M2.4 13V3.4M2.4 13H13.6"/><path d="M5 13V8.4M8 13V5.6M11.2 13V9.4"/>',
  people: '<circle cx="6" cy="5.4" r="2.2"/><path d="M2.2 13c0-2.3 1.7-3.6 3.8-3.6s3.8 1.3 3.8 3.6"/><path d="M11 4.2a2 2 0 010 3.6M12.4 13c0-1.6-.5-2.7-1.5-3.1"/>',
  tag: '<path d="M2.4 7.2V2.6h4.6l6.4 6.4-4.2 4.2z"/><circle cx="5" cy="5" r=".8"/>',
  box: '<path d="M2.6 5.2 8 2.4l5.4 2.8v5.6L8 13.6 2.6 10.8z"/><path d="M2.6 5.2 8 8l5.4-2.8M8 8v5.6"/>',
  ticket: '<path d="M2.4 5.4h11.2v1.8a1.6 1.6 0 000 3.2v1.8H2.4V10.4a1.6 1.6 0 000-3.2z"/>',
  server: '<rect x="2.4" y="2.8" width="11.2" height="4.2" rx="1"/><rect x="2.4" y="9" width="11.2" height="4.2" rx="1"/><circle cx="4.6" cy="4.9" r=".5"/><circle cx="4.6" cy="11.1" r=".5"/>',
  doc: '<path d="M4 2.4h5l3 3v8.2H4z"/><path d="M9 2.4v3h3"/>',
  money: '<rect x="2.4" y="4" width="11.2" height="8" rx="1"/><path d="M2.4 7.2h11.2"/>',
  edit: '<path d="M2.6 13.4l.6-2.8 8-8 2.2 2.2-8 8z"/><path d="M9.6 3.4l2.2 2.2"/>',
  trash: '<path d="M3.4 4.6h9.2M6.2 4.6V3h3.6v1.6M4.4 4.6l.6 8.6h6l.6-8.6"/>',
  refresh: '<path d="M12.6 8a4.6 4.6 0 11-1.6-3.4"/><path d="M12.8 2.6v2.8h-2.8"/>',
  search: '<circle cx="7" cy="7" r="4"/><path d="M10 10l3.2 3.2"/>',
  plus: '<path d="M8 3.2v9.6M3.2 8h9.6"/>',
  grouping: '<rect x="2.6" y="2.6" width="4.4" height="4.4"/><rect x="9" y="2.6" width="4.4" height="4.4"/><rect x="2.6" y="9" width="4.4" height="4.4"/><rect x="9" y="9" width="4.4" height="4.4"/>',
  pause: '<path d="M6 3.4v9.2M10 3.4v9.2"/>',
  play: '<path d="M5.2 3.4l7 4.6-7 4.6z"/>',
  up: '<path d="M8 12.4V3.6M4.4 7.2 8 3.6l3.6 3.6"/>',
  down: '<path d="M8 3.6v8.8M4.4 8.8 8 12.4l3.6-3.6"/>',
  copy: '<rect x="5.4" y="5.4" width="8" height="8" rx="1"/><path d="M10.6 5.4V3.6a1 1 0 00-1-1H3.6a1 1 0 00-1 1v6a1 1 0 001 1h1.8"/>',
  chevron: '<path d="M5.4 6.4 8 9l2.6-2.6"/>',
  drag: '<circle cx="6" cy="5" r=".9"/><circle cx="6" cy="8" r=".9"/><circle cx="6" cy="11" r=".9"/><circle cx="10" cy="5" r=".9"/><circle cx="10" cy="8" r=".9"/><circle cx="10" cy="11" r=".9"/>',
  moon: '<path d="M9.4 2.4a5.6 5.6 0 106.2 8.2 5.8 5.8 0 01-6.2-8.2z"/>',
  logout: '<path d="M9.6 3.2H3.6v9.6h6"/><path d="M10.4 8H6.4"/><path d="M8.4 5.8 10.6 8l-2.2 2.2"/>',
  inbox: '<path d="M2.6 8.6l2-4h6.8l2 4v4H2.6z"/><path d="M2.6 8.6h4l.8 1.2h1.2l.8-1.2h4"/>',
  stats: '<rect x="2.6" y="2.6" width="4.4" height="10.8"/><rect x="9" y="6.4" width="4.4" height="7"/>',
  eye: '<path d="M1.8 8s2.4-4.4 6.2-4.4 6.2 4.4 6.2 4.4-6.2 4.4-6.2-4.4z"/><circle cx="8" cy="8" r="1.8"/>',
  camera: '<rect x="2.4" y="4.6" width="11.2" height="8" rx="1.2"/><circle cx="8" cy="8.6" r="2.4"/><path d="M5.6 4.6l1-1.6h2.8l1 1.6"/>',
  key: '<circle cx="5.4" cy="10.6" r="2.4"/><path d="M7.2 8.8 13 3M11 5l1.6 1.6M9.4 6.6l1.6 1.6"/>',
  wallet: '<path d="M2.6 4.6h9.6a1.2 1.2 0 011.2 1.2v6.2a1.2 1.2 0 01-1.2 1.2H2.6V4.6z"/><path d="M2.6 4.6V3.6h8.4"/><circle cx="11.6" cy="9.4" r=".8"/>',
};
function ico(name, cls) {
  const p = NA_ICONS[name] || '';
  return `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" class="${cls || ''}">${p}</svg>`;
}
function iconBtn(icon, act, id, title, cls) {
  return `<button class="icon-btn ${cls || ''}" data-act="${act}"${id == null ? '' : ` data-id="${id}"`} title="${esc(title || '')}">${ico(icon)}</button>`;
}

/* ---------------- 通用片段 ---------------- */
function cardHead(title, actions) {
  return `<div class="card-h"><h2>${title}</h2><div class="h-actions">${actions || ''}</div></div>`;
}
function card(title, body, actions) {
  return `<div class="card">${title ? cardHead(title, actions) : ''}${body}</div>`;
}
function emptyState(text, icon) {
  return `<div class="empty-state"><div class="ico">${ico(icon || 'inbox')}</div>${esc(text || '暂无数据')}</div>`;
}
function tb(head, rows) {
  return `<div class="table-wrap"><table class="tb"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows || `<tr><td colspan="${head.length}">${emptyState()}</td></tr>`}</tbody></table></div>`;
}
function btn(label, act, id, cls) {
  return `<button class="btn ${cls || ''}" data-act="${act}"${id == null ? '' : ` data-id="${id}"`}>${label}</button>`;
}
function btnIcon(icon, label, act, id, cls) {
  return `<button class="btn ${cls || ''}" data-act="${act}"${id == null ? '' : ` data-id="${id}"`}>${ico(icon)} ${label}</button>`;
}
function chip(label, act, id, on) {
  return `<span class="chip ${on ? 'on' : ''}" data-act="${act}" data-id="${id}">${label}</span>`;
}
function typeText(t) { return t === 'day' ? '日付' : t === 'once' ? '一次性' : '月付'; }
function trafficText(bytes) { return `${fmtGB(bytes)} / ${bytes ? '' : ''}`; }

/* ---------------- 顶栏 / 菜单 ---------------- */
const NA_NAV = [
  ['home', '主页', 'home'],
  ['profile', '个人中心', 'user'],
  ['rules', '转发规则', 'list'],
  ['shop', '商城', 'bag'],
  ['orders', '我的订单', 'order'],
  ['nodes', '节点状态', 'link'],
];
const NA_NAV_ADMIN = [
  ['admin/dashboard', '仪表盘', 'chart'],
  ['admin/site', '站点设置', 'gear'],
  ['admin/users', '用户管理', 'people'],
  ['admin/groups', '用户组管理', 'tag'],
  ['admin/orders', '订单管理', 'order'],
  ['admin/packages', '套餐管理', 'box'],
  ['admin/redeem', '兑换码管理', 'ticket'],
  ['admin/devices', '设备组管理', 'server'],
  ['admin/rules', '规则总览', 'list'],
];

window.renderMenu = function () {
  const cur = location.hash.replace(/^#\//, '') || 'home';
  const nav = document.getElementById('menu');
  if (!nav) return;
  let html = NA_NAV.map(([k, l, i]) =>
    `<div class="menu-item ${cur === k ? 'active' : ''}" data-act="nav" data-id="${k}">${ico(i)}<span>${l}</span></div>`).join('');
  if (state.user && state.user.role === 'admin') {
    const closed = !!state.menuAdminClosed;
    html += `<div class="menu-group ${closed ? 'closed' : ''}" data-act="menu-admin-toggle"><span>管理</span><span class="chev">${ico('chevron')}</span></div>`;
    html += NA_NAV_ADMIN.map(([k, l, i]) =>
      `<div class="menu-item ${cur === k ? 'active' : ''} ${closed ? 'hidden' : ''}" data-act="nav" data-id="${k}">${ico(i)}<span>${l}</span></div>`).join('');
  }
  nav.innerHTML = html;
};

window.renderTopbar = function () {
  const name = state.site ? state.site.name : 'NyanLike 转发面板';
  const t = document.getElementById('siteName');
  if (t) t.textContent = name;
  document.title = name;
  const right = document.getElementById('topbarRight');
  if (!right) return;
  if (state.user) {
    right.innerHTML = `
      <span class="user-pill" data-act="nav" data-id="profile">${esc(state.user.username)}<span class="pill-sep"></span>${ico('user')}</span>
      <button class="icon-ghost" data-act="dark-toggle" title="切换主题">${ico('moon')}</button>
      <button class="icon-ghost" data-act="logout" title="退出登录">${ico('logout')}</button>`;
  } else {
    right.innerHTML = `<button class="btn btn-sm" data-act="go-login">登录</button>`;
  }
};

/* ---------------- 路由 ---------------- */
/* nyaa 风格路径别名 → 内部页面 key */
const NA_ALIAS = {
  forward_rules: 'rules', userinfo: 'profile', orders: 'orders',
  tz: 'nodes', tz2: 'nodes',
  'admin/main': 'admin/dashboard', 'admin/settings': 'admin/site',
  'admin/user_group': 'admin/groups', 'admin/plans': 'admin/packages',
  'admin/device_group': 'admin/devices',
};

window.render = async function (page, arg) {
  page = page || (location.hash.replace(/^#\//, '') || 'home');
  if (NA_ALIAS[page]) page = NA_ALIAS[page];
  const view = document.getElementById('view');
  renderTopbar();
  renderMenu();
  if (!state.user && page !== 'login') {
    if (state.token) await loadUser();
    if (!state.user) {
      location.hash = '#/login';
      view.innerHTML = await NA_PAGES.login();
      return;
    }
  }
  if (page === 'login' && state.user) {
    location.hash = '#/home';
    page = 'home';
  }
  if (page.startsWith('admin/') && (!state.user || state.user.role !== 'admin')) {
    view.innerHTML = card('', emptyState('无权访问'));
    return;
  }
  const fn = NA_PAGES[page] || NA_PAGES.home;
  loading(true);
  try {
    view.innerHTML = await fn(arg);
  } catch (e) {
    view.innerHTML = card('出错了', emptyState(e.message));
  } finally {
    loading(false);
  }
};

/* ---------------- 页面：登录 ---------------- */
async function naLogin() {
  const s = state.site || {};
  return `<div class="login-page"><div class="login-card">
    <h3>${esc(s.name || 'NyanLike 转发面板')}</h3>
    <div class="tabs">
      <span class="tab ${state.loginTab === 'login' ? 'on' : ''}" data-act="tab" data-id="login">登录</span>
      ${s.allow_register === false ? '' : `<span class="tab ${state.loginTab === 'register' ? 'on' : ''}" data-act="tab" data-id="register">注册</span>`}
    </div>
    ${state.loginTab === 'login' ? `
      <form data-form="login">
        <div class="field"><label>用户名</label><input class="input" name="username" autocomplete="username" required /></div>
        <div class="field"><label>密码</label><input class="input" name="password" type="password" autocomplete="current-password" required /></div>
        <button class="btn btn-primary" style="width:100%">登 录</button>
      </form>
      <div class="small muted" style="margin-top:14px;text-align:center">首装默认管理员：admin / admin12345</div>`
      : `
      <form data-form="register">
        <div class="field"><label>用户名</label><input class="input" name="username" required /></div>
        <div class="field"><label>密码</label><input class="input" name="password" type="password" required /></div>
        ${s.invite_only ? `<div class="field"><label>邀请码</label><input class="input" name="invite" required /></div>` : ''}
        <button class="btn btn-primary" style="width:100%">注 册</button>
      </form>`}
  </div></div>`;
}

/* ---------------- 页面：主页 ---------------- */
async function naHome() {
  const u = state.user, s = state.site;
  const acc = (label, body) => `<div class="acc-row" data-act="collapse"><span>${label}</span><span class="chev">${ico('chevron')}</span></div><div class="acc-body">${body}</div>`;
  return `${card('欢迎使用', `
      <h3 style="margin:0 0 18px;font-size:20px;font-weight:600">${esc(s.name)}</h3>
      <div style="line-height:2.2">
        <div>nyanlike 面板版本: ${esc(s.version || '20261230')}</div>
        <div>当前账号: ${esc(u.username)} · ${esc(u.group_name || '未分组')} · 到期 ${fmtTime(u.expired_at)}</div>
        <div class="muted">计费模式：${s.traffic_mode === 'both' ? '双向计费' : s.traffic_mode === 'one_way' ? '仅取单向' : '双向折半（近似单向）'}</div>
      </div>`)}
    ${card('站点公告', `<div style="line-height:2;white-space:pre-wrap">${esc(s.notice || '暂无公告')}</div>`)}
    <div class="card card-plain" style="padding:0">
      ${acc('站点信息', `
        <div>站点名称：${esc(s.name)}</div>
        <div>允许注册：${s.allow_register === false ? '关闭' : '开启'}${s.invite_only ? '（仅邀请）' : ''}</div>
        <div>最低充值：${fmtMoney(s.min_recharge)}</div>
        <div>允许用户自带出口：${s.allow_user_out === false ? '禁止' : '允许'}</div>`)}
      ${acc('后端信息', `
        <div>面板版本：${esc(s.version || '20261230')}</div>
        <div>接口地址：${esc(location.origin + '/api/v1')}</div>
        <div>登录账号：${esc(u.username)}（${u.role === 'admin' ? '管理员' : '普通用户'}）</div>`)}
    </div>`;
}

/* ---------------- 页面：个人中心 ---------------- */
async function naProfile() {
  const u = state.user;
  const row = (label, value) => `<div class="set-row"><label>${label}</label><div>${value}</div></div>`;
  return `${card('用户信息', `
      ${row('用户名', esc(u.username))}
      ${row('用户类型', u.role === 'admin' ? '管理员' : '普通用户')}
      ${row('用户组', esc(u.group_name || '未分组'))}
      ${row('套餐', esc(u.package_name || '无'))}
      ${row('套餐失效', fmtTime(u.expired_at))}
      ${row('流量', `${fmtGB(u.traffic_used)} / ${u.traffic_total ? fmtGB(u.traffic_total) : '不限'}`)}
      ${row('最大规则数', u.max_rules)}
      ${row('账号限速', u.speed_mbps ? u.speed_mbps + ' Mbps' : '不限')}
      ${row('钱包余额', `${fmtMoney(u.balance)} ${btnIcon('wallet', '充值', 'todo')}`)}
      ${row('邀请码', `<code>${esc(u.invite_code || '-')}</code>`)}
      ${row('注册时间', fmtTime(u.created_at))}`)}
    ${card('账户设置', `
      <div class="set-row"><label>自动续费</label>
        <div class="muted">如果您的套餐临近到期，或者流量用完，系统将自动续费。请保证余额充足，否则会续费失败。</div></div>
      <div class="set-row" style="grid-template-columns:1fr;justify-items:end">
        <label class="sw"><input type="checkbox" disabled /></label></div>
      <div class="set-row" style="grid-template-columns:1fr"><label style="font-size:16px;font-weight:600">重置密码</label></div>
      <form data-form="password" style="max-width:520px">
        <div class="field"><label>原密码</label><input class="input" name="old_password" type="password" required /></div>
        <div class="field"><label>新密码</label><input class="input" name="new_password" type="password" required /></div>
        <button class="btn btn-primary">保存</button>
      </form>`)}`;
}

/* ---------------- 页面：转发规则 ---------------- */
async function naRules() {
  const data = await api('/user/rules');
  state.rulesData = data;
  state.ruleGroupOptions = data.groups.filter((g) => g.role !== 'out' || (state.site && state.site.allow_user_out !== false));
  const st = data.stats;
  const tags = [...new Set(data.list.map((r) => r.tag).filter(Boolean))];
  const filterTag = state.ruleTag || '';
  const list = filterTag ? data.list.filter((r) => (filterTag === '__none' ? !r.tag : r.tag === filterTag)) : data.list;
  const rows = list.map((r) => `<tr>
    <td style="width:40px"><input type="checkbox" class="rule-check" value="${r.id}" ${state.selected.has(r.id) ? 'checked' : ''} /></td>
    <td><div style="font-weight:500">${esc(r.name)}</div><div class="small muted">#${r.id}${r.tag ? ' · ' + esc(r.tag) : ''}</div></td>
    <td><div>${esc(r.group_name || '-')}</div><div class="small muted">倍率 ${r.multiplier} · 端口 ${r.port} · ${r.device_count} 台在线</div></td>
    <td>${r.out_group_name ? `<div>${esc(r.out_group_name)}</div><div class="small muted">中转 ${r.relay_port} → ${esc(r.target || '')}</div>` : esc(r.target || '-')}</td>
    <td class="num">${fmtGB(r.used_bytes)}</td>
    <td>${statusTag(r.status)}</td>
    <td style="white-space:nowrap">
      ${iconBtn('edit', 'edit-rule', r.id, '编辑')}
      ${iconBtn(r.status === 'active' ? 'pause' : 'play', 'toggle-rule', r.id, r.status === 'active' ? '暂停' : '启动').replace(`data-id="${r.id}"`, `data-id="${r.id}" data-status="${r.status === 'active' ? 'paused' : 'active'}"`)}
      ${iconBtn('up', 'up-rule', r.id, '上移')}
      ${iconBtn('down', 'down-rule', r.id, '下移')}
      ${iconBtn('trash', 'del-rule', r.id, '删除', 'danger')}
    </td></tr>`).join('');

  const rail = `<div class="rail">
      <div class="r" data-act="todo">${ico('grouping')}分组</div>
      <div class="r" data-act="new-rule">${ico('plus')}单条</div>
      <div class="r" data-act="todo">${ico('box')}批量</div>
      <div class="r" data-act="todo">${ico('down')}导入</div>
      <div class="r" data-act="export-rules">${ico('up')}导出</div>
      <div class="r" data-act="todo">${ico('refresh')}切换</div>
      <div class="r" data-act="todo">${ico('chart')}流量</div>
      <div class="r" data-act="batch" data-id="pause">${ico('pause')}暂停</div>
      <div class="r" data-act="batch" data-id="start">${ico('play')}启动</div>
      <div class="r" data-act="batch" data-id="delete">${ico('trash')}删除</div>
    </div>`;

  return `${card('我的转发规则', `
      <div class="card-toolbar">
        ${btnIcon('search', '搜索规则', 'rule-search')}
        ${btnIcon('refresh', '刷新', 'reload')}
        ${btnIcon('stats', '统计数据', 'todo')}
      </div>
      <div class="inline-stats" style="margin-bottom:14px">
        <span class="kv">流量: ${fmtGB(st.traffic_used)} / ${st.traffic_total ? fmtGB(st.traffic_total) : '不限'}</span>
        <span class="kv">到期: ${fmtTime(st.expired_at)}</span>
        <span class="kv">规则数: ${st.rule_count} / ${st.max_rules}</span>
        <span class="kv" data-act="todo">${ico('gear')} 管理分组</span>
        ${chip('全部', 'filter-tag', '', filterTag === '')}
        ${chip(`未分组 (${data.list.filter((r) => !r.tag).length})`, 'filter-tag', '__none', filterTag === '__none')}
        ${tags.map((t) => chip(`${esc(t)} (${data.list.filter((r) => r.tag === t).length})`, 'filter-tag', esc(t), filterTag === t)).join('')}
      </div>
      <div class="card-toolbar">
        ${btnIcon('plus', '添加规则', 'new-rule')}
        ${btnIcon('down', '批量导入', 'todo')}
        ${btnIcon('up', '批量导出', 'export-rules')}
        ${btnIcon('refresh', '批量切换', 'todo')}
        ${btnIcon('trash', '清空流量', 'todo')}
        ${btnIcon('trash', '删除选中', 'batch', 'delete')}
      </div>
      ${tb(['', '规则名', '入口', '出口', '已用流量', '状态', '操作'], rows)}
    `)}${rail}`;
}

/* ---------------- 页面：商城 ---------------- */
async function naShop() {
  const data = await api('/shop/packages');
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
      <div class="foot">${btn(`购买 · ${fmtMoney(p.price)}`, 'buy', p.id, 'btn-primary')}</div>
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
        <button class="btn btn-primary">兑换</button>
      </form>`)}`;
}

/* ---------------- 页面：我的订单 ---------------- */
async function naOrders() {
  const data = await api('/user/orders');
  const rows = data.list.map((o) => `<tr>
      <td>${o.id}</td><td>${esc(o.username || state.user.username)}</td>
      <td>${fmtTime(o.created_at)}</td><td>${fmtTime(o.created_at)}</td>
      <td>${esc(o.package_name || '-')}</td>
      <td class="num">${fmtMoney(o.amount)}</td>
      <td>套餐购买</td>
      <td><span class="tag tag-green">已完成</span></td>
      <td>-</td></tr>`).join('');
  return `${card('我的订单', tb(['订单号', '用户', '创建时间', '支付时间', '订单信息', '金额', '类型', '状态', '操作'], rows))}`;
}

/* ---------------- 页面：节点状态 ---------------- */
async function naNodes() {
  const data = await api('/nodes');
  const rows = data.list.map((g) => `<tr>
      <td><span class="badge-dot ${g.online ? 'on' : ''}"></span>${esc(g.name)}</td>
      <td>${g.role === 'in' || g.role === 'in_direct' ? '入口' : '出口'}</td>
      <td>${esc(g.port_range)}</td>
      <td class="num">${g.multiplier}</td>
      <td>${g.online} / ${g.total}</td>
      <td class="muted">${esc(g.note || '')}</td></tr>`).join('');
  return `${card('节点状态', tb(['节点名称', '类型', '端口段', '倍率', '在线设备', '备注'], rows), btnIcon('refresh', '刷新', 'reload'))}`;
}

/* ---------------- 页面：仪表盘 ---------------- */
async function naDashboard() {
  const d = await api('/admin/dashboard');
  const cell = (label, value, sub) => `<div class="stat-cell"><div class="l">${label}</div><div class="v">${value}${sub ? `<small>${sub}</small>` : ''}</div></div>`;
  const bars = (list, key) => {
    if (!list || !list.length) return emptyState('暂无流量数据');
    const max = Math.max(...list.map((r) => Number(r[key] || 0)), 1);
    return list.slice(0, 10).map((r) => {
      const v = Number(r[key] || 0);
      return `<div class="bar-row"><div class="nm">${esc(r.username || r.name || ('#' + (r.user_id || r.id || '')))}</div>
        <div class="track"><div class="fill" style="width:${Math.max(2, (v / max) * 100).toFixed(1)}%"></div></div>
        <div class="val">${fmtGB(v)}</div></div>`;
    }).join('');
  };
  return `${card('数据一览', `<div class="stat-grid">
        ${cell('今日充值', fmtMoney(d.today_recharge))}
        ${cell('昨日充值', fmtMoney(d.yesterday_recharge))}
        ${cell('本月充值', fmtMoney(d.month_recharge))}
        ${cell('上月充值', '0.00 元')}
        ${cell('今日单向流量', fmtGB(d.today_traffic))}
        ${cell('昨日单向流量', fmtGB(d.yesterday_traffic))}
        ${cell('总用户', d.users, `在线活跃 ${d.active_users}`)}
        ${cell('规则总数', d.rules, `在线设备 ${d.online_devices}`)}
      </div>`)}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      ${card('今日用户流量排行', bars(d.user_rank, 'bytes'))}
      ${card('昨日用户流量排行', emptyState('暂无昨日数据'))}
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      ${card('今日节点流量排行', bars(d.node_rank, 'bytes'))}
      ${card('昨日节点流量排行', emptyState('暂无昨日数据'))}
    </div>`;
}

/* ---------------- 页面：用户管理 ---------------- */
async function naAdminUsers(page = 1) {
  const q = state.userQuery || '';
  const data = await api(`/admin/users?page=${page}&size=30&q=${encodeURIComponent(q)}`);
  const groups = await api('/admin/groups');
  state.adminGroups = groups.list;
  const rules = await api('/admin/rules').catch(() => ({ list: [] }));
  const totalPages = Math.max(1, Math.ceil(data.total / (data.size || 30)));
  const rows = data.list.map((u) => `<tr>
      <td class="num">${u.uid != null ? u.uid : u.id}</td>
      <td>${esc(u.username)}</td>
      <td>${fmtTime(u.expired_at)}</td>
      <td class="num">${fmtGB(u.traffic_used)} / ${u.traffic_total ? fmtGB(u.traffic_total) : '不限'}</td>
      <td>${esc(u.package_name || '-')}</td>
      <td>${esc(u.group_name || '-')}</td>
      <td class="num">${u.max_rules}</td>
      <td class="num">${Number(u.balance || 0).toFixed(2)} 元</td>
      <td style="white-space:nowrap">
        ${iconBtn('edit', 'edit-user', u.id, '编辑用户')}
        ${iconBtn('eye', 'todo', u.id, '查看详情')}
        ${iconBtn('trash', 'del-user', u.id, '删除用户', 'danger')}
      </td>
      <td class="muted">${esc(u.note || '')}</td></tr>`).join('');

    const ruleRows = (rules.list || []).slice(0, 30).map((r) => `<tr>
      <td>${esc(r.username || '-')}</td><td>${esc(r.name)}</td>
      <td>${esc(r.gname || '-')}:${r.port}</td>
      <td>${esc(r.target_addr || '-')}:${r.target_port}</td>
      <td class="num">${fmtGB(r.used_bytes)}</td>
      <td>${statusTag(r.status)}</td>
      <td>${iconBtn('trash', 'del-admin-rule', r.id, '删除', 'danger')}</td></tr>`).join('');

  return `
    ${card('用户管理', `
      <div class="card-toolbar">
        ${btnIcon('plus', '添加用户', 'add-user')}
        ${btnIcon('search', '搜索规则', 'todo')}
        ${btnIcon('trash', '清理无效用户', 'todo')}
        ${btnIcon('trash', '清理无效规则', 'todo')}
        ${btnIcon('refresh', '刷新', 'reload')}
        <div style="margin-left:auto;display:flex;gap:8px">
          <input class="input" id="userSearch" placeholder="搜索用户名" value="${esc(q)}" style="width:180px" />
          ${btnIcon('search', '搜索', 'search-user')}
        </div>
      </div>
      ${tb(['UID', '用户名', '过期时间', '流量', '套餐', '用户组', '最大规则数', '钱包余额', '操作', '备注'], rows)}
      <div class="card-toolbar" style="justify-content:center;margin:16px 0 0">
        ${btn('上一页', 'user-page', page - 1, page <= 1 ? '' : '').replace('<button', `<button ${page <= 1 ? 'disabled' : ''}`)}
        <span class="muted" style="align-self:center">第 ${page} / ${totalPages} 页，共 ${data.total} 条</span>
        ${btn('下一页', 'user-page', page + 1).replace('<button', `<button ${page >= totalPages ? 'disabled' : ''}`)}
      </div>`, btnIcon('gear', '显示列', 'todo'))}
    ${card('规则列表', tb(['用户', '规则名', '入口', '出口', '已用流量', '状态', '操作'], ruleRows))}`;
}

/* ---------------- 页面：用户组管理 ---------------- */
async function naAdminGroups() {
  const data = await api('/admin/groups');
  state.adminGroups = data.list;
  const rows = data.list.map((g) => `<tr>
      <td class="muted">${ico('drag')}</td>
      <td class="num">${g.id}</td>
      <td>${esc(g.name)}</td>
      <td class="num">${g.user_count}</td>
      <td style="white-space:nowrap">${iconBtn('edit', 'edit-group', g.id, '编辑')}${iconBtn('trash', 'del-group', g.id, '删除', 'danger')}</td></tr>`).join('');
  return `${card('用户组管理',
      tb(['排序', '用户组 ID', '名称', '用户数量', '操作'], rows),
      btnIcon('plus', '添加用户组', 'add-group') + btnIcon('doc', '查看说明', 'todo'))}`;
}

/* ---------------- 页面：套餐管理 ---------------- */
async function naAdminPackages() {
  const data = await api('/admin/packages');
  state.adminPackages = data.list;
  const rows = data.list.map((p) => `<tr>
      <td class="muted">${ico('drag')}</td>
      <td>${esc(p.name)} <span class="muted">(#${p.id})</span></td>
      <td>${typeText(p.type)}</td>
      <td class="num">${p.group_id}</td>
      <td class="num">${p.traffic_gb ? p.traffic_gb + ' GiB' : '不限'}</td>
      <td class="num">${p.max_rules}</td>
      <td class="num">${fmtMoney(p.price)}</td>
      <td>${p.hidden ? '<span class="tag tag-gray">是</span>' : '否'}</td>
      <td style="white-space:nowrap">${iconBtn('edit', 'edit-pkg', p.id, '编辑')}${iconBtn('down', 'todo', p.id, '导出')}${iconBtn('trash', 'del-pkg', p.id, '删除', 'danger')}</td></tr>`).join('');
  return `${card('套餐管理', tb(['排序', '名称', '类型', '分配用户组', '可用流量', '规则数', '价格', '隐藏', '操作'], rows),
      btnIcon('plus', '添加套餐', 'add-pkg'))}`;
}

/* ---------------- 页面：订单管理（管理端） ---------------- */
async function naAdminOrders(page = 1) {
  const data = await api(`/admin/orders?page=${page}`);
  const totalPages = Math.max(1, Math.ceil(data.total / (data.size || 30)));
  const rows = data.list.map((o) => `<tr>
      <td>${o.id}</td><td>${esc(o.username || '-')}</td>
      <td>${fmtTime(o.created_at)}</td><td>${fmtTime(o.created_at)}</td>
      <td>${esc(o.package_name || '-')}</td><td class="num">${fmtMoney(o.amount)}</td>
      <td>套餐购买</td><td><span class="tag tag-green">已完成</span></td><td>-</td></tr>`).join('');
  return `${card('订单管理', `
      <div class="card-toolbar">
        ${btnIcon('plus', '手动记账', 'todo')}
        ${btnIcon('trash', '删除选中', 'todo')}
        <span class="muted" style="margin-left:auto">共 ${data.total} 条</span>
      </div>
      ${tb(['订单号', '用户', '创建时间', '支付时间', '订单信息', '金额', '类型', '状态', '操作'], rows)}
      <div class="card-toolbar" style="justify-content:center;margin:16px 0 0">
        ${btn('上一页', 'order-page', page - 1).replace('<button', `<button ${page <= 1 ? 'disabled' : ''}`)}
        <span class="muted" style="align-self:center">第 ${page} / ${totalPages} 页</span>
        ${btn('下一页', 'order-page', page + 1).replace('<button', `<button ${page >= totalPages ? 'disabled' : ''}`)}
      </div>`)}`;
}

/* ---------------- 页面：兑换码管理 ---------------- */
async function naAdminRedeem() {
  const data = await api('/admin/redeem');
  const rows = data.list.map((r, i) => `<tr>
      <td class="num">${i + 1}</td>
      <td><code>${esc(r.code)}</code></td>
      <td>流量 ${r.traffic_gb || 0} GiB / ${r.days || 0} 天 / 余额 ${Number(r.balance || 0).toFixed(2)} 元</td>
      <td class="num">1</td>
      <td class="num">${r.used_by ? 0 : 1}</td>
      <td style="white-space:nowrap">${iconBtn('trash', 'del-redeem', r.id, '删除', 'danger')}</td></tr>`).join('');
  return `${card('兑换码管理', `
      <div class="card-toolbar">${btnIcon('plus', '批量添加兑换码', 'add-redeem')}${btnIcon('trash', '删除选中', 'todo')}</div>
      ${tb(['序号', '代码', '套餐', '折扣比例', '剩余次数', '操作'], rows)}`)}`;
}

/* ---------------- 页面：设备组管理 ---------------- */
async function naAdminDevices() {
  const data = await api('/admin/devices');
  state.deviceInstall = {};
  data.list.forEach((g) => { state.deviceInstall[g.id] = g.install; });
  const rows = data.list.map((g) => `<tr>
      <td style="width:40px"><input type="checkbox" /></td>
      <td class="muted">${ico('drag')}</td>
      <td>${esc(g.name)} <span class="muted">(#${g.id})</span></td>
      <td class="num">${g.group_id || '-'}</td>
      <td>${g.role === 'in' ? '入口(可选直出)' : g.role === 'in_direct' ? '入口(强制直出)' : '出口'}</td>
      <td>端口: ${esc(g.port_range)}</td>
      <td class="num">${g.multiplier}</td>
      <td class="num">${fmtGB(g.used_bytes)}</td>
      <td class="num"><span class="badge-dot ${g.online ? 'on' : ''}"></span>${g.online}</td>
      <td class="muted">${esc(g.note || '')}</td>
      <td style="white-space:nowrap">
        ${btnIcon('camera', '对接', 'device-cmd', g.id, 'btn-sm')}
        ${iconBtn('key', 'regen-token', g.id, '重置密钥')}
        ${iconBtn('edit', 'edit-device-group', g.id, '编辑')}
        ${iconBtn('trash', 'del-device-group', g.id, '删除', 'danger')}
      </td></tr>`).join('');
  return `${card('设备组管理（站点管理员）', `
      <div class="card-toolbar">
        ${btnIcon('plus', '添加设备组', 'add-device-group')}
        ${btnIcon('trash', '清空流量', 'todo')}
        ${btnIcon('refresh', '刷新', 'reload')}
        ${btnIcon('grouping', '管理分组', 'todo')}
        ${chip('全部', 'todo', '', true)}
        ${chip('未分组 (' + data.list.length + ')', 'todo', 'none', false)}
      </div>
      ${tb(['', '排序', '名称', '用户组 ID', '类型', '连接地址(仅入口展示用)', '倍率', '已用流量', '在线设备', '备注', '操作'], rows)}`)}`;
}

/* ---------------- 页面：站点设置 ---------------- */
async function naAdminSite() {
  const data = await api('/admin/site');
  const s = data.site;
  const sw = (name, on, label) => `<div class="set-row"><label>${label}</label>
      <div><label class="sw"><input type="checkbox" name="${name}" ${on ? 'checked' : ''} /></label></div></div>`;
  return `<form data-form="site">
    ${card('基本', `
      <div class="set-row"><label>站点名称</label><div><input class="input" name="name" value="${esc(s.name)}" /></div></div>
      ${sw('allow_register', s.allow_register !== false, '允许注册')}
      <div class="set-row"><label>邀请注册策略</label><div>
        <select class="input" name="invite_only">
          <option value="">无限制</option>
          <option value="1" ${s.invite_only ? 'selected' : ''}>仅邀请注册</option>
        </select></div></div>
      ${sw('allow_user_out', s.allow_user_out !== false, '允许用户自带出口（单端隧道）')}
      ${sw('allow_lg', s.allow_lg !== false, '允许 Looking Glass')}
      <div class="set-row"><label>面板对外地址</label><div><input class="input" name="panel_url" value="${esc(s.panel_url || '')}" placeholder="https://panel.example.com" /></div></div>
      <div class="set-row"><label>计费模式</label><div>
        <select class="input" name="traffic_mode">
          <option value="half" ${s.traffic_mode === 'half' ? 'selected' : ''}>双向折半（近似单向）</option>
          <option value="one_way" ${s.traffic_mode === 'one_way' ? 'selected' : ''}>仅取单向</option>
          <option value="both" ${s.traffic_mode === 'both' ? 'selected' : ''}>双向全计</option>
        </select></div></div>
      <div class="set-row"><label>最低充值金额（元）</label><div><input class="input" name="min_recharge" type="number" step="0.01" value="${s.min_recharge || 1}" /></div></div>
      <div style="text-align:right;margin-top:8px"><button class="btn btn-primary">保存</button></div>`)}
    ${card('站点公告', `
      <textarea class="input" name="notice" rows="8" style="min-height:160px">${esc(s.notice || '')}</textarea>
      <div style="text-align:right;margin-top:12px"><button class="btn btn-primary">保存</button></div>`)}
  </form>`;
}

/* ---------------- 页面：规则总览 ---------------- */
async function naAdminRules() {
  const data = await api('/admin/rules');
  const rows = data.list.map((r) => `<tr>
      <td>${esc(r.username || '-')}</td><td>${esc(r.name)}</td>
      <td>${esc(r.gname || '-')}:${r.port}</td>
      <td>${esc(r.target_addr || '-')}:${r.target_port}</td>
      <td class="num">${fmtGB(r.used_bytes)}</td>
      <td>${statusTag(r.status)}</td>
      <td>${iconBtn('trash', 'del-admin-rule', r.id, '删除', 'danger')}</td></tr>`).join('');
  return `${card('规则总览', tb(['用户', '规则名', '入口', '出口', '已用流量', '状态', '操作'], rows),
      btnIcon('refresh', '刷新', 'reload'))}`;
}

/* ---------------- 页面表 ---------------- */
const NA_PAGES = {
  login: naLogin,
  home: naHome,
  profile: naProfile,
  rules: naRules,
  shop: naShop,
  orders: naOrders,
  nodes: naNodes,
  'admin/dashboard': naDashboard,
  'admin/users': naAdminUsers,
  'admin/groups': naAdminGroups,
  'admin/packages': naAdminPackages,
  'admin/orders': naAdminOrders,
  'admin/redeem': naAdminRedeem,
  'admin/devices': naAdminDevices,
  'admin/site': naAdminSite,
  'admin/rules': naAdminRules,
  'admin/invites': async () => card('邀请记录', emptyState('该功能已按需求移除')),
};

/* ---------------- 补充交互（主题 / 折叠 / 暂未开放） ---------------- */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  if (act === 'menu-admin-toggle') {
    state.menuAdminClosed = !state.menuAdminClosed;
    localStorage.setItem('nl_menu_admin_closed', state.menuAdminClosed ? '1' : '0');
    renderMenu();
    return;
  }
  if (act === 'dark-toggle') {
    document.body.classList.toggle('dark');
    localStorage.setItem('nl_dark', document.body.classList.contains('dark') ? '1' : '0');
    return;
  }
  if (act === 'device-cmd') {
    const cmd = (state.deviceInstall || {})[id] || '';
    openModal({
      title: '节点对接命令',
      body: `<div class="field"><label>在该节点服务器 root 下执行</label><div class="code-box">${esc(cmd)}</div></div>
        <div class="btn-row"><button class="btn btn-sm" data-act="copy-text" data-id="${esc(cmd)}">复制命令</button></div>`,
      okText: '关闭', onOk: async () => true,
    });
    return;
  }
  if (act === 'rule-search') {
    const q = prompt('按规则名 / 目标地址搜索（留空清空）') || '';
    state.ruleQuery = q;
    render();
    return;
  }
  if (act === 'todo') {
    toast('该功能暂未开放');
    return;
  }
});
/* 启动时恢复主题与菜单折叠状态 */
(function () {
  if (localStorage.getItem('nl_dark') === '1') document.body.classList.add('dark');
  if (localStorage.getItem('nl_menu_admin_closed') === '1') state.menuAdminClosed = true;
  setTimeout(() => { try { render(); } catch (e) {} }, 0);
})();
