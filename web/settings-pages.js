'use strict';
/* ============================================================
   站点设置 / 推送通知（对照参考站 admin/settings、admin/push_settings 复刻）
   参考站结构：4 张卡 + 「左半粗体标签 / 右半控件」的行 + 底部居中「保 存」
   ============================================================ */
(function () {
  if (typeof NA_PAGES === 'undefined') return;
  if (window.__settingsPages) return;
  window.__settingsPages = true;

  const style = document.createElement('style');
  style.textContent = '#view .ny-set-row{display:flex;align-items:center;gap:12px;min-height:32px;margin:0 0 14px}'
    + '#view .ny-set-row>.ny-set-lb{flex:0 0 50%;max-width:50%;font-size:14px;font-weight:700;color:rgba(0,0,0,.88);display:flex;align-items:center;gap:4px}'
    + '#view .ny-set-row>.ny-set-ct{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px;flex-wrap:nowrap}'
    + '#view .ny-set-row .input{height:32px;width:100%;box-sizing:border-box}'
    + '#view .ny-set-row .input.num{width:160px;flex:0 0 160px}'
    + '#view select.ny-sel{height:32px;width:100%;padding:0 8px;border:1px solid #d9d9d9;border-radius:6px;background:#fff;font-size:14px;color:rgba(0,0,0,.88);box-sizing:border-box}'
    + '#view .ny-set-unit{font-size:14px;color:rgba(0,0,0,.65);flex:0 0 auto}'
    + '#view .ny-set-q{width:14px;height:14px;border-radius:50%;background:#e5e7eb;color:rgba(0,0,0,.45);font-size:11px;line-height:14px;text-align:center;cursor:help;font-weight:400}'
    + '#view .ny-set-hint{font-size:13px;color:rgba(0,0,0,.45);line-height:1.9;margin:0 0 16px}'
    + '#view .ny-set-desc-lines{font-size:14px;color:rgba(0,0,0,.65);line-height:1.9;margin:0 0 16px}'
    + '#view .ny-set-toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}'
    + '#view .ny-switch{position:relative;display:inline-block;width:44px;height:22px;margin:2px 0 0;flex:0 0 auto}'
    + '#view .ny-switch input{opacity:0;width:0;height:0}'
    + '#view .ny-switch span{position:absolute;inset:0;background:#d9d9d9;border-radius:22px;transition:.2s;cursor:pointer}'
    + '#view .ny-switch span::after{content:"";position:absolute;width:18px;height:18px;left:2px;top:2px;background:#fff;border-radius:50%;transition:.2s}'
    + '#view .ny-switch input:checked + span{background:#1677ff}'
    + '#view .ny-switch input:checked + span::after{transform:translateX(22px)}';
  document.head.appendChild(style);

  function setRow(label, ctl, tip) {
    return '<div class="ny-set-row"><span class="ny-set-lb">' + label + (tip ? '<span class="ny-set-q" title="' + esc(tip) + '">?</span>' : '') + '</span><div class="ny-set-ct">' + ctl + '</div></div>';
  }
  function setSwitch(key, on) {
    return '<label class="ny-switch"><input type="checkbox" data-site="' + key + '"' + (on ? ' checked' : '') + ' /><span></span></label>';
  }
  function setSel(key, val, opts) {
    const items = opts.map((o) => (Array.isArray(o) ? o : [o, o]));
    return '<select class="ny-sel" data-site="' + key + '">' + items.map((it) => '<option value="' + esc(it[0]) + '"' + (String(val) === String(it[0]) ? ' selected' : '') + '>' + esc(it[1]) + '</option>').join('') + '</select>';
  }
  function saveBar(text) {
    return '<div style="text-align:center;margin-top:16px"><button class="btn btn-primary" data-save="1">' + (text || '保 存') + '</button></div>';
  }

  /* ---------------- 站点设置：基本 / 站点公告 / 支付设置 / 邀请设置 ---------------- */
  async function pageAdminSite() {
    const s = state.site || {};
    const g = (k, d) => (s[k] === undefined || s[k] === '' || s[k] === null ? d : s[k]);
    return `${card('基本', `
      ${setRow('站点名称', '<input class="input" data-site="name" value="' + esc(g('name', '')) + '" />')}
      ${setRow('允许注册', setSwitch('allow_register', s.allow_register !== false))}
      ${setRow('邀请注册策略', setSel('invite_policy', g('invite_policy', '无限制'), ['无限制', '仅邀请']))}
      ${setRow('注册验证码', setSel('reg_captcha', g('reg_captcha', '无'), ['无', '图形验证码', 'Turnstile']))}
      ${setRow('允许用户自带出口（单端隧道）', setSwitch('allow_user_out', s.allow_user_out !== false))}
      ${setRow('允许 Looking Glass', setSwitch('allow_lg', s.allow_lg !== false))}
      ${setRow('诊断结果隐藏 IP', setSel('diagnose_hide_ip', String(g('diagnose_hide_ip', 1)), [['1', '对所有用户隐藏'], ['0', '显示 IP']]))}
      ${setRow('主题策略', setSel('theme_strategy', g('theme_strategy', '优先显示经典主题'), ['优先显示经典主题', '仅显示经典主题', '仅显示透明主题']))}
      ${setRow('透明主题背景图 URL（横屏视角）', '<input class="input" data-site="theme_bg_land" value="' + esc(g('theme_bg_land', '')) + '" />')}
      ${setRow('透明主题背景图 URL（竖屏视角）', '<input class="input" data-site="theme_bg_port" value="' + esc(g('theme_bg_port', '')) + '" />')}
      ${saveBar()}`)}
    ${card('站点公告', `
      <textarea class="input" data-site="notice" rows="8" style="width:100%;box-sizing:border-box;padding:8px 10px;line-height:1.8" placeholder="支持 HTML">${esc(s.notice || '')}</textarea>
      <div class="ny-set-hint" style="margin-top:8px">支持 HTML 标签，主页会按 HTML 渲染显示。</div>
      ${saveBar()}`)}
    ${card('支付设置', `
      ${setRow('最小充值金额', '<input class="input num" type="number" step="0.01" data-site="min_recharge" value="' + Number(g('min_recharge', 0)).toFixed(2) + '" /><span class="ny-set-unit">元</span>')}
      <div class="ny-set-toolbar">${btnIcon('plus', '添加支付通道', 'add-payment')}${btnIcon('doc', '编辑支付设置 json', 'edit-payment-json')}</div>
      ${tb(['排序', '类型', '名称', '是否启用', '操作'], '<tr><td colspan="5">' + emptyState('暂无数据', 'money') + '</td></tr>')}
      ${saveBar()}`)}
    ${card('邀请设置 (定制功能，若需使用请咨询作者)', `
      ${setRow('启用邀请注册', setSwitch('invite_enabled', !!s.invite_enabled))}
      ${setRow('循环返佣', setSwitch('invite_cycle_rebate', !!s.invite_cycle_rebate), '开启后各级邀请人都能拿到返佣')}
      ${setRow('强制绑定 Telegram', setSwitch('invite_force_tg', !!s.invite_force_tg), '未绑定 Telegram 的用户不能注册')}
      ${setRow('返佣比例 (%)', '<input class="input num" data-site="invite_rebate_pct" value="' + esc(String(g('invite_rebate_pct', '0'))) + '" />')}
      ${saveBar()}`)}`;
  }
  NA_PAGES['admin/site'] = pageAdminSite;

  /* ---------------- 推送通知：Telegram / 设备离线通知 / 全局默认 / 设备组覆盖 ---------------- */
  async function pageAdminNotices() {
    const s = state.site || {};
    let groups = [];
    try {
      const d = await api('/admin/devices');
      groups = (d && (d.list || d.groups)) || [];
    } catch (e) {}
    const hook = location.origin + '/api/v1/guest/telegram/webhook';
    const numRow = (label, key, dflt, tip) => setRow(label,
      '<div style="display:flex;align-items:center;gap:8px">' + setSwitch(key + '_enabled', !!s[key + '_enabled'])
      + '<input class="input num" type="number" style="width:140px;flex:0 0 140px" data-site="' + key + '" value="' + esc(String(s[key] === undefined ? dflt : s[key])) + '" /><span class="ny-set-unit">秒</span></div>', tip);
    const rows = groups.map((gr) => '<tr>'
      + '<td>' + esc(gr.name || '空') + ' (#' + gr.id + ')</td>'
      + '<td><div style="display:flex;align-items:center;gap:6px"><input class="input num" type="number" style="width:120px;flex:0 0 120px" data-site="dg_grace_' + gr.id + '" value="' + esc(String(s['dg_grace_' + gr.id] || '')) + '" /><span class="ny-set-unit">秒</span></div></td>'
      + '<td><div style="display:flex;align-items:center;gap:6px"><input class="input num" type="number" style="width:120px;flex:0 0 120px" data-site="dg_keep_' + gr.id + '" value="' + esc(String(s['dg_keep_' + gr.id] || '')) + '" /><span class="ny-set-unit">秒</span></div></td>'
      + '</tr>').join('');
    return `${card('Telegram Bot 推送通道', `
      ${setRow('启用 Telegram Bot', setSwitch('tg_enabled', !!s.tg_enabled))}
      ${setRow('Bot Token', '<input class="input" data-site="tg_token" placeholder="请输入 Bot 的 Token" value="' + esc(String(s.tg_token || '')) + '" />')}
      ${setRow('Webhook URL', '<input class="input" data-site="tg_webhook" value="' + esc(String(s.tg_webhook || hook)) + '" /><button class="btn" data-act="tg-autofill" style="flex:0 0 auto">自动填充</button>', '填到 Telegram 后台的 webhook 地址')}
      ${saveBar('保存通道配置')}`)}
    ${card('设备离线通知', `
      <div class="ny-set-desc-lines">
        1. 设备离线宽限期：设备最后一次心跳超过该时间后，会被标记为离线，并触发离线通知。<br>
        2. 设备离线保留期：设备离线后继续保留在线会话信息的最长时间，超过后会被彻底移除。<br>
        3. 全局默认值可以单独开启或关闭；关闭时，系统回退到配置文件中的原始设置。<br>
        4. 若某个设备组未启用自定义值，则自动继承全局默认值；若全局默认也未启用，则继续回退到配置文件默认值。
      </div>
      <div class="ny-set-hint">配置按下面两张卡分别保存。</div>`)}
    ${card('全局默认设置', `
      ${numRow('设备离线宽限期', 'offline_grace', 20, '超过该时间未上报心跳即视为离线')}
      ${numRow('设备离线保留期', 'offline_keep', 86400, '离线后继续保留在线会话信息的最长时间')}
      ${saveBar()}`)}
    ${card('设备组覆盖设置', `
      ${tb(['设备组', '自定义设备离线宽限期', '自定义设备离线保留期'], rows || '<tr><td colspan="3">' + emptyState('暂无设备组', 'server') + '</td></tr>')}
      ${saveBar('保存离线通知配置')}`)}`;
  }
  NA_PAGES['admin/notices'] = pageAdminNotices;

  /* 所有「保 存」按钮统一收集本卡内的 [data-site] 提交到 /admin/site */
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-save],[data-act="tg-autofill"]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (b.dataset.act === 'tg-autofill') {
      const inp = document.querySelector('#view input[data-site="tg_webhook"]');
      if (inp) inp.value = location.origin + '/api/v1/guest/telegram/webhook';
      toast('已填入当前站点的 webhook 地址');
      return;
    }
    const cardEl = b.closest('.card');
    if (!cardEl) return;
    const body = {};
    Array.prototype.forEach.call(cardEl.querySelectorAll('[data-site]'), (el) => {
      const k = el.dataset.site;
      if (el.type === 'checkbox') body[k] = el.checked;
      else if (el.tagName === 'SELECT') body[k] = /^-?\d+$/.test(el.value) ? Number(el.value) : el.value;
      else if (el.type === 'number') body[k] = Number(el.value || 0);
      else body[k] = el.value;
    });
    try {
      const r = await api('/admin/site', { method: 'PUT', body: body });
      if (r && r.site) state.site = r.site;
      toast('已保存');
    } catch (err) { toast((err && err.message) || '保存失败'); }
  }, true);
})();
