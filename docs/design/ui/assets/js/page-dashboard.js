/* 工作台 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const A = CG.AGENTS;
  const T = CG.TREND;

  const statusMap = {
    active: ['运行中', 'badge-success'],
    inactive: ['已停止', 'badge-muted'],
    error: ['异常', 'badge-warn'],
    draft: ['草稿', 'badge-info']
  };
  const typeMap = { conversation: '对话型', tool: '工具型', analysis: '分析型', creative: '创作型', workflow: '工作流型' };

  /* 当前演示角色的展示名（admin → 超级管理员），与顶栏角色切换保持一致 */
  const ROLE_TITLE = {
    admin: '超级管理员',
    operator: '运营人员',
    agent_reader: 'Agent 只读',
    provider_reader: '供应商只读',
    no_permission: '无权限用户'
  };
  const roleTitle = (function () {
    let key = 'admin';
    try { key = sessionStorage.getItem('cg_persona') || 'admin'; } catch (e) { /* ignore */ }
    return ROLE_TITLE[key] || ROLE_TITLE.admin;
  })();

  const metrics =
    '<section class="metric-rail" aria-label="今日核心指标">' +
      '<div class="metric">' +
        '<div class="metric-top"><span>今日调用量</span><span class="m-ico">' + icon('activity') + '</span></div>' +
        '<div class="metric-value">12,847</div>' +
        '<div class="metric-foot"><span class="trend-up">↑ 12.5%</span><span>较昨日</span>' + CG.spark([10234, 11456, 9876, 12345, 11234, 13456, 12847], '#1F6FEB') + '</div>' +
      '</div>' +
      '<div class="metric">' +
        '<div class="metric-top"><span>Token 消耗</span><span class="m-ico">' + icon('hash') + '</span></div>' +
        '<div class="metric-value">230.0<small>万</small></div>' +
        '<div class="metric-foot"><span class="trend-up">↑ 8.3%</span><span>较昨日</span>' + CG.spark([1.89, 2.1, 1.95, 2.25, 2.05, 2.4, 2.3], '#56B8F5') + '</div>' +
      '</div>' +
      '<div class="metric">' +
        '<div class="metric-top"><span>费用估算</span><span class="m-ico">' + icon('coins') + '</span></div>' +
        '<div class="metric-value"><small>¥</small>1,234.00</div>' +
        '<div class="metric-foot"><span class="trend-up">↑ 5.2%</span><span>较昨日</span>' + CG.spark([42, 52, 49, 35, 68, 57, 42], '#0E9F8A') + '</div>' +
      '</div>' +
      '<div class="metric">' +
        '<div class="metric-top"><span>活跃 Agent</span><span class="m-ico">' + icon('bot') + '</span></div>' +
        '<div class="metric-value">8<small>/ 12</small></div>' +
        '<div class="metric-foot"><span class="trend-flat">— 0</span><span>较昨日</span>' + CG.spark([7, 8, 8, 7, 8, 8, 8], '#1F6FEB') + '</div>' +
      '</div>' +
    '</section>';

  const canCreate = CG.hasPerm('agent:create', CG.getPersona());

  const agentRows = A.slice(0, 6).map(function (a) {
    const st = statusMap[a.status];
    return '<tr>' +
      '<td><div class="cell-entity"><span class="mark">' + CG.initial(a.name) + '</span><div><div class="cell-title"><a class="link" href="agent-detail.html?id=' + a.id + '">' + CG.esc(a.name) + '</a></div><div class="cell-sub truncate">' + CG.esc(a.desc) + '</div></div></div></td>' +
      '<td>' + typeMap[a.type] + '</td>' +
      '<td><span class="badge ' + st[1] + '"><span class="dot"></span>' + st[0] + '</span></td>' +
      '<td class="num-cell">' + (a.success ? a.success + '%' : '—') + '</td>' +
      '<td class="num-cell">' + CG.fmt(a.calls) + '</td>' +
      '<td><span class="tag tag-blue mono">' + a.version + '</span></td>' +
    '</tr>';
  }).join('');

  const alerts = CG.DASH_ALERTS.map(function (x) {
    const ico = x.level === 'warn' ? 'alert' : (x.level === 'ok' ? 'circleCheck' : 'info');
    const cls = x.level === 'warn' ? 'is-warn' : (x.level === 'ok' ? 'is-ok' : 'is-info');
    return '<div class="alert-item"><span class="alert-ico ' + cls + '">' + icon(ico) + '</span><div><div class="ai-msg">' + CG.esc(x.msg) + '</div><div class="ai-meta">' + CG.esc(x.meta) + '</div></div></div>';
  }).join('');

  const usage = CG.USAGE.map(function (u) {
    return '<div class="usage-item"><div class="usage-top"><span>' + u.name + '</span><span class="u-val">' + u.used + ' / ' + u.total + '</span></div>' +
      '<div class="progress-row"><div class="progress' + (u.pct >= 75 ? ' is-amber' : '') + '"><i style="width:' + u.pct + '%"></i></div><span class="pct">' + u.pct + '%</span></div></div>';
  }).join('');

  const ranking = [
    ['智能客服Agent', 12847, 98.5, 1.2],
    ['代码审查Agent', 8234, 97.1, 3.5],
    ['数据分析Agent', 5632, 95.2, 5.8],
    ['翻译助手Agent', 4521, 99.1, 0.8],
    ['内容生成Agent', 3876, 92.8, 2.1]
  ];
  const maxCalls = ranking[0][1];
  const rankRows = ranking.map(function (r, i) {
    return '<tr><td class="num-cell" style="text-align:left;color:var(--muted)">' + (i + 1) + '</td>' +
      '<td><span class="cell-title">' + r[0] + '</span></td>' +
      '<td><div class="score-cell"><div class="progress"><i style="width:' + Math.round(r[1] / maxCalls * 100) + '%"></i></div><span class="val">' + CG.fmt(r[1]) + '</span></div></td>' +
      '<td class="num-cell">' + r[2] + '%</td><td class="num-cell">' + r[3] + 's</td></tr>';
  }).join('');

  const quick = [
    ['agents-create.html', 'bot', '创建 Agent', '对话 / 工具 / 分析型', 'agent:create'],
    ['knowledge-create.html', 'database', '新建知识库', '上传文档并建立检索', 'knowledge:create'],
    ['prompts-create.html', 'fileText', '新建 Prompt', '模板、变量与版本发布', 'prompt:create'],
    ['tools-create.html', 'wrench', '注册工具', 'HTTP API / 自定义函数', 'tool:create']
  ].filter(function (q) { return CG.hasPerm(q[4], CG.getPersona()); }).map(function (q) {
    return '<a class="quick" href="' + q[0] + '"><span class="q-ico">' + icon(q[1]) + '</span><span><span class="q-title">' + q[2] + '</span><br><span class="q-desc">' + q[3] + '</span></span></a>';
  }).join('');

  const content =
    '<div class="welcome-bar">' +
      '<div><h1>欢迎回来，' + CG.esc(roleTitle) + '</h1><div class="wb-sub">今天是 2026-12-18 周五，平台运行平稳，共有 8 个 Agent 正在运行。</div></div>' +
      '<div class="wb-meta">' +
        '<span class="badge badge-success"><span class="dot"></span>服务正常</span>' +
        '<span class="badge badge-info">' + icon('shield') + CG.esc(roleTitle) + '</span>' +
        (canCreate ? '<a class="btn btn-primary btn-sm" href="agents-create.html">' + icon('plus') + '创建 Agent</a>' : '') +
      '</div>' +
    '</div>' +
    metrics +
    '<section class="panel"><div class="panel-head"><div class="panel-title">调用量趋势（近 7 天）</div><div class="row-wrap"><span class="tag">每日调用次数</span><span class="tag tag-blue">峰值 13,456（12-17）</span></div></div>' +
      '<div class="panel-body">' + CG.lineChart(T.map(function (t) { return t.date; }), [{ color: '#1F6FEB', values: T.map(function (t) { return t.calls; }) }], { w: 1160, h: 250, aria: '近7天调用量趋势' }) + '</div></section>' +
    '<div class="grid-3">' +
      '<section class="panel">' +
        '<div class="panel-head"><div class="panel-title">最近告警</div><a class="link-btn" href="system-alerts.html">告警规则' + icon('arrowRight') + '</a></div>' +
        '<div class="alert-list">' + alerts + '</div>' +
      '</section>' +
      '<section class="panel">' +
        '<div class="panel-head"><div class="panel-title">资源使用</div><a class="link-btn" href="settings.html">配额设置' + icon('arrowRight') + '</a></div>' +
        '<div class="panel-body" style="padding-top:8px;padding-bottom:10px">' + usage + '</div>' +
      '</section>' +
      '<section class="panel">' +
        '<div class="panel-head"><div class="panel-title">Agent 调用排行</div><span class="tag">7 天</span></div>' +
        '<div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>#</th><th>Agent</th><th>调用量</th><th class="num-cell">成功率</th><th class="num-cell">耗时</th></tr></thead><tbody>' + rankRows + '</tbody></table></div></div>' +
      '</section>' +
    '</div>' +
    '<div class="grid-main-side">' +
      '<section class="panel">' +
        '<div class="panel-head"><div class="panel-title">Agent 概览</div><a class="link-btn" href="agents.html">全部 Agent' + icon('arrowRight') + '</a></div>' +
        '<div class="panel-body flush"><div class="table-wrap"><table class="tbl"><thead><tr><th>名称</th><th>类型</th><th>状态</th><th class="num-cell">成功率</th><th class="num-cell">7日调用</th><th>版本</th></tr></thead><tbody>' + agentRows + '</tbody></table></div></div>' +
      '</section>' +
      (quick ? '<section class="panel">' +
        '<div class="panel-head no-line"><div class="panel-title">快捷创建</div><span class="small muted">仅显示当前角色有权限的入口</span></div>' +
        '<div class="panel-body" style="padding-top:6px"><div class="quick-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">' + quick + '</div></div>' +
      '</section>' : '') +
    '</div>';

  CG.mount({ active: 'index.html', title: "工作台", content: content });
})();
