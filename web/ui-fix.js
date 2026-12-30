'use strict';
/* 覆盖 admin2 里的 openUserModal：
   1) 新增用户时密码留空 → 自动生成 12 位强密码（大写+小写+数字+字符）
   2) 创建成功后弹窗显示账号与密码，可一键复制
   字段与原来保持一致 */

function genPw(len) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digit = '23456789';
  const sym = '!@#$%^&*';
  const all = upper + lower + digit + sym;
  const n = len || 12;
  const pick = (set) => set[Math.floor(Math.random() * set.length)];
  const out = [pick(upper), pick(lower), pick(digit), pick(sym)];
  while (out.length < n) out.push(pick(all));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out.join('');
}

window.openUserModal = function (u) {
  const groups = state.adminGroups || [];
  const defGroup = groups.some((g) => g.id === 2) ? 2 : (groups[0] ? groups[0].id : 2);
  const curGroup = u ? u.group_id : defGroup;
  openModal({
    title: u ? `编辑用户 ${u.username}` : '添加用户',
    body: `
      <div class="inline-fields">
        <div class="field"><label>用户名</label><input class="input" name="username" value="${esc(u ? u.username : '')}" ${u ? 'disabled' : ''} /></div>
        <div class="field"><label>${u ? '重置密码（留空不改）' : '密码（留空自动生成 12 位强密码）'}</label>
          <input class="input" name="password" type="text" placeholder="${u ? '留空则不变' : '留空自动生成'}" /></div>
      </div>
      <div class="inline-fields">
        <div class="field"><label>用户组</label>
          <select class="input" name="group_id">
            ${(u && !groups.some((g) => g.id === u.group_id) ? `<option value="${u.group_id}" selected>未分组（#${u.group_id}）</option>` : '')}
            ${groups.map((g) => `<option value="${g.id}" ${curGroup === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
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
      const name = String(fd.get('username') || '').trim();
      let pw = String(fd.get('password') || '').trim();
      const autoPw = !u && !pw;
      if (autoPw) pw = genPw(12);
      const body = {
        username: name,
        password: pw,
        group_id: Number(fd.get('group_id')),
        max_rules: Number(fd.get('max_rules')),
        expired_at: fromLocalInput(fd.get('expired_at')),
        traffic_gb: Number(fd.get('traffic_gb')),
        traffic_used_gb: Number(fd.get('traffic_used_gb')),
        speed_mbps: Number(fd.get('speed_mbps') || 0),
        balance: Number(fd.get('balance')),
        note: fd.get('note'),
      };
      if (u) {
        await api('/admin/users/' + u.id, { method: 'PUT', body });
        toast('用户已更新');
        render();
        return true;
      }
      await api('/admin/users', { method: 'POST', body });
      render();
      openModal({
        title: '用户已创建，请把密码发给客户',
        body: `<div class="field"><label>用户名</label><div class="code-box">${esc(name)}</div></div>
          <div class="field"><label>密码（12 位强密码，仅此一次展示）</label><div class="code-box">${esc(pw)}</div></div>
          <div class="btn-row"><button class="btn btn-sm" data-act="copy-text" data-id="${esc(name + ' / ' + pw)}">复制账号和密码</button></div>`,
        okText: '知道了',
        onOk: async () => { render(); },
      });
      return false;
    },
  });
};
