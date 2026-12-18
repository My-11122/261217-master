/* 系统管理 · 角色管理 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const totalPerms = CG.ALL_CODES.length;
  const canAssign = can('role:assign') && can('permission:read');

  const cards = CG.ROLES.map(function (r) {
    const pct = Math.round(r.codes.length / totalPerms * 100);
    const acts =
      '<div class="actions">' +
        (can('role:update') ? '<button class="btn btn-icon" title="编辑角色" data-action="打开编辑角色：' + CG.esc(r.name) + '">' + icon('edit') + '</button>' : '') +
        (canAssign ? '<button class="link-btn" data-action="打开「分配权限」弹窗：' + CG.esc(r.code) + '（已选 ' + r.codes.length + '/' + totalPerms + '）">' + icon('shield') + '分配权限</button>' : '') +
        (can('role:delete') && !r.sys ? '<button class="btn btn-icon" title="删除角色" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '</button>' : '') +
      '</div>';
    return '<article class="card role-card">' +
      '<div class="card-head">' +
        '<span class="mark mark-deep">' + icon('shield') + '</span>' +
        '<div class="grow"><div class="card-title">' + CG.esc(r.name) + ' <span class="mono faint small">' + CG.esc(r.code) + '</span>' + (r.sys ? ' <span class="badge badge-info">系统预置</span>' : '') + '</div><div class="card-sub">' + CG.esc(r.description) + '</div></div>' +
      '</div>' +
      '<div class="card-body">' +
        '<div class="row-between mb-8"><span class="small muted">权限覆盖</span><span class="strong num">' + r.codes.length + ' / ' + totalPerms + '</span></div>' +
        '<div class="progress"><i style="width:' + pct + '%"></i></div>' +
        '<div class="row-wrap gap-4 mt-12">' + r.codes.slice(0, 4).map(function (c) { return CG.permChip(c); }).join('') + (r.codes.length > 4 ? '<span class="tag">+' + (r.codes.length - 4) + '</span>' : '') + '</div>' +
      '</div>' +
      '<div class="card-foot"><span class="small muted">' + r.users + ' 个用户使用</span>' + acts + '</div>' +
    '</article>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>角色管理</h1><div class="page-sub">角色是一组权限码的集合；用户通过角色获得权限，多角色权限取并集' + (canAssign ? '' : ' · 当前角色缺少 role:assign 或 permission:read，无法分配权限') + '</div></div>' +
      '<div class="page-actions">' + (can('role:create') ? '<button class="btn btn-primary" data-action="打开「创建角色」弹窗（原型演示）">' + icon('plus') + '创建角色</button>' : '') + '</div>' +
    '</div>' +
    '<div class="notice mb-16">' + icon('info') + '<div><strong>默认授权：</strong>管理员（admin）拥有全部 ' + totalPerms + ' 个权限码；运营人员（operator）拥有业务模块全部权限（37 个）加只读的系统管理权限（user:read、role:read、permission:read），共 <strong>' + CG.OPERATOR_CODES.length + '</strong> 个。</div></div>' +
    '<div class="grid-2">' + cards + '</div>';

  const res = CG.mount({ active: 'system-roles.html', title: '角色管理', crumb: ['系统管理', '角色管理'], crumbLinks: ['system-roles.html', 'system-roles.html'], content: content, needPerms: ['role:read'] });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
