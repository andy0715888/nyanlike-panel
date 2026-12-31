/* ============================================================
   NyanLike 隧道 UI 补丁（设备组：协议 / 隧道端口 / 隧道 SNI）
   不改 pages-v3.js 主体，只在编辑弹窗里追加字段，并在提交时合并进 body。
   ============================================================ */
(function () {
  'use strict';

  if (window.__nyTunnelUI) return;
  window.__nyTunnelUI = true;

  var PROTO_OPTS = [
    ['none', 'none（裸中转 / 直连）'],
    ['tls', 'tls（TLS 隧道，带 SNI）'],
    ['tls_simple', 'tls_simple（TLS 隧道，无 SNI）'],
    ['ws', 'ws（WebSocket 隧道）'],
    ['http', 'http（HTTP CONNECT 隧道）'],
  ];

  var curGroup = null;

  function escAttr(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  function protoSelect(val) {
    var cur = String(val || 'none');
    return PROTO_OPTS.map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('');
  }

  function inject() {
    var form = document.getElementById('modalForm');
    if (!form || form.querySelector('[name="tunnel_protocol"]')) return;
    var g = curGroup || {};
    var box = document.createElement('div');
    box.className = 'ny-tunnel-fields';
    box.innerHTML =
      '<div class="row"><label>协议 <i class="q" title="出口承载体：tls / tls_simple / ws / http。none = 老式裸中转（不加密）。入口规则会按此协议封装到出口。">?</i></label>' +
      '<div class="ctrl"><select class="input" name="tunnel_protocol">' + protoSelect(g.protocol) + '</select></div></div>' +
      '<div class="field"><label>隧道端口 <i class="q" title="出口节点监听端口；留 0 用默认：tls 8443 / ws 8080 / http 8081">?</i></label>' +
      '<input class="input" name="tunnel_port" value="' + escAttr(g.tunnel_port || 0) + '" /></div>' +
      '<div class="field"><label>隧道 SNI <i class="q" title="tls 隧道握手使用的 SNI（伪装域名），留空用出口 IP">?</i></label>' +
      '<input class="input" name="tunnel_sni" value="' + escAttr(g.tunnel_sni || '') + '" /></div>';
    var last = form.lastElementChild;
    if (last) form.insertBefore(box, last);
    else form.appendChild(box);
  }

  /* 1) 记录当前编辑的是哪个设备组，并在弹窗渲染后插字段 */
  function wrapOpen() {
    if (!window.openDeviceGroupModal || window.openDeviceGroupModal.__wrapped) return;
    var orig = window.openDeviceGroupModal;
    var wrapped = function (g) {
      curGroup = g || null;
      var r = orig.apply(this, arguments);
      try { inject(); } catch (e) { console.warn('[tunnel-ui]', e); }
      return r;
    };
    wrapped.__wrapped = true;
    window.openDeviceGroupModal = wrapped;
  }

  /* 2) 提交时把三个字段并进 body（pages-v3 的 onOk 只读它认识的字段） */
  function wrapApi() {
    if (!window.api || window.api.__tunnelWrapped) return;
    var orig = window.api;
    var wrapped = function (url, opt) {
      try {
        if (typeof url === 'string' && /\/admin\/devices\/groups\/(create|\d+\/form)/.test(url) && opt && opt.body && typeof opt.body === 'object') {
          var form = document.getElementById('modalForm');
          var p = form && form.querySelector('[name="tunnel_protocol"]');
          if (p) {
            opt.body.protocol = p.value || 'none';
            var tp = form.querySelector('[name="tunnel_port"]');
            opt.body.tunnel_port = Number((tp && tp.value) || 0) || 0;
            var sni = form.querySelector('[name="tunnel_sni"]');
            opt.body.tunnel_sni = ((sni && sni.value) || '').trim();
          }
        }
      } catch (e) { console.warn('[tunnel-ui]', e); }
      return orig.apply(this, arguments);
    };
    wrapped.__tunnelWrapped = true;
    window.api = wrapped;
  }

  function boot() {
    wrapOpen();
    wrapApi();
    /* 页面首次渲染可能晚于本脚本 */
    setTimeout(function () { wrapOpen(); wrapApi(); }, 300);
    setTimeout(function () { wrapOpen(); wrapApi(); }, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
