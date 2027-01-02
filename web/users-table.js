'use strict';
/* 用户管理表：对标参考站（nyaa / antd Table）补齐
   - 表头排序（UID / 用户名 / 过期时间 / 流量 / 最大规则数 / 钱包余额，无 → 升 → 降 三态）
   - 表头列筛选（UID 数值、用户名文本、套餐下拉、用户组下拉）
   - 卡片右上「显示列」下拉（15 列勾选，选择记在 localStorage）
   - 行操作 6 键（复制 / 强制下线 / 编辑 / 套餐 / 余额 / 删除）
   - 底部分页（共 N 条 · 上一页 · 页码 · 下一页 · 每页条数）
   本文件不改后端结构：数据走 /admin/users 与 /admin/users/:id，套餐与余额用 PUT /admin/users/:id。 */

(function () {
  const LS = 'nl_user_cols';
  const COLS = [
    { k: 'uid', label: 'UID', sort: 'num', filter: 'num' },
    { k: 'name', label: '用户名', sort: 'str', filter: 'text' },
    { k: 'exp', label: '过期时间', sort: 'num' },
    { k: 'traffic', label: '流量', sort: 'num' },
    { k: 'pkg', label: '套餐', filter: 'pkg' },
    { k: 'grp', label: '用户组', filter: 'grp' },
    { k: 'maxrules', label: '最大规则数', sort: 'num' },
    { k: 'balance', label: '钱包余额', sort: 'num' },
    { k: 'commission', label: '佣金余额' },
    { k: 'inviter', label: '邀请者 UID' },
    { k: 'tg', label: 'Telegram ID' },
    { k: 'admin', label: '管理员' },
    { k: 'banned', label: '封禁' },
    { k: 'op', label: '操作' },
    { k: 'note', label: '备注' },
  ];
  /* 默认显示列，与参考站截图一致（佣金余额/邀请者/Telegram/管理员/封禁 默认不显示） */
  const DEF = {
    uid: 1, name: 1, exp: 1, traffic: 1, pkg: 1, grp: 1, maxrules: 1, balance: 1,
    commission: 0, inviter: 0, tg: 0, admin: 0, banned: 0, op: 1, note: 1,
  };
  const st = { key: '', dir: 0, page: 1, size: 20, f: { uid: '', name: '', pkg: '', grp: '' } };
  let cols = null;
  let users = null;
  let fetching = false;

  function loadCols() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { saved = {}; }
    const o = {};
    COLS.forEach((c) => {
      o[c.k] = saved[c.k] == null ? DEF[c.k] : (saved[c.k] ? 1 : 0);
    });
    return o;
  }
  function saveCols() { try { localStorage.setItem(LS, JSON.stringify(cols)); } catch (e) { /* ignore */ } }
  cols = loadCols();

  const cardEl = () => {
    const cards = Array.prototype.slice.call(document.querySelectorAll('#view .card'));
    return cards.filter((c) => {
      const h = c.querySelector('.card-h h2');
      return h && /用户管理/.test(h.innerText || '');
    })[0] || null;
  };
  const pad2 = (n) => String(n).padStart(2, '0');
  const timeTxt = (ms) => {
    if (!ms) return '未开通';
    const d = new Date(Number(ms));
    if (d.getFullYear() > 9000) return '永久';
    return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };
  const gbTxt = (b) => (Number(b || 0) / 1073741824).toFixed(2) + ' GiB';
  const userName = (u) => String(u.username || '');

  /* ---------- 取值 / 比较 ---------- */
  function sortVal(u, k) {
    if (k === 'uid') return Number(u.uid != null ? u.uid : u.id) || 0;
    if (k === 'name') return userName(u);
    if (k === 'exp') return Number(u.expired_at || 0);
    if (k === 'traffic') return Number(u.traffic_used || 0);
    if (k === 'maxrules') return Number(u.max_rules || 0);
    if (k === 'balance') return Number(u.balance || 0);
    return '';
  }

  function filtered() {
    let list = (users || []).slice();
    const f = st.f;
    if (String(f.uid).trim() !== '') {
      const want = String(f.uid).trim();
      list = list.filter((u) => String(u.uid != null ? u.uid : u.id) === want);
    }
    if (String(f.name).trim() !== '') {
      const kw = String(f.name).trim().toLowerCase();
      list = list.filter((u) => userName(u).toLowerCase().indexOf(kw) >= 0);
    }
    if (f.pkg) list = list.filter((u) => (u.package_name || '') === f.pkg);
    if (f.grp) list = list.filter((u) => (u.group_name || '') === f.grp);
    if (st.key && st.dir) {
      list.sort((a, b) => {
        const x = sortVal(a, st.key);
        const y = sortVal(b, st.key);
        const r = typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), 'zh-Hans-CN');
        return st.dir === 1 ? r : -r;
      });
    }
    return list;
  }

  /* ---------- 单元格 ---------- */
  function cell(u, k) {
    if (k === 'uid') return `<td class="num">${u.uid != null ? u.uid : u.id}</td>`;
    if (k === 'name') return `<td>${esc(userName(u))}</td>`;
    if (k === 'exp') return `<td>${timeTxt(u.expired_at)}</td>`;
    if (k === 'traffic') {
      /* 与参考站一致：只有「已用 ≥ 总量」时整段才用 blueviolet，其余是普通正文色 */
      const used = Number(u.traffic_used || 0);
      const total = Number(u.traffic_total || 0);
      const full = total > 0 && used >= total;
      const txt = `${gbTxt(used)} / ${total ? gbTxt(total) : '不限'}`;
      return `<td class="num">${full ? `<span style="color:blueviolet">${txt}</span>` : txt}</td>`;
    }
    if (k === 'pkg') {
      return `<td>${esc(u.package_name || '-')}${u.package_id ? ` <span class="muted">(#${u.package_id})</span>` : ''}</td>`;
    }
    if (k === 'grp') return `<td>${esc(u.group_name || '-')}</td>`;
    if (k === 'maxrules') return `<td class="num">${u.max_rules == null ? '-' : u.max_rules}</td>`;
    if (k === 'balance') return `<td class="num">${Number(u.balance || 0).toFixed(2)} 元</td>`;
    if (k === 'commission') return '<td class="num muted">-</td>';
    if (k === 'inviter') return `<td class="num muted">${u.invited_by ? u.invited_by : '-'}</td>`;
    if (k === 'tg') return '<td class="muted">-</td>';
    if (k === 'admin') return `<td>${u.role === 'admin' ? '<span class="tag tag-green">管理员</span>' : ''}</td>`;
    if (k === 'banned') return '<td class="muted">-</td>';
    if (k === 'note') return `<td class="muted">${esc(u.note || '')}</td>`;
    if (k === 'op') {
      return `<td style="white-space:nowrap">
        ${iconBtn('copy', 'ut-copy', u.id, '复制用户信息')}
        ${iconBtn('key', 'ut-kick', u.id, '强制下线')}
        ${iconBtn('edit', 'edit-user', u.id, '编辑用户')}
        ${iconBtn('bag', 'ut-pkg', u.id, '套餐')}
        ${iconBtn('wallet', 'ut-bal', u.id, '钱包余额')}
        ${iconBtn('trash', 'del-user', u.id, '删除用户', 'danger')}
      </td>`;
    }
    return '<td></td>';
  }

  function headHtml() {
    return COLS.filter((c) => cols[c.k]).map((c) => {
      let inner = esc(c.label);
      if (c.sort) inner += `<span class="ut-caret" data-ut-caret="${c.k}">⇅</span>`;
      if (c.filter) inner += `<span class="ut-funnel" data-ut-filter="${c.k}" title="筛选">⏷</span>`;
      return `<th data-ut-th="${c.k}">${inner}</th>`;
    }).join('');
  }

  function pagerHtml(total, pages) {
    const sel = Array.from({ length: pages }, (_, i) => `<option value="${i + 1}"${st.page === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('');
    return `<div class="ut-pager">
      <span>共 ${total} 条</span>
      <button type="button" class="btn btn-sm" data-ut-page="prev"${st.page <= 1 ? ' disabled' : ''}>上一页</button>
      <select class="input" data-ut-page="sel" style="width:auto;padding:2px 6px">${sel}</select>
      <button type="button" class="btn btn-sm" data-ut-page="next"${st.page >= pages ? ' disabled' : ''}>下一页</button>
      <select class="input" data-ut-page="size" style="width:auto;padding:2px 6px">${[10, 20, 50, 100].map((n) => `<option value="${n}"${st.size === n ? ' selected' : ''}>${n} 条/页</option>`).join('')}</select>
    </div>`;
  }

  function cardHtml() {
    const list = filtered();
    const total = list.length;
    const pages = Math.max(1, Math.ceil(total / st.size));
    if (st.page > pages) st.page = pages;
    const rows = list.slice((st.page - 1) * st.size, st.page * st.size);
    const body = rows.length
      ? rows.map((u) => `<tr data-uid="${u.id}">${COLS.filter((c) => cols[c.k]).map((c) => cell(u, c.k)).join('')}</tr>`).join('')
      : `<tr><td colspan="${COLS.filter((c) => cols[c.k]).length}">${users == null ? '加载中…' : emptyState()}</td></tr>`;

    return `<div class="card" data-ut="1">
      ${cardHead('用户管理', `<span class="ut-colwrap"><button type="button" class="btn btn-dashed btn-sm" data-ut-cols="1">${ico('gear')} 显示列</button></span>`)}
      <div class="card-toolbar">
        ${btnIcon('plus', '添加用户', 'add-user')}
        ${btnIcon('search', '搜索规则', 'todo')}
        ${btnIcon('trash', '清理无效用户', 'todo')}
        ${btnIcon('trash', '清理无效规则', 'todo')}
        ${btnIcon('refresh', '刷新', 'ut-reload')}
      </div>
      <div class="table-wrap"><table class="tb"><thead><tr>${headHtml()}</tr></thead><tbody>${body}</tbody></table></div>
      ${pagerHtml(total, pages)}
    </div>`;
  }

  function paint() {
    const card = cardEl();
    if (!card) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = cardHtml();
    const fresh = wrap.firstElementChild;
    card.parentElement.replaceChild(fresh, card);
    paintCarets();
  }

  function paintCarets() {
    Array.prototype.forEach.call(document.querySelectorAll('#view [data-ut-caret]'), (el) => {
      const on = el.dataset.utCaret === st.key && st.dir;
      el.textContent = on ? (st.dir === 1 ? '▲' : '▼') : '⇅';
      el.style.opacity = on ? '.9' : '.4';
    });
    Array.prototype.forEach.call(document.querySelectorAll('#view [data-ut-filter]'), (el) => {
      const k = el.dataset.utFilter;
      const active = !!(st.f[k] || '').toString().trim();
      el.style.color = active ? '#1677ff' : '';
      el.style.opacity = active ? '1' : '.45';
    });
  }

  /* ---------- 数据 ---------- */
  /* 后端单页最多 100 条，这里分批拉全，避免用户超过 100 后列表不全。
     要点：
       1) 刷新（force）不再把 users 置空——旧数据留在屏幕上，拿到新数据再整体替换，
          不会出现「点一下刷新表格变空」；
       2) 拉取失败保留旧数据，只弹提示；
       3) 分批并发（4 路），2400 多个用户约 0.6s 拉完，不再串行 24 次；
       4) 用请求序号丢弃过期响应，避免旧请求覆盖新结果。 */
  let reqSeq = 0;
  async function fetchUsers(force) {
    if (fetching && !force) return;
    const my = ++reqSeq;
    fetching = true;
    try {
      const first = await api('/admin/users?page=1&size=100');
      const total = Number(first.total || 0);
      const pages = Math.min(30, Math.max(1, Math.ceil(total / 100)));
      const all = (first.list || []).slice();
      if (pages > 1) {
        const idx = [];
        for (let p = 2; p <= pages; p += 1) idx.push(p);
        for (let i = 0; i < idx.length; i += 4) {
          const chunk = idx.slice(i, i + 4);
          const got = await Promise.all(chunk.map((p) => api('/admin/users?page=' + p + '&size=100').catch(() => ({ list: [] }))));
          got.forEach((d) => (d.list || []).forEach((u) => all.push(u)));
        }
      }
      if (my !== reqSeq) return;
      users = all;
      paint();
    } catch (e) {
      if (my === reqSeq) toast((users ? '刷新失败，保留当前数据：' : '') + (e.message || '加载失败'), 'err');
    } finally {
      if (my === reqSeq) fetching = false;
    }
  }

  /* ---------- 面板：显示列 ---------- */
  function closePanels() {
    Array.prototype.forEach.call(document.querySelectorAll('.ut-panel'), (el) => el.remove());
  }
  /* 面板挂到 body 上按锚点定位，避免被 .table-wrap 的 overflow 裁掉
     锚点用整列 th 的左边缘，这样搜索框与所在列对齐，不会压在相邻列上 */
  function placePanel(box, anchor) {
    document.body.appendChild(box);
    const host = anchor.closest('th') || anchor;
    const r = host.getBoundingClientRect();
    /* 面板宽度跟随所在列：左边缘与列左边缘对齐，右边缘不超过列右边缘，避免盖住相邻列 */
    const w = Math.round(Math.max(120, Math.min(260, r.width || 160)));
    box.style.position = 'fixed';
    box.style.width = w + 'px';
    box.style.top = Math.round(r.bottom + 6) + 'px';
    box.style.left = Math.round(Math.max(8, Math.min(r.left, window.innerWidth - w - 12))) + 'px';
    box.style.zIndex = '900';
  }
  function openColsPanel(anchor) {
    const was = !!document.querySelector('.ut-panel[data-ut-panel="cols"]');
    closePanels();
    if (was) return;
    const box = document.createElement('div');
    box.className = 'ut-panel';
    box.dataset.utPanel = 'cols';
    box.innerHTML = COLS.map((c) => `<label class="ut-ck"><input type="checkbox" data-ck="${c.k}"${cols[c.k] ? ' checked' : ''} /><span>${esc(c.label)}</span></label>`).join('');
    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-ck]');
      if (!cb) return;
      cols[cb.dataset.ck] = cb.checked ? 1 : 0;
      saveCols();
      paint();
      const again = document.querySelector('.ut-panel[data-ut-panel="cols"]');
      if (again) again.remove();
      openColsPanel(document.querySelector('[data-ut-cols]'));
    });
    placePanel(box, anchor);
  }

  /* ---------- 面板：列筛选 ---------- */
  function openFilterPanel(k, anchor) {
    const was = !!document.querySelector('.ut-panel[data-ut-panel="filter"]');
    closePanels();
    if (was) return;
    const col = COLS.filter((c) => c.k === k)[0];
    const box = document.createElement('div');
    box.className = 'ut-panel';
    box.dataset.utPanel = 'filter';
    if (col.filter === 'num' || col.filter === 'text') {
      box.innerHTML = `<input class="input" data-ut-input="${k}" value="${esc(st.f[k] || '')}" placeholder="${col.filter === 'num' ? '输入' + col.label + '精确值' : '输入' + col.label + '关键字'}" style="width:100%" />
        <div class="ut-panel-foot"><button type="button" class="btn btn-sm" data-ut-reset="1">重置</button><button type="button" class="btn btn-primary btn-sm" data-ut-ok="1">确定</button></div>`;
    } else {
      const key = col.filter === 'pkg' ? 'package_name' : 'group_name';
      const vals = Array.from(new Set((users || []).map((u) => u[key] || ''))).filter(Boolean).sort();
      box.innerHTML = `<div class="ut-panel-list">
          <label class="ut-ck"><input type="radio" name="utPk${k}" data-ut-pick="${k}" value=""${!st.f[k] ? ' checked' : ''} /><span>全部</span></label>
          ${vals.map((v) => `<label class="ut-ck"><input type="radio" name="utPk${k}" data-ut-pick="${k}" value="${esc(v)}"${st.f[k] === v ? ' checked' : ''} /><span>${esc(v)}</span></label>`).join('')}
        </div>`;
      box.addEventListener('change', (e) => {
        const r = e.target.closest('input[data-ut-pick]');
        if (!r) return;
        st.f[k] = r.value;
        st.page = 1;
        closePanels();
        paint();
      });
    }
    placePanel(box, anchor);
    box.addEventListener('click', (e) => e.stopPropagation());
    const ok = box.querySelector('[data-ut-ok]');
    if (ok) {
      ok.addEventListener('click', () => {
        const inp = box.querySelector('[data-ut-input]');
        st.f[k] = inp ? inp.value : '';
        st.page = 1;
        closePanels();
        paint();
      });
    }
    const rs = box.querySelector('[data-ut-reset]');
    if (rs) {
      rs.addEventListener('click', () => {
        st.f[k] = '';
        st.page = 1;
        closePanels();
        paint();
      });
    }
    const inp = box.querySelector('[data-ut-input]');
    if (inp) { inp.focus(); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok.click(); }); }
  }

  /* ---------- 事件 ---------- */
  document.addEventListener('click', (e) => {
    const caret = e.target.closest('[data-ut-caret]');
    if (caret) {
      const k = caret.dataset.utCaret;
      if (st.key !== k) { st.key = k; st.dir = 1; } else {
        st.dir = st.dir === 1 ? 2 : (st.dir === 2 ? 0 : 1);
        if (!st.dir) st.key = '';
      }
      st.page = 1;
      closePanels();
      paint();
      return;
    }
    const funnel = e.target.closest('[data-ut-filter]');
    if (funnel) {
      e.stopPropagation();
      openFilterPanel(funnel.dataset.utFilter, funnel);
      return;
    }
    const colsBtn = e.target.closest('[data-ut-cols]');
    if (colsBtn) {
      e.stopPropagation();
      openColsPanel(colsBtn);
      return;
    }
    if (!e.target.closest('.ut-panel')) closePanels();

    const pg = e.target.closest('[data-ut-page]');
    if (pg && !pg.disabled) {
      const total = filtered().length;
      const pages = Math.max(1, Math.ceil(total / st.size));
      if (pg.dataset.utPage === 'prev') st.page = Math.max(1, st.page - 1);
      if (pg.dataset.utPage === 'next') st.page = Math.min(pages, st.page + 1);
      if (pg.dataset.utPage === 'sel' || pg.dataset.utPage === 'size') return;
      paint();
      return;
    }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const a = act.dataset.act;
    if (a === 'ut-reload') { st.page = 1; fetchUsers(true); toast('正在刷新…'); return; }
    if (a === 'ut-copy') {
      const u = (users || []).filter((x) => String(x.id) === String(act.dataset.id))[0];
      if (!u) return;
      const text = `UID:${u.uid != null ? u.uid : u.id} 用户名:${u.username}`;
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        toast('已复制：' + text);
      } catch (err) { toast('复制失败', 'err'); }
      return;
    }
    if (a === 'ut-kick') {
      if (!confirm('确定让该用户所有登录会话失效（强制下线）？')) return;
      api('/admin/users/' + Number(act.dataset.id) + '/kick', { method: 'POST' })
        .then(() => toast('已强制下线'))
        .catch((err) => toast(err.message, 'err'));
      return;
    }
    if (a === 'ut-pkg') { openPkgModal(Number(act.dataset.id)); return; }
    if (a === 'ut-bal') { openBalModal(Number(act.dataset.id)); return; }
  }, true);

  document.addEventListener('change', (e) => {
    const s = e.target.closest('select[data-ut-page]');
    if (!s) return;
    if (s.dataset.utPage === 'sel') st.page = Number(s.value) || 1;
    if (s.dataset.utPage === 'size') { st.size = Number(s.value) || 20; st.page = 1; }
    paint();
  }, true);

  /* ---------- 套餐 / 余额弹窗 ---------- */
  let pkgList = null;
  async function getPackages() {
    if (pkgList) return pkgList;
    try {
      const d = await api('/admin/packages');
      pkgList = d.list || [];
    } catch (e) { pkgList = []; }
    return pkgList;
  }
  async function openPkgModal(id) {
    const u = (users || []).filter((x) => Number(x.id) === id)[0];
    if (!u) return;
    const list = await getPackages();
    const opts = ['<option value="0">不使用套餐</option>']
      .concat(list.map((p) => `<option value="${p.id}"${Number(u.package_id) === Number(p.id) ? ' selected' : ''}>${esc(p.name)}${p.traffic_gb ? ` (${p.traffic_gb}G)` : ''} (#${p.id})</option>`))
      .join('');
    openModal({
      title: `用户套餐 · ${u.username}`,
      body: `<div class="field"><label>套餐</label><select class="input" name="package_id">${opts}</select></div>
        <div class="field"><label>过期时间</label><input class="input" type="datetime-local" name="expired" value="${toLocalInput(u.expired_at)}" /></div>`,
      onOk: async (form) => {
        const pid = Number(form.querySelector('[name=package_id]').value || 0);
        const pkg = list.filter((p) => Number(p.id) === pid)[0];
        const body = { package_id: pid, expired_at: fromLocalInput(form.querySelector('[name=expired]').value) };
        if (pkg) {
          body.max_rules = pkg.max_rules;
          body.speed_mbps = pkg.speed_mbps;
        }
        await api('/admin/users/' + id, { method: 'PUT', body });
        toast('套餐已更新');
        await fetchUsers();
        return true;
      },
    });
  }
  async function openBalModal(id) {
    const u = (users || []).filter((x) => Number(x.id) === id)[0];
    if (!u) return;
    openModal({
      title: `钱包余额 · ${u.username}`,
      body: `<div class="field"><label>当前余额</label><input class="input" value="${Number(u.balance || 0).toFixed(2)} 元" disabled /></div>
        <div class="field"><label>调整（正数增加 / 负数扣减）</label><input class="input" name="delta" value="0" /></div>
        <div class="field"><label>或直接设为</label><input class="input" name="balance" value="" placeholder="留空则不使用" /></div>`,
      onOk: async (form) => {
        const setTo = String(form.querySelector('[name=balance]').value || '').trim();
        let next;
        if (setTo !== '') next = Number(setTo) || 0;
        else next = Number(u.balance || 0) + (Number(form.querySelector('[name=delta]').value || 0));
        if (!isFinite(next)) { toast('金额不合法', 'err'); return false; }
        await api('/admin/users/' + id, { method: 'PUT', body: { balance: next } });
        toast('余额已更新');
        await fetchUsers();
        return true;
      },
    });
  }

  /* ---------- 接管：页面重绘后自动重挂 ----------
     刷新时先出现「图1」（显示列掉到标题下一行、表头实心三角、列宽不对），过 1~2 秒才变
     「图2」的成因有两层：
       1) 用 setTimeout 延后接管 —— 浏览器已经画了 admin.js 的旧卡片；
       2) 首次进入时等 /admin/users 全量拉完才 replaceChild —— 旧卡片在屏上停留整段拉取时间。
     所以这里改成：MutationObserver 回调里同步接管，且数据没到也先把卡片换成新版（一行「加载中…」），
     旧卡片在首帧绘制前就被换掉。 */
  function tryTakeover() {
    const card = cardEl();
    if (!card) return;
    if (card.dataset.ut === '1') return;
    if (users) { paint(); return; }
    paint();
    fetchUsers();
  }

  const view = document.getElementById('view');
  if (view) {
    let busy = false;
    new MutationObserver(() => {
      if (busy) return;
      if (!cardEl()) return;
      busy = true;
      try { tryTakeover(); } finally { busy = false; }
    }).observe(view, { childList: true, subtree: true });
  }
  tryTakeover();
  setTimeout(tryTakeover, 600);
  window.__utState = st;
})();
