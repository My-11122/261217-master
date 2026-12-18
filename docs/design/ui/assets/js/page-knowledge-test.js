/* 知识库检索测试 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const k = CG.KBS[0];

  const results = [
    ['产品用户手册.docx', 0.86, '签收后 7 天内可申请无理由退货退款。如产品存在质量问题，可在 15 天内申请。退款将在审核通过后 3–5 个工作日原路退回。', '无理由', '退款', '退货'],
    ['常见问题FAQ.pdf', 0.81, '如何申请退款？进入「我的订单」选择对应订单，点击「申请退款」并填写原因，客服将在 24 小时内审核。', '退款', '申请'],
    ['API文档v2.0.pdf', 0.74, '退款接口 POST /api/v1/refunds 需携带 order_id 与 reason 字段，支持部分退款与全额退款。', '退款']
  ];

  function hl(text, words) {
    let out = CG.esc(text);
    words.forEach(function (w) { out = out.split(w).join('<mark>' + w + '</mark>'); });
    return out;
  }

  const resList = results.map(function (r, i) {
    return '<li class="seg-item">' +
      '<div class="seg-head"><span class="seg-pos"><span class="idx">Top ' + (i + 1) + '</span>' + CG.esc(r[0]) + '</span>' +
        '<div class="score-bar"><div class="progress" style="width:120px"><i style="width:' + Math.round(r[1] * 100) + '%"></i></div><span class="score-val">' + r[1].toFixed(2) + '</span></div>' +
      '</div>' +
      '<div class="seg-content">' + hl(r[2], r.slice(3)) + '</div>' +
    '</li>';
  }).join('');

  const content =
    '<a class="back-link" href="knowledge-detail.html">' + icon('arrowLeft') + '返回 ' + CG.esc(k.name) + '</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>检索测试</h1><div class="page-sub">' + CG.esc(k.name) + ' · 使用实际查询验证召回质量与相似度阈值</div></div>' +
    '</div>' +
    '<nav class="tabs" aria-label="知识库分区">' +
      '<a class="tab" href="knowledge-detail.html">概览</a>' +
      '<a class="tab" href="knowledge-documents.html">文档管理 <span class="count">156</span></a>' +
      '<a class="tab" href="knowledge-segments.html">分段管理 <span class="count">3,420</span></a>' +
      '<a class="tab active" href="knowledge-test.html">检索测试</a>' +
    '</nav>' +
    '<section class="panel"><div class="panel-body">' +
      '<div class="retrieval-form">' +
        '<div class="field"><label>查询语句</label><input class="input" id="retrievalQuery" value="订单退款怎么申请？" aria-label="查询语句"></div>' +
        '<div class="field"><label>检索策略</label><select class="select"><option>混合检索</option><option>向量检索</option><option>关键词检索</option></select></div>' +
        '<div class="field"><label>Top K</label><select class="select"><option selected>5</option><option>3</option><option>10</option></select></div>' +
      '</div>' +
      '<div class="row mt-12" style="gap:12px"><div class="field" style="width:180px"><label>相似度阈值</label><input class="input" value="0.70" aria-label="相似度阈值"></div>' +
        '<div style="align-self:flex-end">' + (can('knowledge:test') ? '<button class="btn btn-primary" id="runRetrieval" data-action="已执行检索：命中 3 个分段，耗时 48 ms">' + icon('search') + '开始检索</button>' : '') + '</div>' +
        '<span class="small muted" style="align-self:flex-end;margin-left:auto">上次检索：48 ms · 命中 3 个分段</span>' +
      '</div>' +
    '</div></section>' +
    '<section class="panel"><div class="panel-head"><div class="panel-title">检索结果</div><span class="badge badge-info">3 个命中</span></div><ul>' + resList + '</ul></section>';

  const res = CG.mount({
    active: 'knowledge.html',
    title: '检索测试',
    crumb: ['知识库', k.name, '检索测试'],
    crumbLinks: ['knowledge.html', 'knowledge-detail.html', 'knowledge-test.html'],
    content: content,
    needPerms: ['knowledge:test', 'knowledge:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);

  function refresh() {
    const q = document.getElementById('retrievalQuery').value.trim() || '订单退款';
    const words = q.replace(/[？?，,。！!]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; });
    const plain = q.replace(/[？?，,。！!]/g, '');
    if (plain.length >= 2) words.push(plain.slice(0, 2));
    const map = {};
    words.forEach(function (w) { map[w] = true; });
    const uniq = Object.keys(map);
    res.root.querySelectorAll('.seg-content').forEach(function (el, i) {
      const r = results[i];
      if (r) el.innerHTML = hl(r[2], uniq);
    });
  }
  const q = document.getElementById('retrievalQuery');
  if (q) q.addEventListener('input', refresh);
})();
