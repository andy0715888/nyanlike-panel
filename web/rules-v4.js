'use strict';
/* 转发规则页按 nyaa 复刻：入口列（组名 + 倍率徽章 + 端口/N 个地址）、出口、操作列 6 个图标按钮、地址列表/诊断/JSON 弹窗；工具栏管理分组/批量导入/批量切换/统计数据/清空流量 */

(function () {
  NA_ICONS.help = '<circle cx="8" cy="8" r="5.6"/><path d="M6.5 6.4a1.7 1.7 0 0 1 3.3.9c0 1-1.6 1.1-1.6 2"/><circle cx="8.2" cy="11.4" r=".5"/>';
  NA_ICONS.json = '<path d="M6.2 3.2H4.6a1.2 1.2 0 0 0-1.2 1.2v2a1.6 1.6 0 0 1-1.6 1.6 1.6 1.6 0 0 1 1.6 1.6v2a1.2 1.2 0 0 0 1.2 1.2h1.6"/><path d="M9.8 3.2h1.6a1.2 1.2 0 0 1 1.2 1.2v2a1.6 1.6 0 0 0 1.6 1.6 1.6 1.6 0 0 0-1.6 1.6v2a1.2 1.2 0 0 1-1.2 1.2H9.8"/>';

  const CSS = `
.tb td.entry-cell{white-space:nowrap;min-width:250px;line-height:1.5}
.tb td.entry-cell>div{white-space:nowrap}
.tb td.name-cell{white-space:nowrap;min-width:150px}
.tb td.num{white-space:nowrap}
.tb td.op-cell{white-space:nowrap}
.entry-t{color:#8c8c8c}
.entry-g{color:#262626;font-weight:500}
.rate-badge{display:inline-block;margin-left:4px;padding:0 6px;font-size:12px;line-height:18px;border:1px solid #b7eb8f;background:#f6ffed;color:#52c41a;border-radius:2px;vertical-align:1px;white-space:nowrap}
.entry-sub{margin-top:2px;color:#595959;font-size:13px;white-space:nowrap}
.addr-link{color:#1677ff;cursor:pointer;margin-left:4px;white-space:nowrap}
.addr-link:hover{text-decoration:underline}
.rule-op{display:flex;gap:6px}
.modal.w-addr{width:min(430px,100%)}
.plain-head{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;color:#262626;padding:14px 0 8px}
.plain-head svg{color:#1677ff}
.addr-list{font-size:13px;color:#434343;line-height:26px;max-height:60vh;overflow:auto;word-break:break-all}
.addr-list .addr-row b{font-weight:600;color:#262626;margin-right:0}
.json-box{width:100%;min-height:280px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;line-height:20px;padding:10px;border:1px solid #d9d9d9;border-radius:4px;background:#fafafa;color:#262626}
/* 诊断结果弹窗（nyaa 结构：入口诊断 / 出口诊断 / 面板反馈） */
.modal.w-diag{width:min(760px,100%)}
.dg-h{font-size:14px;font-weight:600;color:#262626;margin:16px 0 8px}
.dg-h:first-of-type{margin-top:4px}
.dg-empty{color:#8c8c8c;font-size:13px;padding:2px 0 6px}
.dg-card{border:1px solid #f0f0f0;border-radius:4px;overflow:hidden;background:#fff}
.dg-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;background:#fafafa}
.dg-card-head b{font-size:13px;font-weight:600;color:#262626}
.dg-gid{font-size:12px;line-height:18px;padding:0 6px;border:1px solid #91caff;background:#e6f4ff;color:#1677ff;border-radius:2px;white-space:nowrap}
.dg-tb{width:100%;border-collapse:collapse;font-size:13px}
.dg-tb th{font-weight:600;color:#262626;text-align:left;padding:8px 12px;background:#fafafa;border-top:1px solid #f0f0f0;border-bottom:1px solid #f0f0f0;white-space:nowrap}
.dg-tb td{padding:8px 12px;color:#434343;border-bottom:1px solid #f5f5f5;vertical-align:top}
.dg-tb td:first-child{color:#595959;width:84px;white-space:nowrap}
.dg-tb td:last-child div{line-height:20px;word-break:break-all}
.dg-backend{border:1px solid #f0f0f0;border-radius:4px;padding:10px 12px;font-size:13px;color:#434343;line-height:22px;background:#fff}
.dg-loading{display:flex;align-items:center;gap:8px;color:#595959;font-size:13px;padding:14px 0}
.dg-spin{width:14px;height:14px;border:2px solid #d9d9d9;border-top-color:#1677ff;border-radius:50%;animation:dgspin .8s linear infinite}
@keyframes dgspin{to{transform:rotate(360deg)}}
.grp-row{display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid #f0f0f0;border-radius:4px;margin-bottom:8px;font-size:13px;color:#262626}
`;
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);

  const addrLines = (txt) => String(txt || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

  function findRule(id) {
    return ((state.rulesData || {}).list || []).find((r) => Number(r.id) === Number(id));
  }

  /* 只有「知道了」一个按钮的信息弹窗（nyaa 的地址列表样式） */
  function infoModal(title, bodyHtml, okText) {
    const wrap = document.getElementById('modalWrap');
    wrap.innerHTML = `<div class="modal w-addr">
      <div class="modal-body">
        <div class="plain-head">${ico('help')}<span>${esc(title)}</span></div>
        ${bodyHtml}
      </div>
      <div class="modal-foot"><button class="btn btn-primary" data-modal-close>${esc(okText || '知道了')}</button></div>
    </div>`;
    wrap.classList.add('show');
    const close = () => { wrap.classList.remove('show'); wrap.innerHTML = ''; };
    wrap.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', close));
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    return close;
  }

  /* 诊断弹窗（nyaa 结构：入口诊断 / 出口诊断 / 面板反馈），内容可先占位后回填 */
  function diagModalOpen(title, bodyHtml) {
    const wrap = document.getElementById('modalWrap');
    wrap.innerHTML = `<div class="modal w-diag">
      <div class="modal-body">
        <div class="plain-head">${ico('help')}<span>${esc(title)}</span></div>
        <div data-diag-body>${bodyHtml}</div>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" data-modal-close>关闭</button></div>
    </div>`;
    wrap.classList.add('show');
    const close = () => { wrap.classList.remove('show'); wrap.innerHTML = ''; };
    wrap.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', close));
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    return {
      close,
      fill: (html) => {
        const box = wrap.querySelector('[data-diag-body]');
        if (box && wrap.classList.contains('show')) box.innerHTML = html;
      },
    };
  }

  function diagSideHtml(s) {
    if (!s) return '<div class="dg-empty">没有诊断结果。</div>';
    const rows = (s.result || []).map((x) => `<tr><td>${esc(x.name)}</td><td>${String(x.result || '')
      .split(/\r?\n/).map((l) => `<div>${esc(l)}</div>`).join('')}</td></tr>`).join('');
    return `<div class="dg-card">
      <div class="dg-card-head"><b>${esc(s.gn || '-')}</b><span class="dg-gid">GID:${esc(s.gid)}</span></div>
      <table class="dg-tb"><thead><tr><th>名称</th><th>诊断结果详情</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="2"><div class="dg-empty">该节点没有在线设备</div></td></tr>'}</tbody></table>
    </div>`;
  }

  function diagHtml(d) {
    const backend = ((d && d.backend) || []).map((l) => `<div>${esc(l)}</div>`).join('') || '<div class="dg-empty">无</div>';
    return `<h3 class="dg-h">入口诊断 (Inbound)</h3>
      ${d && d.inbound ? diagSideHtml(d.inbound) : '<div class="dg-empty">没有入口诊断结果。</div>'}
      <h3 class="dg-h">出口诊断 (Outbounds)</h3>
      ${d && d.outbounds ? diagSideHtml(d.outbounds) : '<div class="dg-empty">没有出口诊断结果。</div>'}
      <h3 class="dg-h">面板反馈 (Backend)</h3>
      <div class="dg-backend">${backend}</div>`;
  }

  function entryCell(r) {
    const lines = addrLines(r.connect_addr);
    const port = r.port || 0;
    let sub = '';
    if (lines.length > 1) {
      sub = `端口:${port} <a class="addr-link" data-act="rule-addrs" data-id="${r.id}">${lines.length} 个地址</a>`;
    } else if (lines.length === 1) {
      sub = esc(lines[0]) + (port ? ':' + port : '');
    } else {
      sub = `端口:${port} <span class="muted">暂无地址</span>`;
    }
    return `<td class="entry-cell">
      <div><span class="entry-t">入口:</span> <span class="entry-g">${esc(r.group_name || '-')}</span><span class="rate-badge">倍率 ${r.multiplier}</span></div>
      <div class="entry-sub">${sub}</div>
    </td>`;
  }

  async function pageRulesV4() {
    const data = await api('/user/rules');
    state.rulesData = data;
    const st = data.stats;
    const tags = [...new Set(data.list.map((r) => r.tag).filter(Boolean))];
    const filterTag = state.ruleTag || '';
    const list = filterTag ? data.list.filter((r) => (filterTag === '__none' ? !r.tag : r.tag === filterTag)) : data.list;

    const rows = list.map((r) => `<tr>
      <td style="width:40px"><input type="checkbox" class="rule-check" value="${r.id}" ${state.selected.has(r.id) ? 'checked' : ''} /></td>
      <td class="name-cell"><div style="font-weight:500">${esc(r.name)} <span class="muted" style="font-weight:400">(#${r.id})</span></div></td>
      ${entryCell(r)}
      <td>${esc(r.target || '-')}</td>
      <td class="num">${fmtGB(r.used_bytes)}</td>
      <td>${statusTag(r.status)}</td>
      <td class="op-cell"><div class="rule-op">
        ${iconBtn(r.status === 'active' ? 'pause' : 'play', 'toggle-rule', r.id, r.status === 'active' ? '暂停' : '启动').replace(`data-id="${r.id}"`, `data-id="${r.id}" data-status="${r.status === 'active' ? 'paused' : 'active'}"`)}
        ${iconBtn('help', 'diag-rule', r.id, '诊断')}
        ${iconBtn('copy', 'copy-rule', r.id, '复制规则（预填后新增）')}
        ${iconBtn('edit', 'edit-rule', r.id, '编辑')}
        ${iconBtn('edit', 'rule-json', r.id, '高级编辑')}
        ${iconBtn('trash', 'del-rule', r.id, '删除', 'danger')}
      </div></td></tr>`).join('');

    const rail = `<div class="rail">
        <div class="r" data-act="manage-groups">${ico('grouping')}分组</div>
        <div class="r" data-act="new-rule">${ico('plus')}单条</div>
        <div class="r" data-act="import-rules">${ico('box')}批量</div>
        <div class="r" data-act="import-rules">${ico('down')}导入</div>
        <div class="r" data-act="export-rules">${ico('up')}导出</div>
        <div class="r" data-act="batch-flip">${ico('refresh')}切换</div>
        <div class="r" data-act="stats">${ico('chart')}流量</div>
        <div class="r" data-act="batch" data-id="pause">${ico('pause')}暂停</div>
        <div class="r" data-act="batch" data-id="start">${ico('play')}启动</div>
        <div class="r" data-act="batch" data-id="delete">${ico('trash')}删除</div>
      </div>`;

    return `${card('我的转发规则', `
        <div class="card-toolbar">
          ${btnIcon('search', '搜索规则', 'rule-search')}
          ${btnIcon('refresh', '刷新', 'reload')}
          ${btnIcon('stats', '统计数据', 'stats')}
        </div>
        <div class="inline-stats" style="margin-bottom:14px">
          <span class="kv">流量: ${fmtGB(st.traffic_used)} / ${st.traffic_total ? fmtGB(st.traffic_total) : '不限'}</span>
          <span class="kv">到期: ${fmtTime(st.expired_at)}</span>
          <span class="kv">规则数: ${st.rule_count} / ${st.max_rules}</span>
          <span class="kv" data-act="manage-groups" style="cursor:pointer">${ico('gear')} 管理分组</span>
          ${chip('全部', 'filter-tag', '', filterTag === '')}
          ${chip(`未分组 (${data.list.filter((r) => !r.tag).length})`, 'filter-tag', '__none', filterTag === '__none')}
          ${tags.map((t) => chip(`${esc(t)} (${data.list.filter((r) => r.tag === t).length})`, 'filter-tag', esc(t), filterTag === t)).join('')}
        </div>
        <div class="card-toolbar">
          ${btnIcon('plus', '添加规则', 'new-rule')}
          ${btnIcon('down', '批量导入', 'import-rules')}
          ${btnIcon('up', '批量导出', 'export-rules')}
          ${btnIcon('refresh', '批量切换', 'batch-flip')}
          ${btnIcon('trash', '清空流量', 'clear-traffic')}
          ${btnIcon('trash', '删除选中', 'batch', 'delete')}
        </div>
        ${tb(['', '规则名', '入口', '出口', '已用流量', '状态', '操作'], rows)}
      `)}${rail}`;
  }

  NA_PAGES.rules = pageRulesV4;

  /* ---------------- 交互 ---------------- */
  document.addEventListener('click', async function (e) {
    const el = e.target.closest('[data-act="rule-addrs"],[data-act="diag-rule"],[data-act="copy-rule"],[data-act="rule-json"]');
    if (!el) return;
    const act = el.dataset.act;
    const r = findRule(el.dataset.id);
    if (!r) return;

    if (act === 'rule-addrs') {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const lines = addrLines(r.connect_addr);
      const body = `<div class="addr-list">${lines.map((l) => `<div class="addr-row">${l.startsWith('-') ? esc(l) : `<b>${esc(l)}</b>`}${r.port ? ':' + r.port : ''}</div>`).join('') || '<div class="muted">该入口节点未配置连接地址</div>'}</div>`;
      infoModal('地址列表', body, '知道了');
      return;
    }

    if (act === 'diag-rule') {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const title = `诊断结果 (#${r.id})`;
      const view = diagModalOpen(title, '<div class="dg-loading"><span class="dg-spin"></span>正在下发任务，等待节点回传…</div>');
      api(`/user/rules/${r.id}/diagnose`, { method: 'POST' })
        .then((d) => view.fill(diagHtml(d)))
        .catch((err) => {
          view.fill(`<div class="dg-empty">诊断失败：${esc(err.message || '未知错误')}</div>`);
        });
      return;
    }

    if (act === 'copy-rule') {
      /* nyaa：行内「复制」= 以该规则为模板打开「添加规则」弹窗（预填，保存即新增） */
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (typeof window.openRuleModal !== 'function') { toast('规则弹窗不可用', 'err'); return; }
      window.openRuleModal(Object.assign({}, r, { id: 0, _copy: true }));
      return;
    }

    if (act === 'rule-json') {
      /* nyaa 行内第 5 个按钮 =「高级编辑」：直接改这条规则的完整 JSON 配置 */
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      let ext = {};
      try { ext = (await api('/user/rules/' + r.id + '/ext')) || {}; } catch (err) { ext = {}; }
      const dest = String(ext.targets || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      if (!dest.length && r.target) dest.push(r.target);
      const cfg = {
        name: r.name,
        port: Number(r.port || 0),
        protocol: r.protocol || 'tcp',
        dest,
        out_group_id: Number(r.out_group_id || 0),
        status: r.status || 'active',
        speed_mbps: Number(r.speed_mbps || 0),
        lb: ext.lb || 'random',
        accept_proxy: Number(ext.accept_proxy || 0),
        send_proxy: Number(ext.send_proxy || 0),
        ip_limit: Number(ext.ip_limit || 0),
        conn_limit: Number(ext.conn_limit || 0),
      };
      openModal({
        title: `${r.name} (#${r.id})`,
        body: `<div class="field"><textarea class="json-box" name="json" spellcheck="false">${esc(JSON.stringify(cfg, null, 2))}</textarea></div>`,
        okText: '确定',
        wide: true,
        onOk: async (form) => {
          const raw = String((new FormData(form)).get('json') || '');
          let c;
          try { c = JSON.parse(raw || '{}'); } catch (err) { toast('输入的JSON无效。', 'err'); return false; }
          if (!c || typeof c !== 'object' || Array.isArray(c)) { toast('输入的JSON无效。', 'err'); return false; }
          const ds = Array.isArray(c.dest) ? c.dest.map((x) => String(x).trim()).filter(Boolean) : [];
          if (!ds.length) { toast('dest 不能为空', 'err'); return false; }
          const [addr, port] = String(ds[0]).split(':');
          if (!addr || !port) { toast('dest 需为 ip:端口 格式', 'err'); return false; }
          await api(`/user/rules/${r.id}`, {
            method: 'PUT',
            body: {
              name: c.name, port: c.port, protocol: c.protocol, status: c.status,
              target_addr: addr, target_port: Number(port),
              speed_mbps: c.speed_mbps, out_group_id: c.out_group_id,
            },
          });
          await api(`/user/rules/${r.id}/ext`, {
            method: 'PUT',
            body: {
              targets: ds.join('\n'), lb: c.lb,
              accept_proxy: c.accept_proxy, send_proxy: c.send_proxy,
              ip_limit: c.ip_limit, conn_limit: c.conn_limit,
            },
          });
          toast('更新成功');
          render();
          return true;
        },
      });
      return;
    }
  }, true);

  /* ---------------- 工具栏：管理分组 / 批量导入 / 批量切换 / 统计数据 / 清空流量 ---------------- */
  const selectedIds = () => [...state.selected];

  /* nyaa「分组管理」：现有分组列表 + 新增分组（把勾选规则归进去） */
  function groupModal() {
    const list = (state.rulesData || {}).list || [];
    const cnt = (t) => list.filter((r) => (r.tag || '') === t).length;
    const tags = [...new Set(list.map((r) => r.tag).filter(Boolean))];
    const rows = tags.length
      ? tags.map((t) => `<div class="grp-row"><span>${esc(t)}</span><span class="muted">${cnt(t)} 条规则</span></div>`).join('')
      : '<div class="muted">暂无数据</div>';
    const sel = selectedIds();
    openModal({
      title: '分组管理',
      okText: '关闭',
      body: `<div>${rows}</div>
        <div class="field" style="margin-top:14px"><label>新增分组</label>
          <div style="display:flex;gap:8px"><input class="input" name="tag" placeholder="分组名称" />
          <button type="button" class="btn" data-grp-add>添加</button></div>
          <div class="muted" style="margin-top:6px">${sel.length ? '将把已勾选的 ' + sel.length + ' 条规则移入该分组' : '先在列表勾选规则，再加分组即可归入'}</div>
        </div>`,
      onOk: async () => true,
    });
    const box = document.querySelector('#modalWrap .modal');
    const addBtn = box && box.querySelector('[data-grp-add]');
    if (addBtn) addBtn.addEventListener('click', async () => {
      const name = String((box.querySelector('[name=tag]') || {}).value || '').trim();
      if (!name) { toast('分组名称不能为空', 'err'); return; }
      if (!sel.length) { toast('请先勾选要归入该分组的规则', 'err'); return; }
      await api('/user/rules/batch', { method: 'POST', body: { ids: sel, action: 'tag', tag: name } });
      toast('已加入分组');
      state.selected.clear();
      state.ruleTag = name;
      state.rulesData = null;
      const b = Array.from(document.querySelectorAll('#modalWrap .modal-foot button')).find((x) => /关闭/.test(x.textContent));
      if (b) b.click();
      render();
    });
  }

  /* nyaa「批量导入」：入口 + 批量规则 JSON + 设置 */
  async function importModal() {
    let list = [];
    try { list = ((await api('/user/rules/entry-groups')) || {}).list || []; } catch (e) { list = []; }
    const ins = list.filter((g) => g.role !== 'out');
    if (!ins.length) { toast('还没有入口设备组', 'err'); return; }
    openModal({
      title: '批量导入',
      okText: '导入',
      wide: true,
      body: `<div class="field"><label>入口</label>
          <select class="input" name="group_id">${ins.map((g) => `<option value="${g.id}">${esc(g.name)}（倍率 ${g.multiplier}）</option>`).join('')}</select>
        </div>
        <div class="field"><label>批量规则 JSON</label>
          <textarea class="json-box" name="json" spellcheck="false" placeholder='[{"name":"规则A","target":"1.2.3.4:5678"},{"name":"规则B","target":"example.com:443","port":45678}]'>[]</textarea>
        </div>
        <div class="field"><label>设置</label>
          <select class="input" name="enable"><option value="1">保存后启用</option><option value="0">保存后暂停</option></select>
        </div>`,
      onOk: async (form) => {
        const fd = new FormData(form);
        let arr;
        try { arr = JSON.parse(String(fd.get('json') || '[]')); } catch (e) { toast('输入的JSON无效。', 'err'); return false; }
        if (!Array.isArray(arr) || !arr.length) { toast('请填写规则数组', 'err'); return false; }
        const gid = Number(fd.get('group_id'));
        const st = Number(fd.get('enable') || 0) ? 'active' : 'paused';
        let done = 0;
        const bad = [];
        for (const it of arr) {
          const tgt = String(it.target || it.dest || '').trim();
          const m = tgt.match(/^(.+):(\d{1,5})$/);
          if (!it.name || !m) { bad.push(String(it.name || tgt || '?')); continue; }
          try {
            await api('/user/rules', {
              method: 'POST',
              body: {
                name: String(it.name), group_id: gid, port: Number(it.port || 0),
                protocol: String(it.protocol || 'tcp'), status: it.status || st,
                target_addr: m[1], target_port: Number(m[2]), speed_mbps: Number(it.speed_mbps || 0),
              },
            });
            done++;
          } catch (e) { bad.push(String(it.name)); }
        }
        toast(`已导入 ${done} 条${bad.length ? '，失败 ' + bad.length + ' 条' : ''}`);
        state.rulesData = null;
        render();
        return true;
      },
    });
  }

  /* nyaa「批量切换」：勾选规则启用状态取反 */
  async function batchFlip() {
    const ids = selectedIds();
    if (!ids.length) { toast('请先勾选规则', 'err'); return; }
    const list = (state.rulesData || {}).list || [];
    for (const id of ids) {
      const r = list.find((x) => Number(x.id) === Number(id));
      if (!r) continue;
      await api('/user/rules/batch', {
        method: 'POST',
        body: { ids: [id], action: r.status === 'active' ? 'pause' : 'start' },
      });
    }
    toast('已切换 ' + ids.length + ' 条');
    state.selected.clear();
    state.rulesData = null;
    render();
  }

  /* nyaa「统计数据」：今日 / 昨日 / 累计（数据来自节点上报按天累加） */
  async function statsModal() {
    let d = null;
    try { d = await api('/user/stats'); } catch (e) { d = null; }
    const gb = (v) => fmtGB(Number(v || 0));
    openModal({
      title: '统计数据',
      okText: '关闭',
      body: d
        ? `<div class="grp-row"><span>今日流量</span><span>${gb(d.today)}</span></div>
           <div class="grp-row"><span>昨日流量</span><span>${gb(d.yesterday)}</span></div>
           <div class="grp-row"><span>规则累计</span><span>${gb(d.total_used)}</span></div>
           <div class="muted" style="margin-top:8px">按天数据由节点每次上报时累加，跨日自动归到新的一天。</div>`
        : '<div class="dg-empty">统计数据读取失败</div>',
      onOk: async () => true,
    });
  }

  /* nyaa「清空流量」：勾选了就清勾选的，没勾选清全部（会二次确认） */
  function clearTraffic() {
    const ids = selectedIds();
    const tip = ids.length ? `确定清空已勾选的 ${ids.length} 条规则的已用流量？` : '未勾选规则，将清空你名下全部规则的已用流量，确定继续？';
    openModal({
      title: '清空流量',
      okText: '确定清空',
      body: `<div style="font-size:13px;color:#434343;line-height:22px">${esc(tip)}<br><span class="muted">只重置面板统计值，不影响正在跑的连接。</span></div>`,
      onOk: async () => {
        await api('/user/rules/clear', { method: 'POST', body: { ids } });
        toast('已清空流量');
        state.selected.clear();
        state.rulesData = null;
        render();
        return true;
      },
    });
  }

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act="manage-groups"],[data-act="import-rules"],[data-act="batch-flip"],[data-act="stats"],[data-act="clear-traffic"]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const act = el.dataset.act;
    if (act === 'manage-groups') groupModal();
    else if (act === 'import-rules') importModal();
    else if (act === 'batch-flip') batchFlip();
    else if (act === 'stats') statsModal();
    else if (act === 'clear-traffic') clearTraffic();
  }, true);
})();
