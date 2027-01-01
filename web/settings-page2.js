'use strict';
/* 管理 > 站点设置：按参考站 nyaa 4 卡 1:1 复刻（接管 NA_PAGES['admin/site']）
   基本 / 站点公告 / 支付设置 / 邀请设置（定制功能）
   参考站实测规格：
   - 卡间距 14px，卡内 flex column gap 14px
   - 行：label 与控件各占 50%，align center
   - 输入框/下拉 32 高，padding 4px 11px，边框 #d9d9d9，圆角 6，字号 14
   - 下拉箭头 antd down 12px，距右 12px
   - 开关 44x22，圆角 100px，handle 18，关闭 rgba(0,0,0,.25)，开启 #1677ff
   - textarea 98 高 rows=4，placeholder「以 < 开头则显示为 HTML」
   - 保存按钮 ant-btn-primary：#1677ff 底白字 63x32 圆角 6 padding 4px 15px，右对齐
   - 最小充值金额：input + "元" addon，两位小数
   - 返佣比例：label 独占一行 + 100% 宽数字框 + % 后缀
   - 表格 th padding 16 bg #fafafa 600；空态 ant-empty 64x41 + "暂无数据"
   - 排序列 = holder 拖拽手柄 24x24(cursor move)，操作列 = 32x32 图标按钮(edit/delete) gap 8
   数据走 /admin/site（key-value），支付通道存 pay_channels(JSON)
*/
(function () {
  if (window.__nySetPage) return;
  window.__nySetPage = true;

  const DOWN_PATH = 'M884 256h-75c-5.1 0-9.9 2.5-12.9 6.6L512 654.2 227.9 262.6c-3-4.1-7.8-6.6-12.9-6.6h-75c-6.5 0-10.3 7.4-6.5 12.7l352.6 486.1c12.8 17.6 39 17.6 51.7 0l352.6-486.1c3.8-5.3 0-12.7-6.5-12.7z';
  const DOWN_URI = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="64 64 896 896" fill="rgba(0,0,0,0.25)"><path d="' + DOWN_PATH + '"/></svg>'
  );

  const EMPTY_SVG = '<svg width="64" height="41" viewBox="0 0 64 41" xmlns="http://www.w3.org/2000/svg">'
    + '<g transform="translate(0 1)" fill="none" fill-rule="evenodd">'
    + '<ellipse fill="#F5F5F5" cx="32" cy="33" rx="32" ry="7"></ellipse>'
    + '<g fill-rule="nonzero" stroke="#D9D9D9">'
    + '<path d="M55 12.76L44.854 1.258C44.367.474 43.656 0 42.907 0H21.093c-.749 0-1.46.474-1.947 1.257L9 12.761V22h46v-9.24z"></path>'
    + '<path d="M41.613 15.931c0-1.605.994-2.93 2.227-2.931H55v18.137C55 33.26 53.68 35 52.05 35h-40.1C10.32 35 9 33.259 9 31.137V13h11.16c1.233 0 2.227 1.323 2.227 2.928v.022c0 1.605 1.005 2.901 2.237 2.901h14.752c1.232 0 2.237-1.308 2.237-2.913v-.007z" fill="#FAFAFA"></path>'
    + '</g></g></svg>';

  /* 参考站 antd 图标 path 原文：file-add / edit / delete / holder */
  const ICON_FILE_ADD = 'M854.6 288.6L639.4 73.4c-6-6-14.1-9.4-22.6-9.4H192c-17.7 0-32 14.3-32 32v832c0 17.7 14.3 32 32 32h640c17.7 0 32-14.3 32-32V311.3c0-8.5-3.4-16.7-9.4-22.7zM790.2 326H602V137.8L790.2 326zm1.8 562H232V136h302v216a42 42 0 0042 42h216v494zM544 472c0-4.4-3.6-8-8-8h-48c-4.4 0-8 3.6-8 8v108H372c-4.4 0-8 3.6-8 8v48c0 4.4 3.6 8 8 8h108v108c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8V644h108c4.4 0 8-3.6 8-8v-48c0-4.4-3.6-8-8-8H544V472z';
  const ICON_EDIT = 'M257.7 752c2 0 4-.2 6-.5L431.9 722c2-.4 3.9-1.3 5.3-2.8l423.9-423.9a9.96 9.96 0 000-14.1L694.9 114.9c-1.9-1.9-4.4-2.9-7.1-2.9s-5.2 1-7.1 2.9L256.8 538.8c-1.5 1.5-2.4 3.3-2.8 5.3l-29.5 168.2a33.5 33.5 0 009.4 29.8c6.6 6.4 14.9 9.9 23.8 9.9zm67.4-174.4L687.8 215l73.3 73.3-362.7 362.6-88.9 15.7 15.6-89zM880 836H144c-17.7 0-32 14.3-32 32v36c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-36c0-17.7-14.3-32-32-32z';
  const ICON_DELETE = 'M360 184h-8c4.4 0 8-3.6 8-8v8h304v-8c0 4.4 3.6 8 8 8h-8v72h72v-80c0-35.3-28.7-64-64-64H352c-35.3 0-64 28.7-64 64v80h72v-72zm504 72H160c-17.7 0-32 14.3-32 32v32c0 4.4 3.6 8 8 8h60.4l24.7 523c1.6 34.1 29.8 61 63.9 61h454c34.2 0 62.3-26.8 63.9-61l24.7-523H888c4.4 0 8-3.6 8-8v-32c0-17.7-14.3-32-32-32zM731.3 840H292.7l-24.2-512h487l-24.2 512z';
  const ICON_HOLDER = 'M300 276.5a56 56 0 1056-97 56 56 0 00-56 97zm0 284a56 56 0 1056-97 56 56 0 00-56 97zM640 228a56 56 0 10112 0 56 56 0 00-112 0zm0 284a56 56 0 10112 0 56 56 0 00-112 0zM300 844.5a56 56 0 1056-97 56 56 0 00-56 97zM640 796a56 56 0 10112 0 56 56 0 00-112 0z';

  function btnIco(path) {
    return `<span class="ico"><svg viewBox="64 64 896 896" focusable="false" fill="currentColor" aria-hidden="true"><path d="${path}"></path></svg></span>`;
  }

  const css = `
#nySetPage{display:flex;flex-direction:column;gap:14px}
#nySetPage .card{margin-bottom:0}
#nySetPage .ny-block{display:flex;flex-direction:column;gap:14px}
#nySetPage .ny-line{display:flex;align-items:center;flex-wrap:wrap;min-height:22px}
#nySetPage .ny-line>label,#nySetPage .ny-line>span.ny-lab{flex:1 1 0%;min-width:0;font-size:14px;font-weight:400;
  color:rgba(0,0,0,.88);line-height:22px;display:inline-flex;align-items:center}
#nySetPage .ny-line.bold>label,#nySetPage .ny-line.bold>span.ny-lab{font-weight:600}
#nySetPage .ny-ctl{flex:1 1 0%;min-width:0;max-width:50%;display:flex;align-items:center}
#nySetPage .ny-ctl.full{max-width:100%;flex:1 1 100%}
#nySetPage .ny-ctl.right{flex:0 0 44px;max-width:44px;justify-content:flex-end}
#nySetPage .ny-ctl>.ny-sw{margin-left:28px}
#nySetPage .ny-ctl.right>.ny-sw{margin-left:0}
#nySetPage .ny-help{display:inline-flex;align-items:center;margin-left:4px;color:rgba(0,0,0,.45)}
#nySetPage .ny-qc{cursor:help;flex:0 0 auto}
#nySetPage input.ny-input{width:100%;height:32px;padding:4px 11px;border:1px solid #d9d9d9;border-radius:6px;
  font-size:14px;line-height:1.5715;color:rgba(0,0,0,.88);background:#fff;box-sizing:border-box;outline:none}
#nySetPage input.ny-input:hover,#nySetPage select.ny-input:hover,#nySetPage textarea.ny-input:hover{border-color:#4096ff}
#nySetPage input.ny-input:focus,#nySetPage select.ny-input:focus,#nySetPage textarea.ny-input:focus{
  border-color:#1677ff;box-shadow:0 0 0 2px rgba(5,145,255,.1)}
#nySetPage select.ny-input{width:100%;height:32px;padding:4px 26px 4px 11px;font-size:14px;line-height:1.5715;
  color:rgba(0,0,0,.88);border:1px solid #d9d9d9;border-radius:6px;box-sizing:border-box;
  appearance:none;-webkit-appearance:none;
  background-color:#fff;background-image:url("${DOWN_URI}");background-repeat:no-repeat;
  background-position:right 12px center;background-size:12px 12px;cursor:pointer}
#nySetPage textarea.ny-input{width:100%;height:98px;min-height:98px;padding:4px 11px;line-height:1.5715;resize:vertical}
#nySetPage .ny-sw{position:relative;display:inline-block;width:44px;height:22px;flex:0 0 44px;cursor:pointer;vertical-align:middle}
#nySetPage .ny-sw input{position:absolute;opacity:0;width:0;height:0;margin:0}
#nySetPage .ny-sw i{position:absolute;inset:0;border-radius:100px;background:rgba(0,0,0,.25);transition:background .2s}
#nySetPage .ny-sw i::after{content:'';position:absolute;left:2px;top:2px;width:18px;height:18px;border-radius:50%;
  background:#fff;transition:left .2s;box-shadow:0 2px 4px 0 rgba(0,35,11,.2)}
#nySetPage .ny-sw input:checked+i{background:#1677ff}
#nySetPage .ny-sw input:checked+i::after{left:24px}
#nySetPage .ny-numgrp{display:flex;width:100%;height:32px}
#nySetPage .ny-numgrp input{flex:1 1 auto;min-width:0;max-width:none;height:32px;padding:4px 11px;font-size:14px;
  border:1px solid #d9d9d9;border-right:0;border-radius:6px 0 0 6px;box-sizing:border-box;outline:none;background:#fff;color:rgba(0,0,0,.88)}
#nySetPage .ny-numgrp .addon{flex:0 0 auto;display:flex;align-items:center;padding:0 11px;font-size:14px;
  border:1px solid #d9d9d9;border-radius:0 6px 6px 0;background:#fafafa;color:rgba(0,0,0,.88);box-sizing:border-box}
#nySetPage .ny-suffix{position:relative;width:100%}
#nySetPage .ny-suffix input{padding-right:26px;max-width:none}
#nySetPage .ny-ctl input.ny-input,#nySetPage .ny-ctl select.ny-input{max-width:none}
#nySetPage .ny-ctl.full input.ny-input{max-width:none}
#nySetPage .ny-suffix .suf{position:absolute;right:11px;top:50%;transform:translateY(-50%);font-size:14px;
  color:rgba(0,0,0,.88);pointer-events:none}
#nySetPage .ny-btn{height:32px;padding:4px 15px;font-size:14px;border-radius:6px;border:1px solid #d9d9d9;
  background:#fff;color:rgba(0,0,0,.88);cursor:pointer;line-height:1.5715;box-sizing:border-box;font-family:inherit}
#nySetPage .ny-btn:hover{border-color:#4096ff;color:#4096ff}
#nySetPage .ny-btn.primary{background:#1677ff;border-color:#1677ff;color:#fff}
#nySetPage .ny-btn.primary:hover{background:#4096ff;border-color:#4096ff;color:#fff}
#nySetPage .ny-btn.sm{height:24px;padding:0 7px;font-size:14px}
#nySetPage .ny-tools{display:flex;align-items:center;gap:14px}
#nySetPage .ny-btn .ico{display:inline-flex;align-items:center;width:14px;height:14px;margin-right:8px;vertical-align:-2px}
#nySetPage .ny-btn .ico svg{width:14px;height:14px;display:block}
#nySetPage table.ny-tb tbody tr{cursor:default}
#nySetPage table.ny-tb tbody tr.ny-dragging{opacity:.55;background:#fafafa}
#nySetPage table.ny-tb th.ny-c1,#nySetPage table.ny-tb td.ny-c1{width:8%}
#nySetPage table.ny-tb th.ny-c2,#nySetPage table.ny-tb td.ny-c2{width:19%}
#nySetPage table.ny-tb th.ny-c3,#nySetPage table.ny-tb td.ny-c3{width:19%}
#nySetPage table.ny-tb th.ny-c4,#nySetPage table.ny-tb td.ny-c4{width:27%}
#nySetPage table.ny-tb th.ny-c5,#nySetPage table.ny-tb td.ny-c5{width:27%}
#nySetPage table.ny-pay{table-layout:fixed}
#nySetPage .ny-grip{width:24px;height:24px;padding:0;border:0;border-radius:4px;background:transparent;cursor:move;
  color:rgba(0,0,0,.88);display:inline-flex;align-items:center;justify-content:center}
#nySetPage .ny-grip:hover{background:rgba(0,0,0,.06)}
#nySetPage .ny-grip svg{width:14px;height:14px;display:block}
#nySetPage .ny-ops{display:flex;align-items:center;gap:8px}
#nySetPage .ny-iconbtn{width:32px;height:32px;padding:0;border:1px solid #d9d9d9;border-radius:6px;background:#fff;cursor:pointer;
  color:rgba(0,0,0,.88);display:inline-flex;align-items:center;justify-content:center}
#nySetPage .ny-iconbtn:hover{border-color:#4096ff;color:#4096ff}
#nySetPage .ny-iconbtn svg{width:14px;height:14px;display:block}
html.dark #nySetPage .ny-iconbtn{background:#141414;border-color:#424242;color:rgba(255,255,255,.88)}
html.dark #nySetPage .ny-grip{color:rgba(255,255,255,.88)}
html.dark #nySetPage table.ny-tb tbody tr.ny-dragging{background:#1d1d1d}
#nySetPage .ny-actions{display:flex;justify-content:flex-end}
#nySetPage .ny-table-wrap{width:100%;overflow-x:auto}
#nySetPage table.ny-tb{width:100%;border-collapse:separate;border-spacing:0;table-layout:auto}
#nySetPage table.ny-tb th{padding:16px;background:#fafafa;font-size:14px;font-weight:600;color:rgba(0,0,0,.88);
  text-align:left;white-space:nowrap;border:0}
#nySetPage table.ny-tb td{padding:16px;font-size:14px;font-weight:400;color:rgba(0,0,0,.88);line-height:22px;border-bottom:1px solid #f0f0f0}
#nySetPage table.ny-tb td[colspan]{border-bottom:0}
#nySetPage .ny-empty{padding:48px 0;display:flex;flex-direction:column;align-items:center;gap:8px}
#nySetPage .ny-empty-txt{font-size:14px;color:rgba(0,0,0,.25);line-height:22px}
.ny-code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.7;width:100%;min-height:220px;
  padding:8px 11px;border:1px solid #d9d9d9;border-radius:6px;box-sizing:border-box;background:#fff;color:rgba(0,0,0,.88)}
html.dark #nySetPage input.ny-input,html.dark #nySetPage select.ny-input,html.dark #nySetPage textarea.ny-input,
html.dark #nySetPage .ny-numgrp input,html.dark #nySetPage .ny-numgrp .addon,html.dark #nySetPage .ny-btn{
  background:#141414;border-color:#424242;color:rgba(255,255,255,.88)}
html.dark #nySetPage table.ny-tb th{background:#1d1d1d;color:rgba(255,255,255,.88);border-color:#303030}
html.dark #nySetPage table.ny-tb td{border-color:#303030;color:rgba(255,255,255,.88)}
`;

  const st = document.createElement('style');
  st.id = 'ny-set-css';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  /* 参考站真实选项（逐个下拉读出，顺序一致） */
  const OPTS_POLICY = ['无限制', '不允许邀请注册', '仅开放邀请注册'];
  const OPTS_CAPTCHA = ['无', '交互认证'];
  const OPTS_HIDEIP = ['不隐藏', '对非管理员用户隐藏', '对所有用户隐藏'];
  const OPTS_THEME = ['仅允许经典主题', '仅允许透明主题', '优先显示经典主题', '优先显示透明主题'];

  const ALIAS = {
    '仅对普通用户隐藏': '对非管理员用户隐藏',
    '图形验证码': '交互认证',
    '强制经典主题': '仅允许经典主题',
    '强制透明主题': '仅允许透明主题'
  };

  function sw(id, checked) {
    return `<label class="ny-sw"><input type="checkbox" id="${id}"${checked ? ' checked' : ''}><i></i></label>`;
  }

  function pick(list, cur, def) {
    const v = ALIAS[cur] || cur;
    return list.indexOf(v) >= 0 ? v : def;
  }

  function sel(id, opts, cur, def) {
    const v = pick(opts, cur, def);
    return `<select class="ny-input" id="${id}">${opts.map((o) => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  }

  function line(label, ctrl, opt) {
    const o = opt || {};
    const tip = o.tip ? `<span class="ny-help" title="${esc(o.tip)}"><svg class="ny-qc" viewBox="64 64 896 896" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M512 64C264.6 64 64 264.6 64 512s200.6 448 448 448 448-200.6 448-448S759.4 64 512 64zm0 820c-205.4 0-372-166.6-372-372s166.6-372 372-372 372 166.6 372 372-166.6 372-372 372z"/><path d="M623.6 316.7C593.6 290.4 554 276 512 276s-81.6 14.5-111.6 40.7C369.2 344 352 380.7 352 420v7.6c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8V420c0-44.1 43.1-80 96-80s96 35.9 96 80c0 31.1-22 59.6-56.1 72.7-21.2 8.1-39.2 22.3-52.1 40.9-13.1 19-19.9 41.8-19.9 64.9V620c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8v-22.7a48.3 48.3 0 0130.9-44.8c59-22.7 97.1-74.7 97.1-132.5.1-39.3-17.1-76-48.3-103.3zM472 732a40 40 0 1080 0 40 40 0 10-80 0z"/></svg></span>` : '';
    return `<div class="ny-line${o.bold ? ' bold' : ''}"><label>${label}${tip}</label><div class="ny-ctl${o.right ? ' right' : ''}${o.full ? ' full' : ''}">${ctrl}</div></div>`;
  }

  function parseChannels(v) {
    try {
      const arr = typeof v === 'string' ? JSON.parse(v || '[]') : v;
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function payRows(list) {
    if (!list.length) {
      return `<tr><td colspan="5" style="padding:0"><div class="ny-empty">${EMPTY_SVG}<div class="ny-empty-txt">暂无数据</div></div></td></tr>`;
    }
    return list.map((c, i) => `<tr data-idx="${i}">
      <td class="ny-c1"><button class="ny-grip" data-grip="${i}" aria-label="holder"><svg viewBox="64 64 896 896" fill="currentColor" aria-hidden="true"><path d="${ICON_HOLDER}"></path></svg></button></td>
      <td class="ny-c2">${esc(c.type || '-')}</td>
      <td class="ny-c3">${esc(c.name || '-')}</td>
      <td class="ny-c4"><label class="ny-sw"><input type="checkbox" data-pay-on="${i}"${c.enabled === false ? '' : ' checked'}><i></i></label></td>
      <td class="ny-c5"><div class="ny-ops">
        <button class="ny-iconbtn" data-pay="edit" data-idx="${i}" title="编辑"><svg viewBox="64 64 896 896" fill="currentColor" aria-hidden="true"><path d="${ICON_EDIT}"></path></svg></button>
        <button class="ny-iconbtn" data-pay="del" data-idx="${i}" title="删除"><svg viewBox="64 64 896 896" fill="currentColor" aria-hidden="true"><path d="${ICON_DELETE}"></path></svg></button>
      </div></td></tr>`).join('');
  }

  function money(v) {
    const n = Number(v);
    return (isFinite(n) ? n : 0).toFixed(2);
  }

  function render(site) {
    const g = (k, d) => (site[k] === undefined || site[k] === null || site[k] === '' ? d : site[k]);

    return `<div id="nySetPage">
      <div class="card">
        <div class="card-h"><h2>基本</h2></div>
        <div class="ny-block">
          ${line('站点名称', `<input class="ny-input" type="text" id="stName" value="${esc(g('name', 'NyanLike 转发面板'))}">`)}
          ${line('允许注册', sw('stAllowReg', !!g('allow_register', true)))}
          ${line('邀请注册策略', sel('stInvitePolicy', OPTS_POLICY, g('invite_policy', '无限制'), '无限制'))}
          ${line('注册验证码', sel('stCaptcha', OPTS_CAPTCHA, g('register_captcha', '无'), '无'))}
          ${line('允许用户自带出口（单端隧道）', sw('stAllowOut', !!g('allow_user_out', true)))}
          ${line('允许 Looking Glass', sw('stAllowLg', !!g('allow_lg', true)))}
          ${line('诊断结果隐藏 IP', sel('stHideIp', OPTS_HIDEIP, g('diag_hide_ip', '对所有用户隐藏'), '对所有用户隐藏'))}
          ${line('主题策略', sel('stTheme', OPTS_THEME, g('theme_policy', '优先显示经典主题'), '优先显示经典主题'), { tip: '控制普通用户可选的主题范围' })}
          ${line('透明主题背景图 URL （横屏视角）', `<input class="ny-input" type="text" id="stBgL" value="${esc(g('bg_landscape', ''))}">`)}
          ${line('透明主题背景图 URL （竖屏视角）', `<input class="ny-input" type="text" id="stBgP" value="${esc(g('bg_portrait', ''))}">`)}
          <div class="ny-actions"><button class="ny-btn primary" id="stSaveBase">保 存</button></div>
        </div>
      </div>

      <div class="card">
        <div class="card-h"><h2>站点公告</h2></div>
        <div class="ny-block">
          <textarea class="ny-input" id="stNotice" rows="4" placeholder="以 &lt; 开头则显示为 HTML">${esc(g('notice', ''))}</textarea>
          <div class="ny-actions"><button class="ny-btn primary" id="stSaveNotice">保 存</button></div>
        </div>
      </div>

      <div class="card">
        <div class="card-h"><h2>支付设置</h2></div>
        <div class="ny-block">
          ${line('最小充值金额', `<div class="ny-numgrp"><input type="text" inputmode="decimal" id="stMinRecharge" value="${money(g('min_recharge', 10))}"><span class="addon">元</span></div>`)}
          <div class="ny-tools">
            <button class="ny-btn" id="stAddPay">${btnIco(ICON_FILE_ADD)}<span>添加支付通道</span></button>
            <button class="ny-btn" id="stEditJson">${btnIco(ICON_EDIT)}<span>编辑支付设置 json</span></button>
          </div>
          <div class="ny-table-wrap"><table class="ny-tb ny-pay">
            <thead><tr><th class="ny-c1">排序</th><th class="ny-c2">类型</th><th class="ny-c3">名称</th><th class="ny-c4">是否启用</th><th class="ny-c5">操作</th></tr></thead>
            <tbody id="stPayBody">${payRows(PAY ? PAY.channels : parseChannels(site.pay_channels))}</tbody>
          </table></div>
          <div class="ny-actions"><button class="ny-btn primary" id="stSavePay">保 存</button></div>
        </div>
      </div>

      <div class="card">
        <div class="card-h"><h2>邀请设置 (定制功能，若需使用请咨询作者)</h2></div>
        <div class="ny-block">
          ${line('启用邀请注册', sw('stInvOn', !!g('invite_enabled', false)), { bold: true, right: true })}
          ${line('循环返佣', sw('stInvLoop', !!g('invite_cycle_rebate', false)), { bold: true, right: true, tip: '被邀请人续费时邀请人继续获得返佣' })}
          ${line('强制绑定 Telegram', sw('stInvForceTg', !!g('invite_force_tg', false)), { bold: true, right: true, tip: '被邀请人必须绑定 Telegram' })}
          <div class="ny-line bold"><label style="flex:0 0 auto;width:auto">返佣比例 (%)</label></div>
          <div class="ny-line"><div class="ny-ctl full"><div class="ny-suffix"><input class="ny-input" type="text" inputmode="decimal" id="stInvRate" value="${Number(g('invite_rebate_pct', 0)) || 0}"><span class="suf">%</span></div></div></div>
          <div class="ny-actions"><button class="ny-btn primary" id="stSaveInvite">保 存</button></div>
        </div>
      </div>
    </div>`;
  }

  let PAY = null; /* 模块级缓存：重绘/切页后仍保留正在编辑的支付通道 */
  let siteCache = null;

  async function pageAdminSite() {
    const d = await api('/admin/site');
    const site = (d && d.site) || {};
    siteCache = site;
    if (!PAY) PAY = { channels: parseChannels(site.pay_channels) };
    return render(site);
  }

  const q = (id) => document.getElementById(id);
  const root = () => document.getElementById('nySetPage');

  function save(body, msg) {
    api('/admin/site', { method: 'PUT', body })
      .then(() => { if (siteCache) Object.assign(siteCache, body); toast(msg || '已保存'); })
      .catch((e) => toast(e.message || '保存失败', 'err'));
  }

  function redrawPay() {
    const body = q('stPayBody');
    if (body && PAY) body.innerHTML = payRows(PAY.channels);
  }

  function openPayModal(idx) {
    const isEdit = typeof idx === 'number';
    const c = isEdit ? (PAY.channels[idx] || {}) : {};
    openModal({
      title: isEdit ? '编辑支付通道' : '添加支付通道',
      body: `<div class="ny-form">
        <div class="ny-line"><label>类型</label><div class="ny-ctl"><input class="ny-input" type="text" id="payType" value="${esc(c.type || '')}" placeholder="epay / stripe"></div></div>
        <div class="ny-line"><label>名称</label><div class="ny-ctl"><input class="ny-input" type="text" id="payName" value="${esc(c.name || '')}"></div></div>
        <div class="ny-line"><label>是否启用</label><div class="ny-ctl">${sw('payOn', c.enabled !== false)}</div></div>
      </div>`,
      onOk: () => {
        const m = document.getElementById('modalWrap');
        const item = {
          type: (m.querySelector('#payType') || {}).value || '',
          name: (m.querySelector('#payName') || {}).value || '',
          enabled: !!(m.querySelector('#payOn') || {}).checked
        };
        if (isEdit) PAY.channels[idx] = item;
        else PAY.channels.push(item);
        redrawPay();
      }
    });
  }

  /* 事件委托：页面每次重绘都不用重新绑定 */
  document.addEventListener('click', (e) => {
    if (!root() || !e.target.closest) return;
    const inPage = e.target.closest('#nySetPage');
    if (!inPage) return;

    const payEl = e.target.closest('[data-pay]');
    if (payEl) {
      const idx = Number(payEl.getAttribute('data-idx'));
      if (payEl.getAttribute('data-pay') === 'del') {
        PAY.channels.splice(idx, 1);
        redrawPay();
      } else {
        openPayModal(idx);
      }
      return;
    }

    const id = (e.target.closest('button') || {}).id;
    if (!id) return;

    if (id === 'stSaveBase') {
      save({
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
      }, '基本设置已保存');
      return;
    }
    if (id === 'stSaveNotice') { save({ notice: q('stNotice').value }, '站点公告已保存'); return; }
    if (id === 'stAddPay') { openPayModal(); return; }
    if (id === 'stEditJson') {
      openModal({
        title: '编辑支付设置 json',
        body: `<textarea class="ny-code" id="payJson">${esc(JSON.stringify(PAY.channels, null, 2))}</textarea>`,
        wide: true,
        onOk: () => {
          const m = document.getElementById('modalWrap');
          const txt = (m.querySelector('#payJson') || {}).value || '[]';
          try {
            const arr = JSON.parse(txt);
            if (!Array.isArray(arr)) throw new Error('必须是数组');
            PAY.channels = arr;
            redrawPay();
          } catch (err) { toast('JSON 格式错误：' + err.message, 'err'); }
        }
      });
      return;
    }
    if (id === 'stSavePay') {
      save({ min_recharge: Number(q('stMinRecharge').value) || 0, pay_channels: PAY.channels }, '支付设置已保存');
      return;
    }
    if (id === 'stSaveInvite') {
      save({
        invite_enabled: q('stInvOn').checked,
        invite_cycle_rebate: q('stInvLoop').checked,
        invite_force_tg: q('stInvForceTg').checked,
        invite_rebate_pct: String(Number(q('stInvRate').value) || 0)
      }, '邀请设置已保存');
    }
  });

  /* 支付通道：是否启用开关（change 委托） */
  document.addEventListener('change', (e) => {
    const cb = e.target;
    if (!cb || !cb.getAttribute || cb.getAttribute('data-pay-on') === null) return;
    const i = Number(cb.getAttribute('data-pay-on'));
    if (PAY && PAY.channels[i]) PAY.channels[i].enabled = !!cb.checked;
  });

  /* 支付通道：按住 holder 手柄拖拽排序（原生 mouse，参考站 dnd 表行为） */
  let dragIdx = -1;
  document.addEventListener('mousedown', (e) => {
    if (!root() || !PAY) return;
    if (e.button !== 0) return;
    const grip = e.target && e.target.closest ? e.target.closest('.ny-grip') : null;
    if (!grip) return;
    const tr = grip.closest('tr[data-idx]');
    if (!tr) return;
    dragIdx = Number(tr.getAttribute('data-idx'));
    tr.classList.add('ny-dragging');
    if (e.preventDefault) e.preventDefault();
  });
  document.addEventListener('mousemove', (e) => {
    if (dragIdx < 0 || !PAY) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const tr = el && el.closest ? el.closest('#stPayBody tr[data-idx]') : null;
    if (!tr) return;
    const to = Number(tr.getAttribute('data-idx'));
    if (isNaN(to) || to === dragIdx) return;
    const it = PAY.channels.splice(dragIdx, 1)[0];
    PAY.channels.splice(to, 0, it);
    dragIdx = to;
    redrawPay();
    const nt = document.querySelector('#stPayBody tr[data-idx="' + to + '"]');
    if (nt) nt.classList.add('ny-dragging');
  });
  document.addEventListener('mouseup', () => {
    if (dragIdx < 0) return;
    dragIdx = -1;
    redrawPay();
  });

  document.addEventListener('blur', (e) => {
    const t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'stMinRecharge') t.value = money(t.value);
  }, true);

  window.addEventListener('hashchange', () => { PAY = null; siteCache = null; });

  /* 接管路由表（nyaa.js 的 NA_PAGES['admin/site']，跑在 settings-pages.js 之后） */
  let hooked = false;
  function hook() {
    if (typeof NA_PAGES === 'undefined' || !NA_PAGES) return false;
    try { NA_PAGES['admin/site'] = pageAdminSite; } catch (e) { return false; }
    hooked = true;
    return true;
  }
  if (!hook()) {
    const t = setInterval(() => { if (hook()) clearInterval(t); }, 200);
    setTimeout(() => clearInterval(t), 15000);
  }

  /* 双保险：若路由表被其它脚本覆盖 / 渲染被替换，发现「站点设置」路由下没有 #nySetPage 时自行重建 */
  let rebuilding = false;
  async function ensurePage() {
    if (rebuilding) return;
    if (!/admin\/(settings|site)/.test(location.hash || '')) return;
    const v = document.getElementById('view');
    if (!v || v.querySelector('#nySetPage')) return;
    rebuilding = true;
    try {
      const d = await api('/admin/site');
      const site = (d && d.site) || {};
      siteCache = site;
      if (!PAY) PAY = { channels: parseChannels(site.pay_channels) };
      v.innerHTML = render(site);
      hook();
    } catch (e) { /* 未登录等情况忽略 */ }
    rebuilding = false;
  }
  setInterval(ensurePage, 600);
  window.addEventListener('hashchange', () => setTimeout(ensurePage, 120));
})();
