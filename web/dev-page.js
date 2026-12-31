/* ============================================================
   设备管理页（nyaa 同款）
   列：☑ 排序 名称 用户组ID 类型 连接地址 倍率 在线设备 备注 操作(5)
   操作：对接▾ / 重置 token / 编辑 / 高级编辑 / 删除
   ============================================================ */
(function () {
  'use strict';
  if (window.__nyDevPage) return;
  window.__nyDevPage = true;

  var ICON = {
    key: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="3.5"/><path d="M10.2 12.8 20 3"/><path d="M17 6l3 3"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M1 14h6M9 8h6M17 16h6"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
  };

  var TYPE_LABEL = { in: '入口', in_optional: '入口（可选）', in_force: '入口（强制）', out: '出口', chain: '链式出口', monitor: '探针' };

  var CSS = '<style id="nm-dev-css">' +
    '.nm-dev{display:flex;flex-direction:column;gap:12px}' +
    '.nm-dev-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
    '.nm-tb-wrap{overflow-x:auto;border:1px solid #eef0f3;border-radius:8px;background:#fff}' +
    '.nm-tb{width:100%;min-width:1130px;table-layout:fixed;border-collapse:separate;border-spacing:0;font-size:13px}' +
    '.nm-tb th{background:#fafafa;color:#1f2329;font-weight:500;text-align:left;padding:12px 10px;border-bottom:1px solid #f0f0f0;white-space:nowrap}' +
    '.nm-tb td{padding:9px 10px;border-bottom:1px solid #f5f5f5;vertical-align:middle;color:#1f2329}' +
    '.nm-tb tbody tr:hover td{background:#fafcff}' +
    '.nm-tb th:last-child,.nm-tb td:last-child{position:sticky;right:0;background:#fff;box-shadow:-8px 0 10px -10px rgba(0,0,0,.35)}' +
    '.nm-tb tbody tr:hover td:last-child{background:#fafcff}' +
    '.nm-grip{width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;color:#98a2b3;cursor:grab;border-radius:4px}' +
    '.nm-grip:hover{background:#f2f3f5;color:#5c6676}' +
    '.nm-grip svg{display:block}' +
    '.nm-tb tr.drag{opacity:.45}' +
    '.nm-tb tr.over td{border-top:2px solid #1677ff}' +
    '.nm-act{display:flex;align-items:center;gap:2px}' +
    '.nm-ico{width:28px;height:28px;border:0;background:transparent;border-radius:6px;color:#5c6676;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}' +
    '.nm-ico:hover{background:#f2f3f5;color:#1677ff}' +
    '.nm-ico.del:hover{background:#fff1f0;color:#e02424}' +
    '.nm-dropbtn{height:28px;padding:0 9px;border-radius:6px;border:1px solid #e5e6eb;background:#fff;color:#1f2329;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}' +
    '.nm-dropbtn:hover{border-color:#1677ff;color:#1677ff}' +
    '.nm-drop{position:fixed;z-index:3200;background:#fff;border-radius:8px;box-shadow:0 8px 28px rgba(0,0,0,.16);padding:4px;min-width:220px}' +
    '.nm-drop .hd{padding:6px 10px;font-size:12px;color:#8a919f;border-bottom:1px solid #f2f3f5;margin-bottom:4px;white-space:nowrap}' +
    '.nm-drop .mi{padding:8px 10px;font-size:13px;border-radius:6px;cursor:pointer;white-space:nowrap}' +
    '.nm-drop .mi:hover{background:#f2f7ff;color:#1677ff}' +
    '.nm-addr{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}' +
    '.nm-addr-btn{border:0;background:transparent;color:#1677ff;cursor:pointer;font-size:12px;padding:0 2px}' +
    '.nm-json{width:100%;min-height:340px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.6;border:1px solid #e5e6eb;border-radius:6px;padding:10px;resize:vertical;background:#fbfcfd;color:#1f2329}' +
    '.nm-json:focus{outline:0;border-color:#1677ff;background:#fff}' +
    '.nm-sec{font-size:12px;color:#8a919f;margin:12px 0 4px;border-top:1px dashed #eef0f3;padding-top:10px}' +
    '.nm-on{color:#00b42a;font-weight:500}' +
    '.nm-off{color:#98a2b3}' +
    '</style>';

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function prettyJson(v) {
    if (v == null || v === '') return '{}';
    if (typeof v === 'string') {
      var t = v.trim();
      if (!t) return '{}';
      try { return JSON.stringify(JSON.parse(t), null, 2); } catch (e) { return t; }
    }
    try { return JSON.stringify(v, null, 2); } catch (e) { return '{}'; }
  }

  function roleOfType(t) {
    if (t === 'chain') return 'chain';
    if (t === 'out') return 'out';
    if (t === 'monitor') return 'monitor';
    return 'in';
  }

  /* ---------- 对接下拉（nyaa 同款 4 项） ---------- */
  function openDrop(anchor, g) {
    closeDrop();
    var d = document.createElement('div');
    d.className = 'nm-drop';
    var cmdOversea = 'curl -fsSL ' + location.origin + '/agent/agent.js -o /opt/nyanlike-agent/agent.js';
    d.innerHTML = '<div class="hd">' + esc(g.name) + ' (#' + esc(g.id) + ')</div>' +
      '<div class="mi" data-k="auto">复制在线安装命令 (自动探测线路)</div>' +
      '<div class="mi" data-k="main">复制在线安装命令 (海外主线路)</div>' +
      '<div class="mi" data-k="offline">离线部署</div>' +
      '<div class="mi" data-k="cfg">查看节点配置（调试用）</div>';
    document.body.appendChild(d);
    var r = anchor.getBoundingClientRect();
    var w = d.offsetWidth;
    d.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
    d.style.top = (r.bottom + 4) + 'px';
    d.addEventListener('click', function (ev) {
      var it = ev.target.closest('.mi');
      if (!it) return;
      var k = it.getAttribute('data-k');
      closeDrop();
      if (k === 'cfg') {
        window.open('/api/v1/client/config_v2?token=' + encodeURIComponent(g.token || ''), '_blank');
        return;
      }
      if (k === 'offline') {
        openOffline(g, cmdOversea);
        return;
      }
      var server = '--server ' + location.origin;
      var cmd = 'mkdir -p /opt/nyanlike-agent && ' + cmdOversea + ' && cd /opt/nyanlike-agent && ' +
        'node agent.js ' + server + ' --token ' + (g.token || '') + ' --interval 2';
      copyText(cmd, '安装命令已复制');
    });
    setTimeout(function () { document.addEventListener('click', outside, true); }, 0);
    function outside(e) { if (!d.contains(e.target)) closeDrop(); }
    d.__outside = outside;
  }

  var curDrop = null;
  function closeDrop() {
    if (!curDrop) return;
    document.removeEventListener('click', curDrop.__outside, true);
    curDrop.remove();
    curDrop = null;
  }

  function openOffline(g, cmdOversea) {
    var cmd = 'mkdir -p /opt/nyanlike-agent && ' + cmdOversea + ' && cd /opt/nyanlike-agent && ' +
      'node agent.js --server ' + location.origin + ' --token ' + (g.token || '') + ' --interval 2';
    modal('离线部署 · ' + g.name, '<div class="nm-sec" style="border:0;margin-top:0">方式一：直接在前台运行（调试）</div>' +
      '<textarea class="nm-json" style="min-height:90px" readonly>' + esc(cmd) + '</textarea>' +
      '<div class="nm-sec">方式二：写 systemd 单位（自启）</div>' +
      '<textarea class="nm-json" style="min-height:200px" readonly>' + esc(
        '[Unit]\nDescription=NyanLike Agent\nAfter=network-online.target\n\n[Service]\nType=simple\n' +
        'ExecStart=/usr/bin/node /opt/nyanlike-agent/agent.js --server ' + location.origin + ' --token ' + (g.token || '') + ' --interval 2\n' +
        'Restart=always\n\n[Install]\nWantedBy=multi-user.target') + '</textarea>', [
        { text: '复制命令', primary: true, onClick: function (c) { copyText(cmd, '已复制安装命令'); return false; } },
      ]);
  }

  function copyText(txt, msg) {
    var done = function () { toast(msg || '已复制'); };
    if (window.naCopyText) { window.naCopyText(txt); done(); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(txt).then(done).catch(function () { fallback(); });
      return;
    }
    fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove();
      done();
    }
  }

  /* ---------- 弹窗（居中） ---------- */
  function modal(title, bodyHtml, btns, opts) {
    var wrap = document.getElementById('modalWrap');
    if (!wrap) return null;
    wrap.classList.add('open');
    wrap.innerHTML = '<div class="modal" style="max-width:760px">' +
      '<div class="modal-hd"><span class="modal-title">' + esc(title) + '</span><span class="modal-x">×</span></div>' +
      '<div class="modal-bd">' + bodyHtml + '</div>' +
      '<div class="modal-ft"></div></div>';
    var box = wrap.firstElementChild;
    if (opts && opts.wide) box.style.maxWidth = '920px';
    var ft = box.querySelector('.modal-ft');
    (btns || [{ text: '关闭' }]).forEach(function (b) {
      var el = document.createElement('button');
      el.className = 'btn' + (b.primary ? ' primary' : '');
      el.textContent = b.text;
      el.addEventListener('click', function () {
        var keep = b.onClick ? b.onClick(box) : false;
        if (keep !== false) closeModal();
      });
      ft.appendChild(el);
    });
    box.querySelector('.modal-x').addEventListener('click', closeModal);
    return box;
  }

  function closeModal() {
    var wrap = document.getElementById('modalWrap');
    if (!wrap) return;
    wrap.classList.remove('open');
    wrap.innerHTML = '';
  }

  function toast(msg, type) {
    if (window.toast) { window.toast(msg, type); return; }
    var box = document.getElementById('toasts');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' error' : '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 2200);
  }

  /* ---------- 高级编辑（config JSON） ---------- */
  function openAdv(g) {
    var box = modal(g.name, '<textarea class="nm-json" spellcheck="false"></textarea>', [
      { text: '取消' },
      {
        text: '保存', primary: true, onClick: function (b) {
          var txt = b.querySelector('.nm-json').value;
          var obj;
          try { obj = JSON.parse(txt); } catch (e) { toast('输入的JSON无效。', 'error'); return false; }
          if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { toast('输入的JSON无效。', 'error'); return false; }
          api('/admin/devices/groups/' + g.id + '/config', { method: 'PUT', body: { config: txt } })
            .then(function () { closeModal(); toast('更新成功'); render(); })
            .catch(function (e) { toast((e && e.message) || '保存失败', 'error'); });
          return false;
        },
      },
    ], { wide: true });
    if (box) box.querySelector('.nm-json').value = prettyJson(g.config);
  }

  /* ---------- 编辑设备组（字段与 nyaa 一致） ---------- */
  function openEdit(g) {
    var edit = !!g;
    var cur = g || {};
    var type = cur.role || 'in';
    var typeVal = type === 'chain' ? 'chain' : (type === 'out' ? 'out' : (type === 'monitor' ? 'monitor' : 'in'));
    var html = '';
    html += field('名称', '<input class="input" name="name" value="' + esc(cur.name || '') + '" />');
    html += field('用户组 ID', '<input class="input" name="user_groups" value="' + esc(cur.user_groups || '') + '" placeholder="留空表示所有用户" />');
    html += field('倍率', '<input class="input" name="multiplier" type="number" step="0.01" min="0" value="' + esc(cur.multiplier == null ? 1 : cur.multiplier) + '" style="width:140px" /> <span class="nm-off">x</span>');
    html += field('类型', '<select class="input" name="type"' + (edit ? ' disabled' : '') + '>' +
      ['in', 'in_optional', 'in_force', 'out', 'chain', 'monitor'].map(function (t) {
        return '<option value="' + t + '"' + (t === typeVal ? ' selected' : '') + '>' + TYPE_LABEL[t] + ' · ' + t + '</option>';
      }).join('') + '</select>');
    /* inbound */
    html += '<div class="vis-inbound">';
    html += field('限制出口', '<input class="input" name="restrict_out" value="' + esc(cur.restrict_out || '') + '" placeholder="留空不限制；多个用逗号" />');
    html += field('连接地址', '<textarea class="input" name="connect_addr" style="min-height:74px" placeholder="仅前端显示，无其他作用；格式任意，一行一个">' + esc(cur.connect_addr || '') + '</textarea>');
    html += field('端口范围', '<input class="input" name="port_range" value="' + esc(cur.port_range || '') + '" placeholder="2000-65535" />');
    html += field('直接转发', '<input class="input" name="direct" value="' + (cur.direct_policy === 'always' ? '是' : '否') + '" readonly style="width:120px" />');
    html += field('入口直出策略', '<select class="input" name="direct_policy">' +
      [['optional', '可选（auto）'], ['always', '总是直出'], ['never', '禁止直出']].map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === (cur.direct_policy || 'optional') ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select>');
    html += field('UDP 智能绑定 (源进源出)', '<label class="nm-sw"><input type="checkbox" name="udp_smart"' + (cur.udp_smart === 0 ? '' : ' checked') + ' /> <span></span></label>');
    html += '</div>';
    /* outbound */
    html += '<div class="vis-outbound">';
    html += field('限制入口', '<input class="input" name="allowed_in" value="' + esc(cur.allowed_in || '') + '" placeholder="留空不限制；多个用逗号" />');
    html += field('负载下线', '<input class="input" name="down_sec" type="number" min="20" value="' + esc(cur.down_sec == null ? 60 : cur.down_sec) + '" style="width:120px" /> <span class="nm-off">秒</span>');
    html += field('故障转移组', '<select class="input" name="fallback_group"><option value="0">无</option>' +
      (window.__devGroups || []).filter(function (x) { return x.role === 'out' && x.id !== cur.id; }).map(function (x) {
        return '<option value="' + x.id + '"' + (Number(cur.fallback_group) === Number(x.id) ? ' selected' : '') + '>' + esc(x.name) + ' (#' + x.id + ')</option>';
      }).join('') + '</select>');
    html += '</div>';
    /* 探针 */
    html += field('在探针中隐藏', '<select class="input" name="hide_probe">' +
      [['none', '不隐藏'], ['admin', '对管理员隐藏'], ['all', '全部隐藏']].map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === (cur.hide_probe || 'none') ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select>');
    html += field('备注 (仅管理员可见)', '<textarea class="input" name="note" style="min-height:60px">' + esc(cur.note || '') + '</textarea>');

    var box = modal((edit ? '编辑设备组 ' : '添加设备组 ') + (edit ? (cur.name + ' (#' + cur.id + ')') : ''), html, [
      { text: '取消' },
      {
        text: '确定', primary: true, onClick: function (b) {
          var v = {};
          b.querySelectorAll('[name]').forEach(function (el) {
            v[el.getAttribute('name')] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value;
          });
          v.role = edit ? (cur.role || 'in') : roleOfType(v.type);
          v.multiplier = Number(v.multiplier || 1);
          v.down_sec = Number(v.down_sec || 60);
          v.fallback_group = Number(v.fallback_group || 0);
          v.sort = edit ? (cur.sort || 0) : 999;
          if (edit) {
            api('/admin/devices/groups/' + cur.id + '/form', { method: 'PUT', body: v })
              .then(function () { closeModal(); toast('更新成功'); render(); })
              .catch(function (e) { toast((e && e.message) || '保存失败', 'error'); });
          } else {
            api('/admin/devices/groups/create', { method: 'POST', body: v })
              .then(function () { closeModal(); toast('添加成功'); render(); })
              .catch(function (e) { toast((e && e.message) || '添加失败', 'error'); });
          }
          return false;
        },
      },
    ], { wide: true });

    if (!box) return;
    function applyType() {
      var t = (box.querySelector('[name=type]') || {}).value || 'in';
      box.querySelectorAll('.vis-inbound').forEach(function (e) { e.style.display = (t === 'in' || t === 'in_optional' || t === 'in_force') ? '' : 'none'; });
      box.querySelectorAll('.vis-outbound').forEach(function (e) { e.style.display = (t === 'out') ? '' : 'none'; });
    }
    var sel = box.querySelector('[name=type]');
    if (sel) sel.addEventListener('change', applyType);
    applyType();
    window.__devGroupModal = { id: cur.id, role: cur.role || 'in', protocol: cur.protocol, tunnel_port: cur.tunnel_port, tunnel_sni: cur.tunnel_sni };
    /* 出口组：补上协议 / 隧道端口 / 隧道 SNI（tls / ws 隧道转发） */
    if (edit && (cur.role === 'out' || cur.role === 'chain')) {
      var extra = document.createElement('div');
      extra.className = 'vis-outbound';
      extra.innerHTML = field('协议', '<select class="input" name="protocol">' +
        [['none', 'none（裸中转 / 直连）'], ['tls', 'tls（TLS 隧道）'], ['tls_simple', 'tls_simple（TLS 无 SNI）'], ['ws', 'ws（WebSocket）'], ['http', 'http（CONNECT）']].map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === (cur.protocol || 'none') ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select>') +
        field('隧道端口', '<input class="input" name="tunnel_port" type="number" value="' + esc(cur.tunnel_port || 0) + '" style="width:140px" />') +
        field('隧道 SNI', '<input class="input" name="tunnel_sni" value="' + esc(cur.tunnel_sni || '') + '" />');
      var anchorNote = box.querySelector('.modal-bd');
      if (anchorNote) anchorNote.appendChild(extra);
      var t2 = box.querySelector('[name=type]');
      if (t2) t2.addEventListener('change', function () {
        extra.style.display = (t2.value === 'out') ? '' : 'none';
      });
    }
    var okBtn = box.querySelector('.modal-ft .btn.primary');
    if (okBtn) okBtn.__gid = cur.id;
  }

  function field(label, ctrl) {
    return '<div class="field" style="margin-bottom:10px"><label style="display:block;margin-bottom:4px;color:#1f2329">' + label + '</label>' + ctrl + '</div>';
  }

  /* ---------- 页面 ---------- */
  var rows = [];
  var dragId = null;

  function render() {
    var view = document.getElementById('view');
    if (!view) return;
    view.innerHTML = CSS + '<div class="nm-dev">' +
      '<div style="display:flex;align-items:center;gap:10px"><button class="btn primary" id="nmAdd">添加设备组</button>' +
      '<span class="nm-off" id="nmSum">加载中…</span></div>' +
      '<div class="nm-tb-wrap"><table class="nm-tb"><colgroup>' +
      '<col style="width:44px" /><col style="width:36px" /><col style="width:19%" /><col style="width:7%" />' +
      '<col style="width:9%" /><col style="width:18%" /><col style="width:5%" /><col style="width:6%" />' +
      '<col style="width:8%" /><col style="width:224px" /></colgroup>' +
      '<thead><tr><th><input type="checkbox" id="nmAll" /></th><th></th><th>名称</th><th>用户组 ID</th><th>类型</th>' +
      '<th>连接地址</th><th>倍率</th><th>在线设备</th><th>备注</th><th>操作</th></tr></thead><tbody id="nmBody"></tbody></table></div></div>';

    document.getElementById('nmAdd').addEventListener('click', function () { openEdit(null); });
    var tbody = document.getElementById('nmBody');
    tbody.addEventListener('click', onBodyClick);
    bindDrag(tbody);
    load();
  }

  function load() {
    api('/admin/devices').then(function (d) {
      rows = (d && (d.groups || d.list)) || d || [];
      if (!Array.isArray(rows)) rows = [];
      window.__devGroups = rows;
      var online = 0;
      var total = 0;
      var html = rows.map(function (g) {
        total += Number(g.total || 0);
        online += Number(g.online || 0);
        var addrs = String(g.connect_addr || '').split(/\r?\n/).filter(function (s) { return s.trim(); });
        var addrHtml = addrs.length ? '<span class="nm-addr">' + esc(addrs[0]) + '</span>' +
          (addrs.length > 1 ? ' <button class="nm-addr-btn" data-cfg="' + g.id + '">' + addrs.length + ' 个地址</button>' : '') : '<span class="nm-off">-</span>';
        return '<tr data-id="' + g.id + '">' +
          '<td><input type="checkbox" class="nm-ck" value="' + g.id + '" /></td>' +
          '<td><span class="nm-grip" title="按住拖动排序">' +
          '<svg viewBox="0 0 8 14" width="8" height="14" fill="currentColor"><circle cx="2" cy="2" r="1.1"/><circle cx="6" cy="2" r="1.1"/><circle cx="2" cy="7" r="1.1"/><circle cx="6" cy="7" r="1.1"/><circle cx="2" cy="12" r="1.1"/><circle cx="6" cy="12" r="1.1"/></svg></span></td>' +
          '<td><strong>' + esc(g.name || '') + '</strong></td>' +
          '<td>' + esc(g.user_groups || '') + '</td>' +
          '<td>' + esc(TYPE_LABEL[g.role] || g.role || '') + '</td>' +
          '<td>' + addrHtml + '</td>' +
          '<td>' + esc(g.multiplier == null ? 1 : g.multiplier) + 'x</td>' +
          '<td>' + (Number(g.online || 0) > 0 ? '<span class="nm-on">' + g.online + '</span>' : '<span class="nm-off">0</span>') + ' / ' + Number(g.total || 0) + '</td>' +
          '<td><span class="nm-addr" title="' + esc(g.note || '') + '">' + esc(g.note || '') + '</span></td>' +
          '<td><div class="nm-act">' +
          '<button class="nm-dropbtn" data-drop="' + g.id + '">对接 <span style="font-size:9px">▾</span></button>' +
          '<button class="nm-ico" data-act="token" title="重置 token">' + ICON.key + '</button>' +
          '<button class="nm-ico" data-act="edit" title="编辑">' + ICON.edit + '</button>' +
          '<button class="nm-ico" data-act="adv" title="高级编辑">' + ICON.sliders + '</button>' +
          '<button class="nm-ico del" data-act="del" title="删除">' + ICON.trash + '</button>' +
          '</div></td></tr>';
      }).join('');
      tbody.innerHTML = html || '<tr><td colspan="10" style="text-align:center;color:#98a2b3;padding:30px">暂无设备组</td></tr>';
      var sum = document.getElementById('nmSum');
      if (sum) sum.textContent = '共 ' + rows.length + ' 个设备组，' + total + ' 台节点，' + online + ' 台在线';
    }).catch(function (e) {
      var sum = document.getElementById('nmSum');
      if (sum) sum.textContent = '加载失败：' + ((e && e.message) || '');
    });
  }

  function onBodyClick(ev) {
    var tr = ev.target.closest('tr[data-id]');
    if (!tr) return;
    var id = Number(tr.getAttribute('data-id'));
    var g = rows.filter(function (x) { return Number(x.id) === id; })[0];
    if (!g) return;
    var drop = ev.target.closest('[data-drop]');
    if (drop) { openDrop(drop, g); return; }
    var addr = ev.target.closest('[data-cfg]');
    if (addr) { openAddr(g); return; }
    var btn = ev.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.getAttribute('data-act');
    if (act === 'edit') { openEdit(g); return; }
    if (act === 'adv') { openAdv(g); return; }
    if (act === 'token') {
      api('/admin/devices/groups/' + id + '/token', { method: 'POST', body: {} })
        .then(function () { toast('token 已重置'); load(); })
        .catch(function (e) { toast((e && e.message) || '操作失败', 'error'); });
      return;
    }
    if (act === 'del') {
      if (!window.confirm('确定删除设备组「' + g.name + '」？')) return;
      api('/admin/devices/groups/' + id, { method: 'DELETE' })
        .then(function () { toast('已删除'); load(); })
        .catch(function (e) { toast((e && e.message) || '删除失败', 'error'); });
    }
  }

  function openAddr(g) {
    var list = String(g.connect_addr || '').split(/\r?\n/).filter(function (s) { return s.trim(); });
    modal('地址列表', '<div style="background:#f5f8ff;border:1px solid #d6e4ff;border-radius:6px;padding:8px 10px;margin-bottom:10px;color:#1f2329">' +
      '共 ' + list.length + ' 个连接地址（仅前端显示，按行展示）</div>' +
      '<div style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;line-height:1.9">' +
      list.map(function (s) { return '<div>' + esc(s.trim()) + '</div>'; }).join('') + '</div>', [{ text: '知道了' }]);
  }

  /* ---------- 拖动排序 ---------- */
  function bindDrag(tbody) {
    tbody.addEventListener('mousedown', function (ev) {
      var grip = ev.target.closest('.nm-grip');
      if (!grip) return;
      var tr = grip.closest('tr');
      if (!tr) return;
      tr.draggable = true;
      dragId = tr; 
    });
    tbody.addEventListener('dragstart', function (ev) {
      var tr = ev.target.closest('tr');
      if (!tr || tr !== dragId) { ev.preventDefault(); return; }
      tr.classList.add('drag');
      try { ev.dataTransfer.setData('text/plain', tr.getAttribute('data-id')); ev.dataTransfer.effectAllowed = 'move'; } catch (e) {}
    });
    tbody.addEventListener('dragover', function (ev) {
      if (!dragId) return;
      ev.preventDefault();
      var tr = ev.target.closest('tr');
      if (!tr || tr === dragId) return;
      tbody.querySelectorAll('tr.over').forEach(function (x) { x.classList.remove('over'); });
      tr.classList.add('over');
    });
    tbody.addEventListener('drop', function (ev) {
      if (!dragId) return;
      ev.preventDefault();
      var tr = ev.target.closest('tr');
      if (tr && tr !== dragId) {
        var r = tr.getBoundingClientRect();
        var after = (ev.clientY - r.top) > r.height / 2;
        tbody.insertBefore(dragId, after ? tr.nextSibling : tr);
      }
    });
    tbody.addEventListener('dragend', function () {
      if (!dragId) return;
      dragId.classList.remove('drag');
      dragId.draggable = false;
      dragId = null;
      tbody.querySelectorAll('tr.over').forEach(function (x) { x.classList.remove('over'); });
      saveOrder(tbody);
    });
  }

  function saveOrder(tbody) {
    var ids = Array.prototype.map.call(tbody.querySelectorAll('tr[data-id]'), function (tr) {
      return Number(tr.getAttribute('data-id'));
    });
    var seq = Promise.resolve();
    ids.forEach(function (id, i) {
      var g = rows.filter(function (x) { return Number(x.id) === id; })[0];
      if (!g || Number(g.sort) === i + 1) return;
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
    seq.then(function () { toast('排序已保存'); }).catch(function (e) { toast((e && e.message) || '排序保存失败', 'error'); });
  }

  window.pageDevices = function () {
    closeDrop();
    render();
    return '';
  };
  window.openDeviceGroupModal = openEdit;
})();
