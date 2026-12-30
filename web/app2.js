'use strict';
/* 用户端页面：转发规则 / 商城 / 订单 / 节点状态 + 规则弹窗 */

async function pageRules() {
  const data = await api('/user/rules');
  state.rulesData = data;
  const st = data.stats;
  const groupOptions = data.groups.filter((g) => g.role !== 'out' || state.site.allow_user_out !== false);
  state.ruleGroupOptions = groupOptions;
  const tags = ['', ...new Set(data.list.map((r) => r.tag).filter(Boolean))];
  const filterTag = state.ruleTag || '';
  const list = filterTag ? data.list.filter((r) => (filterTag === '__none' ? !r.tag : r.tag === filterTag)) : data.list;
  const rows = list.map((r) => `<tr>
    <td><input type="checkbox" class="rule-check" value="${r.id}" ${state.selected.has(r.id) ? 'checked' : ''} /></td>
    <td><div class="rule-name"><strong>${esc(r.name)}</strong><span class="small muted">#${r.id}${r.tag ? ' · ' + esc(r.tag) : ''}</span></div></td>
    <td><div class="rule-name"><strong>${esc(r.group_name)}</strong>
      <span class="small muted">倍率 ${r.multiplier} · 端口 ${r.port} · ${r.device_count} 台设备在线</span>
      ${r.speed_mbps ? `<span class="small" style="color:#d46b08">限速 ${r.speed_mbps} Mbps</span>` : ''}</div></td>
    <td>${r.out_group_name
      ? `<div class="rule-name"><strong>${esc(r.out_group_name)}</strong><span class="small muted">中转端口 ${r.relay_port} → ${esc(r.target)}</span></div>`
      : esc(r.target || '-')}</td>
    <td>${fmtGB(r.used_bytes)}</td>
    <td>${statusTag(r.status)}</td>
    <td><div class="btn-row">
      <button class="btn btn-sm" data-act="edit-rule" data-id="${r.id}">编辑</button>
      <button class="btn btn-sm" data-act="toggle-rule" data-id="${r.id}" data-status="${r.status === 'active' ? 'paused' : 'active'}">${r.status === 'active' ? '暂停' : '启动'}</button>
      <button class="btn btn-sm" data-act="up-rule" data-id="${r.id}">↑</button>
      <button class="btn btn-sm" data-act="down-rule" data-id="${r.id}">↓</button>
      <button class="btn btn-sm btn-danger" data-act="del-rule" data-id="${r.id}">删除</button>
    </div></td>
  </tr>`).join('');

  return `<div class="page-title"><h2>我的转发规则</h2>
    <div class="btn-row">
      <button class="btn btn-primary" data-act="new-rule">＋ 新建规则</button>
      <button class="btn" data-act="export-rules">导出</button>
      <button class="btn" data-act="reload">刷新</button>
    </div>
  </div>
  <div class="stats">
    ${statCard('流量', `${fmtGB(st.traffic_used)} / ${st.traffic_total ? fmtGB(st.traffic_total) : '不限'}`, '')}
    ${statCard('到期时间', fmtTime(st.expired_at), '')}
    ${statCard('规则数', `${st.rule_count} / ${st.max_rules}`, '')}
    ${statCard('账号限速', st.speed_mbps ? `${st.speed_mbps} Mbps` : '不限', '每条规则独立生效')}
  </div>
  <div class="card" style="padding:12px 16px">
    <div class="btn-row" style="align-items:center">
      <strong style="margin-right:6px">分组</strong>
      <span class="tag ${filterTag === '' ? 'tag-blue' : 'tag-gray'}" style="cursor:pointer" data-act="filter-tag" data-id="">全部</span>
      <span class="tag ${filterTag === '__none' ? 'tag-blue' : 'tag-gray'}" style="cursor:pointer" data-act="filter-tag" data-id="__none">未分组 (${data.list.filter((r) => !r.tag).length})</span>
      ${tags.filter(Boolean).map((t) => `<span class="tag ${filterTag === t ? 'tag-blue' : 'tag-gray'}" style="cursor:pointer" data-act="filter-tag" data-id="${esc(t)}">${esc(t)} (${data.list.filter((r) => r.tag === t).length})</span>`).join('')}
    </div>
  </div>
  <div class="btn-row" style="margin-bottom:10px">
    <button class="btn btn-sm" data-act="batch" data-id="start">批量启动</button>
    <button class="btn btn-sm" data-act="batch" data-id="pause">批量暂停</button>
    <button class="btn btn-sm" data-act="batch" data-id="tag">批量分组</button>
    <button class="btn btn-sm btn-danger" data-act="batch" data-id="delete">批量删除</button>
    <span class="small muted" style="align-self:center">已选 <span id="selCount">${state.selected.size}</span> 条</span>
  </div>
  <div class="table-wrap"><table>
    <tr><th style="width:36px"></th><th>规则名</th><th>入口</th><th>出口</th><th>已用流量</th><th>状态</th><th>操作</th></tr>
    ${rows || '<tr><td colspan="7"><div class="empty">还没有规则，点右上角「新建规则」开始</div></td></tr>'}
  </table></div>`;
}

