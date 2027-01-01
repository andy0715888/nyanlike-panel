'use strict';
/* 表格操作列固定在右侧（与参考站 antd fixed 列一致），窄窗口横向滚动时行操作图标始终可见 */
(function () {
  if (window.__nyTableFixed) return;
  window.__nyTableFixed = true;
  const css = [
    '#view .table-wrap{position:relative}',
    '#view .table-wrap table th:last-child{position:sticky;right:0;z-index:4;background:var(--card-bg,#fff);box-shadow:-8px 0 8px -8px rgba(0,0,0,.18)}',
    '#view .table-wrap table td:last-child{position:sticky;right:0;z-index:3;background:var(--card-bg,#fff);box-shadow:-8px 0 8px -8px rgba(0,0,0,.18)}',
    '#view .table-wrap table tr:hover td:last-child{background:#fafafa}',
    'html.dark #view .table-wrap table tr:hover td:last-child{background:#262626}',
    '#view .table-wrap table td:last-child .icon-btn{margin-right:2px}'
  ].join('\n');
  const st = document.createElement('style');
  st.id = 'ny-table-fixed';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();
