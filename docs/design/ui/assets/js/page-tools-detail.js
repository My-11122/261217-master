/* 工具详情 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const params = CG.q();
  const id = params.get('id') || 1;
  const t = CG.TOOLS.filter(function (x) { return String(x.id) === String(id); })[0] || CG.TOOLS[0];
  const typeName = { http_api: 'HTTP API', custom_function: '自定义函数', builtin: '内置工具' };

  const paramRows = t.params.map(function (p) {
    return '<tr><td class="mono">' + CG.esc(p[0]) + '</td><td><span class="tag">' + p[1] + '</span></td><td>' + CG.esc(p[2]) + '</td><td><span class="badge badge-info">必填</span></td></tr>';
  }).join('');

  const fnDef = '{\n  "name": "' + (t.type === 'http_api' ? 'call_' : '') + t.name.replace(/[^a-zA-Z]/g, '') + '",\n  "description": "' + t.desc + '",\n  "parameters": {\n    "type": "object",\n    "properties": {\n' +
    t.params.map(function (p) { return '      "' + p[0] + '": { "type": "' + (p[1] === 'number' ? 'number' : 'string') + '", "description": "' + p[2] + '" }'; }).join(',\n') +
    '\n    },\n    "required": [' + t.params.map(function (p) { return '"' + p[0] + '"'; }).join(', ') + ']\n  }\n}';

  const recent = [
    ['10:31:42', '智能客服Agent', 'success', '156 ms'],
    ['10:30:18', '智能客服Agent', 'success', '142 ms'],
    ['10:28:55', '数据分析Agent', 'success', '188 ms'],
    ['10:27:10', 'SQL查询Agent', 'failed', '超时 8,000 ms']
  ].map(function (r) {
    return '<tr><td class="mono small">' + r[0] + '</td><td>' + r[1] + '</td><td>' + (r[2] === 'success' ? '<span class="badge badge-success"><span class="dot"></span>成功</span>' : '<span class="badge badge-warn"><span class="dot"></span>失败</span>') + '</td><td class="num-cell">' + r[3] + '</td></tr>';
  }).join('');

  const content =
    '<a class="back-link" href="tools.html">' + icon('arrowLeft') + '返回工具管理</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>' + CG.esc(t.name) + '</h1><div class="page-sub">' + CG.esc(t.desc) + '</div></div>' +
      '<div class="page-actions">' +
        (can('tool:test') ? '<button class="btn" data-action="测试请求已发送">' + icon('flask') + '测试工具</button>' : '') +
        (t.status === 'enabled'
          ? (can('tool:disable') ? '<button class="btn btn-danger" data-action="已停用 ' + CG.esc(t.name) + '" data-tone="warn">' + icon('toggleLeft') + '停用</button>' : '')
          : (can('tool:enable') ? '<button class="btn btn-primary" data-action="已启用 ' + CG.esc(t.name) + '">' + icon('toggleLeft') + '启用</button>' : '')) +
        (can('tool:update') ? '<a class="btn btn-primary" href="tools-edit.html?id=' + t.id + '">' + icon('edit') + '编辑</a>' : '') +
      '</div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="工具指标">' +
      '<div class="metric"><div class="metric-top"><span>7 日调用</span><span class="m-ico">' + icon('activity') + '</span></div><div class="metric-value">' + CG.fmt(t.calls) + '</div><div class="metric-foot"><span class="trend-up">↑ 8.2%</span><span>较上周</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>成功率</span><span class="m-ico">' + icon('circleCheck') + '</span></div><div class="metric-value">' + t.success + '<small>%</small></div><div class="metric-foot"><span>近 7 天</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>平均延迟</span><span class="m-ico">' + icon('clock') + '</span></div><div class="metric-value">' + t.latency + '<small>ms</small></div><div class="metric-foot"><span>P95 1,840 ms</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>关联 Agent</span><span class="m-ico">' + icon('bot') + '</span></div><div class="metric-value">' + t.agents + '</div><div class="metric-foot"><span>被启用中的 Agent 引用</span></div></div>' +
    '</section>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">基本信息与配置</div><span class="badge ' + (t.status === 'enabled' ? 'badge-success' : 'badge-muted') + '"><span class="dot"></span>' + (t.status === 'enabled' ? '已启用' : '已停用') + '</span></div><div class="panel-body">' +
          '<div class="desc-list">' +
            '<div class="desc-item"><div class="di-label">工具类型</div><div class="di-value">' + typeName[t.type] + '</div></div>' +
            '<div class="desc-item"><div class="di-label">请求方法 / 路径</div><div class="di-value mono">' + (t.method === '—' ? '—' : t.method + ' ' + CG.esc(t.url)) + '</div></div>' +
            '<div class="desc-item"><div class="di-label">创建者</div><div class="di-value">' + t.creator + '</div></div>' +
            '<div class="desc-item"><div class="di-label">最近更新</div><div class="di-value">' + t.updated + '</div></div>' +
          '</div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">参数定义</div><span class="tag">' + t.params.length + ' 个参数</span></div><div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>参数名</th><th>类型</th><th>说明</th><th>必填</th></tr></thead><tbody>' + paramRows + '</tbody></table></div></div></section>' +
        '<section class="panel" id="test"><div class="panel-head"><div class="panel-title">测试工具</div><span class="small muted">在测试环境执行一次真实调用</span></div><div class="panel-body">' +
          '<div class="field"><label>测试输入（JSON）</label><textarea class="textarea mono" rows="4" spellcheck="false">{\n  "' + t.params[0][0] + '": "' + (t.params[0][1] === 'number' ? '1' : '示例值') + '"\n}</textarea></div>' +
          '<div class="row mt-12"><button class="btn btn-primary" data-action="测试成功：耗时 ' + t.latency + ' ms">' + icon('play') + '运行测试</button><span class="small muted">测试调用会计入统计但不计费</span></div>' +
          '<div class="code-block mt-12"><div class="code-head"><span>response · 200 OK</span><span>' + t.latency + ' ms</span></div><pre>{\n  "success": true,\n  "output": { "result": "ok", "mock": true },\n  "latency_ms": ' + t.latency + '\n}</pre></div>' +
        '</div></section>' +
      '</div>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">Function Definition</div><button class="link-btn" data-action="已复制 Function Definition">' + icon('copy') + '复制</button></div><div class="panel-body"><div class="code-block is-dark"><div class="code-head"><span>function_definition</span><span>JSON Schema</span></div><pre>' + CG.esc(fnDef) + '</pre></div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">最近调用</div></div><div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>时间</th><th>Agent</th><th>结果</th><th class="num-cell">耗时</th></tr></thead><tbody>' + recent + '</tbody></table></div></div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'tools.html',
    title: t.name,
    crumb: ['工具管理', t.name],
    crumbLinks: ['tools.html', 'tools-detail.html?id=' + t.id],
    content: content,
    needPerms: ['tool:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