async function pageShop() {
  const data = await api('/shop/packages');
  return `<div class="page-title"><h2>商城</h2><span class="muted">当前余额：${fmtMoney(data.balance)}</span></div>
  <div class="pkg-grid">
    ${data.list.map((p) => `<div class="pkg">
      <h4>${esc(p.name)}</h4>
      <div class="price">${fmtMoney(p.price)}</div>
      <div class="meta">
        类型：${p.type === 'day' ? '日付' : p.type === 'once' ? '一次性' : '月付'}<br/>
        流量：${p.traffic_gb ? p.traffic_gb + ' GiB' : '不限'} · 规则：${p.max_rules || '-'}<br/>
        限速：${p.speed_mbps ? p.speed_mbps + ' Mbps' : '不限'} · 时长：${p.days || 0} 天<br/>
        用户组：${esc(p.group_name || '-')}
      </div>
      <button class="btn btn-primary" data-act="buy" data-id="${p.id}" style="margin-top:8px">购买</button>
    </div>`).join('') || '<div class="empty">暂无可购买套餐</div>'}
  </div>
  <div class="card" style="margin-top:16px">
    <div class="card-title">兑换码</div>
    <form data-form="redeem" style="display:flex;gap:10px;flex-wrap:wrap">
      <input class="input" name="code" placeholder="输入兑换码，例如 NYXXXXXX" style="flex:1;min-width:220px" required />
      <button class="btn btn-primary">兑换</button>
    </form>
  </div>`;
}

async function pageOrders() {
  const data = await api('/user/orders');
  return `<div class="page-title"><h2>我的订单</h2></div>
  <div class="table-wrap"><table>
    <tr><th>订单号</th><th>套餐</th><th>金额</th><th>状态</th><th>时间</th></tr>
    ${data.list.map((o) => `<tr><td>#${o.id}</td><td>${esc(o.package_name)}</td><td>${fmtMoney(o.amount)}</td>
      <td><span class="tag tag-green">已支付</span></td><td>${fmtTime(o.created_at)}</td></tr>`).join('')
      || '<tr><td colspan="5"><div class="empty">暂无订单</div></td></tr>'}
  </table></div>`;
}

async function pageNodes() {
  const data = await api('/nodes');
  return `<div class="page-title"><h2>节点状态</h2><button class="btn" data-act="reload">刷新</button></div>
  <div class="stats">
    ${data.list.map((g) => `<div class="stat">
      <div class="label">${esc(g.name)}</div>
      <div class="value" style="font-size:16px">${roleText(g.role)}</div>
      <div class="small muted" style="margin-top:6px">端口段 ${esc(g.port_range)} · 倍率 ${g.multiplier}</div>
      <div class="small" style="margin-top:6px"><span class="badge-dot ${g.online ? 'on' : ''}"></span>在线 ${g.online} / ${g.total}</div>
      ${g.devices.length ? `<div class="small muted" style="margin-top:6px">${g.devices.map((d) => `${esc(d.ip)}（${d.online ? '在线' : ago(d.last_seen)}）`).join('<br/>')}</div>` : ''}
    </div>`).join('') || '<div class="empty">暂无节点</div>'}
  </div>`;
}

