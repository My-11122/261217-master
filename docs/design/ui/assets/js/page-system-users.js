/* 系统管理 · 用户管理 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const roleByCode = {};
  CG.ROLES.forEach(function (r) { roleByCode[r.code] = r; });

  const canAssign = can('user:assign') && can('role:read') && can('user:read');

  const rows = CG.USERS.map(function (u) {
    const tags = u.roles.map(function (rc) {
      return '<span class="tag tag-blue">' + (roleByCode[rc] ? roleByCode[rc].name : rc) + ' <span class="mono faint">' + rc + '</span></span>';
    }).join('');
    return '<tr>' +
      '<td><div class="cell-entity"><span class="avatar avatar-sm">' + CG.initial(u.username) + '</span><div><div class="cell-title">' + CG.esc(u.username) + (u.is_superuser ? ' <span class="badge badge-info">超级管理员</span>' : '') + '</div><div class="cell-sub">' + CG.esc(u.email) + '</div></div></div></td>' +
      '<td>' + u.dept + '</td>' +
      '<td><div class="role-tags">' + tags + '</div></td>' +
      '<td>' + (u.is_active ? '<span class="badge badge-success"><span class="dot"></span>启用</span>' : '<span class="badge badge-muted"><span class="dot"></span>禁用</span>') + '</td>' +
      '<td class="small muted">' + u.last_login + '</td>' +
      '<td class="small muted">' + u.created + '</td>' +
      '<td class="col-actions"><div class="actions">' +
        (canAssign ? '<button class="link-btn" data-action="打开「分配角色」弹窗：' + CG.esc(u.username) + '">' + icon('shield') + '分配角色</button>' : '') +
        (can('user:delete') ? '<button class="btn btn-icon" title="删除用户" data-action="删除操作需二次确认" data-tone="warn"' + (u.is_superuser ? ' disabled' : '') + '>' + icon('trash') + '</button>' : '') +
        (!canAssign && !can('user:delete') ? '<span class="small faint">仅查看</span>' : '') +
      '</div></td>' +
    '</tr>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>用户管理</h1><div class="page-sub">管理系统账号及其角色分配，用户通过角色获得权限码' + (canAssign ? '' : ' · 当前角色缺少 user:assign 或 role:read，无法分配角色') + '</div></div>' +
      '<div class="page-actions">' + (can('user:create') ? '<button class="btn btn-primary" data-action="打开「创建用户」弹窗（原型演示）">' + icon('plus') + '创建用户</button>' : '') + '</div>' +
    '</div>' +
    '<section class="metric-rail cols-3" aria-label="用户概览">' +
      '<div class="metric"><div class="metric-top"><span>用户总数</span><span class="m-ico">' + icon('users') + '</span></div><div class="metric-value">5</div><div class="metric-foot"><span>4 个启用 · 1 个禁用</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>超级管理员</span><span class="m-ico">' + icon('shield') + '</span></div><div class="metric-value">1</div><div class="metric-foot"><span>绕过权限码校验</span></div></div>' +
      '<div class="metric"><div class="metric-top"><span>角色数量</span><span class="m-ico">' + icon('tag') + '</span></div><div class="metric-value">4</div><div class="metric-foot"><span>admin / operator / developer / auditor</span></div></div>' +
    '</section>' +
    '<section class="panel">' +
      '<div class="panel-body" style="padding-bottom:12px"><div class="toolbar" style="margin-bottom:0">' +
        '<div class="toolbar-left"><label class="search">' + icon('search') + '<input type="search" id="userSearch" placeholder="搜索用户名、邮箱…" aria-label="搜索用户"></label><select class="select select-sm" id="userRole" style="width:130px" aria-label="按角色筛选"><option value="">全部角色</option><option value="admin">管理员</option><option value="operator">运营人员</option><option value="developer">开发者</option><option value="auditor">审计员</option></select></div>' +
        '<div class="toolbar-right"><span class="small muted">共 5 个用户</span></div>' +
      '</div></div>' +
      '<div class="table-wrap"><table class="tbl" id="userTable"><thead><tr><th>用户</th><th>部门</th><th>角色</th><th>状态</th><th>最近登录</th><th>创建时间</th><th class="col-actions">操作</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="pager"><div class="pager-left">共 <strong id="userTotal">5</strong> 条</div><div class="pager-right"><button class="pager-btn" disabled aria-label="上一页">' + icon('chevronRight') + '</button><button class="pager-btn active">1</button><button class="pager-btn" aria-label="下一页">' + icon('chevronRight') + '</button></div></div>' +
    '</section>';

  const res = CG.mount({ active: 'system-users.html', title: '用户管理', crumb: ['系统管理', '用户管理'], crumbLinks: ['system-users.html', 'system-users.html'], content: content, needPerms: ['user:read'] });
  if (res.denied) return;
  CG.demoAction(res.root);

  const trs = Array.prototype.slice.call(document.querySelectorAll('#userTable tbody tr'));
  const q = document.getElementById('userSearch');
  const rf = document.getElementById('userRole');
  const roleName = function (c) { return roleByCode[c] ? roleByCode[c].name : c; };
  function apply() {
    const term = (q.value || '').trim().toLowerCase();
    let n = 0;
    trs.forEach(function (tr) {
      const okQ = !term || tr.children[0].textContent.toLowerCase().indexOf(term) !== -1;
      const okR = !rf.value || tr.children[2].textContent.indexOf(roleName(rf.value)) !== -1;
      const ok = okQ && okR;
      tr.hidden = !ok;
      if (ok) n++;
    });
    document.getElementById('userTotal').textContent = n;
  }
  q.addEventListener('input', apply);
  rf.addEventListener('change', apply);
})();
