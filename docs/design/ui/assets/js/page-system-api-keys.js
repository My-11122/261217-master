/* 系统管理 · API 密钥 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const keys = CG.API_KEYS;

  const rows = keys.map(function (k) {
    const active = k.status === 'active';
    return '<tr>' +
      '<td><div class="cell-entity"><span class="mark">' + icon('key') + '</span><div><div class="cell-title">' + CG.esc(k.name) + '</div><div class="cell-sub">创建于 2026-01-15</div></div></div></td>' +
      '<td><span class="key-mask">' + CG.esc(k.key) + '</span> <button class="btn btn-icon" title="复制密钥" data-action="已复制密钥到剪贴板">' + icon('copy') + '</button></td>' +
      '<td><span class="mono small">' + CG.esc(k.scopes) + '</span></td>' +
      '<td>' + (active ? '<span class="badge badge-success"><span class="dot"></span>启用</span>' : '<span class="badge badge-warn"><span class="dot"></span>已过期</span>') + '</td>' +
      '<td class="num-cell">' + CG.fmt(k.limit) + ' / 分钟</td>' +
      '<td class="num-cell">' + CG.fmt(k.calls) + '</td>' +
      '<td class="small muted">' + k.last + '</td>' +
      '<td class="small muted">' + k.expires + '</td>' +
      '<td class="col-actions"><div class="actions">' +
        (active ? '<button class="btn btn-icon" title="禁用" data-action="已禁用密钥 ' + CG.esc(k.name) + '" data-tone="warn">' + icon('toggleLeft') + '</button>' : '') +
        '<button class="btn btn-icon" title="删除" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '</button>' +
      '</div></td>' +
    '</tr>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>API 密钥</h1><div class="page-sub">以密钥方式访问平台开放能力，可限定权限范围、速率限制与有效期</div></div>' +
      '<div class="page-actions"><button class="btn btn-primary" data-action="打开「创建 API 密钥」弹窗（原型演示）">' + icon('plus') + '创建 API 密钥</button></div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="密钥概览">' +
      '<div class="metric"><div class="metric-top"><span>密钥总数</span><span class="m-ico">' + icon('key') + '</span></div><div class="metric-value">4</div><div class="metric-foot"><span>3 个启用 · 1 个已过期</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>本月调用</span><span class="m-ico">' + icon('activity') + '</span></div><div class="metric-value">78,302</div><div class="metric-foot"><span class="trend-up">↑ 14.2%</span><span>较上月</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>最高速率限制</span><span class="m-ico">' + icon('gauge') + '</span></div><div class="metric-value">1,000<small>/ 分钟</small></div><div class="metric-foot"><span>生产环境密钥</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>最近使用</span><span class="m-ico">' + icon('clock') + '</span></div><div class="metric-value" style="font-size:19px">2026-12-18 10:30</div><div class="metric-foot"><span>生产环境密钥</span></div></div>' +
    '</section>' +
    '<section class="panel"><div class="panel-head"><div class="panel-title">密钥列表</div><span class="small muted">密钥仅展示掩码，完整明文只在创建时显示一次</span></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>名称</th><th>密钥</th><th>权限范围</th><th>状态</th><th class="num-cell">速率限制</th><th class="num-cell">调用次数</th><th>最近使用</th><th>过期时间</th><th class="col-actions">操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong>4</strong> 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>' +
    '<section class="panel"><div class="panel-body"><div class="notice is-warn">' + icon('alert') + '<div><strong>安全提示：</strong>请勿将 API 密钥提交到代码仓库或前端代码中；建议为不同环境创建独立密钥，并设置最小权限范围与合理的速率限制。</div></div></div></section>';

  const res = CG.mount({ active: 'system-api-keys.html', title: 'API 密钥', crumb: ['系统管理', 'API密钥'], crumbLinks: ['system-api-keys.html', 'system-api-keys.html'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
