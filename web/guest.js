'use strict';
/* 游客态：未登录（登录 / 注册页）不显示左侧菜单与顶栏，登录卡片在视口正中。
   有登录态时恢复常驻侧栏，样式规则在 style.css 的 body.guest 段落。 */

function syncGuest() {
  const guest = /^#\/(login|register)/.test(location.hash) || !!document.querySelector('.login-page');
  document.body.classList.toggle('guest', guest);
  if (guest) {
    const d = document.getElementById('drawer');
    const m = document.getElementById('mask');
    if (d) d.classList.remove('open');
    if (m) m.classList.remove('show');
  }
}

function bootGuest() {
  syncGuest();
  const view = document.getElementById('view');
  if (view && window.MutationObserver) {
    new MutationObserver(syncGuest).observe(view, { childList: true, subtree: false });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGuest);
} else {
  bootGuest();
}
window.addEventListener('hashchange', syncGuest);
window.addEventListener('popstate', syncGuest);
