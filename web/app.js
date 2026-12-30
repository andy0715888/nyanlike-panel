'use strict';
/* NyanLike 转发面板 - 前端（纯原生 JS，无构建步骤） */

const API = '/api/v1';
const state = {
  token: localStorage.getItem('nl_token') || '',
  user: null,
  site: null,
  loginTab: 'login',
  rulesData: null,
  adminGroups: null,
  adminPackages: null,
  selected: new Set(),
};

/* ---------------- 基础工具 ---------------- */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtGB(bytes) { return (Number(bytes || 0) / 1073741824).toFixed(2) + ' GiB'; }
function fmtMoney(n) { return (Number(n || 0)).toFixed(2) + ' 元'; }
function pad(n) { return String(n).padStart(2, '0'); }
function fmtTime(ms) {
  if (!ms) return '未开通';
  const d = new Date(Number(ms));
  if (d.getFullYear() > 9000) return '永久';
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function toLocalInput(ms) {
  if (!ms) return '';
  const d = new Date(Number(ms));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromLocalInput(v) { return v ? new Date(v).getTime() : 0; }
function ago(ms) {
  if (!ms) return '从未';
  const diff = Date.now() - Number(ms);
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
  if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前';
  return Math.floor(diff / 86400000) + ' 天前';
}
function toast(msg, type) {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + (type === 'err' ? 'err' : 'ok');
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
function loading(on) { document.getElementById('loading').classList.toggle('show', !!on); }

async function api(path, opts = {}) {
  const init = { method: opts.method || 'GET', headers: { 'Content-Type': 'application/json' } };
  if (state.token) init.headers.Authorization = 'Bearer ' + state.token;
  if (opts.body) init.body = JSON.stringify(opts.body);
  const res = await fetch(API + path, init);
  let json = {};
  try { json = await res.json(); } catch (e) { /* ignore */ }
  if (!res.ok || json.code !== 0) {
    throw new Error(json.message || `请求失败(${res.status})`);
  }
  return json.data;
}

/* ---------------- 弹窗 ---------------- */
function openModal({ title, body, okText = '保存', onOk, wide }) {
  const wrap = document.getElementById('modalWrap');
  wrap.innerHTML = `<div class="modal" style="${wide ? 'width:min(760px,100%)' : ''}">
    <div class="modal-head"><span>${esc(title)}</span><span class="modal-x" data-modal-close>✕</span></div>
    <div class="modal-body"><form id="modalForm">${body}</form></div>
    <div class="modal-foot">
      <button class="btn" data-modal-close>取消</button>
      <button class="btn btn-primary" id="modalOk">${esc(okText)}</button>
    </div>
  </div>`;
  wrap.classList.add('show');
  const close = () => { wrap.classList.remove('show'); wrap.innerHTML = ''; };
  wrap.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', close));
  const okBtn = document.getElementById('modalOk');
  okBtn.addEventListener('click', async () => {
    if (!onOk) return close();
    okBtn.disabled = true;
    try {
      const r = await onOk(document.getElementById('modalForm'));
      if (r !== false) close();
    } catch (e) { toast(e.message, 'err'); }
    okBtn.disabled = false;
  });
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  return close;
}

/* ---------------- 菜单 / 顶栏 ---------------- */
const MENU = [
  { key: 'home', label: '🏠 主页' },
  { key: 'profile', label: '👤 个人中心' },
  { key: 'rules', label: '🔀 转发规则' },
  { key: 'shop', label: '🛒 商城' },
  { key: 'orders', label: '🧾 我的订单' },
  { key: 'nodes', label: '📡 节点状态' },
];
const ADMIN_MENU = [
  { key: 'admin/dashboard', label: '📊 仪表盘' },
  { key: 'admin/site', label: '⚙️ 站点设置' },
  { key: 'admin/users', label: '👥 用户管理' },
  { key: 'admin/groups', label: '🏷️ 用户组管理' },
  { key: 'admin/orders', label: '🧾 订单管理' },
  { key: 'admin/packages', label: '📦 套餐管理' },
  { key: 'admin/redeem', label: '🎟️ 兑换码管理' },
  { key: 'admin/devices', label: '🖧 设备组管理' },
  { key: 'admin/rules', label: '🔀 规则总览' },
  { key: 'admin/invites', label: '🤝 邀请记录' },
];

function renderTopbar() {
  const right = document.getElementById('topbarRight');
  if (state.user) {
    right.innerHTML = `<span class="small" style="opacity:.85">${esc(state.user.username)}${state.user.role === 'admin' ? ' · 管理员' : ''}</span>
      <button class="btn-ghost" data-act="logout">退出</button>`;
  } else {
    right.innerHTML = `<button class="btn-ghost" data-act="go-login">登录</button>`;
  }
  document.getElementById('siteName').textContent = state.site ? state.site.name : 'NyanLike 转发面板';
}

function renderMenu() {
  const cur = location.hash.replace(/^#\//, '') || 'home';
  const nav = document.getElementById('menu');
  let html = '';
  for (const m of MENU) {
    html += `<div class="menu-item ${cur === m.key ? 'active' : ''}" data-act="nav" data-id="${m.key}">${m.label}</div>`;
  }
  if (state.user && state.user.role === 'admin') {
    html += `<div class="menu-group">管理</div>`;
    for (const m of ADMIN_MENU) {
      html += `<div class="menu-item ${cur === m.key ? 'active' : ''}" data-act="nav" data-id="${m.key}">${m.label}</div>`;
    }
  }
  nav.innerHTML = html;
}

/* ---------------- 通用片段 ---------------- */
function statCard(label, value, sub) {
  return `<div class="stat"><div class="label">${esc(label)}</div><div class="value">${value}</div>
    ${sub ? `<div class="small muted" style="margin-top:4px">${sub}</div>` : ''}</div>`;
}
function statusTag(s) {
  if (s === 'active') return '<span class="tag tag-green">正常</span>';
  if (s === 'paused') return '<span class="tag tag-gray">已暂停</span>';
  if (s === 'exceeded') return '<span class="tag tag-orange">超流量</span>';
  if (s === 'expired') return '<span class="tag tag-red">已过期</span>';
  return `<span class="tag tag-gray">${esc(s)}</span>`;
}
function roleText(r) {
  return r === 'in' ? '入口(可选直出)' : r === 'in_direct' ? '入口(强制直出)' : '出口';
}

/* ---------------- 页面 ---------------- */
async function pageLogin() {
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

async function pageHome() {
  const u = state.user;
  const s = state.site;
  if (!u) return pageLogin();
  const pct = u.traffic_total > 0 ? Math.min(100, (u.traffic_used / u.traffic_total) * 100) : 0;
  return `<div class="page-title"><h2>欢迎使用</h2></div>
  <div class="card">
    <div style="font-size:18px;font-weight:600">${esc(s.name)}</div>
    <div class="muted" style="margin-top:6px">面板版本: ${esc(s.version)}</div>
    <div class="muted">当前账号: ${esc(u.username)} · ${esc(u.group_name || '未分组')} · 到期 ${fmtTime(u.expired_at)}</div>
  </div>
  <div class="stats">
    ${statCard('已用流量', fmtGB(u.traffic_used), `总量 ${u.traffic_total ? fmtGB(u.traffic_total) : '不限'}`)}
    ${statCard('规则数', `${u.rule_count} / ${u.max_rules}`, '可在「转发规则」中管理')}
    ${statCard('账号限速', u.speed_mbps ? `${u.speed_mbps} Mbps` : '不限', '每条规则独立生效')}
    ${statCard('钱包余额', fmtMoney(u.balance), '充值 / 兑换码入账')}
    ${statCard('到期时间', fmtTime(u.expired_at), '')}
  </div>
  ${u.traffic_total > 0 ? `<div class="card"><div class="card-title">流量使用</div>
    <div style="height:10px;background:#f0f0f0;border-radius:6px;overflow:hidden">
      <div style="height:100%;width:${pct.toFixed(1)}%;background:${pct > 90 ? '#ff4d4f' : '#1677ff'}"></div>
    </div>
    <div class="small muted" style="margin-top:8px">${fmtGB(u.traffic_used)} / ${fmtGB(u.traffic_total)}（${pct.toFixed(1)}%）</div>
  </div>` : ''}
  <div class="card">
    <div class="card-title">站点公告</div>
    <div style="line-height:1.9;white-space:pre-wrap">${esc(s.notice || '暂无公告')}</div>
  </div>
  <div class="card">
    <div class="collapse-head" data-act="collapse">站点信息<span>＋</span></div>
    <div class="collapse-body">
      <div>站点名称：${esc(s.name)}</div>
      <div>允许注册：${s.allow_register === false ? '关闭' : '开启'}${s.invite_only ? '（仅邀请）' : ''}</div>
      <div>计费模式：${s.traffic_mode === 'both' ? '双向计费' : s.traffic_mode === 'one_way' ? '单向计费' : '双向折半（近似单向）'}</div>
      <div>允许自带出口：${s.allow_user_out === false ? '禁止' : '允许'}</div>
      <div>面板最低充值：${fmtMoney(s.min_recharge)}</div>
    </div>
  </div>`;
}

async function pageProfile() {
  const u = state.user;
  const inv = await api('/user/invites');
  return `<div class="page-title"><h2>个人中心</h2></div>
  <div class="stats">
    ${statCard('UID', u.id, '')}
    ${statCard('已用流量', fmtGB(u.traffic_used), '总量 ' + (u.traffic_total ? fmtGB(u.traffic_total) : '不限'))}
    ${statCard('规则数', `${u.rule_count} / ${u.max_rules}`, '')}
    ${statCard('余额', fmtMoney(u.balance), '')}
  </div>
  <div class="card">
    <div class="card-title">账号信息</div>
    <div class="table-wrap"><table>
      <tr><th>用户名</th><td>${esc(u.username)}</td><th>用户组</th><td>${esc(u.group_name || '-')}</td></tr>
      <tr><th>当前套餐</th><td>${esc(u.package_name || '-')}</td><th>到期时间</th><td>${fmtTime(u.expired_at)}</td></tr>
      <tr><th>注册时间</th><td>${fmtTime(u.created_at)}</td><th>最近登录</th><td>${fmtTime(u.last_login_at)}</td></tr>
      <tr><th>邀请码</th><td colspan="3">${esc(u.invite_code || '-')}<span class="small muted">（好友注册时填写，可记录邀请关系）</span></td></tr>
    </table></div>
  </div>
  <div class="card">
    <div class="card-title">修改密码</div>
    <form data-form="password" style="max-width:420px">
      <div class="field"><label>原密码</label><input class="input" name="old_password" type="password" required /></div>
      <div class="field"><label>新密码</label><input class="input" name="new_password" type="password" required /></div>
      <button class="btn btn-primary">保存</button>
    </form>
  </div>
  <div class="card">
    <div class="card-title">邀请记录</div>
    ${inv.list.length ? `<div class="table-wrap"><table>
      <tr><th>被邀请用户</th><th>奖励</th><th>时间</th></tr>
      ${inv.list.map((r) => `<tr><td>${esc(r.username || '-')}</td><td>${fmtMoney(r.reward)}</td><td>${fmtTime(r.created_at)}</td></tr>`).join('')}
    </table></div>` : '<div class="empty">暂无邀请记录</div>'}
  </div>`;
}
