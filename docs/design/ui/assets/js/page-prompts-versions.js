/* Prompt 版本历史 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const params = CG.q();
  const id = params.get('id');
  const p = id ? CG.PROMPTS.filter(function (x) { return String(x.id) === String(id); })[0] : null;
  const prompt = p || CG.PROMPTS[0];

  const timeline = CG.PROMPT_VERSIONS.map(function (v) {
    return '<div class="tl-item' + (v.current ? ' is-current' : '') + '">' +
      '<div class="tl-head"><span class="tl-ver">' + v.version + '</span>' + (v.current ? '<span class="badge badge-success"><span class="dot"></span>当前版本</span>' : '<span class="badge badge-muted">历史版本</span>') +
      (v.current ? '' : (can('prompt:rollback') ? '<button class="link-btn" style="margin-left:auto" data-action="已回滚到 ' + v.version + '" data-tone="warn">' + icon('rotateCcw') + '回滚到此版本</button>' : '<span class="small faint" style="margin-left:auto">缺少 prompt:rollback 权限</span>')) + '</div>' +
      '<div class="tl-desc">' + CG.esc(v.changelog) + '</div>' +
      '<div class="tl-meta">发布人 ' + v.by + ' · ' + v.at + '</div>' +
    '</div>';
  }).join('');

  const content =
    '<a class="back-link" href="prompts.html">' + icon('arrowLeft') + '返回 Prompt 管理</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>版本历史</h1><div class="page-sub">' + CG.esc(prompt.name) + ' · 共 ' + CG.PROMPT_VERSIONS.length + ' 个版本</div></div>' +
      '<div class="page-actions">' + (can('prompt:update') ? '<a class="btn" href="prompts-create.html?id=' + prompt.id + '&mode=edit">' + icon('edit') + '编辑内容</a>' : '') + (can('prompt:publish') ? '<button class="btn btn-primary" data-action="已发布新版本">' + icon('rocket') + '发布新版本</button>' : '') + '</div>' +
    '</div>' +
    '<div class="grid-main-side">' +
      '<section class="panel"><div class="panel-head"><div class="panel-title">版本时间线</div><span class="tag">' + CG.esc(prompt.name) + '</span></div><div class="panel-body"><div class="timeline">' + timeline + '</div></div></section>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">当前版本内容</div><span class="tag tag-blue mono">' + prompt.version + '</span></div><div class="panel-body"><div class="prompt-content">' + CG.esc(prompt.content) + '</div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">使用情况</div></div><div class="panel-body"><dl class="kv"><dt>累计调用</dt><dd class="num">' + CG.fmt(prompt.usage) + '</dd><dt>关联 Agent</dt><dd>' + prompt.agents + ' 个</dd><dt>变量</dt><dd>' + prompt.vars.length + ' 个</dd><dt>最近更新</dt><dd>' + prompt.updated + '</dd></dl></div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'prompts.html',
    title: '版本历史',
    crumb: ['Prompt管理', prompt.name, '版本历史'],
    crumbLinks: ['prompts.html', 'prompts-versions.html?id=' + prompt.id, 'prompts-versions.html?id=' + prompt.id],
    content: content,
    needPerms: ['prompt:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
