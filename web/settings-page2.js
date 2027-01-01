'use strict';
/* 管理 > 站点设置：按参考站 4 卡重做
   基本 / 站点公告 / 支付设置 / 邀请设置（定制功能）
   数据全部走 /admin/site（site 表 key-value），支付通道存 pay_channels(JSON)
*/
(function () {
  if (window.__nySetPage) return;
  window.__nySetPage = true;

  const css = `
#nySetPage .card{margin-bottom:16px}
.ny-sel{height:32px;min-width:220px;max-width:420px;flex:1;padding:4px 11px;border:1px solid #d9d9d9;border-radius:6px;
  font-size:14px;background:#fff;color:rgba(0,0,0,.88);box-sizing:border-box}
html.dark .ny-sel{background:#141414;border-color:#424242;color:rgba(255,255,255,.88)}
.ny-txt{width:100%;min-height:180px;padding:8px 11px;border:1px solid #d9d9d9;border-radius:6px;font-size:14px;line-height:1.7;
  background:#fff;color:rgba(0,0,0,.88);box-sizing:border-box;font-family:inherit;resize:vertical}
html.dark .ny-txt{background:#141414;border-color:#424242;color:rgba(255,255,255,.88)}
.ny-mini{height:26px;padding:0 10px;font-size:12px;border-radius:6px;border:1px solid #d9d9d9;background:#fff;cursor:pointer;color:rgba(0,0,0,.88)}
.ny-mini:hover{border-color:#1677ff;color:#1677ff}
.ny-mini.danger:hover{border-color:#ff4d4f;color:#ff4d4f}
html.dark .ny-mini{background:#141414;border-color:#424242;color:rgba(255,255,255,.88)}
.ny-toolbar{display:flex;align-items:center;gap:8px;margin:0 0 12px;flex-wrap:wrap}
.ny-pay-row td{vertical-align:middle}
.ny-code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.7;width:100%;min-height:220px;
  padding:8px 11px;border:1px solid #d9d9d9;border-radius:6px;box-sizing:border-box;background:#fff;color:rgba(0,0,0,.88)}
`;

  const st = document.createElement('style');
  st.id = 'ny-set-css';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function isSetPage() {
    return location.hash.indexOf('#/admin/settings') === 0;
  }

  function sw(id, checked) {
    return `<label class="ny-sw"><input type="checkbox" id="${id}"${checked ? ' checked' : ''}><i></i></label>`;
  }

  function sel(id, opts, cur) {
    return `<select class="ny-sel" id="${id}">${opts.map((o) => `<option value="${esc(o)}"${o === cur ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  }

  function row(label, ctrl, tip) {
    return `<div class="ny-row"><label>${label}${tip ? `<span class="ny-help" title="${tip}">?</span>` : ''}</label><div class="ny-ctl">${ctrl}</div></div>`;
  }

  function parseChannels(v) {
    try {
      const arr = typeof v === 'string' ? JSON.parse(v || '[]') : v;
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function payRows(list) {
    if (!list.length) return '<tr><td colspan="5" class="muted" style="text-align:center;padding:24px">暂无数据</td></tr>';
    return list.map((c, i) => `<tr class="ny-pay-row" data-idx="${i}">
      <td class="num">${i + 1}</td>
      <td>${esc(c.type || '-')}</td>
      <td>${esc(c.name || '-')}</td>
      <td>${c.enabled === false ? '否' : '是'}</td>
      <td style="white-space:nowrap">
        <button class="ny-mini" data-pay="edit" data-idx="${i}">编辑</button>
        <button class="ny-mini danger" data-pay="del" data-idx="${i}">删除</button></td></tr>`).join('');
  }

  function render(site) {
    const g = (k, d) => (site[k] === undefined || site[k] === null || site[k] === '' ? d : site[k]);
    const chs = parseChannels(site.pay_channels);

    return `<div id="nySetPage">
      <div class="card">
        <div class="card-h"><h2>基本</h2></div>
        <div class="ny-form">
          ${row('站点名称', `<input type="text" id="stName" value="${esc(g('name', 'NyanLike 转发面板'))}">`)}
          ${row('允许注册', sw('stAllowReg', !!g('allow_register', true)))}
          ${row('邀请注册策略', sel('stInvitePolicy', ['无限制', '仅邀请码注册', '关闭注册'], g('invite_policy', '无限制')))}
          ${row('注册验证码', sel('stCaptcha', ['无', '图形验证码'], g('register_captcha', '无')))}
          ${row('允许用户自带出口（单端隧道）', sw('stAllowOut', !!g('allow_user_out', true)))}
          ${row('允许 Looking Glass', sw('stAllowLg', !!g('allow_lg', true)))}
          ${row('诊断结果隐藏 IP', sel('stHideIp', ['对所有用户隐藏', '仅对普通用户隐藏', '不隐藏'], g('diag_hide_ip', '对所有用户隐藏')))}
          ${row('主题策略', sel('stTheme', ['优先显示经典主题', '强制经典主题', '强制透明主题'], g('theme_policy', '优先显示经典主题')), '控制普通用户可选的主题范围')}
          ${row('透明主题背景图 URL （横屏视角）', `<input type="text" id="stBgL" value="${esc(g('bg_landscape', ''))}">`)}
          ${row('透明主题背景图 URL （竖屏视角）', `<input type="text" id="stBgP" value="${esc(g('bg_portrait', ''))}">`)}
        </div>
        <div class="ny-actions"><button class="btn primary" id="stSaveBase">保 存</button></div>
      </div>

      <div class="card">
        <div class="card-h"><h2>站点公告</h2></div>
        <textarea class="ny-txt" id="stNotice" placeholder="支持 HTML，会按原样渲染到用户主页">${esc(g('notice', ''))}</textarea>
        <div class="ny-actions"><button class="btn primary" id="stSaveNotice">保 存</button></div>
      </div>

      <div class="card">
        <div class="card-h"><h2>支付设置</h2></div>
        <div class="ny-toolbar">
          <label style="width:200px;flex:0 0 200px;color:rgba(0,0,0,.88)">最小充值金额</label>
          <input class="ny-num" type="number" id="stMinRecharge" value="${Number(g('min_recharge', 1))}" style="width:120px;flex:0 0 120px">
          <span class="ny-unit">元</span>
        </div>
        <div class="ny-toolbar">
          <button class="btn" id="stAddPay">添加支付通道</button>
          <button class="btn" id="stEditJson">编辑支付设置 json</button>
        </div>
        <div class="table-wrap"><table class="tb">
          <thead><tr><th>排序</th><th>类型</th><th>名称</th><th>是否启用</th><th>操作</th></tr></thead>
          <tbody id="stPayBody">${payRows(chs)}</tbody>
        </table></div>
        <div class="ny-actions"><button class="btn primary" id="stSavePay">保 存</button></div>
      </div>

      <div class="card">
        <div class="card-h"><h2>邀请设置 (定制功能，若需使用请咨询作者)</h2></div>
        <div class="ny-form">
          ${row('启用邀请注册', sw('stInvOn', !!g('invite_enabled', false)))}
          ${row('循环返佣', sw('stInvLoop', !!g('invite_loop', false)), '被邀请人续费时邀请人继续获得返佣')}
          ${row('强制绑定 Telegram', sw('stInvForceTg', !!g('invite_force_tg', false)))}
          ${row('返佣比例 (%)', `<input class="ny-num" type="number" id="stInvRate" value="${Number(g('invite_rate', 0))}">`)}
        </div>
        <div class="ny-actions"><button class="btn primary" id="stSaveInvite">保 存</button></div>
      </div>
    </div>`;
  }

  function bind(root, stateRef) {
    const q = (id) => root.querySelector('#' + id);
    const save = async (body, msg) => {
      try { await api('/admin/site', { method: 'PUT', body }); toast(msg || '已保存'); }
      catch (e) { toast(e.message || '保存失败', 'err'); }
    };

    q('stSaveBase').addEventListener('click', () => save({
      name: q('stName').value.trim(),
      allow_register: q('stAllowReg').checked,
      invite_policy: q('stInvitePolicy').value,
      register_captcha: q('stCaptcha').value,
      allow_user_out: q('stAllowOut').checked,
      allow_lg: q('stAllowLg').checked,
      diag_hide_ip: q('stHideIp').value,
      theme_policy: q('stTheme').value,
      bg_landscape: q('stBgL').value.trim(),
      bg_portrait: q('stBgP').value.trim()
    }, '基本设置已保存'));

    q('stSaveNotice').addEventListener('click', () => save({ notice: q('stNotice').value }, '站点公告已保存'));

    const payState = stateRef;
    const redrawPay = () => {
      const body = q('stPayBody');
      if (body) body.innerHTML = payRows(payState.channels);
      bindPay();
    };
    function bindPay() {
      root.querySelectorAll('[data-pay]').forEach((b) => {
        b.addEventListener('click', () => {
          const idx = Number(b.getAttribute('data-idx'));
          const c = payState.channels[idx] || {};
          if (b.getAttribute('data-pay') === 'del') {
            payState.channels.splice(idx, 1);
            redrawPay();
            return;
          }
          openModal({
            title: '编辑支付通道',
            body: `<div class="ny-form">
              ${row('类型', `<input type="text" id="payType" value="${esc(c.type || '')}" placeholder="epay / stripe">`)}
              ${row('名称', `<input type="text" id="payName" value="${esc(c.name || '')}">`)}
              ${row('是否启用', sw('payOn', c.enabled !== false))}
            </div>`,
            onOk: () => {
              const m = document.getElementById('modalWrap');
              payState.channels[idx] = {
                type: (m.querySelector('#payType') || {}).value || '',
                name: (m.querySelector('#payName') || {}).value || '',
                enabled: !!(m.querySelector('#payOn') || {}).checked
              };
              redrawPay();
            }
          });
        });
      });
    }

    q('stAddPay').addEventListener('click', () => {
      openModal({
        title: '添加支付通道',
        body: `<div class="ny-form">
          ${row('类型', '<input type="text" id="payType" placeholder="epay / stripe">')}
          ${row('名称', '<input type="text" id="payName">')}
          ${row('是否启用', sw('payOn', true))}
        </div>`,
        onOk: () => {
          const m = document.getElementById('modalWrap');
          payState.channels.push({
            type: (m.querySelector('#payType') || {}).value || '',
            name: (m.querySelector('#payName') || {}).value || '',
            enabled: !!(m.querySelector('#payOn') || {}).checked
          });
          redrawPay();
        }
      });
    });

    q('stEditJson').addEventListener('click', () => {
      openModal({
        title: '编辑支付设置 json',
        body: `<textarea class="ny-code" id="payJson">${esc(JSON.stringify(payState.channels, null, 2))}</textarea>`,
        wide: true,
        onOk: () => {
          const m = document.getElementById('modalWrap');
          const txt = (m.querySelector('#payJson') || {}).value || '[]';
          try {
            const arr = JSON.parse(txt);
            if (!Array.isArray(arr)) throw new Error('必须是数组');
            payState.channels = arr;
            redrawPay();
          } catch (e) { toast('JSON 格式错误：' + e.message, 'err'); }
        }
      });
    });

    q('stSavePay').addEventListener('click', () => save({
      min_recharge: Number(q('stMinRecharge').value) || 0,
      pay_channels: payState.channels
    }, '支付设置已保存'));

    q('stSaveInvite').addEventListener('click', () => save({
      invite_enabled: q('stInvOn').checked,
      invite_loop: q('stInvLoop').checked,
      invite_force_tg: q('stInvForceTg').checked,
      invite_rate: Number(q('stInvRate').value) || 0
    }, '邀请设置已保存'));

    bindPay();
  }

  let tries = 0;
  let PAY = null; /* 模块级缓存：页面被其它层重绘后仍保留正在编辑的支付通道 */

  async function mount() {
    if (!isSetPage()) return;
    const view = document.getElementById('view');
    if (!view || view.querySelector('#nySetPage')) return;
    if (tries > 4) return;
    tries++;
    try {
      const d = await api('/admin/site');
      const site = (d && d.site) || {};
      if (!PAY) PAY = { channels: parseChannels(site.pay_channels) };
      const payState = PAY;
      site.pay_channels = payState.channels;
      view.innerHTML = render(site);
      bind(view.querySelector('#nySetPage'), payState);
      /* 重绘后把当前编辑中的通道回填到表格 */
      const body = view.querySelector('#stPayBody');
      if (body && payState.channels.length) body.innerHTML = payRows(payState.channels);
    } catch (e) { /* 保持原页面 */ }
  }

  function tick() {
    if (!isSetPage()) return;
    const view = document.getElementById('view');
    if (view && !view.querySelector('#nySetPage')) mount();
  }

  function start() {
    const view = document.getElementById('view');
    if (!view) return setTimeout(start, 300);
    new MutationObserver(() => tick()).observe(view, { childList: true, subtree: false });
    window.addEventListener('hashchange', () => { tries = 0; PAY = null; setTimeout(tick, 60); });
    tick();
    setInterval(tick, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
