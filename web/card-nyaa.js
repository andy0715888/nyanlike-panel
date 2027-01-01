/* card-nyaa.js —— 表格卡与表头按参考站（nyaa / antd）对齐
   1) 卡片标题独占一行，工具按钮（.h-actions）移到标题下方，与参考站一致
   2) 表头 th：padding 16px 8px、背景 #fafafa、14px/600/rgba(0,0,0,.88)
   3) 有筛选意义的列追加 antd 漏斗图标（12×12，rgba(0,0,0,.29)），
      点击弹出筛选面板（232 宽，输入框 + 搜索/重置，按钮白底），可按列过滤当前表格行
   参考站实测：创建时间/支付时间/操作/备注/排序/名称/类型 等列本身就没有漏斗 */
(function () {
  'use strict';
  var CSS_ID = 'nyCardCss';
  var FUNNEL_PATH = 'M349 838c0 17.7 14.2 32 31.8 32h262.4c17.6 0 31.8-14.3 31.8-32V642H349v196zm531.1-684H143.9c-24.5 0-39.8 26.7-27.5 48l221.3 376h348.8l221.3-376c12.1-21.3-3.2-48-27.7-48z';
  var WITH_FUNNEL = {
    'UID': 1, '用户名': 1, '过期时间': 1, '流量': 1, '套餐': 1, '用户组': 1,
    '最大规则数': 1, '钱包余额': 1, '订单号': 1, '用户': 1, '订单信息': 1,
    '金额': 1, '类型': 1, '状态': 1, '序号': 1, '代码': 1, '折扣比例': 1,
    '剩余次数': 1, '规则名': 1, '入口': 1, '出口': 1, '已用流量': 1
  };

  function css() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = [
      '#view .card:not([data-ut="1"])>.card-h{display:block!important;padding:20px 24px 12px!important;border-bottom:none!important;}',
      '#view .card:not([data-ut="1"])>.card-h>h2{font-size:16px!important;font-weight:600!important;color:rgba(0,0,0,.88)!important;margin:0 0 12px!important;line-height:24px!important;}',
      '#view .card:not([data-ut="1"])>.card-h>.h-actions{display:flex!important;align-items:center!important;gap:8px!important;margin:0!important;justify-content:flex-start!important;}',
      '#view table thead th{padding:16px 8px!important;background:#fafafa!important;color:rgba(0,0,0,.88)!important;font-size:14px!important;font-weight:600!important;}',
      '#view table thead th .ny-funnel{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;margin-left:4px;color:rgba(0,0,0,.29);cursor:pointer;vertical-align:-1px;}',
      '#view table thead th .ny-funnel:hover{color:rgba(0,0,0,.55);}',
      '#view table thead th .ny-funnel.is-on{color:#1677ff;}',
      '.ny-fpanel{position:absolute;z-index:1200;width:232px;background:#fff;border-radius:8px;box-shadow:0 6px 16px rgba(0,0,0,.08),0 3px 6px -4px rgba(0,0,0,.12),0 9px 28px 8px rgba(0,0,0,.05);padding:12px;box-sizing:border-box;}',
      '.ny-fpanel .ny-fpanel-label{display:block;font-size:14px;color:rgba(0,0,0,.88);margin-bottom:8px;}',
      '.ny-fpanel input{width:100%;height:32px;box-sizing:border-box;border:1px solid #d9d9d9;border-radius:6px;padding:0 8px;font-size:14px;outline:none;}',
      '.ny-fpanel input:focus{border-color:#1677ff;}',
      '.ny-fpanel .ny-fpanel-btns{display:flex;justify-content:flex-end;gap:8px;margin-top:12px;}',
      '.ny-fpanel .ny-fpanel-btns button{height:32px;padding:0 15px;font-size:14px;border-radius:6px;border:1px solid #d9d9d9;background:#fff;color:rgba(0,0,0,.88);cursor:pointer;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function svgFunnel() {
    return '<span class="ny-funnel" role="button" aria-label="筛选"><svg viewBox="64 64 896 896" width="12" height="12" fill="currentColor"><path d="' + FUNNEL_PATH + '"></path></svg></span>';
  }

  function fixCardLayout() {
    var v = document.getElementById('view');
    if (!v) return;
    Array.prototype.forEach.call(v.querySelectorAll('.card:not([data-ut="1"]) > .card-h'), function (head) {
      var h2 = head.querySelector('h2');
      var acts = head.querySelector('.h-actions');
      if (!h2 || !acts) return;
      if (head.dataset.nyCardDone === '1') return;
      head.dataset.nyCardDone = '1';
      if (acts.previousElementSibling !== h2) head.insertBefore(acts, h2.nextSibling);
    });
  }

  function enhanceHead() {
    var v = document.getElementById('view');
    if (!v) return;
    Array.prototype.forEach.call(v.querySelectorAll('table thead'), function (thead) {
      if (thead.dataset.nyFunnel === '1') return;
      thead.dataset.nyFunnel = '1';
      Array.prototype.forEach.call(thead.querySelectorAll('th'), function (th, i) {
        if (th.classList.contains('ny-sel')) return;
        var text = (th.textContent || '').trim();
        if (!text || !WITH_FUNNEL[text]) return;
        if (th.querySelector('.ny-funnel')) return;
        th.insertAdjacentHTML('beforeend', svgFunnel());
      });
    });
  }

  var panel = null;
  function closePanel() {
    if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
    panel = null;
  }

  function openPanel(btn) {
    closePanel();
    var th = btn.closest('th');
    var table = th.closest('table');
    var colIndex = Array.prototype.indexOf.call(th.parentNode.children, th);
    var colName = (th.textContent || '').trim();

    panel = document.createElement('div');
    panel.className = 'ny-fpanel';
    panel.innerHTML = '<label class="ny-fpanel-label">搜索 ' + colName + '</label>' +
      '<input type="text" placeholder="请输入" />' +
      '<div class="ny-fpanel-btns"><button type="button" data-act="reset">重 置</button><button type="button" class="ny-fprimary" data-act="search">搜 索</button></div>';
    document.body.appendChild(panel);

    var r = th.getBoundingClientRect();
    var left = Math.max(8, Math.min(r.left + window.scrollX, window.innerWidth - 240));
    panel.style.left = left + 'px';
    panel.style.top = (r.bottom + window.scrollY + 4) + 'px';

    var input = panel.querySelector('input');
    input.focus();

    function apply(kw) {
      var rows = table.querySelectorAll('tbody tr');
      Array.prototype.forEach.call(rows, function (tr) {
        var tds = tr.querySelectorAll('td');
        if (tds.length === 1 && tds[0].colSpan > 1) return;
        var cell = tds[colIndex];
        var hit = !kw || (cell && (cell.textContent || '').toLowerCase().indexOf(kw.toLowerCase()) >= 0);
        tr.style.display = hit ? '' : 'none';
      });
      btn.classList.toggle('is-on', !!kw);
    }

    panel.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      e.stopPropagation();
      if (b.dataset.act === 'search') { apply(input.value.trim()); closePanel(); }
      else { apply(''); input.value = ''; closePanel(); }
    });
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { apply(input.value.trim()); closePanel(); }
      if (e.key === 'Escape') closePanel();
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('#view .ny-funnel');
    if (btn) { e.preventDefault(); e.stopPropagation(); openPanel(btn); return; }
    if (panel && !e.target.closest('.ny-fpanel')) closePanel();
  }, true);

  function run() {
    css();
    fixCardLayout();
    enhanceHead();
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; run(); }, 70);
  }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { closePanel(); setTimeout(run, 320); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
  window.nyCardRefresh = run;
})();
