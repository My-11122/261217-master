# PROJECT_SPEC_V2 审查记录

| 项目 | 内容 |
|------|------|
| 被审文档 | `docs/prd/PROJECT_SPEC_V2.md`（V2.0-r2） |
| 审查日期 | 2026-12-17 |
| 审查角色 | 独立审查（对照代码库逐项核查） + 文档作者复核修订 |
| 审查结论 | 无阻断级问题；10 项重要问题与 9 项建议均已修订或处置 |
| 用户审查状态 | ✅ 已通过（2026-12-17） |

---

## 1. 审查范围与方法

1. **自动审查**：委派独立审查者只读审查 PRD，对照当前代码逐项核查：
   - 权限目录（6.2.1）与 `src/modules/*/api.py` 全部路由的覆盖、方法与路径；
   - 现状描述与 `src/core/deps.py`、`src/core/exceptions.py`、`init_data.py`、`bootstrap_db.py`、`start.bat` 等代码事实；
   - 前端路由/菜单/按钮与 `app/src/App.tsx`、`layouts/DashboardLayout.tsx`、`pages/` 实际调用；
   - 需求完整性、内部一致性、可测试性与范围边界。
2. **作者复核**：对审查发现的证据逐项在仓库中验证（存量 `chenguang.db` 权限数据、`bootstrap_db.py` 逻辑、SQLite 外键配置、知识库上传依赖、测试文件、Mock 结构、前端入口等），再修订 PRD。

## 2. 独立审查已确认无问题项

- 6.2.1 权限目录覆盖全部 72 个权限校验接口及仅需登录的 `/users/me`（另 2 个验证码接口与登录接口为公开白名单），未发现路由遗漏、方法错误或路径/前缀错误；新增 `/auth/me` 为登录即可。
- 权限码统计正确：共 51 个（用户 5 + 角色 5 + 权限 4 + 供应商 5 + 模型 4 + Prompt 6 + 知识库 7 + 工具 7 + Agent 8），`user:update` 标注预留。
- 默认角色授权数量正确：`admin` 51 码；`operator` 40 码（业务 37 + `user:read`/`role:read`/`permission:read`）。
- V1 现状描述（`deps.py` 的 401 业务异常、`exceptions.py` 全部 HTTP 200、`client.ts` 仅处理 HTTP 401、`AuthGuard` 仅判断 token、`init_data.py` 存在用户时跳过 `seed_auth`）与代码一致。

## 3. 重要问题（均已修订）

| 编号 | 问题 | 证据/影响 | PRD 修订 |
|------|------|----------|---------|
| I-1 | 存量库权限迁移无触发路径 | `bootstrap_db.py` 对已有库只做 `alembic upgrade` / `stamp`，不调用 `init_data.py`；`start.bat` 只调用 `bootstrap_db.py`；现有 `chenguang.db` 仍为 12 条旧权限码，`operator` 仅 3 个只读码 | 新增 FR-3.7：`bootstrap_db.py` 在已有库路径调用幂等 RBAC 同步（`init_data.py --sync-rbac` 或等价入口），同步失败不得静默跳过；补充 AC-12 验收旧库升级；影响范围加入 `bootstrap_db.py`、`start.bat` |
| I-2 | 页面/弹窗跨权限 API 依赖未定义 | `/models/create` 需 `provider:read`；`/models/:id/edit`、`/agents/:id/edit`、`/prompts/:id/edit` 需同时 `read`；`/knowledge/:id/test` 需 `knowledge:read`；分配角色/权限弹窗分别依赖 `role:read`/`user:read`、`permission:read` | 6.4.1、6.4.2 改为组合权限条件；新增 FR-4.9 跨权限依赖原则与 AC-19 验收 |
| I-3 | 系统管理菜单过滤规则自相矛盾 | FR-4.3“全部子菜单无权限则隐藏分组”与 4 个仅登录子菜单（API密钥/审计/告警/系统配置）冲突 | 明确系统管理子菜单按 `read` 权限或仅登录分类，分组在任一子菜单可见时显示 |
| I-4 | “模型管理”菜单可见性与路由守卫冲突 | 菜单链接固定指向 `/models`，仅有 `provider:read` 时点击即 403 且无供应商页入口 | 模型管理菜单按 `model:read`；新增“供应商管理”入口指向 `/models/providers`，按 `provider:read` 显示 |
| I-5 | 工具编辑按钮对应路由不存在 | `App.tsx` 无 `/tools/:id/edit`，列表/详情按钮跳转落入“页面开发中” | 新增 FR-4.10：补建 `/tools/:id/edit`（复用 `ToolCreate` 编辑模式）；6.4.1/6.4.2 与 AC-20 补充 |
| I-6 | “现有测试通过”与事实不符 | `test/test_jwt.py::test_my_token` 硬编码 token 已过期；`test/test_file_uploader.py` 依赖本机 MinIO 与不存在的本机文件路径 | 修正 1.1 表述；AC-18 明确修复/跳过方案与可执行测试命令/范围；R-5 更新 |
| I-7 | 默认 SQLite 下 `CASCADE` 不生效 | `src/infra/database.py` 未开启 `PRAGMA foreign_keys=ON`，删除权限会残留 `role_permissions` 孤儿记录 | FR-3.5 要求开启 SQLite 外键或删除时显式清理关联并测试；新增 AC-21；8 节数据一致性要求 |
| I-8 | 替换知识库上传 `get_current_user` 会丢失 `user.id` | 上传接口将 `user.id` 传入 `upload_document` 写入 `uploaded_by` | FR-2.1 明确 `require_permission(code) -> User` 返回已认证用户；6.2.1 说明与 AC-11 增加 `uploaded_by` 回归验收 |
| I-9 | Mock 模式权限数据与现有 Mock 结构不兼容 | `mock/auth.ts` 无 `is_superuser/roles/permissions`；`mock/data/system.ts` 权限为旧结构 25 条码表 | FR-4.2 明确 Mock `getCurrentUser()` 返回超级管理员 + 51 权限码；AC-16 给出具体场景；影响范围加入 Mock 文件 |
| I-10 | 作为基于 `PROJECT_SPEC.md` 重建的 PRD 缺平台总体说明 | V2 仅有 11 行现状表，缺后端/前端架构、数据模型、开发约定、环境与依赖 | 新增附录 A「平台总体说明」，基于 V1 更新至当前代码现状（SQLite/fakeredis、业务模块已实现、前端已对接真实 API 等） |

