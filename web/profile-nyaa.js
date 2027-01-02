/* profile-nyaa.js —— 个人中心「重置密码」按参考站行为
   参考站是内联表单（当前密码 / 新密码留空随机生成 / 确认新密码 + 「重置密码」按钮），
   点按钮先弹二次确认「确认要重置密码吗？取 消 / 确 认」，确认后才提交 POST /user/password。
   这里只拦截提交、补确认框，不改表单结构与位置。 */
(function () {
  'use strict';
  var CSS_ID = 'nyPwConfirmCss';

  function css() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = [
      '.ny-cfmask{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:2000;display:flex;align-items:flex-start;justify-content:center;padding-top:16vh;}',
      '.ny-cfdlg{width:416px;max-width:calc(100vw - 32px);background:#fff;border-radius:8px;box-shadow:0 6px 16px rgba(0,0,0,.12);padding:20px 24px 16px;box-sizing:border-box;}',
      '.ny-cfdlg .ny-cftxt{font-size:14px;color:rgba(0,0,0,.88);line-height:1.6;margin-bottom:20px;}',
      '.ny-cfdlg .ny-cffoot{display:flex;justify-content:flex-end;gap:8px;}',
      '.ny-cfdlg .ny-cffoot button{height:32px;padding:0 15px;font-size:14px;border-radius:6px;border:1px solid #d9d9d9;background:#fff;color:rgba(0,0,0,.88);cursor:pointer;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function randomPw() {
    var chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%';
    var out = '';
    for (var i = 0; i < 12; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  function submitPw(fd) {
    var oldPw = String(fd.get('old_password') || '').trim();
    var newPw = String(fd.get('new_password') || '').trim();
    var cf = String(fd.get('confirm_password') || '').trim();
    if (!oldPw) { if (window.toast) toast('请输入当前密码'); return; }
    if (newPw && cf && newPw !== cf) { if (window.toast) toast('两次输入的新密码不一致'); return; }
    if (!newPw) newPw = randomPw();
    if (typeof window.api !== 'function') return;
    window.api('/user/password', { method: 'POST', body: { old_password: oldPw, new_password: newPw } })
      .then(function () { if (window.toast) toast('密码已重置'); })
      .catch(function (err) { if (window.toast) toast((err && err.message) || '重置失败'); });
  }

  function confirmThen(fd) {
    css();
    var mask = document.createElement('div');
    mask.className = 'ny-cfmask';
    mask.innerHTML = '<div class="ny-cfdlg"><div class="ny-cftxt">确认要重置密码吗？</div>' +
      '<div class="ny-cffoot"><button type="button" data-a="cancel">取 消</button><button type="button" data-a="ok">确 认</button></div></div>';
    document.body.appendChild(mask);
    mask.addEventListener('click', function (e) {
      if (e.target === mask) { mask.remove(); return; }
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a === 'ok') { mask.remove(); submitPw(fd); }
      else mask.remove();
    });
    mask.addEventListener('keydown', function (e) { if (e.key === 'Escape') mask.remove(); });
  }

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || !f.matches || !f.matches('form[data-form="password2"]')) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    confirmThen(new FormData(f));
  }, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', css);
  else css();
})();
