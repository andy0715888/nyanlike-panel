'use strict';
/* pages-v3：覆盖 nyaa.js 里的「用户管理」「设备组管理」两个页面与设备组编辑弹窗
   - 用户管理页只保留用户表（去掉多余的“规则列表”卡片）
   - 设备组管理就是“添加转发服务器”的地方，列表/弹窗按 nyaa 的字段补齐
   - 「节点状态」改为跳转到独立页面 /tz2.html（不在面板内渲染）
   - 规则可选设备组自动排除“仅监听”类型 */

(function () {
  const CSS = `
.dev-addr{max-width:220px;overflow:hidden;text-overflow:ellipsis}
.form-tip{color:#8f959e;font-size:12px;margin-top:4px}
`;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  /* 1. 让“仅监听”设备组不出现在转发规则的下拉里（/nodes 全站数据源） */
  const rawApi = api;
  window.api = async function (path, opts) {
    const data = await rawApi(path, opts);
    if (path === '/nodes' && data && Array.isArray(data.groups)) {
      data.groups = data.groups.filter((g) => g.role !== 'monitor');
    }
    return data;
  };

  /* 2. 节点状态：独立监控页 */
  NA_PAGES.nodes = function () {
    location.href = '/tz2.html';
    return '';
  };

  function roleText(role) {
    if (role === 'monitor') return '仅监听';
    if (role === 'in_direct') return '入口(强制直出)';
    if (role === 'in') return '入口';
    return '出口';
  }

  /* 3. 用户管理（只有用户表） */
  async function pageUsers(page = 1) {
    const q = state.userQuery || '';
    const data = await api(`/admin/users?page=${page}&size=30&q=${encodeURIComponent(q)}`);
    const groups = await api('/admin/groups');
    state.adminGroups = groups.list;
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

    return `${card('用户管理', `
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
        ${btn('上一页', 'user-page', page - 1).replace('<button', `<button ${page <= 1 ? 'disabled' : ''}`)}
        <span class="muted" style="align-self:center">第 ${page} / ${totalPages} 页，共 ${data.total} 条</span>
        ${btn('下一页', 'user-page', page + 1).replace('<button', `<button ${page >= totalPages ? 'disabled' : ''}`)}
      </div>`, btnIcon('gear', '显示列', 'todo'))}`;
  }

  /* 4. 设备组管理（= 添加转发服务器） */
  async function pageDevices() {
    const data = await api('/admin/devices');
    state.deviceInstall = {};
    state.deviceGroups = data.list;
    data.list.forEach((g) => { state.deviceInstall[g.id] = g.install; });
    const rows = data.list.map((g) => `<tr>
      <td style="width:40px"><input type="checkbox" /></td>
      <td class="muted">${ico('drag')}</td>
      <td>${esc(g.name)} <span class="muted">(#${g.id})</span></td>
      <td class="num">${esc(g.user_groups || '-')}</td>
      <td>${roleText(g.role)}</td>
      <td class="muted dev-addr">${esc((g.connect_addr || '').split('\n').filter(Boolean).join(' / ') || '-')}</td>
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
      ${tb(['', '排序', '名称', '用户组 ID', '类型', '连接地址', '倍率', '已用流量', '在线设备', '备注', '操作'], rows)}`)}`;
  }

  /* 5. 设备组编辑弹窗（完整字段，保存走 /form 与 /create 接口） */
  window.openDeviceGroupModal = function (g) {
    const role = g ? g.role : 'in';
    const type = role === 'out' ? 'out' : role === 'monitor' ? 'monitor' : 'in';
    const policy = role === 'in_direct' ? 'force' : (g && g.direct_policy) || 'optional';
    const hide = (g && g.hide_probe) || 'none';
    const udp = g ? (Number(g.udp_smart) !== 0) : true;
    openModal({
      title: g ? `编辑设备组 ${g.name} (#${g.id})` : '添加设备组',
      wide: true,
      body: `
        <div class="field"><label>名称</label><input class="input" name="name" value="${esc(g ? g.name : '')}" /></div>
        <div class="field"><label>用户组 ID</label><input class="input" name="user_groups" value="${esc(g ? g.user_groups || '' : '')}" placeholder="1,3（多个用英文逗号分隔）" /></div>
        <div class="inline-fields">
          <div class="field"><label>倍率</label><input class="input" name="multiplier" type="number" step="0.01" value="${g ? g.multiplier : 1}" /></div>
          <div class="field"><label>类型</label>
            <select class="input" name="type">
              <option value="in" ${type === 'in' ? 'selected' : ''}>入口</option>
              <option value="out" ${type === 'out' ? 'selected' : ''}>出口</option>
              <option value="monitor" ${type === 'monitor' ? 'selected' : ''}>仅监听</option>
            </select>
          </div>
        </div>
        <div class="field"><label>限制出口</label><input class="input" name="restrict_out" value="${esc(g ? g.restrict_out || '' : '')}" placeholder="留空表示不限制" /></div>
        <div class="field"><label>连接地址</label><textarea class="input" name="connect_addr" rows="4" placeholder="每行一个地址，例如 电信:iepl.cta.example.top">${esc(g ? g.connect_addr || '' : '')}</textarea>
          <div class="form-tip">多行填写，一行一个；仅入口/出口节点需要</div></div>
        <div class="inline-fields">
          <div class="field"><label>端口范围</label><input class="input" name="port_range" value="${esc(g ? g.port_range : '10000-60000')}" /></div>
          <div class="field"><label>直接转发 / 出口直出策略</label>
            <select class="input" name="policy">
              <option value="no" ${policy === 'no' ? 'selected' : ''}>禁止直接转发</option>
              <option value="optional" ${policy === 'optional' ? 'selected' : ''}>可选直接转发</option>
              <option value="force" ${policy === 'force' ? 'selected' : ''}>强制直接转发</option>
            </select>
          </div>
        </div>
        <div class="inline-fields">
          <div class="field"><label>UDP 智能绑定（源进源出）</label><label class="sw"><input type="checkbox" name="udp_smart" ${udp ? 'checked' : ''} /></label></div>
          <div class="field"><label>在探针中隐藏</label>
            <select class="input" name="hide_probe">
              <option value="none" ${hide === 'none' ? 'selected' : ''}>不隐藏</option>
              <option value="non_admin" ${hide === 'non_admin' ? 'selected' : ''}>对非管理员用户隐藏</option>
              <option value="all" ${hide === 'all' ? 'selected' : ''}>对所有用户隐藏</option>
            </select>
          </div>
        </div>
        <div class="field"><label>备注（仅管理员可见）</label><textarea class="input" name="note" rows="2">${esc(g ? g.note || '' : '')}</textarea></div>
        <div class="field"><label>排序</label><input class="input" name="sort" type="number" value="${g ? g.sort : 0}" /></div>`,
      onOk: async (form) => {
        const fd = new FormData(form);
        const t = fd.get('type');
        const pol = fd.get('policy');
        const body = {
          name: fd.get('name'),
          role: t === 'in' ? (pol === 'force' ? 'in_direct' : 'in') : t,
          port_range: fd.get('port_range'),
          multiplier: Number(fd.get('multiplier')),
          sort: Number(fd.get('sort')),
          note: fd.get('note'),
          user_groups: fd.get('user_groups'),
          connect_addr: fd.get('connect_addr'),
          restrict_out: fd.get('restrict_out'),
          direct_policy: pol,
          udp_smart: !!fd.get('udp_smart'),
          hide_probe: fd.get('hide_probe'),
        };
        if (g) await api('/admin/devices/groups/' + g.id + '/form', { method: 'PUT', body });
        else await api('/admin/devices/groups/create', { method: 'POST', body });
        toast('已保存');
        render();
      },
    });
  };

  NA_PAGES['admin/users'] = pageUsers;
  NA_PAGES['admin/devices'] = pageDevices;

  /* 6. 设备组的“添加/编辑”点击统一走本文件的弹窗（不依赖旧版本的事件分发） */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act="edit-device-group"],[data-act="add-device-group"]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    const act = String(el.getAttribute('data-act'));
    if (act === 'add-device-group') { window.openDeviceGroupModal(null); return; }
    const id = el.getAttribute('data-id');
    const hit = (state.deviceGroups || []).find((x) => String(x.id) === String(id));
    if (hit) { window.openDeviceGroupModal(hit); return; }
    api('/admin/devices').then((d) => {
      state.deviceGroups = d.list;
      const f = (d.list || []).find((x) => String(x.id) === String(id));
      if (f) window.openDeviceGroupModal(f);
    }).catch(() => toast('读取设备组失败'));
  }, true);
})();
