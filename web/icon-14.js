/* icon-14.js —— 图标尺寸按参考站实测统一
   参考站侧栏菜单 svg = 14×14；顶栏：用户图标 16×16，主题/调色图标 18×18。
   同时隐藏自创的右侧悬浮快捷栏（参考站没有）。 */
(function () {
  'use strict';
  var ID = 'nyIconSizeCss';

  function css() {
    if (document.getElementById(ID)) return;
    var s = document.createElement('style');
    s.id = ID;
    s.textContent = '#menu svg{width:14px !important;height:14px !important;}' +
      '#topbar .menu-icon{font-size:18px;}' +
      '.rail{display:none !important;}';
    document.head.appendChild(s);
  }

  function topbar() {
    var svgs = [].slice.call(document.querySelectorAll('#topbar svg'));
    svgs.forEach(function (s, i) {
      var d = i === 0 ? 16 : 18;
      s.style.setProperty('width', d + 'px', 'important');
      s.style.setProperty('height', d + 'px', 'important');
    });
  }

  function run() { css(); topbar(); }

  function start() {
    var menu = document.getElementById('menu');
    if (!menu) return setTimeout(start, 300);
    new MutationObserver(function () { topbar(); }).observe(menu, { childList: true, subtree: true });
    if (document.getElementById('topbar')) {
      new MutationObserver(function () { topbar(); }).observe(document.getElementById('topbar'), { childList: true, subtree: true });
    }
    run();
    var n = 0;
    var iv = setInterval(function () { run(); if (++n > 40) clearInterval(iv); }, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
