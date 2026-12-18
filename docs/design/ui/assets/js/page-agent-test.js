/* Agent 调试测试 */
(function () {
  'use strict';
  const CG = window.CG;
  const icon = CG.icon;
  const params = CG.q();
  const id = params.get('id') || 1;
  const a = CG.AGENTS.filter(function (x) { return String(x.id) === String(id); })[0] || CG.AGENTS[0];

  const content =
    '<a class="back-link" href="agent-detail.html?id=' + a.id + '">' + icon('arrowLeft') + '返回 ' + CG.esc(a.name) + '</a>' +
    '<div class="page-head">' +
      '<div class="ph-text"><h1>调试测试</h1><div class="page-sub">' + CG.esc(a.name) + ' · 模型 ' + CG.esc(a.model) + ' · 仅在测试环境执行，不产生计费调用</div></div>' +
      '<div class="page-actions"><button class="btn" data-action="已清空会话">' + icon('refresh') + '清空会话</button></div>' +
    '</div>' +
    '<div class="grid-main-side">' +
      '<section class="panel">' +
        '<div class="panel-head"><div class="panel-title">对话调试</div><span class="badge badge-info">' + icon('flask') + '测试会话</span></div>' +
        '<div class="panel-body">' +
          '<div class="chat">' +
            '<div class="chat-turn"><div class="chat-meta"><span class="who">测试用户</span><span>10:31:02</span></div><div class="chat-bubble is-user">你好，你们的订单支持几天内无理由退款？</div></div>' +
            '<div class="chat-turn"><div class="chat-meta"><span class="who">' + CG.esc(a.name) + '</span><span>10:31:04</span><span class="tag">引用 2 个分段</span></div><div class="chat-bubble is-assistant">您好！我们的产品支持签收后 <strong>7 天</strong>内无理由退货退款。如产品存在质量问题，可在 15 天内申请。需要我帮您查询具体订单吗？' +
              '<div class="tool-call"><div class="tool-call-head"><span>知识库检索 · 客服问答库</span><span class="badge badge-success">0.86</span></div><pre>Q: 无理由退款期限是多少？\nA: 签收后 7 天内可申请无理由退货退款。</pre></div>' +
            '</div></div>' +
            '<div class="chat-turn"><div class="chat-meta"><span class="who">测试用户</span><span>10:31:20</span></div><div class="chat-bubble is-user">订单号 ORD20261218001 帮我看看</div></div>' +
            '<div class="chat-turn"><div class="chat-meta"><span class="who">' + CG.esc(a.name) + '</span><span>10:31:22</span></div><div class="chat-bubble is-assistant">已为您查询到订单 <strong>ORD20261218001</strong>：金额 ¥299，签收日期 2026-12-15，当前在退款有效期内，可以申请退款。' +
              '<div class="tool-call"><div class="tool-call-head"><span>工具调用 · 数据库查询</span><span class="badge badge-success">156 ms</span></div><pre>SELECT * FROM orders WHERE order_no = \'ORD20261218001\'</pre></div>' +
            '</div></div>' +
          '</div>' +
          '<div class="input-group mt-16"><input class="input" placeholder="输入测试消息，按 Enter 发送…" aria-label="测试消息"><button class="btn btn-primary" data-action="测试消息已发送">' + icon('send') + '发送</button></div>' +
        '</div>' +
      '</section>' +
      '<div>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">测试参数</div></div><div class="panel-body">' +
          '<div class="field"><label>温度</label><input class="input num" value="' + a.temp + '"></div>' +
          '<div class="field mt-12"><label>最大 Token</label><input class="input num" value="' + a.maxTokens + '"></div>' +
          '<div class="switch-row mt-12"><div><div class="sr-title">启用知识库检索</div><div class="sr-desc">检索关联知识库并引用来源</div></div><button class="switch on" type="button" aria-pressed="true" aria-label="启用知识库检索"></button></div>' +
          '<div class="switch-row"><div><div class="sr-title">启用工具调用</div><div class="sr-desc">允许模型调用已关联的工具</div></div><button class="switch on" type="button" aria-pressed="true" aria-label="启用工具调用"></button></div>' +
          '<div class="switch-row"><div><div class="sr-title">显示链路追踪</div><div class="sr-desc">在回复下方展示检索与工具调用详情</div></div><button class="switch on" type="button" aria-pressed="true" aria-label="显示链路追踪"></button></div>' +
        '</div></section>' +
        '<section class="panel"><div class="panel-head"><div class="panel-title">本次会话统计</div></div><div class="panel-body">' +
          '<dl class="kv"><dt>对话轮次</dt><dd class="num">4 轮</dd><dt>输入 Tokens</dt><dd class="num">382</dd><dt>输出 Tokens</dt><dd class="num">196</dd><dt>平均延迟</dt><dd class="num">1.1 s</dd><dt>知识库命中</dt><dd class="num">2 个分段</dd><dt>工具调用</dt><dd class="num">1 次</dd></dl>' +
        '</div></section>' +
      '</div>' +
    '</div>';

  const res = CG.mount({
    active: 'agents.html',
    title: '调试测试',
    crumb: ['Agent管理', a.name, '调试测试'],
    crumbLinks: ['agents.html', 'agent-detail.html?id=' + a.id, 'agent-test.html?id=' + a.id],
    content: content,
    needPerms: ['agent:read']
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
