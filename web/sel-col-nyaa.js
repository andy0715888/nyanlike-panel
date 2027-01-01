/* sel-col-nyaa.js —— 选择列按参考站对齐（nyaa/NyanPass）
   参考站列表页第一列 = 32px 选择列：
     - 表头：18px 复选框（全选，空表时置灰），全选/半选随行内勾选联动
     - 行内：18px 复选框，居中
   只接管表头第一列为空 th 的普通表格；不碰 users-table.js 已接管（data-ut="1"）的卡片。 */
(function () {
  'use strict';
  var CSS_ID = 'nySelCss';

  function css() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = [
      '#view table input[type=checkbox]{width:18px!important;height:18px!important;min-width:18px;box-sizing:border-box;margin:0;cursor:pointer;accent-color:#1677ff;vertical-align:middle;}',
      '#view table th.ny-sel,#view table td.ny-sel{width:32px!important;min-width:32px!important;max-width:32px!important;text-align:center!important;padding-left:0!important;padding-right:0!important;}',
      '#view table th.ny-sel{cursor:pointer;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function enhance(table) {
    var ths = table.querySelectorAll('thead th');
    if (!ths.length) return;
    var th0 = ths[0];
    var boxes = table.querySelectorAll('tbody input[type=checkbox]');
    /* 没有勾选框也照样补表头选择列（参考站空表同样显示 32px 选择列） */
    if (!boxes.length && !table.querySelector('tbody td')) return;
    if (th0.dataset.nySel === '1') { sync(table); return; }
    if ((th0.textContent || '').trim() !== '' || th0.querySelector('input')) return;

    th0.classList.add('ny-sel');
    th0.dataset.nySel = '1';
    th0.innerHTML = '<input type="checkbox" class="ny-sel-all" aria-label="全选">';
    if (!boxes.length) {
      var all0 = th0.querySelector('input.ny-sel-all');
      if (all0) all0.disabled = true;
      table.querySelectorAll('tbody td:first-child').forEach(function (td) { td.classList.add('ny-sel'); });
      return;
    }
    table.querySelectorAll('tbody td:first-child').forEach(function (td) { td.classList.add('ny-sel'); });
    sync(table);
  }

  function sync(table) {
    var all = table.querySelector('thead input.ny-sel-all');
    if (!all) return;
    var boxes = Array.prototype.slice.call(table.querySelectorAll('tbody input[type=checkbox]'));
    var on = boxes.filter(function (b) { return b.checked; }).length;
    all.checked = boxes.length > 0 && on === boxes.length;
    all.indeterminate = on > 0 && on < boxes.length;
    all.disabled = boxes.length === 0;
  }

  function run() {
    css();
    var view = document.getElementById('view');
    if (!view) return;
    Array.prototype.forEach.call(view.querySelectorAll('table'), function (t) {
      if (t.closest('[data-ut="1"]')) return;
      enhance(t);
    });
  }

  document.addEventListener('click', function (e) {
    var all = e.target.closest('input.ny-sel-all');
    if (all) {
      var table = all.closest('table');
      var next = all.checked;
      Array.prototype.forEach.call(table.querySelectorAll('tbody input[type=checkbox]'), function (b) { b.checked = next; });
      all.indeterminate = false;
      return;
    }
  }, true);
  document.addEventListener('change', function (e) {
    var box = e.target;
    if (!box || box.type !== 'checkbox') return;
    var table = box.closest('table');
    if (!table || !table.querySelector('thead input.ny-sel-all')) return;
    sync(table);
  }, true);

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; run(); }, 60);
  }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { setTimeout(run, 300); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
  window.nySelRefresh = run;
})();
