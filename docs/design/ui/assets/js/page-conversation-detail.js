/* 对话详情 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const params = CG.q();
  const id = params.get('id') || 1;
  const c = CG.CONVS.filter(function (x) { return String(x.id) === String(id); })[0] || CG.CONVS[0];

  /* 对话记录 / 链路追踪 / Token 用量按当前会话派生，避免与页头信息不一致 */
  const d = (CG.CONV_DETAIL || {})[c.id] || {};
  const turns = d.turns || CG.TURNS;
  const traceSource = d.trace || CG.TRACE;

  const turnsHtml = turns.map(function (t) {
    const isUser = t.role === 'user';
    return '<div class="chat-turn">' +
      '<div class="chat-meta"><span class="who">' + CG.esc(t.who) + '</span><span>' + t.time + '</span><span>· ' + t.tokens + ' tokens</span></div>' +
      '<div class="chat-bubble ' + (isUser ? 'is-user' : 'is-assistant') + '">' + CG.esc(t.content) +
        (t.tool ? '<div class="tool-call"><div class="tool-call-head"><span>工具调用 · ' + t.tool.name + '</span><span>' + t.tool.dur + ' ms</span></div><pre>' + CG.esc(t.tool.sql) + '\n→ ' + CG.esc(t.tool.out) + '</pre></div>' : '') +
      '</div>' +
    '</div>';
  }).join('');

  const trace = traceSource.map(function (t) {
    const cls = t.kind === 'tool_call' ? 'is-amber' : (t.kind === 'retrieval' ? 'is-teal' : '');
    const ico = { receive: 'inbox', retrieval: 'database', tool_call: 'wrench', prompt_build: 'layers', llm_call: 'cpu', response: 'send' }[t.kind];
    return '<div class="trace-step"><span class="trace-ico ' + cls + '">' + icon(ico) + '</span>' +
      '<div class="trace-body"><div class="trace-title"><span>' + t.title + '</span><span class="trace-meta">' + t.ms + ' ms</span></div><div class="trace-desc">' + CG.esc(t.desc) + '</div></div></div>';
  }).join('');

  /* Token 用量按当前会话总量拆分（原型按输入 68% / 输出 32% 估算） */
  const tokIn = Math.round(c.tokens * 0.68);
  const tokOut = c.tokens - tokIn;
  const tokInPct = Math.round(tokIn / c.tokens * 100);
  const tokOutPct = 100 - tokInPct;

  const content =
    '<a class="back-link" href="conversations.html">' + icon('arrowLeft') + '返回对话日志</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>会话 #' + String(1000 + c.id) + '</h1><div class="page-sub">' + CG.esc(c.agent) + ' · 用户 ' + c.user + ' · 开始于 ' + c.started + '</div></div>' +
      '<div class="page-actions"><button class="btn" data-action="已导出该会话 JSON">' + icon('download') + '导出</button><button class="btn" data-action="已标记为「已复核」">' + icon('thumbsUp') + '标注</button></div>' +
    '</div>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">对话记录</div><div class="row-wrap gap-6">' + c.tags.map(function (t) { return '<span class="tag">' + t + '</span>'; }).join('') + '<span class="badge badge-success"><span class="dot"></span>已完成</span></div></div>' +
          '<div class="panel-body"><div class="chat">' + turnsHtml + '</div></div>' +
          '<div class="panel-foot"><span class="small muted">会话在第 ' + Math.min(c.turns, turns.length) + ' 轮后结束 · 满意度 ' + (c.score || 4) + ' 星</span><div class="row">' + CG.stars(c.score || 4) + '<span class="small muted">用户评价</span></div></div>' +
        '</section>' +
      '</div>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">会话信息</div></div><div class="panel-body"><dl class="kv">' +
          '<dt>Agent</dt><dd><a class="link" href="agent-detail.html">' + CG.esc(c.agent) + '</a></dd>' +
          '<dt>用户</dt><dd>' + c.user + '</dd>' +
          '<dt>状态</dt><dd><span class="badge badge-success">已完成</span></dd>' +
          '<dt>轮次</dt><dd class="num">' + c.turns + ' 轮</dd>' +
          '<dt>Tokens</dt><dd class="num">' + CG.fmt(c.tokens) + '</dd>' +
          '<dt>费用</dt><dd class="num">$' + c.cost.toFixed(4) + '</dd>' +
          '<dt>总耗时</dt><dd class="num">' + c.dur + ' s</dd>' +
          '<dt>Trace ID</dt><dd class="mono small">9f3a…c21e</dd>' +
        '</dl></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">链路追踪</div><span class="tag">共 ' + traceSource.length + ' 步</span></div><div class="panel-body"><div class="trace-list">' + trace + '</div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">Token 用量</div></div><div class="panel-body">' +
          '<div class="usage-item"><div class="usage-top"><span>输入 Tokens</span><span class="u-val">' + CG.fmt(tokIn) + '</span></div><div class="progress-row"><div class="progress"><i style="width:' + tokInPct + '%"></i></div></div></div>' +
          '<div class="usage-item"><div class="usage-top"><span>输出 Tokens</span><span class="u-val">' + CG.fmt(tokOut) + '</span></div><div class="progress-row"><div class="progress is-teal"><i style="width:' + tokOutPct + '%"></i></div></div></div>' +
        '</div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'conversations.html',
    title: '会话 #' + String(1000 + c.id),
    crumb: ['对话日志', '会话 #' + String(1000 + c.id)],
    crumbLinks: ['conversations.html', 'conversation-detail.html?id=' + c.id],
    content: content
  });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
