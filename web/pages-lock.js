/* pages-lock.js —— 修「路由被占位页覆盖」问题
   线上出现过这种情况：nyaa.js 里 admin/invites 等路由先注册成
   「该功能已按需求移除」的占位页，pages-align.js 因依赖尚未就绪而
   注册失败，导致菜单点进去只看到占位文案。
   这里做兜底：一旦发现当前页是占位文案，就把 pages-align.js 重新注入一次
   （此时所有依赖已就绪），再重渲染当前路由。只做一次，正常页面不受影响。 */
(function () {
  'use strict';
  var done = false;
  var timer = 0;

  function fix() {
    if (done) return;
    var v = document.getElementById('view');
    if (!v) return;
    if ((v.innerText || '').indexOf('该功能已按需求移除') < 0) return;
    done = true;
    var s = document.createElement('script');
    s.src = '/web/pages-align.js?repair=' + Date.now();
    s.onload = function () {
      var route = (location.hash || '').replace(/^#\/?/, '');
      if (route && typeof window.render === 'function') {
        try { window.render(route); } catch (e) { /* 忽略，保持原样 */ }
      }
    };
    document.body.appendChild(s);
  }

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(fix, delay || 700);
  }

  new MutationObserver(function () { schedule(400); })
    .observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { schedule(900); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { schedule(700); });
  else schedule(700);
})();
