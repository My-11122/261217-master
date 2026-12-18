/* 工具创建 / 编辑（/tools/create 与 /tools/:id/edit 复用） */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const params = CG.q();
  const id = params.get('id');
  const editing = !!id;
  const t = editing ? CG.TOOLS.filter(function (x) { return String(x.id) === String(id); })[0] || CG.TOOLS[0] : null;
  const need = editing ? ['tool:read', 'tool:update'] : ['tool:create'];

  const types = [
    ['http_api', 'HTTP API', '通过 HTTP 请求外部服务'],
    ['custom_function', '自定义函数', '运行平台内注册的函数逻辑'],
    ['builtin', '内置工具', '平台提供的开箱即用能力']
  ].map(function (x) {
    const active = (t ? t.type : 'http_api') === x[0];
    return '<label class="radio-card' + (active ? ' active' : '') + '" data-type="' + x[0] + '"><span class="rc-title">' + x[1] + '</span><span class="rc-desc">' + x[2] + '</span></label>';
  }).join('');

  const fnDef = t
    ? '{\n  "name": "query",\n  "description": "' + t.desc + '",\n  "parameters": {\n    "type": "object",\n    "properties": {\n' +
      t.params.map(function (p) { return '      "' + p[0] + '": { "type": "' + (p[1] === 'number' ? 'number' : 'string') + '", "description": "' + p[2] + '" }'; }).join(',\n') + '\n    }\n  }\n}'
    : '{\n  "name": "my_tool",\n  "description": "工具用途描述",\n  "parameters": {\n    "type": "object",\n    "properties": {\n      "input": { "type": "string", "description": "输入参数" }\n    },\n    "required": ["input"]\n  }\n}';

  const content =
    '<a class="back-link" href="tools.html">' + icon('arrowLeft') + '返回工具管理</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>' + (editing ? '编辑工具' : '创建工具') + '</h1><div class="page-sub">' + (editing ? '修改「' + CG.esc(t.name) + '」的基本信息、请求配置与 Function Definition' : '选择工具类型并配置请求参数与 Function Definition') + '</div></div>' +
      (editing ? '<div class="page-actions"><a class="btn" href="tools-detail.html?id=' + t.id + '">' + icon('eye') + '查看详情</a></div>' : '') +
    '</div>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">基本信息</div></div><div class="panel-body">' +
          '<div class="form-grid">' +
            '<div class="field"><label>工具名称 <span class="req">*</span></label><input class="input" value="' + CG.esc(t ? t.name : '') + '" placeholder="例如：天气查询"></div>' +
            '<div class="field"><label>工具类型 <span class="req">*</span></label><div class="radio-cards">' + types + '</div></div>' +
            '<div class="field span-2"><label>描述</label><textarea class="textarea" rows="2" placeholder="说明工具能力，模型会据此判断何时调用">' + (t ? CG.esc(t.desc) : '') + '</textarea></div>' +
          '</div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">请求配置</div><span class="small muted">HTTP API / 自定义函数</span></div><div class="panel-body"><div class="form-grid">' +
          '<div class="field"><label>请求方法</label><select class="select"><option' + (t && t.method === 'GET' ? ' selected' : '') + '>GET</option><option' + (!t || t.method === 'POST' ? ' selected' : '') + '>POST</option><option>PUT</option><option>DELETE</option></select></div>' +
          '<div class="field"><label>请求地址 <span class="req">*</span></label><input class="input mono" value="' + (t ? CG.esc(t.url) : '') + '" placeholder="https://api.example.com/v1/…"></div>' +
          '<div class="field span-2"><label>请求头（JSON）</label><textarea class="textarea mono" rows="2" spellcheck="false">{\n  "Authorization": "Bearer ******",\n  "Content-Type": "application/json"\n}</textarea></div>' +
          '<div class="field"><label>超时（毫秒）</label><input class="input num" value="8000"></div>' +
          '<div class="field"><label>重试次数</label><input class="input num" value="1"></div>' +
        '</div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">Function Definition</div><span class="small muted">用于模型理解参数结构</span></div><div class="panel-body">' +
          '<div class="code-block"><div class="code-head"><span>function_definition.json</span><span>JSON Schema</span></div><pre>' + CG.esc(fnDef) + '</pre></div>' +
        '</div></section>' +
        '<section class="panel"><div class="form-actions"><span class="fa-left">' + (editing ? '保存后立即生效，可用于 Agent 调用' : '保存后工具默认为「已启用」状态') + '</span><a class="btn" href="tools.html">取消</a><button class="btn btn-primary" data-action="' + (editing ? '工具已保存' : '工具已创建') + '">' + icon('save') + (editing ? '保存修改' : '创建工具') + '</button></div></section>' +
      '</div>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">安全提示</div></div><div class="panel-body"><div class="stack gap-8 small muted">' +
          '<div class="row" style="align-items:flex-start">' + icon('shieldCheck') + '<span>请求头中的凭证会被加密存储，列表与详情接口不返回明文</span></div>' +
          '<div class="row" style="align-items:flex-start">' + icon('shieldCheck') + '<span>建议仅允许访问白名单内的外部域名</span></div>' +
          '<div class="row" style="align-items:flex-start">' + icon('shieldCheck') + '<span>保存前可在工具详情页进行测试调用</span></div>' +
        '</div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">所需权限</div></div><div class="panel-body"><dl class="kv">' +
          '<dt>本页操作</dt><dd><span class="code-chip">' + (editing ? 'tool:read && tool:update' : 'tool:create') + '</span></dd>' +
          '<dt>启用 / 停用</dt><dd><span class="code-chip">tool:enable</span> / <span class="code-chip">tool:disable</span></dd>' +
          '<dt>在线测试</dt><dd><span class="code-chip">tool:test</span></dd>' +
        '</dl></div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'tools.html',
    title: editing ? '编辑工具' : '创建工具',
    crumb: ['工具管理', editing ? t.name : '', editing ? '编辑' : '创建工具'],
    crumbLinks: ['tools.html', editing ? 'tools-detail.html?id=' + t.id : 'tools.html', editing ? 'tools-edit.html?id=' + t.id : 'tools-create.html'],
    content: content,
    needPerms: need
  });
  if (res.denied) return;
  CG.demoAction(res.root);
  res.root.addEventListener('click', function (e) {
    const card = e.target.closest('.radio-card');
    if (!card) return;
    res.root.querySelectorAll('.radio-card').forEach(function (c) { c.classList.remove('active'); });
    card.classList.add('active');
  });
})();
