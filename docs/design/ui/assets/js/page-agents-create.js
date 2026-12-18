/* Agent 创建 / 编辑 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const params = CG.q();
  const editId = params.get('id');
  const editing = params.get('mode') === 'edit' && editId;
  const agent = editing ? CG.AGENTS.filter(function (a) { return String(a.id) === String(editId); })[0] || CG.AGENTS[0] : null;
  const needPerms = editing ? ['agent:update', 'agent:read'] : ['agent:create'];
  const needProviders = CG.hasPerm('provider:read', persona);

  const typeCards = [
    ['conversation', '对话型', '多轮对话，适合客服与问答'],
    ['tool', '工具型', '调用工具完成专项任务'],
    ['analysis', '分析型', '数据分析、摘要与报告生成'],
    ['creative', '创作型', '文案、创意内容生成'],
    ['workflow', '工作流型', '编排多个 Agent 协同执行']
  ].map(function (t) {
    return '<label class="radio-card' + ((agent ? agent.type : 'conversation') === t[0] ? ' active' : '') + '" data-type="' + t[0] + '">' +
      '<span class="rc-title">' + t[1] + '</span><span class="rc-desc">' + t[2] + '</span></label>';
  }).join('');

  const modelSel = CG.MODELS.filter(function (m) { return m.status === 'available'; }).map(function (m) {
    return '<option' + (agent && agent.model === m.name ? ' selected' : '') + '>' + m.name + '</option>';
  }).join('');

  const kbChecks = CG.KBS.filter(function (k) { return k.status === 'ready'; }).map(function (k) {
    const checked = agent && agent.rag.indexOf(k.name) !== -1;
    return '<label class="check"><input type="checkbox"' + (checked ? ' checked' : '') + '> ' + k.name + ' <span class="faint small">· ' + CG.fmt(k.segs) + ' 分段</span></label>';
  }).join('');

  const toolChecks = CG.TOOLS.filter(function (t) { return t.status === 'enabled'; }).slice(0, 6).map(function (t) {
    const checked = agent && agent.tools.indexOf(t.name) !== -1;
    return '<label class="check"><input type="checkbox"' + (checked ? ' checked' : '') + '> ' + t.name + '</label>';
  }).join('');

  const content =
    '<a class="back-link" href="agents.html">' + icon('arrowLeft') + '返回 Agent 列表</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>' + (editing ? '编辑 Agent' : '创建 Agent') + '</h1><div class="page-sub">' + (editing ? '修改「' + CG.esc(agent.name) + '」的配置，保存后生成草稿变更，发布后生效' : '依次配置基本信息、模型参数、提示词、知识库检索与工具') + '</div></div>' +
    '</div>' +
    '<div class="steps">' +
      '<div class="step active"><span class="st-no">1</span>基本信息</div><span class="step-line"></span>' +
      '<div class="step active"><span class="st-no">2</span>模型参数</div><span class="step-line"></span>' +
      '<div class="step active"><span class="st-no">3</span>提示词与检索</div><span class="step-line"></span>' +
      '<div class="step active"><span class="st-no">4</span>工具与发布</div>' +
    '</div>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">基本信息</div></div><div class="panel-body">' +
          '<div class="form-grid">' +
            '<div class="field"><label>Agent 名称 <span class="req">*</span></label><input class="input" value="' + CG.esc(agent ? agent.name : '') + '" placeholder="例如：智能客服Agent"></div>' +
            '<div class="field"><label>Agent 类型 <span class="req">*</span></label><div class="radio-cards" style="grid-template-columns:repeat(3,1fr)">' + typeCards + '</div><span class="hint">类型决定默认配置模板与展示图标</span></div>' +
            '<div class="field span-2"><label>描述</label><textarea class="textarea" rows="2" placeholder="简要说明该 Agent 的职责与适用场景">' + CG.esc(agent ? agent.desc : '') + '</textarea></div>' +
          '</div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">模型参数</div><span class="badge ' + (needProviders ? 'badge-info' : 'badge-warn') + '">' + icon('brain') + '依赖 model:read' + (needProviders ? '' : ' · 请先开通') + '</span></div><div class="panel-body">' +
          (needProviders
            ? '<div class="form-grid">' +
                '<div class="field"><label>基础模型 <span class="req">*</span></label><select class="select">' + modelSel + '</select><span class="hint">仅列出状态为“可用”的模型</span></div>' +
                '<div class="field"><label>最大 Token 数</label><div class="input-affix"><input class="input num" value="' + (agent ? agent.maxTokens : 2048) + '"><span class="affix">tokens</span></div></div>' +
                '<div class="field"><label>温度（Temperature）</label><input class="input num" value="' + (agent ? agent.temp : 0.7) + '"><span class="hint">0 更稳定，1 更发散</span></div>' +
                '<div class="field"><label>Top P</label><input class="input num" value="1.0"></div>' +
              '</div>'
            : '<div class="notice is-warn">' + icon('alert') + '<div>当前角色缺少 <span class="code-chip">model:read</span> 权限，无法加载可选模型列表。保存后将无法关联模型，请联系管理员补充权限。</div></div>') +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">提示词与检索</div></div><div class="panel-body">' +
          '<div class="form-grid">' +
            '<div class="field span-2"><label>系统提示词（System Prompt）</label><textarea class="textarea" rows="5" placeholder="你是一个专业的…">你是一个专业的' + (agent ? CG.esc(agent.name) : '智能助手') + '，负责…</textarea><span class="hint">可在 Prompt 管理中维护为模板并关联，支持变量占位符</span></div>' +
            '<div class="field span-2"><label class="label">关联知识库（RAG）</label><div class="check-list">' + kbChecks + '</div></div>' +
            '<div class="field"><label>检索策略</label><select class="select"><option>混合检索（向量 + 关键词）</option><option>仅向量检索</option><option>仅关键词检索</option></select></div>' +
            '<div class="field"><label>Top K / 相似度阈值</label><div class="input-group"><input class="input num" value="5"><input class="input num" value="0.70"></div></div>' +
          '</div>' +
        '</div></section>' +
      '</div>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">工具调用</div></div><div class="panel-body">' +
          '<div class="field"><label>可用工具</label><div class="check-list">' + toolChecks + '</div></div>' +
          '<div class="mt-12 small muted">工具库共 ' + CG.TOOLS.length + ' 个，<a class="link" href="tools.html">前往工具管理</a></div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">高级设置</div></div><div class="panel-body">' +
          '<div class="field"><label>欢迎语</label><input class="input" placeholder="你好！我是…"></div>' +
          '<div class="field mt-12"><label>建议问题（每行一个）</label><textarea class="textarea" rows="3">产品价格&#10;功能介绍&#10;技术支持</textarea></div>' +
          '<div class="form-grid mt-12">' +
            '<div class="field"><label>最大轮次</label><input class="input num" value="20"></div>' +
            '<div class="field"><label>超时（秒）</label><input class="input num" value="30"></div>' +
          '</div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">变更说明</div></div><div class="panel-body">' +
          '<div class="field"><label>版本变更日志</label><textarea class="textarea" rows="2" placeholder="描述本次修改内容，发布时写入版本记录"></textarea></div>' +
        '</div></section>' +
      '</div>' +
    '</div>' +
    '<section class="panel"><div class="form-actions">' +
      '<span class="fa-left">保存仅生成草稿；需要「' + (editing ? 'agent:update' : 'agent:create') + '」权限，发布需「agent:publish」</span>' +
      '<a class="btn" href="agents.html">取消</a>' +
      '<button class="btn btn-soft" data-action="' + (editing ? '已保存草稿变更' : '已保存为新 Agent 草稿') + '">' + icon('save') + '保存草稿</button>' +
      '<button class="btn btn-primary" data-action="' + (editing ? '变更已发布为 v1.3' : 'Agent 已创建并发布 v1.0') + '">' + icon('rocket') + (editing ? '保存并发布' : '创建并发布') + '</button>' +
    '</div></section>';

  const res = CG.mount({
    active: 'agents.html',
    title: editing ? '编辑 Agent' : '创建 Agent',
    crumb: ['Agent管理', editing ? '编辑 Agent' : '创建 Agent'],
    crumbLinks: ['agents.html', editing ? 'agents.html' : 'agents-create.html'],
    content: content,
    needPerms: needPerms
  });
  if (res.denied) return;
  CG.demoAction(res.root);

  res.root.addEventListener('click', function (e) {
    const card = e.target.closest('.radio-card');
    if (!card) return;
    res.root.querySelectorAll('.radio-card').forEach(function (c) { c.classList.remove('active'); });
    card.classList.add('active');
  });
})();
