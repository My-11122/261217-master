/* 知识库分段管理 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const k = CG.KBS[0];
  const S = CG.SEGMENTS;

  const items = S.map(function (s) {
    return '<li class="seg-item">' +
      '<div class="seg-head"><span class="seg-pos"><span class="idx">#' + s.pos + '</span>分段 ' + s.pos + '</span>' +
        '<div class="actions">' +
          '<span class="tag">' + s.words + ' 字 · ' + s.tokens + ' tokens</span>' +
          '<span class="tag tag-blue">命中 ' + s.hits + ' 次</span>' +
          (can('knowledge:update') && can('knowledge:read') ? '<button class="btn btn-icon" title="编辑分段" data-action="打开分段编辑（原型演示）">' + icon('edit') + '</button>' : '') +
          (can('knowledge:delete') ? '<button class="btn btn-icon" title="删除分段" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="seg-content">' + CG.esc(s.content) + '</div>' +
    '</li>';
  }).join('');

  const content =
    '<a class="back-link" href="knowledge-detail.html">' + icon('arrowLeft') + '返回 ' + CG.esc(k.name) + '</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>分段管理</h1><div class="page-sub">' + CG.esc(k.name) + ' / API文档v2.0.pdf · 共 128 个分段</div></div>' +
      '<div class="page-actions"><a class="btn" href="knowledge-documents.html">' + icon('fileText') + '文档管理</a><button class="btn btn-primary" data-action="已重新生成分段（原型演示）">' + icon('refresh') + '重新分段</button></div>' +
    '</div>' +
    '<nav class="tabs" aria-label="知识库分区">' +
      '<a class="tab" href="knowledge-detail.html">概览</a>' +
      '<a class="tab" href="knowledge-documents.html">文档管理 <span class="count">156</span></a>' +
      '<a class="tab active" href="knowledge-segments.html">分段管理 <span class="count">3,420</span></a>' +
      '<a class="tab" href="knowledge-test.html">检索测试</a>' +
    '</nav>' +
    '<div class="toolbar">' +
      '<div class="chips"><button class="chip active">全部分段<span class="count">128</span></button><button class="chip">高频命中<span class="count">3</span></button><button class="chip">较短分段<span class="count">1</span></button></div>' +
      '<div class="toolbar-right"><label class="search search-sm">' + icon('search') + '<input type="search" placeholder="搜索分段内容…" aria-label="搜索分段"></label><button class="btn btn-sm" data-action="已导出分段 JSONL">' + icon('download') + '导出</button></div>' +
    '</div>' +
    '<section class="panel"><div class="panel-head"><div class="panel-title">分段列表</div><span class="small muted">分段内容可单独编辑，修改后需重新向量化</span></div><ul>' + items + '</ul>' +
      '<div class="pager"><div class="pager-left">第 1–128 条 · 当前展示前 5 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn">2</button><button class="pager-btn">3</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({
    active: 'knowledge.html',
    title: '分段管理',
    crumb: ['知识库', k.name, '分段管理'],
    crumbLinks: ['knowledge.html', 'knowledge-detail.html', 'knowledge-segments.html'],
    content: content,
    needPerms: ['knowledge:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
