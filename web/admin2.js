'use strict';
/* 管理端弹窗 + 事件处理 + 路由 + 启动 */

function openUserModal(u) {
  const groups = state.adminGroups || [];
  openModal({
    title: u ? `编辑用户 ${u.username}` : '添加用户',
    body: `
      <div class="inline-fields">
        <div class="field"><label>用户名</label><input class="input" name="username" value="${esc(u ? u.username : '')}" ${u ? 'disabled' : ''} /></div>
        <div class="field"><label>${u ? '重置密码（留空不改）' : '密码'}</label><input class="input" name="password" type="password" placeholder="${u ? '留空则不变' : '默认 123456'}" /></div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>用户组</label>
          <select class="input" name="group_id">
            ${(u && !groups.some((g) => g.id === u.group_id) ? `<option value="${u.group_id}" selected>未分组（#${u.group_id}）</option>` : '')}
            ${groups.map((g) => `<option value="${g.id}" ${u && u.group_id === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>最大规则数</label><input class="input" name="max_rules" type="number" value="${u ? u.max_rules : 3}" /></div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>到期时间</label><input class="input" name="expired_at" type="datetime-local" value="${u ? toLocalInput(u.expired_at) : ''}" /></div>
        <div class="field"><label>流量总量（GiB，0 为不限）</label><input class="input" name="traffic_gb" type="number" step="0.01" value="${u ? (u.traffic_total / 1073741824).toFixed(2) : 100}" /></div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>已用流量（GiB）</label><input class="input" name="traffic_used_gb" type="number" step="0.01" value="${u ? (u.traffic_used / 1073741824).toFixed(2) : 0}" /></div>
        <div class="field"><label>余额（元）</label><input class="input" name="balance" type="number" step="0.01" value="${u ? u.balance : 0}" /></div>
      </div>
      <div class="field"><label>账号限速（Mbps，0 为不限；会作用到该账号每条规则）</label>
        <input class="input" name="speed_mbps" type="number" step="0.1" value="${u ? (u.speed_mbps || 0) : 0}" /></div>
      <div class="field"><label>备注</label><input class="input" name="note" value="${esc(u ? u.note : '')}" /></div>`,
    okText: u ? '保存' : '创建',
    onOk: async (form) => {
      const fd = new FormData(form);
      const body = {
        username: fd.get('username'),
        password: fd.get('password') || '',
        group_id: Number(fd.get('group_id')),
        max_rules: Number(fd.get('max_rules')),
        expired_at: fromLocalInput(fd.get('expired_at')),
        traffic_gb: Number(fd.get('traffic_gb')),
        traffic_used_gb: Number(fd.get('traffic_used_gb')),
        speed_mbps: Number(fd.get('speed_mbps') || 0),
        balance: Number(fd.get('balance')),
        note: fd.get('note'),
      };
      if (u) await api('/admin/users/' + u.id, { method: 'PUT', body });
      else await api('/admin/users', { method: 'POST', body });
      toast(u ? '用户已更新' : '用户已创建');
      render();
    },
  });
}

function openGroupModal(g) {
  openModal({
    title: g ? `编辑用户组 ${g.name}` : '添加用户组',
    body: `
      <div class="field"><label>名称</label><input class="input" name="name" value="${esc(g ? g.name : '')}" /></div>
      <div class="inline-fields">
        <div class="field"><label>排序</label><input class="input" name="sort" type="number" value="${g ? g.sort : 0}" /></div>
        <div class="field"><label>默认最大规则数</label><input class="input" name="max_rules" type="number" value="${g ? g.max_rules : 3}" /></div>
      </div>
      <div class="field"><label>倍率（仅作展示/记账参考）</label><input class="input" name="multiplier" type="number" step="0.1" value="${g ? g.multiplier : 1}" /></div>`,
    onOk: async (form) => {
      const fd = new FormData(form);
      const body = { name: fd.get('name'), sort: Number(fd.get('sort')), max_rules: Number(fd.get('max_rules')), multiplier: Number(fd.get('multiplier')) };
      if (g) await api('/admin/groups/' + g.id, { method: 'PUT', body });
      else await api('/admin/groups', { method: 'POST', body });
      toast('已保存');
      render();
    },
  });
}

function openPkgModal(p) {
  const groups = state.adminGroups || [];
  openModal({
    title: p ? `编辑套餐 ${p.name}` : '添加套餐',
    body: `
      <div class="field"><label>套餐名</label><input class="input" name="name" value="${esc(p ? p.name : '')}" /></div>
      <div class="inline-fields">
        <div class="field"><label>类型</label>
          <select class="input" name="type">
            <option value="day" ${p && p.type === 'day' ? 'selected' : ''}>日付</option>
            <option value="month" ${p && p.type === 'month' ? 'selected' : ''}>月付</option>
            <option value="once" ${p && p.type === 'once' ? 'selected' : ''}>一次性</option>
          </select>
        </div>
        <div class="field"><label>分配用户组</label>
          <select class="input" name="group_id">
            ${groups.map((g) => `<option value="${g.id}" ${p && p.group_id === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>流量 (GiB)</label><input class="input" name="traffic_gb" type="number" step="0.01" value="${p ? p.traffic_gb : 100}" /></div>
        <div class="field"><label>规则数</label><input class="input" name="max_rules" type="number" value="${p ? p.max_rules : 3}" /></div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>限速（Mbps，0 为不限）</label><input class="input" name="speed_mbps" type="number" step="0.1" value="${p ? (p.speed_mbps || 0) : 0}" /></div>
        <div class="field"><label>时长（天）</label><input class="input" name="days" type="number" value="${p ? p.days : 30}" /></div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>价格（元）</label><input class="input" name="price" type="number" step="0.01" value="${p ? p.price : 20}" /></div>
        <div class="field"><label>排序</label><input class="input" name="sort" type="number" value="${p ? p.sort : 0}" /></div>
      </div>
      <div class="field"><label><input type="checkbox" name="hidden" ${p && p.hidden ? 'checked' : ''} /> 在商城隐藏</label></div>`,
    onOk: async (form) => {
      const fd = new FormData(form);
      const body = {
        name: fd.get('name'), type: fd.get('type'), group_id: Number(fd.get('group_id')),
        traffic_gb: Number(fd.get('traffic_gb')), max_rules: Number(fd.get('max_rules')),
        speed_mbps: Number(fd.get('speed_mbps') || 0),
        price: Number(fd.get('price')), days: Number(fd.get('days')), sort: Number(fd.get('sort')),
        hidden: fd.get('hidden') ? 1 : 0,
      };
      if (p) await api('/admin/packages/' + p.id, { method: 'PUT', body });
      else await api('/admin/packages', { method: 'POST', body });
      toast('已保存');
      render();
    },
  });
}

function openRedeemModal() {
  openModal({
    title: '生成兑换码',
    body: `
      <div class="field"><label>生成数量（≤200）</label><input class="input" name="count" type="number" value="5" /></div>
      <div class="inline-fields">
        <div class="field"><label>附赠流量 (GiB)</label><input class="input" name="traffic_gb" type="number" step="0.01" value="0" /></div>
        <div class="field"><label>附赠天数</label><input class="input" name="days" type="number" value="0" /></div>
      </div>
      <div class="field"><label>附赠余额（元）</label><input class="input" name="balance" type="number" step="0.01" value="0" /></div>`,
    okText: '生成',
    onOk: async (form) => {
      const fd = new FormData(form);
      const r = await api('/admin/redeem', {
        method: 'POST',
        body: { count: Number(fd.get('count')), traffic_gb: Number(fd.get('traffic_gb')), days: Number(fd.get('days')), balance: Number(fd.get('balance')) },
      });
      openModal({ title: `已生成 ${r.codes.length} 个兑换码（批次 ${r.batch}）`, body: `<div class="code-box">${esc(r.codes.join('\n'))}</div>`, okText: '知道了', onOk: () => render() });
      return false;
    },
  });
}

function openDeviceGroupModal(g) {
  openModal({
    title: g ? `编辑设备组 ${g.name}` : '添加设备组',
    body: `
      <div class="field"><label>名称</label><input class="input" name="name" value="${esc(g ? g.name : '')}" /></div>
      <div class="inline-fields">
        <div class="field"><label>类型</label>
          <select class="input" name="role">
            <option value="in" ${g && g.role === 'in' ? 'selected' : ''}>入口（可选直出）</option>
            <option value="in_direct" ${g && g.role === 'in_direct' ? 'selected' : ''}>入口（强制直出）</option>
            <option value="out" ${g && g.role === 'out' ? 'selected' : ''}>出口</option>
          </select>
        </div>
        <div class="field"><label>端口段</label><input class="input" name="port_range" value="${esc(g ? g.port_range : '10000-60000')}" /></div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>倍率</label><input class="input" name="multiplier" type="number" step="0.1" value="${g ? g.multiplier : 1}" /></div>
        <div class="field"><label>排序</label><input class="input" name="sort" type="number" value="${g ? g.sort : 0}" /></div>
      </div>
      <div class="field"><label>备注</label><input class="input" name="note" value="${esc(g ? g.note : '')}" /></div>`,
    onOk: async (form) => {
      const fd = new FormData(form);
      const body = {
        name: fd.get('name'), role: fd.get('role'), port_range: fd.get('port_range'),
        multiplier: Number(fd.get('multiplier')), sort: Number(fd.get('sort')), note: fd.get('note'),
      };
      if (g) await api('/admin/devices/groups/' + g.id, { method: 'PUT', body });
      else await api('/admin/devices/groups', { method: 'POST', body });
      toast('已保存');
      render();
    },
  });
}

/* ---------------- 事件处理 ---------------- */
function selectedRuleIds() {
  return Array.from(document.querySelectorAll('.rule-check:checked')).map((c) => Number(c.value));
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  try {
    switch (act) {
      case 'nav':
        location.hash = '#/' + id;
        document.getElementById('drawer').classList.remove('open');
        document.getElementById('mask').classList.remove('show');
        return;
      case 'go-login':
        location.hash = '#/login';
        return;
      case 'logout':
        localStorage.removeItem('nl_token');
        state.token = '';
        state.user = null;
        location.hash = '#/login';
        render();
        return;
      case 'tab':
        state.loginTab = id;
        render();
        return;
      case 'collapse': {
        const body = el.nextElementSibling;
        if (body) body.classList.toggle('show');
        return;
      }
      case 'reload':
        render();
        return;
      case 'new-rule':
        await openRuleModal(null);
        return;
      case 'edit-rule': {
        const rule = state.rulesData.list.find((r) => r.id === Number(id));
        await openRuleModal(rule);
        return;
      }
      case 'toggle-rule':
        await api('/user/rules/batch', { method: 'POST', body: { ids: [Number(id)], action: el.dataset.status === 'active' ? 'start' : 'pause' } });
        toast('状态已更新');
        render();
        return;
      case 'del-rule': {
        if (!confirm('确定删除这条规则？')) return;
        await api('/user/rules/' + id, { method: 'DELETE' });
        toast('已删除');
        render();
        return;
      }
      case 'up-rule':
      case 'down-rule': {
        const list = state.rulesData.list.slice();
        const i = list.findIndex((r) => r.id === Number(id));
        const j = act === 'up-rule' ? i - 1 : i + 1;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        await api('/user/rules/sort', { method: 'POST', body: { ids: list.map((r) => r.id) } });
        render();
        return;
      }
      case 'export-rules': {
        const r = await api('/user/rules/export');
        const blob = new Blob([r.csv], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'forward-rules.csv';
        a.click();
        URL.revokeObjectURL(a.href);
        return;
      }
      case 'filter-tag':
        state.ruleTag = id;
        render();
        return;
      case 'batch': {
        const ids = selectedRuleIds();
        if (!ids.length) { toast('请先勾选规则', 'err'); return; }
        if (id === 'tag') {
          const tag = prompt('输入分组标签（留空表示清空分组）') || '';
          await api('/user/rules/batch', { method: 'POST', body: { ids, action: 'tag', tag } });
          toast('分组已更新');
        } else {
          if (id === 'delete' && !confirm(`确定删除 ${ids.length} 条规则？`)) return;
          await api('/user/rules/batch', { method: 'POST', body: { ids, action: id } });
          toast('批量操作完成');
        }
        state.selected.clear();
        render();
        return;
      }
      case 'buy': {
        if (!confirm('确定使用余额购买该套餐？')) return;
        await api('/shop/buy', { method: 'POST', body: { package_id: Number(id) } });
        toast('购买成功');
        await loadUser();
        render();
        return;
      }
      case 'copy-text':
        await navigator.clipboard.writeText(id);
        toast('已复制到剪贴板');
        return;
      case 'user-page':
        render('admin/users', Number(id));
        return;
      case 'order-page':
        render('admin/orders', Number(id));
        return;
      case 'add-user':
        openUserModal(null);
        return;
      case 'edit-user': {
        const u = await api('/admin/users/' + Number(id));
        openUserModal(u);
        return;
      }
      case 'del-user':
        if (!confirm('确定删除该用户？其规则也会一并删除。')) return;
        await api('/admin/users/' + id, { method: 'DELETE' });
        toast('已删除');
        render();
        return;
      case 'add-group':
        openGroupModal(null);
        return;
      case 'edit-group':
        openGroupModal((state.adminGroups || []).find((g) => g.id === Number(id)));
        return;
      case 'del-group':
        if (!confirm('确定删除该用户组？')) return;
        await api('/admin/groups/' + id, { method: 'DELETE' });
        toast('已删除');
        render();
        return;
      case 'add-pkg':
        openPkgModal(null);
        return;
      case 'edit-pkg':
        openPkgModal((state.adminPackages || []).find((p) => p.id === Number(id)));
        return;
      case 'del-pkg':
        if (!confirm('确定删除该套餐？')) return;
        await api('/admin/packages/' + id, { method: 'DELETE' });
        toast('已删除');
        render();
        return;
      case 'add-redeem':
        openRedeemModal();
        return;
      case 'del-redeem':
        if (!confirm('确定删除该兑换码？')) return;
        await api('/admin/redeem/' + id, { method: 'DELETE' });
        toast('已删除');
        render();
        return;
      case 'add-device-group':
        openDeviceGroupModal(null);
        return;
      case 'edit-device-group': {
        const d = await api('/admin/devices');
        openDeviceGroupModal(d.list.find((g) => g.id === Number(id)));
        return;
      }
      case 'regen-token':
        if (!confirm('重置密钥后，旧节点会掉线，需要重新执行对接命令。继续？')) return;
        await api(`/admin/devices/groups/${id}/token`, { method: 'POST' });
        toast('密钥已重置');
        render();
        return;
      case 'del-device-group':
        if (!confirm('确定删除该设备组？相关规则会一并删除。')) return;
        await api('/admin/devices/groups/' + id, { method: 'DELETE' });
        toast('已删除');
        render();
        return;
      case 'del-admin-rule':
        if (!confirm('确定删除该规则？')) return;
        await api('/admin/rules/' + id, { method: 'DELETE' });
        toast('已删除');
        render();
        return;
      case 'search-user':
        state.userQuery = document.getElementById('userSearch').value.trim();
        render('admin/users', 1);
        return;
      default:
        return;
    }
  } catch (err) {
    toast(err.message, 'err');
  }
});

document.addEventListener('change', (e) => {
  if (e.target.classList.contains('rule-check')) {
    const id = Number(e.target.value);
    if (e.target.checked) state.selected.add(id); else state.selected.delete(id);
    const c = document.getElementById('selCount');
    if (c) c.textContent = state.selected.size;
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'modalForm') {
    e.preventDefault();
    const okBtn = document.getElementById('modalOk');
    if (okBtn && !okBtn.disabled) okBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return;
  }
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form;
  const fd = new FormData(form);
  try {
    if (kind === 'login') {
      loading(true);
      const r = await api('/auth/login', { method: 'POST', body: { username: fd.get('username'), password: fd.get('password') } });
      state.token = r.token;
      localStorage.setItem('nl_token', r.token);
      state.user = r.user;
      await loadUser();
      state.loginTab = 'login';
      location.hash = '#/home';
      render();
      return;
    }
    if (kind === 'register') {
      await api('/auth/register', { method: 'POST', body: { username: fd.get('username'), password: fd.get('password'), invite: fd.get('invite') || '' } });
      toast('注册成功，请登录');
      state.loginTab = 'login';
      render();
      return;
    }
    if (kind === 'password') {
      await api('/user/password', { method: 'POST', body: { old_password: fd.get('old_password'), new_password: fd.get('new_password') } });
      toast('密码已修改');
      form.reset();
      return;
    }
    if (kind === 'redeem') {
      const r = await api('/user/redeem', { method: 'POST', body: { code: fd.get('code') } });
      toast(`兑换成功：${r.traffic_gb ? r.traffic_gb + 'GiB ' : ''}${r.days ? r.days + '天 ' : ''}${r.balance ? r.balance + '元' : ''}`);
      await loadUser();
      render();
      return;
    }
    if (kind === 'site') {
      const body = {
        name: fd.get('name'),
        panel_url: fd.get('panel_url'),
        notice: fd.get('notice'),
        traffic_mode: fd.get('traffic_mode'),
        min_recharge: Number(fd.get('min_recharge')),
        allow_register: fd.get('allow_register') ? true : false,
        invite_only: fd.get('invite_only') ? true : false,
        allow_user_out: fd.get('allow_user_out') ? true : false,
        allow_lg: fd.get('allow_lg') ? true : false,
      };
      await api('/admin/site', { method: 'PUT', body });
      state.site = (await api('/admin/site')).site;
      toast('站点设置已保存');
      renderTopbar();
      return;
    }
  } finally {
    loading(false);
  }
});

/* ---------------- 路由 ---------------- */
const PAGES = {
  'login': pageLogin,
  'home': pageHome,
  'profile': pageProfile,
  'rules': pageRules,
  'shop': pageShop,
  'orders': pageOrders,
  'nodes': pageNodes,
  'admin/dashboard': pageAdminDashboard,
  'admin/users': pageAdminUsers,
  'admin/groups': pageAdminGroups,
  'admin/orders': pageAdminOrders,
  'admin/packages': pageAdminPackages,
  'admin/redeem': pageAdminRedeem,
  'admin/devices': pageAdminDevices,
  'admin/rules': pageAdminRules,
  'admin/site': pageAdminSite,
  'admin/invites': pageAdminInvites,
};

async function loadUser() {
  if (!state.token) return;
  try {
    state.user = await api('/user/info');
  } catch (e) {
    state.user = null;
  }
}

let currentPage = null;
async function render(page, arg) {
  page = page || (location.hash.replace(/^#\//, '') || 'home');
  currentPage = page;
  const view = document.getElementById('view');
  renderTopbar();
  renderMenu();
  if (!state.user && page !== 'login') {
    if (state.token) await loadUser();
    if (!state.user) {
      location.hash = '#/login';
      view.innerHTML = await pageLogin();
      return;
    }
  }
  if (page === 'login' && state.user) {
    location.hash = '#/home';
    page = 'home';
  }
  if (page.startsWith('admin/') && (!state.user || state.user.role !== 'admin')) {
    view.innerHTML = '<div class="empty">无权限</div>';
    return;
  }
  const fn = PAGES[page] || pageHome;
  try {
    loading(true);
    view.innerHTML = await fn(arg);
  } catch (e) {
    view.innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`;
  } finally {
    loading(false);
  }
}

window.addEventListener('hashchange', () => render());

document.getElementById('menuBtn').addEventListener('click', () => {
  document.getElementById('drawer').classList.add('open');
  document.getElementById('mask').classList.add('show');
});
document.getElementById('drawerClose').addEventListener('click', closeDrawer);
document.getElementById('mask').addEventListener('click', closeDrawer);
function closeDrawer() {
  document.getElementById('drawer').classList.remove('open');
  document.getElementById('mask').classList.remove('show');
}

(async function boot() {
  try { state.site = await api('/guest/site_info'); } catch (e) { state.site = { name: 'NyanLike 转发面板' }; }
  await loadUser();
  if (!state.user && !location.hash.startsWith('#/login')) location.hash = '#/login';
  render();
})();
