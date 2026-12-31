'use strict';
/* 规则「添加/编辑」弹窗 · nyaa 同款字段接管版
   覆盖 pages-v3 里的 window.openRuleModal，补齐参考站有的两项：
   「保存后启用规则」开关、「出口」选择（#0 不使用隧道，直接转发 / 出口设备组 带协议标识）。
   行内「复制」按钮会带 _copy=true 进来 → 视为新增（端口留空随机，名称预填）。 */
(function () {
  if (window.__ruleModalExt) return;
  window.__ruleModalExt = true;

  const LB_OPTS = [
    ['random', '随机'], ['round', '轮询'], ['ip_hash', 'ip_hash'],
    ['least_conn', '最小连接数'], ['failover', '故障转移'],
  ];
  const toOpts = (pairs, val) => pairs.map(([v, t]) =>
    `<option value="${v}" ${String(val) === String(v) ? 'selected' : ''}>${t}</option>`).join('');
  const protoNote = (g) => {
    const p = String(g.protocol || 'none');
    return p === 'none' ? '直接转发' : p + ' 隧道';
  };

  function groupItemHtml(g, on) {
    return `<div class="sel-item ${on ? 'on' : ''}" data-gid="${g.id}">` +
      `<span>${esc(g.name)}</span><span class="bd">倍率 ${g.multiplier}</span>` +
      `${g.devices ? '' : '<span class="bd red">无设备</span>'}</div>`;
  }
  function outItemHtml(id, label, sub, on) {
    return `<div class="sel-item ${on ? 'on' : ''}" data-gid="${id}">` +
      `<span>${label}</span>${sub ? `<span class="bd">${sub}</span>` : ''}</div>`;
  }

  window.openRuleModal = async function (rule) {
    const isCopy = !!(rule && rule._copy);
    const editing = !!(rule && !isCopy);
    const r = rule || {};
    if (editing) {
      try { Object.assign(r, (await api('/user/rules/' + rule.id + '/ext')) || {}); } catch (e) {}
    }
    let list = [];
    try { list = ((await api('/user/rules/entry-groups')) || {}).list || []; } catch (e) { list = []; }
    if (!list.length) { toast('还没有可用的入口设备组，先去设备组管理里添加', 'err'); return; }

    const inList = list.filter((g) => g.role !== 'out');
    const outs = list.filter((g) => g.role === 'out');
    const cur = (inList.length ? inList : list).find((g) => Number(g.id) === Number(r.group_id)) || (inList[0] || list[0]);

    const tgt = String(r.targets || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (!tgt.length && r.target_addr) tgt.push(r.target_addr + ':' + r.target_port);

    const outCur = Number(r.out_group_id || 0);
    const outHit = outs.find((g) => Number(g.id) === outCur);
    const outLabel = outCur ? (outHit ? esc(outHit.name) : '出口 #' + outCur) : '#0 不使用隧道，直接转发';
    const enableCur = editing ? (r.status === 'paused' ? 0 : 1) : 1;

    const closeRule = openModal({
      wide: true,
      title: editing ? '编辑规则' : '添加规则',
      okText: '确定',
      body: `
        <div class="field mb0">
          <div class="name-line"><label>名称</label><span class="tls-hint" title="站点未启用 TLS 入站，规则以明文 TCP/UDP 方式转发">TLS 入站: 未开启</span></div>
          <input class="input" name="name" value="${esc(r.name || '')}" />
        </div>
        <div class="field"><label>入口</label>
          <div class="sel">
            <input type="hidden" name="group_id" value="${cur.id}" />
            <div class="sel-box"><span class="sel-text">${esc(cur.name)} <span class="bd">倍率 ${cur.multiplier}</span></span><span class="sel-arrow">⌄</span></div>
            <div class="sel-list" hidden>${(inList.length ? inList : list).map((g) => groupItemHtml(g, Number(g.id) === Number(cur.id))).join('')}</div>
          </div>
        </div>
        <div class="field"><label>监听端口</label><input class="input" name="port" type="number" value="${isCopy ? '' : (r.port || '')}" placeholder="留空则随机" /></div>
        <div class="field"><label>保存后启用规则</label>
          <select class="input" name="enable">${toOpts([[1, '开启'], [0, '关闭']], enableCur)}</select>
        </div>
        <div class="field"><label>出口</label>
          <div class="sel">
            <input type="hidden" name="out_group_id" value="${outCur}" />
            <div class="sel-box"><span class="sel-text">${outLabel}</span><span class="sel-arrow">⌄</span></div>
            <div class="sel-list" hidden>${outItemHtml(0, '#0 不使用隧道，直接转发', '', outCur === 0)}${outs.map((g) => outItemHtml(g.id, esc(g.name), protoNote(g), Number(g.id) === outCur)).join('')}</div>
          </div>
        </div>
        <div class="field"><label>目标地址</label>
          <textarea class="input" name="targets" rows="6" placeholder="一行一个，空行会被忽略，格式如下：&#10;&#10;1.2.3.4:5678&#10;[2001::]:80&#10;example.com:443">${esc(tgt.join('\n'))}</textarea>
        </div>
        <div class="adv closed">
          <div class="adv-h" data-adv><span class="adv-chev">⌄</span>高级选项</div>
          <div class="adv-b">
            <input type="hidden" name="protocol" value="${esc(r.protocol || 'tcp')}" />
            <input type="hidden" name="tag" value="${esc(r.tag || '')}" />
            <input type="hidden" name="note" value="${esc(r.note || '')}" />
            <div class="field"><label>负载均衡策略</label>
              <select class="input" name="lb">${toOpts(LB_OPTS, r.lb || 'random')}</select>
            </div>
            <div class="field"><label>接受 Proxy Protocol <span class="q" title="入口是否接收上游传来的 PROXY 协议头">?</span></label>
              <select class="input" name="accept_proxy">${toOpts([[0, '关闭'], [1, '开启']], r.accept_proxy || 0)}</select>
            </div>
            <div class="field"><label>发送 Proxy Protocol <span class="q" title="转发到目标时是否携带 PROXY 协议头">?</span></label>
              <select class="input" name="send_proxy">${toOpts([[0, '关闭'], [1, '开启']], r.send_proxy || 0)}</select>
            </div>
            <div class="field"><label>规则限速 <span class="q" title="0 表示跟随账号限速">?</span></label>
              <div class="ipt"><input class="input" name="speed_mbps" type="number" step="0.1" min="0" value="${r.speed_mbps || 0}" /><span class="unit">Mbps</span></div>
            </div>
            <div class="field"><label>IP 限制 <span class="q" title="同一时间允许的独立来源 IP 数，0 表示不限制">?</span></label>
              <input class="input" name="ip_limit" type="number" min="0" value="${r.ip_limit || 0}" />
            </div>
            <div class="field"><label>连接数限制 <span class="q" title="同时建立的连接数上限，0 表示不限制">?</span></label>
              <input class="input" name="conn_limit" type="number" min="0" value="${r.conn_limit || 0}" />
            </div>
          </div>
        </div>`,
      onOk: async (form) => {
        const fd = new FormData(form);
        const lines = String(fd.get('targets') || '').split('\n').map((s) => s.trim()).filter(Boolean);
        if (!lines.length) { toast('目标地址至少要填一行', 'err'); return false; }
        const parsed = [];
        for (const ln of lines) {
          const m = ln.match(/^(\[[0-9a-fA-F:]+\]|[^\s:]+):(\d{1,5})$/);
          if (!m) { toast('目标地址格式不正确：' + ln, 'err'); return false; }
          parsed.push({ host: m[1].replace(/^\[/, '').replace(/\]$/, ''), port: Number(m[2]) });
        }
        const payload = {
          name: String(fd.get('name') || '').trim() || '未命名',
          group_id: Number(fd.get('group_id')),
          out_group_id: Number(fd.get('out_group_id') || 0),
          port: fd.get('port') ? Number(fd.get('port')) : 0,
          protocol: String(fd.get('protocol') || 'tcp'),
          status: Number(fd.get('enable') || 0) ? 'active' : 'paused',
          target_addr: parsed[0].host,
          target_port: parsed[0].port,
          speed_mbps: Number(fd.get('speed_mbps') || 0),
          tag: String(fd.get('tag') || ''),
          note: String(fd.get('note') || ''),
        };
        const res = await api(editing ? '/user/rules/' + rule.id : '/user/rules',
          { method: editing ? 'PUT' : 'POST', body: payload });
        const id = editing ? rule.id : (res && res.id);
        if (id) {
          await api('/user/rules/' + id + '/ext', {
            method: 'PUT',
            body: {
              targets: lines.join('\n'),
              lb: String(fd.get('lb') || 'random'),
              accept_proxy: Number(fd.get('accept_proxy') || 0),
              send_proxy: Number(fd.get('send_proxy') || 0),
              ip_limit: Number(fd.get('ip_limit') || 0),
              conn_limit: Number(fd.get('conn_limit') || 0),
            },
          });
        }
        toast(editing ? '规则已更新' : '规则已创建');
        state.rulesData = null;
        render();
      },
    });
    const boxEl = document.querySelector('#modalWrap .modal');
    if (boxEl) boxEl.classList.add('w-rule');
    return closeRule;
  };
})();
