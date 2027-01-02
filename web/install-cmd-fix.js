'use strict';
/* ============================================================
   节点安装命令改写层（对齐 NyanPass 的安装体验）
   设备组页「对接 ▾ → 复制在线安装命令」原本给的是裸命令：
     mkdir -p /opt/nyanlike-agent && curl ... agent.js && node agent.js ...
   在没有装 Node 的新机器上会直接报 node: command not found。
   这里统一改写成一条一键命令：
     bash <(curl -fLSs <面板>/agent/install.sh) -t <密钥> -u <面板>
   该脚本自带网络探测、Node 自举（镜像/官方双源）、iptables/openssl、BBR、systemd 与卸载脚本。
   同时把页面上「离线部署」弹窗里显示的旧命令一起替换，保证看到的就是复制的。
   ============================================================ */
(function () {
  if (window.__nyInstallFix) return;
  window.__nyInstallFix = true;

  function build(origin, token) {
    return 'bash <(curl -fLSs ' + origin + '/agent/install.sh) -t ' + token + ' -u ' + origin;
  }

  function looksOld(t) {
    return t.indexOf('agent.js') >= 0 && t.indexOf('install.sh') < 0 && t.indexOf('[Unit]') < 0;
  }

  function rewrite(t) {
    if (typeof t !== 'string' || !looksOld(t)) return t;
    var k = t.match(/--token\s+([A-Za-z0-9._-]+)/) || t.match(/-t\s+([A-Za-z0-9._-]+)/);
    if (!k || !k[1]) return t;
    var o = location.origin;
    var m = t.match(/--server\s+(\S+)/) || t.match(/-u\s+(https?:\/\/\S+)/);
    if (m) o = m[1].replace(/\/+$/, '');
    return build(o, k[1]);
  }

  function wrap() {
    var f = window.naCopyText;
    if (typeof f !== 'function' || f.__nyInstallFix) return false;
    var w = function (t) { return f.call(window, rewrite(t)); };
    w.__nyInstallFix = true;
    window.naCopyText = w;
    return true;
  }

  if (!wrap()) {
    var n = 0;
    var iv = setInterval(function () { if (wrap() || ++n > 60) clearInterval(iv); }, 40);
  }

  /* ---- 页面上显示的旧命令一起换成新命令 ---- */
  function patchNodes() {
    var els = document.querySelectorAll('textarea, pre, code');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var v = el.tagName === 'TEXTAREA' ? el.value : el.textContent;
      if (!v || !looksOld(v)) continue;
      var nv = rewrite(v);
      if (nv === v) continue;
      if (el.tagName === 'TEXTAREA') { el.value = nv; el.defaultValue = nv; } else { el.textContent = nv; }
    }
  }
  var timer = null;
  function schedule() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { timer = null; patchNodes(); }, 120);
  }
  if (document.readyState !== 'loading') schedule();
  document.addEventListener('DOMContentLoaded', schedule);
  try {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();