/* ---------------- 新建 / 编辑规则弹窗（A 入口 + B 出口 + 单条限速） ---------------- */
async function openRuleModal(rule) {
  const data = state.rulesData || await api('/user/rules');
  const inGroups = data.groups.filter((g) => g.role !== 'out');
  const outGroups = data.groups.filter((g) => g.role === 'out');
  const r = rule || {};
  const gid = r.group_id || (inGroups[0] && inGroups[0].id) || 0;
  const outGid = r.out_group_id || 0;
  const userSpeed = (state.user && state.user.speed_mbps) || 0;
  openModal({
    wide: true,
    title: rule ? `编辑规则 #${rule.id}` : '新建转发规则',
    body: `
      <div class="field"><label>规则名</label><input class="input" name="name" value="${esc(r.name || '')}" placeholder="例如：台湾-老蔡" /></div>
      <div class="inline-fields">
        <div class="field"><label>入口节点（A）</label>
          <select class="input" name="group_id">
            ${inGroups.map((g) => `<option value="${g.id}" ${g.id === gid ? 'selected' : ''}>${esc(g.name)}（端口 ${g.port_range} · 倍率 ${g.multiplier}）</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>出口节点（B，可选）</label>
          <select class="input" name="out_group_id">
            <option value="0" ${outGid === 0 ? 'selected' : ''}>不使用（A 直出到目标）</option>
            ${outGroups.map((g) => `<option value="${g.id}" ${g.id === outGid ? 'selected' : ''}>${esc(g.name)}（A → B 隧道）</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>入口端口（留空自动分配）</label><input class="input" name="port" type="number" value="${r.port || ''}" placeholder="自动" /></div>
        <div class="field"><label>协议</label>
          <select class="input" name="protocol">
            <option value="tcp" ${r.protocol === 'tcp' ? 'selected' : ''}>TCP</option>
            <option value="udp" ${r.protocol === 'udp' ? 'selected' : ''}>UDP</option>
            <option value="both" ${r.protocol === 'both' ? 'selected' : ''}>TCP + UDP</option>
          </select>
        </div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>最终目标地址（IP 或域名）</label><input class="input" name="target_addr" value="${esc(r.target_addr || '')}" placeholder="1.2.3.4" /></div>
        <div class="field"><label>目标端口</label><input class="input" name="target_port" type="number" value="${r.target_port || ''}" /></div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>本规则限速（Mbps，留空跟随账号${userSpeed ? ' ' + userSpeed : '（不限）'}）</label>
          <input class="input" name="speed_mbps" type="number" step="0.1" value="${r.speed_mbps || ''}" placeholder="跟随账号" /></div>
        <div class="field"><label>分组标签（可选）</label><input class="input" name="tag" value="${esc(r.tag || '')}" placeholder="例如 直播/视频" /></div>
      </div>
      <div class="field"><label>备注（可选）</label><input class="input" name="note" value="${esc(r.note || '')}" /></div>`,
    okText: rule ? '保存' : '创建',
    onOk: async (form) => {
      const fd = new FormData(form);
      const payload = {
        name: fd.get('name'),
        group_id: Number(fd.get('group_id')),
        out_group_id: Number(fd.get('out_group_id') || 0),
        port: fd.get('port') ? Number(fd.get('port')) : 0,
        protocol: fd.get('protocol'),
        target_addr: fd.get('target_addr'),
        target_port: Number(fd.get('target_port')),
        speed_mbps: fd.get('speed_mbps') ? Number(fd.get('speed_mbps')) : 0,
        tag: fd.get('tag'),
        note: fd.get('note'),
      };
      if (!payload.target_addr || !payload.target_port) { toast('出口地址和端口必须填写', 'err'); return false; }
      if (rule) await api('/user/rules/' + rule.id, { method: 'PUT', body: payload });
      else await api('/user/rules', { method: 'POST', body: payload });
      toast(rule ? '规则已更新' : '规则已创建');
      state.selected.clear();
      state.rulesData = null;
      render();
    },
  });
}
