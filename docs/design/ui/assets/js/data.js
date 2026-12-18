/* ==========================================================================
   原型模拟数据（取自 app/src/services/mock/data 的演示内容）
   ========================================================================== */
(function () {
  'use strict';

  const CG = (window.CG = window.CG || {});

  /* ---- 51 个权限码目录（PRD 10.3.1） ---- */
  const PERMS = {
    user: [
      ['user:read', '查看用户', '查看用户列表、详情与用户角色'],
      ['user:create', '创建用户', '新增系统用户'],
      ['user:update', '修改用户', '修改用户信息（预留）'],
      ['user:delete', '删除用户', '删除系统用户'],
      ['user:assign', '分配角色', '为用户分配角色']
    ],
    role: [
      ['role:read', '查看角色', '查看角色列表与详情'],
      ['role:create', '创建角色', '新增角色'],
      ['role:update', '修改角色', '编辑角色名称与描述'],
      ['role:delete', '删除角色', '删除角色'],
      ['role:assign', '分配权限', '为角色分配权限码']
    ],
    permission: [
      ['permission:read', '查看权限', '查看权限目录'],
      ['permission:create', '创建权限', '新增权限码'],
      ['permission:update', '修改权限', '编辑权限名称与描述'],
      ['permission:delete', '删除权限', '删除权限码']
    ],
    provider: [
      ['provider:read', '查看供应商', '查看供应商列表与详情'],
      ['provider:create', '创建供应商', '接入新的模型供应商'],
      ['provider:update', '修改供应商', '编辑供应商配置'],
      ['provider:delete', '删除供应商', '删除供应商'],
      ['provider:test', '测试供应商', '测试供应商连接连通性']
    ],
    model: [
      ['model:read', '查看模型', '查看模型列表与详情'],
      ['model:create', '创建模型', '新增模型'],
      ['model:update', '修改模型', '编辑模型配置与价格'],
      ['model:delete', '删除模型', '删除模型']
    ],
    prompt: [
      ['prompt:read', '查看 Prompt', '查看 Prompt 列表、详情与版本'],
      ['prompt:create', '创建 Prompt', '新增 Prompt 模板'],
      ['prompt:update', '修改 Prompt', '编辑 Prompt 内容与变量'],
      ['prompt:delete', '删除 Prompt', '删除 Prompt 模板'],
      ['prompt:publish', '发布 Prompt', '发布 Prompt 新版本'],
      ['prompt:rollback', '回滚 Prompt', '回滚到历史版本']
    ],
    knowledge: [
      ['knowledge:read', '查看知识库', '查看知识库、文档与分段'],
      ['knowledge:create', '创建知识库', '新增知识库'],
      ['knowledge:update', '修改知识库', '编辑知识库与配置、分段'],
      ['knowledge:delete', '删除知识库', '删除知识库、文档与分段'],
      ['knowledge:upload', '上传文档', '上传知识库文档'],
      ['knowledge:retry', '重试文档解析', '重试失败的文档解析'],
      ['knowledge:test', '检索测试', '执行检索测试']
    ],
    tool: [
      ['tool:read', '查看工具', '查看工具列表与详情'],
      ['tool:create', '创建工具', '注册新工具'],
      ['tool:update', '修改工具', '编辑工具配置'],
      ['tool:delete', '删除工具', '删除工具'],
      ['tool:enable', '启用工具', '启用工具'],
      ['tool:disable', '停用工具', '停用工具'],
      ['tool:test', '测试工具', '在线测试工具调用']
    ],
    agent: [
      ['agent:read', '查看 Agent', '查看 Agent 列表、详情与版本'],
      ['agent:create', '创建 Agent', '新增 Agent'],
      ['agent:update', '修改 Agent', '编辑 Agent 配置'],
      ['agent:delete', '删除 Agent', '删除 Agent'],
      ['agent:start', '启动 Agent', '启动 Agent 运行'],
      ['agent:stop', '停止 Agent', '停止 Agent 运行'],
      ['agent:publish', '发布 Agent', '发布 Agent 新版本'],
      ['agent:rollback', '回滚 Agent', '回滚到历史版本']
    ]
  };

  const RES_LABEL = {
    user: '用户', role: '角色', permission: '权限', provider: '供应商', model: '模型',
    prompt: 'Prompt', knowledge: '知识库', tool: '工具', agent: 'Agent'
  };

  /* ---- 角色与权限 ---- */
  const ALL_CODES = [];
  Object.keys(PERMS).forEach(function (r) {
    PERMS[r].forEach(function (p) { ALL_CODES.push(p[0]); });
  });
  const OPERATOR_CODES = ALL_CODES.filter(function (c) {
    return !/^user:|^role:|^permission:/.test(c) || /^(user|role|permission):read$/.test(c);
  });

  const ROLES = [
    { id: 1, code: 'admin', name: '管理员', description: '拥有系统全部权限码，可管理用户、角色与权限', users: 1, codes: ALL_CODES.slice(), sys: true },
    { id: 2, code: 'operator', name: '运营人员', description: '业务模块全部权限，系统管理仅只读', users: 3, codes: OPERATOR_CODES.slice(), sys: true },
    { id: 3, code: 'developer', name: '开发者', description: '可创建和管理 Agent、模型、Prompt、知识库与工具', users: 5, codes: ['agent:read', 'agent:create', 'agent:update', 'prompt:read', 'prompt:update', 'knowledge:read', 'knowledge:create', 'knowledge:upload', 'tool:read', 'tool:create', 'model:read'] },
    { id: 4, code: 'auditor', name: '审计员', description: '只读查看业务资源与系统审计信息', users: 2, codes: ['agent:read', 'model:read', 'prompt:read', 'knowledge:read', 'tool:read', 'user:read', 'role:read', 'permission:read'] }
  ];

  const USERS = [
    { id: 1, username: 'admin', email: 'admin@example.com', is_active: true, is_superuser: true, roles: ['admin'], dept: '技术部', last_login: '2026-12-18 09:30', created: '2026-01-01' },
    { id: 2, username: 'zhangsan', email: 'zhangsan@example.com', is_active: true, is_superuser: false, roles: ['developer'], dept: '研发部', last_login: '2026-12-18 08:52', created: '2026-01-10' },
    { id: 3, username: 'lisi', email: 'lisi@example.com', is_active: true, is_superuser: false, roles: ['operator'], dept: '运营部', last_login: '2026-12-17 17:45', created: '2026-01-15' },
    { id: 4, username: 'wangwu', email: 'wangwu@example.com', is_active: true, is_superuser: false, roles: ['operator', 'auditor'], dept: '产品部', last_login: '2026-12-18 08:20', created: '2026-01-20' },
    { id: 5, username: 'zhaoliu', email: 'zhaoliu@example.com', is_active: false, is_superuser: false, roles: ['developer'], dept: '研发部', last_login: '2026-12-12 11:30', created: '2026-01-12' }
  ];

  /* ---- Agent ---- */
  const AGENTS = [
    { id: 1, name: '智能客服Agent', desc: '处理客户咨询和问题解答，提供 7x24 小时在线服务', type: 'conversation', status: 'active', model: 'GPT-4', success: 98.5, calls: 12847, version: 'v1.2', last: '2分钟前', temp: 0.7, maxTokens: 2048, rag: '产品文档知识库、客服问答库', tools: '数据库查询、邮件发送', creator: 'admin', updated: '2026-12-17' },
    { id: 2, name: '代码审查Agent', desc: '自动检查代码质量、安全问题和最佳实践', type: 'tool', status: 'active', model: 'GPT-4', success: 97.1, calls: 8234, version: 'v2.0', last: '5分钟前', temp: 0.2, maxTokens: 4096, rag: '—', tools: '代码执行、数据库查询', creator: 'admin', updated: '2026-12-15' },
    { id: 3, name: '数据分析Agent', desc: '自动分析业务数据并生成可视化报告', type: 'analysis', status: 'active', model: 'GPT-4', success: 95.2, calls: 5632, version: 'v1.5', last: '15分钟前', temp: 0.3, maxTokens: 4096, rag: '数据分析库', tools: '数据库查询、数据导出', creator: 'admin', updated: '2026-12-16' },
    { id: 4, name: '内容生成Agent', desc: '根据主题自动生成营销文案和创意内容', type: 'creative', status: 'inactive', model: 'GPT-3.5 Turbo', success: 92.8, calls: 3876, version: 'v1.3', last: '2小时前', temp: 0.9, maxTokens: 2048, rag: '—', tools: '—', creator: 'admin', updated: '2026-12-01' },
    { id: 5, name: '邮件处理Agent', desc: '智能分类和回复邮件，提高工作效率', type: 'workflow', status: 'error', model: 'GPT-3.5 Turbo', success: 89.3, calls: 2145, version: 'v1.0', last: '1小时前', temp: 0.5, maxTokens: 2048, rag: '内部流程库', tools: '邮件发送、日历管理', creator: 'admin', updated: '2026-12-14' },
    { id: 6, name: '翻译助手Agent', desc: '多语言翻译，保持原意和语气', type: 'tool', status: 'active', model: 'GPT-4', success: 99.1, calls: 4521, version: 'v1.3', last: '30分钟前', temp: 0.3, maxTokens: 2048, rag: '—', tools: '翻译服务', creator: 'admin', updated: '2026-12-10' },
    { id: 7, name: '任务调度Agent', desc: '协调多个 Agent 的工作流程，实现复杂任务自动化', type: 'workflow', status: 'active', model: 'GPT-4', success: 96.8, calls: 1834, version: 'v2.1', last: '刚刚', temp: 0.4, maxTokens: 4096, rag: '内部流程库', tools: '日历管理、推送通知', creator: 'admin', updated: '2026-12-18' },
    { id: 8, name: '文档摘要Agent', desc: '自动提取文档关键信息并生成摘要', type: 'analysis', status: 'inactive', model: 'Claude 3 Haiku', success: 94.7, calls: 2987, version: 'v1.1', last: '2天前', temp: 0.2, maxTokens: 8192, rag: '产品文档知识库', tools: '文件上传', creator: 'admin', updated: '2026-12-08' },
    { id: 9, name: '售后服务Agent', desc: '处理售后问题和投诉，提供解决方案', type: 'conversation', status: 'active', model: 'GPT-4', success: 96.2, calls: 3421, version: 'v1.4', last: '8分钟前', temp: 0.6, maxTokens: 2048, rag: '客服问答库', tools: '数据库查询、短信发送', creator: 'admin', updated: '2026-12-12' },
    { id: 10, name: 'SQL查询Agent', desc: '将自然语言转换为 SQL 查询语句', type: 'tool', status: 'active', model: 'GPT-4', success: 93.5, calls: 1567, version: 'v1.2', last: '25分钟前', temp: 0.1, maxTokens: 2048, rag: '数据分析库', tools: '数据库查询', creator: 'admin', updated: '2026-12-05' },
    { id: 11, name: '会议纪要Agent', desc: '自动生成会议纪要和待办事项', type: 'analysis', status: 'draft', model: 'GPT-4', success: 0, calls: 0, version: 'v0.1', last: '从未运行', temp: 0.4, maxTokens: 4096, rag: '—', tools: '语音合成', creator: 'admin', updated: '2026-12-18' },
    { id: 12, name: '知识问答Agent', desc: '基于企业知识库的精准问答', type: 'conversation', status: 'active', model: 'Claude 3 Sonnet', success: 97.6, calls: 6210, version: 'v1.6', last: '3分钟前', temp: 0.3, maxTokens: 4096, rag: '产品文档知识库、技术支持知识库', tools: '翻译服务', creator: 'admin', updated: '2026-12-16' }
  ];

  const AGENT_VERSIONS = [
    { version: 'v1.2', current: true, changelog: '接入客服问答库知识库，补充转人工兜底策略', by: 'admin', at: '2026-12-17 14:30' },
    { version: 'v1.1', current: false, changelog: '优化欢迎语与建议问题，调整温度为 0.7', by: 'admin', at: '2026-12-02 10:15' },
    { version: 'v1.0', current: false, changelog: '首次发布：对话型 Agent 基础配置', by: 'admin', at: '2026-11-20 16:00' }
  ];

  /* ---- 供应商与模型 ---- */
  const PROVIDERS = [
    { id: 1, name: 'OpenAI', type: 'openai', status: 'connected', endpoint: 'https://api.openai.com/v1', models: 3 },
    { id: 2, name: 'Anthropic', type: 'anthropic', status: 'connected', endpoint: 'https://api.anthropic.com', models: 3 },
    { id: 3, name: '阿里云', type: 'aliyun', status: 'connected', endpoint: 'https://dashscope.aliyuncs.com/api/v1', models: 2 },
    { id: 4, name: 'Azure OpenAI', type: 'azure', status: 'disconnected', endpoint: '—', models: 0 },
    { id: 5, name: '本地部署', type: 'local', status: 'connected', endpoint: 'http://localhost:8000', models: 1 }
  ];

  const MODELS = [
    { id: 1, name: 'GPT-4', model_id: 'gpt-4', provider: 'OpenAI', caps: ['function_call', 'vision', 'streaming'], ctx: 8192, status: 'available', inPrice: 0.03, outPrice: 0.06, cur: 'USD', calls: 45678, isDefault: true },
    { id: 2, name: 'GPT-4 Turbo', model_id: 'gpt-4-turbo-preview', provider: 'OpenAI', caps: ['function_call', 'vision', 'long_context', 'streaming'], ctx: 128000, status: 'available', inPrice: 0.01, outPrice: 0.03, cur: 'USD', calls: 23456 },
    { id: 3, name: 'GPT-3.5 Turbo', model_id: 'gpt-3.5-turbo', provider: 'OpenAI', caps: ['function_call', 'streaming'], ctx: 16385, status: 'available', inPrice: 0.0005, outPrice: 0.0015, cur: 'USD', calls: 34567 },
    { id: 4, name: 'Claude 3 Opus', model_id: 'claude-3-opus-20240229', provider: 'Anthropic', caps: ['function_call', 'vision', 'long_context', 'streaming'], ctx: 200000, status: 'available', inPrice: 0.015, outPrice: 0.075, cur: 'USD', calls: 12345 },
    { id: 5, name: 'Claude 3 Sonnet', model_id: 'claude-3-sonnet-20240229', provider: 'Anthropic', caps: ['function_call', 'vision', 'long_context', 'streaming'], ctx: 200000, status: 'available', inPrice: 0.003, outPrice: 0.015, cur: 'USD', calls: 18901 },
    { id: 6, name: 'Claude 3 Haiku', model_id: 'claude-3-haiku-20240307', provider: 'Anthropic', caps: ['function_call', 'streaming'], ctx: 200000, status: 'available', inPrice: 0.00025, outPrice: 0.00125, cur: 'USD', calls: 8765 },
    { id: 7, name: 'Qwen-72B-Chat', model_id: 'qwen-72b-chat', provider: '阿里云', caps: ['function_call', 'streaming'], ctx: 32768, status: 'available', inPrice: 0.02, outPrice: 0.02, cur: 'CNY', calls: 5432 },
    { id: 8, name: 'Qwen-14B-Chat', model_id: 'qwen-14b-chat', provider: '阿里云', caps: ['function_call', 'streaming'], ctx: 8192, status: 'maintenance', inPrice: 0.008, outPrice: 0.008, cur: 'CNY', calls: 3210 }
  ];

  /* ---- Prompt ---- */
  const PROMPTS = [
    { id: 1, name: '客服对话模板', desc: '专业的客服对话提示词模板', category: '客服', tags: ['客服', '对话', '通用'], version: 'v1.2', status: 'published', usage: 12847, agents: 3, creator: 'admin', updated: '2026-12-16', vars: [['company', 'string', '公司名称', true], ['product', 'string', '产品名称', true]], content: '# 角色设定\n你是{{company}}的专业客服人员，负责{{product}}的售前售后咨询。\n\n# 任务要求\n1. 保持友好、专业的态度\n2. 准确回答客户问题\n3. 必要时转人工客服\n4. 记录客户反馈\n\n# 约束条件\n- 不讨论竞品\n- 不承诺未确认的功能\n- 保护客户隐私\n\n# 当前产品\n{{product}}\n\n# 回答格式\n请用简洁、清晰的语言回答，必要时使用列表或分点说明。' },
    { id: 2, name: '代码审查提示词', desc: '用于代码质量和安全审查', category: '开发', tags: ['代码', '审查', '开发'], version: 'v2.0', status: 'published', usage: 8234, agents: 2, creator: 'admin', updated: '2026-12-14', vars: [], content: '# 角色设定\n你是一个资深的代码审查专家，精通多种编程语言和最佳实践。\n\n# 审查重点\n1. 代码质量：可读性、可维护性、复杂度\n2. 安全问题：SQL 注入、XSS、CSRF 等\n3. 性能优化：算法效率、资源使用\n4. 最佳实践：设计模式、编码规范\n\n# 输出格式\n## 问题列表\n- [严重/警告/建议] 问题描述\n## 总体评价\n代码质量评分：X/10' },
    { id: 3, name: '文案生成模板', desc: '营销文案和创意内容生成', category: '营销', tags: ['营销', '文案', '创作'], version: 'v1.5', status: 'published', usage: 6340, agents: 1, creator: 'admin', updated: '2026-12-10', vars: [['topic', 'string', '文案主题', true], ['type', 'string', '文案类型', true], ['audience', 'string', '目标受众', true], ['tone', 'string', '品牌调性', false]], content: '# 角色设定\n你是一个创意文案专家，擅长撰写吸引人的营销内容。\n\n# 任务目标\n根据{{topic}}生成{{type}}文案。\n\n# 目标受众\n{{audience}}\n\n# 品牌调性\n{{tone}}' },
    { id: 4, name: '数据分析提示', desc: '数据分析和洞察生成', category: '分析', tags: ['数据', '分析', '报告'], version: 'v1.0', status: 'published', usage: 4521, agents: 1, creator: 'admin', updated: '2026-12-06', vars: [], content: '# 角色设定\n你是一个数据分析专家，擅长从数据中提取洞察和建议。' },
    { id: 5, name: '翻译助手', desc: '多语言翻译提示词', category: '工具', tags: ['翻译', '多语言'], version: 'v1.3', status: 'published', usage: 7890, agents: 1, creator: 'admin', updated: '2026-12-08', vars: [], content: '# 角色设定\n你是一个专业翻译，在保持原意和语气的前提下将文本翻译为目标语言。' },
    { id: 6, name: '售后服务模板', desc: '售后问题处理提示词', category: '客服', tags: ['售后', '客服'], version: 'v1.1', status: 'published', usage: 5678, agents: 2, creator: 'admin', updated: '2026-12-04', vars: [], content: '# 角色设定\n你是售后服务专家，负责处理退换货、投诉与使用问题。' },
    { id: 7, name: 'SQL生成助手', desc: '自然语言转 SQL 查询', category: '开发', tags: ['SQL', '开发'], version: 'v1.2', status: 'published', usage: 3456, agents: 1, creator: 'admin', updated: '2026-12-02', vars: [['db_type', 'string', '数据库类型', false], ['schema', 'text', '表结构信息', true]], content: '# 角色设定\n你是一名 SQL 专家，根据{{schema}}将自然语言转换为 {{db_type}} 查询语句。' },
    { id: 8, name: '邮件回复模板', desc: '专业邮件回复生成', category: '工具', tags: ['邮件', '写作'], version: 'v1.0', status: 'published', usage: 2890, agents: 1, creator: 'admin', updated: '2026-11-28', vars: [], content: '# 角色设定\n你是一名商务沟通助手，负责撰写专业、得体的邮件回复。' },
    { id: 9, name: '文档摘要生成', desc: '提取文档关键信息', category: '分析', tags: ['摘要', '文档'], version: 'v1.1', status: 'published', usage: 4123, agents: 1, creator: 'admin', updated: '2026-11-25', vars: [], content: '# 角色设定\n你是一名文档分析师，用于提取文档关键信息并生成结构化摘要。' },
    { id: 10, name: '会议纪要模板', desc: '会议记录和待办事项提取', category: '工具', tags: ['会议', '纪要'], version: 'v1.0', status: 'draft', usage: 0, agents: 0, creator: 'admin', updated: '2026-12-18', vars: [], content: '# 角色设定\n你是一名会议秘书，根据会议记录生成纪要与待办事项。' }
  ];

  const PROMPT_VERSIONS = [
    { version: 'v1.2', current: true, changelog: '补充转人工客服与反馈记录要求', by: 'admin', at: '2026-12-16 14:30' },
    { version: 'v1.1', current: false, changelog: '新增回答格式约束，调整变量命名', by: 'admin', at: '2026-12-01 10:15' },
    { version: 'v1.0', current: false, changelog: '首次发布', by: 'admin', at: '2026-11-18 09:00' }
  ];

  /* ---- 知识库 ---- */
  const KBS = [
    { id: 1, name: '产品文档知识库', desc: '包含所有产品相关的技术文档、用户手册和 API 文档', status: 'ready', docs: 156, segs: 3420, size: '245.6 MB', emb: 'text-embedding-ada-002', agents: 3, creator: 'admin', updated: '2026-12-16', chunk: '递归分段 · 512 / 64', topK: 5, threshold: 0.70 },
    { id: 2, name: '客服问答库', desc: '客户常见问题及标准答案，用于客服 Agent 快速响应', status: 'ready', docs: 89, segs: 1567, size: '128.3 MB', emb: 'text-embedding-ada-002', agents: 2, creator: 'admin', updated: '2026-12-15', chunk: '按标题分段 · 256 / 32', topK: 4, threshold: 0.72 },
    { id: 3, name: '技术支持知识库', desc: '技术故障排查、解决方案和最佳实践文档', status: 'ready', docs: 234, segs: 5678, size: '412.8 MB', emb: 'text-embedding-3-small', agents: 4, creator: 'admin', updated: '2026-12-14', chunk: '递归分段 · 768 / 96', topK: 6, threshold: 0.68 },
    { id: 4, name: '销售话术库', desc: '销售场景话术、产品介绍和案例分享', status: 'ready', docs: 67, segs: 892, size: '76.4 MB', emb: 'text-embedding-ada-002', agents: 1, creator: 'lisi', updated: '2026-12-12', chunk: '递归分段 · 512 / 64', topK: 3, threshold: 0.70 },
    { id: 5, name: '法律法规库', desc: '相关行业法律法规、合规要求和政策文件', status: 'ready', docs: 123, segs: 2890, size: '198.7 MB', emb: 'text-embedding-ada-002', agents: 2, creator: 'admin', updated: '2026-12-10', chunk: '递归分段 · 512 / 64', topK: 5, threshold: 0.75 },
    { id: 6, name: '培训教材库', desc: '员工培训资料、课程内容和考核题库', status: 'ready', docs: 98, segs: 2134, size: '167.2 MB', emb: 'text-embedding-ada-002', agents: 2, creator: 'lisi', updated: '2026-12-08', chunk: '按标题分段 · 512 / 64', topK: 4, threshold: 0.70 },
    { id: 7, name: '竞品分析库', desc: '竞争对手产品分析、市场调研和行业报告', status: 'ready', docs: 145, segs: 3245, size: '289.5 MB', emb: 'text-embedding-3-small', agents: 3, creator: 'wangwu', updated: '2026-12-06', chunk: '递归分段 · 768 / 96', topK: 5, threshold: 0.70 },
    { id: 8, name: '内部流程库', desc: '公司内部工作流程、审批制度和操作规范', status: 'ready', docs: 76, segs: 1456, size: '112.3 MB', emb: 'text-embedding-ada-002', agents: 1, creator: 'admin', updated: '2026-12-04', chunk: '递归分段 · 512 / 64', topK: 3, threshold: 0.70 },
    { id: 9, name: '行业知识库', desc: '行业动态、专业术语和领域知识', status: 'indexing', docs: 189, segs: 4123, size: '356.8 MB', emb: 'text-embedding-3-small', agents: 0, creator: 'admin', updated: '2026-12-18', chunk: '递归分段 · 1024 / 128', topK: 6, threshold: 0.68 }
  ];

  const DOCS = [
    { id: 1, name: 'API文档v2.0.pdf', type: 'PDF', size: '2.4 MB', status: 'completed', segs: 128, words: 15600, by: 'admin', at: '2026-12-16 09:15' },
    { id: 2, name: '产品用户手册.docx', type: 'DOCX', size: '5.8 MB', status: 'completed', segs: 342, words: 42000, by: 'admin', at: '2026-12-15 16:40' },
    { id: 3, name: '架构设计说明.md', type: 'MD', size: '128 KB', status: 'completed', segs: 46, words: 8600, by: 'zhangsan', at: '2026-12-14 11:20' },
    { id: 4, name: '常见问题FAQ.pdf', type: 'PDF', size: '1.2 MB', status: 'completed', segs: 88, words: 9800, by: 'lisi', at: '2026-12-12 14:05' },
    { id: 5, name: '功能更新日志.txt', type: 'TXT', size: '64 KB', status: 'processing', segs: 0, words: 5200, by: 'admin', at: '2026-12-18 09:42' },
    { id: 6, name: '部署运维手册.docx', type: 'DOCX', size: '9.6 MB', status: 'failed', segs: 0, words: 0, by: 'wangwu', at: '2026-12-17 15:30', error: '文件解析失败：文档加密，无法读取内容' }
  ];

  const SEGMENTS = [
    { pos: 1, words: 186, tokens: 212, hits: 342, content: '辰光 Agent 平台提供 Agent 全生命周期管理能力，支持对话型、工具型、分析型、创作型与工作流型五类 Agent。每个 Agent 可独立配置模型参数、系统提示词、知识库检索与工具列表。' },
    { pos: 2, words: 204, tokens: 238, hits: 287, content: '知识库（RAG）模块支持文档上传、自动分段与向量化检索。上传的文档会经 MinIO 对象存储保存，后台异步完成解析、分段与向量索引构建，状态依次为 待处理 → 处理中 → 已完成。' },
    { pos: 3, words: 172, tokens: 195, hits: 251, content: '平台所有接口统一挂载在 /api/v1 前缀下，响应体采用 {code, message, data} 统一结构。认证失败返回 HTTP 401，授权失败返回 HTTP 403，其余业务异常保持 HTTP 200 + 业务码。' },
    { pos: 4, words: 198, tokens: 224, hits: 219, content: '权限码采用“资源:动作”细粒度格式，资源名使用单数英文名词（user、role、permission、provider、model、prompt、knowledge、tool、agent），通用动作为 read / create / update / delete。' },
    { pos: 5, words: 156, tokens: 181, hits: 198, content: '超级管理员（users.is_superuser = true）绕过权限码校验，拥有全部功能权限；已禁用用户即使在认证阶段也会被拒绝并返回 HTTP 401，不进入权限判定。' }
  ];

  /* ---- 工具 ---- */
  const TOOLS = [
    { id: 1, name: '天气查询', desc: '查询指定城市的实时天气和未来 7 天天气预报', type: 'http_api', status: 'enabled', calls: 15678, success: 98.5, latency: 245, agents: 5, creator: 'admin', updated: '2026-12-15', method: 'GET', url: 'https://api.weatherapi.com/v1/current.json', params: [['city', 'string', '城市名称，如 杭州'], ['days', 'number', '预报天数，1-7，默认 1']] },
    { id: 2, name: '数据库查询', desc: '执行 SQL 查询并返回结果，支持 MySQL 和 PostgreSQL', type: 'custom_function', status: 'enabled', calls: 8934, success: 99.2, latency: 156, agents: 3, creator: 'zhangsan', updated: '2026-12-16', method: 'POST', url: 'internal://sql.executor', params: [['sql', 'string', '只读 SQL 语句'], ['database', 'string', '目标数据库标识']] },
    { id: 3, name: '邮件发送', desc: '发送电子邮件，支持 HTML 格式和附件', type: 'http_api', status: 'enabled', calls: 23456, success: 97.8, latency: 892, agents: 7, creator: 'lisi', updated: '2026-12-14', method: 'POST', url: 'https://mail.example.com/api/send', params: [['to', 'string', '收件人邮箱'], ['subject', 'string', '邮件主题'], ['body', 'text', '邮件正文（HTML）']] },
    { id: 4, name: '文件上传', desc: '上传文件到云存储，支持多种文件格式', type: 'custom_function', status: 'enabled', calls: 12345, success: 99.5, latency: 1234, agents: 4, creator: 'wangwu', updated: '2026-12-17', method: 'POST', url: 'internal://storage.upload', params: [['path', 'string', '目标路径'], ['content', 'text', '文件内容']] },
    { id: 5, name: '网页抓取', desc: '抓取网页内容并提取结构化数据', type: 'custom_function', status: 'enabled', calls: 6789, success: 96.3, latency: 2345, agents: 2, creator: 'zhangsan', updated: '2026-12-13', method: 'GET', url: 'internal://crawler.fetch', params: [['url', 'string', '目标网页地址'], ['selector', 'string', '内容选择器（可选）']] },
    { id: 6, name: '图片识别', desc: '识别图片中的文字、物体和场景', type: 'http_api', status: 'enabled', calls: 9876, success: 98.9, latency: 567, agents: 6, creator: 'admin', updated: '2026-12-15', method: 'POST', url: 'https://vision.example.com/v1/recognize', params: [['image_url', 'string', '图片地址'], ['mode', 'string', '识别模式：ocr / object / scene']] },
    { id: 7, name: '语音合成', desc: '将文本转换为语音，支持多种语言和音色', type: 'http_api', status: 'enabled', calls: 5432, success: 99.1, latency: 1456, agents: 3, creator: 'lisi', updated: '2026-12-11', method: 'POST', url: 'https://tts.example.com/v1/synthesize', params: [['text', 'string', '待合成文本'], ['voice', 'string', '音色，如 zh-CN-Xiaoxiao']] },
    { id: 8, name: '翻译服务', desc: '多语言翻译，支持 100+ 语言互译', type: 'http_api', status: 'enabled', calls: 18765, success: 98.7, latency: 234, agents: 8, creator: 'wangwu', updated: '2026-12-17', method: 'POST', url: 'https://translate.example.com/v1/text', params: [['text', 'string', '原文'], ['target', 'string', '目标语言代码']] },
    { id: 9, name: '短信发送', desc: '发送短信验证码和通知消息', type: 'http_api', status: 'disabled', calls: 4321, success: 99.3, latency: 312, agents: 2, creator: 'admin', updated: '2026-12-01', method: 'POST', url: 'https://sms.example.com/v1/send', params: [['phone', 'string', '手机号'], ['template', 'string', '模板编号']] },
    { id: 10, name: '支付接口', desc: '发起支付与查询订单状态', type: 'http_api', status: 'disabled', calls: 2103, success: 98.1, latency: 678, agents: 1, creator: 'admin', updated: '2026-11-28', method: 'POST', url: 'https://pay.example.com/v1/orders', params: [['order_no', 'string', '订单号'], ['amount', 'number', '金额（元）']] },
    { id: 11, name: '日历管理', desc: '创建、查询和删除日程事件', type: 'builtin', status: 'enabled', calls: 3456, success: 99.6, latency: 45, agents: 3, creator: 'admin', updated: '2026-12-09', method: '—', url: '—', params: [['title', 'string', '日程标题'], ['start', 'string', '开始时间 ISO 8601']] },
    { id: 12, name: '数据导出', desc: '将查询结果导出为 CSV / Excel 文件', type: 'builtin', status: 'enabled', calls: 2876, success: 98.8, latency: 980, agents: 2, creator: 'lisi', updated: '2026-12-07', method: '—', url: '—', params: [['dataset', 'string', '数据集名称'], ['format', 'string', 'csv / xlsx']] }
  ];

  /* ---- 对话日志 ---- */
  const CONVS = [
    { id: 1, agent: '智能客服助手', user: '张三', status: 'completed', turns: 5, tokens: 1234, cost: 0.0234, dur: 45, score: 5, started: '2026-12-18 10:30', tags: ['售后', '退款'] },
    { id: 2, agent: '技术支持专家', user: '李四', status: 'completed', turns: 8, tokens: 2456, cost: 0.0467, dur: 120, score: 4, started: '2026-12-18 09:15', tags: ['技术', '故障'] },
    { id: 3, agent: '销售顾问', user: '王五', status: 'active', turns: 3, tokens: 876, cost: 0.0167, dur: 0, score: 0, started: '2026-12-18 11:20', tags: ['咨询', '产品'] },
    { id: 4, agent: '智能客服助手', user: '赵六', status: 'completed', turns: 12, tokens: 3456, cost: 0.0656, dur: 180, score: 3, started: '2026-12-18 08:45', tags: ['投诉', '处理'] },
    { id: 5, agent: '数据分析师', user: '孙七', status: 'failed', turns: 2, tokens: 456, cost: 0.0087, dur: 15, score: 0, started: '2026-12-17 16:30', tags: ['数据', '分析'], error: '模型调用超时' },
    { id: 6, agent: '智能客服助手', user: '周八', status: 'completed', turns: 6, tokens: 1560, cost: 0.0296, dur: 62, score: 5, started: '2026-12-17 15:10', tags: ['咨询'] },
    { id: 7, agent: '知识问答助手', user: '吴九', status: 'completed', turns: 4, tokens: 980, cost: 0.0186, dur: 38, score: 4, started: '2026-12-17 14:02', tags: ['知识库'] },
    { id: 8, agent: '翻译助手Agent', user: '郑十', status: 'completed', turns: 2, tokens: 640, cost: 0.0121, dur: 12, score: 5, started: '2026-12-17 11:45', tags: ['翻译'] }
  ];

  const TURNS = [
    { role: 'user', who: '张三', time: '10:30:00', tokens: 8, content: '我想申请退款' },
    { role: 'assistant', who: '智能客服助手', time: '10:30:05', tokens: 32, content: '好的，我来帮您处理退款申请。请问您的订单号是多少？' },
    { role: 'user', who: '张三', time: '10:30:15', tokens: 18, content: '订单号是 ORD20261218001' },
    { role: 'assistant', who: '智能客服助手', time: '10:30:25', tokens: 56, content: '我已经查询到您的订单信息。订单金额为 299 元，购买日期为 2026 年 12 月 15 日。请问退款原因是什么？', tool: { name: '数据库查询', dur: 156, sql: 'SELECT * FROM orders WHERE order_no = \'ORD20261218001\'', out: '{ "amount": 299, "date": "2026-12-15" }' } },
    { role: 'user', who: '张三', time: '10:30:35', tokens: 12, content: '产品与描述不符' }
  ];

  const TRACE = [
    { kind: 'receive', title: 'receive', desc: '接收用户消息，会话上下文 5 轮', ms: 2 },
    { kind: 'retrieval', title: 'retrieval', desc: '检索「客服问答库」命中 3 个分段，最高相似度 0.86', ms: 48 },
    { kind: 'tool_call', title: 'tool_call', desc: '调用工具「数据库查询」，输入 orders / order_no', ms: 156 },
    { kind: 'prompt_build', title: 'prompt_build', desc: '拼装系统提示词 + 检索片段 + 历史对话，共 1,482 tokens', ms: 5 },
    { kind: 'llm_call', title: 'llm_call', desc: 'GPT-4 生成回复，输出 168 tokens', ms: 1120 },
    { kind: 'response', title: 'response', desc: '返回最终回复，触发工单创建建议', ms: 40 }
  ];

  /* 其余会话的对话记录 / 链路追踪（会话 #1 复用上方 TURNS / TRACE） */
  const CONV_DETAIL = {
    2: {
      turns: [
        { role: 'user', who: '李四', time: '09:15:00', tokens: 14, content: '系统登录后一直提示 token 失效，重启也没用' },
        { role: 'assistant', who: '技术支持专家', time: '09:15:06', tokens: 48, content: '我先查一下该账号最近的登录与令牌刷新记录，请提供账号名。' },
        { role: 'user', who: '李四', time: '09:15:20', tokens: 9, content: '账号是 lisi' },
        { role: 'assistant', who: '技术支持专家', time: '09:15:31', tokens: 96, content: '记录显示今天 08:52 有一次令牌提前失效，原因是客户端与服务端时间偏差超过 5 分钟。建议校准设备时间后重新登录。', tool: { name: '日志检索', dur: 412, sql: 'query=user:lisi AND event:token_expired', out: '{ "count": 1, "clock_skew_s": 372 }' } },
        { role: 'user', who: '李四', time: '09:16:02', tokens: 16, content: '校准后确实正常了，谢谢' }
      ],
      trace: [
        { kind: 'receive', title: 'receive', desc: '接收用户消息，会话上下文 5 轮', ms: 2 },
        { kind: 'tool_call', title: 'tool_call', desc: '调用工具「日志检索」，输入 user / event', ms: 412 },
        { kind: 'prompt_build', title: 'prompt_build', desc: '拼装系统提示词 + 排障知识片段，共 2,140 tokens', ms: 6 },
        { kind: 'llm_call', title: 'llm_call', desc: 'GPT-4 生成回复，输出 224 tokens', ms: 1080 },
        { kind: 'response', title: 'response', desc: '返回最终回复，建议校准客户端时间', ms: 38 }
      ]
    },
    3: {
      turns: [
        { role: 'user', who: '王五', time: '11:20:00', tokens: 11, content: '企业版和专业版在并发上有什么区别？' },
        { role: 'assistant', who: '销售顾问', time: '11:20:07', tokens: 42, content: '企业版默认 50 并发，专业版 10 并发，都可以按需扩容。' }
      ],
      trace: [
        { kind: 'receive', title: 'receive', desc: '接收用户消息，会话上下文 3 轮', ms: 1 },
        { kind: 'retrieval', title: 'retrieval', desc: '检索「产品报价库」命中 2 个分段，最高相似度 0.91', ms: 36 },
        { kind: 'llm_call', title: 'llm_call', desc: 'GPT-4 生成回复，输出 96 tokens', ms: 640 },
        { kind: 'response', title: 'response', desc: '返回最终回复（会话进行中）', ms: 22 }
      ]
    },
    4: {
      turns: [
        { role: 'user', who: '赵六', time: '08:45:00', tokens: 22, content: '我上周提交的投诉到现在没人处理' },
        { role: 'assistant', who: '智能客服助手', time: '08:45:08', tokens: 64, content: '非常抱歉。我查到工单 TK20261211007 仍在待分配状态，已为您标记加急并升级到二线。', tool: { name: '工单查询', dur: 188, sql: "SELECT * FROM tickets WHERE no = 'TK20261211007'", out: '{ "status": "pending", "level": "normal" }' } },
        { role: 'user', who: '赵六', time: '08:46:30', tokens: 15, content: '希望今天就有人联系我' }
      ],
      trace: [
        { kind: 'receive', title: 'receive', desc: '接收用户消息，会话上下文 12 轮', ms: 3 },
        { kind: 'retrieval', title: 'retrieval', desc: '检索「投诉处理规范」命中 4 个分段，最高相似度 0.88', ms: 62 },
        { kind: 'tool_call', title: 'tool_call', desc: '调用工具「工单查询」并升级工单等级', ms: 188 },
        { kind: 'prompt_build', title: 'prompt_build', desc: '拼装系统提示词 + 历史对话，共 3,910 tokens', ms: 9 },
        { kind: 'llm_call', title: 'llm_call', desc: 'GPT-4 生成回复，输出 312 tokens', ms: 1240 },
        { kind: 'response', title: 'response', desc: '返回最终回复，已升级工单等级', ms: 55 }
      ]
    },
    5: {
      turns: [
        { role: 'user', who: '孙七', time: '16:30:00', tokens: 18, content: '帮我分析一下上季度的复购率' },
        { role: 'assistant', who: '数据分析师', time: '16:30:06', tokens: 27, content: '正在连接数据仓库读取订单表…' }
      ],
      trace: [
        { kind: 'receive', title: 'receive', desc: '接收用户消息，会话上下文 2 轮', ms: 2 },
        { kind: 'tool_call', title: 'tool_call', desc: '调用工具「SQL 查询」连接数据仓库', ms: 15000 },
        { kind: 'llm_call', title: 'llm_call', desc: '模型调用超时（上游 504），会话终止', ms: 0 }
      ]
    },
    6: {
      turns: [
        { role: 'user', who: '周八', time: '15:10:00', tokens: 10, content: '订单 ORD20261215002 什么时候发货' },
        { role: 'assistant', who: '智能客服助手', time: '15:10:06', tokens: 38, content: '该订单已于 12 月 16 日发出，物流单号 SF1234567890。', tool: { name: '数据库查询', dur: 142, sql: "SELECT * FROM orders WHERE order_no = 'ORD20261215002'", out: '{ "shipped_at": "2026-12-16", "carrier": "SF" }' } },
        { role: 'user', who: '周八', time: '15:11:12', tokens: 8, content: '好的，谢谢' }
      ],
      trace: [
        { kind: 'receive', title: 'receive', desc: '接收用户消息，会话上下文 6 轮', ms: 2 },
        { kind: 'tool_call', title: 'tool_call', desc: '调用工具「数据库查询」，输入 orders / order_no', ms: 142 },
        { kind: 'prompt_build', title: 'prompt_build', desc: '拼装系统提示词 + 历史对话，共 1,860 tokens', ms: 4 },
        { kind: 'llm_call', title: 'llm_call', desc: 'GPT-4 生成回复，输出 120 tokens', ms: 780 },
        { kind: 'response', title: 'response', desc: '返回最终回复', ms: 30 }
      ]
    },
    7: {
      turns: [
        { role: 'user', who: '吴九', time: '14:02:00', tokens: 12, content: '差旅报销标准是多少？' },
        { role: 'assistant', who: '知识问答助手', time: '14:02:05', tokens: 54, content: '根据《差旅管理制度》第 3 条：一线城市住宿上限 600 元/晚，其他城市 400 元/晚。', tool: { name: '知识库检索', dur: 96, sql: 'kb=制度文档 query=差旅报销标准', out: '[{ "doc": "差旅管理制度", "score": 0.93 }]' } }
      ],
      trace: [
        { kind: 'receive', title: 'receive', desc: '接收用户消息，会话上下文 4 轮', ms: 1 },
        { kind: 'retrieval', title: 'retrieval', desc: '检索「制度文档」命中 2 个分段，最高相似度 0.93', ms: 96 },
        { kind: 'prompt_build', title: 'prompt_build', desc: '拼装系统提示词 + 检索片段，共 1,120 tokens', ms: 4 },
        { kind: 'llm_call', title: 'llm_call', desc: 'GPT-4 生成回复，输出 104 tokens', ms: 690 },
        { kind: 'response', title: 'response', desc: '返回最终回复并附带原文出处', ms: 26 }
      ]
    },
    8: {
      turns: [
        { role: 'user', who: '郑十', time: '11:45:00', tokens: 16, content: '把这句翻译成英文：请查收附件中的合同' },
        { role: 'assistant', who: '翻译助手Agent', time: '11:45:04', tokens: 21, content: 'Please find the contract in the attachment.' }
      ],
      trace: [
        { kind: 'receive', title: 'receive', desc: '接收用户消息，会话上下文 2 轮', ms: 1 },
        { kind: 'llm_call', title: 'llm_call', desc: 'GPT-4 生成译文，输出 42 tokens', ms: 420 },
        { kind: 'response', title: 'response', desc: '返回最终译文', ms: 18 }
      ]
    }
  };

  /* ---- 数据统计 ---- */
  const TREND = [
    { date: '12-12', calls: 10234, tokens: 1890000 },
    { date: '12-13', calls: 11456, tokens: 2100000 },
    { date: '12-14', calls: 9876, tokens: 1950000 },
    { date: '12-15', calls: 12345, tokens: 2250000 },
    { date: '12-16', calls: 11234, tokens: 2050000 },
    { date: '12-17', calls: 13456, tokens: 2400000 },
    { date: '12-18', calls: 12847, tokens: 2300000 }
  ];

  const ANALYTICS = {
    overview: { calls: 125678, tokens: 45678901, cost: 1234.56, latency: 1.2, success: 98.5 },
    byAgent: [
      ['智能客服助手', 45678, 12345678, 456.78, 98.9],
      ['技术支持专家', 23456, 6789012, 234.56, 98.2],
      ['销售顾问', 18765, 5432109, 187.65, 99.1],
      ['数据分析师', 12345, 3456789, 123.45, 97.8],
      ['内容创作助手', 9876, 2876543, 98.76, 98.5]
    ],
    byModel: [
      ['GPT-4', 56789, 18765432, 678.90, 1.5],
      ['GPT-3.5 Turbo', 45678, 15432109, 345.67, 0.8],
      ['Claude 3 Opus', 23456, 11234567, 210.01, 1.2]
    ],
    cost: { overview: { total: 1234.56, model: 987.65, tool: 123.45, storage: 98.76, other: 24.70 }, change: 12.4, previous: 1098.76, forecast: 1356.78 },
    costDaily: [
      ['12-12', 45.67, 36.54, 4.57, 3.65, 0.91],
      ['12-13', 52.34, 41.87, 5.23, 4.19, 1.05],
      ['12-14', 48.90, 39.12, 4.89, 3.91, 0.98],
      ['12-15', 34.56, 27.65, 3.46, 2.77, 0.68],
      ['12-16', 67.89, 54.31, 6.79, 5.43, 1.36],
      ['12-17', 56.78, 45.42, 5.68, 4.54, 1.14],
      ['12-18', 42.34, 33.87, 4.23, 3.39, 0.85]
    ],
    costByModel: [['GPT-4', 678.90, 68.7, 56789], ['GPT-3.5 Turbo', 345.67, 35.0, 45678], ['Claude 3 Opus', 210.01, 21.3, 23456]],
    costByAgent: [['智能客服助手', 456.78, 37.0], ['技术支持专家', 234.56, 19.0], ['销售顾问', 187.65, 15.2], ['数据分析师', 123.45, 10.0], ['内容创作助手', 98.76, 8.0]],
    costByTool: [['数据库查询', 45.67, 8934], ['邮件发送', 34.56, 23456], ['网页抓取', 23.45, 6789], ['天气查询', 19.77, 15678]],
    eval: { avg: 4.3, total: 8765, positive: 87.6, negative: 5.4, neutral: 7.0, dist: [['5 星', 4567], ['4 星', 2345], ['3 星', 1234], ['2 星', 456], ['1 星', 163]] },
    evalByAgent: [['智能客服助手', 4.5, 3456, 89.2], ['技术支持专家', 4.2, 2345, 85.6], ['销售顾问', 4.6, 1876, 91.3], ['数据分析师', 3.9, 876, 78.9], ['内容创作助手', 4.4, 1212, 88.1]],
    issues: [['响应速度慢', 234, 26.7], ['答案不准确', 189, 21.6], ['理解有偏差', 156, 17.8], ['功能不完善', 123, 14.0], ['其他问题', 98, 11.2]]
  };

  /* ---- 系统：API 密钥 / 审计 / 告警 ---- */
  const API_KEYS = [
    { id: 1, name: '生产环境密钥', key: 'sk-prod-••••••••••••abc123', status: 'active', scopes: 'agent:read、agent:start', limit: 1000, calls: 45678, last: '2026-12-18 10:30', expires: '2027-12-18' },
    { id: 2, name: '测试环境密钥', key: 'sk-test-••••••••••••def456', status: 'active', scopes: '*', limit: 100, calls: 8934, last: '2026-12-18 09:15', expires: '2027-06-18' },
    { id: 3, name: '第三方集成密钥', key: 'sk-intg-••••••••••••ghi789', status: 'active', scopes: 'agent:read', limit: 500, calls: 23456, last: '2026-12-17 16:45', expires: '2026-12-31' },
    { id: 4, name: '临时测试密钥', key: 'sk-temp-••••••••••••jkl012', status: 'expired', scopes: 'agent:read', limit: 50, calls: 234, last: '2026-12-01 10:20', expires: '2026-12-05' }
  ];

  const AUDIT = [
    { id: 1, user: 'admin', action: 'agent.create', target: '新建智能助手', ip: '192.168.1.100', status: 'success', at: '2026-12-18 10:30' },
    { id: 2, user: 'zhangsan', action: 'knowledge.upload', target: '产品文档知识库 / API文档v2.0.pdf', ip: '192.168.1.101', status: 'success', at: '2026-12-18 09:15' },
    { id: 3, user: 'lisi', action: 'user.login', target: 'lisi', ip: '192.168.1.102', status: 'success', at: '2026-12-18 08:45' },
    { id: 4, user: 'wangwu', action: 'agent.delete', target: '旧版助手', ip: '192.168.1.103', status: 'success', at: '2026-12-17 16:30' },
    { id: 5, user: 'admin', action: 'role.assign', target: 'operator → 40 项权限', ip: '192.168.1.100', status: 'success', at: '2026-12-17 15:20' },
    { id: 6, user: 'zhaoliu', action: 'user.login', target: 'zhaoliu', ip: '192.168.1.108', status: 'failed', at: '2026-12-17 11:05' },
    { id: 7, user: 'admin', action: 'apikey.create', target: '生产环境密钥', ip: '192.168.1.100', status: 'success', at: '2026-12-16 14:10' },
    { id: 8, user: 'zhangsan', action: 'tool.update', target: '数据库查询', ip: '192.168.1.101', status: 'success', at: '2026-12-16 10:42' }
  ];

  const ALERTS = [
    { id: 1, metric: '错误率', op: '>', threshold: 10, unit: '%', duration: '5 分钟', channel: '邮件 + 站内通知', status: 'active', triggered: 3, last: '14:32' },
    { id: 2, metric: 'P95 响应时间', op: '>', threshold: 8, unit: '秒', duration: '10 分钟', channel: '站内通知', status: 'active', triggered: 1, last: '13:15' },
    { id: 3, metric: 'Token 月度用量', op: '≥', threshold: 80, unit: '%', duration: '即时', channel: '邮件', status: 'active', triggered: 1, last: '12:00' },
    { id: 4, metric: '接口失败率', op: '>', threshold: 5, unit: '%', duration: '3 分钟', channel: 'Webhook', status: 'paused', triggered: 0, last: '11:30' }
  ];

  const DASH_ALERTS = [
    { level: 'warn', msg: '邮件处理Agent 错误率超过 10%', meta: '告警 · 14:32 · 处理中' },
    { level: 'warn', msg: 'Token 月度配额已使用 78%', meta: '告警 · 13:15 · 处理中' },
    { level: 'info', msg: '产品文档知识库 RAG 索引更新完成', meta: '通知 · 12:00 · 已恢复' },
    { level: 'ok', msg: '数据分析Agent 连接超时已自动恢复', meta: '通知 · 11:30 · 已恢复' },
    { level: 'info', msg: '系统自动备份完成（chenguang.db）', meta: '通知 · 10:45 · 已完成' }
  ];

  const USAGE = [
    { name: 'Token 月度配额', used: '78.0 万', total: '100 万 tokens', pct: 78 },
    { name: '存储空间', used: '6.2 GB', total: '10 GB', pct: 62 },
    { name: '并发连接数', used: '40', total: '100 个', pct: 40 },
    { name: '知识库数量', used: '9', total: '20 个', pct: 45 }
  ];

  /* ---- 原型角色切换器（仅用于演示菜单/按钮权限显隐） ---- */
  const PERSONAS = {
    admin: { label: 'admin（超级管理员）', superuser: true, codes: [] },
    operator: { label: 'operator（40 码）', superuser: false, codes: OPERATOR_CODES.slice() },
    agent_reader: { label: 'agent_reader（仅 agent:read）', superuser: false, codes: ['agent:read'] },
    provider_reader: { label: 'provider_reader（仅 provider:read）', superuser: false, codes: ['provider:read'] },
    no_permission: { label: 'no_permission（无权限）', superuser: false, codes: [] }
  };

  CG.PERMS = PERMS;
  CG.ALL_CODES = ALL_CODES;
  CG.OPERATOR_CODES = OPERATOR_CODES;
  CG.RES_LABEL = RES_LABEL;
  CG.ROLES = ROLES;
  CG.USERS = USERS;
  CG.AGENTS = AGENTS;
  CG.AGENT_VERSIONS = AGENT_VERSIONS;
  CG.PROVIDERS = PROVIDERS;
  CG.MODELS = MODELS;
  CG.PROMPTS = PROMPTS;
  CG.PROMPT_VERSIONS = PROMPT_VERSIONS;
  CG.KBS = KBS;
  CG.DOCS = DOCS;
  CG.SEGMENTS = SEGMENTS;
  CG.TOOLS = TOOLS;
  CG.CONVS = CONVS;
  CG.TURNS = TURNS;
  CG.TRACE = TRACE;
  CG.CONV_DETAIL = CONV_DETAIL;
  CG.TREND = TREND;
  CG.ANALYTICS = ANALYTICS;
  CG.API_KEYS = API_KEYS;
  CG.AUDIT = AUDIT;
  CG.ALERTS = ALERTS;
  CG.DASH_ALERTS = DASH_ALERTS;
  CG.USAGE = USAGE;
  CG.PERSONAS = PERSONAS;
})();
