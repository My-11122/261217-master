/* Prompt 创建 / 编辑 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const persona = CG.getPersona();
  const can = function (c) { return CG.hasPerm(c, persona); };
  const params = CG.q();
  const id = params.get('id');
  const editing = params.get('mode') === 'edit' && id;
  const p = id ? CG.PROMPTS.filter(function (x) { return String(x.id) === String(id); })[0] : null;
  const prompt = p || CG.PROMPTS[0];

  const varList = (prompt.vars.length ? prompt.vars : [['company', 'string', '公司名称', true], ['product', 'string', '产品名称', true]]).map(function (v, i) {
    return '<div class="row" style="gap:8px;padding:8px 0;border-bottom:1px solid var(--line-2)">' +
      '<span class="code-chip" style="min-width:88px">' + CG.esc(v[0]) + '</span>' +
      '<select class="select select-sm" style="width:82px" aria-label="变量类型"><option' + (v[1] === 'string' ? ' selected' : '') + '>string</option><option' + (v[1] === 'number' ? ' selected' : '') + '>number</option><option' + (v[1] === 'boolean' ? ' selected' : '') + '>boolean</option><option' + (v[1] === 'text' ? ' selected' : '') + '>text</option></select>' +
      '<span class="small muted grow truncate">' + CG.esc(v[2]) + '</span>' +
      (v[3] ? '<span class="tag tag-blue">必填</span>' : '<span class="tag">可选</span>') +
      '<button class="btn btn-icon" type="button" title="移除变量" data-action="已移除变量 ' + CG.esc(v[0]) + '">' + icon('x') + '</button>' +
    '</div>';
  }).join('');

  const content = editing
    ? '<section class="panel"><div class="form-actions"><span class="fa-left">系统提示词内容将按版本发布，每次发布生成新的版本快照</span><a class="btn" href="prompts.html">取消</a><a class="btn" href="prompts-versions.html?id=' + prompt.id + '">版本历史</a></div></section>'
    : '';

  const body =
    '<a class="back-link" href="prompts.html">' + icon('arrowLeft') + '返回 Prompt 管理</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>' + (editing ? '编辑 Prompt' : '创建 Prompt') + '</h1><div class="page-sub">' + (editing ? '编辑「' + CG.esc(prompt.name) + '」，保存后可在版本管理中发布' : '编写提示词内容与变量，变量使用 {{name}} 占位符在运行时替换') + '</div></div>' +
      '<div class="page-actions">' +
        (editing ? '<a class="btn" href="prompts-versions.html?id=' + prompt.id + '">' + icon('history') + '版本历史</a>' : '') +
      '</div>' +
    '</div>' +
    '<div class="grid-main-side">' +
      '<div>' +
        '<section class="panel">' +
          '<div class="panel-head"><div class="panel-title">提示词内容</div><span class="small muted">支持 Markdown 与 {{变量名}}</span></div>' +
          '<div class="panel-body">' +
            '<div class="editor">' +
              '<div class="editor-bar"><span class="dots"><i></i><i></i><i></i></span><span>system_prompt.md</span></div>' +
              '<textarea id="promptContent" spellcheck="false" aria-label="提示词内容">' + CG.esc(prompt.content) + '</textarea>' +
              '<div class="editor-foot"><span id="charCount">0 字符</span><span>变量建议使用 {{snake_case}} 命名</span></div>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">基本信息</div></div><div class="panel-body"><div class="form-grid">' +
          '<div class="field"><label>名称 <span class="req">*</span></label><input class="input" value="' + CG.esc(editing || p ? prompt.name : '') + '" placeholder="例如：客服对话模板"></div>' +
          '<div class="field"><label>分类 <span class="req">*</span></label><select class="select">' + ['客服', '开发', '营销', '分析', '工具'].map(function (c) { return '<option' + (prompt.category === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
          '<div class="field span-2"><label>描述</label><input class="input" value="' + CG.esc(editing || p ? prompt.desc : '') + '" placeholder="一句话说明该模板的用途"></div>' +
          '<div class="field span-2"><label>标签</label><input class="input" value="' + CG.esc(prompt.tags.join('、')) + '" placeholder="使用顿号或逗号分隔"><span class="hint">标签用于列表筛选与检索</span></div>' +
        '</div></div></section>' +
      '</div>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">变量</div><button class="link-btn" data-action="已添加变量（原型演示）">' + icon('plus') + '添加变量</button></div>' +
          '<div class="panel-body" style="padding-top:6px">' + varList + '<div class="notice mt-12">' + icon('info') + '<div>在内容中使用 <span class="code-chip">{{变量名}}</span> 引用变量，运行时由 Agent 或调用方传入具体值。</div></div></div>' +
        '</section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">发布设置</div></div><div class="panel-body">' +
          '<div class="field"><label>状态</label><select class="select"><option' + (prompt.status === 'draft' ? ' selected' : '') + '>草稿</option><option' + (prompt.status === 'published' ? ' selected' : '') + '>已发布</option></select></div>' +
          '<div class="field mt-12"><label>版本说明</label><textarea class="textarea" rows="3" placeholder="描述本次修改内容"></textarea></div>' +
        '</div></section>' +
        '<section class="panel"><div class="form-actions">' +
          '<span class="fa-left">' + (can('prompt:publish') ? '发布将生成新版本快照' : '缺少 prompt:publish，仅可保存草稿') + '</span>' +
          '<button class="btn" data-action="已保存草稿">' + icon('save') + '保存草稿</button>' +
          (can('prompt:publish') ? '<button class="btn btn-primary" data-action="已发布新版本">' + icon('rocket') + '保存并发布</button>' : '') +
        '</div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'prompts.html',
    title: editing ? '编辑 Prompt' : '创建 Prompt',
    crumb: ['Prompt管理', editing ? '编辑 Prompt' : '创建 Prompt'],
    crumbLinks: ['prompts.html', editing ? 'prompts-create.html?id=' + prompt.id + '&mode=edit' : 'prompts-create.html'],
    content: body,
    needPerms: editing ? ['prompt:update', 'prompt:read'] : ['prompt:create']
  });
  if (res.denied) return;
  CG.demoAction(res.root);

  const ta = document.getElementById('promptContent');
  const cc = document.getElementById('charCount');
  function count() { cc.textContent = ta.value.length.toLocaleString('en-US') + ' 字符'; }
  ta.addEventListener('input', count);
  count();
})();
