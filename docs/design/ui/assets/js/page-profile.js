/* 个人中心 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const u = CG.USERS[0];

  const codes = persona.superuser ? CG.ALL_CODES : (persona.codes || []);
  const chipList = codes.length
    ? codes.slice(0, 18).map(function (c) { return CG.permChip(c); }).join('') + (codes.length > 18 ? '<span class="tag">+' + (codes.length - 18) + '</span>' : '')
    : '<span class="faint small">当前演示角色未绑定权限码</span>';

  const content =
    '<div class="page-head"><div class="ph-text"><h1>个人中心</h1><div class="page-sub">查看账号资料、所属角色与权限码</div></div></div>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel"><div class="profile-head">' +
          '<span class="avatar avatar-lg">' + (persona.superuser ? '管' : CG.initial(persona.label)) + '</span>' +
          '<div class="grow"><div class="row-wrap"><h2>' + (persona.superuser ? '系统管理员' : CG.esc(persona.label.split('（')[0])) + '</h2>' + (persona.superuser ? '<span class="badge badge-info">超级管理员</span>' : '<span class="badge badge-muted">演示角色</span>') + '</div>' +
            '<div class="p-role">' + (persona.superuser ? 'admin@example.com · 技术部 · 最近登录 2026-12-18 09:30' : '权限演示视图 · 仅用于验证菜单与按钮显隐') + '</div></div>' +
          '<div class="row"><a class="btn" href="settings.html">' + icon('settings') + '账户设置</a><button class="btn btn-soft" data-action="已保存个人资料（本地模拟）">' + icon('edit') + '编辑资料</button></div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">基本资料</div><span class="small muted">本地模拟，无后端接口</span></div><div class="panel-body"><div class="form-grid">' +
          '<div class="field"><label>用户名</label><input class="input" value="' + (persona.superuser ? 'admin' : 'demo') + '" readonly></div>' +
          '<div class="field"><label>姓名</label><input class="input" value="' + (persona.superuser ? '系统管理员' : '演示用户') + '"></div>' +
          '<div class="field"><label>邮箱</label><input class="input" value="' + (persona.superuser ? 'admin@example.com' : 'demo@example.com') + '"></div>' +
          '<div class="field"><label>部门</label><input class="input" value="技术部"></div>' +
          '<div class="field span-2"><label>个人简介</label><textarea class="textarea" rows="2">负责平台 Agent 运营与权限管理。</textarea></div>' +
        '</div><div class="row mt-16" style="justify-content:flex-end"><button class="btn" data-action="已重置表单">重置</button><button class="btn btn-primary" data-action="已保存个人资料（本地模拟）">' + icon('save') + '保存</button></div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">修改密码</div><span class="small muted">本地模拟，无后端接口</span></div><div class="panel-body"><div class="form-grid">' +
          '<div class="field"><label>当前密码</label><input class="input" type="password" value="••••••••"></div>' +
          '<div class="field"><label>新密码</label><input class="input" type="password" placeholder="至少 8 位，包含字母与数字"></div>' +
          '<div class="field"><label>确认新密码</label><input class="input" type="password" placeholder="再次输入新密码"></div>' +
        '</div><div class="row mt-16" style="justify-content:flex-end"><button class="btn btn-primary" data-action="密码已修改（本地模拟）">' + icon('lock') + '修改密码</button></div></div></section>' +
      '</div>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">所属角色</div></div><div class="panel-body stack gap-8">' +
          (persona.superuser
            ? '<div class="row-between"><span class="row"><span class="mark mark-deep" style="width:30px;height:30px;border-radius:8px">' + icon('shield') + '</span><span><span class="strong">管理员</span> <span class="mono faint small">admin</span></span></span><span class="tag tag-blue">' + CG.ALL_CODES.length + ' 个权限码</span></div>'
            : '<div class="row-between"><span class="strong">' + CG.esc(persona.label.split('（')[0]) + '</span><span class="tag tag-blue">' + codes.length + ' 个权限码</span></div>') +
          '<a class="link small mt-4" href="system-roles.html">前往角色管理 ' + icon('arrowRight') + '</a>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">权限码</div><span class="tag">' + codes.length + ' / ' + CG.ALL_CODES.length + '</span></div><div class="panel-body"><div class="row-wrap gap-6">' + chipList + '</div>' +
          '<div class="notice mt-12">' + icon('info') + '<div>权限码由 <span class="code-chip">GET /auth/me</span> 接口加载，超级管理员（is_superuser）跳过权限码校验。</div></div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">账号安全</div></div><div class="panel-body"><dl class="kv">' +
          '<dt>登录方式</dt><dd>验证码 + 用户名密码</dd><dt>令牌类型</dt><dd>JWT（HS256，30 分钟）</dd><dt>最近登录</dt><dd>' + u.last_login + '</dd><dt>账号状态</dt><dd><span class="badge badge-success"><span class="dot"></span>启用</span></dd>' +
        '</dl></div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({ active: 'profile.html', title: '个人中心', crumb: ['个人中心'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
