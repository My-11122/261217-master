/* Agent 运行监控 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const params = CG.q();
  const id = params.get('id') || 1;
  const a = CG.AGENTS.filter(function (x) { return String(x.id) === String(id); })[0] || CG.AGENTS[0];

  const trace = CG.TRACE.map(function (t, i) {
    const cls = t.kind === 'tool_call' ? 'is-amber' : (t.kind === 'retrieval' ? 'is-teal' : '');
    const ico = { receive: 'inbox', retrieval: 'database', tool_call: 'wrench', prompt_build: 'layers', llm_call: 'cpu', response: 'send' }[t.kind];
    return '<div class="trace-step"><span class="trace-ico ' + cls + '">' + icon(ico) + '</span>' +
      '<div class="trace-body"><div class="trace-title"><span>' + t.title + '</span><span class="trace-meta">' + t.ms + ' ms</span></div><div class="trace-desc">' + CG.esc(t.desc) + '</div></div></div>';
  }).join('');

  const logs = [
    ['10:30:00.120', 'INFO', '接收消息 conv-2049', ''],
    ['10:30:00.168', 'INFO', '知识库检索命中 3 个分段', 'ok'],
    ['10:30:00.324', 'INFO', '工具调用 数据库查询 · 156ms', ''],
    ['10:30:01.449', 'INFO', 'LLM 响应 · GPT-4 · 168 tokens', 'ok'],
    ['10:28:15.002', 'ERROR', '上游模型超时（8s），已返回兜底话术', 'err']
  ].map(function (l) {
    return '<div class="replay-line' + (l[3] ? ' is-' + l[3] : '') + '"><span class="t">' + l[0] + '</span><span class="small strong">' + l[1] + '</span><span>' + CG.esc(l[2]) + '</span></div>';
  }).join('');

  const content =
    '<a class="back-link" href="agent-detail.html?id=' + a.id + '">' + icon('arrowLeft') + '返回 ' + CG.esc(a.name) + '</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>运行监控</h1><div class="page-sub">' + CG.esc(a.name) + ' · 近 24 小时运行情况与单次调用链路追踪</div></div>' +
      '<div class="page-actions"><div class="seg" role="group" aria-label="时间范围"><button class="active">24 小时</button><button>7 天</button><button>30 天</button></div><button class="btn" data-action="已刷新监控数据">' + icon('refresh') + '刷新</button></div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="监控指标">' +
      '<div class="metric"><div class="metric-top"><span>调用次数</span><span class="m-ico">' + icon('activity') + '</span></div><div class="metric-value">1,842</div><div class="metric-foot"><span class="trend-up">↑ 4.2%</span><span>较昨日</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>成功率</span><span class="m-ico">' + icon('circleCheck') + '</span></div><div class="metric-value">' + a.success + '<small>%</small></div><div class="metric-foot"><span class="trend-up">↑ 0.6%</span><span>较昨日</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>平均响应</span><span class="m-ico">' + icon('clock') + '</span></div><div class="metric-value">1.2<small>s</small></div><div class="metric-foot"><span class="trend-down">↑ 0.1s</span><span>较昨日</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>P95 延迟</span><span class="m-ico">' + icon('gauge') + '</span></div><div class="metric-value">2.8<small>s</small></div><div class="metric-foot"><span class="trend-flat">— 0</span><span>较昨日</span></div></div>' +
    '</section>' +
    '<div class="grid-2">' +
      '<section class="panel"><div class="panel-head"><div class="panel-title">调用量（近 7 天）</div><span class="tag">次</span></div><div class="panel-body">' + CG.lineChart(['12-12', '12-13', '12-14', '12-15', '12-16', '12-17', '12-18'], [{ color: '#1F6FEB', values: [1520, 1680, 1410, 1820, 1710, 1980, 1842] }], { w: 600, h: 220, aria: '调用量趋势' }) + '</div></section>' +
      '<section class="panel"><div class="panel-head"><div class="panel-title">响应时间（近 7 天）</div><span class="tag">秒</span></div><div class="panel-body">' + CG.lineChart(['12-12', '12-13', '12-14', '12-15', '12-16', '12-17', '12-18'], [{ color: '#0E9F8A', values: [1.1, 1.2, 1.0, 1.3, 1.2, 1.1, 1.2] }], { w: 600, h: 220, min: 0, round: 0.5, tickFmt: function (v) { return v.toFixed(1); }, aria: '响应时间趋势' }) + '</div></section>' +
    '</div>' +
    '<div class="grid-main-side">' +
      '<section class="panel"><div class="panel-head"><div class="panel-title">单次调用链路追踪</div><span class="mono small muted">trace_id: 9f3a…c21e</span></div><div class="panel-body"><div class="trace-list">' + trace + '</div></div></section>' +
      '<section class="panel"><div class="panel-head"><div class="panel-title">实时日志</div><span class="badge badge-success"><span class="dot"></span>实时</span></div><div class="panel-body flush"><div class="replay" style="border:0;border-radius:0">' + logs + '</div></div></section>' +
    '</div>';

  const res = CG.mount({
    active: 'agents.html',
    title: '运行监控',
    crumb: ['Agent管理', a.name, '运行监控'],
    crumbLinks: ['agents.html', 'agent-detail.html?id=' + a.id, 'agent-monitor.html?id=' + a.id],
    content: content,
    needPerms: ['agent:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);
  res.root.addEventListener('click', function (e) {
    const b = e.target.closest('.seg button');
    if (!b) return;
    b.parentNode.querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); });
    b.classList.add('active');
  });
})();
