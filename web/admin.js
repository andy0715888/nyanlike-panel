'use strict';
/* 管理端页面 + 弹窗 + 事件处理 + 路由 */

/* ---------------- 管理端页面 ---------------- */
async function pageAdminDashboard() {
  const d = await api('/admin/dashboard');
  return `<div class="page-title"><h2>仪表盘</h2><button class="btn" data-act="reload">刷新</button></div>
  <div class="stats">
    ${statCard('今日流量（单向）', fmtGB(d.today_traffic), `昨日 ${fmtGB(d.yesterday_traffic)}`)}
    ${statCard('今日充值', fmtMoney(d.today_recharge), `昨日 ${fmtMoney(d.yesterday_recharge)}`)}
    ${statCard('本月充值', fmtMoney(d.month_recharge), '')}
    ${statCard('总用户', d.users, `有效 ${d.active_users}`)}
    ${statCard('规则总数', d.rules, '')}
    ${statCard('在线设备', d.online_devices, '')}
  </div>
  <div class="card">
    <div class="card-title">今日用户流量排行</div>
    <div class="table-wrap"><table>
      <tr><th>用户</th><th>今日流量</th></tr>
      ${d.user_rank.map((r) => `<tr><td>${esc(r.username || ('UID ' + r.user_id))}</td><td>${fmtGB(r.bytes)}</td></tr>`).join('')
        || '<tr><td colspan="2"><div class="empty">今日暂无流量数据</div></td></tr>'}
    </table></div>
  </div>`;
}

async function pageAdminUsers(page = 1) {
  const q = state.userQuery || '';
  const data = await api(`/admin/users?page=${page}&size=30&q=${encodeURIComponent(q)}`);
  const groups = await api('/admin/groups');
  state.adminGroups = groups.list;
  const totalPages = Math.max(1, Math.ceil(data.total / data.size));
  return `<div class="page-title"><h2>用户管理</h2>
    <div class="btn-row">
      <input class="input" id="userSearch" placeholder="搜索用户名" value="${esc(q)}" style="width:180px" />
      <button class="btn" data-act="search-user">搜索</button>
      <button class="btn btn-primary" data-act="add-user">＋ 添加用户</button>
    </div>
  </div>
  <div class="table-wrap"><table>
    <tr><th>UID</th><th>用户名</th><th>过期时间</th><th>流量</th><th>套餐</th><th>用户组</th><th>最大规则</th><th>限速</th><th>余额</th><th>操作</th></tr>
    ${data.list.map((u) => `<tr>
      <td>${u.id}</td><td>${esc(u.username)}</td><td>${fmtTime(u.expired_at)}</td>
      <td>${fmtGB(u.traffic_used)} / ${u.traffic_total ? fmtGB(u.traffic_total) : '不限'}</td>
      <td>${esc(u.package_name || '-')}</td><td>${esc(u.group_name || '-')}</td><td>${u.max_rules}</td>
      <td>${u.speed_mbps ? u.speed_mbps + ' Mbps' : '<span class="muted">不限</span>'}</td>
      <td>${fmtMoney(u.balance)}</td>
      <td><div class="btn-row"><button class="btn btn-sm" data-act="edit-user" data-id="${u.id}">编辑</button>
      <button class="btn btn-sm btn-danger" data-act="del-user" data-id="${u.id}">删除</button></div></td>
    </tr>`).join('') || '<tr><td colspan="10"><div class="empty">暂无用户</div></td></tr>'}
  </table></div>
  <div class="btn-row" style="margin-top:12px;justify-content:center">
    <button class="btn btn-sm" data-act="user-page" data-id="${page - 1}" ${page <= 1 ? 'disabled' : ''}>上一页</button>
    <span class="small muted" style="align-self:center">第 ${page} / ${totalPages} 页，共 ${data.total} 条</span>
    <button class="btn btn-sm" data-act="user-page" data-id="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>下一页</button>
  </div>`;
}

async function pageAdminGroups() {
  const data = await api('/admin/groups');
  state.adminGroups = data.list;
  return `<div class="page-title"><h2>用户组管理</h2><button class="btn btn-primary" data-act="add-group">＋ 添加用户组</button></div>
  <div class="table-wrap"><table>
    <tr><th>排序</th><th>ID</th><th>名称</th><th>用户数量</th><th>默认最大规则</th><th>倍率</th><th>操作</th></tr>
    ${data.list.map((g) => `<tr><td>${g.sort}</td><td>${g.id}</td><td>${esc(g.name)}</td><td>${g.user_count}</td>
      <td>${g.max_rules}</td><td>${g.multiplier}</td>
      <td><div class="btn-row"><button class="btn btn-sm" data-act="edit-group" data-id="${g.id}">编辑</button>
      <button class="btn btn-sm btn-danger" data-act="del-group" data-id="${g.id}">删除</button></div></td></tr>`).join('')}
  </table></div>`;
}

