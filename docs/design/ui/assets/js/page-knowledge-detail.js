/* 知识库详情 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const k = CG.KBS[0];

  const content =
    '<a class="back-link" href="knowledge.html">' + icon('arrowLeft') + '返回知识库</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>' + CG.esc(k.name) + '</h1><div class="page-sub">' + CG.esc(k.desc) + '</div></div>' +
      '<div class="page-actions">' +
        (can('knowledge:test') && can('knowledge:read') ? '<a class="btn" href="knowledge-test.html">' + icon('flask') + '检索测试</a>' : '') +
        (can('knowledge:update') && can('knowledge:read') ? '<a class="btn" href="knowledge-create.html?mode=edit">' + icon('settings') + '编辑配置</a>' : '') +
        (can('knowledge:upload') && can('knowledge:read') ? '<a class="btn btn-primary" href="knowledge-documents.html">' + icon('upload') + '上传文档</a>' : '') +
      '</div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="知识库统计">' +
      '<div class="metric"><div class="metric-top"><span>文档数量</span><span class="m-ico">' + icon('fileText') + '</span></div><div class="metric-value">' + CG.fmt(k.docs) + '</div><div class="metric-foot"><span>156 个已完成</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>分段数量</span><span class="m-ico">' + icon('layers') + '</span></div><div class="metric-value">' + CG.fmt(k.segs) + '</div><div class="metric-foot"><span>全部已向量化</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>存储占用</span><span class="m-ico">' + icon('cloud') + '</span></div><div class="metric-value">' + k.size + '</div><div class="metric-foot"><span>MinIO · knowledge-docs</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>关联 Agent</span><span class="m-ico">' + icon('bot') + '</span></div><div class="metric-value">' + k.agents + '</div><div class="metric-foot"><span>智能客服Agent 等</span></div></div>' +
    '</section>' +
    '<nav class="tabs" aria-label="知识库分区">' +
      '<a class="tab active" href="knowledge-detail.html">概览</a>' +
      '<a class="tab" href="knowledge-documents.html">文档管理 <span class="count">' + k.docs + '</span></a>' +
      '<a class="tab" href="knowledge-segments.html">分段管理 <span class="count">' + CG.fmt(k.segs) + '</span></a>' +
      '<a class="tab" href="knowledge-test.html">检索测试</a>' +
    '</nav>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">配置信息</div><a class="link-btn" href="knowledge-create.html?mode=edit">' + icon('edit') + '编辑配置</a></div><div class="panel-body">' +
          '<div class="desc-list">' +
            '<div class="desc-item"><div class="di-label">向量模型</div><div class="di-value mono">' + k.emb + '</div></div>' +
            '<div class="desc-item"><div class="di-label">分段策略</div><div class="di-value">' + k.chunk + '</div></div>' +
            '<div class="desc-item"><div class="di-label">检索策略</div><div class="di-value">混合检索（向量 + 关键词）</div></div>' +
            '<div class="desc-item"><div class="di-label">Top K / 相似度阈值</div><div class="di-value num">' + k.topK + ' / ' + k.threshold.toFixed(2) + '</div></div>' +
            '<div class="desc-item"><div class="di-label">重排序（Rerank）</div><div class="di-value">关闭</div></div>' +
            '<div class="desc-item"><div class="di-label">创建者 / 更新时间</div><div class="di-value">' + k.creator + ' · ' + k.updated + '</div></div>' +
          '</div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">最近文档</div><a class="link-btn" href="knowledge-documents.html">全部文档' + icon('arrowRight') + '</a></div>' +
          '<div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>文件名</th><th>类型</th><th>状态</th><th class="num-cell">分段</th><th>上传者</th><th>上传时间</th></tr></thead><tbody>' +
            CG.DOCS.slice(0, 4).map(function (d) {
              const st = d.status === 'completed' ? '<span class="badge badge-success"><span class="dot"></span>已完成</span>' : (d.status === 'processing' ? '<span class="badge badge-info"><span class="dot"></span>处理中</span>' : '<span class="badge badge-warn"><span class="dot"></span>失败</span>');
              return '<tr><td><div class="row"><span class="mark" style="width:28px;height:28px;border-radius:7px;font-size:10px">' + d.type + '</span><span class="strong">' + CG.esc(d.name) + '</span></div></td><td>' + d.type + '</td><td>' + st + '</td><td class="num-cell">' + d.segs + '</td><td>' + d.by + '</td><td class="small muted">' + d.at + '</td></tr>';
            }).join('') +
          '</tbody></table></div></div>' +
        '</section>' +
      '</div>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">状态</div><span class="badge badge-success"><span class="dot"></span>可用</span></div><div class="panel-body">' +
          '<dl class="kv"><dt>索引状态</dt><dd>已完成</dd><dt>最后构建</dt><dd>2026-12-16 18:02</dd><dt>索引耗时</dt><dd class="num">4 分 12 秒</dd><dt>MinIO 路径</dt><dd class="mono small">knowledge-docs/kb-1/</dd></dl>' +
          '<div class="usage-item mt-12"><div class="usage-top"><span>文档完成率</span><span class="u-val">100%</span></div><div class="progress-row"><div class="progress is-teal"><i style="width:100%"></i></div></div></div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">关联 Agent</div></div><div class="panel-body stack gap-8">' +
          [['智能客服Agent', 1], ['知识问答Agent', 12], ['售后服务Agent', 9]].map(function (a) {
            return '<a class="quick" href="agent-detail.html?id=' + a[1] + '"><span class="q-ico">' + icon('bot') + '</span><span><span class="q-title">' + a[0] + '</span><br><span class="q-desc">查看 Agent 配置</span></span></a>';
          }).join('') +
        '</div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'knowledge.html',
    title: k.name,
    crumb: ['知识库', k.name],
    crumbLinks: ['knowledge.html', 'knowledge-detail.html'],
    content: content,
    needPerms: ['knowledge:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
