'use strict';
/* 设备组表头全选：参考站表头首列是「Select all」，点一下就勾全表。
   只补这一个格子，不动操作列那 5 个按键。 */

(function () {
  function paint() {
    /* 只在设备组页生效：用户管理/规则等表格参考站没有这一格，别乱加 */
    if (!/device/i.test(location.hash || '')) return;
    const t = document.querySelector('#view table');
    if (!t) return;
    const hr = t.querySelector('thead tr');
    if (!hr) return;
    const h = (t.querySelector('thead') || {}).innerText || '';
    if (!/设备|分组/.test(h)) return;
    const first = hr.children[0];
    if (!first || first.dataset.dhDone === '1') return;
    first.dataset.dhDone = '1';
    if (first.querySelector('input[type=checkbox]')) return;
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.title = '全选';
    box.style.cssText = 'cursor:pointer';
    box.addEventListener('click', (e) => {
      e.stopPropagation();
      const rows = Array.prototype.slice.call(t.querySelectorAll('tbody tr'));
      rows.forEach((tr) => {
        const c = tr.querySelector('input[type=checkbox]');
        if (c && c.checked !== box.checked) c.click();
      });
    });
    first.appendChild(box);
  }

  const view = document.getElementById('view');
  if (view) new MutationObserver(() => paint()).observe(view, { childList: true, subtree: true });
  setTimeout(paint, 1000);
  setTimeout(paint, 2400);
})();
