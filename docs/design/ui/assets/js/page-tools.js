/* 工具管理 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const T = CG.TOOLS;
  const typeMap = {
    http_api: ['HTTP API', 'badge-info'],
    custom_function: ['自定义函数', 'badge-soft'],
    builtin: ['内置工具', 'badge-muted']
  };

  const rows = T.map(function (t) {
    const ty = typeMap[t.type];
    const act =
      '<div class="actions">' +
        '<a class="link-btn" href="tools-detail.html?id=' + t.id + '">' + icon('eye') + '详情</a>' +
        (t.status === 'enabled'
          ? (can('tool:disable') ? '<button class="link-btn" data-action="已停用 ' + CG.esc(t.name) + '" data-tone="warn">' + icon('toggleLeft') + '停用</button>' : '')
          : (can('tool:enable') ? '<button class="link-btn" data-action="已启用 ' + CG.esc(t.name) + '">' + icon('toggleLeft') + '启用</button>' : '')) +
        (can('tool:test') ? '<a class="link-btn" href="tools-detail.html?id=' + t.id + '#test">' + icon('flask') + '测试</a>' : '') +
        (can('tool:update') ? '<a class="btn btn-icon" title="编辑" href="tools-edit.html?id=' + t.id + '">' + icon('edit') + '</a>' : '') +
        (can('tool:delete') ? '<button class="btn btn-icon" title="删除" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '</button>' : '') +
      '</div>';
    return '<tr data-type="' + t.type + '" data-status="' + t.status + '" data-name="' + CG.esc(t.name + ' ' + t.desc) + '">' +
      '<td><div class="cell-entity"><span class="mark">' + icon('wrench') + '</span><div><div class="cell-title"><a class="link" href="tools-detail.html?id=' + t.id + '">' + CG.esc(t.name) + '</a></div><div class="cell-sub truncate" style="max-width:260px">' + CG.esc(t.desc) + '</div></div></div></td>' +
      '<td><span class="badge ' + ty[1] + '">' + ty[0] + '</span></td>' +
      '<td>' + (t.status === 'enabled' ? '<span class="badge badge-success"><span class="dot"></span>已启用</span>' : '<span class="badge badge-muted"><span class="dot"></span>已停用</span>') + '</td>' +
      '<td class="num-cell">' + CG.fmt(t.calls) + '</td>' +
      '<td class="num-cell">' + t.success + '%</td>' +
      '<td class="num-cell">' + t.latency + ' ms</td>' +
      '<td class="num-cell">' + t.agents + '</td>' +
      '<td class="small muted">' + t.updated + '</td>' +
      '<td class="col-actions">' + act + '</td>' +
    '</tr>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>工具管理</h1><div class="page-sub">注册并维护可供 Agent 调用的工具：HTTP API、自定义函数与平台内置能力</div></div>' +
      '<div class="page-actions">' +
        '<button class="btn" data-action="已导出工具清单">' + icon('download') + '导出</button>' +
        (can('tool:create') ? '<a class="btn btn-primary" href="tools-create.html">' + icon('plus') + '创建工具</a>' : '') +
      '</div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="工具概览">' +
      '<div class="metric"><div class="metric-top"><span>工具总数</span><span class="m-ico">' + icon('wrench') + '</span></div><div class="metric-value">12</div><div class="metric-foot"><span>HTTP API 7 · 自定义函数 3 · 内置 2</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>已启用</span><span class="m-ico">' + icon('power') + '</span></div><div class="metric-value">10</div><div class="metric-foot"><span>2 个已停用</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>7 日调用</span><span class="m-ico">' + icon('activity') + '</span></div><div class="metric-value">114,031</div><div class="metric-foot"><span class="trend-up">↑ 10.6%</span><span>较上周</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>平均延迟</span><span class="m-ico">' + icon('clock') + '</span></div><div class="metric-value">762<small>ms</small></div><div class="metric-foot"><span>成功率 98.4%</span></div></div>' +
    '</section>' +
    '<section class="panel">' +
      '<div class="panel-body" style="padding-bottom:12px">' +
        '<div class="toolbar" style="margin-bottom:10px">' +
          '<div class="toolbar-left"><label class="search">' + icon('search') + '<input type="search" id="toolSearch" placeholder="搜索工具名称或描述…" aria-label="搜索工具"></label><select class="select select-sm" id="toolStatus" style="width:120px" aria-label="按状态筛选"><option value="">全部状态</option><option value="enabled">已启用</option><option value="disabled">已停用</option></select></div>' +
          '<div class="toolbar-right"><span class="small muted">共 12 个工具</span></div>' +
        '</div>' +
        '<div class="chips" id="toolTypeChips">' +
          '<button class="chip active" data-type="">全部<span class="count">12</span></button>' +
          '<button class="chip" data-type="http_api">HTTP API<span class="count">7</span></button>' +
          '<button class="chip" data-type="custom_function">自定义函数<span class="count">3</span></button>' +
          '<button class="chip" data-type="builtin">内置工具<span class="count">2</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl" id="toolTable"><thead><tr><th>工具</th><th>类型</th><th>状态</th><th class="num-cell">7日调用</th><th class="num-cell">成功率</th><th class="num-cell">平均延迟</th><th class="num-cell">关联 Agent</th><th>更新</th><th class="col-actions">操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong id="toolTotal">12</strong> 条 · 每页 12 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({ active: 'tools.html', title: '工具管理', crumb: ['工具管理'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);

  const trs = Array.prototype.slice.call(document.querySelectorAll('#toolTable tbody tr'));
  const q = document.getElementById('toolSearch');
  const st = document.getElementById('toolStatus');
  let type = '';
  function apply() {
    const term = (q.value || '').trim().toLowerCase();
    let shown = 0;
    trs.forEach(function (tr) {
      const okT = !type || tr.getAttribute('data-type') === type;
      const okS = !st.value || tr.getAttribute('data-status') === st.value;
      const okQ = !term || tr.getAttribute('data-name').toLowerCase().indexOf(term) !== -1;
      const ok = okT && okS && okQ;
      tr.hidden = !ok;
      if (ok) shown++;
    });
    document.getElementById('toolTotal').textContent = shown;
  }
  q.addEventListener('input', apply);
  st.addEventListener('change', apply);
  document.getElementById('toolTypeChips').addEventListener('click', function (e) {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#toolTypeChips .chip').forEach(function (c) { c.classList.remove('active'); });
    chip.classList.add('active');
    type = chip.getAttribute('data-type');
    apply();
  });
})();
