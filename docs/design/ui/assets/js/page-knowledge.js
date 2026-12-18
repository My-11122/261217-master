/* 知识库列表 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const K = CG.KBS;

  const cards = K.slice(0, 6).map(function (k) {
    const st = k.status === 'ready'
      ? '<span class="badge badge-success"><span class="dot"></span>可用</span>'
      : '<span class="badge badge-info"><span class="dot"></span>索引中 62%</span>';
    const acts =
      '<div class="actions">' +
        '<a class="btn btn-sm btn-soft" href="knowledge-detail.html">' + icon('eye') + '进入</a>' +
        (can('knowledge:update') && can('knowledge:read') ? '<a class="btn btn-icon" title="编辑配置" href="knowledge-create.html?mode=edit">' + icon('settings') + '</a>' : '') +
        (can('knowledge:delete') ? '<button class="btn btn-icon" title="删除" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '</button>' : '') +
      '</div>';
    return '<article class="card kb-card">' +
      '<div class="card-head">' +
        '<span class="mark">' + icon('database') + '</span>' +
        '<div class="grow"><div class="card-title"><a class="link" href="knowledge-detail.html">' + CG.esc(k.name) + '</a></div><div class="card-sub clamp-2">' + CG.esc(k.desc) + '</div></div>' +
        st +
      '</div>' +
      '<div class="card-body">' +
        '<div class="kb-stats">' +
          '<div class="kb-stat"><div class="v">' + CG.fmt(k.docs) + '</div><div class="l">文档</div></div>' +
          '<div class="kb-stat"><div class="v">' + CG.fmt(k.segs) + '</div><div class="l">分段</div></div>' +
          '<div class="kb-stat"><div class="v">' + k.size + '</div><div class="l">存储</div></div>' +
          '<div class="kb-stat"><div class="v">' + k.agents + '</div><div class="l">关联 Agent</div></div>' +
        '</div>' +
        '<div class="row-wrap gap-6 mt-12"><span class="tag mono">' + k.emb + '</span><span class="tag">' + k.chunk + '</span></div>' +
      '</div>' +
      '<div class="card-foot"><span class="small muted">更新于 ' + k.updated + (k.status === 'indexing' ? ' · 索引构建中' : '') + '</span>' + acts + '</div>' +
    '</article>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>知识库</h1><div class="page-sub">管理 RAG 知识库、文档与向量分段，支持混合检索测试</div></div>' +
      '<div class="page-actions">' +
        '<button class="btn" data-action="已导出知识库列表">' + icon('download') + '导出</button>' +
        (can('knowledge:create') ? '<a class="btn btn-primary" href="knowledge-create.html">' + icon('plus') + '创建知识库</a>' : '') +
      '</div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="知识库概览">' +
      '<div class="metric"><div class="metric-top"><span>知识库总数</span><span class="m-ico">' + icon('database') + '</span></div><div class="metric-value">9</div><div class="metric-foot"><span>8 个可用 · 1 个索引中</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>文档总数</span><span class="m-ico">' + icon('fileText') + '</span></div><div class="metric-value">1,177</div><div class="metric-foot"><span class="trend-up">↑ 36</span><span>本周新增</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>分段总数</span><span class="m-ico">' + icon('layers') + '</span></div><div class="metric-value">25,405</div><div class="metric-foot"><span>已向量化</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>存储占用</span><span class="m-ico">' + icon('cloud') + '</span></div><div class="metric-value">1.99<small>GB</small></div><div class="metric-foot"><span>上限 10 GB · 已用 20%</span></div></div>' +
    '</section>' +
    '<div class="toolbar">' +
      '<div class="chips"><button class="chip active">全部<span class="count">9</span></button><button class="chip">可用<span class="count">8</span></button><button class="chip">索引中<span class="count">1</span></button></div>' +
      '<div class="toolbar-right"><label class="search search-sm">' + icon('search') + '<input type="search" placeholder="搜索知识库…" aria-label="搜索知识库"></label><select class="select select-sm" style="width:120px" aria-label="排序"><option>最近更新</option><option>文档数量</option><option>名称</option></select></div>' +
    '</div>' +
    '<div class="grid-3" style="margin-bottom:16px">' + cards + '</div>' +
    '<section class="panel"><div class="pager" style="border-top:0"><div class="pager-left">共 <strong>9</strong> 个知识库 · 当前展示 6 个</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn">2</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div></section>';

  const res = CG.mount({ active: 'knowledge.html', title: '知识库', crumb: ['知识库'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
