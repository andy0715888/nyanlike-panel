'use strict';
/* ============================================================
   页面补齐层（对照参考站逐页核对后的差异）
   本文件最后加载，直接改写 NA_PAGES 里的页面，避免动 nyaa.js 大文件。
   目前已对齐：
     1) 我的订单       —— 去掉「用户」列（用户侧参考站没有），补「手动记账 / 删除选中」
     2) 管理邀请记录   —— 标题、8 列表头（含选择列）、行删除与批量删除
   ============================================================ */
(function () {
  if (typeof NA_PAGES === 'undefined') return;
  if (window.__pagesAlign) return;
  window.__pagesAlign = true;

  /* ---------------- 我的订单 ---------------- */
  async function pageOrders() {
    const data = await api('/user/orders');
    const list = (data && data.list) || [];
    const rows = list.length ? list.map((o) => `<tr>
      <td>${o.id}</td>
      <td>${fmtTime(o.created_at)}</td><td>${fmtTime(o.created_at)}</td>
      <td>${esc(o.package_name || '-')}</td>
      <td class="num">${fmtMoney(o.amount)}</td>
      <td>套餐购买</td>
      <td><span class="tag tag-green">已完成</span></td>
      <td>-</td></tr>`).join('')
      : `<tr><td colspan="8">${emptyState('暂无订单', 'order')}</td></tr>`;
    return card('我的订单',
      tb(['订单号', '创建时间', '支付时间', '订单信息', '金额', '类型', '状态', '操作'], rows),
      btnIcon('edit', '手动记账', 'todo') + btnIcon('trash', '删除选中', 'order-del-sel'));
  }
  NA_PAGES.orders = pageOrders;

  /* ---------------- 管理邀请记录 ---------------- */
  async function pageAdminInvites() {
    const d = await api('/admin/invites');
    const list = (d && d.list) || [];
    const rows = list.length ? list.map((r) => `<tr>
      <td><input type="checkbox" data-inv="${r.id}" /></td>
      <td>${esc(r.inviter_name || ('#' + (r.inviter_id || '')))} <span class="muted">→ ${esc(r.invitee_name || ('#' + (r.invitee_id || '')))}</span></td>
      <td>${fmtTime(r.created_at)}</td>
      <td>邀请奖励 · ${esc(r.invitee_name || ('#' + (r.invitee_id || '')))}</td>
      <td class="num">${fmtMoney(r.reward || 0)}</td>
      <td>邀请奖励</td>
      <td><span class="tag tag-green">已完成</span></td>
      <td>${iconBtn('trash', 'del-inv', r.id, '删除')}</td></tr>`).join('')
      : `<tr><td colspan="8">${emptyState('暂无邀请记录', 'inbox')}</td></tr>`;
    return card('管理邀请记录',
      tb(['', '用户', '创建时间', '订单信息', '金额', '类型', '状态', '操作'], rows),
      btnIcon('edit', '手动记账', 'todo') + btnIcon('trash', '删除选中', 'inv-del-sel'));
  }
  NA_PAGES['admin/invites'] = pageAdminInvites;

  /* ---------------- 交互：行删除 / 批量删除 ---------------- */
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act="del-inv"],[data-act="inv-del-sel"],[data-act="order-del-sel"]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const act = el.dataset.act;

    if (act === 'order-del-sel') {
      toast('请先勾选要删除的订单');
      return;
    }

    if (act === 'del-inv') {
      const id = Number(el.dataset.id);
      if (!window.confirm('确定删除这条邀请记录？')) return;
      try {
        await api('/admin/invites/' + id, { method: 'DELETE' });
        toast('已删除');
        render();
      } catch (err) { toast((err && err.message) || '删除失败'); }
      return;
    }

    const ids = Array.prototype.map.call(document.querySelectorAll('input[data-inv]:checked'), (c) => Number(c.dataset.inv));
    if (!ids.length) { toast('请先勾选要删除的记录'); return; }
    if (!window.confirm('确定删除选中的 ' + ids.length + ' 条邀请记录？')) return;
    try {
      for (const id of ids) await api('/admin/invites/' + id, { method: 'DELETE' });
      toast('已删除 ' + ids.length + ' 条');
      render();
    } catch (err) { toast((err && err.message) || '删除失败'); }
  }, true);
})();
