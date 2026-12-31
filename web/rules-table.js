'use strict';
/* 转发规则表格补齐：表头排序 caret、状态列筛选漏斗、底部分页、表头全选
   全部在前端 DOM 层完成，不改后端接口；rules-v4.js 重渲染后自动重新套用。
   注意：排序会移动 tbody 里的行，移动本身又会触发 MutationObserver，
   所以用「行 id 签名」判断是否真的需要重排，避免自激循环。 */

(function () {
  const state = { key: '', dir: 0, status: '', page: 1, size: 10 };
  window.__rtState = state;
  let lastSig = '';

  const toGiB = (txt) => {
    const m = String(txt || '').match(/([\d.]+)\s*(GiB|MiB|KiB|B)?/i);
    if (!m) return 0;
    let v = parseFloat(m[1]) || 0;
    const u = (m[2] || 'GiB').toLowerCase();
    if (u === 'mib') v = v / 1024;
    else if (u === 'kib') v = v / 1048576;
    else if (u === 'b') v = v / 1073741824;
    return v;
  };

  const table = () => {
    const t = document.querySelector('#view table.tb') || document.querySelector('#view table');
    if (!t) return null;
    const hr = t.querySelector('thead tr');
    /* 只接管「转发规则」那张表（表头含规则名），别把设备组表也套上分页 */
    if (!hr || !/规则名/.test(hr.innerText || '')) return null;
    return t;
  };
  const col = (tr, i) => (tr.children[i] ? (tr.children[i].innerText || '').trim() : '');
  const allRows = () => {
    const t = table();
    return t ? Array.prototype.slice.call(t.querySelectorAll('tbody tr')) : [];
  };
  const sigOf = (rows) => rows.map((tr) => tr.dataset.id || (tr.querySelector('input[type=checkbox]') || {}).value || tr.innerText.slice(0, 12)).join(',');
  const keyOf = (tr, key) => {
    if (key === 'name') return col(tr, 1);
    if (key === 'entry') return col(tr, 2);
    if (key === 'out') return col(tr, 3);
    if (key === 'traffic') return toGiB(col(tr, 4));
    return '';
  };
  const TABLE_MAP = { 规则名: 'name', 入口: 'entry', 出口: 'out', 已用流量: 'traffic' };
  const rowsOfPage = () => allRows().filter((tr) => tr.style.display !== 'none');

  /* ---------- 表头 ---------- */
  function decorateHead() {
    const t = table();
    if (!t) return;
    const headRow = t.querySelector('thead tr');
    if (!headRow || headRow.dataset.rtDone === '1') return;
    headRow.dataset.rtDone = '1';

    Array.prototype.forEach.call(headRow.children, (th) => {
      const txt = th.innerText.trim();
      if (th.children.length === 0 && txt === '') {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.title = '全选本页';
        box.style.cssText = 'cursor:pointer';
        box.addEventListener('click', (e) => {
          e.stopPropagation();
          const on = box.checked;
          rowsOfPage().forEach((tr) => {
            const c = tr.querySelector('input[type=checkbox]');
            if (c && c.checked !== on) c.click();
          });
        });
        th.appendChild(box);
        return;
      }
      const key = TABLE_MAP[txt];
      if (key) {
        th.style.cursor = 'pointer';
        th.style.userSelect = 'none';
        const caret = document.createElement('span');
        caret.dataset.caret = key;
        caret.textContent = ' ⇅';
        caret.style.cssText = 'opacity:.45;font-size:11px';
        th.appendChild(caret);
        th.addEventListener('click', () => {
          if (state.key !== key) { state.key = key; state.dir = 1; }
          else state.dir = state.dir === 1 ? 2 : (state.dir === 2 ? 0 : 1);
          paintCarets();
          apply(true);
        });
        return;
      }
      if (txt === '状态') {
        th.style.position = 'relative';
        const funnel = document.createElement('span');
        funnel.textContent = ' ⏷';
        funnel.title = '筛选状态';
        funnel.style.cssText = 'cursor:pointer;opacity:.55;font-size:11px';
        funnel.addEventListener('click', (e) => { e.stopPropagation(); openFilter(funnel); });
        th.appendChild(funnel);
      }
    });
    paintCarets();
  }

  function paintCarets() {
    Array.prototype.forEach.call(document.querySelectorAll('#view thead [data-caret]'), (c) => {
      const on = c.dataset.caret === state.key && state.dir;
      c.textContent = on ? (state.dir === 1 ? ' ▲' : ' ▼') : ' ⇅';
      c.style.opacity = on ? '.9' : '.45';
    });
  }

  function openFilter(anchor) {
    const old = document.getElementById('rtFilter');
    if (old) { old.remove(); return; }
    const box = document.createElement('div');
    box.id = 'rtFilter';
    box.style.cssText = 'position:absolute;top:100%;left:0;z-index:500;background:#fff;border:1px solid #e5e9f0;border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.12);padding:4px;min-width:110px';
    ['', '正常', '暂停'].forEach((v) => {
      const it = document.createElement('div');
      it.textContent = v === '' ? '全部状态' : v;
      it.style.cssText = 'padding:6px 10px;cursor:pointer;border-radius:6px;font-size:13px' + (state.status === v ? ';background:#f2f6ff;color:#2563eb' : '');
      it.addEventListener('click', (e) => {
        e.stopPropagation();
        state.status = v;
        state.page = 1;
        box.remove();
        apply(true);
      });
      box.appendChild(it);
    });
    anchor.parentElement.appendChild(box);
    setTimeout(() => {
      document.addEventListener('click', function hide() {
        const el = document.getElementById('rtFilter');
        if (el) el.remove();
        document.removeEventListener('click', hide);
      }, { once: true });
    }, 0);
  }

  /* ---------- 过滤 + 排序 + 分页 ---------- */
  function apply(force) {
    const t = table();
    if (!t) return;
    const rows = allRows();
    if (!rows.length) { renderPager(0, 1); return; }

    rows.forEach((tr) => {
      tr.dataset.rtHide = state.status && col(tr, 5) !== state.status ? '1' : '0';
    });

    if (state.dir) {
      const want = rows.filter((tr) => tr.dataset.rtHide !== '1').slice();
      want.sort((a, b) => {
        const x = keyOf(a, state.key);
        const y = keyOf(b, state.key);
        const r = (typeof x === 'number' || typeof y === 'number')
          ? (x || 0) - (y || 0)
          : String(x).localeCompare(String(y), 'zh-Hans-CN');
        return state.dir === 1 ? r : -r;
      });
      const tb = t.querySelector('tbody');
      const current = rows.map((tr) => tr);
      const needMove = want.some((tr, i) => tr !== current[i]);
      if (needMove) want.forEach((tr) => tb.appendChild(tr));
    }

    const visible = allRows().filter((tr) => tr.dataset.rtHide !== '1');
    const total = visible.length;
    const pages = Math.max(1, Math.ceil(total / state.size));
    if (state.page > pages) state.page = pages;
    if (state.page < 1) state.page = 1;
    allRows().forEach((tr) => { tr.style.display = 'none'; });
    visible.slice((state.page - 1) * state.size, state.page * state.size)
      .forEach((tr) => { tr.style.display = ''; });
    lastSig = sigOf(allRows());
    renderPager(total, pages);
  }

  function renderPager(total, pages) {
    const t = table();
    if (!t) return;
    let bar = document.getElementById('rtPager');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'rtPager';
      bar.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 4px;font-size:13px;color:#475467';
      t.parentElement.insertBefore(bar, t.nextSibling);
    }
    bar.innerHTML = `<span>共 ${total} 条</span>
      <button type="button" class="btn btn-sm" data-page="prev" ${state.page <= 1 ? 'disabled' : ''}>上一页</button>
      <select class="input" data-page="sel" style="width:auto;padding:2px 6px">${Array.from({ length: pages }, (_, i) => `<option value="${i + 1}"${state.page === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>
      <button type="button" class="btn btn-sm" data-page="next" ${state.page >= pages ? 'disabled' : ''}>下一页</button>
      <select class="input" data-page="size" style="width:auto;padding:2px 6px">${[10, 20, 50, 100].map((n) => `<option value="${n}"${state.size === n ? ' selected' : ''}>${n} 条/页</option>`).join('')}</select>`;
    bar.onclick = (e) => {
      const b = e.target.closest('button[data-page]');
      if (!b || b.disabled) return;
      if (b.dataset.page === 'prev') state.page = Math.max(1, state.page - 1);
      else if (b.dataset.page === 'next') state.page = Math.min(pages, state.page + 1);
      apply(true);
    };
    bar.onchange = (e) => {
      const s = e.target.closest('select[data-page]');
      if (!s) return;
      if (s.dataset.page === 'sel') state.page = Number(s.value) || 1;
      if (s.dataset.page === 'size') { state.size = Number(s.value) || 10; state.page = 1; }
      apply(true);
    };
  }

  const view = document.getElementById('view');
  if (view) {
    let timer = null;
    new MutationObserver(() => {
      if (!table()) return;
      decorateHead();
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const sig = sigOf(allRows());
        if (sig !== lastSig) apply(true);
      }, 120);
    }).observe(view, { childList: true, subtree: true });
  }
  setTimeout(() => { if (table()) { decorateHead(); apply(true); } }, 1200);
})();
