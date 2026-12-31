'use strict';
/* 设备组「链式出口配置」接管层
   参考站里类型为「链式出口(chain)」的设备组多一个按键，用来配置「下一跳」链路。
   这里只在 role=chain 的行补第 6 个按键，其它行保持 5 个按键不变。
   配置落在该组 config JSON 的 chain 字段：[{ group_id, hop }]，由节点下发后按跳数依次转发。 */

(function () {
  let GROUPS = [];
  let CUR = null;

  const isChainRow = (tr) => /链式出口/.test(tr.innerText || '');

  function configOf(g) {
    try { return JSON.parse(g.config || '{}') || {}; } catch (e) { return {}; }
  }

  async function loadGroups() {
    const d = await api('/admin/devices');
    GROUPS = (d && (d.list || d.groups)) || [];
    return GROUPS;
  }

  function chainRows(list) {
    const opts = (sel) => GROUPS
      .filter((x) => (x.role === 'out' || x.role === 'chain') && Number(x.id) !== Number(CUR.id))
      .map((x) => `<option value="${x.id}"${Number(sel) === Number(x.id) ? ' selected' : ''}>${esc(x.name)}${x.role === 'chain' ? '（链式）' : ''}</option>`)
      .join('') || '<option value="">没有可用出口组</option>';
    return list.map((it) => `<div class="chain-row" style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
      <select class="input" data-hop-group style="flex:1">${opts(it.group_id)}</select>
      <input class="input" data-hop-n type="number" min="1" max="16" value="${Number(it.hop || 1)}" style="width:92px" title="跳数" />
      <button type="button" class="btn btn-sm" data-hop-del>删除</button>
    </div>`).join('');
  }

  async function openChain(id) {
    await loadGroups();
    CUR = GROUPS.find((x) => Number(x.id) === Number(id));
    if (!CUR) { toast('设备组不存在', 'err'); return; }
    const cfg = configOf(CUR);
    const chain = Array.isArray(cfg.chain) ? cfg.chain : [];
    openModal({
      title: `链式出口配置 ${CUR.name} (#${CUR.id})`,
      okText: '保存',
      wide: true,
      body: `<div class="muted" style="margin-bottom:10px">把流量按跳数依次交给下一跳出口组；没有链路时该组直连出口。</div>
        <div data-chain-list>${chainRows(chain)}</div>
        <button type="button" class="btn" data-chain-add>添加下一跳</button>`,
      onOk: async () => {
        const list = Array.prototype.map.call(document.querySelectorAll('#modalWrap [data-chain-list] .chain-row'), (r) => ({
          group_id: Number((r.querySelector('[data-hop-group]') || {}).value || 0),
          hop: Math.max(1, Number((r.querySelector('[data-hop-n]') || {}).value) || 1),
        })).filter((x) => x.group_id);
        const next = Object.assign({}, configOf(CUR), { chain: list });
        await api('/admin/devices/groups/' + CUR.id + '/config', {
          method: 'PUT',
          body: { config: JSON.stringify(next, null, 2) },
        });
        toast('链式出口已保存');
        render();
        return true;
      },
    });
  }

  /* 弹窗内的「添加下一跳 / 删除」 */
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-chain-add]')) {
      e.preventDefault();
      const box = document.querySelector('#modalWrap [data-chain-list]');
      if (box) box.insertAdjacentHTML('beforeend', chainRows([{ group_id: 0, hop: 1 }]));
      return;
    }
    if (e.target.closest('[data-hop-del]')) {
      e.preventDefault();
      const row = e.target.closest('.chain-row');
      if (row) row.remove();
      return;
    }
    const btn = e.target.closest('[data-act="chain-config"]');
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      openChain(btn.dataset.id);
    }
  }, true);

  /* 给 role=chain 的行补第 6 个按键（图标与其它行一致） */
  function decorate() {
    const body = document.getElementById('nyDevBody');
    if (!body) return;
    Array.prototype.forEach.call(body.querySelectorAll('tr[data-id]'), (tr) => {
      if (tr.__chainDone) return;
      tr.__chainDone = true;
      if (!isChainRow(tr)) return;
      const cell = tr.querySelector('td:last-child');
      if (!cell) return;
      const op = cell.querySelector('.rule-op') || cell;
      if (op.querySelector('[data-act="chain-config"]')) return;
      const b = document.createElement('button');
      b.className = 'icon-btn';
      b.setAttribute('data-act', 'chain-config');
      b.setAttribute('data-id', tr.getAttribute('data-id'));
      b.title = '链式出口配置';
      b.innerHTML = (typeof ico === 'function' ? ico('link') : '⛓');
      op.appendChild(b);
    });
  }

  const view = document.getElementById('view');
  if (view) {
    const mo = new MutationObserver(() => decorate());
    mo.observe(view, { childList: true, subtree: true });
    decorate();
  }
})();
