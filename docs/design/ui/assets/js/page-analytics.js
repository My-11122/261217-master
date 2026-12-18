/* 数据统计（包含用量 / 费用 / 效果评估三个标签页） */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const A = CG.ANALYTICS;
  const T = CG.TREND;
  const params = CG.q();
  const tab = params.get('tab') || 'usage';

  /* ---------------- 用量统计 ---------------- */
  function usageHtml() {
    const maxCalls = A.byAgent[0][1];
    const agentRows = A.byAgent.map(function (r) {
      return '<tr><td><span class="cell-title">' + r[0] + '</span></td>' +
        '<td><div class="score-cell"><div class="progress"><i style="width:' + Math.round(r[1] / maxCalls * 100) + '%"></i></div><span class="val">' + CG.fmt(r[1]) + '</span></div></td>' +
        '<td class="num-cell">' + CG.fmtCompact(r[2]) + '</td><td class="num-cell">$' + r[3].toFixed(2) + '</td><td class="num-cell">' + r[4] + '%</td></tr>';
    }).join('');
    const modelRows = A.byModel.map(function (r) {
      return '<tr><td><span class="cell-title">' + r[0] + '</span></td><td class="num-cell">' + CG.fmt(r[1]) + '</td><td class="num-cell">' + CG.fmtCompact(r[2]) + '</td><td class="num-cell">$' + r[3].toFixed(2) + '</td><td class="num-cell">' + r[4] + ' s</td></tr>';
    }).join('');
    return '<section class="metric-rail" aria-label="用量概览">' +
        '<div class="metric"><div class="metric-top"><span>总调用次数</span><span class="m-ico">' + icon('activity') + '</span></div><div class="metric-value">' + CG.fmt(A.overview.calls) + '</div><div class="metric-foot"><span class="trend-up">↑ 11.8%</span><span>较上月</span></div></div>' +
        '<div class="metric"><div class="metric-top"><span>总 Token 消耗</span><span class="m-ico">' + icon('hash') + '</span></div><div class="metric-value">45.68<small>百万</small></div><div class="metric-foot"><span class="trend-up">↑ 8.6%</span><span>较上月</span></div></div>' +
        '<div class="metric"><div class="metric-top"><span>平均响应时间</span><span class="m-ico">' + icon('clock') + '</span></div><div class="metric-value">1.2<small>s</small></div><div class="metric-foot"><span class="trend-up">↓ 0.1s</span><span>较上月</span></div></div>' +
        '<div class="metric"><div class="metric-top"><span>成功率</span><span class="m-ico">' + icon('circleCheck') + '</span></div><div class="metric-value">98.5<small>%</small></div><div class="metric-foot"><span class="trend-up">↑ 0.4%</span><span>较上月</span></div></div>' +
      '</section>' +
      '<div class="grid-main-side">' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">调用量趋势（近 7 天）</div><div class="seg" role="group" aria-label="时间维度"><button class="active">日</button><button>周</button><button>月</button></div></div>' +
          '<div class="panel-body">' + CG.lineChart(T.map(function (t) { return t.date; }), [{ color: '#1F6FEB', values: T.map(function (t) { return t.calls; }) }], { w: 680, h: 250, aria: '调用量趋势' }) + '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">模型调用占比</div><span class="tag">近 30 天</span></div><div class="panel-body">' +
          CG.donut([['GPT-4', 56789, '#1F6FEB'], ['GPT-3.5 Turbo', 45678, '#56B8F5'], ['Claude 3 Opus', 23456, '#A9C9F5']], '45%', 'GPT-4 占比') +
          '<div class="chart-legend mt-12" style="justify-content:center"><span class="lg"><i class="sw"></i>GPT-4 45%</span><span class="lg"><i class="sw is-sky"></i>GPT-3.5 36%</span><span class="lg"><i class="sw is-pale"></i>Claude 3 Opus 19%</span></div>' +
        '</div></section>' +
      '</div>' +
      '<div class="grid-2">' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">按 Agent 用量</div></div><div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>Agent</th><th>调用量</th><th class="num-cell">Tokens</th><th class="num-cell">费用</th><th class="num-cell">成功率</th></tr></thead><tbody>' + agentRows + '</tbody></table></div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">按模型用量</div></div><div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>模型</th><th class="num-cell">调用量</th><th class="num-cell">Tokens</th><th class="num-cell">费用</th><th class="num-cell">平均响应</th></tr></thead><tbody>' + modelRows + '</tbody></table></div></div></section>' +
      '</div>';
  }

  /* ---------------- 费用分析 ---------------- */
  function costHtml() {
    const C = A.cost;
    const daily = A.costDaily;
    const modelRows = A.costByModel.map(function (r) {
      return '<tr><td><span class="cell-title">' + r[0] + '</span></td><td class="num-cell">$' + r[1].toFixed(2) + '</td><td class="num-cell">' + r[3].toLocaleString('en-US') + '</td>' +
        '<td style="width:150px"><div class="progress-row"><div class="progress"><i style="width:' + Math.min(100, r[2]) + '%"></i></div><span class="pct">' + r[2] + '%</span></div></td></tr>';
    }).join('');
    const agentRows = A.costByAgent.map(function (r) {
      return '<tr><td><span class="cell-title">' + r[0] + '</span></td><td class="num-cell">$' + r[1].toFixed(2) + '</td><td style="width:150px"><div class="progress-row"><div class="progress is-teal"><i style="width:' + Math.min(100, r[2]) + '%"></i></div><span class="pct">' + r[2] + '%</span></div></td></tr>';
    }).join('');
    const toolRows = A.costByTool.map(function (r) {
      return '<tr><td><span class="cell-title">' + r[0] + '</span></td><td class="num-cell">$' + r[1].toFixed(2) + '</td><td class="num-cell">' + CG.fmt(r[2]) + '</td><td class="num-cell">$' + (r[1] * 1000 / r[2]).toFixed(3) + '</td></tr>';
    }).join('');
    return '<section class="metric-rail" aria-label="费用概览">' +
        '<div class="metric"><div class="metric-top"><span>本月总费用</span><span class="m-ico">' + icon('coins') + '</span></div><div class="metric-value"><small>$</small>' + CG.fmt(C.overview.total) + '</div><div class="metric-foot"><span class="trend-up">↑ ' + C.change + '%</span><span>较上月</span></div></div>' +
        '<div class="metric"><div class="metric-top"><span>模型调用费用</span><span class="m-ico">' + icon('cpu') + '</span></div><div class="metric-value"><small>$</small>' + C.overview.model + '</div><div class="metric-foot"><span>占比 ' + Math.round(C.overview.model / C.overview.total * 100) + '%</span></div></div>' +
        '<div class="metric"><div class="metric-top"><span>工具与存储</span><span class="m-ico">' + icon('wrench') + '</span></div><div class="metric-value"><small>$</small>' + (C.overview.tool + C.overview.storage + C.overview.other).toFixed(2) + '</div><div class="metric-foot"><span>工具 ' + C.overview.tool + ' · 存储 ' + C.overview.storage + '</span></div></div>' +
        '<div class="metric"><div class="metric-top"><span>下月预测</span><span class="m-ico">' + icon('trendingUp') + '</span></div><div class="metric-value"><small>$</small>' + CG.fmt(C.forecast) + '</div><div class="metric-foot"><span class="trend-down">↑ ' + ((C.forecast / C.overview.total - 1) * 100).toFixed(1) + '%</span><span>环比预测</span></div></div>' +
      '</section>' +
      '<div class="grid-main-side">' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">每日费用趋势</div><div class="chart-legend"><span class="lg"><i class="sw"></i>模型</span><span class="lg"><i class="sw is-sky"></i>工具</span><span class="lg"><i class="sw is-teal"></i>存储</span></div></div>' +
          '<div class="panel-body">' + CG.lineChart(daily.map(function (d) { return d[0]; }), [
            { color: '#1F6FEB', values: daily.map(function (d) { return d[2]; }) },
            { color: '#56B8F5', values: daily.map(function (d) { return d[3]; }), area: false },
            { color: '#0E9F8A', values: daily.map(function (d) { return d[4]; }), area: false }
          ], { w: 680, h: 250, tickFmt: function (v) { return '$' + v.toFixed(0); }, aria: '每日费用趋势' }) + '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">费用构成</div><span class="tag">本月</span></div><div class="panel-body">' +
          CG.donut([['模型', C.overview.model, '#1F6FEB'], ['工具', C.overview.tool, '#56B8F5'], ['存储', C.overview.storage, '#A9C9F5'], ['其他', C.overview.other, '#DCE8F6']], '$' + C.overview.total.toFixed(0), '总费用') +
          '<div class="chart-legend mt-12" style="justify-content:center"><span class="lg"><i class="sw"></i>模型 80%</span><span class="lg"><i class="sw is-sky"></i>工具 10%</span><span class="lg"><i class="sw is-pale"></i>存储 8%</span></div>' +
        '</div></section>' +
      '</div>' +
      '<div class="grid-2">' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">按模型费用</div></div><div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>模型</th><th class="num-cell">费用</th><th class="num-cell">调用量</th><th>占比</th></tr></thead><tbody>' + modelRows + '</tbody></table></div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">按 Agent 费用</div></div><div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>Agent</th><th class="num-cell">费用</th><th>占比</th></tr></thead><tbody>' + agentRows + '</tbody></table></div></div></section>' +
      '</div>' +
      '<section class="panel"><div class="panel-head"><div class="panel-title">按工具费用</div><a class="link-btn" href="tools.html">工具管理' + icon('arrowRight') + '</a></div><div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>工具</th><th class="num-cell">费用</th><th class="num-cell">调用量</th><th class="num-cell">单次成本</th></tr></thead><tbody>' + toolRows + '</tbody></table></div></div></section>';
  }

  /* ---------------- 效果评估 ---------------- */
  function evalHtml() {
    const E = A.eval;
    const total = E.dist.reduce(function (a, b) { return a + b[1]; }, 0);
    const distBars = E.dist.map(function (d, i) {
      const pct = Math.round(d[1] / total * 100);
      return '<div class="usage-item"><div class="usage-top"><span>' + d[0] + '</span><span class="u-val">' + CG.fmt(d[1]) + ' 条 · ' + pct + '%</span></div>' +
        '<div class="progress-row"><div class="progress' + (i >= 3 ? ' is-amber' : '') + '"><i style="width:' + pct + '%"></i></div></div></div>';
    }).join('');
    const agentRows = A.evalByAgent.map(function (r) {
      return '<tr><td><span class="cell-title">' + r[0] + '</span></td><td>' + CG.stars(Math.round(r[1])) + ' <span class="num">' + r[1] + '</span></td><td class="num-cell">' + CG.fmt(r[2]) + '</td>' +
        '<td style="width:170px"><div class="progress-row"><div class="progress is-teal"><i style="width:' + r[3] + '%"></i></div><span class="pct">' + r[3] + '%</span></div></td></tr>';
    }).join('');
    const issueRows = A.issues.map(function (r) {
      return '<tr><td><span class="cell-title">' + r[0] + '</span></td><td class="num-cell">' + r[1] + '</td>' +
        '<td style="width:180px"><div class="progress-row"><div class="progress is-amber"><i style="width:' + Math.round(r[2] / 26.7 * 100) + '%"></i></div><span class="pct">' + r[2] + '%</span></div></td></tr>';
    }).join('');
    return '<section class="metric-rail" aria-label="评估概览">' +
        '<div class="metric"><div class="metric-top"><span>平均满意度</span><span class="m-ico">' + icon('star') + '</span></div><div class="metric-value">' + E.avg + '<small>/ 5</small></div><div class="metric-foot"><span class="trend-up">↑ 0.2</span><span>较上月</span></div></div>' +
        '<div class="metric"><div class="metric-top"><span>评价总数</span><span class="m-ico">' + icon('message') + '</span></div><div class="metric-value">' + CG.fmt(E.total) + '</div><div class="metric-foot"><span>评价覆盖率 86%</span></div></div>' +
        '<div class="metric"><div class="metric-top"><span>好评率</span><span class="m-ico">' + icon('thumbsUp') + '</span></div><div class="metric-value">' + E.positive + '<small>%</small></div><div class="metric-foot"><span class="trend-up">↑ 1.8%</span><span>较上月</span></div></div>' +
        '<div class="metric"><div class="metric-top"><span>差评率</span><span class="m-ico">' + icon('alert') + '</span></div><div class="metric-value">' + E.negative + '<small>%</small></div><div class="metric-foot"><span class="trend-up">↓ 0.6%</span><span>较上月</span></div></div>' +
      '</section>' +
      '<div class="grid-main-side">' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">满意度趋势（近 7 天）</div><span class="tag">满分 5.0</span></div>' +
          '<div class="panel-body">' + CG.lineChart(['12-12', '12-13', '12-14', '12-15', '12-16', '12-17', '12-18'], [{ color: '#1F6FEB', values: [4.2, 4.4, 4.3, 4.5, 4.1, 4.3, 4.4] }], { w: 680, h: 250, min: 3.5, round: 0.5, tickFmt: function (v) { return v.toFixed(1); }, aria: '满意度趋势' }) + '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">评分分布</div><span class="tag">8,765 条</span></div><div class="panel-body" style="padding-top:8px">' + distBars + '</div></section>' +
      '</div>' +
      '<div class="grid-2">' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">按 Agent 评估</div></div><div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>Agent</th><th>平均评分</th><th class="num-cell">评价数</th><th>好评率</th></tr></thead><tbody>' + agentRows + '</tbody></table></div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">主要问题分布</div><a class="link-btn" href="conversations.html">查看差评会话' + icon('arrowRight') + '</a></div><div class="panel-body flush"><div class="table-wrap"><table class="tbl tbl-compact"><thead><tr><th>问题类型</th><th class="num-cell">数量</th><th>占比</th></tr></thead><tbody>' + issueRows + '</tbody></table></div></div></section>' +
      '</div>';
  }

  const body = tab === 'costs' ? costHtml() : (tab === 'evaluation' ? evalHtml() : usageHtml());
  const titles = { usage: '用量统计', costs: '费用分析', evaluation: '效果评估' };

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>数据统计 · ' + titles[tab] + '</h1><div class="page-sub">统计周期 2026-12-01 至 2026-12-18 · 数据每日 02:00 汇总</div></div>' +
      '<div class="page-actions"><select class="select select-sm" style="width:130px" aria-label="统计周期"><option>本月</option><option>近 7 天</option><option>近 30 天</option></select><button class="btn btn-sm" data-action="报表已导出（Excel）">' + icon('download') + '导出报表</button></div>' +
    '</div>' +
    '<nav class="tabs" aria-label="数据统计分区">' +
      '<a class="tab' + (tab === 'usage' ? ' active' : '') + '" href="analytics.html">用量统计</a>' +
      '<a class="tab' + (tab === 'costs' ? ' active' : '') + '" href="analytics.html?tab=costs">费用分析</a>' +
      '<a class="tab' + (tab === 'evaluation' ? ' active' : '') + '" href="analytics.html?tab=evaluation">效果评估</a>' +
    '</nav>' + body;

  const res = CG.mount({ active: 'analytics.html', title: '数据统计', crumb: ['数据统计', titles[tab]], crumbLinks: ['analytics.html', 'analytics.html'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
