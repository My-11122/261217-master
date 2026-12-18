/* 系统管理 · 告警规则 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const rules = CG.ALERTS;

  const names = ['Agent 错误率过高', '响应时间过长', 'Token 用量预警', '接口失败率过高'];
  const ops = ['>', '>', '≥', '>'];

  const active = rules.filter(function (r) { return r.status === 'active'; });
  const alertCards = active.map(function (r, i) {
    return '<div class="alert-item"><span class="alert-ico is-warn">' + icon('alert') + '</span>' +
      '<div class="grow"><div class="ai-msg">' + names[i] + '：' + r.metric + ' ' + r.op + ' ' + r.threshold + r.unit + '（持续 ' + r.duration + '）</div><div class="ai-meta">最近触发 ' + r.last + ' · 累计触发 ' + r.triggered + ' 次 · 通知：' + r.channel + '</div></div>' +
      '<div class="row" style="align-self:center"><button class="link-btn" data-action="已确认告警：' + names[i] + '">' + icon('check') + '确认</button><button class="btn btn-icon" title="查看详情" data-action="查看告警详情：' + names[i] + '">' + icon('eye') + '</button></div></div>';
  }).join('');

  const rows = rules.map(function (r, i) {
    const on = r.status === 'active';
    return '<tr>' +
      '<td><div class="cell-entity"><span class="mark">' + icon('bell') + '</span><div><div class="cell-title">' + names[i] + '</div><div class="cell-sub">指标：' + r.metric + '</div></div></div></td>' +
      '<td><span class="code-chip">' + r.metric + ' ' + r.op + ' ' + r.threshold + r.unit + '</span></td>' +
      '<td>' + r.duration + '</td>' +
      '<td>' + r.channel + '</td>' +
      '<td>' + (on ? '<span class="badge badge-success"><span class="dot"></span>启用</span>' : '<span class="badge badge-muted"><span class="dot"></span>已暂停</span>') + '</td>' +
      '<td class="num-cell">' + r.triggered + '</td>' +
      '<td class="small muted">' + (r.triggered ? r.last : '—') + '</td>' +
      '<td class="col-actions"><div class="actions">' +
        '<button class="btn btn-icon" title="编辑规则" data-action="打开编辑告警规则：' + names[i] + '">' + icon('edit') + '</button>' +
        (on ? '<button class="btn btn-icon" title="暂停" data-action="已暂停规则：' + names[i] + '" data-tone="warn">' + icon('pause') + '</button>'
            : '<button class="btn btn-icon" title="启用" data-action="已启用规则：' + names[i] + '">' + icon('play') + '</button>') +
        '<button class="btn btn-icon" title="删除" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '</button>' +
      '</div></td>' +
    '</tr>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>告警规则</h1><div class="page-sub">配置指标阈值与持续时长，触发后通过邮件、站内通知或 Webhook 提醒</div></div>' +
      '<div class="page-actions"><button class="btn btn-primary" data-action="打开「新建告警规则」弹窗（原型演示）">' + icon('plus') + '新建告警规则</button></div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="告警概览">' +
      '<div class="metric"><div class="metric-top"><span>启用规则</span><span class="m-ico">' + icon('bell') + '</span></div><div class="metric-value">' + active.length + '</div><div class="metric-foot"><span>共 ' + rules.length + ' 条规则</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>当前告警</span><span class="m-ico">' + icon('alert') + '</span></div><div class="metric-value">' + active.length + '</div><div class="metric-foot"><span class="trend-down">2 条待处理</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>今日触发</span><span class="m-ico">' + icon('zap') + '</span></div><div class="metric-value">5</div><div class="metric-foot"><span>最近 14:32</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>平均确认时长</span><span class="m-ico">' + icon('clock') + '</span></div><div class="metric-value">6.4<small>分钟</small></div><div class="metric-foot"><span class="trend-up">↓ 1.2 分钟</span></div></div>' +
    '</section>' +
    '<section class="panel"><div class="panel-head"><div class="panel-title">当前告警</div><span class="badge badge-warn"><span class="dot"></span>' + active.length + ' 条处理中</span></div><div class="alert-list">' + alertCards + '</div></section>' +
    '<section class="panel"><div class="panel-head"><div class="panel-title">告警规则列表</div><span class="small muted">规则按“指标 / 操作符 / 阈值 / 持续时长”判定</span></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>规则名称</th><th>触发条件</th><th>持续时长</th><th>通知渠道</th><th>状态</th><th class="num-cell">触发次数</th><th>最近触发</th><th class="col-actions">操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong>4</strong> 条规则</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({ active: 'system-alerts.html', title: '告警规则', crumb: ['系统管理', '告警规则'], crumbLinks: ['system-alerts.html', 'system-alerts.html'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
