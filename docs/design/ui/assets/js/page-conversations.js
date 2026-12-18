/* 对话日志列表 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const C = CG.CONVS;

  const statusMap = {
    completed: ['已完成', 'badge-success'],
    active: ['进行中', 'badge-info'],
    failed: ['失败', 'badge-warn']
  };

  const rows = C.map(function (c) {
    const st = statusMap[c.status];
    return '<tr data-status="' + c.status + '" data-agent="' + CG.esc(c.agent) + '">' +
      '<td class="mono small">' + c.started + '</td>' +
      '<td><div class="cell-title">' + CG.esc(c.agent) + '</div><div class="cell-sub">会话 #' + String(1000 + c.id) + '</div></td>' +
      '<td>' + c.user + '</td>' +
      '<td><span class="badge ' + st[1] + '"><span class="dot"></span>' + st[0] + '</span>' + (c.error ? '<div class="cell-sub" style="color:var(--amber-700)">' + CG.esc(c.error) + '</div>' : '') + '</td>' +
      '<td class="num-cell">' + c.turns + '</td>' +
      '<td class="num-cell">' + CG.fmt(c.tokens) + '</td>' +
      '<td class="num-cell">$' + c.cost.toFixed(4) + '</td>' +
      '<td class="num-cell">' + (c.dur ? c.dur + ' s' : '—') + '</td>' +
      '<td>' + (c.score ? CG.stars(c.score) : '<span class="faint">—</span>') + '</td>' +
      '<td><div class="row-wrap gap-4">' + c.tags.map(function (t) { return '<span class="tag">' + t + '</span>'; }).join('') + '</div></td>' +
      '<td class="col-actions"><div class="actions"><a class="link-btn" href="conversation-detail.html?id=' + c.id + '">' + icon('eye') + '查看</a><button class="btn btn-icon" title="导出" data-action="已导出会话 #' + String(1000 + c.id) + '">' + icon('download') + '</button></div></td>' +
    '</tr>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>对话日志</h1><div class="page-sub">查看 Agent 对话记录、多轮上下文与调用链路追踪</div></div>' +
      '<div class="page-actions"><button class="btn" data-action="已导出对话日志 CSV">' + icon('download') + '导出日志</button></div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="对话概览">' +
      '<div class="metric"><div class="metric-top"><span>今日会话</span><span class="m-ico">' + icon('message') + '</span></div><div class="metric-value">1,284</div><div class="metric-foot"><span class="trend-up">↑ 9.4%</span><span>较昨日</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>平均轮次</span><span class="m-ico">' + icon('chat') + '</span></div><div class="metric-value">5.2<small>轮</small></div><div class="metric-foot"><span>较昨日 +0.3</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>平均满意度</span><span class="m-ico">' + icon('star') + '</span></div><div class="metric-value">4.3<small>/ 5</small></div><div class="metric-foot"><span>8,765 条评价</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>失败会话</span><span class="m-ico">' + icon('alert') + '</span></div><div class="metric-value">12</div><div class="metric-foot"><span class="trend-down">↑ 3</span><span>较昨日</span></div></div>' +
    '</section>' +
    '<section class="panel">' +
      '<div class="panel-body" style="padding-bottom:12px">' +
        '<div class="toolbar" style="margin-bottom:10px">' +
          '<div class="toolbar-left"><label class="search">' + icon('search') + '<input type="search" id="convSearch" placeholder="搜索 Agent、用户或标签…" aria-label="搜索对话"></label><select class="select select-sm" id="convAgent" style="width:170px" aria-label="按 Agent 筛选"><option value="">全部 Agent</option><option>智能客服助手</option><option>技术支持专家</option><option>销售顾问</option><option>数据分析师</option><option>知识问答助手</option><option>翻译助手Agent</option></select><input class="input input-sm" type="date" value="2026-12-18" style="width:140px" aria-label="开始日期"></div>' +
          '<div class="toolbar-right"><span class="small muted">时间范围：近 2 天</span></div>' +
        '</div>' +
        '<div class="chips" id="convChips">' +
          '<button class="chip active" data-status="">全部<span class="count">8</span></button>' +
          '<button class="chip" data-status="completed">已完成<span class="count">6</span></button>' +
          '<button class="chip" data-status="active">进行中<span class="count">1</span></button>' +
          '<button class="chip" data-status="failed">失败<span class="count">1</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl" id="convTable"><thead><tr><th>开始时间</th><th>Agent / 会话</th><th>用户</th><th>状态</th><th class="num-cell">轮次</th><th class="num-cell">Tokens</th><th class="num-cell">费用</th><th class="num-cell">时长</th><th>满意度</th><th>标签</th><th class="col-actions">操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong>8</strong> 条 · 每页 10 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({ active: 'conversations.html', title: '对话日志', crumb: ['对话日志'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);

  const trs = Array.prototype.slice.call(document.querySelectorAll('#convTable tbody tr'));
  const q = document.getElementById('convSearch');
  const ag = document.getElementById('convAgent');
  let status = '';
  function apply() {
    const term = (q.value || '').trim().toLowerCase();
    trs.forEach(function (tr) {
      const okS = !status || tr.getAttribute('data-status') === status;
      const okA = !ag.value || tr.getAttribute('data-agent') === ag.value;
      const okQ = !term || tr.textContent.toLowerCase().indexOf(term) !== -1;
      tr.hidden = !(okS && okA && okQ);
    });
  }
  q.addEventListener('input', apply);
  ag.addEventListener('change', apply);
  document.getElementById('convChips').addEventListener('click', function (e) {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#convChips .chip').forEach(function (c) { c.classList.remove('active'); });
    chip.classList.add('active');
    status = chip.getAttribute('data-status');
    apply();
  });
})();
