/* 账户设置 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();

  const vtabs = [
    ['appear', 'layout', '界面偏好'],
    ['notify', 'bell', '通知提醒'],
    ['privacy', 'shieldCheck', '隐私与安全'],
    ['about', 'info', '关于平台']
  ];

  const panels = {
    appear:
      '<section class="panel"><div class="panel-head"><div class="panel-title">界面偏好</div><span class="small muted">本地模拟，仅原型演示</span></div><div class="panel-body">' +
      '<div class="field"><label>主题</label><div class="seg" role="group" aria-label="主题"><button class="active">浅色</button><button>跟随系统</button></div></div>' +
      '<div class="switch-row mt-16"><div><div class="sr-title">紧凑表格</div><div class="sr-desc">列表页展示更多行</div></div><button class="switch" type="button" aria-label="紧凑表格"></button></div>' +
      '<div class="switch-row"><div><div class="sr-title">侧边栏默认收起系统管理</div><div class="sr-desc">进入系统页面时自动展开</div></div><button class="switch on" type="button" aria-label="侧边栏默认收起系统管理"></button></div>' +
      '<div class="switch-row"><div><div class="sr-title">显示操作提示 Toast</div><div class="sr-desc">操作完成后在右下角显示提示</div></div><button class="switch on" type="button" aria-label="显示操作提示 Toast"></button></div>' +
      '</div></section>',
    notify:
      '<section class="panel"><div class="panel-head"><div class="panel-title">通知提醒</div></div><div class="panel-body">' +
      '<div class="switch-row"><div><div class="sr-title">Agent 异常提醒</div><div class="sr-desc">Agent 运行失败或错误率升高时通知我</div></div><button class="switch on" type="button" aria-label="Agent 异常提醒"></button></div>' +
      '<div class="switch-row"><div><div class="sr-title">文档解析结果</div><div class="sr-desc">知识库文档解析完成或失败时通知我</div></div><button class="switch on" type="button" aria-label="文档解析结果"></button></div>' +
      '<div class="switch-row"><div><div class="sr-title">每周运营简报</div><div class="sr-desc">每周一 09:00 发送用量与费用汇总</div></div><button class="switch" type="button" aria-label="每周运营简报"></button></div>' +
      '</div></section>',
    privacy:
      '<section class="panel"><div class="panel-head"><div class="panel-title">隐私与安全</div></div><div class="panel-body">' +
      '<div class="switch-row"><div><div class="sr-title">登录时要求验证码</div><div class="sr-desc">关闭后仅校验用户名与密码（原型演示，不可修改）</div></div><button class="switch on" type="button" aria-label="登录时要求验证码"></button></div>' +
      '<div class="switch-row"><div><div class="sr-title">操作二次确认</div><div class="sr-desc">删除等危险操作弹出确认对话框</div></div><button class="switch on" type="button" aria-label="操作二次确认"></button></div>' +
      '<div class="notice mt-12">' + icon('info') + '<div>密码修改请在 <a class="link" href="profile.html">个人中心</a> 完成。</div></div>' +
      '</div></section>',
    about:
      '<section class="panel"><div class="panel-head"><div class="panel-title">关于辰光 Agent</div></div><div class="panel-body"><dl class="kv">' +
      '<dt>平台名称</dt><dd>辰光 Agent 平台</dd><dt>版本</dt><dd class="mono">v3.0（RBAC 补全版）</dd><dt>后端</dt><dd>FastAPI · SQLAlchemy 2.0 · SQLite / MySQL</dd><dt>前端</dt><dd>React 19 · TypeScript · Vite</dd>' +
      '<dt>当前角色</dt><dd>' + (persona.superuser ? 'admin（超级管理员）' : CG.esc(persona.label)) + '</dd></dl></div></section>'
  };

  const content =
    '<div class="page-head"><div class="ph-text"><h1>账户设置</h1><div class="page-sub">个性化界面偏好、通知方式与查看平台信息</div></div>' +
      '<div class="page-actions"><button class="btn btn-primary" data-action="设置已保存（本地模拟）">' + icon('save') + '保存设置</button></div></div>' +
    '<div class="settings-layout">' +
      '<nav class="settings-nav" aria-label="设置分区"><div class="vtabs">' +
        vtabs.map(function (t, i) { return '<button class="vtab' + (i === 0 ? ' active' : '') + '" type="button" data-vtab="' + t[0] + '">' + icon(t[1]) + t[2] + '</button>'; }).join('') +
      '</div></nav>' +
      '<div id="settingsPanels">' +
        vtabs.map(function (t, i) { return '<div data-panel="' + t[0] + '"' + (i === 0 ? '' : ' hidden') + '>' + panels[t[0]] + '</div>'; }).join('') +
        '<section class="panel"><div class="panel-body"><div class="notice">' + icon('info') + '<div>本页设置仅做本地模拟展示，不调用后端接口；个人中心与设置页的本地按钮不纳入权限控制。</div></div></div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({ active: 'settings.html', title: '账户设置', crumb: ['账户设置'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);

  res.root.addEventListener('click', function (e) {
    const vt = e.target.closest('.vtab');
    if (vt) {
      res.root.querySelectorAll('.vtab').forEach(function (x) { x.classList.remove('active'); });
      vt.classList.add('active');
      const key = vt.getAttribute('data-vtab');
      res.root.querySelectorAll('#settingsPanels > [data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== key; });
      return;
    }
    const sw = e.target.closest('.switch');
    if (sw) {
      const on = !sw.classList.contains('on');
      sw.classList.toggle('on', on);
      sw.setAttribute('aria-pressed', String(on));
    }
    const sb = e.target.closest('.seg button');
    if (sb) {
      sb.parentNode.querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); });
      sb.classList.add('active');
    }
  });
})();
