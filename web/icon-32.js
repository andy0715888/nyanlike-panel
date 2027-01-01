'use strict';
/* 全站图标按钮统一成参考站 ant-btn-default / ant-btn-icon-only：32×32、边框 #d9d9d9、圆角 6、间距 8、图标 14
   「显示列」改成参考站 ant-btn-dashed ant-btn-sm：80×24、padding 0 7、圆角 4、虚线边框、setting 图标 */
(function () {
  if (window.__nyIcon32) return;
  window.__nyIcon32 = true;

  const css = `
#view .icon-btn{width:32px!important;height:32px!important;padding:0!important;border:1px solid #d9d9d9!important;
  border-radius:6px!important;background:#fff!important;color:rgba(0,0,0,.88)!important;margin:0 8px 0 0!important;
  display:inline-flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important}
#view .icon-btn:last-child{margin-right:0!important}
#view .icon-btn svg{width:14px!important;height:14px!important}
#view .icon-btn:hover{border-color:#4096ff!important;color:#4096ff!important}
#view .icon-btn.danger:hover{border-color:#ff4d4f!important;color:#ff4d4f!important}
#view .ny-colbtn{height:24px!important;padding:0 7px!important;font-size:14px!important;line-height:22px!important;
  border:1px dashed #d9d9d9!important;border-radius:4px!important;background:#fff!important;color:rgba(0,0,0,.88)!important;
  display:inline-flex!important;align-items:center!important;gap:6px!important;box-sizing:border-box!important;cursor:pointer!important}
#view .ny-colbtn:hover{border-color:#4096ff!important;color:#4096ff!important}
#view .ny-colbtn svg{width:14px!important;height:14px!important}
html.dark #view .icon-btn,html.dark #view .ny-colbtn{background:#141414!important;border-color:#424242!important;color:rgba(255,255,255,.88)!important}
`;

  const st = document.createElement('style');
  st.id = 'ny-icon-32';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function tagColBtn() {
    const view = document.getElementById('view');
    if (!view) return;
    const btns = view.querySelectorAll('button');
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (b.classList.contains('ny-colbtn')) continue;
      const t = (b.textContent || '').trim();
      if (t === '显示列') b.classList.add('ny-colbtn');
    }
  }

  function boot() {
    tagColBtn();
    const view = document.getElementById('view');
    if (!view) { setTimeout(boot, 300); return; }
    if (!window.__nyIcon32Obs) {
      window.__nyIcon32Obs = new MutationObserver(() => tagColBtn());
      window.__nyIcon32Obs.observe(view, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('hashchange', () => setTimeout(tagColBtn, 60));
})();
