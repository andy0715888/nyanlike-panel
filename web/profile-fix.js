'use strict';
/* 个人中心交互补齐（对齐参考站）：
   1) 账户设置 → 重置密码：先弹二次确认「确认要重置密码吗？取 消 / 确 认」，
      再校验当前密码、新密码留空自动生成 12 位、两次一致性校验，调用 /user/password
   2) 邀请注册 / 邀请注册链接 → 查看邀请记录（弹窗列表）、重置邀请码（新接口）、复制链接（兼容 http）
*/
(function () {
  if (window.__nyProfileFix) return;
  window.__nyProfileFix = true;

  function cardByTitle(t) {
    const list = [].slice.call(document.querySelectorAll('#view .card'));
    for (let i = 0; i < list.length; i++) {
      const h = list[i].querySelector('.card-h h2');
      if (h && h.textContent.trim() === t) return list[i];
    }
    return null;
  }

  /* 12 位随机密码：大写 / 小写 / 数字 / 符号各至少一个 */
  function rndPw(n) {
    n = n || 12;
    const U = 'ABCDEFGHJKLMNPQRSTUVWXYZ', L = 'abcdefghijkmnpqrstuvwxyz', D = '23456789', S = '!@#$%^&*';
    const all = U + L + D + S;
    const out = [U, L, D, S].map((set) => set[Math.floor(Math.random() * set.length)]);
    while (out.length < n) out.push(all[Math.floor(Math.random() * all.length)]);
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out.join('');
  }

  function copyText(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) return Promise.resolve(true);
    } catch (e) { /* fallthrough */ }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
    }
    return Promise.resolve(false);
  }

  /* ---------- 重置密码 ---------- */
  function bindPw() {
    const card = cardByTitle('账户设置');
    if (!card) return false;
    const form = card.querySelector('form');
    if (!form || form.dataset.nyPw) return false;
    form.dataset.nyPw = '1';

    const inputBy = (kw) => {
      const arr = [].slice.call(form.querySelectorAll('input')).filter((i) => i.type !== 'hidden');
      return arr.find((i) => (i.placeholder || '').indexOf(kw) >= 0) || null;
    };

    const submit = async (ev) => {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      const oldI = inputBy('当前密码');
      const newI = inputBy('新密码');
      const cfI = inputBy('确认新密码');
      if (!oldI) return;
      const oldPw = (oldI.value || '').trim();
      let np = (newI && newI.value ? newI.value : '').trim();
      const cf = (cfI && cfI.value ? cfI.value : '').trim();
      if (!oldPw) { toast('请输入当前密码', 'err'); oldI.focus(); return; }
      const generated = !np;
      if (generated) np = rndPw(12);
      if (cf && cf !== np) { toast('两次输入的新密码不一致', 'err'); if (cfI) cfI.focus(); return; }
      if (np.length < 6) { toast('新密码至少 6 位', 'err'); return; }
      loading(true);
      try {
        await api('/user/password', { method: 'POST', body: { old_password: oldPw, new_password: np } });
        if (oldI) oldI.value = '';
        if (newI) newI.value = '';
        if (cfI) cfI.value = '';
        openModal({
          title: '密码已重置',
          body: `<div style="line-height:1.9">
            <p>新密码：<b style="font-size:16px;letter-spacing:.5px">${esc(np)}</b></p>
            <p class="muted">${generated ? '这是系统为你随机生成的密码，请立即保存。' : '请用新密码重新登录。'}重置后你在其它地方的登录会被强制下线。</p>
          </div>`,
          okText: '我已保存',
          onOk: () => { if (typeof render === 'function') render(); }
        });
      } catch (e) {
        toast(e.message || '重置失败', 'err');
      } finally { loading(false); }
    };

    form.addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); askConfirm(() => submit()); }, true);
    const btn = [].slice.call(form.querySelectorAll('button')).find((b) => b.textContent.trim() === '重置密码');
    if (btn) {
      btn.type = 'button';
      btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); askConfirm(() => submit()); }, true);
    }
    return true;
  }

  /* 参考站是先弹确认框「确认要重置密码吗？取 消 / 确 认」 */
  function askConfirm(fn) {
    let cs = document.getElementById('nyPwConfirmCss');
    if (!cs) {
      cs = document.createElement('style');
      cs.id = 'nyPwConfirmCss';
      cs.textContent = [
        '.ny-cfmask{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:2000;display:flex;align-items:flex-start;justify-content:center;padding-top:16vh;}',
        '.ny-cfdlg{width:416px;max-width:calc(100vw - 32px);background:#fff;border-radius:8px;box-shadow:0 6px 16px rgba(0,0,0,.12);padding:20px 24px 16px;box-sizing:border-box;}',
        '.ny-cftxt{font-size:14px;color:rgba(0,0,0,.88);line-height:1.6;margin-bottom:20px;}',
        '.ny-cffoot{display:flex;justify-content:flex-end;gap:8px;}',
        '.ny-cffoot button{height:32px;padding:0 15px;font-size:14px;border-radius:6px;border:1px solid #d9d9d9;background:#fff;color:rgba(0,0,0,.88);cursor:pointer;}'
      ].join('\n');
      document.head.appendChild(cs);
    }
    const mask = document.createElement('div');
    mask.className = 'ny-cfmask';
    mask.innerHTML = '<div class="ny-cfdlg"><div class="ny-cftxt">确认要重置密码吗？</div>' +
      '<div class="ny-cffoot"><button type="button" data-a="cancel">取 消</button><button type="button" data-a="ok">确 认</button></div></div>';
    document.body.appendChild(mask);
    const off = () => { mask.remove(); window.removeEventListener('hashchange', off); };
    window.addEventListener('hashchange', off);
    mask.addEventListener('click', (e) => {
      if (e.target === mask) { off(); return; }
      const b = e.target.closest('button');
      if (!b) return;
      off();
      if (b.dataset.a === 'ok') fn();
    });
  }

  /* ---------- 邀请记录 / 重置邀请码 ---------- */
  async function showInvites() {
    loading(true);
    try {
      const d = await api('/user/invites');
      const rows = (d.list || []).map((r) => `<tr>
        <td>${esc(r.invitee_name || '-')}</td>
        <td>${Number(r.reward || 0).toFixed(2)} 元</td>
        <td>${esc(fmtTime(r.created_at))}</td></tr>`).join('');
      openModal({
        title: '我的邀请记录',
        body: `<p class="muted" style="margin:0 0 12px">共 ${(d.list || []).length} 条，累计奖励 ${Number(d.total_reward || 0).toFixed(2)} 元</p>
          <div class="table-wrap"><table class="tb"><thead><tr><th>被邀请人</th><th>奖励</th><th>时间</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="3" class="muted">暂无邀请记录</td></tr>'}</tbody></table></div>`,
        okText: '关闭',
        wide: true,
        onOk: null
      });
    } catch (e) {
      toast(e.message || '读取失败', 'err');
    } finally { loading(false); }
  }

  function resetInvite() {
    openModal({
      title: '重置邀请码',
      body: '<p style="line-height:1.9">重置后旧邀请码立即失效，已注册的用户不受影响。确定重置吗？</p>',
      okText: '确定重置',
      onOk: async () => {
        try {
          const d = await api('/user/invite/reset', { method: 'POST', body: {} });
          toast('新邀请码：' + d.invite_code);
          if (typeof render === 'function') render();
        } catch (e) {
          toast(e.message || '重置失败', 'err');
        }
      }
    });
  }

  function bindInvite() {
    const cards = [].slice.call(document.querySelectorAll('#view .card'));
    cards.forEach((card) => {
      const h = card.querySelector('.card-h h2');
      const title = h ? h.textContent.trim() : '';
      if (title !== '邀请注册' && title !== '邀请注册链接') return;
      [].slice.call(card.querySelectorAll('button')).forEach((b) => {
        const t = b.textContent.trim();
        if (b.dataset.nyBound) return;
        if (t === '查看邀请记录') { b.dataset.nyBound = '1'; b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); showInvites(); }, true); }
        else if (t === '重置邀请码') { b.dataset.nyBound = '1'; b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); resetInvite(); }, true); }
        else if (t === '复制链接') {
          b.dataset.nyBound = '1';
          b.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            const link = (card.textContent.match(/https?:\/\/\S+/) || [])[0] || '';
            if (!link) return toast('未找到邀请链接', 'err');
            copyText(link).then((ok) => toast(ok ? '邀请链接已复制' : '复制失败，请手动选中复制', ok ? '' : 'err'));
          }, true);
        }
      });
    });
  }

  function tick() { bindPw(); bindInvite(); }

  function start() {
    const v = document.getElementById('view');
    if (!v) return setTimeout(start, 300);
    new MutationObserver(() => tick()).observe(v, { childList: true, subtree: true });
    tick();
    let n = 0;
    const iv = setInterval(() => { tick(); if (++n > 40) clearInterval(iv); }, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
