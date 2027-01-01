'use strict';
/* 规则表列宽收紧（仅 #/rules 页生效）：让行操作 6 个图标整行可见，无需横向滚动 */
(function () {
  if (window.__nyTableWidth) return;
  window.__nyTableWidth = true;

  const css = `
#view.ny-rules-page .table-wrap table{table-layout:fixed;width:100%}
#view.ny-rules-page .table-wrap table th,#view.ny-rules-page .table-wrap table td{overflow:hidden}
#view.ny-rules-page .table-wrap table th:first-child,
#view.ny-rules-page .table-wrap table td:first-child{width:46px;padding-left:0;padding-right:0;text-align:center}
#view.ny-rules-page .table-wrap table th:nth-child(2),
#view.ny-rules-page .table-wrap table td:nth-child(2){width:182px}
#view.ny-rules-page .table-wrap table th:nth-child(3),
#view.ny-rules-page .table-wrap table td:nth-child(3){width:206px}
#view.ny-rules-page .table-wrap table th:nth-child(4),
#view.ny-rules-page .table-wrap table td:nth-child(4){width:142px}
#view.ny-rules-page .table-wrap table th:nth-child(5),
#view.ny-rules-page .table-wrap table td:nth-child(5){width:96px}
#view.ny-rules-page .table-wrap table th:nth-child(6),
#view.ny-rules-page .table-wrap table td:nth-child(6){width:78px}
#view.ny-rules-page .table-wrap table th:last-child,
#view.ny-rules-page .table-wrap table td:last-child{width:196px;padding-left:6px;padding-right:6px}
#view.ny-rules-page .table-wrap table td:last-child{white-space:nowrap}
#view.ny-rules-page .table-wrap table td:last-child .icon-btn{margin:0 2px 0 0}
#view.ny-rules-page .table-wrap table td:nth-child(3) > div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#view.ny-rules-page .table-wrap table td:nth-child(2) > div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#view.ny-rules-page .table-wrap table td:nth-child(4),
#view.ny-rules-page .table-wrap table td:nth-child(4) *{overflow:hidden;text-overflow:ellipsis}
`;

  const st = document.createElement('style');
  st.id = 'ny-table-width';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function tag() {
    const v = document.getElementById('view');
    if (!v) return;
    const on = /#\/rules(\?|$|\/)/.test(location.hash || '');
    v.classList.toggle('ny-rules-page', on);
  }

  window.addEventListener('hashchange', () => setTimeout(tag, 60));
  setInterval(tag, 800);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tag);
  else tag();
})();
