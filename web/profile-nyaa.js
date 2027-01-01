/* profile-nyaa.js —— 个人中心「账户设置」按参考站对齐
   参考站账户设置是两行：
     自动续费   （左标题 + 描述，右开关）
     重置密码   （左标题 + 描述「重置会强制下线其他登录」，右一个「重置密码」按钮）
   点按钮弹窗，填当前密码 + 新密码（留空随机生成）+ 确认，提交 POST /user/password */
(function () {
  'use strict';
  var CSS_ID = 'nyProfCss';

  function css() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = [
      '.ny-arow{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:16px 0;border-bottom:1px solid #f0f0f0;}',
      '.ny-arow:last-child{border-bottom:none;}',
      '.ny-arow .ny-set-title{margin:0 0 4px!important;font-size:16px;font-weight:600;color:rgba(0,0,0,.88);}',
      '.ny-arow .ny-set-desc{color:rgba(0,0,0,.45);font-size:14px;line-height:1.6;}',
      '.ny-arow-r{flex:0 0 auto;display:flex;align-items:center;}',
      '.ny-pwmask{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:2000;display:flex;align-items:flex-start;justify-content:center;padding-top:12vh;}',
      '.ny-pwdlg{width:480px;max-width:calc(100vw - 32px);background:#fff;border-radius:8px;box-shadow:0 6px 16px rgba(0,0,0,.12);padding:20px 24px 16px;box-sizing:border-box;}',
      '.ny-pwdlg h3{margin:0 0 20px;font-size:16px;font-weight:600;color:rgba(0,0,0,.88);}',
      '.ny-pwdlg .ny-pwf{margin-bottom:16px;}',
      '.ny-pwdlg label{display:block;font-size:14px;color:rgba(0,0,0,.88);margin-bottom:6px;}',
      '.ny-pwdlg input{width:100%;height:32px;box-sizing:border-box;border:1px solid #d9d9d9;border-radius:6px;padding:0 11px;font-size:14px;outline:none;}',
      '.ny-pwdlg input:focus{border-color:#1677ff;}',
      '.ny-pwdlg .ny-pwhint{font-size:13px;color:rgba(0,0,0,.45);margin-top:6px;}',
      '.ny-pwdlg .ny-pwfoot{display:flex;justify-content:flex-end;gap:8px;margin-top:8px;}',
      '.ny-pwdlg .ny-pwfoot button{height:32px;padding:0 15px;font-size:14px;border-radius:6px;border:1px solid #d9d9d9;background:#fff;color:rgba(0,0,0,.88);cursor:pointer;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function btnReset() {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = '重置密码';
    b.style.cssText = 'height:32px;padding:0 15px;font-size:14px;border-radius:6px;border:1px solid #d9d9d9;background:#fff;color:rgba(0,0,0,.88);cursor:pointer;';
    return b;
  }

  function openDialog() {
    var mask = document.createElement('div');
    mask.className = 'ny-pwmask';
    mask.innerHTML = '<div class="ny-pwdlg">' +
      '<h3>重置密码</h3>' +
      '<div class="ny-pwf"><label>当前密码</label><input type="password" name="old_password" placeholder="请输入当前密码" /></div>' +
      '<div class="ny-pwf"><label>新密码</label><input type="password" name="new_password" placeholder="留空则随机生成" /><div class="ny-pwhint">重置成功后会强制下线你在其它地方的登录。</div></div>' +
      '<div class="ny-pwf"><label>确认新密码</label><input type="password" name="confirm_password" placeholder="再次输入新密码" /></div>' +
      '<div class="ny-pwfoot"><button type="button" data-a="cancel">取 消</button><button type="button" data-a="ok">确 定</button></div>' +
      '</div>';
    document.body.appendChild(mask);
    var first = mask.querySelector('input');
    if (first) first.focus();

    mask.addEventListener('click', function (e) {
      if (e.target === mask) { mask.remove(); return; }
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a === 'cancel') { mask.remove(); return; }
      submit(mask);
    });
    mask.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') mask.remove();
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') submit(mask);
    });
  }

  function submit(mask) {
    var oldEl = mask.querySelector('[name=old_password]');
    var newEl = mask.querySelector('[name=new_password]');
    var cfEl = mask.querySelector('[name=confirm_password]');
    var oldPw = (oldEl.value || '').trim();
    var newPw = (newEl.value || '').trim();
    var cf = (cfEl.value || '').trim();
    if (!oldPw) { if (window.toast) toast('请输入当前密码'); return; }
    if (newPw && newPw !== cf) { if (window.toast) toast('两次输入的新密码不一致'); return; }
    if (!newPw) { newPw = randomPw(); }
    if (typeof window.api !== 'function') return;
    window.api('/user/password', { method: 'POST', body: { old_password: oldPw, new_password: newPw } })
      .then(function () {
        mask.remove();
        if (window.toast) toast('密码已重置' + (cf ? '' : '：' + newPw));
      })
      .catch(function (err) {
        if (window.toast) toast((err && err.message) || '重置失败');
      });
  }

  function randomPw() {
    var chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%';
    var out = '';
    for (var i = 0; i < 12; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  function run() {
    css();
    var view = document.getElementById('view');
    if (!view) return;
    var form = view.querySelector('form[data-form="password2"]');
    if (!form || form.dataset.nyDone === '1') return;

    var content = form.parentNode;
    if (!content) return;

    /* 1) 重置密码：标题 + 描述 左，按钮 右 */
    var descPw = form.previousElementSibling;
    var titlePw = descPw ? descPw.previousElementSibling : null;
    var rowPw = document.createElement('div');
    rowPw.className = 'ny-arow';
    var leftPw = document.createElement('div');
    if (titlePw) leftPw.appendChild(titlePw);
    if (descPw) leftPw.appendChild(descPw);
    var rightPw = document.createElement('div');
    rightPw.className = 'ny-arow-r';
    var rb = btnReset();
    rb.dataset.act = 'ny-reset-pw';
    rightPw.appendChild(rb);
    rowPw.appendChild(leftPw);
    rowPw.appendChild(rightPw);
    content.insertBefore(rowPw, form);
    form.style.display = 'none';
    form.dataset.nyDone = '1';

    /* 2) 自动续费：标题 + 描述 左，开关 右（保留原位置，不跑到卡片标题前） */
    var sw = content.querySelector('.ny-switch');
    if (sw) {
      var descAR = sw.previousElementSibling;
      var titleAR = descAR ? descAR.previousElementSibling : null;
      if (titleAR && (titleAR.textContent || '').indexOf('自动续费') >= 0) {
        var anchor = document.createElement('span');
        content.insertBefore(anchor, titleAR);
        var rowAR = document.createElement('div');
        rowAR.className = 'ny-arow';
        var leftAR = document.createElement('div');
        var rightAR = document.createElement('div');
        rightAR.className = 'ny-arow-r';
        leftAR.appendChild(titleAR);
        if (descAR) leftAR.appendChild(descAR);
        rightAR.appendChild(sw);
        rowAR.appendChild(leftAR);
        rowAR.appendChild(rightAR);
        content.insertBefore(rowAR, anchor);
        if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
      }
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="ny-reset-pw"]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    openDialog();
  }, true);

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; run(); }, 80);
  }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', function () { setTimeout(run, 350); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
})();
