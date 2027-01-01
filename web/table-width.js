'use strict';
/* 规则表列宽收紧（仅 #/rules 页）：行操作 6 个图标整行可见，同时规则名/入口徽章不被裁掉 */
(function () {
  if (window.__nyTableWidth) return;
  window.__nyTableWidth = true;

  const css = `
#view.ny-rules-page .table-wrap table{table-layout:fixed;width:100%}
#view.ny-rules-page .table-wrap table th,
#view.ny-rules-page .table-wrap table td{overflow:hidden}
#view.ny-rules-page .table-wrap table th:first-child,
#view.ny-rules-page .table-wrap table td:first-child{width:44px;padding-left:0;padding-right:0;text-align:center}
#view.ny-rules-page .table-wrap table th:nth-child(2),
#view.ny-rules-page .table-wrap table td:nth-child(2){width:162px}
#view.ny-rules-page .table-wrap table th:nth-child(3),
#view.ny-rules-page .table-wrap table td:nth-child(3){width:232px}
#view.ny-rules-page .table-wrap table th:nth-child(4),
#view.ny-rules-page .table-wrap table td:nth-child(4){width:156px}
#view.ny-rules-page .table-wrap table th:nth-child(5),
#view.ny-rules-page .table-wrap table td:nth-child(5){width:86px}
#view.ny-rules-page .table-wrap table th:nth-child(6),
#view.ny-rules-page .table-wrap table td:nth-child(6){width:72px}
#view.ny-rules-page .table-wrap table th:last-child,
#view.ny-rules-page .table-wrap table td:last-child{width:196px;padding-left:6px;padding-right:6px}
/* 规则名允许折行，长名字不再被省略号吃掉 */
#view.ny-rules-page .table-wrap table td:nth-child(2) > div{white-space:normal;word-break:break-word}
/* 入口行允许换行，倍率徽章随行下移而不是被裁 */
#view.ny-rules-page .table-wrap table td:nth-child(3) > div{white-space:normal}
#view.ny-rules-page .table-wrap table td:nth-child(3) > div.entry-sub{white-space:nowrap}
/* 出口地址允许在冒号处折行，端口不被吃掉 */
#view.ny-rules-page .table-wrap table td:nth-child(4){word-break:break-all;line-height:1.35}
/* 操作列 */
#view.ny-rules-page .table-wrap table td:last-child{white-space:nowrap}
#view.ny-rules-page .table-wrap table td:last-child .icon-btn{margin:0 1px}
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
