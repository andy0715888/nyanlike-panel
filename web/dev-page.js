'use strict';
/* dev-page：设备组管理页强化（纯前端，不动后端接口）
   1) 表格铺满容器宽（table-layout:fixed + 列宽百分比），10 列：备注并到名称下方小字，操作列 4 个按钮常驻右侧
   2) 排序列 6 点手柄：鼠标按住可上下拖动排序，松手写回 sort
   3) 连接地址多行时显示「N 个地址」，点击弹出地址列表（nyaa 同款，底部只有「知道了」） */

(function () {
  try {
  const CSS = `
.dev-table .table-wrap{overflow-x:auto}
.dev-table table.tb{table-layout:fixed;width:100%;min-width:980px}
.dev-table .tb th,.dev-table .tb td{padding-left:8px;padding-right:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dev-table .tb th:nth-child(1),.dev-table .tb td:nth-child(1){width:34px}
.dev-table .tb th:nth-child(2),.dev-table .tb td:nth-child(2){width:30px}
.dev-table .tb th:nth-child(3),.dev-table .tb td:nth-child(3){width:20%}
.dev-table .tb th:nth-child(4),.dev-table .tb td:nth-child(4){width:9%}
.dev-table .tb th:nth-child(5),.dev-table .tb td:nth-child(5){width:7%}
.dev-table .tb th:nth-child(6),.dev-table .tb td:nth-child(6){width:21%}
.dev-table .tb th:nth-child(7),.dev-table .tb td:nth-child(7){width:6%}
.dev-table .tb th:nth-child(8),.dev-table .tb td:nth-child(8){width:10%}
.dev-table .tb th:nth-child(9),.dev-table .tb td:nth-child(9){width:7%}
.dev-table .tb th:last-child,.dev-table .tb td:last-child{width:176px;white-space:nowrap;overflow:visible;text-overflow:clip;position:sticky;right:0;background:#fff;box-shadow:-10px 0 10px -10px rgba(0,0,0,.22);z-index:2}
.dev-table .tb td:last-child .icon-btn{margin-right:4px}
@media (max-width:1180px){
.dev-table table.tb{min-width:0}
.dev-table .tb th:nth-child(3),.dev-table .tb td:nth-child(3){width:16%}
.dev-table .tb th:nth-child(4),.dev-table .tb td:nth-child(4){width:8%}
.dev-table .tb th:nth-child(5),.dev-table .tb td:nth-child(5){width:6%}
.dev-table .tb th:nth-child(6),.dev-table .tb td:nth-child(6){width:16%}
.dev-table .tb th:nth-child(7),.dev-table .tb td:nth-child(7){width:5%}
.dev-table .tb th:nth-child(8),.dev-table .tb td:nth-child(8){width:8%}
.dev-table .tb th:nth-child(9),.dev-table .tb td:nth-child(9){width:5%}
.dev-table .tb th:last-child,.dev-table .tb td:last-child{width:140px}
.dev-table .tb td:last-child .icon-btn{margin-right:2px}
}
body.dark .dev-table .tb td:last-child,body.dark .dev-table .tb th:last-child{background:#1e1e1e}
.dev-table .tb td .sub{margin-top:2px;font-size:11px;color:#8c8c8c;overflow:hidden;text-overflow:ellipsis}
.tb td.drag-cell{cursor:grab;color:#b8bcc4;text-align:center;width:30px;user-select:none;padding-left:0;padding-right:0}
.tb td.drag-cell:active{cursor:grabbing}
.tb tr.dragging{background:#eef4ff!important;opacity:.72}
.tb tr.drag-over{box-shadow:inset 0 2px 0 #1677ff}
.addr-link{color:#1677ff;cursor:pointer}
.addr-link:hover{text-decoration:underline}
.addr-list{font-family:ui-monospace,Consolas,monospace;font-size:13px;line-height:1.95;max-height:60vh;overflow:auto}
.addr-list .sep{color:#8c8c8c}
`;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);

  const linesOf = (g) => String((g && g.connect_addr) || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

  /* 备注：迁移过来的 note 存的是原始 config JSON，压缩成可读摘要 */
  function noteText(g) {
    const raw = String((g && g.note) || '').trim();
    if (raw.charAt(0) !== '{') return raw;
    try {
      const c = JSON.parse(raw);
      const parts = [];
      if (c.protocol) parts.push('协议 ' + c.protocol);
      if (c.direct_policy != null) parts.push('直出策略 ' + c.direct_policy);
      if (c.udp_smart_bind != null) parts.push('UDP ' + (c.udp_smart_bind ? '开' : '关'));
      if (Array.isArray(c.chain)) parts.push('链式 ' + c.chain.length + ' 级');
      if (c.connect_type) parts.push('连接 ' + c.connect_type);
      return parts.join(' · ');
    } catch (e) { return ''; }
  }

  /* 地址列表弹窗（与 nyaa 一致：标题「地址列表」，底部只有「知道了」） */
  function addrModal(g, port) {
    const lines = linesOf(g);
    const html = (lines.length ? lines : ['（该设备组还没有填写连接地址）'])
      .map((l) => (l.charAt(0) === '-' ? `<div class="sep">${esc(l)}</div>` : `<div><b>${esc(l)}</b>${port ? ':' + port : ''}</div>`))
      .join('');
    openModal({ title: '地址列表', body: `<div class="addr-list">${html}</div>`, okText: '知道了', onOk: async () => true });
    const cancel = document.querySelector('#modalWrap .modal-foot [data-modal-close]');
    if (cancel) cancel.style.display = 'none';
  }
  window.naAddrModal = addrModal;

  document.addEventListener('click', function (e) {
    const a = e.target.closest('[data-act="dev-addrs"]');
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const g = (state.deviceGroups || []).find((x) => String(x.id) === String(a.dataset.id));
    addrModal(g || {}, 0);
  }, true);

  const roleText = (role) => (role === 'monitor' ? '仅监控'
    : role === 'chain' ? '链式出口'
      : (role === 'in' || role === 'in_direct') ? '入口' : '出口');

  async function pageDevices() {
    const data = await api('/admin/devices');
    state.deviceInstall = {};
    state.deviceGroups = data.list || [];
    state.deviceGroups.forEach((g) => { state.deviceInstall[g.id] = g.install; });

    const rows = state.deviceGroups.map((g) => {
      const lines = linesOf(g);
      const addrCell = lines.length > 1
        ? `<a class="addr-link" data-act="dev-addrs" data-id="${g.id}">${lines.length} 个地址</a>`
        : esc(lines[0] || '-');
      const note = noteText(g);
      return `<tr data-gid="${g.id}">
      <td><input type="checkbox" /></td>
      <td class="drag-cell" title="按住上下拖动排序">${ico('drag')}</td>
      <td>${esc(g.name)} <span class="muted">(#${g.id})</span>${note ? `<div class="sub" title="${esc(note)}">${esc(note)}</div>` : ''}</td>
      <td class="num">${esc(g.user_groups || '-')}</td>
      <td>${roleText(g.role)}</td>
      <td class="muted">${addrCell}</td>
      <td class="num">${g.multiplier}</td>
      <td class="num">${fmtGB(g.used_bytes)}</td>
      <td class="num"><span class="badge-dot ${g.online ? 'on' : ''}"></span>${g.online}</td>
      <td>
        ${iconBtn('camera', 'device-cmd', g.id, '对接命令')}
        ${iconBtn('key', 'regen-token', g.id, '重置密钥')}
        ${iconBtn('edit', 'edit-device-group', g.id, '编辑')}
        ${iconBtn('trash', 'del-device-group', g.id, '删除', 'danger')}
      </td></tr>`;
    }).join('');

    return `${card('设备组管理（站点管理员）', `
      <div class="card-toolbar">
        ${btnIcon('plus', '添加设备组', 'add-device-group')}
        ${btnIcon('trash', '清空流量', 'todo')}
        ${btnIcon('refresh', '刷新', 'reload')}
        ${btnIcon('grouping', '管理分组', 'todo')}
        ${chip('全部', 'todo', '', true)}
        ${chip('未分组 (' + state.deviceGroups.length + ')', 'todo', 'none', false)}
      </div>
      <div class="dev-table">${tb(['', '排序', '名称', '用户组 ID', '类型', '连接地址', '倍率', '已用流量', '在线', '操作'], rows)}</div>`)}`;
  }
  NA_PAGES['admin/devices'] = pageDevices;

  /* 直接带 #/admin/devices 打开时，首次渲染可能早于本文件加载，这里补一次渲染 */
  if (String(location.hash || '').indexOf('admin/devices') >= 0) {
    setTimeout(function () { try { render(); } catch (e) { } }, 60);
  }

  /* ---------- 拖动排序 ---------- */
  let drag = null;
  document.addEventListener('mousedown', function (e) {
    const cell = e.target.closest('.drag-cell');
    if (!cell) return;
    const tr = cell.closest('tr');
    if (!tr || !tr.dataset.gid) return;
    e.preventDefault();
    drag = { tr, body: tr.parentNode, y0: e.clientY, moved: false };
    tr.classList.add('dragging');
  });
  document.addEventListener('mousemove', function (e) {
    if (!drag) return;
    if (Math.abs(e.clientY - drag.y0) > 2) drag.moved = true;
    const others = Array.from(drag.body.children).filter((r) => r !== drag.tr && r.dataset.gid);
    let target = null;
    for (const r of others) {
      const b = r.getBoundingClientRect();
      if (e.clientY < b.top + b.height / 2) { target = r; break; }
    }
    if (target) drag.body.insertBefore(drag.tr, target);
    else drag.body.appendChild(drag.tr);
    others.forEach((r) => r.classList.remove('drag-over'));
    if (target) target.classList.add('drag-over');
  });
  document.addEventListener('mouseup', async function () {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.tr.classList.remove('dragging');
    Array.from(d.body.children).forEach((r) => r.classList.remove('drag-over'));
    if (!d.moved) return;
    const ids = Array.from(d.body.children).map((r) => Number(r.dataset.gid)).filter(Boolean);
    const byId = {};
    (state.deviceGroups || []).forEach((g) => { byId[g.id] = g; });
    let changed = 0;
    for (let i = 0; i < ids.length; i++) {
      const g = byId[ids[i]];
      if (!g || Number(g.sort || 0) === i + 1) continue;
      changed++;
      try {
        await api('/admin/devices/groups/' + g.id + '/form', {
          method: 'PUT',
          body: {
            name: g.name, role: g.role, port_range: g.port_range || '10000-60000',
            multiplier: g.multiplier, note: g.note || '', sort: i + 1,
            user_groups: g.user_groups || '', connect_addr: g.connect_addr || '',
            restrict_out: g.restrict_out || '', direct_policy: g.direct_policy || 'optional',
            udp_smart: Number(g.udp_smart) !== 0, hide_probe: g.hide_probe || 'none',
          },
        });
        g.sort = i + 1;
      } catch (err) { /* 单条失败不打断整体 */ }
    }
    toast(changed ? '排序已保存（' + changed + ' 项）' : '排序未变化', changed ? 'ok' : '');
  });
  } catch (e) { document.documentElement.dataset.deverr = (e && e.message) || String(e); }
})();
