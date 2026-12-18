/* 模型创建 / 编辑 / 测试 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const params = CG.q();
  const mode = params.get('mode') || 'create';
  const id = params.get('id');
  const editing = mode === 'edit' && id;
  const testing = mode === 'test' && id;
  const m = id ? CG.MODELS.filter(function (x) { return String(x.id) === String(id); })[0] : null;

  if (testing) {
    const mm = m || CG.MODELS[0];
    const content =
      '<a class="back-link" href="models.html">' + icon('arrowLeft') + '返回模型管理</a>' +
      '<div class="page-head"><div class="ph-text"><h1>模型测试</h1><div class="page-sub">' + CG.esc(mm.name) + ' · ' + CG.esc(mm.provider) + ' · 使用测试消息验证模型连通性与响应质量</div></div></div>' +
      '<div class="grid-main-side">' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">对话测试</div><span class="badge badge-success"><span class="dot"></span>请求成功 · 1.1s · 86 tokens</span></div><div class="panel-body">' +
          '<div class="field"><label>测试消息</label><textarea class="textarea" rows="3">请用一句话介绍你自己，并说明你擅长的任务。</textarea></div>' +
          '<div class="row mt-12"><button class="btn btn-primary" data-action="已发送测试请求">' + icon('send') + '发送测试</button><button class="btn" data-action="已清空结果">' + icon('refresh') + '清空</button><span class="small muted">模型：' + CG.esc(mm.model_id) + '</span></div>' +
          '<div class="chat mt-16"><div class="chat-turn"><div class="chat-meta"><span class="who">模型回复</span><span>10:32:06</span></div><div class="chat-bubble is-assistant">你好，我是 ' + CG.esc(mm.name) + '，擅长自然语言理解、内容生成与多步推理，可完成问答、总结、代码辅助等任务。</div></div></div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">响应详情</div></div><div class="panel-body"><dl class="kv"><dt>延迟</dt><dd class="num">1,124 ms</dd><dt>首 Token</dt><dd class="num">382 ms</dd><dt>输入 Tokens</dt><dd class="num">24</dd><dt>输出 Tokens</dt><dd class="num">62</dd><dt>估算费用</dt><dd class="num">' + mm.cur + ' ' + (mm.inPrice * 24 / 1000 + mm.outPrice * 62 / 1000).toFixed(5) + '</dd><dt>状态码</dt><dd><span class="badge badge-success">200 OK</span></dd></dl>' +
          '<div class="code-block mt-12"><div class="code-head"><span>response</span><span>application/json</span></div><pre>{\n  "id": "chatcmpl-9f3a…",\n  "model": "' + CG.esc(mm.model_id) + '",\n  "usage": { "prompt_tokens": 24, "completion_tokens": 62 },\n  "finish_reason": "stop"\n}</pre></div>' +
        '</div></section>' +
      '</div>';
    const res = CG.mount({ active: 'models.html', title: '模型测试', crumb: ['模型管理', mm.name, '测试'], crumbLinks: ['models.html', 'models-create.html?id=' + mm.id + '&mode=edit', 'models-create.html?id=' + mm.id + '&mode=test'], content: content, needPerms: ['model:read'] });
    if (!res.denied) CG.demoAction(res.root);
    return;
  }

  const capChecks = [['function_call', '函数调用'], ['vision', '视觉'], ['long_context', '长上下文'], ['streaming', '流式输出']].map(function (c) {
    return '<label class="check"><input type="checkbox"' + (m && m.caps.indexOf(c[0]) !== -1 ? ' checked' : '') + '> ' + c[1] + ' <span class="faint mono small">' + c[0] + '</span></label>';
  }).join('');

  const providerOpts = CG.PROVIDERS.map(function (p) {
    return '<option' + (m && m.provider === p.name ? ' selected' : '') + '>' + CG.esc(p.name) + '</option>';
  }).join('');

  const content =
    '<a class="back-link" href="models.html">' + icon('arrowLeft') + '返回模型管理</a>' +
    '<div class="page-head"><div class="ph-text"><h1>' + (editing ? '编辑模型' : '添加模型') + '</h1><div class="page-sub">' + (editing ? '修改「' + CG.esc(m ? m.name : '') + '」的模型标识、能力与计费价格' : '填写模型标识、供应商与能力标签，保存后即可在 Agent 中选用') + '</div></div></div>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">模型信息</div></div><div class="panel-body"><div class="form-grid">' +
          '<div class="field"><label>模型名称 <span class="req">*</span></label><input class="input" value="' + CG.esc(m ? m.name : '') + '" placeholder="例如：GPT-4"></div>' +
          '<div class="field"><label>模型 ID <span class="req">*</span></label><input class="input mono" value="' + CG.esc(m ? m.model_id : '') + '" placeholder="例如：gpt-4"></div>' +
          '<div class="field"><label>所属供应商 <span class="req">*</span></label><select class="select">' + providerOpts + '</select><span class="hint">供应商列表来自「供应商管理」</span></div>' +
          '<div class="field"><label>上下文长度（tokens）</label><input class="input num" value="' + (m ? m.ctx : 8192) + '"></div>' +
          '<div class="field span-2"><label>能力标签</label><div class="row-wrap gap-12" style="gap:10px 20px">' + capChecks + '</div></div>' +
          '<div class="field"><label>输入价格（每 1K tokens）</label><div class="input-affix"><input class="input num" value="' + (m ? m.inPrice : 0) + '"><span class="affix">' + (m ? m.cur : 'USD') + '</span></div></div>' +
          '<div class="field"><label>输出价格（每 1K tokens）</label><div class="input-affix"><input class="input num" value="' + (m ? m.outPrice : 0) + '"><span class="affix">' + (m ? m.cur : 'USD') + '</span></div></div>' +
          '<div class="field"><label>状态</label><select class="select"><option>可用（available）</option><option' + (m && m.status === 'maintenance' ? ' selected' : '') + '>维护中（maintenance）</option></select></div>' +
          '<div class="field"><label>备注</label><input class="input" placeholder="可选"></div>' +
        '</div></div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">默认设置</div></div><div class="panel-body">' +
          '<div class="switch-row"><div><div class="sr-title">设为默认模型</div><div class="sr-desc">新建 Agent 时默认选中该模型</div></div><button class="switch' + (m && m.isDefault ? ' on' : '') + '" type="button" aria-pressed="' + (m && m.isDefault ? 'true' : 'false') + '" aria-label="设为默认模型"></button></div>' +
          '<div class="switch-row"><div><div class="sr-title">允许被 Agent 引用</div><div class="sr-desc">关闭后该模型不会出现在 Agent 的模型下拉中</div></div><button class="switch on" type="button" aria-pressed="true" aria-label="允许被 Agent 引用"></button></div>' +
        '</div></section>' +
        '<section class="panel"><div class="form-actions"><span class="fa-left">' + (editing ? '修改后立即对新请求生效' : '保存前可先使用「测试连接」验证模型可用性') + '</span><a class="btn" href="models.html">取消</a><button class="btn btn-primary" data-action="' + (editing ? '模型已保存' : '模型已添加') + '">' + icon('save') + (editing ? '保存修改' : '保存模型') + '</button></div></section>' +
      '</div>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">配置预览</div></div><div class="panel-body">' +
          '<div class="code-block"><div class="code-head"><span>model</span><span>JSON</span></div><pre>{\n  "name": "' + CG.esc(m ? m.name : '新模型') + '",\n  "model_id": "' + CG.esc(m ? m.model_id : 'model-id') + '",\n  "provider": "' + CG.esc(m ? m.provider : 'OpenAI') + '",\n  "context_length": ' + (m ? m.ctx : 8192) + ',\n  "capabilities": ' + JSON.stringify(m ? m.caps : ['streaming']) + ',\n  "input_price": ' + (m ? m.inPrice : 0) + ',\n  "output_price": ' + (m ? m.outPrice : 0) + ',\n  "is_default": ' + (m && m.isDefault ? 'true' : 'false') + '\n}</pre></div>' +
          '<div class="notice mt-12">' + icon('info') + '<div>价格用于费用估算展示，单位为每 1K tokens。模型实际计费以供应商账单为准。</div></div>' +
        '</div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'models.html',
    title: editing ? '编辑模型' : '添加模型',
    crumb: ['模型管理', editing ? '编辑模型' : '添加模型'],
    crumbLinks: ['models.html', editing ? 'models-create.html?id=' + id + '&mode=edit' : 'models-create.html'],
    content: content,
    needPerms: editing ? ['model:update', 'provider:read'] : ['model:create', 'provider:read']
  });
  if (res.denied) return;
  CG.demoAction(res.root);
  res.root.addEventListener('click', function (e) {
    const sw = e.target.closest('.switch');
    if (!sw) return;
    const on = !sw.classList.contains('on');
    sw.classList.toggle('on', on);
    sw.setAttribute('aria-pressed', String(on));
  });
})();
