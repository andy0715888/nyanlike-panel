/* side-menu-nyaa.js —— 侧边菜单缩进按参考站对齐
   参考站实测（侧栏宽 200）：
     一级项 margin 4、padding-left 24 → 图标 28、文字 52
     「管理」组标题 padding-left 24 → 文字 28（正好与一级项图标同列，垂直对齐）
     组内子项 padding-left 48 → 图标 52（与一级项文字同列）、文字 76 */
(function () {
  'use strict';
  var CSS_ID = 'nySideMenuCss';

  function css() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = [
      '#drawer #menu .menu-item{margin:4px !important;padding:0 16px 0 24px !important;}',
      /* 组内子项用纯 CSS 通用兄弟选择器定位：菜单一渲染/展开就是最终缩进，
         不再依赖 JS 延时打标记，避免展开瞬间子项从 24px 跳到 48px 的抖动 */
      '#drawer #menu .menu-group ~ .menu-item{padding-left:48px !important;}',
      '#drawer #menu .menu-item.ny-in-group{padding-left:48px !important;}',
      '#drawer #menu .menu-group{margin:4px !important;padding:0 12px 0 24px !important;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function mark() {
    var nav = document.getElementById('menu');
    if (!nav) return;
    var inGroup = false;
    [].slice.call(nav.children).forEach(function (el) {
      var cls = (el.className || '').toString();
      if (cls.indexOf('menu-group') >= 0) { inGroup = true; return; }
      if (cls.indexOf('menu-item') < 0) return;
      var has = el.classList.contains('ny-in-group');
      if (inGroup && !has) el.classList.add('ny-in-group');
      else if (!inGroup && has) el.classList.remove('ny-in-group');
    });
  }

  function run() { css(); mark(); }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    Promise.resolve().then(function () { pending = false; run(); });
  }

  var navEl = document.getElementById('menu');
  new MutationObserver(schedule).observe(navEl || document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { setTimeout(run, 300); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
})();
