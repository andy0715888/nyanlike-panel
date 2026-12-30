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
.mb0{margin-bottom:0}
.name-line{display:flex;align-items:center;justify-content:flex-start;gap:14px;margin-bottom:6px}
.name-line label{margin:0}
.w-rule{width:min(480px,100%)!important}
.tls-hint{color:#1677ff;font-size:13px;cursor:default}
.sel{position:relative}
.sel-box{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:36px;padding:6px 11px;border:1px solid #dcdfe5;border-radius:6px;background:#fff;cursor:pointer;font-size:14px;color:#1f2329}
.sel-box:hover{border-color:#1677ff}
.sel-box.open{border-color:#1677ff;box-shadow:0 0 0 2px rgba(22,119,255,.1)}
.sel-arrow{color:#a8abb2;font-size:12px;flex:none}
.sel-text{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.sel-list{position:absolute;z-index:40;left:0;right:0;margin-top:4px;background:#fff;border:1px solid #e5e6eb;border-radius:6px;box-shadow:0 6px 16px rgba(0,0,0,.08);padding:4px;max-height:280px;overflow:auto}
.sel-item{display:flex;align-items:center;gap:6px;padding:8px 10px;border-radius:4px;cursor:pointer;font-size:14px;white-space:nowrap}
.sel-item:hover{background:#f2f7ff}
.sel-item.on{background:#eef4ff}
.bd{display:inline-block;padding:0 6px;height:20px;line-height:19px;border-radius:4px;font-size:12px;background:#e8f8ee;color:#1a7f37;border:1px solid #bfe9cd}
.bd.red{background:#ffece8;color:#d4380d;border-color:#ffcfc4}
.adv{border:1px solid #e5e6eb;border-radius:8px;overflow:hidden;margin-top:14px}
.adv-h{display:flex;align-items:center;gap:6px;padding:11px 14px;background:#fafafa;font-weight:600;font-size:14px;cursor:pointer;user-select:none}
.adv-chev{display:inline-block;transition:transform .15s;color:#8f959e}
.adv.closed .adv-chev{transform:rotate(-90deg)}
.adv.closed .adv-b{display:none}
.adv-b{padding:12px 14px 2px}
.q{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:50%;border:1px solid #c9cdd4;color:#8f959e;font-size:10px;margin-left:3px;cursor:help}
.ipt{display:flex;align-items:stretch}
.ipt .input{border-radius:6px 0 0 6px;border-right:0;flex:1}
.ipt .unit{display:flex;align-items:center;padding:0 12px;border:1px solid #dcdfe5;border-radius:0 6px 6px 0;background:#fafafa;color:#5f6368;font-size:13px}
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

  /* 7. 「添加规则」弹窗（照 nyaa 复刻：名称/入口/监听端口/目标地址 + 高级选项） */
  const LB_OPTS = [
    ['random', '随机'], ['round', '轮询'], ['ip_hash', 'ip_hash'],
    ['least_conn', '最小连接数'], ['failover', '故障转移'],
  ];
  const toOpts = (pairs, val) => pairs.map(([v, t]) => `<option value="${v}" ${String(val) === String(v) ? 'selected' : ''}>${t}</option>`).join('');
  const groupItem = (g, on) => `<div class="sel-item ${on ? 'on' : ''}" data-gid="${g.id}"><span>${esc(g.name)}</span><span class="bd">倍率 ${g.multiplier}</span>${g.devices ? '' : '<span class="bd red">无设备</span>'}</div>`;

  window.openRuleModal = async function (rule) {
    const r = rule || {};
    if (rule) {
      try { Object.assign(r, (await api('/user/rules/' + rule.id + '/ext')) || {}); } catch (e) {}
    }
    let list = [];
    try { list = ((await api('/user/rules/entry-groups')) || {}).list || []; } catch (e) { list = []; }
    if (!list.length) { toast('还没有可用的入口设备组，先去设备组管理里添加', 'err'); return; }
    const cur = list.find((g) => Number(g.id) === Number(r.group_id)) || list[0];
    const outs = list.filter((g) => g.role === 'out');
    const inList = list.filter((g) => g.role !== 'out');
    const tgt = String(r.targets || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (!tgt.length && r.target_addr) tgt.push(r.target_addr + ':' + r.target_port);

    const closeRule = openModal({
      wide: true,
      title: rule ? '编辑规则' : '添加规则',
      okText: '确定',
      body: `
        <div class="field mb0">
          <div class="name-line"><label>名称</label><span class="tls-hint" title="站点未启用 TLS 入站，规则以明文 TCP/UDP 方式转发">TLS 入站: 未开启</span></div>
          <input class="input" name="name" value="${esc(r.name || '')}" />
        </div>
        <div class="field"><label>入口</label>
          <div class="sel">
            <input type="hidden" name="group_id" value="${cur.id}" />
            <div class="sel-box"><span class="sel-text">${groupItem(cur, false).replace(/^<div[^>]*>|<\/div>$/g, '')}</span><span class="sel-arrow">⌄</span></div>
            <div class="sel-list" hidden>${(inList.length ? inList : list).map((g) => groupItem(g, g.id === cur.id)).join('')}</div>
          </div>
        </div>
        <div class="field"><label>监听端口</label><input class="input" name="port" type="number" value="${r.port || ''}" placeholder="留空则随机" /></div>
        <div class="field"><label>目标地址</label>
          <textarea class="input" name="targets" rows="6" placeholder="一行一个，空行会被忽略，格式如下：&#10;&#10;1.2.3.4:5678&#10;[2001::]:80&#10;example.com:443">${esc(tgt.join('\n'))}</textarea>
        </div>
        <div class="adv">
          <div class="adv-h" data-adv><span class="adv-chev">⌄</span>高级选项</div>
          <div class="adv-b">
            <div class="field"><label>负载均衡策略</label>
              <select class="input" name="lb">${toOpts(LB_OPTS, r.lb || 'random')}</select>
            </div>
            <div class="field"><label>接受 Proxy Protocol <span class="q" title="入口是否接收上游传来的 PROXY 协议头">?</span></label>
              <select class="input" name="accept_proxy">${toOpts([[0, '关闭'], [1, '开启']], r.accept_proxy || 0)}</select>
            </div>
            <div class="field"><label>发送 Proxy Protocol <span class="q" title="转发到目标时是否携带 PROXY 协议头">?</span></label>
              <select class="input" name="send_proxy">${toOpts([[0, '关闭'], [1, '开启']], r.send_proxy || 0)}</select>
            </div>
            <div class="field"><label>规则限速 <span class="q" title="0 表示跟随账号限速">?</span></label>
              <div class="ipt"><input class="input" name="speed_mbps" type="number" step="0.1" min="0" value="${r.speed_mbps || 0}" /><span class="unit">Mbps</span></div>
            </div>
            <div class="field"><label>IP 限制 <span class="q" title="同一时间允许的独立来源 IP 数，0 表示不限制">?</span></label>
              <input class="input" name="ip_limit" type="number" min="0" value="${r.ip_limit || 0}" />
            </div>
            <div class="field"><label>连接数限制 <span class="q" title="同时建立的连接数上限，0 表示不限制">?</span></label>
              <input class="input" name="conn_limit" type="number" min="0" value="${r.conn_limit || 0}" />
            </div>
            <div class="field"><label>协议</label>
              <select class="input" name="protocol">${toOpts([['tcp', 'TCP'], ['udp', 'UDP'], ['both', 'TCP + UDP']], r.protocol || 'tcp')}</select>
            </div>
            <div class="field"><label>出口节点（A → B 隧道，可空）</label>
              <select class="input" name="out_group_id">
                <option value="0" ${!r.out_group_id ? 'selected' : ''}>不使用（入口直出目标）</option>
                ${outs.map((g) => `<option value="${g.id}" ${Number(r.out_group_id) === Number(g.id) ? 'selected' : ''}>${esc(g.name)}（倍率 ${g.multiplier}）</option>`).join('')}
              </select>
            </div>
            <div class="field"><label>分组标签</label><input class="input" name="tag" value="${esc(r.tag || '')}" placeholder="例如 直播 / 视频" /></div>
            <div class="field"><label>备注</label><input class="input" name="note" value="${esc(r.note || '')}" /></div>
          </div>
        </div>`,
      onOk: async (form) => {
        const fd = new FormData(form);
        const lines = String(fd.get('targets') || '').split('\n').map((s) => s.trim()).filter(Boolean);
        if (!lines.length) { toast('目标地址至少要填一行', 'err'); return false; }
        const parsed = [];
        for (const ln of lines) {
          const m = ln.match(/^(\[[0-9a-fA-F:]+\]|[^\s:]+):(\d{1,5})$/);
          if (!m) { toast('目标地址格式不正确：' + ln, 'err'); return false; }
          parsed.push({ host: m[1].replace(/^\[/, '').replace(/\]$/, ''), port: Number(m[2]) });
        }
        const payload = {
          name: String(fd.get('name') || '').trim() || '未命名',
          group_id: Number(fd.get('group_id')),
          out_group_id: Number(fd.get('out_group_id') || 0),
          port: fd.get('port') ? Number(fd.get('port')) : 0,
          protocol: String(fd.get('protocol') || 'tcp'),
          target_addr: parsed[0].host,
          target_port: parsed[0].port,
          speed_mbps: Number(fd.get('speed_mbps') || 0),
          tag: String(fd.get('tag') || ''),
          note: String(fd.get('note') || ''),
        };
        const res = rule
          ? await api('/user/rules/' + rule.id, { method: 'PUT', body: payload })
          : await api('/user/rules', { method: 'POST', body: payload });
        const id = rule ? rule.id : (res && res.id);
        if (id) {
          await api('/user/rules/' + id + '/ext', { method: 'PUT', body: {
            targets: lines.join('\n'),
            lb: String(fd.get('lb') || 'random'),
            accept_proxy: Number(fd.get('accept_proxy') || 0),
            send_proxy: Number(fd.get('send_proxy') || 0),
            ip_limit: Number(fd.get('ip_limit') || 0),
            conn_limit: Number(fd.get('conn_limit') || 0),
          } });
        }
        toast(rule ? '规则已更新' : '规则已创建');
        state.rulesData = null;
        render();
      },
    });
    const boxEl = document.querySelector('#modalWrap .modal');
    if (boxEl) boxEl.classList.add('w-rule');
    return closeRule;
  };

  /* 下拉框 / 高级选项折叠 */
  document.addEventListener('click', function (e) {
    const box = e.target.closest('.sel-box');
    if (box) {
      const sel = box.closest('.sel');
      const listEl = sel.querySelector('.sel-list');
      const wasOpen = !listEl.hidden;
      document.querySelectorAll('.sel-list').forEach((l) => { l.hidden = true; });
      document.querySelectorAll('.sel-box').forEach((b) => b.classList.remove('open'));
      if (!wasOpen) { listEl.hidden = false; box.classList.add('open'); }
      return;
    }
    const it = e.target.closest('.sel-item');
    if (it) {
      const sel = it.closest('.sel');
      const hidden = sel.querySelector('input[type=hidden]');
      if (hidden) hidden.value = it.getAttribute('data-gid');
      const txt = sel.querySelector('.sel-text');
      if (txt) txt.innerHTML = it.innerHTML;
      const listEl = sel.querySelector('.sel-list');
      if (listEl) listEl.hidden = true;
      const b = sel.querySelector('.sel-box');
      if (b) b.classList.remove('open');
      return;
    }
    const adv = e.target.closest('[data-adv]');
    if (adv) adv.closest('.adv').classList.toggle('closed');
  });

  /* 「添加规则 / 编辑规则」点击由本文件接管，不依赖旧版事件分发 */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act="new-rule"],[data-act="edit-rule"]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    if (String(el.getAttribute('data-act')) === 'new-rule') { window.openRuleModal(null); return; }
    const id = Number(el.getAttribute('data-id'));
    const hit = ((state.rulesData || {}).list || []).find((x) => Number(x.id) === id);
    if (hit) { window.openRuleModal(hit); return; }
    api('/user/rules').then((d) => {
      state.rulesData = d;
      const f = (d.list || []).find((x) => Number(x.id) === id);
      if (f) window.openRuleModal(f);
    }).catch(() => toast('读取规则失败', 'err'));
  }, true);
})();
