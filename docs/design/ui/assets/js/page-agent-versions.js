/* Agent 版本记录 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const params = CG.q();
  const id = params.get('id') || 1;
  const a = CG.AGENTS.filter(function (x) { return String(x.id) === String(id); })[0] || CG.AGENTS[0];

  const timeline = CG.AGENT_VERSIONS.map(function (v) {
    return '<div class="tl-item' + (v.current ? ' is-current' : '') + '">' +
      '<div class="tl-head">' +
        '<span class="tl-ver">' + v.version + '</span>' +
        (v.current ? '<span class="badge badge-success"><span class="dot"></span>当前版本</span>' : '<span class="badge badge-muted">历史版本</span>') +
        (v.current ? '' : (can('agent:rollback') ? '<button class="link-btn" style="margin-left:auto" data-action="已回滚到 ' + v.version + '">' + icon('rotateCcw') + '回滚到此版本</button>' : '<span class="small faint" style="margin-left:auto">缺少 agent:rollback 权限</span>')) +
      '</div>' +
      '<div class="tl-desc">' + CG.esc(v.changelog) + '</div>' +
      '<div class="tl-meta">发布人 ' + v.by + ' · ' + v.at + ' · 模型 ' + a.model + '</div>' +
    '</div>';
  }).join('');

  const diffRows =
    '<div class="grid-2" style="gap:12px">' +
      '<div class="code-block"><div class="code-head"><span class="mono">v1.2 · 当前</span><span>temperature: 0.7</span></div><pre>{\n  "model": "' + a.model + '",\n  "temperature": 0.7,\n  "max_tokens": 2048,\n  "rag": { "enabled": true, "top_k": 5, "threshold": 0.70 },\n  "tools": ["数据库查询", "邮件发送"]\n}</pre></div>' +
      '<div class="code-block"><div class="code-head"><span class="mono">v1.1 · 历史</span><span>temperature: 0.5</span></div><pre>{\n  "model": "' + a.model + '",\n  "temperature": 0.5,\n  "max_tokens": 2048,\n  "rag": { "enabled": true, "top_k": 3, "threshold": 0.70 },\n  "tools": ["数据库查询"]\n}</pre></div>' +
    '</div>';

  const content =
    '<a class="back-link" href="agent-detail.html?id=' + a.id + '">' + icon('arrowLeft') + '返回 ' + CG.esc(a.name) + '</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>版本记录</h1><div class="page-sub">' + CG.esc(a.name) + ' · 共 ' + CG.AGENT_VERSIONS.length + ' 个版本，回滚会恢复对应版本的完整配置快照</div></div>' +
      '<div class="page-actions"><a class="btn" href="agents-create.html?id=' + a.id + '&mode=edit">' + icon('edit') + '编辑配置</a>' + (can('agent:publish') ? '<button class="btn btn-primary" data-action="已发布新版本 v1.3">' + icon('rocket') + '发布新版本</button>' : '') + '</div>' +
    '</div>' +
    '<div class="grid-main-side">' +
      '<section class="panel"><div class="panel-head"><div class="panel-title">版本时间线</div><span class="tag">' + CG.esc(a.name) + '</span></div><div class="panel-body"><div class="timeline">' + timeline + '</div></div></section>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">快照对比</div><span class="tag">v1.2 ↔ v1.1</span></div><div class="panel-body">' + diffRows + '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">当前生效版本</div></div><div class="panel-body">' +
          '<dl class="kv"><dt>版本</dt><dd class="mono strong">' + a.version + '</dd><dt>状态</dt><dd><span class="badge badge-success"><span class="dot"></span>当前版本</span></dd><dt>发布时间</dt><dd>2026-12-17 14:30</dd><dt>发布人</dt><dd>admin</dd><dt>回滚权限</dt><dd>' + (can('agent:rollback') ? '<span class="badge badge-info">已具备 agent:rollback</span>' : '<span class="badge badge-muted">缺少 agent:rollback</span>') + '</dd></dl>' +
        '</div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'agents.html',
    title: '版本记录',
    crumb: ['Agent管理', a.name, '版本记录'],
    crumbLinks: ['agents.html', 'agent-detail.html?id=' + a.id, 'agent-versions.html?id=' + a.id],
    content: content,
    needPerms: ['agent:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
