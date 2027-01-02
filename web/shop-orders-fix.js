/* shop-orders-fix.js —— 商城套餐字段 / 用户端我的订单 按参考站对齐
   参考站套餐行：类型 / 最大规则数 / 速率限制 / IP 限制 / 连接数限制 / 流量（无用户组、无有效期）
   参考站「我的订单」是纯表格：无「手动记账 / 删除选中」按钮，空态文案「暂无数据」 */
(function () {
  'use strict';

  function rowsOf(pkg) { return [].slice.call(pkg.querySelectorAll('.rows .row')); }
  function labelOf(row) { var s = row.querySelector('span'); return s ? (s.textContent || '').trim() : ''; }

  function fixPkg(pkg) {
    if (pkg.dataset.nyShop === '1') return;
    var rows = rowsOf(pkg);
    if (!rows.length) return;
    pkg.dataset.nyShop = '1';

    rows.forEach(function (r) {
      var lb = labelOf(r);
      if (lb === '流量限制') { r.firstElementChild.textContent = '流量'; }
      if (lb === '用户组' || lb === '有效期') r.remove();
    });

    var haveIp = rowsOf(pkg).some(function (r) { return labelOf(r) === 'IP 限制'; });
    if (!haveIp) {
      var speed = rowsOf(pkg).filter(function (r) { return labelOf(r) === '速率限制'; })[0];
      if (speed) {
        var mk = function (name) {
          var d = document.createElement('div');
          d.className = 'row';
          d.innerHTML = '<span>' + name + '</span><span>不限</span>';
          return d;
        };
        speed.after(mk('IP 限制'));
        speed.nextElementSibling.after(mk('连接数限制'));
      }
    }
  }

  function fixEmptyWords() {
    [].slice.call(document.querySelectorAll('#view .empty, #view .empty-state, #view td')).forEach(function (el) {
      if ((el.textContent || '').trim() === '暂无订单') el.textContent = '暂无数据';
    });
  }

  function dropOrderButtons() {
    var h = location.hash || '';
    if (/orders$/.test(h) && !/admin/.test(h)) {
      [].slice.call(document.querySelectorAll('#view .card-h .h-actions')).forEach(function (a) {
        if (a.querySelector('button')) a.innerHTML = '';
      });
    }
  }

  function run() {
    [].slice.call(document.querySelectorAll('#view .pkg')).forEach(fixPkg);
    fixEmptyWords();
    dropOrderButtons();
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; run(); }, 100);
  }

  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { setTimeout(run, 400); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
})();
