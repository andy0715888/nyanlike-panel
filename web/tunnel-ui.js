/* ============================================================
   NyanLike 隧道 UI（设备组：协议 / 隧道端口 / 隧道 SNI）
   不改 pages-v3.js 主体：弹窗里追加字段，保存后单独 PUT 隧道参数。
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

  function fill(vals) {
    var form = document.getElementById('modalForm');
    if (!form || !vals) return;
    var p = form.querySelector('[name="tunnel_protocol"]');
    var tp = form.querySelector('[name="tunnel_port"]');
    var sni = form.querySelector('[name="tunnel_sni"]');
    if (p) p.value = String(vals.protocol || 'none');
    if (tp) tp.value = Number(vals.tunnel_port || 0) || 0;
    if (sni) sni.value = String(vals.tunnel_sni || '');
  }

  function inject() {
    var form = document.getElementById('modalForm');
    if (!form || form.querySelector('[name="tunnel_protocol"]')) return;
    var g = curGroup || {};
    /* 协议/隧道端口/SNI 是出口（含链式出口）字段，入口组不显示，避免与 nyaa 入口弹窗字段不一致 */
    if (g.role && g.role !== 'out' && g.role !== 'chain') return;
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

  function readFields() {
    var form = document.getElementById('modalForm');
    if (!form) return null;
    var p = form.querySelector('[name="tunnel_protocol"]');
    if (!p) return null;
    var tp = form.querySelector('[name="tunnel_port"]');
    var sni = form.querySelector('[name="tunnel_sni"]');
    return {
      protocol: p.value || 'none',
      tunnel_port: Number((tp && tp.value) || 0) || 0,
      tunnel_sni: ((sni && sni.value) || '').trim(),
    };
  }

  /* 1) 打开弹窗后插字段；编辑已有设备组时拉一次现有隧道参数 */
  function wrapOpen() {
    if (!window.openDeviceGroupModal || window.openDeviceGroupModal.__wrapped) return;
    var orig = window.openDeviceGroupModal;
    var wrapped = function (g) {
      curGroup = g || null;
      var r = orig.apply(this, arguments);
      try {
        inject();
        if (g && g.id && window.api) {
          window.api('/admin/devices/groups/' + g.id + '/tunnel').then(function (v) {
            fill(v || {});
          }).catch(function () {});
        }
      } catch (e) { console.warn('[tunnel-ui]', e); }
      return r;
    };
    wrapped.__wrapped = true;
    window.openDeviceGroupModal = wrapped;
  }

  /* 2) 设备组保存成功后，把隧道参数单独存一下 */
  function wrapApi() {
    if (!window.api || window.api.__tunnelWrapped) return;
    var orig = window.api;
    var raw = orig;
    var wrapped = function (url, opt) {
      var isSave = typeof url === 'string' && /\/admin\/devices\/groups\/(create|\d+\/form)/.test(url);
      var fields = isSave ? readFields() : null;
      var p = orig.apply(this, arguments);
      if (isSave && fields && p && typeof p.then === 'function') {
        var m = /groups\/(\d+)\/form/.exec(url);
        return p.then(function (res) {
          var gid = m ? Number(m[1]) : (res && res.id);
          if (!gid) return res;
          return raw('/admin/devices/groups/' + gid + '/tunnel', { method: 'PUT', body: fields })
            .then(function () { return res; })
            .catch(function () { return res; });
        });
      }
      return p;
    };
    wrapped.__tunnelWrapped = true;
    window.api = wrapped;
  }

  function boot() {
    wrapOpen();
    wrapApi();
    setTimeout(function () { wrapOpen(); wrapApi(); }, 400);
    setTimeout(function () { wrapOpen(); wrapApi(); }, 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
