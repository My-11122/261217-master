/* 系统管理 · 系统配置 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;

  const vtabs = [
    ['basic', 'settings', '基础设置'],
    ['security', 'shieldCheck', '安全策略'],
    ['notify', 'mail', '通知设置'],
    ['storage', 'cloud', '存储配置'],
    ['rate', 'gauge', '限流设置']
  ];

  const panels = {
    basic:
      '<section class="panel"><div class="panel-head"><div class="panel-title">站点信息</div></div><div class="panel-body"><div class="form-grid">' +
        '<div class="field"><label>站点名称</label><input class="input" value="辰光Agent平台"></div>' +
        '<div class="field"><label>站点地址</label><input class="input" value="https://agent.example.com"></div>' +
        '<div class="field"><label>默认时区</label><select class="select"><option>Asia/Shanghai（UTC+8）</option><option>UTC</option></select></div>' +
        '<div class="field"><label>默认语言</label><select class="select"><option>简体中文（zh-CN）</option><option>English（en-US）</option></select></div>' +
      '</div></div></section>' +
      '<section class="panel"><div class="panel-head"><div class="panel-title">默认模型</div><span class="small muted">新建 Agent 时使用的默认模型参数</span></div><div class="panel-body"><div class="form-grid">' +
        '<div class="field"><label>默认供应商</label><select class="select"><option>OpenAI</option><option>Anthropic</option><option>阿里云</option></select></div>' +
        '<div class="field"><label>默认模型</label><select class="select"><option>GPT-4</option><option>GPT-3.5 Turbo</option><option>Claude 3 Sonnet</option></select></div>' +
        '<div class="field"><label>最大 Token 数</label><input class="input num" value="4096"></div>' +
        '<div class="field"><label>默认温度</label><input class="input num" value="0.7"></div>' +
        '<div class="field"><label>请求超时（毫秒）</label><input class="input num" value="30000"></div>' +
        '<div class="field"><label>默认嵌入模型</label><select class="select"><option>text-embedding-ada-002</option><option>text-embedding-3-small</option></select></div>' +
      '</div></div></section>',
    security:
      '<section class="panel"><div class="panel-head"><div class="panel-title">密码与登录策略</div></div><div class="panel-body"><div class="form-grid">' +
        '<div class="field"><label>密码最小长度</label><input class="input num" value="8"></div>' +
        '<div class="field"><label>会话超时（秒）</label><input class="input num" value="7200"></div>' +
        '<div class="field"><label>最大登录尝试次数</label><input class="input num" value="5"></div>' +
        '<div class="field"><label>锁定时长（秒）</label><input class="input num" value="1800"></div>' +
      '</div>' +
      '<div class="mt-16"><div class="switch-row"><div><div class="sr-title">要求密码包含大写字母</div><div class="sr-desc">新密码需同时包含大小写字母</div></div><button class="switch on" type="button" aria-label="要求密码包含大写字母"></button></div>' +
      '<div class="switch-row"><div><div class="sr-title">要求密码包含数字</div><div class="sr-desc">新密码需包含至少一个数字</div></div><button class="switch on" type="button" aria-label="要求密码包含数字"></button></div>' +
      '<div class="switch-row"><div><div class="sr-title">双因素认证（2FA）</div><div class="sr-desc">登录时额外校验动态验证码</div></div><button class="switch" type="button" aria-label="双因素认证"></button></div></div>' +
      '</div></section>',
    notify:
      '<section class="panel"><div class="panel-head"><div class="panel-title">通知渠道</div></div><div class="panel-body">' +
      '<div class="switch-row"><div><div class="sr-title">邮件通知</div><div class="sr-desc">告警与日报通过 SMTP 发送</div></div><button class="switch on" type="button" aria-label="邮件通知"></button></div>' +
      '<div class="form-grid mt-16">' +
        '<div class="field"><label>SMTP 主机</label><input class="input" value="smtp.example.com"></div>' +
        '<div class="field"><label>SMTP 端口</label><input class="input num" value="587"></div>' +
        '<div class="field"><label>发件人地址</label><input class="input" value="noreply@example.com"></div>' +
        '<div class="field"><label>发件人名称</label><input class="input" value="辰光Agent平台"></div>' +
      '</div>' +
      '<div class="switch-row mt-16"><div><div class="sr-title">Webhook 通知</div><div class="sr-desc">向外部地址推送告警事件</div></div><button class="switch on" type="button" aria-label="Webhook 通知"></button></div>' +
      '<div class="field mt-12"><label>Webhook 地址</label><input class="input mono" value="https://webhook.example.com/notify"></div>' +
      '</div></section>',
    storage:
      '<section class="panel"><div class="panel-head"><div class="panel-title">对象存储</div></div><div class="panel-body"><div class="form-grid">' +
        '<div class="field"><label>存储服务</label><select class="select"><option>MinIO</option><option>阿里云 OSS</option><option>本地存储</option></select></div>' +
        '<div class="field"><label>区域</label><input class="input" value="cn-hangzhou"></div>' +
        '<div class="field"><label>Bucket</label><input class="input mono" value="knowledge-docs"></div>' +
        '<div class="field"><label>单文件大小上限（MB）</label><input class="input num" value="100"></div>' +
        '<div class="field span-2"><label>允许的文件类型</label><input class="input" value=".pdf、.docx、.txt、.md"></div>' +
      '</div></div></section>',
    rate:
      '<section class="panel"><div class="panel-head"><div class="panel-title">接口限流</div></div><div class="panel-body">' +
      '<div class="switch-row"><div><div class="sr-title">启用接口限流</div><div class="sr-desc">按 IP 与 API 密钥限制请求频率</div></div><button class="switch on" type="button" aria-label="启用接口限流"></button></div>' +
      '<div class="form-grid mt-16">' +
        '<div class="field"><label>默认限流（次 / 窗口）</label><input class="input num" value="100"></div>' +
        '<div class="field"><label>时间窗口（秒）</label><input class="input num" value="60"></div>' +
      '</div>' +
      '<div class="switch-row mt-16"><div><div class="sr-title">IP 白名单</div><div class="sr-desc">仅允许白名单内的 IP 访问管理接口</div></div><button class="switch" type="button" aria-label="IP 白名单"></button></div>' +
      '</div></section>'
  };

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>系统配置</h1><div class="page-sub">站点信息、默认模型、安全策略、通知与存储等全局配置</div></div>' +
      '<div class="page-actions"><button class="btn" data-action="已恢复默认配置" data-tone="warn">' + icon('rotateCcw') + '恢复默认</button><button class="btn btn-primary" data-action="系统配置已保存">' + icon('save') + '保存配置</button></div>' +
    '</div>' +
    '<div class="settings-layout">' +
      '<nav class="settings-nav" aria-label="配置分区"><div class="vtabs">' +
        vtabs.map(function (t, i) { return '<button class="vtab' + (i === 0 ? ' active' : '') + '" type="button" data-vtab="' + t[0] + '">' + icon(t[1]) + t[2] + '</button>'; }).join('') +
      '</div></nav>' +
      '<div id="settingsPanels">' +
        vtabs.map(function (t, i) { return '<div data-panel="' + t[0] + '"' + (i === 0 ? '' : ' hidden') + '>' + panels[t[0]] + '</div>'; }).join('') +
        '<section class="panel"><div class="panel-body"><div class="notice">' + icon('info') + '<div>修改系统配置后需点击右上角「保存配置」生效；部分配置（如存储、SMTP）保存后会在下次请求时使用新值。</div></div></div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({ active: 'system-settings.html', title: '系统配置', crumb: ['系统管理', '系统配置'], crumbLinks: ['system-settings.html', 'system-settings.html'], content: content });
  if (res.denied) return;
  CG.demoAction(res.root);

  res.root.addEventListener('click', function (e) {
    const vt = e.target.closest('.vtab');
    if (vt) {
      res.root.querySelectorAll('.vtab').forEach(function (x) { x.classList.remove('active'); });
      vt.classList.add('active');
      const key = vt.getAttribute('data-vtab');
      res.root.querySelectorAll('#settingsPanels > [data-panel]').forEach(function (p) {
        p.hidden = p.getAttribute('data-panel') !== key;
      });
      return;
    }
    const sw = e.target.closest('.switch');
    if (sw) {
      const on = !sw.classList.contains('on');
      sw.classList.toggle('on', on);
      sw.setAttribute('aria-pressed', String(on));
    }
  });
})();
