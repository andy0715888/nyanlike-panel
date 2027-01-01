'use strict';
/* 参考站操作列的「编辑」是实心铅笔，我们的 edit 图标是 antd 线框 edit。
   这里把全站编辑图标替换成实心铅笔（fill 版）。 */
(function () {
  if (window.__nyFilledEdit) return;
  window.__nyFilledEdit = true;

  /* 两种来源：antd edit path（'M257.7 752c2 0 4-.2'）与旧 16 视框描边 edit（'M2.6 13.4l.6-2.8'） */
  const MARKS = ['M257.7 752c2 0 4-.2', 'M2.6 13.4l.6-2.8'];
  const FILLED_24 = '<path d="M3 17.25V21h3.75L17.8 9.94l-3.74-3.75L3 17.25z"/>'
    + '<path d="M20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>';

  function patch() {
    const svgs = document.querySelectorAll('#view svg');
    for (let i = 0; i < svgs.length; i++) {
      const svg = svgs[i];
      if (svg.getAttribute('data-filled-edit') === '1') continue;
      const p = svg.querySelector('path');
      if (!p) continue;
      const d = p.getAttribute('d') || '';
      let hit = false;
      for (let m = 0; m < MARKS.length; m++) { if (d.indexOf(MARKS[m]) === 0) { hit = true; break; } }
      if (!hit) continue;
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('stroke', 'none');
      svg.innerHTML = FILLED_24;
      svg.setAttribute('data-filled-edit', '1');
    }
  }

  function boot() {
    patch();
    const view = document.getElementById('view');
    if (!view) { setTimeout(boot, 300); return; }
    if (!window.__nyFilledEditObs) {
      window.__nyFilledEditObs = new MutationObserver(() => patch());
      window.__nyFilledEditObs.observe(view, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('hashchange', () => setTimeout(patch, 80));
})();
