'use strict';
/* 文字规格对齐层：字号/字重/颜色按参考站实测 computed style 逐项覆盖 */
(function () {
  if (window.__nyType2) return;
  window.__nyType2 = true;

  const css = `
/* 字体族：参考站优先 "Noto Sans SC" */
body{font-family:"Noto Sans SC",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif}
/* 卡片头：参考站 .ant-card-head 高 56px / padding 0 24px / 下边框 #f0f0f0 */
#view .card-h{
  min-height:56px;
  padding:0 24px;
  margin:0 -24px 24px;
  border-bottom:1px solid #f0f0f0;
  align-items:center;
  box-sizing:border-box;
}
html.dark #view .card-h{border-bottom-color:rgba(255,255,255,.12)}
/* 顶栏站点名：参考站 h2 21px / 700 */
#topbar h1{font-size:21px;font-weight:700;letter-spacing:0}
/* 左侧菜单文字：参考站 rgba(0,0,0,.88) / 14px / 400 */
html:not(.dark) #menu .menu-item{color:rgba(0,0,0,.88);font-size:14px;font-weight:400}
/* 卡片标题：参考站 16px / 600 */
#view .card-h h2{font-size:16px!important;font-weight:600!important;color:rgba(0,0,0,.88)}
html.dark #view .card-h h2{color:rgba(255,255,255,.88)}
/* 工具栏按钮内边距：参考站 .ant-btn 4px 15px */
#view .card-toolbar .btn{padding:4px 15px}
/* 表头：参考站 14px / 600 */
#view table.tb thead th{font-size:14px;font-weight:600;color:rgba(0,0,0,.88)}
/* 单元格：参考站 14px / 400 / 行高 22px */
#view table.tb tbody td{font-size:14px;font-weight:400;line-height:22px}
`;

  const st = document.createElement('style');
  st.id = 'ny-type2';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();
