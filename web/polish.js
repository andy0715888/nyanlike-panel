'use strict';
/* polish：① 所有弹窗垂直居中 ② 「复制命令」在 http/无权限环境下兜底 ③ 对接命令地址用当前访问域名 */

(function () {
  /* 1. 弹窗居中（覆盖 style-extra.css 的 align-items:flex-start + padding-top:80px） */
  const CSS = `
.modal-wrap{align-items:center!important;justify-content:center!important;padding:24px 16px!important}
.modal{max-height:calc(100vh - 48px)}
`;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);

  /* 2. 复制文本：navigator.clipboard 在 http 或未授权时是 undefined，用 textarea + execCommand 兜底 */
  function copyText(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).catch(() => {});
        return true;
      }
    } catch (e) {}
    let ok = false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    Object.assign(ta.style, { position: 'fixed', top: '-1000px', left: '-1000px', opacity: '0' });
    document.body.appendChild(ta);
    try {
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  window.naCopyText = copyText;

  /* 接管「复制命令 / 复制」按钮，避免旧实现直接调用 navigator.clipboard.writeText 报错 */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act="copy-text"],[data-act="copy"]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const txt = el.getAttribute('data-id') || el.getAttribute('data-text') || '';
    const ok = copyText(txt);
    if (typeof toast === 'function') {
      toast(ok ? '已复制到剪贴板' : '复制被浏览器拦截，请手动选中命令复制', ok ? 'ok' : 'err');
    }
  }, true);

  /* 3. 对接命令里的 127.0.0.1:端口 换成当前访问地址（外网/域名都能直接用） */
  const rawApi = window.api;
  const fixInstall = (s) => String(s || '').replace(/http:\/\/127\.0\.0\.1(:\d+)?/g, location.origin);
  window.api = async function (path, opts) {
    const data = await rawApi(path, opts);
    if (data && Array.isArray(data.list)) {
      data.list.forEach((g) => {
        if (g && typeof g.install === 'string') g.install = fixInstall(g.install);
      });
    }
    return data;
  };
})();