async function pageAdminPackages() {
  const data = await api('/admin/packages');
  state.adminPackages = data.list;
  return `<div class="page-title"><h2>套餐管理</h2><button class="btn btn-primary" data-act="add-pkg">＋ 添加套餐</button></div>
  <div class="table-wrap"><table>
    <tr><th>排序</th><th>ID</th><th>名称</th><th>类型</th><th>用户组</th><th>流量</th><th>规则数</th><th>限速</th><th>价格</th><th>时长</th><th>隐藏</th><th>操作</th></tr>
    ${data.list.map((p) => `<tr><td>${p.sort}</td><td>${p.id}</td><td>${esc(p.name)}</td>
      <td>${p.type === 'day' ? '日付' : p.type === 'once' ? '一次性' : '月付'}</td>
      <td>${p.group_id}</td><td>${p.traffic_gb} GiB</td><td>${p.max_rules}</td>
      <td>${p.speed_mbps ? p.speed_mbps + ' Mbps' : '<span class="muted">不限</span>'}</td>
      <td>${fmtMoney(p.price)}</td><td>${p.days} 天</td><td>${p.hidden ? '是' : '否'}</td>
      <td><div class="btn-row"><button class="btn btn-sm" data-act="edit-pkg" data-id="${p.id}">编辑</button>
      <button class="btn btn-sm btn-danger" data-act="del-pkg" data-id="${p.id}">删除</button></div></td></tr>`).join('')}
  </table></div>`;
}

async function pageAdminOrders(page = 1) {
  const data = await api(`/admin/orders?page=${page}`);
  const totalPages = Math.max(1, Math.ceil(data.total / data.size));
  return `<div class="page-title"><h2>订单管理</h2><span class="muted">共 ${data.total} 条</span></div>
  <div class="table-wrap"><table>
    <tr><th>订单号</th><th>用户</th><th>套餐</th><th>金额</th><th>状态</th><th>时间</th></tr>
    ${data.list.map((o) => `<tr><td>#${o.id}</td><td>${esc(o.username || '-')}</td><td>${esc(o.package_name)}</td>
      <td>${fmtMoney(o.amount)}</td><td><span class="tag tag-green">已支付</span></td><td>${fmtTime(o.created_at)}</td></tr>`).join('')
      || '<tr><td colspan="6"><div class="empty">暂无订单</div></td></tr>'}
  </table></div>
  <div class="btn-row" style="margin-top:12px;justify-content:center">
    <button class="btn btn-sm" data-act="order-page" data-id="${page - 1}" ${page <= 1 ? 'disabled' : ''}>上一页</button>
    <span class="small muted" style="align-self:center">第 ${page} / ${totalPages} 页</span>
    <button class="btn btn-sm" data-act="order-page" data-id="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>下一页</button>
  </div>`;
}

async function pageAdminRedeem() {
  const data = await api('/admin/redeem');
  return `<div class="page-title"><h2>兑换码管理</h2><button class="btn btn-primary" data-act="add-redeem">＋ 生成兑换码</button></div>
  <div class="table-wrap"><table>
    <tr><th>兑换码</th><th>流量</th><th>时长</th><th>余额</th><th>状态</th><th>使用者</th><th>时间</th><th>操作</th></tr>
    ${data.list.map((r) => `<tr><td><code>${esc(r.code)}</code></td><td>${r.traffic_gb} GiB</td><td>${r.days} 天</td>
      <td>${fmtMoney(r.balance)}</td><td>${r.used_by ? '<span class="tag tag-gray">已使用</span>' : '<span class="tag tag-green">可用</span>'}</td>
      <td>${esc(r.username || '-')}</td><td>${r.used_at ? fmtTime(r.used_at) : '-'}</td>
      <td><button class="btn btn-sm btn-danger" data-act="del-redeem" data-id="${r.id}">删除</button></td></tr>`).join('')
      || '<tr><td colspan="8"><div class="empty">暂无兑换码</div></td></tr>'}
  </table></div>`;
}

async function pageAdminDevices() {
  const data = await api('/admin/devices');
  return `<div class="page-title"><h2>设备组管理</h2><button class="btn btn-primary" data-act="add-device-group">＋ 添加设备组</button></div>
  ${data.list.map((g) => `<div class="card">
    <div class="card-title">
      <span>${esc(g.name)} <span class="small muted">#${g.id} · ${roleText(g.role)}</span></span>
      <span><span class="badge-dot ${g.online ? 'on' : ''}"></span>在线 ${g.online} / ${g.total}</span>
    </div>
    <div class="stats" style="margin-bottom:12px">
      ${statCard('端口段', esc(g.port_range), '')}
      ${statCard('倍率', g.multiplier, '')}
      ${statCard('规则数', g.rule_count, '')}
      ${statCard('已用流量', fmtGB(g.used_bytes), '')}
    </div>
    <div class="small muted" style="margin-bottom:6px">对接命令（在该节点服务器 root 下执行）：</div>
    <div class="code-box">${esc(g.install)}</div>
    <div class="btn-row" style="margin-top:10px">
      <button class="btn btn-sm" data-act="copy-text" data-id="${esc(g.install)}">复制命令</button>
      <button class="btn btn-sm" data-act="edit-device-group" data-id="${g.id}">编辑</button>
      <button class="btn btn-sm" data-act="regen-token" data-id="${g.id}">重置密钥</button>
      <button class="btn btn-sm btn-danger" data-act="del-device-group" data-id="${g.id}">删除</button>
    </div>
    ${g.devices.length ? `<div class="table-wrap" style="margin-top:12px"><table>
      <tr><th>设备 IP</th><th>系统</th><th>版本</th><th>状态</th><th>最近上报</th></tr>
      ${g.devices.map((d) => `<tr><td>${esc(d.ip)}</td><td>${esc(d.os)}</td><td>${esc(d.version)}</td>
        <td><span class="badge-dot ${d.online ? 'on' : ''}"></span>${d.online ? '在线' : '离线'}</td><td>${ago(d.last_seen)}</td></tr>`).join('')}
    </table></div>` : '<div class="small muted" style="margin-top:10px">暂无设备接入，执行上面的对接命令即可上线。</div>'}
  </div>`).join('')}`;
}

