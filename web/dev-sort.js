'use strict';
/* 设备组「拖拽排序」接管层
   参考站（nyaa）的排序交互：鼠标在某一行按住左键 → 上下拖 → 松手即保存。
   原 dev-page.js 走 HTML5 drag，且是把 draggable=true 设在 mousedown 里，同一次手势起不了原生 drag，
   所以实际拖不动。这里改用原生 mouse 事件，并在捕获阶段拦下 mousedown，整行任意位置都能按住拖。 */

(function () {
  let drag = null;
  let moved = false;

  function rowOf(target) {
    if (!target || !target.closest) return null;
    return target.closest('#nyDevBody tr[data-id]');
  }

  function rowsOf(tbody, skip) {
    return Array.prototype.filter.call(tbody.querySelectorAll('tr[data-id]'), (tr) => tr !== skip);
  }

  function onDown(e) {
    if (e.button !== 0) return;
    if (e.target.closest('button,a,input,textarea,select,label')) return;
    const tr = rowOf(e.target);
    if (!tr) return;
    drag = tr;
    moved = false;
    tr.classList.add('drag');
    document.body.style.cursor = 'grabbing';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    e.preventDefault();
    e.stopPropagation();
  }

  function onMove(e) {
    if (!drag) return;
    moved = true;
    const tbody = drag.parentElement;
    if (!tbody) return;
    const list = rowsOf(tbody, drag);
    let before = null;
    for (let i = 0; i < list.length; i++) {
      const r = list[i].getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) { before = list[i]; break; }
    }
    if (before) {
      if (drag.nextElementSibling !== before) tbody.insertBefore(drag, before);
    } else if (tbody.lastElementChild !== drag) {
      tbody.appendChild(drag);
    }
    Array.prototype.forEach.call(tbody.querySelectorAll('tr.over'), (x) => x.classList.remove('over'));
    const nxt = drag.nextElementSibling;
    if (nxt && nxt.getAttribute('data-id')) nxt.classList.add('over');
  }

  function onUp() {
    if (!drag) return;
    const tr = drag;
    drag = null;
    tr.classList.remove('drag');
    document.body.style.cursor = '';
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    const tbody = tr.parentElement;
    if (tbody) Array.prototype.forEach.call(tbody.querySelectorAll('tr.over'), (x) => x.classList.remove('over'));
    if (moved && tbody && typeof api === 'function') save(tbody);
  }

  async function save(tbody) {
    const ids = Array.prototype.map.call(tbody.querySelectorAll('tr[data-id]'), (tr) => Number(tr.getAttribute('data-id')));
    try {
      await api('/admin/devices/groups/sort', { method: 'POST', body: { ids } });
      toast('排序已保存');
    } catch (e) {
      toast((e && e.message) || '排序保存失败', 'err');
    }
  }

  /* 捕获阶段先接住 mousedown，避免与 dev-page.js 的旧拖拽监听叠加 */
  document.addEventListener('mousedown', onDown, true);
})();
