'use strict';
/* 规则弹窗里的「TLS 入站: 未开启」标签接管层
   参考站里这行不是死文案，是可以点开的面板；这里做成"点一下就地在下面展开"，
   不弹第二个窗、也不会把已经填了一半的规则表单关掉。
   数据落在 site 表 key=tls_entry，接口见 server/extra-routes.js。 */

(function () {
  let STATE = null;

  /* 先把可点的视觉提示挂上（不等状态回来，弹窗一出现就是手型 + 悬停下划线） */
  const style = document.createElement('style');
  style.textContent = '.tls-hint{cursor:pointer}.tls-hint:hover{text-decoration:underline}';
  document.head.appendChild(style);

  const label = () => (STATE && STATE.enabled ? 'TLS 入站: 已开启' : 'TLS 入站: 未开启');
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>\"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function paint() {
    Array.prototype.forEach.call(document.querySelectorAll('.tls-hint'), (el) => {
      el.style.cursor = 'pointer';
      el.title = '点击查看 / 配置站点 TLS 入站';
      const next = label();
      if (el.textContent.trim() !== next) el.textContent = next;
    });
  }

  async function loadState() {
    try {
      STATE = await api('/user/tls-entry');
    } catch (e) {
      STATE = { enabled: false, domain: '', port: 443, mode: 'acme', is_admin: false };
    }
    paint();
    return STATE;
  }

  function panelHtml(st) {
    const admin = !!st.is_admin;
    if (!admin) {
      return `<div class="muted" style="margin:8px 0 4px">当前状态：${st.enabled ? '已开启（域名 ' + esc2(st.domain) + '，端口 ' + st.port + '）' : '未开启'}</div>
        <div class="muted">未开启时规则入口按明文 TCP/UDP 转发；需要 TLS 承载请联系管理员开启。</div>`;
    }
    return `<div class="muted" style="margin:6px 0 10px">开启后入口可用域名 + 证书做 TLS 承载，不再只走明文 TCP/UDP。</div>
      <div style="margin-bottom:8px;display:flex;gap:8px;align-items:center">
        <input type="checkbox" id="tlsEnabled" ${st.enabled ? 'checked' : ''} />
        <label for="tlsEnabled">启用 TLS 入站</label>
      </div>
      <div style="margin-bottom:8px"><label class="muted">入口域名（用于签发证书）</label>
        <input class="input" id="tlsDomain" placeholder="例如 *.nblivenet.top" value="${esc2(st.domain)}" style="width:100%" /></div>
      <div style="margin-bottom:8px"><label class="muted">TLS 监听端口</label>
        <input class="input" id="tlsPort" type="number" min="1" max="65535" value="${Number(st.port || 443)}" style="width:150px" /></div>
      <div style="margin-bottom:10px"><label class="muted">证书方式</label>
        <select class="input" id="tlsMode" style="width:100%">
          <option value="acme"${st.mode === 'acme' ? ' selected' : ''}>自动签发（Let's Encrypt ACME）</option>
          <option value="manual"${st.mode === 'manual' ? ' selected' : ''}>手动上传证书</option>
        </select></div>
      <button type="button" class="btn" data-tls-save>保存 TLS 设置</button>`;
  }

  async function togglePanel(hint) {
    const host = hint.closest('.name-line') || hint.parentElement;
    if (!host) return;
    const old = host.parentElement && host.parentElement.querySelector('[data-tls-panel]');
    if (old && old.dataset.open === '1') { old.remove(); return; }
    if (old) old.remove();
    const st = (STATE && STATE.enabled !== undefined) ? STATE : await loadState();
    const box = document.createElement('div');
    box.setAttribute('data-tls-panel', '1');
    box.dataset.open = '1';
    box.style.cssText = 'border:1px solid #e5e9f0;border-radius:10px;padding:10px 12px;margin:8px 0 10px;background:#fafbfd';
    box.innerHTML = panelHtml(st);
    host.insertAdjacentElement('afterend', box);
  }

  document.addEventListener('click', async function (e) {
    const hint = e.target.closest('.tls-hint');
    if (hint) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      togglePanel(hint);
      return;
    }
    const save = e.target.closest('[data-tls-save]');
    if (save) {
      e.preventDefault();
      e.stopPropagation();
      const box = save.closest('[data-tls-panel]');
      const enabled = !!box.querySelector('#tlsEnabled').checked;
      const domain = (box.querySelector('#tlsDomain').value || '').trim();
      const port = Number(box.querySelector('#tlsPort').value) || 443;
      const mode = box.querySelector('#tlsMode').value;
      if (enabled && !domain) { toast('启用 TLS 入站需要先填入口域名', 'err'); return; }
      try {
        STATE = await api('/admin/tls-entry', { method: 'PUT', body: { enabled, domain, port, mode } });
        STATE.is_admin = true;
        paint();
        box.innerHTML = panelHtml(STATE);
        toast(enabled ? 'TLS 入站已开启' : 'TLS 入站已关闭');
      } catch (err) {
        toast('保存失败：' + ((err && err.message) || '无权限'), 'err');
      }
    }
  }, true);

  const boot = () => {
    if (!document.querySelector('.tls-hint')) return;
    if (STATE) { paint(); return; }
    loadState();
  };
  new MutationObserver(() => boot()).observe(document.body, { childList: true, subtree: true });
  setTimeout(boot, 800);
  setTimeout(boot, 2500);
})();
