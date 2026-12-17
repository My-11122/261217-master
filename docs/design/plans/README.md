# 辰光Agent平台 V2 设计计划书索引

本目录存放基于 `docs/prd/PROJECT_SPEC_V2.md` 编制的各模块实施计划书（命名规范：`[模块名称]-plan.md`）。每份计划书包含：

1. **架构设计**（模块职责、后端分层与依赖、前端服务/页面、接口与权限映射）
2. **UI 设计**（页面结构、按钮权限映射、静态 HTML+CSS+JS 原型交付）
3. **数据库设计**（概念模型类图 + 物理模型 ER 模型 + 表字段/约束）
4. **任务分解**（可执行的 TDD 步骤与提交点）
5. **验收对照**（映射 PRD AC 编号）

## 计划书清单

| 文件 | 模块 | 对应 PRD 范围 |
|------|------|--------------|
| [auth-plan.md](auth-plan.md) | 认证模块 | FR-1、7.1、7.3、AC-1～AC-5、AC-22 |
| [authorization-plan.md](authorization-plan.md) | 授权模块（权限校验依赖与 51 码目录） | 5.3、FR-2、6.2.1、AC-6～AC-10 |
| [data-sync-plan.md](data-sync-plan.md) | 权限数据初始化与存量同步 | 5.4、FR-3、AC-12 |
| [user-plan.md](user-plan.md) | 用户管理 | 6.2.1、6.4.1/6.4.2（用户）、AC-10、AC-19 |
| [role-plan.md](role-plan.md) | 角色管理 | 6.2.1、6.4.1/6.4.2（角色）、FR-3.5 |
| [permission-plan.md](permission-plan.md) | 权限管理 | 5.2、6.2.1、FR-3.5、AC-21 |
| [provider-plan.md](provider-plan.md) | 供应商管理 | 6.2.1、FR-4.3、FR-4.9、AC-19 |
| [model-plan.md](model-plan.md) | 模型管理 | 6.2.1、6.4.1/6.4.2（模型）、AC-19 |
| [prompt-plan.md](prompt-plan.md) | Prompt 管理 | 6.2.1、6.4.1/6.4.2（Prompt） |
| [knowledge-plan.md](knowledge-plan.md) | 知识库管理 | 6.2.1、FR-2.1、6.4.1/6.4.2（知识库）、AC-11 |
| [tool-plan.md](tool-plan.md) | 工具管理 | 6.2.1、FR-4.10、6.4.1/6.4.2（工具）、AC-20 |
| [agent-plan.md](agent-plan.md) | Agent 管理 | 6.2.1、6.4.1/6.4.2（Agent）、AC-6～AC-8 |
| [frontend-permission-plan.md](frontend-permission-plan.md) | 前端权限框架 | FR-4、6.4.1、AC-13～AC-19 |
| [ui-prototype-plan.md](ui-prototype-plan.md) | UI 原型设计（HTML+CSS+JS） | FR-4、6.4.2、AC-13/19/20 |
| [database-plan.md](database-plan.md) | 数据库设计（类图 + ER 模型） | 5.1、FR-3.5、AC-12、AC-21 |
| [test-plan.md](test-plan.md) | 测试（pytest 与手工验收） | 8 节测试、AC-1～AC-22、AC-18 |

## 技术架构基线（已确定）

- 前后端分离，非单体；无移动端/小程序。
- 前端：React 19 + TypeScript 5.9（严格模式）+ Vite 7 + React Router v7 + Tailwind CSS v4 + Shadcn UI；PC 端。
- 后端：Python 3.13 + FastAPI + SQLAlchemy 2.0（async）+ Pydantic v2；分层 API → Service → Repository。
- 数据库：本地默认 SQLite（`chenguang.db`），可选 MySQL；V2 不新增/修改表字段。
- 缓存/存储：fakeredis/Redis（验证码）、MinIO（知识库文档）。
- UI 原型：`docs/ui/*.html` 静态页面（HTML + CSS + 原生 JavaScript）；视觉基线以现有 `docs/ui/v1_dashboard.html` 的样式体系（蓝色系令牌，见 `ui-prototype-plan.md`）为准，`docs/design/ui/ChenguangAgentDesign.md` 仅作辅助参考且为既有未跟踪文件，不在本次提交范围。

## 全局实施约定

- 权限码 51 个，受保护接口 72 个；`admin` 51 码、`operator` 40 码（37 业务 + 3 只读）。
- 401：`{"code": 401, "message": "未登录或 token 已过期", "data": null}`（HTTP 401）。
- 403：`{"code": 403, "message": "无权限执行此操作", "data": null}`（HTTP 403）。
- 其它业务异常保持 HTTP 200 + 业务码。
- 日志不得输出完整 token、密码、验证码明文。
- 后端权限目录唯一来源：`src/core/permissions.py`（`PERMISSION_DEFS`、`ALL_PERMISSION_CODES`、`BUSINESS_PERMISSION_CODES`、`DEFAULT_ROLE_CODES`）；`init_data.py` 直接导入，不得另行维护副本。
- 提交规范：实际提交前须由用户指定 commit 消息，并逐文件 `git add <路径>`（禁止 `git add -A` / `git add .` / 整目录 add）；计划书任务中的 commit 消息为建议摘要，实施时以用户指定消息为准。
- 计划书只描述设计、接口签名、规则说明、测试断言与任务步骤，不包含可直接粘贴的功能实现代码（文中代码块均为签名或示意）。
- UI 原型色板以现有 `docs/ui/v1_dashboard.html` 的蓝色系样式变量为准（`#0F172A` 侧边栏、`#2563EB` 强调色、`#F1F5F9` 背景、圆角 8/6/4px），不按 `ChenguangAgentDesign.md` 推倒重做。

## 推荐实施顺序（按依赖）

0. `test-plan.md` Task 1（`test/conftest.py` 夹具）与 `database-plan.md` Task 2（SQLite 外键/权限与角色删除关联清理的唯一实现任务）
1. `frontend-permission-plan.md` Task 1～6（权限常量、`AuthContext`、403 页面、`PermissionGuard`、路由守卫、菜单过滤、`apiClient` 401/403；其中 Task 2 的认证服务/Login 对接与 Task 6 的 client.ts 是认证与授权前端提示的唯一实现位置）
2. `auth-plan.md`（其中 Task 5 为对接说明，不再单独改动文件）→ `authorization-plan.md`（Task 5 为前端 403 验证，不再单独改动文件）
3. `data-sync-plan.md`（权限目录与默认角色数据）
4. 各业务/系统模块计划（user → role → permission → provider → model → prompt → knowledge → tool → agent）；其中角色/权限删除关联清理由 `database-plan.md` Task 2 统一实现，模块计划只做验证
5. 模块前端页面任务（依赖 `frontend-permission-plan.md` Task 1～6）与 `ui-prototype-plan.md`
6. `test-plan.md` 全量验收（AC-11 回归、前端构建/lint、人工清单）