async function pageAdminRules() {
  const data = await api('/admin/rules');
  return `<div class="page-title"><h2>规则总览</h2><span class="muted">最近 500 条</span></div>
  <div class="table-wrap"><table>
    <tr><th>#</th><th>用户</th><th>规则名</th><th>入口</th><th>端口</th><th>出口</th><th>协议</th><th>限速</th><th>流量</th><th>状态</th><th>操作</th></tr>
    ${data.list.map((r) => `<tr><td>${r.id}</td><td>${esc(r.username || '-')}</td><td>${esc(r.name)}</td>
      <td>${esc(r.gname || '-')}</td><td>${r.port}</td><td>${esc(r.target_addr)}:${r.target_port}</td><td>${r.protocol}</td>
      <td>${r.speed_mbps ? r.speed_mbps + ' Mbps' : '-'}</td>
      <td>${fmtGB(r.used_bytes)}</td><td>${statusTag(r.status)}</td>
      <td><button class="btn btn-sm btn-danger" data-act="del-admin-rule" data-id="${r.id}">删除</button></td></tr>`).join('')
      || '<tr><td colspan="11"><div class="empty">暂无规则</div></td></tr>'}
  </table></div>`;
}

async function pageAdminSite() {
  const data = await api('/admin/site');
  const s = data.site;
  return `<div class="page-title"><h2>站点设置</h2></div>
  <div class="card">
    <form data-form="site">
      <div class="inline-fields">
        <div class="field"><label>站点名称</label><input class="input" name="name" value="${esc(s.name)}" /></div>
        <div class="field"><label>面板对外地址（用于生成对接命令）</label><input class="input" name="panel_url" value="${esc(s.panel_url || '')}" placeholder="https://panel.example.com" /></div>
      </div>
      <div class="field"><label>站点公告</label><textarea class="input" name="notice" rows="5">${esc(s.notice || '')}</textarea></div>
      <div class="inline-fields">
        <div class="field"><label>计费模式</label>
          <select class="input" name="traffic_mode">
            <option value="half" ${s.traffic_mode === 'half' ? 'selected' : ''}>双向折半（近似单向）</option>
            <option value="one_way" ${s.traffic_mode === 'one_way' ? 'selected' : ''}>仅取单向</option>
            <option value="both" ${s.traffic_mode === 'both' ? 'selected' : ''}>双向全计</option>
          </select>
        </div>
        <div class="field"><label>最低充值金额（元）</label><input class="input" name="min_recharge" type="number" step="0.01" value="${s.min_recharge || 1}" /></div>
      </div>
      <div class="field"><label><input type="checkbox" name="allow_register" ${s.allow_register !== false ? 'checked' : ''} /> 允许注册</label></div>
      <div class="field"><label><input type="checkbox" name="invite_only" ${s.invite_only ? 'checked' : ''} /> 仅邀请注册</label></div>
      <div class="field"><label><input type="checkbox" name="allow_user_out" ${s.allow_user_out !== false ? 'checked' : ''} /> 允许用户自带出口（单端隧道）</label></div>
      <div class="field"><label><input type="checkbox" name="allow_lg" ${s.allow_lg !== false ? 'checked' : ''} /> 允许 Looking Glass</label></div>
      <button class="btn btn-primary">保存</button>
    </form>
  </div>`;
}

async function pageAdminInvites() {
  const data = await api('/admin/invites');
  return `<div class="page-title"><h2>邀请记录</h2></div>
  <div class="table-wrap"><table>
    <tr><th>#</th><th>邀请人</th><th>被邀请人</th><th>奖励</th><th>时间</th></tr>
    ${data.list.map((r) => `<tr><td>${r.id}</td><td>${esc(r.inviter || '-')}</td><td>${esc(r.invitee || '-')}</td>
      <td>${fmtMoney(r.reward)}</td><td>${fmtTime(r.created_at)}</td></tr>`).join('')
      || '<tr><td colspan="5"><div class="empty">暂无邀请记录</div></td></tr>'}
  </table></div>`;
}
