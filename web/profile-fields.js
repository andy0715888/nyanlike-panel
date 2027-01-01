/* profile-fields.js —— 个人中心「用户信息」按参考站 12 行对齐
   参考站顺序：用户名 / 用户类型 / 用户组 / 套餐 / 套餐失效 / 续费价格 /
               流量 / 最大规则数 / IP 限制 / 钱包余额 / Telegram 关联 / 推送信息
   我方渲染器有两套行结构（.set-row 与 .ny-info-row），这里都兼容；
   多出来的「账号限速 / 邀请码 / 注册时间」参考站没有，删掉；
   缺的「续费价格 / IP 限制 / Telegram 关联 / 推送信息」补上占位行。 */
(function () {
  'use strict';
  var ORDER = ['用户名', '用户类型', '用户组', '套餐', '套餐失效', '续费价格', '流量',
    '最大规则数', 'IP 限制', '钱包余额', 'Telegram 关联', '推送信息'];

  function findInfoCard() {
    var cards = document.querySelectorAll('#view .card');
    for (var i = 0; i < cards.length; i++) {
      var h = cards[i].querySelector('h2,.card-title');
      if (h && (h.textContent || '').indexOf('用户信息') >= 0) return cards[i];
    }
    return null;
  }

  function rowKind(card) {
    if (card.querySelector('.set-row')) return 'set';
    if (card.querySelector('.ny-info-row')) return 'info';
    return null;
  }

  function makeRow(kind, label, html) {
    var d = document.createElement('div');
    if (kind === 'set') {
      d.className = 'set-row';
      d.innerHTML = '<label>' + label + '</label><div>' + html + '</div>';
    } else {
      d.className = 'ny-info-row';
      d.innerHTML = '<span class="ny-info-lb">' + label + '</span><span class="ny-info-vl">' + html + '</span>';
    }
    return d;
  }

  function placeholderHtml(name) {
    var b = function (t) {
      return '<button class="btn" data-act="todo" style="height:28px;padding:0 10px;font-size:13px">' + t + '</button>';
    };
    if (name === '续费价格') return '— 元 ' + b('立即续费');
    if (name === 'IP 限制') return '不限';
    if (name === 'Telegram 关联') return '未关联 ' + b('关联');
    if (name === '推送信息') return b('设置');
    return '-';
  }

  function reorderInfo() {
    var card = findInfoCard();
    if (!card) return;
    var kind = rowKind(card);
    if (!kind) return;
    var sel = kind === 'set' ? '.set-row' : '.ny-info-row';
    var rows = Array.prototype.slice.call(card.querySelectorAll(sel));
    if (!rows.length) return;
    if (card.dataset.nySort === '1') return;

    var map = {};
    rows.forEach(function (r) {
      var lb = r.querySelector('.ny-info-lb') || r.querySelector('label');
      if (lb) map[(lb.textContent || '').trim()] = r;
    });
    if (!map['用户名']) return;
    card.dataset.nySort = '1';

    var host = rows[0].parentNode;
    var keep = ORDER.map(function (name) {
      return map[name] || makeRow(kind, name, placeholderHtml(name));
    });
    rows.forEach(function (r) {
      if (keep.indexOf(r) < 0 && r.parentNode) r.parentNode.removeChild(r);
    });
    keep.forEach(function (r) { host.appendChild(r); });
  }

  function run() {
    var view = document.getElementById('view');
    if (!view) return;
    reorderInfo();
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; run(); }, 90);
  }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { setTimeout(run, 380); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
})();
