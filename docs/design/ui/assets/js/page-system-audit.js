/* 系统管理 · 审计日志 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const logs = CG.AUDIT;

  const rows = logs.map(function (l) {
    return '<tr data-status="' + l.status + '" data-action="' + CG.esc(l.action) + '" data-name="' + CG.esc(l.user + ' ' + l.action + ' ' + l.target + ' ' + l.ip) + '">' +
      '<td class="mono small">' + l.at + '</td>' +
      '<td><div class="cell-entity"><span class="avatar avatar-sm">' + CG.initial(l.user) + '</span><span class="cell-title">' + CG.esc(l.user) + '</span></div></td>' +
      '<td><span class="code-chip">' + CG.esc(l.action) + '</span></td>' +
      '<td>' + CG.esc(l.target) + '</td>' +
      '<td class="mono small">' + l.ip + '</td>' +
      '<td>' + (l.status === 'success' ? '<span class="badge badge-success"><span class="dot"></span>成功</span>' : '<span class="badge badge-warn"><span class="dot"></span>失败</span>') + '</td>' +
      '<td class="col-actions"><button class="btn btn-icon" title="查看详情" data-action="查看审计详情：' + CG.esc(l.action) + ' · ' + CG.esc(l.target) + '">' + icon('eye') + '</button></td>' +
    '</tr>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>审计日志</h1><div class="page-sub">记录登录、配置变更与权限调整等关键操作，审计日志保留 180 天</div></div>' +
      '<div class="page-actions"><button class="btn" data-action="已导出审计日志 CSV">' + icon('download') + '导出日志</button></div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="审计概览">' +
      '<div class="metric"><div class="metric-top"><span>今日操作</span><span class="m-ico">' + icon('scroll') + '</span></div><div class="metric-value">142</div><div class="metric-foot"><span class="trend-up">↑ 8</span><span>较昨日</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>失败操作</span><span class="m-ico">' + icon('alert') + '</span></div><div class="metric-value">3</div><div class="metric-foot"><span>其中 2 次为登录失败</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>活跃操作人</span><span class="m-ico">' + icon('users') + '</span></div><div class="metric-value">5</div><div class="metric-foot"><span>近 24 小时</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>日志保留</span><span class="m-ico">' + icon('hourglass') + '</span></div><div class="metric-value">180<small>天</small></div><div class="metric-foot"><span>到期自动归档</span></div></div>' +
    '</section>' +
    '<section class="panel">' +
      '<div class="panel-body" style="padding-bottom:12px">' +
        '<div class="toolbar" style="margin-bottom:10px">' +
          '<div class="toolbar-left"><label class="search">' + icon('search') + '<input type="search" id="auditSearch" placeholder="搜索用户、操作、目标或 IP…" aria-label="搜索审计日志"></label><select class="select select-sm" id="auditAction" style="width:160px" aria-label="按操作类型筛选"><option value="">全部操作类型</option><option value="agent.create">agent.create</option><option value="agent.delete">agent.delete</option><option value="knowledge.upload">knowledge.upload</option><option value="user.login">user.login</option><option value="role.assign">role.assign</option><option value="apikey.create">apikey.create</option><option value="tool.update">tool.update</option></select><input class="input input-sm" type="date" value="2026-12-18" style="width:140px" aria-label="日期"></div>' +
          '<div class="toolbar-right"><span class="small muted">共 142 条 · 展示最近 8 条</span></div>' +
        '</div>' +
        '<div class="chips" id="auditChips"><button class="chip active" data-status="">全部<span class="count">8</span></button><button class="chip" data-status="success">成功<span class="count">7</span></button><button class="chip" data-status="failed">失败<span class="count">1</span></button></div>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl" id="auditTable"><thead><tr><th>时间</th><th>用户</th><th>操作</th><th>目标</th><th>IP</th><th>状态</th><th class="col-actions">详情</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong id="auditTotal">8</strong> 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn">2</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({ active: 'system-audit.html', title: '审计日志', crumb: ['系统管理', '审计日志'], crumbLinks: ['system-audit.html', 'system-audit.html'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);

  const trs = Array.prototype.slice.call(document.querySelectorAll('#auditTable tbody tr'));
  const q = document.getElementById('auditSearch');
  const act = document.getElementById('auditAction');
  let status = '';
  function apply() {
    const term = (q.value || '').trim().toLowerCase();
    let n = 0;
    trs.forEach(function (tr) {
      const okS = !status || tr.getAttribute('data-status') === status;
      const okA = !act.value || tr.getAttribute('data-action') === act.value;
      const okQ = !term || tr.getAttribute('data-name').toLowerCase().indexOf(term) !== -1;
      const ok = okS && okA && okQ;
      tr.hidden = !ok;
      if (ok) n++;
    });
    document.getElementById('auditTotal').textContent = n;
  }
  q.addEventListener('input', apply);
  act.addEventListener('change', apply);
  document.getElementById('auditChips').addEventListener('click', function (e) {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#auditChips .chip').forEach(function (c) { c.classList.remove('active'); });
    chip.classList.add('active');
    status = chip.getAttribute('data-status');
    apply();
  });
})();
