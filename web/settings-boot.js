'use strict';
/* 站点设置页首屏提速：settings-page2.js 已接管 NA_PAGES['admin/site']，
   但若首屏渲染先被旧设置脚本抢走（DOM 里不是 #nySetPage），这里主动重新走一次路由，
   避免用户看到 2~3 秒旧版页面空窗。仅在第一次检测时触发一次，失败则交给 settings-page2 的兜底。 */
(function () {
  if (window.__nySetBoot) return;
  window.__nySetBoot = true;

  let fired = false;

  function isSetRoute() {
    return /admin\/(settings|site)/.test(location.hash || '');
  }

  function check() {
    if (fired || !isSetRoute()) return;
    const view = document.getElementById('view');
    if (!view) return;
    if (view.querySelector('#nySetPage')) { fired = true; return; }
    if (typeof NA_PAGES === 'undefined' || !NA_PAGES || typeof window.render !== 'function') return;
    fired = true;
    try { window.render('admin/settings'); } catch (e) { /* 交给兜底 */ }
  }

  window.addEventListener('hashchange', () => {
    fired = false;
    setTimeout(check, 120);
  });
  setTimeout(check, 120);
  setTimeout(() => { fired = false; check(); }, 500);
})();
