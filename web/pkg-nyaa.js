/* pkg-nyaa.js —— 套餐管理页按参考站（nyaa）补细节：
   1) 排序列：24x24 antd holder 拖拽手柄（原为 15px 小图标）
   2) 操作列：编辑 / 上移 / 删除，补一个 antd arrow-up 按钮（32x32）
   3) 可用流量：数值统一两位小数（5 GiB -> 5.00 GiB）
   4) 类型补「1 」前缀、价格整数去 .00
   图标 path 取自参考站 DOM 原文，viewBox 64 64 896 896 */
(function () {
  var HOLDER = 'M300 276.5a56 56 0 1056-97 56 56 0 00-56 97zm0 284a56 56 0 1056-97 56 56 0 00-56 97zM640 228a56 56 0 10112 0 56 56 0 00-112 0zm0 284a56 56 0 10112 0 56 56 0 00-112 0zM300 844.5a56 56 0 1056-97 56 56 0 00-56 97zM640 796a56 56 0 10112 0 56 56 0 00-112 0z';
  var ARROWUP = 'M400 317.7h73.9V656c0 4.4 3.6 8 8 8h60c4.4 0 8-3.6 8-8V317.7H624c6.7 0 10.4-7.7 6.3-12.9L518.3 163a8 8 0 00-12.6 0l-112 141.7c-4.1 5.3-.4 13 6.3 13zM878 626h-60c-4.4 0-8 3.6-8 8v154H214V634c0-4.4-3.6-8-8-8h-60c-4.4 0-8 3.6-8 8v198c0 17.7 14.3 32 32 32h684c17.7 0 32-14.3 32-32V634c0-4.4-3.6-8-8-8z';

  function svg(d) {
    return '<svg viewBox="64 64 896 896" width="14" height="14" fill="currentColor" focusable="false" aria-hidden="true"><path d="' + d + '"></path></svg>';
  }

  function css() {
    if (document.getElementById('nyPkgCss')) return;
    var st = document.createElement('style');
    st.id = 'nyPkgCss';
    st.textContent = [
      '#view table tbody td>.ny-pkgholder{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:4px;background:transparent;color:rgba(0,0,0,.45);cursor:move;line-height:0}',
      '#view table tbody td>.ny-pkgholder:hover{background:rgba(0,0,0,.06);color:rgba(0,0,0,.65)}',
      'html.dark #view table tbody td>.ny-pkgholder{color:rgba(255,255,255,.45)}',
      'html.dark #view table tbody td>.ny-pkgholder:hover{background:rgba(255,255,255,.08)}',
      '#view table tbody td .icon-btn.ny-pkgup{width:32px;height:32px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function isPkg() {
    var ths = [].slice.call(document.querySelectorAll('#view table thead th')).map(function (t) { return (t.innerText || '').trim(); });
    return ths.length > 3 && ths.indexOf('排序') === 0 && ths.indexOf('可用流量') > -1;
  }

  function fmtGBText(td, idxCols) {
    if (!td) return;
    var txt = (td.textContent || '').trim();
    var m = /^([\d.]+)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB)$/.exec(txt);
    if (!m) {
      if (idxCols < 0) return;
      var el = td.children[idxCols];
      if (!el) return;
      txt = (el.textContent || '').trim();
      m = /^([\d.]+)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB)$/.exec(txt);
      if (!m) return;
      var out2 = Number(m[1]).toFixed(2) + ' ' + m[2];
      if (txt !== out2) el.textContent = out2;
      return;
    }
    var out = Number(m[1]).toFixed(2) + ' ' + m[2];
    if (txt !== out) td.textContent = out;
  }

  function patch() {
    if (!isPkg()) return;
    css();
    var head = [].slice.call(document.querySelectorAll('#view table thead th')).map(function (t) { return (t.innerText || '').trim(); });
    var trafIdx = head.indexOf('可用流量');
    var typeIdx = head.indexOf('类型');
    var priceIdx = head.indexOf('价格');
    var rows = document.querySelectorAll('#view table tbody tr');
    [].forEach.call(rows, function (tr) {
      var tds = tr.children;
      if (!tds || !tds.length) return;
      var td0 = tds[0];
      var hb = td0.querySelector('.ny-pkgholder');
      if (!hb) {
        var idEl = tr.querySelector('[data-id]');
        var id = idEl && idEl.dataset ? idEl.dataset.id : '';
        td0.innerHTML = '<button type="button" class="ny-pkgholder" data-pkg-grip="' + (id || '') + '" title="拖动排序">' + svg(HOLDER) + '</button>';
      }
      var last = tds[tds.length - 1];
      if (last && !last.querySelector('.ny-pkgup')) {
        var ed = last.querySelector('[data-act="edit-pkg"]');
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'icon-btn ny-pkgup';
        b.title = '上移';
        b.setAttribute('data-act', 'move-up-pkg');
        if (ed && ed.dataset.id) b.setAttribute('data-id', ed.dataset.id);
        b.innerHTML = svg(ARROWUP);
        if (ed && ed.nextSibling) last.insertBefore(b, ed.nextSibling);
        else last.appendChild(b);
      }
      [].forEach.call(last.querySelectorAll('button'), function (btn) {
        if ((btn.title || '').trim() === '导出') btn.style.setProperty('display', 'none', 'important');
      });
      if (trafIdx > -1) fmtGBText(tds[trafIdx], 0);
      if (typeIdx > -1 && tds[typeIdx]) {
        var tEl = tds[typeIdx];
        var tv = (tEl.textContent || '').trim();
        if (/^(日付|月付|年付|流量)$/.test(tv)) tEl.textContent = '1 ' + tv;
      }
      if (priceIdx > -1 && tds[priceIdx]) {
        var pEl = tds[priceIdx];
        var pv = (pEl.textContent || '').trim();
        var pm = /^([\d.]+)\s*元$/.exec(pv);
        if (pm) {
          var num = Number(pm[1]);
          var nv = (num % 1 === 0 ? String(num) : num.toFixed(2)) + ' 元';
          if (pv !== nv) pEl.textContent = nv;
        }
      }
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-act="move-up-pkg"]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    var id = Number(btn.getAttribute('data-id') || 0);
    if (!id) return;
    (async function () {
      try {
        var r = await api('/admin/packages');
        var list = (r && r.list ? r.list : (r && r.data && r.data.list) || []).slice();
        if (!list.length) return;
        var idx = -1;
        for (var i = 0; i < list.length; i++) if (Number(list[i].id) === id) idx = i;
        if (idx <= 0) { if (window.toast) toast('已在最前'); return; }
        var it = list.splice(idx, 1)[0];
        list.splice(idx - 1, 0, it);
        for (var j = 0; j < list.length; j++) {
          var p = list[j];
          var sort = (j + 1) * 10;
          if (Number(p.sort) === sort) continue;
          await api('/admin/packages/' + p.id, {
            method: 'PUT',
            body: {
              name: p.name, type: p.type, group_id: p.group_id, traffic_gb: p.traffic_gb,
              max_rules: p.max_rules, speed_mbps: p.speed_mbps, price: p.price,
              days: p.days, hidden: p.hidden, sort: sort
            }
          });
        }
        if (window.render) await render('admin/packages');
        else location.reload();
        setTimeout(patch, 60);
        setTimeout(patch, 400);
      } catch (err) {
        if (window.toast) toast('排序失败：' + (err && err.message ? err.message : err));
      }
    })();
  }, true);

  var mo = new MutationObserver(function () { patch(); });
  function bind() {
    var v = document.getElementById('view');
    if (v) mo.observe(v, { childList: true, subtree: true });
    patch();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
  setTimeout(patch, 300);
  setTimeout(patch, 1200);
  window.addEventListener('hashchange', function () { setTimeout(patch, 200); setTimeout(patch, 900); });
})();
