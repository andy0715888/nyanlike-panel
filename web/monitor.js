'use strict';
/* 节点状态（监控页）：按设备组分区展示所有与面板通信的服务器
   数据来源 /api/v1/monitor（agent 心跳上报 CPU/RAM/磁盘/速率/流量/开机时长） */

(function () {
  const MON_CSS = `
.mon-filter{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 16px;margin-bottom:10px}
.mon-lbl{color:var(--text);font-size:14px;margin-right:4px}
.mon-pill{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border:1px solid var(--border-2);border-radius:4px;background:var(--card-bg);color:var(--text);font-size:13px;cursor:pointer;white-space:nowrap}
.mon-pill:hover{border-color:var(--blue)}
.mon-pill.on{background:var(--blue);border-color:var(--blue);color:#fff}
.mon-sum{color:var(--text-3);font-size:13px;margin:0 0 14px 2px}
.mon-block{margin-bottom:22px}
.mon-head{display:flex;align-items:center;gap:10px;margin:0 0 8px;flex-wrap:wrap}
.mon-gpill{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 16px;border:1px solid var(--border-2);border-radius:999px;background:var(--card-bg);color:var(--text);font-size:14px}
.mon-gpill .gid{color:var(--text-3);font-size:12px}
.mon-spd{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 16px;border-radius:999px;background:#eef4ff;color:#2f6bd6;font-size:13px;white-space:nowrap}
.mon-st{width:22px;height:22px;border-radius:5px;display:inline-flex;align-items:center;justify-content:center;background:#e9eaec;color:#8c8c8c}
.mon-st.on{background:#2fa84f;color:#fff}
.mon-st svg{width:13px;height:13px}
.mon-tb td,.mon-tb th{padding:9px 6px;font-size:13px;white-space:nowrap}
.mon-tb th{font-weight:500;color:#5f6368}
.mon-flag{width:22px;height:15px;border-radius:2px;object-fit:cover;border:1px solid #eee;vertical-align:middle}
.mon-ip{font-size:13px}
.mon-rate{line-height:1.9;font-size:13px}
.mon-rate b{font-weight:400}
.mon-bar{position:relative;width:120px;height:20px;border-radius:4px;background:#eceef0}
.mon-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:4px 0 0 4px;display:block}
.mon-bar.cpu i{background:#f7dede}
.mon-bar.ram i{background:#e3ddf5}
.mon-bar.disk i{background:#e3ddf5}
.mon-bar .pct{position:absolute;left:0;top:0;height:20px;line-height:20px;padding:0 4px;min-width:26px;text-align:center;border-radius:3px;font-size:11px;color:#fff}
.mon-bar.cpu .pct{background:#e06666}
.mon-bar.ram .pct{background:#8e7cc3}
.mon-bar.disk .pct{background:#8e7cc3}
.mon-tools{display:flex;gap:6px}
.mon-tools .icon-btn{width:28px;height:28px;margin:0}
.mon-tools .icon-btn svg{width:14px;height:14px}
.mon-empty{color:var(--text-3);padding:18px 0}
body.dark .mon-spd{background:#182642;color:#8fb4ff}
body.dark .mon-bar{background:#2a2a2a}
body.dark .mon-st{background:#2a2a2a;color:#8c8c8c}
`;

  (function inject() {
    if (document.getElementById('mon-style')) return;
    const s = document.createElement('style');
    s.id = 'mon-style';
    s.textContent = MON_CSS;
    document.head.appendChild(s);
  })();

  const TB = 1024 ** 4;
  const GB = 1024 ** 3;

  function mSpeed(v) {
    const n = Number(v || 0);
    if (!(n > 0)) return '0';
    if (n < 1) return `${(n * 1000).toFixed(0)}Kbps`;
    return `${n.toFixed(2)}Mbps`;
  }
  function mTraffic(b) {
    const n = Number(b || 0);
    if (n >= TB) return `${(n / TB).toFixed(2)}TB`;
    if (n >= GB) return `${(n / GB).toFixed(2)}GiB`;
    return `${(n / (1024 * 1024)).toFixed(1)}MiB`;
  }
  function mUptime(sec) {
    const s = Number(sec || 0);
    const d = Math.floor(s / 86400);
    if (d >= 1) return `${d} 天`;
    const h = Math.floor(s / 3600);
    if (h >= 1) return `${h} 小时`;
    return `${Math.floor(s / 60)} 分钟`;
  }
  function mFlag(code) {
    const c = String(code || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(c)) return '<span class="muted">-</span>';
    return `<img class="mon-flag" src="https://flagcdn.com/24x18/${c.toLowerCase()}.png" alt="${c}" loading="lazy" />`;
  }
  function mBar(v, tone) {
    const p = Math.max(0, Math.min(100, Number(v || 0)));
    return `<div class="mon-bar ${tone}"><i style="width:${p}%"></i><span class="pct">${p.toFixed(1)}%</span></div>`;
  }

  function deviceRow(d, groupName) {
    const cmd = (state.monInstall || {})[d.group_id || ''] || (state.monInstall || {})[groupName] || '';
    return `<tr>
      <td><span class="mon-st ${d.online ? 'on' : ''}">${ico('refresh')}</span></td>
      <td>${mFlag(d.region4)}</td>
      <td>${mFlag(d.region6)}</td>
      <td class="mon-ip">${esc(d.ip4 || '-')}</td>
      <td class="mon-rate"><div>${mSpeed(d.speed_up)}<span class="muted">↑</span></div><div>${mSpeed(d.speed_down)}<span class="muted">↓</span></div></td>
      <td>${mUptime(d.uptime)}</td>
      <td class="mon-rate"><div>${mTraffic(d.traffic_up)}<span class="muted">↑</span></div><div>${mTraffic(d.traffic_down)}<span class="muted">↓</span></div></td>
      <td>${mBar(d.cpu, 'cpu')}</td>
      <td>${mBar(d.mem, 'ram')}</td>
      <td>${mBar(d.disk, 'disk')}</td>
      <td><div class="mon-tools">
        ${cmd ? `<button class="icon-btn" data-act="copy-text" data-id="${esc(cmd)}" title="复制对接命令">${ico('copy')}</button>` : ''}
        <button class="icon-btn" data-act="mon-stats" data-id="${d.id}" title="流量与速率">${ico('stats')}</button>
        <button class="icon-btn" data-act="mon-info" data-id="${d.id}" title="设备详情">${ico('eye')}</button>
      </div></td>
    </tr>`;
  }

  async function monPage() {
    const data = await api('/monitor');
    state.monData = data;
    if (state.user && state.user.role === 'admin' && !state.monInstall) {
      try {
        const dv = await api('/admin/devices');
        const map = {};
        dv.list.forEach((g) => { map[g.id] = g.install; });
        state.monInstall = map;
      } catch (e) {}
    }
    const all = data.groups || [];
    const sel = state.monGroup || 'all';
    const shown = sel === 'all' ? all : all.filter((g) => String(g.id) === String(sel));
    const cnt = shown.reduce((a, g) => a + g.total, 0);
    const on = shown.reduce((a, g) => a + g.online, 0);
    const selName = sel === 'all' ? '所有分组' : (shown[0] ? shown[0].name : '');
    const pill = (label, id, on) => `<span class="mon-pill ${on ? 'on' : ''}" data-act="mon-tab" data-id="${id}">${label}</span>`;
    const pills = pill('所有', 'all', sel === 'all')
      + all.map((g) => pill(esc(g.name), g.id, String(sel) === String(g.id))).join('');

    const blocks = shown.map((g) => `<div class="mon-block">
      <div class="mon-head">
        <span class="mon-gpill">${esc(g.name)}<span class="gid">| ID: ${g.id}</span></span>
        <span class="mon-spd">↑ ${mSpeed(g.speed_up)}</span>
        <span class="mon-spd">↓ ${mSpeed(g.speed_down)}</span>
      </div>
      ${g.total ? `<div class="table-wrap"><table class="tb mon-tb">
        <thead><tr><th>状态</th><th>v4 地区</th><th>v6 地区</th><th>出口 IP</th><th>速率</th><th>开机时长</th><th>流量</th><th>CPU</th><th>RAM</th><th>存储</th><th>操作</th></tr></thead>
        <tbody>${g.devices.map((d) => deviceRow(Object.assign({ group_id: g.id }, d), g.name)).join('')}</tbody>
      </table></div>` : `<div class="mon-empty">该分组下还没有设备接入</div>`}
    </div>`).join('') || emptyState('暂无设备');

    return `<div class="card mon-filter">
        <span class="mon-lbl">分组</span>${pills}
      </div>
      <div class="mon-sum">${esc(selName)}: 共 ${cnt} 个服务器，${on} 个服务器在线</div>
      ${blocks}`;
  }

  /* 覆盖 nyaa.js 里的节点状态页 */
  NA_PAGES.nodes = monPage;

  function findDevice(id) {
    const d = state.monData || { groups: [] };
    for (const g of d.groups) {
      for (const dev of g.devices) if (String(dev.id) === String(id)) return { dev, group: g };
    }
    return {};
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const id = el.dataset.id;
    if (act === 'mon-tab') {
      state.monGroup = id;
      window.render('nodes');
      return;
    }
    if (act === 'mon-stats' || act === 'mon-info') {
      const { dev, group } = findDevice(id);
      if (!dev) return toast('设备已下线');
      const row = (k, v) => `<div class="set-row" style="grid-template-columns:120px 1fr;padding:8px 0"><label>${k}</label><div>${v}</div></div>`;
      const body = act === 'mon-stats'
        ? `<div class="field"><label>实时速率</label><div>↑ ${mSpeed(dev.speed_up)} / ↓ ${mSpeed(dev.speed_down)}</div></div>
           <div class="field"><label>累计流量（agent 起算）</label><div>↑ ${mTraffic(dev.traffic_up)} / ↓ ${mTraffic(dev.traffic_down)}</div></div>
           <div class="field"><label>开机时长</label><div>${mUptime(dev.uptime)}</div></div>`
        : `${row('所属分组', esc(group.name) + ' (ID: ' + group.id + ')')}
           ${row('出口 IP', esc(dev.ip4 || '-'))}
           ${row('IPv6', esc(dev.ip6 || '-'))}
           ${row('地区', (dev.region4 || '-') + (dev.region6 ? ' / ' + dev.region6 : ''))}
           ${row('Agent 版本', esc(dev.version || '-'))}
           ${row('系统', esc(dev.os || '-'))}
           ${row('在线状态', dev.online ? '<span class="tag tag-green">在线</span>' : '<span class="tag tag-gray">离线</span>')}
           ${row('最后上报', fmtTime(dev.last_seen))}
           ${row('CPU / RAM / 存储', dev.cpu.toFixed(1) + '% / ' + dev.mem.toFixed(1) + '% / ' + dev.disk.toFixed(1) + '%')}`;
      openModal({
        title: act === 'mon-stats' ? '流量与速率' : '设备详情',
        body,
        okText: '关闭',
        onOk: async () => true,
      });
      return;
    }
  });

  /* 15 秒自动刷新，保持滚动位置 */
  setInterval(() => {
    const h = (location.hash.replace(/^#\//, '').split('?')[0] || '');
    if (!state.user || !(h === 'nodes' || h === 'tz' || h === 'tz2')) return;
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    Promise.resolve(window.render('nodes')).then(() => {
      window.scrollTo(0, y);
    }).catch(() => {});
  }, 15000);
})();
