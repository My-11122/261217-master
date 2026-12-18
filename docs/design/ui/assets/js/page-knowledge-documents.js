/* 知识库文档管理 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const k = CG.KBS[0];
  const D = CG.DOCS;

  const rows = D.map(function (d) {
    const st = d.status === 'completed' ? '<span class="badge badge-success"><span class="dot"></span>已完成</span>'
      : d.status === 'processing' ? '<span class="badge badge-info"><span class="dot"></span>处理中</span>'
      : '<span class="badge badge-warn"><span class="dot"></span>解析失败</span>';
    return '<tr>' +
      '<td><div class="cell-entity"><span class="mark" style="font-size:10px">' + d.type + '</span><div><div class="cell-title">' + CG.esc(d.name) + '</div><div class="cell-sub">' + d.size + (d.error ? ' · <span style="color:var(--amber-700)">' + CG.esc(d.error) + '</span>' : '') + '</div></div></div></td>' +
      '<td>' + st + '</td>' +
      '<td class="num-cell">' + (d.segs || '—') + '</td>' +
      '<td class="num-cell">' + (d.words ? CG.fmt(d.words) : '—') + '</td>' +
      '<td>' + d.by + '</td>' +
      '<td class="small muted">' + d.at + '</td>' +
      '<td class="col-actions"><div class="actions">' +
        (d.status === 'failed' && can('knowledge:retry') && can('knowledge:read') ? '<button class="link-btn" data-action="已重新提交解析：' + CG.esc(d.name) + '">' + icon('refresh') + '重试解析</button>' : '') +
        (d.status === 'completed' ? '<a class="link-btn" href="knowledge-segments.html">' + icon('layers') + '查看分段</a>' : '') +
        (can('knowledge:delete') ? '<button class="btn btn-icon" title="删除文档" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '</button>' : '') +
      '</div></td>' +
    '</tr>';
  }).join('');

  const content =
    '<a class="back-link" href="knowledge-detail.html">' + icon('arrowLeft') + '返回 ' + CG.esc(k.name) + '</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>文档管理</h1><div class="page-sub">' + CG.esc(k.name) + ' · 上传后后台异步解析、分段并构建向量索引</div></div>' +
      '<div class="page-actions">' +
        (can('knowledge:upload') && can('knowledge:read') ? '<button class="btn btn-primary" data-action="已打开上传对话框（支持 PDF / DOCX / TXT / MD）">' + icon('upload') + '上传文档</button>' : '') +
      '</div>' +
    '</div>' +
    '<nav class="tabs" aria-label="知识库分区">' +
      '<a class="tab" href="knowledge-detail.html">概览</a>' +
      '<a class="tab active" href="knowledge-documents.html">文档管理 <span class="count">156</span></a>' +
      '<a class="tab" href="knowledge-segments.html">分段管理 <span class="count">3,420</span></a>' +
      '<a class="tab" href="knowledge-test.html">检索测试</a>' +
    '</nav>' +
    '<section class="panel">' +
      '<div class="panel-body" style="padding-bottom:12px"><div class="toolbar" style="margin-bottom:0">' +
        '<div class="toolbar-left"><label class="search">' + icon('search') + '<input type="search" id="docSearch" placeholder="搜索文件名…" aria-label="搜索文档"></label><select class="select select-sm" id="docStatus" style="width:120px" aria-label="按状态筛选"><option value="">全部状态</option><option value="completed">已完成</option><option value="processing">处理中</option><option value="failed">解析失败</option></select></div>' +
        '<div class="toolbar-right"><span class="small muted">当前显示最近 6 个文档</span></div>' +
      '</div></div>' +
      '<div class="table-wrap"><table class="tbl" id="docTable"><thead><tr><th>文件</th><th>状态</th><th class="num-cell">分段</th><th class="num-cell">字数</th><th>上传者</th><th>上传时间</th><th class="col-actions">操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong>156</strong> 条 · 每页 10 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn">2</button><button class="pager-btn">3</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({
    active: 'knowledge.html',
    title: '文档管理',
    crumb: ['知识库', k.name, '文档管理'],
    crumbLinks: ['knowledge.html', 'knowledge-detail.html', 'knowledge-documents.html'],
    content: content,
    needPerms: ['knowledge:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);

  const trs = Array.prototype.slice.call(document.querySelectorAll('#docTable tbody tr'));
  const q = document.getElementById('docSearch');
  const st = document.getElementById('docStatus');
  const key = function (tr) {
    const t = tr.children[1].textContent;
    return t.indexOf('已完成') !== -1 ? 'completed' : (t.indexOf('处理中') !== -1 ? 'processing' : 'failed');
  };
  function apply() {
    const term = (q.value || '').trim().toLowerCase();
    trs.forEach(function (tr) {
      const okQ = !term || tr.children[0].textContent.toLowerCase().indexOf(term) !== -1;
      const okS = !st.value || key(tr) === st.value;
      tr.hidden = !(okQ && okS);
    });
  }
  q.addEventListener('input', apply);
  st.addEventListener('change', apply);
})();
