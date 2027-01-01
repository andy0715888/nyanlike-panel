/* pages-lock.js —— 修「路由被占位页覆盖」问题
   线上出现过：nyaa.js 先把这个路由注册成「该功能已按需求移除」的占位页，
   pages-align.js 因依赖尚未就绲而注册失败（或注册后被覆盖），
   导致菜单/直接打开该页只看到占位文案。
   兜底做法：发现当前页是占位文案时，重新注入一次 pages-align.js
   （此时依赖都已就绲），再重渲染当前路由；最多重试 3 次。 */
(function () {
  'use strict';
  var tries = 0;
  var timer = 0;
  var busy = false;

  function currentRoute() {
    var h = location.hash || '';
    return h.replace(/^#\/?/, '');
  }

  function isPlaceholder() {
    var v = document.getElementById('view');
    return !!(v && (v.innerText || '').indexOf('该功能已按需求移除') >= 0);
  }

  function fix() {
    if (busy || tries >= 3) return;
    if (!isPlaceholder()) return;
    var route = currentRoute();
    if (!route) return;
    tries++;
    busy = true;
    var s = document.createElement('script');
    s.src = '/web/pages-align.js?repair=' + Date.now() + '-' + tries;
    s.onload = function () {
      try { window.render(route); } catch (e) { /* 保持原样 */ }
      setTimeout(function () { busy = false; }, 700);
    };
    s.onerror = function () { busy = false; };
    document.body.appendChild(s);
  }

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(fix, delay || 600);
  }

  new MutationObserver(function () { schedule(500); })
    .observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { tries = 0; schedule(1000); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { schedule(700); });
  else schedule(700);
})();
