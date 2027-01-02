/* shop-orders-fix.js —— 商城套餐字段 / 购买按钮文案 / 用户端我的订单 按参考站对齐
   参考站套餐行：类型 / 最大规则数 / 速率限制 / IP 限制 / 连接数限制 / 流量（无用户组、无有效期）
   参考站购买按钮：点击购买 (500 元)
   参考站「我的订单」是纯表格：无「手动记账 / 删除选中」按钮，空态文案「暂无数据」
   注意：所有处理必须幂等，不能一次性打标记就跳过（页面是异步分块渲染的）。 */
(function () {
  'use strict';

  function rowsOf(pkg) { return [].slice.call(pkg.querySelectorAll('.rows .row')); }
  function labelOf(row) { var s = row.firstElementChild; return s ? (s.textContent || '').trim() : ''; }

  function mkRow(name) {
    var d = document.createElement('div');
    d.className = 'row';
    d.innerHTML = '<span>' + name + '</span><span>不限</span>';
    return d;
  }

  function fixPkg(pkg) {
    [].slice.call(pkg.querySelectorAll('.rows .row')).forEach(function (r) {
      var lb = labelOf(r);
      if (lb === '流量限制') r.firstElementChild.textContent = '流量';
      if (lb === '用户组' || lb === '有效期') r.remove();
    });
    var rows = rowsOf(pkg);
    if (!rows.length) return;
    var speed = rows.filter(function (r) { return labelOf(r) === '速率限制'; })[0];
    if (!speed) return;
    if (!rows.some(function (r) { return labelOf(r) === 'IP 限制'; })) speed.after(mkRow('IP 限制'));
    if (!rows.some(function (r) { return labelOf(r) === '连接数限制'; })) {
      var ip = rowsOf(pkg).filter(function (r) { return labelOf(r) === 'IP 限制'; })[0];
      (ip || speed).after(mkRow('连接数限制'));
    }
    var btn = pkg.querySelector('.foot button');
    if (btn) {
      var t = (btn.textContent || '').trim();
      if (t.indexOf('点击购买') !== 0) {
        var num = parseFloat(String(t).replace(/[^0-9.]/g, ''));
        if (!isNaN(num)) {
          var shown = num % 1 === 0 ? String(num) : num.toFixed(2);
          btn.textContent = '点击购买 (' + shown + ' 元)';
        }
      }
    }
  }

  function fixEmptyWords() {
    [].slice.call(document.querySelectorAll('#view .empty, #view .empty-state, #view td')).forEach(function (el) {
      var t = (el.textContent || '').trim();
      if (t === '暂无订单') el.textContent = '暂无数据';
      else if (t === '站点未配置任何支付方式!') el.textContent = '站点未配置任何支付方式！';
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
    setTimeout(function () { pending = false; run(); }, 120);
  }

  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { setTimeout(run, 400); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
})();
