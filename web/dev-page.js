/* ============================================================
   设备组管理页 · nyaa 同款接管层
   当前 `/admin/devices` 由 nyaa.js 的 naAdminDevices 渲染，
   这里在它渲染完之后接管 #view，用 nyaa 的 class（card/tb/icon-btn）
   重绘成参考站一致的样子：操作列 5 按键 + 高级编辑 + 地址弹窗 + 拖动排序。
   ============================================================ */
(function () {
  'use strict';
  if (window.__nyDevPage) return;
  window.__nyDevPage = true;
  var V = 'v20270101a';

  /* ---------- 图标（16x16，与 nyaa 同风格） ---------- */
  var I = {
    key: '<circle cx="5.4" cy="10.6" r="2.4"/><path d="M7.2 8.8 13 3M11 5l1.6 1.6M9.4 6.6l1.6 1.6"/>',
    edit: '<path d="M2.6 13.4l.6-2.8 8-8 2.2 2.2-8 8z"/><path d="M9.6 3.4l2.2 2.2"/>',
    sliders: '<path d="M2.4 12.6V9M2.4 6.4V3.4M8 12.6V7.4M8 8.2V3.4M13.6 12.6V9.6M13.6 9.2V3.4"/><path d="M.6 9h3.6M6.2 7.4h3.6M11.8 9.6h3.6"/>',
    trash: '<path d="M3.4 4.6h9.2M6.2 4.6V3h3.6v1.6M4.4 4.6l.6 8.6h6l.6-8.6"/>',
    grip: '<circle cx="6" cy="5" r=".9"/><circle cx="6" cy="8" r=".9"/><circle cx="6" cy="11" r=".9"/><circle cx="10" cy="5" r=".9"/><circle cx="10" cy="8" r=".9"/><circle cx="10" cy="11" r=".9"/>',
  };
  function svg(p) {
    return '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtGB(b) {
    var n = Number(b || 0);
    if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GiB';
    if (n >= 1048576) return (n / 1048576).toFixed(2) + ' MiB';
    if (n >= 1024) return (n / 1024).toFixed(2) + ' KiB';
    return n + ' B';
  }
  function token() {
    try { return localStorage.getItem('nl_token') || ''; } catch (e) { return ''; }
  }
  function api(path, opt) {
    var o = Object.assign({ credentials: 'include', headers: { 'Content-Type': 'application/json' } }, opt || {});
    var tk = token();
    if (tk) o.headers = Object.assign({}, o.headers, { Authorization: 'Bearer ' + tk });
    return fetch('/api/v1' + path, o).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.code) throw new Error(j.message || '请求失败');
      return j ? (j.data === undefined ? j : j.data) : j;
    });
  }
  function toast(msg) {
    if (typeof window.toast === 'function') { window.toast(msg); return; }
    var box = document.getElementById('toasts');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 2200);
  }
  function copyText(t) {
    if (window.naCopyText) { window.naCopyText(t); return; }
    var ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }
  function pretty(v) {
    if (v == null || v === '') return '{}';
    if (typeof v === 'string') {
      var t = v.trim(); if (!t) return '{}';
      try { return JSON.stringify(JSON.parse(t), null, 2); } catch (e) { return t; }
    }
    try { return JSON.stringify(v, null, 2); } catch (e) { return '{}'; }
  }

  var TYPE = { in: '入口', in_optional: '入口(可选直出)', in_force: '入口(强制直出)', out: '出口', chain: '链式出口', monitor: '仅监控' };

  var CSS = '<style id="ny-dev-css">' +
    '.ny-dev-root .tb th,.ny-dev-root .tb td{padding:10px;vertical-align:middle}' +
    '.ny-dev-root .tb{border-collapse:separate;border-spacing:0;min-width:1180px}' +
    '.ny-dev-root .table-wrap{overflow-x:auto}' +
    '.ny-dev-root .tb th:last-child,.ny-dev-root .tb td:last-child{white-space:nowrap}' +
    '.ny-grip{display:inline-flex;color:#98a2b3;cursor:grab;border-radius:4px;padding:1px}' +
    '.ny-grip:hover{background:#f2f3f5;color:#5c6676}' +
    '.ny-dev-root tr.drag{opacity:.4}.ny-dev-root tr.over td{border-top:2px solid #1677ff}' +
    '.ny-act{display:flex;align-items:center;gap:2px}' +
    '.ny-dropbtn{height:28px;padding:0 9px;border:1px solid #e5e6eb;background:#fff;border-radius:6px;font-size:12px;color:#1f2329;cursor:pointer;display:inline-flex;align-items:center;gap:3px;white-space:nowrap}' +
    '.ny-dropbtn:hover{border-color:#1677ff;color:#1677ff}' +
    '.ny-drop{position:fixed;z-index:3000;background:#fff;border-radius:8px;box-shadow:0 8px 26px rgba(0,0,0,.16);padding:4px;min-width:230px}' +
    '.ny-drop .hd{padding:7px 10px;font-size:12px;color:#8a919f;border-bottom:1px solid #f2f3f5;margin-bottom:4px;white-space:nowrap}' +
    '.ny-drop .mi{padding:8px 10px;border-radius:6px;font-size:13px;cursor:pointer;white-space:nowrap}' +
    '.ny-drop .mi:hover{background:#f2f7ff;color:#1677ff}' +
    '.ny-ov{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:3100}' +
    '.ny-ov .nyx-box{background:#fff;border-radius:10px;width:640px;max-width:94vw;max-height:90vh;overflow:hidden;display:block;box-shadow:0 16px 48px rgba(0,0,0,.25)}' +
    '.ny-ov .nyx-box.wide{width:820px}' +
    '.ny-ov .nyx-hd{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #f0f0f0}' +
    '.ny-ov .nyx-hd b{font-size:15px;font-weight:600;color:#1f2329}' +
    '.ny-ov .nyx-hd span{cursor:pointer;color:#8a919f;font-size:18px;line-height:1}' +
    '.ny-ov .nyx-bd{padding:16px 18px;overflow:auto;max-height:calc(90vh - 118px)}' +
    '.ny-ov .nyx-ft{display:flex;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid #f0f0f0}' +
    '.ny-json{width:100%;min-height:360px;border:1px solid #e5e6eb;border-radius:6px;padding:10px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.6;background:#fbfcfd;color:#1f2329;resize:vertical}' +
    '.ny-json:focus{outline:0;border-color:#1677ff;background:#fff}' +
    '.ny-addr-line{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;line-height:2}' +
    '.ny-addr-link{border:0;background:transparent;color:#1677ff;cursor:pointer;font-size:12px;padding:0 2px}' +
    '.ny-ell{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}' +
    '.ny-grp-row{display:flex;gap:8px;flex-wrap:wrap;padding:0 0 12px}' +
    '.ny-pill{border:1px solid #e5e7eb;background:#fff;border-radius:6px;padding:3px 10px;font-size:13px;color:rgba(0,0,0,.88);cursor:pointer;line-height:20px}' +
    '.ny-pill.on{background:#1677ff;border-color:#1677ff;color:#fff}' +
    '.ny-grp-item{display:flex;justify-content:space-between;gap:16px;padding:8px 10px;border-bottom:1px solid #f0f0f0;font-size:14px;cursor:pointer}' +
    '.ny-grp-item:hover{background:#f5f7fa}' +
    '</style>';

  var state = { rows: [], grp: '' };

  function grpIds(g) {
    return String(g.user_groups || '').split(/[,\s]+/).filter(function (s) { return s; });
  }

  function pageHtml() {
    return CSS + '<div class="card"><div class="card-h"><h2>设备组管理 (站点管理员)</h2></div>' +
      '<div class="card-toolbar">' +
      '<button class="btn" data-ny="add">' + svg('<path d="M8 3.2v9.6M3.2 8h9.6"/>') + ' 添加设备组</button>' +
      '<button class="btn" data-ny="clear">' + svg('<path d="M3 4.5h10M6.2 4.5V3h3.6v1.5M4.6 4.5l.7 8.5h5.4l.7-8.5"/>') + ' 清空流量</button>' +
      '<button class="btn" data-ny="grp">' + svg('<path d="M3 4h4M3 8h10M3 12h7"/>') + ' 分组</button>' +
      '<button class="btn" data-ny="reload">' + svg('<path d="M12.6 8a4.6 4.6 0 11-1.6-3.4"/><path d="M12.8 2.6v2.8h-2.8"/>') + ' 刷新</button>' +
      '<button class="btn" data-ny="manage">' + svg('<path d="M2.6 4h10.8M2.6 8h10.8M2.6 12h10.8"/>') + ' 管理分组</button>' +
      '<span class="muted" id="nyDevSum">加载中…</span>' +
      '</div>' +
      '<div class="ny-grp-row" id="nyDevGrp" style="display:none"></div>' +
      '<div class="table-wrap"><table class="tb"><colgroup>' +
      '<col style="width:40px"><col style="width:38px"><col style="width:18%"><col style="width:8%"><col style="width:10%">' +
      '<col style="width:18%"><col style="width:5%"><col style="width:8%"><col style="width:7%"><col style="width:9%"><col style="width:228px">' +
      '</colgroup><thead><tr><th></th><th>排序</th><th>名称</th><th>用户组 ID</th><th>类型</th>' +
      '<th>连接地址(仅入口展示用)</th><th>倍率</th><th>已用流量</th><th>在线设备</th><th>备注</th><th>操作</th></tr></thead>' +
      '<tbody id="nyDevBody"><tr><td colspan="11"><div class="empty-state">加载中…</div></td></tr></tbody></table></div></div>';
  }

  function rowHtml(g) {
    var addrs = String(g.connect_addr || '').split(/\r?\n/).filter(function (s) { return s.trim(); });
    var addrCell = addrs.length
      ? '<span class="ny-ell" title="' + esc(addrs[0]) + '">' + esc(addrs[0]) + '</span>' +
        (addrs.length > 1 ? ' <button class="ny-addr-link" data-ny="addr" data-id="' + g.id + '">' + addrs.length + ' 个地址</button>' : '')
      : '<span class="muted">-</span>';
    return '<tr data-id="' + g.id + '">' +
      '<td><input type="checkbox" /></td>' +
      '<td class="muted"><span class="ny-grip" title="按住拖动排序">' + svg(I.grip) + '</span></td>' +
      '<td>' + esc(g.name || '') + ' <span class="muted">(#' + g.id + ')</span></td>' +
      '<td class="num">' + esc(g.user_groups || '-') + '</td>' +
      '<td>' + esc(TYPE[g.role] || g.role || '') + '</td>' +
      '<td>' + addrCell + '</td>' +
      '<td class="num">' + esc(g.multiplier == null ? 1 : g.multiplier) + '</td>' +
      '<td class="num">' + fmtGB(g.used_bytes) + '</td>' +
      '<td class="num"><span class="badge-dot ' + (Number(g.online) > 0 ? 'on' : '') + '"></span>' + Number(g.online || 0) + '</td>' +
      '<td class="muted"><span class="ny-ell" title="' + esc(g.note || '') + '">' + esc(g.note || '') + '</span></td>' +
      '<td><div class="ny-act">' +
      '<button class="ny-dropbtn" data-ny="drop" data-id="' + g.id + '">对接 <span style="font-size:9px">▾</span></button>' +
      '<button class="icon-btn" data-ny="token" data-id="' + g.id + '" title="重置 token">' + svg(I.key) + '</button>' +
      '<button class="icon-btn" data-ny="edit" data-id="' + g.id + '" title="编辑">' + svg(I.edit) + '</button>' +
      '<button class="icon-btn" data-ny="adv" data-id="' + g.id + '" title="高级编辑">' + svg(I.sliders) + '</button>' +
      '<button class="icon-btn danger" data-ny="del" data-id="' + g.id + '" title="删除">' + svg(I.trash) + '</button>' +
      '</div></td></tr>';
  }

  function findRow(id) {
    for (var i = 0; i < state.rows.length; i++) if (Number(state.rows[i].id) === Number(id)) return state.rows[i];
    return null;
  }

  function visibleRows() {
    return state.rows.filter(function (g) {
      if (!state.grp) return true;
      var ids = grpIds(g);
      if (state.grp === '__none') return ids.length === 0;
      return ids.indexOf(state.grp) >= 0;
    });
  }

  function renderPills(root) {
    var box = root.querySelector('#nyDevGrp');
    if (!box) return;
    var vals = [], seen = {};
    state.rows.forEach(function (g) {
      grpIds(g).forEach(function (id) { if (!seen[id]) { seen[id] = 1; vals.push(id); } });
    });
    vals.sort(function (a, b) { return Number(a) - Number(b); });
    var none = state.rows.filter(function (g) { return grpIds(g).length === 0; }).length;
    var html = '<button class="ny-pill' + (state.grp === '' ? ' on' : '') + '" data-ny="pick" data-k="">全部 (' + state.rows.length + ')</button>';
    if (none) html += '<button class="ny-pill' + (state.grp === '__none' ? ' on' : '') + '" data-ny="pick" data-k="__none">未分组 (' + none + ')</button>';
    vals.forEach(function (v) {
      var n = state.rows.filter(function (g) { return grpIds(g).indexOf(v) >= 0; }).length;
      html += '<button class="ny-pill' + (state.grp === v ? ' on' : '') + '" data-ny="pick" data-k="' + esc(v) + '">用户组 ' + esc(v) + ' (' + n + ')</button>';
    });
    box.innerHTML = html;
  }

  function renderBody(root) {
    var body = root.querySelector('#nyDevBody');
    var list = visibleRows();
    body.innerHTML = list.length ? list.map(rowHtml).join('') : '<tr><td colspan="11"><div class="empty-state">该分组下暂无设备组</div></td></tr>';
  }

  function load(root) {
    api('/admin/devices').then(function (d) {
      var list = (d && (d.list || d.groups)) || [];
      state.rows = list;
      window.__devGroups = list;
      renderPills(root);
      renderBody(root);
      var total = 0, online = 0;
      list.forEach(function (g) { total += Number(g.total || 0); online += Number(g.online || 0); });
      var sum = root.querySelector('#nyDevSum');
      if (sum) sum.textContent = '共 ' + list.length + ' 个设备组 · ' + total + ' 台节点 · ' + online + ' 台在线';
    }).catch(function (e) {
      var sum = root.querySelector('#nyDevSum');
      if (sum) sum.textContent = '加载失败：' + ((e && e.message) || '');
    });
  }

  function openManageGroups(root) {
    var vals = [], seen = {};
    state.rows.forEach(function (g) {
      grpIds(g).forEach(function (id) { if (!seen[id]) { seen[id] = 1; vals.push(id); } });
    });
    vals.sort(function (a, b) { return Number(a) - Number(b); });
    var none = state.rows.filter(function (g) { return grpIds(g).length === 0; });
    var rowsHtml = '';
    if (none.length) {
      rowsHtml += '<div class="ny-grp-item" data-ny="pick" data-k="__none"><span>未分组</span><span class="muted">' + none.length + ' 个设备组</span></div>';
    }
    vals.forEach(function (v) {
      var n = state.rows.filter(function (g) { return grpIds(g).indexOf(v) >= 0; }).length;
      rowsHtml += '<div class="ny-grp-item" data-ny="pick" data-k="' + esc(v) + '"><span>用户组 ' + esc(v) + '</span><span class="muted">' + n + ' 个设备组</span></div>';
    });
    var box = modal('管理分组', '<div class="muted" style="margin-bottom:8px">设备组的分组来自「用户组 ID」，点一行即可按该分组过滤列表。</div>' +
      '<div style="border:1px solid #f0f0f0;border-radius:6px;overflow:hidden">' + (rowsHtml || '<div class="ny-grp-item"><span>暂无分组</span></div>') + '</div>', [{ text: '关闭' }]);
    box.addEventListener('click', function (e) {
      var it = e.target.closest('[data-ny="pick"]');
      if (!it) return;
      state.grp = it.getAttribute('data-k');
      var ov = box.parentElement;
      if (ov && ov.classList.contains('ny-ov')) ov.remove();
      var grpBox = root.querySelector('#nyDevGrp');
      if (grpBox) grpBox.style.display = 'flex';
      renderPills(root);
      renderBody(root);
      var gb = root.querySelector('[data-ny="grp"]');
      if (gb) gb.classList.add('primary');
    });
  }

  function modal(title, bodyHtml, btns, wide) {
    var ov = document.createElement('div');
    ov.className = 'ny-ov';
    ov.innerHTML = '<div class="nyx-box' + (wide ? ' wide' : '') + '"><div class="nyx-hd"><b>' + esc(title) + '</b><span>×</span></div>' +
      '<div class="nyx-bd">' + bodyHtml + '</div><div class="nyx-ft"></div></div>';
    document.body.appendChild(ov);
    var box = ov.firstElementChild;
    var ft = box.querySelector('.nyx-ft');
    (btns || [{ text: '关闭' }]).forEach(function (b) {
      var el = document.createElement('button');
      el.className = 'btn' + (b.primary ? ' primary' : '');
      el.textContent = b.text;
      el.onclick = function () { var keep = b.onClick ? b.onClick(box) : false; if (!keep) ov.remove(); };
      ft.appendChild(el);
    });
    box.querySelector('.nyx-hd span').onclick = function () { ov.remove(); };
    return box;
  }

  function openAdv(g) {
    var box = modal(g.name + ' (#' + g.id + ')', '<textarea class="ny-json" spellcheck="false"></textarea>', [
      { text: '取消' },
      { text: '保存', primary: true, onClick: function (b) {
        var txt = b.querySelector('.ny-json').value, obj;
        try { obj = JSON.parse(txt); } catch (e) { toast('输入的JSON无效。'); return false; }
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { toast('输入的JSON无效。'); return false; }
        api('/admin/devices/groups/' + g.id + '/config', { method: 'PUT', body: { config: txt } })
          .then(function () {
            toast('更新成功');
            var ov = box.parentElement;
            if (ov && ov.classList.contains('ny-ov')) ov.remove();
            refresh();
          })
          .catch(function (e) { toast((e && e.message) || '保存失败'); });
        return false;
      } },
    ], true);
    box.querySelector('.ny-json').value = pretty(g.config);
  }

  function openAddr(g) {
    var list = String(g.connect_addr || '').split(/\r?\n/).filter(function (s) { return s.trim(); });
    modal('地址列表', '<div style="background:#f5f8ff;border:1px solid #d6e4ff;border-radius:6px;padding:8px 10px;margin-bottom:10px">共 ' +
      list.length + ' 个连接地址（仅前端展示用）</div><div class="ny-addr-line">' +
      list.map(function (s) { return '<div>' + esc(s.trim()) + '</div>'; }).join('') + '</div>', [{ text: '知道了' }]);
  }

  function installCmd(g) {
    return 'mkdir -p /opt/nyanlike-agent && curl -fsSL ' + location.origin + '/agent/agent.js -o /opt/nyanlike-agent/agent.js && ' +
      'cd /opt/nyanlike-agent && node agent.js --server ' + location.origin + ' --token ' + (g.token || '') + ' --interval 2';
  }

  function openDrop(anchor, g) {
    removeDrop();
    var d = document.createElement('div');
    d.className = 'ny-drop';
    d.innerHTML = '<div class="hd">' + esc(g.name) + ' (#' + g.id + ')</div>' +
      '<div class="mi" data-k="auto">复制在线安装命令 (自动探测线路)</div>' +
      '<div class="mi" data-k="main">复制在线安装命令 (海外主线路)</div>' +
      '<div class="mi" data-k="offline">离线部署</div>' +
      '<div class="mi" data-k="cfg">查看节点配置（调试用）</div>';
    document.body.appendChild(d);
    var r = anchor.getBoundingClientRect();
    d.style.left = Math.max(8, Math.min(r.left, window.innerWidth - d.offsetWidth - 8)) + 'px';
    d.style.top = (r.bottom + 4) + 'px';
    d.addEventListener('click', function (e) {
      var it = e.target.closest('.mi');
      if (!it) return;
      var k = it.getAttribute('data-k');
      removeDrop();
      if (k === 'cfg') { window.open('/api/v1/client/config_v2?token=' + encodeURIComponent(g.token || ''), '_blank'); return; }
      if (k === 'offline') { openOffline(g); return; }
      copyText(installCmd(g));
      toast('安装命令已复制');
    });
    setTimeout(function () { document.addEventListener('click', outside, true); }, 0);
    function outside(e) { if (!d.contains(e.target)) removeDrop(); }
    d.__outside = outside;
    curDrop = d;
  }
  var curDrop = null;
  function removeDrop() {
    if (curDrop && curDrop.__outside) document.removeEventListener('click', curDrop.__outside, true);
    if (curDrop) curDrop.remove();
    curDrop = null;
  }
  function openOffline(g) {
    var cmd = installCmd(g);
    var unit = '[Unit]\nDescription=NyanLike Agent\nAfter=network-online.target\n\n[Service]\nType=simple\n' +
      'ExecStart=/usr/bin/node /opt/nyanlike-agent/agent.js --server ' + location.origin + ' --token ' + (g.token || '') + ' --interval 2\n' +
      'Restart=always\n\n[Install]\nWantedBy=multi-user.target';
    modal('离线部署 · ' + g.name, '<div class="muted" style="margin-bottom:6px">方式一：前台运行（调试）</div>' +
      '<textarea class="ny-json" style="min-height:80px" readonly>' + esc(cmd) + '</textarea>' +
      '<div class="muted" style="margin:10px 0 6px">方式二：systemd 单位（自启）</div>' +
      '<textarea class="ny-json" style="min-height:200px" readonly>' + esc(unit) + '</textarea>', [
        { text: '复制命令', primary: true, onClick: function () { copyText(cmd); toast('已复制'); return false; } },
      ]);
  }

  function bindDrag(tbody) {
    tbody.addEventListener('mousedown', function (e) {
      var grip = e.target.closest('.ny-grip');
      if (!grip) return;
      var tr = grip.closest('tr');
      if (tr) { tr.draggable = true; tbody.__drag = tr; }
    });
    tbody.addEventListener('dragstart', function (e) {
      var tr = e.target.closest('tr');
      if (!tr || tr !== tbody.__drag) { e.preventDefault(); return; }
      tr.classList.add('drag');
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', tr.getAttribute('data-id')); } catch (err) {}
    });
    tbody.addEventListener('dragover', function (e) {
      if (!tbody.__drag) return;
      e.preventDefault();
      var tr = e.target.closest('tr');
      if (!tr || tr === tbody.__drag) return;
      Array.prototype.forEach.call(tbody.querySelectorAll('tr.over'), function (x) { x.classList.remove('over'); });
      tr.classList.add('over');
    });
    tbody.addEventListener('drop', function (e) {
      if (!tbody.__drag) return;
      e.preventDefault();
      var tr = e.target.closest('tr');
      if (tr && tr !== tbody.__drag) {
        var r = tr.getBoundingClientRect();
        tbody.insertBefore(tbody.__drag, (e.clientY - r.top) > r.height / 2 ? tr.nextSibling : tr);
      }
    });
    tbody.addEventListener('dragend', function () {
      var tr = tbody.__drag;
      if (!tr) return;
      tr.classList.remove('drag');
      tr.draggable = false;
      tbody.__drag = null;
      Array.prototype.forEach.call(tbody.querySelectorAll('tr.over'), function (x) { x.classList.remove('over'); });
      saveOrder(tbody);
    });
  }

  function saveOrder(tbody) {
    var ids = Array.prototype.map.call(tbody.querySelectorAll('tr[data-id]'), function (tr) { return Number(tr.getAttribute('data-id')); });
    var seq = Promise.resolve();
    ids.forEach(function (id, i) {
      var g = findRow(id);
      if (!g) return;
      if (Number(g.sort || 0) === i + 1) return;
      seq = seq.then(function () {
        return api('/admin/devices/groups/' + id + '/form', {
          method: 'PUT',
          body: {
            name: g.name, role: g.role, port_range: g.port_range, multiplier: g.multiplier,
            note: g.note || '', sort: i + 1, user_groups: g.user_groups || '',
            connect_addr: g.connect_addr || '', restrict_out: g.restrict_out || '',
            direct_policy: g.direct_policy || 'optional', udp_smart: g.udp_smart,
            hide_probe: g.hide_probe || 'none', config: g.config,
            allowed_in: g.allowed_in || '', down_sec: g.down_sec, fallback_group: g.fallback_group,
          },
        }).then(function () { g.sort = i + 1; });
      });
    });
    seq.then(function () { toast('排序已保存'); }).catch(function (e) { toast((e && e.message) || '排序保存失败'); });
  }

  function bind(root) {
    if (root.__bound) return;
    root.__bound = true;
    root.addEventListener('click', function (e) {
      var add = e.target.closest('[data-ny="add"]');
      if (add) {
        e.preventDefault(); e.stopPropagation();
        if (typeof window.openDeviceGroupModal === 'function') window.openDeviceGroupModal(null);
        else toast('编辑弹窗不可用');
        return;
      }
      var re = e.target.closest('[data-ny="reload"]');
      if (re) { e.preventDefault(); e.stopPropagation(); load(root); return; }
      var clr = e.target.closest('[data-ny="clear"]');
      if (clr) {
        e.preventDefault(); e.stopPropagation();
        if (!window.confirm('确定清空全部设备组的已用流量？该操作会把所有规则计费清零。')) return;
        api('/admin/clear-traffic', { method: 'POST', body: {} })
          .then(function (d) {
            toast('已清空 ' + ((d && d.cleared) || 0) + ' 条规则的流量');
            load(root);
          })
          .catch(function (err) { toast((err && err.message) || '清空失败'); });
        return;
      }
      var grpBtn = e.target.closest('[data-ny="grp"]');
      if (grpBtn) {
        e.preventDefault(); e.stopPropagation();
        var gb = root.querySelector('#nyDevGrp');
        if (!gb) return;
        if (gb.style.display === 'none') {
          gb.style.display = 'flex';
          renderPills(root);
          grpBtn.classList.add('primary');
        } else {
          gb.style.display = 'none';
          state.grp = '';
          renderBody(root);
          grpBtn.classList.remove('primary');
        }
        return;
      }
      var mg = e.target.closest('[data-ny="manage"]');
      if (mg) { e.preventDefault(); e.stopPropagation(); openManageGroups(root); return; }
      var pick = e.target.closest('[data-ny="pick"]');
      if (pick) {
        e.preventDefault(); e.stopPropagation();
        state.grp = pick.getAttribute('data-k') || '';
        renderPills(root);
        renderBody(root);
        return;
      }
      var t = e.target.closest('[data-ny]');
      if (!t) return;
      var act = t.getAttribute('data-ny');
      var id = t.getAttribute('data-id');
      var g = id ? findRow(id) : null;
      e.preventDefault();
      e.stopPropagation();
      if (act === 'drop' && g) { openDrop(t, g); return; }
      if (act === 'addr' && g) { openAddr(g); return; }
      if (act === 'adv' && g) { openAdv(g); return; }
      if (act === 'edit' && g) {
        if (typeof window.openDeviceGroupModal === 'function') window.openDeviceGroupModal(g);
        else toast('编辑弹窗不可用');
        return;
      }
      if (act === 'token' && g) {
        if (!window.confirm('确定重置「' + g.name + '」的 token？')) return;
        api('/admin/devices/groups/' + g.id + '/token', { method: 'POST', body: {} })
          .then(function () { toast('token 已重置'); load(root); })
          .catch(function (err) { toast((err && err.message) || '操作失败'); });
        return;
      }
      if (act === 'del' && g) {
        if (!window.confirm('确定删除设备组「' + g.name + '」？')) return;
        api('/admin/devices/groups/' + g.id, { method: 'DELETE' })
          .then(function () { toast('已删除'); load(root); })
          .catch(function (err) { toast((err && err.message) || '删除失败'); });
      }
    }, true);
    bindDrag(root.querySelector('#nyDevBody'));
  }

  function refresh() {
    var view = document.getElementById('view');
    var root = view && view.querySelector('.ny-dev-root');
    if (root) { load(root); return; }
    takeover(true);
  }

  function isDev() { return /^#\/?admin\/devices/.test(location.hash || ''); }
  var mounting = false;
  function takeover(force) {
    var view = document.getElementById('view');
    if (!view) return;
    if (!isDev()) return;
    var mine = view.querySelector('.ny-dev-root');
    if (!force && mine && mine.__v === V) return;
    if (mounting) return;
    mounting = true;
    try {
      view.innerHTML = '';
      var root = document.createElement('div');
      root.className = 'ny-dev-root';
      root.__v = V;
      root.innerHTML = pageHtml();
      view.appendChild(root);
      bind(root);
      load(root);
    } finally {
      mounting = false;
    }
  }
  var pending = null;
  var mo = new MutationObserver(function () {
    if (pending) return;
    pending = setTimeout(function () { pending = null; try { takeover(false); } catch (e) {} }, 20);
  });
  function boot() {
    var view = document.getElementById('view');
    if (view) mo.observe(view, { childList: true });
    window.addEventListener('hashchange', function () { setTimeout(function () { takeover(true); }, 30); });
    takeover(true);
    setInterval(function () { try { if (isDev()) takeover(false); } catch (e) {} }, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
