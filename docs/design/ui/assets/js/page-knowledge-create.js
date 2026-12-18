/* 知识库创建 / 编辑配置 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const params = CG.q();
  const editing = params.get('mode') === 'edit';
  const k = CG.KBS[0];
  const need = editing ? ['knowledge:update', 'knowledge:read'] : ['knowledge:create'];

  const chunkCards = [
    ['递归分段', '按段落、句号递归切分，适合通用文档', true],
    ['按标题分段', '按 Markdown 标题层级切分，结构清晰', false],
    ['固定长度', '按固定字数切分并保留重叠区', false]
  ].map(function (c) {
    return '<label class="radio-card' + (c[2] ? ' active' : '') + '"><span class="rc-title">' + c[0] + '</span><span class="rc-desc">' + c[1] + '</span></label>';
  }).join('');

  const content =
    '<a class="back-link" href="knowledge.html">' + icon('arrowLeft') + '返回知识库</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>' + (editing ? '编辑知识库配置' : '创建知识库') + '</h1><div class="page-sub">' + (editing ? '修改「' + CG.esc(k.name) + '」的分段策略、向量模型与检索参数' : '填写基本信息并设置分段与检索策略，创建后可上传文档') + '</div></div>' +
      (editing ? '<div class="page-actions"><a class="btn" href="knowledge-detail.html">' + icon('arrowLeft') + '返回详情</a></div>' : '') +
    '</div>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title"><span class="step">1</span>基本信息</div></div><div class="panel-body"><div class="form-grid">' +
          '<div class="field"><label>知识库名称 <span class="req">*</span></label><input class="input" value="' + (editing ? CG.esc(k.name) : '') + '" placeholder="例如：产品文档知识库"></div>' +
          '<div class="field"><label>向量模型 <span class="req">*</span></label><select class="select"><option' + (k.emb === 'text-embedding-ada-002' ? ' selected' : '') + '>text-embedding-ada-002</option><option' + (k.emb === 'text-embedding-3-small' ? ' selected' : '') + '>text-embedding-3-small</option><option>text-embedding-3-large</option></select></div>' +
          '<div class="field span-2"><label>描述</label><textarea class="textarea" rows="2" placeholder="说明知识库包含的内容与使用场景">' + (editing ? CG.esc(k.desc) : '') + '</textarea></div>' +
        '</div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title"><span class="step">2</span>分段策略</div></div><div class="panel-body">' +
          '<div class="radio-cards" style="margin-bottom:16px">' + chunkCards + '</div>' +
          '<div class="form-grid">' +
            '<div class="field"><label>分段长度（字符）</label><input class="input num" value="512"></div>' +
            '<div class="field"><label>重叠长度（字符）</label><input class="input num" value="64"></div>' +
          '</div>' +
          '<div class="notice mt-12">' + icon('info') + '<div>分段变更仅对之后上传或重新解析的文档生效，已有文档可在文档管理中「重试解析」。</div></div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title"><span class="step">3</span>检索参数</div></div><div class="panel-body"><div class="form-grid">' +
          '<div class="field"><label>检索策略</label><select class="select"><option>混合检索（向量 + 关键词）</option><option>向量检索</option><option>关键词检索</option></select></div>' +
          '<div class="field"><label>Top K</label><input class="input num" value="' + k.topK + '"><span class="hint">每次检索返回的候选分段数</span></div>' +
          '<div class="field"><label>相似度阈值</label><input class="input num" value="' + k.threshold.toFixed(2) + '"><span class="hint">低于阈值的分段不返回</span></div>' +
          '<div class="field"><label>重排序（Rerank）</label><select class="select"><option>关闭</option><option>开启（bge-reranker）</option></select></div>' +
        '</div></div></section>' +
      '</div>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">配置预览</div></div><div class="panel-body">' +
          '<div class="code-block"><div class="code-head"><span>knowledge_base</span><span>JSON</span></div><pre>{\n  "name": "' + (editing ? CG.esc(k.name) : '新知识库') + '",\n  "embedding_model": "' + k.emb + '",\n  "chunk_method": "recursive",\n  "chunk_size": 512,\n  "chunk_overlap": 64,\n  "retrieval_strategy": "hybrid",\n  "top_k": ' + k.topK + ',\n  "similarity_threshold": ' + k.threshold.toFixed(2) + '\n}</pre></div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">说明</div></div><div class="panel-body"><div class="stack gap-8 small muted">' +
          '<div class="row" style="align-items:flex-start">' + icon('check') + '<span>知识库创建后状态为「索引中」，文档解析完成后变为「可用」</span></div>' +
          '<div class="row" style="align-items:flex-start">' + icon('check') + '<span>检索测试可校验分段质量与阈值是否合理</span></div>' +
          '<div class="row" style="align-items:flex-start">' + icon('check') + '<span>修改分段策略不会自动重建已有索引</span></div>' +
        '</div></div></section>' +
        '<section class="panel"><div class="form-actions"><span class="fa-left">' + (can(need[0]) ? '保存后生效' : '缺少权限') + '</span><a class="btn" href="knowledge.html">取消</a><button class="btn btn-primary" data-action="' + (editing ? '配置已保存' : '知识库已创建，开始构建索引') + '">' + icon('save') + (editing ? '保存配置' : '创建知识库') + '</button></div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'knowledge.html',
    title: editing ? '编辑知识库配置' : '创建知识库',
    crumb: ['知识库', editing ? k.name : '创建知识库', editing ? '编辑配置' : ''],
    crumbLinks: ['knowledge.html', 'knowledge-detail.html', 'knowledge-create.html?mode=edit'],
    content: content,
    needPerms: need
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
