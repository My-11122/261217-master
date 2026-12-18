/* 供应商管理 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const typeName = { openai: 'OpenAI 兼容', anthropic: 'Anthropic', aliyun: '阿里云百炼', azure: 'Azure OpenAI', local: '本地部署' };

  const cards = CG.PROVIDERS.map(function (p) {
    const connected = p.status === 'connected';
    const acts =
      (can('provider:test') ? '<button class="link-btn" data-action="' + (connected ? CG.esc(p.name) + ' 连接正常（218 ms）' : CG.esc(p.name) + ' 连接失败：无法访问 endpoint') + '" data-tone="' + (connected ? 'ok' : 'warn') + '">' + icon('plug') + '测试连接</button>' : '') +
      (can('provider:update') ? '<button class="link-btn" data-action="打开编辑：' + CG.esc(p.name) + '">' + icon('edit') + '编辑</button>' : '') +
      (can('provider:delete') ? '<button class="link-btn is-danger" data-action="删除操作需二次确认" data-tone="warn">' + icon('trash') + '删除</button>' : '');
    return '<article class="card">' +
      '<div class="card-head">' +
        '<span class="mark mark-deep">' + CG.initial(p.name) + '</span>' +
        '<div class="grow"><div class="card-title">' + CG.esc(p.name) + '</div><div class="card-sub">' + typeName[p.type] + '</div></div>' +
        '<span class="badge ' + (connected ? 'badge-success' : 'badge-muted') + '"><span class="dot"></span>' + (connected ? '已连接' : '未连接') + '</span>' +
      '</div>' +
      '<div class="card-body">' +
        '<dl class="kv" style="grid-template-columns:72px minmax(0,1fr);font-size:12.5px">' +
          '<dt>Endpoint</dt><dd class="mono truncate" title="' + CG.esc(p.endpoint) + '">' + CG.esc(p.endpoint) + '</dd>' +
          '<dt>模型数量</dt><dd>' + p.models + ' 个' + (p.models ? ' · <a class="link" href="models.html">查看模型</a>' : '') + '</dd>' +
          '<dt>最近检测</dt><dd class="small muted">' + (connected ? '2026-12-18 09:00 · 218 ms' : '2026-12-17 18:20 · 超时') + '</dd>' +
        '</dl>' +
      '</div>' +
      '<div class="card-foot">' + (acts || '<span class="small muted">仅查看（缺少 provider:update / test / delete 权限）</span>') + '</div>' +
    '</article>';
  }).join('');

  const content =
    '<div class="page-head">' +
      '<div class="ph-text"><h1>供应商管理</h1><div class="page-sub">接入并维护模型供应商，配置 Endpoint 与访问凭证，供模型管理引用</div></div>' +
      '<div class="page-actions">' +
        '<a class="btn" href="models.html">' + icon('brain') + '模型管理</a>' +
        (can('provider:create') ? '<button class="btn btn-primary" data-action="打开「添加供应商」表单（原型演示）">' + icon('plus') + '添加供应商</button>' : '') +
      '</div>' +
    '</div>' +
    '<div class="toolbar">' +
      '<div class="chips"><button class="chip active">全部<span class="count">5</span></button><button class="chip">已连接<span class="count">4</span></button><button class="chip">未连接<span class="count">1</span></button></div>' +
      '<div class="toolbar-right"><label class="search search-sm">' + icon('search') + '<input type="search" placeholder="搜索供应商…" aria-label="搜索供应商"></label></div>' +
    '</div>' +
    '<div class="grid-3" style="margin-bottom:16px">' + cards + '</div>' +
    '<section class="panel"><div class="panel-body"><div class="notice">' + icon('info') + '<div><strong>接入说明：</strong>供应商凭证仅用于服务端调用模型接口，列表与详情接口不会返回 API Key 明文。测试连接会使用当前配置向 Endpoint 发起一次轻量探测请求。</div></div></div></section>';

  const res = CG.mount({ active: 'providers.html', title: '供应商管理', crumb: ['模型管理', '供应商管理'], crumbLinks: ['models.html', 'providers.html'], content: content, needPerms: ['provider:read'] });
  if (res.denied) return;
  CG.demoAction(res.root);
})();
