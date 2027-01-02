/* rules-head-nyaa.js —— 「我的转发规则」页头部 + 表格按参考站对齐
   头部：卡片头 64px、下边框 #f0f0f0；标题与「搜索规则 / 刷新 / 统计数据」同行；
       统计 tag 12px / 高 22 / #fafafa 底 / #d9d9d9 细边 / 圆角 4；按钮行 6 键一行。
   表格：列宽 32 / 237 / 237 / 165 / 104 / 76 / 264（总 1115，超出横向滚动）；
       th / td 内边距 16（首列 16/8）；行高 83；字号 14 / 行高 22；
       表头：前四列只有上下排序箭头 12×12 rgba(0,0,0,.29)，仅「状态」列保留漏斗；
       状态列是纯文字（正常深灰、已暂停蓝紫 #8a2be2），不再用彩色 tag。 */
(function () {
  'use strict';
  var CSS_ID = 'nyRulesHeadCss';
  var HEAD_BTNS = ['搜索规则', '刷新', '统计数据'];

  function css() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = [
      /* —— 卡片头 —— */
      '#view .card.ny-rules-head > .card-h{display:flex !important;align-items:center;gap:16px;min-height:64px;padding:0 24px !important;border-bottom:1px solid #f0f0f0;}',
      '#view .card.ny-rules-head > .card-h > h2{margin:0 !important;font-size:16px;font-weight:600;line-height:1.4;white-space:nowrap;}',
      '#view .card.ny-rules-head .h-actions{display:flex !important;align-items:center;gap:12px;flex:1 1 auto;min-height:0 !important;margin:0 !important;flex-wrap:nowrap;}',
      '#view .card.ny-rules-head .card-toolbar{display:flex !important;flex-wrap:wrap;align-items:center;gap:12px !important;padding:0 !important;}',
      '#view .card.ny-rules-head .card-toolbar:empty{display:none !important;}',
      '#view .card.ny-rules-head .card-toolbar:not(:empty){margin-top:15px !important;}',
      '#view .card.ny-rules-head .card-toolbar > button{margin:0 !important;}',
      /* —— 统计 / 分组 chips —— */
      '#view .card.ny-rules-head .inline-stats{margin:-16px 0 0 !important;gap:12px !important;}',
      '#view .card.ny-rules-head .kv{display:inline-flex !important;align-items:center;height:22px !important;line-height:20px !important;padding:0 7px !important;font-size:12px !important;background:#fafafa !important;border:1px solid #d9d9d9 !important;border-radius:4px !important;}',
      '#view .card.ny-rules-head .chip{height:22px !important;line-height:20px !important;padding:0 7px !important;font-size:12px !important;border-radius:4px !important;display:inline-flex;align-items:center;}',
      '#view .card.ny-rules-head .chip:not(.on){background:transparent !important;border-color:transparent !important;color:rgba(0,0,0,.88) !important;}',
      /* —— 表格骨架 / 列宽 —— */
      '#view .card.ny-rules-head table{table-layout:fixed !important;width:1115px !important;min-width:1115px !important;}',
      '#view .card.ny-rules-head thead th:nth-child(1),#view .card.ny-rules-head tbody td:nth-child(1){width:32px !important;max-width:32px !important;}',
      '#view .card.ny-rules-head thead th:nth-child(2),#view .card.ny-rules-head tbody td:nth-child(2){width:237px !important;}',
      '#view .card.ny-rules-head thead th:nth-child(3),#view .card.ny-rules-head tbody td:nth-child(3){width:237px !important;}',
      '#view .card.ny-rules-head thead th:nth-child(4),#view .card.ny-rules-head tbody td:nth-child(4){width:165px !important;}',
      '#view .card.ny-rules-head thead th:nth-child(5),#view .card.ny-rules-head tbody td:nth-child(5){width:104px !important;}',
      '#view .card.ny-rules-head thead th:nth-child(6),#view .card.ny-rules-head tbody td:nth-child(6){width:76px !important;}',
      '#view .card.ny-rules-head thead th:nth-child(7),#view .card.ny-rules-head tbody td:nth-child(7){width:264px !important;}',
      /* —— 单元格内边距 / 字号（参考站 th、td 都是 16，首列 16/8） —— */
      '#view .card.ny-rules-head thead th,#view .card.ny-rules-head tbody td{padding:16px !important;font-size:14px !important;line-height:22px !important;color:rgba(0,0,0,.88) !important;}',
      '#view .card.ny-rules-head thead th:first-child,#view .card.ny-rules-head tbody td:first-child{padding:16px 8px !important;text-align:center;}',
      /* —— 表头：标题左、图标右（用内层 flex，th 本身仍是 table-cell） —— */
      '#view .card.ny-rules-head thead th > .ny-th-inner{display:flex !important;align-items:center;justify-content:space-between;width:100%;}',
      '#view .card.ny-rules-head thead th:first-child > .ny-th-inner{justify-content:center !important;}',
      '#view .card.ny-rules-head thead th:last-child > .ny-th-inner{justify-content:flex-start !important;}',
      /* 参考站前四列只有排序箭头，没有漏斗（选择列 + 规则名/入口/出口/已用流量 都隐藏漏斗） */
      '#view .card.ny-rules-head thead th:nth-child(-n+5) .ny-funnel{display:none !important;}',
      '#view .card.ny-rules-head thead th:nth-child(6) .ny-funnel,#view .card.ny-rules-head thead th:nth-child(6) .ny-funnel svg{width:12px !important;height:12px !important;}',
      '#view .card.ny-rules-head thead span[data-caret]{opacity:1 !important;font-size:12px !important;line-height:0 !important;color:rgba(0,0,0,.29) !important;display:inline-flex !important;align-items:center;}',
      '#view .card.ny-rules-head thead span[data-caret] .ny-sorter{display:inline-flex !important;flex-direction:column !important;line-height:0 !important;}',
      '#view .card.ny-rules-head thead span[data-caret] svg{width:12px !important;height:12px !important;opacity:1 !important;fill:currentColor !important;}',
      '#view .card.ny-rules-head thead span[data-caret] svg:first-child{margin-bottom:-3px !important;}',
      '#view .card.ny-rules-head thead span[title="筛选状态"]{opacity:1 !important;font-size:12px !important;color:rgba(0,0,0,.29) !important;display:inline-flex !important;align-items:center;}',
      '#view .card.ny-rules-head thead span[title="筛选状态"] svg{width:12px !important;height:12px !important;}',
      /* —— 入口列两行之间的间距（与参考站 83px 行高对齐） —— */
      '#view .card.ny-rules-head tbody td:nth-child(3) .entry-sub{margin-top:6px !important;}',
      /* —— 状态列：纯文字 —— */
      '#view .card.ny-rules-head tbody td:nth-child(6) .tag{background:none !important;border:0 !important;padding:0 !important;height:auto !important;font-size:14px !important;line-height:22px !important;color:rgba(0,0,0,.88) !important;border-radius:0 !important;display:inline !important;box-shadow:none !important;}',
      '#view .card.ny-rules-head tbody td:nth-child(6) .tag-gray{color:rgb(138,43,226) !important;}',
      '#view .card.ny-rules-head tbody td:nth-child(6) .tag-orange{color:#d46b08 !important;}',
      '#view .card.ny-rules-head tbody td:nth-child(6) .tag-red{color:#cf1322 !important;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function btnText(b) { return (b.textContent || '').trim(); }

  function run() {
    var h = location.hash || '';
    if (h.indexOf('forward_rules') < 0) return;
    var card = document.querySelector('#view .card');
    if (!card) return;
    var head = card.querySelector('.card-h');
    var act = head && head.querySelector('.h-actions');
    if (!head || !act) return;

    card.classList.add('ny-rules-head');
    css();

    var towns = [].slice.call(card.querySelectorAll('.card-toolbar'));
    var buttons = towns.reduce(function (acc, t) { return acc.concat([].slice.call(t.querySelectorAll('button'))); }, []);
    HEAD_BTNS.forEach(function (name) {
      var b = buttons.filter(function (x) { return btnText(x) === name; })[0];
      if (b && b.parentNode !== act) act.appendChild(b);
    });

    buttons.forEach(function (b) {
      if (btnText(b) !== '管理分组') return;
      b.style.height = '24px';
      b.style.padding = '0 7px';
      b.style.fontSize = '14px';
      b.style.border = '1px dashed #d9d9d9';
      b.style.borderRadius = '4px';
      b.style.background = '#fff';
    });

    /* 表头内容包一层 flex 容器（不直接改 th 的 display，避免破坏表格行） */
    [].slice.call(card.querySelectorAll('table thead th')).forEach(function (th) {
      if (th.querySelector(':scope > .ny-th-inner')) return;
      var wrap = document.createElement('div');
      wrap.className = 'ny-th-inner';
      while (th.firstChild) wrap.appendChild(th.firstChild);
      th.appendChild(wrap);
    });
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; run(); }, 90);
  }

  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { setTimeout(run, 350); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
})();
