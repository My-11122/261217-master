/* 模型管理 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const M = CG.MODELS;
  const capLabel = { function_call: '函数调用', vision: '视觉', long_context: '长上下文', streaming: '流式输出' };
  const canProvider = can('provider:read');

  const rows = M.map(function (m) {
    const act =
      '<div class="actions">' +
        '<a class="link-btn" href="models-create.html?id=' + m.id + '&mode=edit">' + icon('edit') + '编辑</a>' +
        '<a class="link-btn" href="models-create.html?id=' + m.id + '&mode=test">' + icon('flask') + '测试</a>' +
        (can('model:delete') ? '<button class="link-btn is-danger" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '删除</button>' : '') +
      '</div>';
    return '<tr>' +
      '<td><div class="cell-entity"><span class="mark">' + CG.initial(m.name) + '</span><div><div class="cell-title">' + CG.esc(m.name) + (m.isDefault ? ' <span class="badge badge-info">默认</span>' : '') + '</div><div class="cell-sub mono">' + CG.esc(m.model_id) + '</div></div></div></td>' +
      '<td>' + CG.esc(m.provider) + '</td>' +
      '<td><div class="row-wrap gap-4">' + m.caps.map(function (c) { return '<span class="tag">' + capLabel[c] + '</span>'; }).join('') + '</div></td>' +
      '<td class="num-cell">' + CG.fmt(m.ctx) + '</td>' +
      '<td class="num-cell">' + m.cur + ' ' + m.inPrice + ' / ' + m.outPrice + '</td>' +
      '<td>' + (m.status === 'available'
        ? '<span class="badge badge-success"><span class="dot"></span>可用</span>'
        : '<span class="badge badge-warn"><span class="dot"></span>维护中</span>') + '</td>' +
      '<td class="num-cell">' + CG.fmt(m.calls) + '</td>' +
      '<td class="col-actions">' + act + '</td>' +
    '</tr>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>模型管理</h1><div class="page-sub">管理可调用的 LLM 模型、能力标签与计费价格' + (can('provider:read') ? '' : ' · 缺少 provider:read，供应商下拉与添加入口不可用') + '</div></div>' +
      '<div class="page-actions">' +
        '<a class="btn" href="providers.html">' + icon('server') + '供应商管理</a>' +
        (can('model:create') && can('provider:read') ? '<a class="btn btn-primary" href="models-create.html">' + icon('plus') + '添加模型</a>' : '') +
      '</div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="模型概览">' +
      '<div class="metric"><div class="metric-top"><span>模型总数</span><span class="m-ico">' + icon('brain') + '</span></div><div class="metric-value">8</div><div class="metric-foot"><span>来自 3 个供应商</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>可用模型</span><span class="m-ico">' + icon('circleCheck') + '</span></div><div class="metric-value">7</div><div class="metric-foot"><span class="trend-up">↑ 1</span><span>本周新增</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>7 日调用</span><span class="m-ico">' + icon('activity') + '</span></div><div class="metric-value">151,354</div><div class="metric-foot"><span class="trend-up">↑ 9.1%</span><span>较上周</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>默认模型</span><span class="m-ico">' + icon('star') + '</span></div><div class="metric-value" style="font-size:20px">GPT-4</div><div class="metric-foot"><span>context 8,192</span></div></div>' +
    '</section>' +
    '<section class="panel">' +
      '<div class="panel-body" style="padding-bottom:12px"><div class="toolbar" style="margin-bottom:0">' +
        '<div class="toolbar-left"><label class="search">' + icon('search') + '<input type="search" id="modelSearch" placeholder="搜索模型名称或模型 ID…" aria-label="搜索模型"></label><select class="select select-sm" id="providerFilter" style="width:140px" aria-label="按供应商筛选"><option value="">全部供应商</option><option>OpenAI</option><option>Anthropic</option><option>阿里云</option></select></div>' +
        '<div class="toolbar-right"><span class="small muted">价格单位：每 1K tokens</span></div>' +
      '</div></div>' +
      '<div class="table-wrap"><table class="tbl" id="modelTable"><thead><tr><th>模型</th><th>供应商</th><th>能力</th><th class="num-cell">上下文</th><th class="num-cell">价格（输入 / 输出）</th><th>状态</th><th class="num-cell">7日调用</th><th class="col-actions">操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong>8</strong> 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({ active: 'models.html', title: '模型管理', crumb: ['模型管理'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);

  const search = document.getElementById('modelSearch');
  const pf = document.getElementById('providerFilter');
  const trs = Array.prototype.slice.call(document.querySelectorAll('#modelTable tbody tr'));
  function apply() {
    const q = (search.value || '').trim().toLowerCase();
    trs.forEach(function (tr) {
      const okQ = !q || tr.children[0].textContent.toLowerCase().indexOf(q) !== -1;
      const okP = !pf.value || tr.children[1].textContent === pf.value;
      tr.hidden = !(okQ && okP);
    });
  }
  search.addEventListener('input', apply);
  pf.addEventListener('change', apply);
})();
