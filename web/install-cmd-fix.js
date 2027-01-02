'use strict';
/* ============================================================
   节点安装命令改写层。
   设备组页「对接 ▾ → 复制在线安装命令」原本给的是裸命令：
     mkdir -p /opt/nyanlike-agent && curl ... agent.js && node agent.js ...
   在没有装 Node 的新机器上会直接报 node: command not found。
   这里把复制出去的文本改写成面板官方一键脚本：
     curl -fsSL <面板>/agent/install.sh | bash -s -- --server <面板> --token <密钥> --interval 2
   该脚本会自动装 Node（apt/dnf/yum 失败时回落官方预编译包）、iptables、openssl，
   并写好 nyanlike-agent / nyanlike-tunnel 两个 systemd 服务。
   ============================================================ */
(function () {
  if (window.__nyInstallFix) return;
  window.__nyInstallFix = true;

  function rewrite(t) {
    if (typeof t !== 'string') return t;
    if (t.indexOf('node agent.js') < 0) return t;          // 只处理旧的裸命令
    var o = location.origin;
    var m = t.match(/--server\s+(\S+)/);
    if (m) o = m[1].replace(/\/+$/, '');
    var k = t.match(/--token\s+(\S+)/);
    if (!k || !k[1]) return t;
    var iv = t.match(/--interval\s+(\d+)/);
    return 'curl -fsSL ' + o + '/agent/install.sh | bash -s -- --server ' + o +
      ' --token ' + k[1] + ' --interval ' + (iv ? iv[1] : '2');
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
})();
