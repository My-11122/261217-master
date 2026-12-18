/* Agent 详情 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const params = CG.q();
  const id = params.get('id') || 1;
  const a = CG.AGENTS.filter(function (x) { return String(x.id) === String(id); })[0] || CG.AGENTS[0];

  const typeMap = { conversation: '对话型', tool: '工具型', analysis: '分析型', creative: '创作型', workflow: '工作流型' };
  const statusMap = { active: ['运行中', 'badge-success'], inactive: ['已停止', 'badge-muted'], error: ['异常', 'badge-warn'], draft: ['草稿', 'badge-info'] };
  const st = statusMap[a.status];

  const promptText = '你是一个专业的客服人员，负责处理客户咨询。请保持友好、专业的态度。\n\n# 回答要求\n1. 准确回答客户问题，必要时引用知识库内容\n2. 无法确认的问题引导转人工客服\n3. 不承诺未确认的功能，不讨论竞品\n4. 保护客户隐私';

  const kbTags = a.rag === '—' ? '<span class="faint">未启用知识库检索</span>' : a.rag.split('、').map(function (k) { return '<a class="tag tag-blue" href="knowledge-detail.html">' + CG.esc(k) + '</a>'; }).join(' ');
  const toolTags = a.tools === '—' ? '<span class="faint">未关联工具</span>' : a.tools.split('、').map(function (t) { return '<a class="tag" href="tools-detail.html">' + CG.esc(t) + '</a>'; }).join(' ');

  const runs = [
    ['10:30:42', 'conv-2049', '张三', 'completed', '1.24s', 1234],
    ['10:28:15', 'conv-2048', '李四', 'completed', '0.98s', 980],
    ['10:25:03', 'conv-2047', '王五', 'completed', '1.62s', 1560],
    ['10:21:47', 'conv-2046', '赵六', 'failed', '8.02s', 456]
  ].map(function (r) {
    return '<tr><td class="mono small">' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' +
      (r[3] === 'completed' ? '<span class="badge badge-success"><span class="dot"></span>成功</span>' : '<span class="badge badge-warn"><span class="dot"></span>失败</span>') +
      '</td><td class="num-cell">' + r[4] + '</td><td class="num-cell">' + CG.fmt(r[5]) + '</td><td class="col-actions"><a class="link-btn" href="conversation-detail.html">查看' + icon('arrowRight') + '</a></td></tr>';
  }).join('');

  const content =
    '<a class="back-link" href="agents.html">' + icon('arrowLeft') + '返回 Agent 列表</a>' +
    '<div class="page-head">' +
      '<div class="ph-text">' +
        '<h1>' + CG.esc(a.name) + '</h1>' +
        '<div class="page-sub">' + CG.esc(a.desc) + '</div>' +
      '</div>' +
      '<div class="page-actions">' +
        '<a class="btn" href="agent-test.html?id=' + a.id + '">' + icon('flask') + '调试测试</a>' +
        (can('agent:update') && can('agent:read') ? '<a class="btn" href="agents-create.html?id=' + a.id + '&mode=edit">' + icon('edit') + '编辑</a>' : '') +
        (a.status === 'active'
          ? (can('agent:stop') ? '<button class="btn btn-danger" data-action="已停止 ' + CG.esc(a.name) + '">' + icon('pause') + '停止</button>' : '')
          : (can('agent:start') ? '<button class="btn btn-primary" data-action="已启动 ' + CG.esc(a.name) + '">' + icon('play') + '启动</button>' : '')) +
      '</div>' +
    '</div>' +
    '<section class="panel"><div class="hero-card">' +
      '<span class="mark mark-deep">' + CG.initial(a.name) + '</span>' +
      '<div class="grow">' +
        '<div class="row-wrap"><h2>' + CG.esc(a.name) + '</h2><span class="badge ' + st[1] + '"><span class="dot"></span>' + st[0] + '</span><span class="tag tag-blue mono">' + a.version + '</span></div>' +
        '<div class="hero-meta">' +
          '<span>' + typeMap[a.type] + '</span><span>·</span><span>模型 ' + CG.esc(a.model) + '</span><span>·</span><span>创建者 ' + a.creator + '</span><span>·</span><span>更新于 ' + a.updated + '</span><span>·</span><span>最近运行 ' + a.last + '</span>' +
        '</div>' +
        '<div class="hero-stat-row">' +
          '<div class="hero-stat"><div class="hs-v">' + CG.fmt(a.calls) + '</div><div class="hs-l">7 日调用量</div></div>' +
          '<div class="hero-stat"><div class="hs-v">' + (a.success ? a.success + '%' : '—') + '</div><div class="hs-l">成功率</div></div>' +
          '<div class="hero-stat"><div class="hs-v">1.2s</div><div class="hs-l">平均延迟</div></div>' +
          '<div class="hero-stat"><div class="hs-v">2.8s</div><div class="hs-l">P95 延迟</div></div>' +
        '</div>' +
      '</div>' +
    '</div></section>' +
    '<nav class="tabs" aria-label="Agent 详情分区">' +
      '<a class="tab active" href="agent-detail.html?id=' + a.id + '">概览</a>' +
      '<a class="tab" href="agents-create.html?id=' + a.id + '&mode=edit">配置</a>' +
      '<a class="tab" href="agent-versions.html?id=' + a.id + '">版本记录 <span class="count">3</span></a>' +
      '<a class="tab" href="agent-monitor.html?id=' + a.id + '">运行监控</a>' +
      '<a class="tab" href="agent-test.html?id=' + a.id + '">调试测试</a>' +
    '</nav>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel">' +
          '<div class="panel-head"><div class="panel-title">配置摘要</div><a class="link-btn" href="agents-create.html?id=' + a.id + '&mode=edit">修改配置' + icon('arrowRight') + '</a></div>' +
          '<div class="panel-body">' +
            '<h3 class="mb-12">模型参数</h3>' +
            '<div class="desc-list mb-20">' +
              '<div class="desc-item"><div class="di-label">基础模型</div><div class="di-value">' + CG.esc(a.model) + '</div></div>' +
              '<div class="desc-item"><div class="di-label">温度 / Top P</div><div class="di-value num">' + a.temp + ' / 1.0</div></div>' +
              '<div class="desc-item"><div class="di-label">最大 Token 数</div><div class="di-value num">' + a.maxTokens + '</div></div>' +
              '<div class="desc-item"><div class="di-label">超时 / 最大轮次</div><div class="di-value num">30s / 20 轮</div></div>' +
            '</div>' +
            '<h3 class="mb-12">系统提示词</h3>' +
            '<div class="code-block mb-20"><div class="code-head"><span>system_prompt</span><span>关联模板：' + (a.type === 'conversation' ? '客服对话模板 v1.2' : '—') + '</span></div><pre>' + CG.esc(promptText) + '</pre></div>' +
            '<h3 class="mb-12">知识库检索（RAG）</h3>' +
            '<div class="desc-list mb-20">' +
              '<div class="desc-item"><div class="di-label">检索状态</div><div class="di-value">' + (a.rag === '—' ? '未启用' : '已启用 · 混合检索') + '</div></div>' +
              '<div class="desc-item"><div class="di-label">Top K / 相似度阈值</div><div class="di-value num">5 / 0.70</div></div>' +
              '<div class="desc-item" style="grid-column:1/-1"><div class="di-label">关联知识库</div><div class="di-value row-wrap">' + kbTags + '</div></div>' +
            '</div>' +
            '<h3 class="mb-12">工具调用</h3>' +
            '<div class="row-wrap">' + toolTags + '</div>' +
          '</div>' +
        '</section>' +
        '<section class="panel">' +
          '<div class="panel-head"><div class="panel-title">最近调用</div><a class="link-btn" href="conversations.html">全部对话' + icon('arrowRight') + '</a></div>' +
          '<div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>时间</th><th>会话</th><th>用户</th><th>状态</th><th class="num-cell">耗时</th><th class="num-cell">Tokens</th><th class="col-actions">操作</th></tr></thead><tbody>' + runs + '</tbody></table></div></div>' +
        '</section>' +
      '</div>' +
      '<div>' +
        '<section class="panel">' +
          '<div class="panel-head"><div class="panel-title">7 日调用趋势</div><span class="tag">调用量</span></div>' +
          '<div class="panel-body">' + CG.lineChart(['12-12', '12-13', '12-14', '12-15', '12-16', '12-17', '12-18'], [{ color: '#1F6FEB', values: [1520, 1680, 1410, 1820, 1710, 1980, 1842] }], { w: 340, h: 170, aria: 'Agent 7日调用趋势' }) + '</div>' +
        '</section>' +
        '<section class="panel">' +
          '<div class="panel-head"><div class="panel-title">健康度</div><span class="badge badge-success"><span class="dot"></span>良好</span></div>' +
          '<div class="panel-body">' +
            '<div class="usage-item"><div class="usage-top"><span>成功率</span><span class="u-val">' + (a.success || 0) + '%</span></div><div class="progress-row"><div class="progress is-teal"><i style="width:' + (a.success || 0) + '%"></i></div></div></div>' +
            '<div class="usage-item"><div class="usage-top"><span>Token 配额使用</span><span class="u-val">42%</span></div><div class="progress-row"><div class="progress"><i style="width:42%"></i></div></div></div>' +
            '<div class="usage-item"><div class="usage-top"><span>错误率</span><span class="u-val">1.5%</span></div><div class="progress-row"><div class="progress is-amber"><i style="width:15%"></i></div></div></div>' +
          '</div>' +
        '</section>' +
        '<section class="panel">' +
          '<div class="panel-head"><div class="panel-title">快捷入口</div></div>' +
          '<div class="panel-body stack gap-6">' +
            '<a class="btn btn-soft" href="agent-test.html?id=' + a.id + '">' + icon('flask') + '调试测试</a>' +
            '<a class="btn" href="agent-versions.html?id=' + a.id + '">' + icon('history') + '版本记录</a>' +
            '<a class="btn" href="agent-monitor.html?id=' + a.id + '">' + icon('activity') + '运行监控</a>' +
            '<button class="btn" data-action="已复制 Agent 配置 JSON">' + icon('copy') + '复制配置</button>' +
          '</div>' +
        '</section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'agents.html',
    title: a.name,
    crumb: ['Agent管理', a.name],
    crumbLinks: ['agents.html', 'agent-detail.html?id=' + a.id],
    content: content,
    needPerms: ['agent:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
