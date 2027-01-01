'use strict';
/* 规则页表格：按参考站 nyaa 的行为——列宽由内容决定（table-layout:auto，不强制铺满），
   容器宽度不足时横向滚动（与参考站 sw>cw 的一致表现）。
   只保留必要的折行约束，避免长规则名/长地址把整行撑爆。 */
(function () {
  if (window.__nyTableWidth) return;
  window.__nyTableWidth = true;

  const css = `
#view.ny-rules-page .table-wrap{overflow-x:auto}
#view.ny-rules-page .table-wrap table{table-layout:auto;width:auto;min-width:0}
#view.ny-rules-page .table-wrap table th{padding:16px;white-space:nowrap}
#view.ny-rules-page .table-wrap table td{padding:16px;vertical-align:middle}
#view.ny-rules-page .table-wrap table th:first-child,
#view.ny-rules-page .table-wrap table td:first-child{width:32px;padding-left:8px;padding-right:8px;text-align:center}
#view.ny-rules-page .table-wrap table td:last-child{white-space:nowrap}
/* 规则名允许折行，长名字不被省略号吃掉 */
#view.ny-rules-page .table-wrap table td:nth-child(2){white-space:normal;max-width:240px}
#view.ny-rules-page .table-wrap table td:nth-child(2) > div{white-space:normal;word-break:break-word}
/* 入口行允许换行，倍率徽章随行下移而不是被裁 */
#view.ny-rules-page .table-wrap table td:nth-child(3){white-space:normal;max-width:240px}
#view.ny-rules-page .table-wrap table td:nth-child(3) > div{white-space:normal}
#view.ny-rules-page .table-wrap table td:nth-child(3) > div.entry-sub{white-space:nowrap}
/* 出口地址允许在冒号处折行，端口不被吃掉 */
#view.ny-rules-page .table-wrap table td:nth-child(4){white-space:normal;word-break:break-all;line-height:1.35;max-width:170px}
`;

  const st = document.createElement('style');
  st.id = 'ny-table-width';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();