## 4. 建议级问题（均已处置）

| 编号 | 问题 | 处置 |
|------|------|------|
| S-1 | 现状描述细节偏差：无用户更新接口；`/users/me` 已用 `get_current_user`；业务表已有 `created_by`；权限查询 2~3 次 SELECT | 已分别修正 3.1、G-1、4.2、8 节 |
| S-2 | 安全日志清理清单缺 `jwt_utils.py`、`captcha/service.py` | 8 节、影响范围与 AC-22 补充 |
| S-3 | `/auth/me` 加载态与 401 状态清理未定义 | FR-4.1/FR-4.7 补充加载态、清理 `localStorage.user` 与权限状态；FR-1.8 明确登录后跳首页 |
| S-4 | AC-10 表述歧义、不能区分 401/403 | AC-10 拆分为 72 接口依赖核对 + 无权限用户逐接口 403 + 无 token 401，并建议遍历 `app.routes` 比对 |
| S-5 | 通配符与权限码格式校验空白 | 5.2 补充格式校验、通配符合法性、初始化不误删自建权限码、唯一性校验；FR-3.4 明确同步范围；AC-8 补充通配符测试数据构造步骤 |
| S-6 | 框架文档路由 `/docs` 等归属不明 | FR-1.5 明确框架文档路由保持现状、不纳入统一鉴权；AC-4 补充 |
| S-7 | 初始化同步与“可调整”语义冲突 | 5.4 与 FR-3.4/FR-3.7 明确首次初始化 vs 存量同步语义：补齐缺失、不回收管理员手动调整、不改自定义角色 |
| S-8 | 前端按钮映射遗漏与偏差（Agent 发布无按钮、启停切换、分段编辑/文档删除、profile/settings 模拟按钮） | 6.4.2 全面修订并新增说明与行项 |
| S-9 | 前端存在绕过 `apiClient` 的直连请求 | R-1 增补已知例外：`pages/model/Test.tsx` 直连 `/api/v1/chat/stream`（token 键名也不一致、后端无该接口），不计入 401 验收 |

## 5. 未在本次 PRD 中解决的事项（记录为技术债/后续）

| 事项 | 说明 |
|------|------|
| JWT 密钥、验证码配置硬编码 | 不在 V2 范围，记录为技术债（R-6） |
| 智能助手 | 后续版本单独需求对齐（PRD 第 13 节） |
| 对话日志/数据统计/API密钥/审计日志/告警规则/系统配置后端模块 | 当前无后端实现，本期仅要求登录，后续接入时按同一权限规范补充 |
| `pages/model/Test.tsx` 直连 `/chat/stream` | 已知占位实现，本期不处理，验收时排除 |

## 6. 用户审查

> 请在此处填写/反馈审查意见；审查通过后，产物将提交到本地 git 仓库并推送远程。

- [x] 审查通过（PRD 内容、范围、验收标准）
- 审查意见：用户已确认“符合认可，以上点都认可”（认可 PRD 范围、AC-1～AC-22 验收标准，以及补建工具编辑路由、新增供应商管理入口、修复/跳过既有失效测试三项纳入本期）。

