/* rules-head-nyaa.js —— 「我的转发规则」页头部按参考站布局
   参考站：卡片头 65px 高、下边框 #f0f0f0；标题「我的转发规则」与「搜索规则 / 刷新 / 统计数据」
   三个按钮同一行（按钮紧跟标题右侧，间距 12）；接着是统计 tag 行（流量 / 到期 / 规则数 tag
   12px、高 22、底 #fafafa、1px #d9d9d9 边框、圆角 4、padding 0 7），再是按钮行（110×32、间距 13）。 */
(function () {
  'use strict';
  var CSS_ID = 'nyRulesHeadCss';
  var HEAD_BTNS = ['搜索规则', '刷新', '统计数据'];

  function css() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = [
      '#view .card.ny-rules-head > .card-h{display:flex !important;align-items:center;gap:16px;min-height:64px;padding:0 24px !important;border-bottom:1px solid #f0f0f0;}',
      '#view .card.ny-rules-head > .card-h > h2{margin:0 !important;font-size:16px;font-weight:600;line-height:1.4;white-space:nowrap;}',
      '#view .card.ny-rules-head .h-actions{display:flex !important;align-items:center;gap:12px;flex:1 1 auto;min-height:0 !important;margin:0 !important;flex-wrap:nowrap;}',
      '#view .card.ny-rules-head .card-toolbar{display:flex !important;flex-wrap:wrap;align-items:center;gap:12px !important;padding:0 !important;}',
      '#view .card.ny-rules-head .card-toolbar:empty{display:none !important;}',
      '#view .card.ny-rules-head .card-toolbar:not(:empty){margin-top:15px !important;}',
      '#view .card.ny-rules-head .card-toolbar > button{margin:0 !important;}',
      '#view .card.ny-rules-head .inline-stats{margin:-16px 0 0 !important;gap:12px !important;}',
      '#view .card.ny-rules-head .kv{display:inline-flex !important;align-items:center;height:22px !important;line-height:20px !important;padding:0 7px !important;font-size:12px !important;background:#fafafa !important;border:1px solid #d9d9d9 !important;border-radius:4px !important;}',
      '#view .card.ny-rules-head .chip{height:22px !important;line-height:20px !important;padding:0 7px !important;font-size:12px !important;border-radius:4px !important;display:inline-flex;align-items:center;}',
      '#view .card.ny-rules-head .chip:not(.on){background:transparent !important;border-color:transparent !important;color:rgba(0,0,0,.88) !important;}'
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

    /* 标题行的三个按钮挪进 card-h 的 h-actions */
    var towns = [].slice.call(card.querySelectorAll('.card-toolbar'));
    var buttons = towns.reduce(function (acc, t) { return acc.concat([].slice.call(t.querySelectorAll('button'))); }, []);
    HEAD_BTNS.forEach(function (name) {
      var b = buttons.filter(function (x) { return btnText(x) === name; })[0];
      if (b && b.parentNode !== act) act.appendChild(b);
    });

    /* 管理分组：参考站是 dashed 小号按钮 94×24 */
    buttons.forEach(function (b) {
      if (btnText(b) !== '管理分组') return;
      b.style.height = '24px';
      b.style.padding = '0 7px';
      b.style.fontSize = '14px';
      b.style.border = '1px dashed #d9d9d9';
      b.style.borderRadius = '4px';
      b.style.background = '#fff';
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
