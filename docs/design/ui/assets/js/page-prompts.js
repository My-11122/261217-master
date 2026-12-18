/* Prompt 管理 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const P = CG.PROMPTS;

  const cats = {};
  P.forEach(function (p) { cats[p.category] = (cats[p.category] || 0) + 1; });

  const rows = P.map(function (p) {
    const acts =
      '<div class="actions">' +
        (can('prompt:update') && can('prompt:read') ? '<a class="link-btn" href="prompts-create.html?id=' + p.id + '&mode=edit">' + icon('edit') + '编辑</a>' : '') +
        '<a class="link-btn" href="prompts-versions.html?id=' + p.id + '">' + icon('history') + '版本</a>' +
        (p.status === 'draft' && can('prompt:publish') ? '<button class="link-btn" data-action="已发布 ' + CG.esc(p.name) + ' v' + p.version.slice(1) + '">' + icon('rocket') + '发布</button>' : '') +
        (p.status === 'published' && can('prompt:rollback') ? '<button class="link-btn" data-action="已回滚 ' + CG.esc(p.name) + ' 到上一版本" data-tone="warn">' + icon('rotateCcw') + '回滚</button>' : '') +
        (can('prompt:delete') ? '<button class="btn btn-icon" title="删除" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '</button>' : '') +
      '</div>';
    return '<tr data-cat="' + CG.esc(p.category) + '" data-name="' + CG.esc(p.name + ' ' + p.desc + ' ' + p.tags.join(' ')) + '">' +
      '<td><div class="cell-entity"><span class="mark">' + icon('fileText') + '</span><div><div class="cell-title">' + CG.esc(p.name) + '</div><div class="cell-sub truncate" style="max-width:300px">' + CG.esc(p.desc) + '</div></div></div></td>' +
      '<td><span class="tag tag-blue">' + CG.esc(p.category) + '</span></td>' +
      '<td><div class="row-wrap gap-4">' + p.tags.map(function (t) { return '<span class="tag">' + CG.esc(t) + '</span>'; }).join('') + '</div></td>' +
      '<td><span class="tag tag-blue mono">' + p.version + '</span></td>' +
      '<td>' + (p.status === 'published' ? '<span class="badge badge-success"><span class="dot"></span>已发布</span>' : '<span class="badge badge-muted"><span class="dot"></span>草稿</span>') + '</td>' +
      '<td class="num-cell">' + CG.fmt(p.usage) + '</td>' +
      '<td class="num-cell">' + p.agents + '</td>' +
      '<td class="small muted">' + p.updated + '</td>' +
      '<td class="col-actions">' + acts + '</td>' +
    '</tr>';
  }).join('');

  const chipHtml = '<button class="chip active" data-cat="">全部<span class="count">' + P.length + '</span></button>' +
    Object.keys(cats).map(function (c) { return '<button class="chip" data-cat="' + CG.esc(c) + '">' + CG.esc(c) + '<span class="count">' + cats[c] + '</span></button>'; }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>Prompt 管理</h1><div class="page-sub">维护可复用的提示词模板，支持变量占位符、版本发布与回滚</div></div>' +
      '<div class="page-actions">' +
        (can('prompt:create') ? '<a class="btn btn-primary" href="prompts-create.html">' + icon('plus') + '创建 Prompt</a>' : '') +
      '</div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="Prompt 概览">' +
      '<div class="metric"><div class="metric-top"><span>Prompt 总数</span><span class="m-ico">' + icon('fileText') + '</span></div><div class="metric-value">10</div><div class="metric-foot"><span>覆盖 5 个分类</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>已发布</span><span class="m-ico">' + icon('rocket') + '</span></div><div class="metric-value">9</div><div class="metric-foot"><span>1 个草稿待发布</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>累计调用</span><span class="m-ico">' + icon('activity') + '</span></div><div class="metric-value">55,979</div><div class="metric-foot"><span class="trend-up">↑ 7.8%</span><span>较上周</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>关联 Agent</span><span class="m-ico">' + icon('bot') + '</span></div><div class="metric-value">14<small>次</small></div><div class="metric-foot"><span>平均 1.4 个/模板</span></div></div>' +
    '</section>' +
    '<section class="panel">' +
      '<div class="panel-body" style="padding-bottom:12px">' +
        '<div class="toolbar" style="margin-bottom:10px"><div class="toolbar-left"><label class="search">' + icon('search') + '<input type="search" id="promptSearch" placeholder="搜索 Prompt 名称、描述或标签…" aria-label="搜索 Prompt"></label></div><div class="toolbar-right"><span class="small muted">共 10 个模板</span></div></div>' +
        '<div class="chips" id="catChips">' + chipHtml + '</div>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl" id="promptTable"><thead><tr><th>Prompt</th><th>分类</th><th>标签</th><th>版本</th><th>状态</th><th class="num-cell">使用次数</th><th class="num-cell">关联 Agent</th><th>更新</th><th class="col-actions">操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong>10</strong> 条 · 每页 10 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({ active: 'prompts.html', title: 'Prompt 管理', crumb: ['Prompt管理'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);

  const trs = Array.prototype.slice.call(document.querySelectorAll('#promptTable tbody tr'));
  const search = document.getElementById('promptSearch');
  let cat = '';
  function apply() {
    const q = (search.value || '').trim().toLowerCase();
    trs.forEach(function (tr) {
      const okC = !cat || tr.getAttribute('data-cat') === cat;
      const okQ = !q || tr.getAttribute('data-name').toLowerCase().indexOf(q) !== -1;
      tr.hidden = !(okC && okQ);
    });
  }
  search.addEventListener('input', apply);
  document.getElementById('catChips').addEventListener('click', function (e) {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#catChips .chip').forEach(function (c) { c.classList.remove('active'); });
    chip.classList.add('active');
    cat = chip.getAttribute('data-cat');
    apply();
  });
})();
