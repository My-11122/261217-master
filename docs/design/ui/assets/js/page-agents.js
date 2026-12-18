/* Agent 列表 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const A = CG.AGENTS;

  const typeMap = { conversation: '对话型', tool: '工具型', analysis: '分析型', creative: '创作型', workflow: '工作流型' };
  const statusMap = {
    active: ['运行中', 'badge-success'],
    inactive: ['已停止', 'badge-muted'],
    error: ['异常', 'badge-warn'],
    draft: ['草稿', 'badge-info']
  };

  const counts = { all: A.length, active: 0, inactive: 0, error: 0, draft: 0 };
  A.forEach(function (a) { counts[a.status]++; });

  const can = function (c) { return CG.hasPerm(c, persona); };

  function rowHtml(a) {
    const st = statusMap[a.status];
    const act =
      '<div class="actions">' +
        '<a class="link-btn" href="agent-detail.html?id=' + a.id + '">' + icon('eye') + '详情</a>' +
        (can('agent:update') && can('agent:read') ? '<a class="btn btn-icon" title="编辑" href="agents-create.html?id=' + a.id + '&mode=edit">' + icon('edit') + '</a>' : '') +
        '<a class="btn btn-icon" title="版本记录" href="agent-versions.html?id=' + a.id + '">' + icon('history') + '</a>' +
        (a.status === 'active' && can('agent:stop') ? '<button class="btn btn-icon" title="停止" data-action="已停止 ' + CG.esc(a.name) + '">' + icon('pause') + '</button>' : '') +
        ((a.status === 'inactive' || a.status === 'draft') && can('agent:start') ? '<button class="btn btn-icon" title="启动" data-action="已启动 ' + CG.esc(a.name) + '">' + icon('play') + '</button>' : '') +
        (can('agent:delete') ? '<button class="btn btn-icon" title="删除" data-action="删除操作需二次确认">' + icon('trash') + '</button>' : '') +
      '</div>';
    return '<tr data-status="' + a.status + '" data-name="' + CG.esc(a.name + ' ' + a.desc + ' ' + a.model) + '">' +
      '<td><div class="cell-entity"><span class="mark">' + CG.initial(a.name) + '</span><div><div class="cell-title"><a class="link" href="agent-detail.html?id=' + a.id + '">' + CG.esc(a.name) + '</a></div><div class="cell-sub truncate" style="max-width:280px">' + CG.esc(a.desc) + '</div></div></div></td>' +
      '<td>' + typeMap[a.type] + '</td>' +
      '<td><span class="badge ' + st[1] + '"><span class="dot"></span>' + st[0] + '</span></td>' +
      '<td>' + CG.esc(a.model) + '</td>' +
      '<td>' + (a.success ? '<div class="score-cell"><div class="progress' + (a.success < 93 ? ' is-amber' : '') + '"><i style="width:' + a.success + '%"></i></div><span class="val">' + a.success + '%</span></div>' : '<span class="faint">—</span>') + '</td>' +
      '<td class="num-cell">' + CG.fmt(a.calls) + '</td>' +
      '<td><span class="tag tag-blue mono">' + a.version + '</span></td>' +
      '<td class="small muted">' + a.updated + '</td>' +
      '<td class="col-actions">' + act + '</td>' +
    '</tr>';
  }

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>Agent 管理</h1><div class="page-sub">管理平台内的智能体，配置模型、提示词、知识库与工具，并控制启停与版本</div></div>' +
      '<div class="page-actions">' +
        '<button class="btn" data-action="已导出 Agent 清单">' + icon('download') + '导出</button>' +
        (can('agent:create') ? '<a class="btn btn-primary" href="agents-create.html">' + icon('plus') + '创建 Agent</a>' : '') +
      '</div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="Agent 概览">' +
      '<div class="metric"><div class="metric-top"><span>Agent 总数</span><span class="m-ico">' + icon('bot') + '</span></div><div class="metric-value">12</div><div class="metric-foot"><span>覆盖 5 种类型</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>运行中</span><span class="m-ico">' + icon('play') + '</span></div><div class="metric-value">8</div><div class="metric-foot"><span class="trend-up">↑ 1</span><span>较昨日</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>7 日总调用</span><span class="m-ico">' + icon('activity') + '</span></div><div class="metric-value">57,180</div><div class="metric-foot"><span class="trend-up">↑ 6.4%</span><span>较上周</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>平均成功率</span><span class="m-ico">' + icon('circleCheck') + '</span></div><div class="metric-value">96.6<small>%</small></div><div class="metric-foot"><span class="trend-up">↑ 0.8%</span><span>较上周</span></div></div>' +
    '</section>' +
    '<section class="panel">' +
      '<div class="panel-body" style="padding-bottom:12px">' +
        '<div class="toolbar" style="margin-bottom:10px">' +
          '<div class="toolbar-left">' +
            '<label class="search">' + icon('search') + '<input type="search" id="agentSearch" placeholder="搜索 Agent 名称、描述或模型…" aria-label="搜索 Agent"></label>' +
            '<select class="select select-sm" id="typeFilter" style="width:130px" aria-label="按类型筛选"><option value="">全部类型</option><option value="conversation">对话型</option><option value="tool">工具型</option><option value="analysis">分析型</option><option value="creative">创作型</option><option value="workflow">工作流型</option></select>' +
          '</div>' +
          '<div class="toolbar-right"><span class="small muted">数据更新于 2026-12-18 10:32</span></div>' +
        '</div>' +
        '<div class="chips" id="statusChips">' +
          '<button class="chip active" data-status="">全部<span class="count">' + counts.all + '</span></button>' +
          '<button class="chip" data-status="active">运行中<span class="count">' + counts.active + '</span></button>' +
          '<button class="chip" data-status="inactive">已停止<span class="count">' + counts.inactive + '</span></button>' +
          '<button class="chip" data-status="error">异常<span class="count">' + counts.error + '</span></button>' +
          '<button class="chip" data-status="draft">草稿<span class="count">' + counts.draft + '</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl" id="agentTable"><thead><tr><th>Agent</th><th>类型</th><th>状态</th><th>模型</th><th>成功率</th><th class="num-cell">7日调用</th><th>版本</th><th>更新</th><th class="col-actions">操作</th></tr></thead><tbody>' + A.map(rowHtml).join('') + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong id="agentTotal">' + A.length + '</strong> 条 · 每页 10 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn">2</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({ active: 'agents.html', title: 'Agent 管理', crumb: ['Agent管理'], content: content });
  if (res.denied) return;

  CG.demoAction(res.root);

  const rows = Array.prototype.slice.call(document.querySelectorAll('#agentTable tbody tr'));
  const search = document.getElementById('agentSearch');
  const typeSel = document.getElementById('typeFilter');
  let statusVal = '';
  function apply() {
    const q = (search.value || '').trim().toLowerCase();
    const type = typeSel.value;
    let shown = 0;
    rows.forEach(function (tr) {
      const okStatus = !statusVal || tr.getAttribute('data-status') === statusVal;
      const okName = !q || tr.getAttribute('data-name').toLowerCase().indexOf(q) !== -1;
      const typeText = typeMap[type] || '';
      const okType = !type || tr.children[1].textContent === typeText;
      const ok = okStatus && okName && okType;
      tr.hidden = !ok;
      if (ok) shown++;
    });
    document.getElementById('agentTotal').textContent = shown;
    const tbody = document.querySelector('#agentTable tbody');
    const empty = tbody.querySelector('.empty-row');
    if (!shown && !empty) {
      const tr = document.createElement('tr');
      tr.className = 'empty-row';
      tr.innerHTML = '<td colspan="9"><div class="empty">' + icon('search') + '<div class="e-title">没有匹配的 Agent</div><div class="e-desc">试试调整关键词或筛选条件</div></div></td>';
      tbody.appendChild(tr);
    } else if (shown && empty) {
      empty.remove();
    }
  }
  search.addEventListener('input', apply);
  typeSel.addEventListener('change', apply);
  document.getElementById('statusChips').addEventListener('click', function (e) {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#statusChips .chip').forEach(function (c) { c.classList.remove('active'); });
    chip.classList.add('active');
    statusVal = chip.getAttribute('data-status');
    apply();
  });
})();
