/* 系统管理 · 权限管理 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };

  const order = ['agent', 'model', 'provider', 'prompt', 'knowledge', 'tool', 'user', 'role', 'permission'];
  const groups = {};
  let total = 0;
  order.forEach(function (res) {
    groups[res] = (CG.PERMS[res] || []).map(function (p, i) {
      total++;
      return { code: p[0], name: p[1], desc: p[2], id: total };
    });
  });

  const groupHtml = function (res) {
    const list = groups[res];
    const rows = list.map(function (p) {
      const resName = p.code.split(':')[0];
      return '<tr data-code="' + p.code + '" data-name="' + CG.esc(p.code + ' ' + p.name + ' ' + p.desc) + '" data-res="' + res + '">' +
        '<td class="num-cell" style="text-align:left;width:56px;color:var(--muted)">' + p.id + '</td>' +
        '<td>' + CG.permChip(p.code) + '</td>' +
        '<td><span class="strong">' + CG.esc(p.name) + '</span></td>' +
        '<td class="small muted">' + CG.esc(p.desc) + '</td>' +
        '<td><span class="tag tag-blue res-' + resName + '">' + CG.RES_LABEL[resName] + '</span></td>' +
        '<td class="col-actions"><div class="actions">' +
          (can('permission:update') ? '<button class="btn btn-icon" title="编辑" data-action="打开编辑权限：' + p.code + '">' + icon('edit') + '</button>' : '') +
          (can('permission:delete') ? '<button class="btn btn-icon" title="删除" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '</button>' : '') +
          (!can('permission:update') && !can('permission:delete') ? '<span class="small faint">仅查看</span>' : '') +
        '</div></td>' +
      '</tr>';
    }).join('');
    return '<tbody data-group="' + res + '">' +
      '<tr class="group-row"><td colspan="6" style="background:var(--surface-2);padding:8px 18px"><span class="strong">' + CG.RES_LABEL[res] + '</span> <span class="mono small muted">' + res + ':*</span> <span class="tag tag-blue" style="margin-left:6px">' + list.length + ' 个权限码</span></td></tr>' +
      rows + '</tbody>';
  };

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>权限管理</h1><div class="page-sub">统一维护 <span class="mono">资源:动作</span> 细粒度权限码目录，前端按钮与后端接口校验使用同一套权限码</div></div>' +
      '<div class="page-actions">' + (can('permission:create') ? '<button class="btn btn-primary" data-action="打开「创建权限」弹窗（原型演示）">' + icon('plus') + '创建权限</button>' : '') + '</div>' +
    '</div>' +
    '<section class="metric-rail" aria-label="权限目录概览">' +
      '<div class="metric"><div class="metric-top"><span>权限码总数</span><span class="m-ico">' + icon('key') + '</span></div><div class="metric-value">' + total + '</div><div class="metric-foot"><span>覆盖 9 个资源</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>业务模块</span><span class="m-ico">' + icon('box') + '</span></div><div class="metric-value">37</div><div class="metric-foot"><span>Agent / 模型 / 供应商 / Prompt / 知识库 / 工具</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>系统管理</span><span class="m-ico">' + icon('settings') + '</span></div><div class="metric-value">14</div><div class="metric-foot"><span>用户 / 角色 / 权限</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>接口映射</span><span class="m-ico">' + icon('link') + '</span></div><div class="metric-value">72</div><div class="metric-foot"><span>条需权限码校验的接口</span></div></div>' +
    '</section>' +
    '<section class="panel">' +
      '<div class="panel-body" style="padding-bottom:12px"><div class="toolbar" style="margin-bottom:10px">' +
        '<div class="toolbar-left"><label class="search">' + icon('search') + '<input type="search" id="permSearch" placeholder="搜索权限码、名称或描述…" aria-label="搜索权限"></label></div>' +
        '<div class="toolbar-right"><span class="small muted">格式规范：<span class="code-chip">^[a-z]+:[a-z]+$</span></span></div>' +
      '</div>' +
      '<div class="chips" id="resChips"><button class="chip active" data-res="">全部<span class="count">' + total + '</span></button>' +
        order.map(function (r) { return '<button class="chip" data-res="' + r + '">' + CG.RES_LABEL[r] + '<span class="count">' + groups[r].length + '</span></button>'; }).join('') +
      '</div></div>' +
      '<div class="table-wrap"><table class="tbl" id="permTable"><thead><tr><th style="width:56px">ID</th><th>权限码</th><th>名称</th><th>描述</th><th>资源</th><th class="col-actions">操作</th></tr></thead>' + order.map(groupHtml).join('') + '</table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong id="permTotal">' + total + '</strong> 个权限码 · 其中 <span class="code-chip">permission:read</span> 属于系统管理</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>' +
    '<section class="panel"><div class="panel-body"><div class="notice">' + icon('info') + '<div><strong>通配符说明：</strong>权限码匹配按 <span class="code-chip">精确匹配</span> → <span class="code-chip">资源:*</span> → <span class="code-chip">*</span> 的顺序判定；超级管理员（is_superuser）跳过权限码校验。通配符权限码可通过权限创建接口或初始化/测试数据构造。</div></div></div></section>';

  const res = CG.mount({ active: 'system-permissions.html', title: '权限管理', crumb: ['系统管理', '权限管理'], crumbLinks: ['system-permissions.html', 'system-permissions.html'], content: content, needPerms: ['permission:read'] });
  if (res.denied) return;
  CG.demoAction(res.root);

  const search = document.getElementById('permSearch');
  const table = document.getElementById('permTable');
  let resFilter = '';
  function apply() {
    const term = (search.value || '').trim().toLowerCase();
    let shown = 0;
    table.querySelectorAll('tbody').forEach(function (tb) {
      const g = tb.getAttribute('data-group');
      let groupShown = 0;
      tb.querySelectorAll('tr[data-code]').forEach(function (tr) {
        const okR = !resFilter || g === resFilter;
        const okQ = !term || tr.getAttribute('data-name').toLowerCase().indexOf(term) !== -1;
        const ok = okR && okQ;
        tr.hidden = !ok;
        if (ok) { shown++; groupShown++; }
      });
      const gr = tb.querySelector('.group-row');
      if (gr) gr.hidden = groupShown === 0;
      tb.hidden = groupShown === 0;
    });
    document.getElementById('permTotal').textContent = shown;
  }
  search.addEventListener('input', apply);
  document.getElementById('resChips').addEventListener('click', function (e) {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#resChips .chip').forEach(function (c) { c.classList.remove('active'); });
    chip.classList.add('active');
    resFilter = chip.getAttribute('data-res');
    apply();
  });
})();
