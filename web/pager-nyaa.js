/* pager-nyaa.js —— 分页区按参考站（nyaa / antd Pagination）复刻：
   [共 N 条] [‹] [1][2][3][4][5][•••][N] [›] [20 条/页 ▾]
   兼容两种现有分页结构：
   a) .ut-pager（users-table.js：共 N 条 + 上一页/页码下拉/下一页 + 条页下拉）
   b) .card-toolbar + 「第 X / Y 页，共 N 条」（旧页面渲染：只有上一页/下一页按钮）
   两种都只替换“外观”，翻页仍走原来的隐藏控件，不改业务逻辑。
   图标 path / 颜色 / 尺寸取自参考站 computed style 与 svg 原文 */
(function () {
  var LEFT = 'M724 218.3V141c0-6.7-7.7-10.4-12.9-6.3L260.3 486.8a31.86 31.86 0 000 50.3l450.8 352.1c5.3 4.1 12.9.4 12.9-6.3v-77.3c0-4.9-2.3-9.6-6.1-12.6l-360-281 360-281.1c3.8-3 6.1-7.7 6.1-12.6z';
  var RIGHT = 'M765.7 486.8L314.9 134.7A7.97 7.97 0 00302 141v77.3c0 4.9 2.3 9.6 6.1 12.6l360 281.1-360 281.1c-3.9 3-6.1 7.7-6.1 12.6V883c0 6.7 7.7 10.4 12.9 6.3l450.8-352.1a31.96 31.96 0 000-50.4z';
  var CARET = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1024 1024' width='12' height='12' fill='%23bfbfbf'><path d='M840.4 300H183.6c-19.7 0-30.7 20.8-18.5 35l328.4 380.8c9.4 10.9 27.5 10.9 37 0L858.9 335c12.2-14.2 1.2-35-18.5-35z'/></svg>\")";

  function css() {
    if (document.getElementById('nyPagerCss')) return;
    var st = document.createElement('style');
    st.id = 'nyPagerCss';
    st.textContent = [
      '#view .ut-pager{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '#view .ny-pager{display:flex;align-items:center;gap:8px;list-style:none;margin:0;padding:0;height:32px}',
      '#view .card-toolbar{justify-content:flex-end!important}',
      '#view .ny-pager>li{list-style:none;display:inline-flex;align-items:center}',
      '#view .ny-pager .ny-pg-total{font-size:14px;line-height:30px;color:rgba(0,0,0,.88);white-space:nowrap}',
      '#view .ny-pg-btn{min-width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;padding:0 6px;border:1px solid transparent;border-radius:6px;background:transparent;color:rgba(0,0,0,.88);font-size:14px;line-height:30px;cursor:pointer;font-family:inherit}',
      '#view .ny-pg-btn:hover{border-color:transparent;background:rgba(0,0,0,.06);color:rgba(0,0,0,.88)}',
      '#view .ny-pg-btn.is-active{border-color:#1677ff;background:#fff;font-weight:600;color:rgba(0,0,0,.88)}',
      '#view .ny-pg-btn:disabled,#view .ny-pg-btn[disabled]{color:rgba(0,0,0,.25);cursor:not-allowed;background:transparent;border-color:transparent}',
      '#view .ny-pg-btn svg{width:12px;height:12px;fill:currentColor;display:block}',
      '#view .ny-pg-btn.is-jump{letter-spacing:1px}',
      '#view select.ny-pager-size{width:94px;min-width:94px;height:32px;border:1px solid #d9d9d9;border-radius:6px;background:#fff;font-size:14px;color:rgba(0,0,0,.88);padding:0 26px 0 11px;-webkit-appearance:none;appearance:none;background-image:' + CARET + ';background-repeat:no-repeat;background-position:right 9px center;cursor:pointer}',
      '#view select.ny-pager-size:focus{border-color:#1677ff;outline:0}',
      'html.dark #view .ny-pager .ny-pg-total,html.dark #view .ny-pg-btn{color:rgba(255,255,255,.85)}',
      'html.dark #view .ny-pg-btn:hover{background:rgba(255,255,255,.1)}',
      'html.dark #view .ny-pg-btn.is-active{background:transparent;border-color:#1677ff}',
      'html.dark #view .ny-pg-btn:disabled{color:rgba(255,255,255,.25)}',
      'html.dark #view select.ny-pager-size{background-color:#141414;border-color:#424242;color:rgba(255,255,255,.85)}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function svg(d) {
    return '<svg viewBox="64 64 896 896" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="' + d + '"></path></svg>';
  }

  /* antd 分页项计算：总页数 > 7 时折叠成 ••• */
  function listOf(cur, pages) {
    var out = [];
    if (pages <= 7) {
      for (var i = 1; i <= pages; i++) out.push(i);
      return out;
    }
    if (cur <= 4) {
      for (var a = 1; a <= 5; a++) out.push(a);
      out.push('jump-next');
      out.push(pages);
      return out;
    }
    if (cur >= pages - 3) {
      out.push(1);
      out.push('jump-prev');
      for (var b = pages - 4; b <= pages; b++) out.push(b);
      return out;
    }
    out.push(1);
    out.push('jump-prev');
    out.push(cur - 1);
    out.push(cur);
    out.push(cur + 1);
    out.push('jump-next');
    out.push(pages);
    return out;
  }

  function buildUl(cur, pages, total) {
    var ul = document.createElement('ul');
    ul.className = 'ny-pager';
    var html = '<li><span class="ny-pg-total">共 ' + total + ' 条</span></li>';
    html += '<li><button type="button" class="ny-pg-btn" data-ny-page="prev"' + (cur <= 1 ? ' disabled' : '') + ' aria-label="上一页">' + svg(LEFT) + '</button></li>';
    listOf(cur, pages).forEach(function (it) {
      if (it === 'jump-prev' || it === 'jump-next') {
        html += '<li><button type="button" class="ny-pg-btn is-jump" data-ny-page="jump" data-dir="' + (it === 'jump-next' ? '1' : '-1') + '">•••</button></li>';
      } else {
        html += '<li><button type="button" class="ny-pg-btn' + (it === cur ? ' is-active' : '') + '" data-ny-page="goto" data-no="' + it + '">' + it + '</button></li>';
      }
    });
    html += '<li><button type="button" class="ny-pg-btn" data-ny-page="next"' + (cur >= pages ? ' disabled' : '') + ' aria-label="下一页">' + svg(RIGHT) + '</button></li>';
    ul.innerHTML = html;
    ul.dataset.cur = String(cur);
    ul.dataset.pages = String(pages);
    ul.dataset.total = String(total);
    return ul;
  }

  function sameAs(ul, cur, pages, total) {
    return !!ul && ul.dataset.cur === String(cur) && ul.dataset.pages === String(pages) && ul.dataset.total === String(total);
  }

  /* ---------- A. .ut-pager（users-table） ---------- */
  function syncUt() {
    var pager = document.querySelector('#view .ut-pager');
    if (!pager) return false;
    var sel = pager.querySelector('select[data-ut-page="sel"]');
    var sizeSel = pager.querySelector('select[data-ut-page="size"]');
    if (!sel || !sizeSel) return false;
    css();

    var pages = sel.options.length || 1;
    var cur = Number(sel.value) || 1;

    var span = null;
    for (var si = 0; si < pager.children.length; si++) {
      var c = pager.children[si];
      if (c.tagName !== 'SPAN') continue;
      if (c.getAttribute('data-ny-orig') === '1') { span = c; break; }
      if (!c.classList.contains('ny-pg-total')) { span = c; span.setAttribute('data-ny-orig', '1'); break; }
    }
    var m = span ? /\d+/.exec((span.textContent || '').trim()) : null;
    var total = m ? m[0] : '0';

    sel.style.setProperty('display', 'none', 'important');
    if (span) span.style.setProperty('display', 'none', 'important');
    [].forEach.call(pager.querySelectorAll('button[data-ut-page]'), function (b) {
      b.style.setProperty('display', 'none', 'important');
    });
    sizeSel.classList.add('ny-pager-size');

    var old = pager.querySelector('.ny-pager');
    if (sameAs(old, cur, pages, total)) return true;
    if (old) old.remove();
    pager.insertBefore(buildUl(cur, pages, total), pager.firstChild);
    return true;
  }

  /* ---------- B. 旧结构：.card-toolbar「第 X / Y 页，共 N 条」 ---------- */
  var TOTRE = /第\s*(\d+)\s*\/\s*(\d+)\s*页，共\s*(\d+)\s*条/;

  function syncLegacy() {
    var bar = null;
    var bars = document.querySelectorAll('#view .card-toolbar');
    for (var i = 0; i < bars.length; i++) {
      if (TOTRE.test(bars[i].textContent || '')) { bar = bars[i]; break; }
    }
    if (!bar) return false;
    var mm = TOTRE.exec(bar.textContent || '');
    if (!mm) return false;
    css();
    var cur = Number(mm[1]), pages = Number(mm[2]), total = Number(mm[3]);

    [].forEach.call(bar.querySelectorAll('button, span'), function (el) {
      el.style.setProperty('display', 'none', 'important');
    });

    var old = bar.querySelector('.ny-pager');
    if (sameAs(old, cur, pages, total)) return true;
    if (old) old.remove();
    bar.insertBefore(buildUl(cur, pages, total), bar.firstChild);
    return true;
  }

  function sync() {
    if (syncUt()) return;
    syncLegacy();
  }

  /* ---------- 点击 ---------- */
  async function jumpLegacy(target) {
    var guard = 0;
    while (guard++ < 40) {
      var bar = null;
      var bars = document.querySelectorAll('#view .card-toolbar');
      for (var i = 0; i < bars.length; i++) {
        if (TOTRE.test(bars[i].textContent || '')) { bar = bars[i]; break; }
      }
      if (!bar) return;
      var mm = TOTRE.exec(bar.textContent || '');
      if (!mm) return;
      var cur = Number(mm[1]), pages = Number(mm[2]);
      if (cur === target) return;
      var btns = [].slice.call(bar.querySelectorAll('[data-act="user-page"]'));
      var btn = null;
      for (var j = 0; j < btns.length; j++) if (Number(btns[j].dataset.id) === target) { btn = btns[j]; break; }
      if (!btn) {
        var want = cur + (target > cur ? 1 : -1);
        for (var k = 0; k < btns.length; k++) if (Number(btns[k].dataset.id) === want) { btn = btns[k]; break; }
      }
      if (!btn || btn.disabled) return;
      btn.click();
      await new Promise(function (r) { setTimeout(r, 380); });
      if (target < 1 || target > pages) return;
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ny-page]');
    if (!b || b.disabled) return;
    e.preventDefault();
    e.stopPropagation();
    var ul = b.closest('.ny-pager');
    if (!ul) return;
    var host = ul.parentElement;
    var kind = b.dataset.nyPage;
    var cur = Number(ul.dataset.cur) || 1;
    var pages = Number(ul.dataset.pages) || 1;
    var target = cur;
    if (kind === 'goto') target = Number(b.dataset.no) || cur;
    else if (kind === 'jump') target = Math.max(1, Math.min(pages, cur + (Number(b.dataset.dir) || 1) * 5));
    else if (kind === 'prev') target = Math.max(1, cur - 1);
    else if (kind === 'next') target = Math.min(pages, cur + 1);

    var s = host.querySelector && host.querySelector('select[data-ut-page="sel"]');
    if (s) {
      if (kind === 'prev' || kind === 'next') {
        var pb = host.querySelector('button[data-ut-page="' + kind + '"]');
        if (pb) { pb.click(); return; }
      }
      s.value = String(target);
      s.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    jumpLegacy(target);
  }, true);

  var timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(sync, 40);
  }
  function bind() {
    var v = document.getElementById('view');
    if (v) new MutationObserver(schedule).observe(v, { childList: true, subtree: true });
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
  setTimeout(sync, 300);
  setTimeout(sync, 1200);
  setTimeout(sync, 2600);
  window.addEventListener('hashchange', schedule);
})();
