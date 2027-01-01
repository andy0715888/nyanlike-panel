'use strict';
/* 表头图标 + 工具栏对齐参考站：
   1) 排序占位字符 ⇅ / ▲ / ▼ → antd caret-up + caret-down 双箭头
   2) 筛选占位字符 ⏷ → antd filter 漏斗图标
   3) 去掉参考站没有的用户管理内联搜索框（搜索走「搜索规则」按钮）
*/
(function () {
  if (window.__nyHeadIcons) return;
  window.__nyHeadIcons = true;

  const P = {
    up: 'M858.9 689L530.5 308.2c-9.4-10.9-27.5-10.9-37 0L165.1 689c-12.2 14.2-1.2 35 18.5 35h656.8c19.7 0 30.7-20.8 18.5-35z',
    down: 'M840.4 300H183.6c-19.7 0-30.7 20.8-18.5 35l328.4 380.8c9.4 10.9 27.5 10.9 37 0L858.9 335c12.2-14.2 1.2-35-18.5-35z',
    filter: 'M349 838c0 17.7 14.2 32 31.8 32h262.4c17.6 0 31.8-14.3 31.8-32V642H349v196zm531.1-684H143.9c-24.5 0-39.8 26.7-27.5 48l221.3 376h348.8l221.3-376c12.1-21.3-3.2-48-27.7-48z'
  };

  const css = `
.ny-sorter{display:inline-flex;flex-direction:column;justify-content:center;align-items:center;width:12px;height:20px;margin-left:4px;vertical-align:middle;line-height:1}
.ny-sorter svg{width:11px;height:8px;display:block;fill:currentColor;pointer-events:none}
.ny-funnel{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;vertical-align:middle}
.ny-funnel svg{width:12px;height:12px;display:block;fill:currentColor;pointer-events:none}
#view thead [data-ut-caret],#view thead [data-caret]{opacity:1!important;color:rgba(0,0,0,.29)}
#view thead [data-ut-filter],#view thead [data-ut-funnel]{opacity:1!important;color:rgba(0,0,0,.29)}
html.dark #view thead [data-ut-caret],html.dark #view thead [data-caret],
html.dark #view thead [data-ut-filter],html.dark #view thead [data-ut-funnel]{color:rgba(255,255,255,.35)}
`;

  const st = document.createElement('style');
  st.id = 'ny-head-icons-css';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function svg(kind, cls) {
    return `<svg class="${cls || ''}" viewBox="0 0 1024 1024" aria-hidden="true"><path d="${P[kind]}"/></svg>`;
  }

  function paintSorter(el) {
    const raw = (el.textContent || '').trim();
    if (!raw) return;
    let upOp = '.45', downOp = '.45';
    if (raw.indexOf('▲') >= 0 || raw.indexOf('↑') >= 0) { upOp = '1'; downOp = '.25'; }
    else if (raw.indexOf('▼') >= 0 || raw.indexOf('↓') >= 0) { downOp = '1'; upOp = '.25'; }
    el.textContent = '';
    const box = document.createElement('span');
    box.className = 'ny-sorter';
    box.innerHTML = `<svg viewBox="0 0 1024 1024" aria-hidden="true" style="fill:currentColor;opacity:${upOp}"><path d="${P.up}"/></svg>`
      + `<svg viewBox="0 0 1024 1024" aria-hidden="true" style="fill:currentColor;opacity:${downOp}"><path d="${P.down}"/></svg>`;
    el.appendChild(box);
  }

  function paintFunnel(el) {
    const raw = (el.textContent || '').trim();
    if (!raw || raw === '' || el.querySelector('svg')) return;
    el.textContent = '';
    const box = document.createElement('span');
    box.className = 'ny-funnel';
    box.innerHTML = svg('filter');
    el.appendChild(box);
  }

  function paint() {
    const ths = document.querySelectorAll('#view thead [data-ut-caret], #view thead [data-caret]');
    Array.prototype.forEach.call(ths, paintSorter);
    const funs = document.querySelectorAll('#view thead [data-ut-filter], #view thead [data-ut-funnel]');
    Array.prototype.forEach.call(funs, paintFunnel);
    /* 其它 ⏷ / ▾ 占位（规则表等） */
    Array.prototype.forEach.call(document.querySelectorAll('#view thead span'), (el) => {
      if (el.querySelector('svg')) return;
      const t = (el.textContent || '').trim();
      if (t === '⏷' || t === '▾' || t === '▼' && !el.dataset.utCaret) paintFunnel(el);
    });
  }

  function dropSearchBox() {
    const inp = document.querySelector('#view #userSearch');
    if (!inp) return;
    const wrap = inp.parentElement;
    if (wrap && wrap.querySelector('[data-act="search-user"]')) wrap.remove();
    else inp.remove();
  }

  function tick() {
    dropSearchBox();
    paint();
  }

  const obs = new MutationObserver(() => tick());
  function start() {
    const v = document.getElementById('view');
    if (!v) return setTimeout(start, 300);
    obs.observe(v, { childList: true, subtree: true, characterData: true });
    tick();
    let n = 0;
    const iv = setInterval(() => {
      tick();
      if (++n > 40) clearInterval(iv);
    }, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
