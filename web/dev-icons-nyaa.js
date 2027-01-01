'use strict';
/* 设备组管理页操作列：按参考站 nyaa 换成 antd 图标原文
   holder(拖拽) / disconnect(重置) / edit / edit(带下划线，高级编辑) / delete
   并把「对接」按钮做成参考站 ant-btn-default 规格：32 高、padding 4 15、字号 14 */
(function () {
  if (window.__nyDevIcons) return;
  window.__nyDevIcons = true;

  const VB = '0 0 1024 1024';
  const P = {
    holder: 'M300 276.5a56 56 0 1056-97 56 56 0 00-56 97zm0 284a56 56 0 1056-97 56 56 0 00-56 97zM640 228a56 56 0 10112 0 56 56 0 00-112 0zm0 284a56 56 0 10112 0 56 56 0 00-112 0zM300 844.5a56 56 0 1056-97 56 56 0 00-56 97zM640 796a56 56 0 10112 0 56 56 0 00-112 0z',
    disconnect: 'M832.6 191.4c-84.6-84.6-221.5-84.6-306 0l-96.9 96.9 51 51 96.9-96.9c53.8-53.8 144.6-59.5 204 0 59.5 59.5 53.8 150.2 0 204l-96.9 96.9 51.1 51.1 96.9-96.9c84.4-84.6 84.4-221.5-.1-306.1zM446.5 781.6c-53.8 53.8-144.6 59.5-204 0-59.5-59.5-53.8-150.2 0-204l96.9-96.9-51.1-51.1-96.9 96.9c-84.6 84.6-84.6 221.5 0 306s221.5 84.6 306 0l96.9-96.9-51-51-96.8 97zM260.3 209.4a8.03 8.03 0 00-11.3 0L209.4 249a8.03 8.03 0 000 11.3l554.4 554.4c3.1 3.1 8.2 3.1 11.3 0l39.6-39.6c3.1-3.1 3.1-8.2 0-11.3L260.3 209.4z',
    editLine: 'M880 836H144c-17.7 0-32 14.3-32 32v36c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-36c0-17.7-14.3-32-32-32zm-622.3-84c2 0 4-.2 6-.5L431.9 722c2-.4 3.9-1.3 5.3-2.8l423.9-423.9a9.96 9.96 0 000-14.1L694.9 114.9c-1.9-1.9-4.4-2.9-7.1-2.9s-5.2 1-7.1 2.9L256.8 538.8c-1.5 1.5-2.4 3.3-2.8 5.3l-29.5 168.2a33.5 33.5 0 009.4 29.8c6.6 6.4 14.9 9.9 23.8 9.9z',
    del: 'M360 184h-8c4.4 0 8-3.6 8-8v8h304v-8c0 4.4 3.6 8 8 8h-8v72h72v-80c0-35.3-28.7-64-64-64H352c-35.3 0-64 28.7-64 64v80h72v-72zm504 72H160c-17.7 0-32 14.3-32 32v32c0 4.4 3.6 8 8 8h60.4l24.7 523c1.6 34.1 29.8 61 63.9 61h454c34.2 0 62.3-26.8 63.9-61l24.7-523H888c4.4 0 8-3.6 8-8v-32c0-17.7-14.3-32-32-32zM731.3 840H292.7l-24.2-512h487l-24.2 512z'
  };

  const css = `
#view .ny-dropbtn{height:32px!important;padding:4px 15px!important;font-size:14px!important;border:1px solid #d9d9d9!important;
  border-radius:6px!important;background:#fff!important;color:rgba(0,0,0,.88)!important;gap:4px!important;line-height:1.5715!important}
#view .ny-dropbtn:hover{border-color:#4096ff!important;color:#4096ff!important}
#view .ny-grip{width:24px!important;height:24px!important;display:inline-flex!important;align-items:center!important;
  justify-content:center!important;border-radius:4px!important;cursor:move!important;color:rgba(0,0,0,.88)!important}
#view .ny-grip:hover{background:rgba(0,0,0,.06)!important}
#view .ny-grip svg{width:14px!important;height:14px!important;display:block}
#view .ny-act .icon-btn svg{width:14px!important;height:14px!important;display:block}
`;

  const st = document.createElement('style');
  st.id = 'ny-dev-icons';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function paint(svg, d) {
    if (!svg || svg.getAttribute('data-ny-icon') === d) return false;
    svg.setAttribute('viewBox', VB);
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('stroke', 'none');
    svg.innerHTML = '<path d="' + d + '"></path>';
    svg.setAttribute('data-ny-icon', d);
    return true;
  }

  function patch() {
    if (!/admin\/(devices|device_group)/.test(location.hash || '')) return;
    const view = document.getElementById('view');
    if (!view) return;

    const grips = view.querySelectorAll('.ny-grip svg');
    for (let i = 0; i < grips.length; i++) paint(grips[i], P.holder);

    const btns = view.querySelectorAll('.ny-act button');
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      const t = b.getAttribute('title') || '';
      const svg = b.querySelector('svg');
      if (!svg) continue;
      if (t.indexOf('重置') >= 0) paint(svg, P.disconnect);
      else if (t.indexOf('高级编辑') >= 0) paint(svg, P.editLine);
      else if (t.indexOf('删除') >= 0) paint(svg, P.del);
    }
  }

  function boot() {
    patch();
    const view = document.getElementById('view');
    if (!view) { setTimeout(boot, 300); return; }
    if (!window.__nyDevIconsObs) {
      window.__nyDevIconsObs = new MutationObserver(() => patch());
      window.__nyDevIconsObs.observe(view, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('hashchange', () => setTimeout(patch, 100));
})();
