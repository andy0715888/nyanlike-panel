'use strict';
/* 管理 > 推送通知：按参考站结构重做
   卡1 Telegram Bot 推送通道（启用 / Bot Token / Webhook URL + 自动填充 + 保存）
   卡2 设备离线通知（行为说明 alert + 全局默认设置 + 设备组覆盖设置 + 保存）
*/
(function () {
  if (window.__nyPushPage) return;
  window.__nyPushPage = true;

  const css = `
#nyPushPage .card{margin-bottom:16px}
#nyPushPage .card-h h2{display:flex;align-items:center;gap:6px}
.ny-help{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:50%;
  border:1px solid rgba(0,0,0,.35);color:rgba(0,0,0,.45);font-size:10px;line-height:1;cursor:help;font-weight:400}
html.dark .ny-help{border-color:rgba(255,255,255,.4);color:rgba(255,255,255,.5)}
.ny-form{display:flex;flex-direction:column;gap:4px}
.ny-row{display:flex;align-items:center;gap:16px;min-height:44px}
.ny-row>label{width:230px;flex:0 0 230px;color:rgba(0,0,0,.88);display:flex;align-items:center;gap:6px}
html.dark .ny-row>label{color:rgba(255,255,255,.88)}
.ny-ctl{display:flex;align-items:center;gap:8px;flex:1;min-width:0}
.ny-ctl input[type="text"],.ny-ctl input[type="password"]{flex:1;min-width:0;max-width:420px;height:32px;padding:4px 11px;border:1px solid #d9d9d9;border-radius:6px;
  font-size:14px;background:#fff;color:rgba(0,0,0,.88);box-sizing:border-box}
html.dark .ny-ctl input{background:#141414;border-color:#424242;color:rgba(255,255,255,.88)}
.ny-sw{position:relative;display:inline-flex;width:44px;height:22px;flex:0 0 44px;cursor:pointer}
.ny-sw input{position:absolute;opacity:0;width:0;height:0}
.ny-sw i{position:absolute;inset:0;border-radius:100px;background:rgba(0,0,0,.25);transition:.2s}
.ny-sw i:after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:.2s;box-shadow:0 2px 4px rgba(0,0,0,.2)}
.ny-sw input:checked+i{background:#1677ff}
.ny-sw input:checked+i:after{transform:translateX(22px)}
.ny-num{width:100px;flex:0 0 100px;height:32px;padding:4px 11px;border:1px solid #d9d9d9;border-radius:6px;font-size:14px;box-sizing:border-box;
  background:#fff;color:rgba(0,0,0,.88)}
html.dark .ny-num{background:#141414;border-color:#424242;color:rgba(255,255,255,.88)}
.ny-unit{color:rgba(0,0,0,.45);font-size:14px}
html.dark .ny-unit{color:rgba(255,255,255,.45)}
.ny-switch-off .ny-num{background:#f5f5f5;color:rgba(0,0,0,.25);border-color:#e5e5e5}
html.dark .ny-switch-off .ny-num{background:#1f1f1f;color:rgba(255,255,255,.25);border-color:#303030}
.ny-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:8px}
.ny-alert{display:flex;gap:10px;background:#e6f4ff;border:1px solid #91caff;border-radius:8px;padding:12px 16px;margin:0 0 16px}
html.dark .ny-alert{background:#111a2c;border-color:#15325b;color:rgba(255,255,255,.85)}
.ny-alert .ico{flex:0 0 18px;width:18px;height:18px;border-radius:50%;background:#1677ff;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;margin-top:2px}
.ny-alert ol{margin:6px 0 0;padding-left:18px;line-height:1.9}
.ny-alert .t{font-weight:600}
.ny-sub{border:1px solid #f0f0f0;border-radius:8px;margin-bottom:16px}
html.dark .ny-sub{border-color:rgba(255,255,255,.12)}
.ny-sub-h{font-weight:600;padding:12px 16px;border-bottom:1px solid #f0f0f0;background:#fafafa;border-radius:8px 8px 0 0}
html.dark .ny-sub-h{background:#1f1f1f;border-bottom-color:rgba(255,255,255,.12)}
.ny-sub-b{padding:8px 16px}
.ny-grp-name{display:flex;align-items:center;gap:6px}
.ny-grp-cell{display:flex;align-items:center;gap:8px;white-space:nowrap}
`;

  const st = document.createElement('style');
  st.id = 'ny-push-css';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function sw(id, checked) {
    return `<label class="ny-sw"><input type="checkbox" id="${id}"${checked ? ' checked' : ''}><i></i></label>`;
  }

  function isPushPage() {
    return location.hash.indexOf('#/admin/push_settings') === 0 || location.hash.indexOf('#/admin/push-settings') === 0;
  }

  function numRow(label, id, val, enabled, tip) {
    return `<div class="ny-row${enabled ? '' : ' ny-switch-off'}" data-row="${id}">
      <label>${label}${tip ? `<span class="ny-help" title="${tip}">?</span>` : ''}</label>
      <div class="ny-ctl">${sw(id + 'On', enabled)}
        <input class="ny-num" type="number" id="${id}" value="${val}">
        <span class="ny-unit">秒</span></div></div>`;
  }

  function renderSkeleton(cfg, groups) {
    const tg = cfg.telegram || {};
    const off = cfg.offline || {};
    const gRows = (groups || []).map((g) => {
      const o = (off.groups || {})[String(g.id)] || {};
      const gr = o.grace || { enabled: false, value: 20 };
      const kp = o.keep || { enabled: false, value: 86400 };
      return `<tr data-gid="${g.id}">
        <td><div class="ny-grp-name">${esc(g.name || '-')} <span class="muted">(#${g.id})</span></div></td>
        <td><div class="ny-grp-cell">${sw('g' + g.id + 'graceOn', gr.enabled)}
          <input class="ny-num" type="number" id="g${g.id}grace" value="${gr.value}"><span class="ny-unit">秒</span></div></td>
        <td><div class="ny-grp-cell">${sw('g' + g.id + 'keepOn', kp.enabled)}
          <input class="ny-num" type="number" id="g${g.id}keep" value="${kp.value}"><span class="ny-unit">秒</span></div></td>
      </tr>`;
    }).join('');

    return `<div id="nyPushPage">
      <div class="card">
        <div class="card-h"><h2>Telegram Bot 推送通道 <span class="ny-help" title="配置 Telegram Bot 后，设备离线、流量预警等消息会通过该 Bot 推送到你的 Telegram。">?</span></h2></div>
        <div class="ny-form">
          <div class="ny-row"><label>启用 Telegram Bot</label><div class="ny-ctl">${sw('nyTgOn', !!tg.enabled)}</div></div>
          <div class="ny-row"><label>Bot Token</label><div class="ny-ctl"><input type="text" id="nyTgToken" placeholder="例如 8212690455:AAFyRvs3..." value="${esc(tg.token || '')}"></div></div>
          <div class="ny-row"><label>Webhook URL <span class="ny-help" title="Telegram 回调本站的地址，需公网可访问。">?</span></label>
            <div class="ny-ctl"><input type="text" id="nyTgHook" value="${esc(tg.webhook || '')}">
              <button class="btn" id="nyFillHook">自动填充</button></div></div>
        </div>
        <div class="ny-actions"><button class="btn primary" id="nySaveTg">保存通道配置</button></div>
      </div>

      <div class="card">
        <div class="card-h"><h2>设备离线通知 <span class="ny-help" title="设备心跳超过宽限期即标记离线并推送通知；保留期控制离线会话信息保留时长。">?</span></h2></div>
        <div class="ny-alert"><span class="ico">i</span>
          <div><div class="t">行为说明</div>
          <ol>
            <li>设备离线宽限期：设备最后一次心跳超过该时间后，会被标记为离线，并触发离线通知。</li>
            <li>设备离线保留期：设备离线后继续保留在线会话信息的最长时间，超过后会被彻底移除。</li>
            <li>全局默认值可以单独开启或关闭；关闭时，系统回退到配置文件中的原始设置。</li>
            <li>若某个设备组未启用自定义值，则自动继承全局默认值；若全局默认也未启用，则继续回退到配置文件默认值。</li>
          </ol></div></div>

        <div class="ny-sub">
          <div class="ny-sub-h">全局默认设置</div>
          <div class="ny-sub-b">
            ${numRow('设备离线宽限期', 'nyGrace', off.grace ? off.grace.value : 20, !!(off.grace && off.grace.enabled), '设备最后一次心跳超过该时间即标记离线')}
            ${numRow('设备离线保留期', 'nyKeep', off.keep ? off.keep.value : 86400, !!(off.keep && off.keep.enabled), '设备离线后保留在线会话信息的最长时间')}
          </div>
        </div>

        <div class="ny-sub">
          <div class="ny-sub-h">设备组覆盖设置</div>
          <div class="table-wrap"><table class="tb">
            <thead><tr><th>设备组</th><th>自定义设备离线宽限期</th><th>自定义设备离线保留期</th></tr></thead>
            <tbody>${gRows || '<tr><td colspan="3" class="muted">暂无设备组</td></tr>'}</tbody>
          </table></div>
        </div>

        <div class="ny-actions"><button class="btn primary" id="nySaveOff">保存离线通知配置</button></div>
      </div>
    </div>`;
  }

  function collectGroups(root) {
    const out = {};
    [].slice.call(root.querySelectorAll('tr[data-gid]')).forEach((tr) => {
      const gid = tr.getAttribute('data-gid');
      const gOn = tr.querySelector('#g' + gid + 'graceOn');
      const kOn = tr.querySelector('#g' + gid + 'keepOn');
      out[gid] = {
        grace: { enabled: !!(gOn && gOn.checked), value: Number((tr.querySelector('#g' + gid + 'grace') || {}).value) || 20 },
        keep: { enabled: !!(kOn && kOn.checked), value: Number((tr.querySelector('#g' + gid + 'keep') || {}).value) || 86400 }
      };
    });
    return out;
  }

  function bind(root) {
    const tgOn = root.querySelector('#nyTgOn');
    const token = root.querySelector('#nyTgToken');
    const hook = root.querySelector('#nyTgHook');

    const fill = root.querySelector('#nyFillHook');
    if (fill) fill.addEventListener('click', () => {
      hook.value = location.origin + '/api/v1/guest/telegram-webhook';
      toast('已填入本站回调地址');
    });

    const saveTg = root.querySelector('#nySaveTg');
    if (saveTg) saveTg.addEventListener('click', async () => {
      if (tgOn.checked && !token.value.trim()) return toast('请先填写 Bot Token', 'err');
      try {
        await api('/admin/push-config', { method: 'PUT', body: { telegram: { enabled: tgOn.checked, token: token.value.trim(), webhook: hook.value.trim() } } });
        toast('通道配置已保存');
      } catch (e) { toast(e.message || '保存失败', 'err'); }
    });

    root.querySelectorAll('.ny-row[data-row]').forEach((row) => {
      const input = row.querySelector('.ny-sw input');
      if (input) input.addEventListener('change', () => row.classList.toggle('ny-switch-off', !input.checked));
    });

    const saveOff = root.querySelector('#nySaveOff');
    if (saveOff) saveOff.addEventListener('click', async () => {
      const graceOn = root.querySelector('#nyGraceOn');
      const keepOn = root.querySelector('#nyKeepOn');
      try {
        await api('/admin/push-config', {
          method: 'PUT',
          body: {
            offline: {
              grace: { enabled: !!(graceOn && graceOn.checked), value: Number(root.querySelector('#nyGrace').value) || 20 },
              keep: { enabled: !!(keepOn && keepOn.checked), value: Number(root.querySelector('#nyKeep').value) || 86400 },
              groups: collectGroups(root)
            }
          }
        });
        toast('离线通知配置已保存');
      } catch (e) { toast(e.message || '保存失败', 'err'); }
    });
  }

  let lastHash = '';
  let tries = 0;

  async function mount() {
    if (!isPushPage()) return;
    const view = document.getElementById('view');
    if (!view) return;
    if (view.querySelector('#nyPushPage')) return;
    if (tries > 4) return;
    tries++;
    try {
      const [cfg, dev] = await Promise.all([
        api('/admin/push-config'),
        api('/admin/devices').catch(() => ({ list: [] }))
      ]);
      const groups = (dev && (dev.list || dev.groups)) || [];
      view.innerHTML = renderSkeleton(cfg || {}, groups);
      bind(view.querySelector('#nyPushPage'));
    } catch (e) {
      /* 接口异常时保持原页面，不覆盖 */
    }
  }

  function tick() {
    if (!isPushPage()) { lastHash = location.hash; return; }
    if (lastHash !== location.hash) { lastHash = location.hash; tries = 0; }
    const view = document.getElementById('view');
    if (view && !view.querySelector('#nyPushPage')) mount();
  }

  function start() {
    const view = document.getElementById('view');
    if (!view) return setTimeout(start, 300);
    new MutationObserver(() => tick()).observe(view, { childList: true, subtree: false });
    window.addEventListener('hashchange', () => { lastHash = ''; tries = 0; setTimeout(tick, 60); });
    tick();
    setInterval(tick, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
