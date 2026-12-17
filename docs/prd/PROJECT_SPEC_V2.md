# 辰光Agent平台 — 产品需求文档（PRD）V2.0

| 项目 | 内容 |
|------|------|
| 文档名称 | 辰光Agent平台产品需求文档 V2.0 |
| 文档编号 | PROJECT_SPEC_V2 |
| 版本 | V2.0（已评审通过） |
| 编写日期 | 2026-12-17 |
| 适用范围 | 辰光Agent平台（后端 FastAPI + 前端 React） |
| 基线文档 | `docs/PROJECT_SPEC.md`（V1 项目说明书） |
| 本次新增 | RBAC 模块补全（认证 + 授权） |
| 后续规划 | 智能助手（本期不实现，见第 13 节） |

---

## 1. 背景与目标

### 1.1 背景

辰光Agent平台 V1 已完成以下能力并经过功能验证（注：现有自动化测试中 `test/test_jwt.py::test_my_token` 使用已过期的硬编码 token、`test/test_file_uploader.py` 依赖外部 MinIO 与本机文件路径，本期一并整理，见 AC-18）：

- RBAC 基础数据：用户、角色、权限三张表及多对多关联；
- 认证：验证码 + 用户名密码登录，签发 JWT；
- 系统管理：用户 / 角色 / 权限的增删改查与分配；
- 业务模块：供应商（Provider）、模型（Model）、Prompt、知识库（Knowledge）、工具（Tool）、Agent 的后端 CRUD 接口与前端页面。

但 V1 的 RBAC 只完成了“数据表与界面”，**认证与授权尚未形成闭环**：除知识库上传外，业务接口均未校验登录态；系统没有任何“用户是否有权限操作某资源”的判断；权限码只覆盖了少数接口；前端只判断本地是否存在 token，不按权限控制页面与操作。

### 1.2 V2 目标

在不重做已有系统管理 CRUD 的前提下，**补全现有 RBAC 模块**，交付一个可验收的“认证 + 授权”闭环：

1. 认证：所有受保护接口统一校验登录态，未认证 / 登录失效返回明确的 401 契约；提供当前用户及其角色、权限码查询接口，供前端使用。
2. 授权：建立统一的功能级权限校验机制，按照“资源:动作”细粒度权限码，对全部已实现业务接口及系统管理接口执行权限校验；无权限返回明确的 403 契约。
3. 权限数据：建立完整、规范的权限码目录，并更新初始化数据与默认角色授权。
4. 前端权限控制：登录后加载当前用户权限，按权限隐藏菜单、拦截路由、隐藏操作按钮，并正确处理 401 / 403。

### 1.3 成功衡量

- 除白名单接口外，任何未携带有效 token 的请求均被拒绝（HTTP 401）；
- 已登录用户仅能执行其角色拥有的权限对应的操作，越权请求返回 HTTP 403；
- 超级管理员可执行全部操作；
- 前端菜单、路由、按钮与后端权限策略一致，越权入口不可见；
- 现有功能回归通过，新增 RBAC 自动化测试通过。

---

## 2. 术语定义

| 术语 | 说明 |
|------|------|
| 认证（Authentication） | 确认请求者身份，即“登录”：校验验证码 + 用户名 + 密码，签发 JWT，后续请求通过 `Authorization: Bearer <token>` 证明身份 |
| 授权（Authorization） | 在身份已知的前提下，判断当前用户是否有权限执行某个操作，即“权限校验” |
| 权限码（Permission Code） | 平台中最小授权单元的编码，格式为 `资源:动作`，例如 `agent:create` |
| 角色（Role） | 一组权限的集合，例如 `admin`、`operator`；用户通过角色获得权限 |
| 超级管理员 | `users.is_superuser = true` 的用户，绕过权限码校验，拥有全部功能权限 |
| 功能级权限 | 只判断“用户能否执行某类操作”，不判断“某条具体数据是否属于该用户” |

---

## 3. 现状基线

### 3.1 已实现能力（V1 基线）

| 类别 | 现状 |
|------|------|
| 后端框架 | FastAPI（异步），路由统一挂载 `/api/v1`，统一响应 `{code, message, data}` |
| 数据库 | SQLAlchemy 2.0 异步 ORM；本地开发默认 SQLite（`chenguang.db`），可选 MySQL |
| 缓存 | Redis 接口，本地开发默认 fakeredis；用于验证码存储（5 分钟过期） |
| 对象存储 | MinIO（知识库文档上传） |
| 认证 | `POST /api/v1/auth/login`（验证码 + 用户名 + 密码），bcrypt 校验密码，JWT HS256，有效期 30 分钟 |
| RBAC 数据 | `users`、`roles`、`permissions`、`user_roles`、`role_permissions`；`User.roles` 与 `Role.permissions` 均 `lazy="selectin"` |
| 系统管理接口 | 用户查询/创建/删除 + 分配角色 + 查询用户角色（无“更新用户”接口）；角色 CRUD + 分配权限；权限 CRUD + 分页搜索 |
| 业务接口 | 供应商、模型、Prompt、知识库（含文档上传/分段）、工具、Agent（含版本发布/回滚、启停）的 CRUD 及业务动作接口 |
| 前端 | React 19 + TS + Vite；路由守卫 `AuthGuard` 仅判断 `localStorage` 中是否存在 token；`apiClient` 注入 Bearer token、HTTP 401 时清 token 并跳转 `/login` |
| 演示数据 | `init_data.py` 初始化用户/角色/权限及业务演示数据；管理员账号 `admin / 123456` |

### 3.2 差距分析（V2 待解决）

| 编号 | 现状问题 | 影响 | V2 处理 |
|------|---------|------|---------|
| G-1 | 除知识库上传接口与 `GET /users/me` 外，业务接口与系统管理接口均未依赖 `get_current_user` 校验登录态 | 未登录即可调用任意接口，认证形同虚设 | 全部受保护接口统一鉴权 |
| G-2 | 无权限校验依赖与判定逻辑，系统未使用 `permissions` 表做授权 | 无法实现“判断某用户是否有操作该资源的权限” | 新增统一权限校验依赖与匹配规则 |
| G-3 | 后端 `BizException(code=401)` 返回 HTTP 200，前端仅在 HTTP 401 时清 token 跳登录 | token 过期被当作普通业务错误，不会跳转登录 | 统一 401 / 403 HTTP 契约 |
| G-4 | 权限码不完整且风格不统一：`user:list`/`role:list` 与 `agent:*` 混用，缺少大量动作权限码 | 无法覆盖全部接口，角色无法精确授权 | 建立统一 `资源:动作` 权限目录 |
| G-5 | `GET /users/me` 仅返回基础信息，不含角色与权限码 | 前端无法据此渲染菜单和按钮 | 新增 `GET /auth/me` 返回用户 + 角色 + 权限码 |
| G-6 | 前端仅做“有无 token”判断，菜单、路由、按钮不区分权限 | 无权限用户仍可进入页面并触发操作 | 前端权限加载、菜单过滤、路由与按钮控制 |
| G-7 | 前端 `apiClient` 未处理 403 | 无权限时只显示泛化错误 | 403 统一提示“无权限”，不跳登录 |

---

## 4. V2 范围

### 4.1 本期范围（In Scope）

1. **认证补全**
   - 所有受保护接口统一认证；
   - 新增当前用户权限查询接口；
   - 统一 401 错误响应契约；
   - 前端登录态失效处理。
2. **授权补全**
   - 统一功能级权限校验机制（含超级管理员放行与通配符匹配）；
   - 全部已实现接口按权限码接入校验；
   - 统一 403 错误响应契约。
3. **权限数据**
   - 完整权限码目录；
   - 初始化数据更新（权限码、角色授权），保持幂等；
   - 兼容存量数据库的权限码同步方案。
4. **前端权限控制**
   - 权限信息加载与缓存；
   - 按权限控制菜单、路由、操作按钮；
   - 403 处理与无权限提示。
5. **测试**
   - 补充 RBAC 自动化测试，覆盖认证、授权、通配符、超级管理员、403/401 契约。

### 4.2 本期不做（Out of Scope / 非目标）

| 项目 | 说明 |
|------|------|
| 智能助手 | 后续版本实现，本期仅保留规划（见第 13 节），不设计接口、不写代码 |
| 数据级 / 行级权限 | 不判断资源归属（如“只能改自己创建的 Agent”），不新增归属字段，也不利用现有 `created_by` / `uploaded_by` 等字段做数据范围过滤 |
| 多租户 / 部门 / 组织架构 | 不引入 |
| 刷新令牌（refresh token） | 保持 JWT 30 分钟有效期，过期后重新登录 |
| 服务端登出 / token 黑名单 | 登出仅由前端清除本地 token，服务端不维护黑名单 |
| 第三方登录 / SSO | 不引入 |
| 权限缓存 | 每次请求实时查询用户权限，不引入额外缓存层 |
| 权限变更实时生效 | 权限调整对在线用户在下一次加载 `/auth/me`（刷新页面或重新登录）后生效 |
| 未实现模块的权限接入 | 对话日志、数据统计、API 密钥、审计日志、告警规则、系统配置等当前仅前端 Mock/占位，且无后端模块，不在本期接入权限（仅要求登录），待后端实现时按本规范接入 |
| 用户信息修改、密码修改、找回密码 | 不新增对应接口；保留已有 `user:update` 权限码供后续使用 |

---

## 5. 角色与权限模型

### 5.1 数据模型（沿用现有，无表结构变更）

```
Users ──M:N──> Roles ──M:N──> Permissions
       (user_roles)     (role_permissions)
```

- `users`：`id`、`username`、`email`、`hashed_password`、`is_active`、`is_superuser`、`last_login`
- `roles`：`id`、`code`、`name`、`description`
- `permissions`：`id`、`code`、`name`、`description`
- 关联关系：`User.roles`、`Role.permissions`（`lazy="selectin"`）

**本期不新增、不修改任何数据库表字段。**

### 5.2 权限码规范

1. 格式统一为 `<资源>:<动作>`，全小写，使用英文冒号分隔。
2. 资源名使用单数英文名词：`user`、`role`、`permission`、`provider`、`model`、`prompt`、`knowledge`、`tool`、`agent`。
3. 通用动作固定为：`read`（查询类）、`create`（新增）、`update`（修改）、`delete`（删除）。
4. 业务特有动作使用语义化动词，如 `assign`、`start`、`stop`、`publish`、`rollback`、`test`、`upload`、`retry`、`enable`、`disable`。
5. 历史权限码 `user:list`、`role:list`、`permission:list` 在本期统一更名为 `user:read`、`role:read`、`permission:read`，存量数据库同步迁移。
6. 权限码由系统预置维护，前端权限校验使用与后端完全相同的字符串常量，集中定义在一处。
7. 非通配符权限码须匹配 `^[a-z]+:[a-z]+$`（权限创建/更新接口对 `code` 做格式校验，非法格式返回业务错误）；通配符 `*` 与 `<资源>:*` 是合法的授权匹配码，允许作为权限码存在并分配给角色（可由权限管理接口创建，或由初始化/测试数据构造）。
8. 初始化同步只管理 6.2.1 预置目录中的权限码，不删除或改写管理员自建的通配符/自定义权限码（第 5.2 条第 5、6 项及 FR-3.4 列明的 V1 旧权限码除外）。
9. 权限创建接口校验 `code` 唯一（现有数据库唯一约束），重复创建返回业务错误。

### 5.3 权限匹配规则

给定用户（非超级管理员）拥有权限码集合 `P` 与实际请求所需权限码 `code`：

1. 若 `user.is_superuser == True` → **允许**；
2. 若 `user.is_active == False` → 认证阶段即拒绝（HTTP 401）；
3. 若 `code` 精确存在于 `P` → **允许**；
4. 若 `P` 中存在 `<resource>:*` 且 `code` 的资源部分与 `<resource>` 相同（如拥有 `agent:*`，请求 `agent:publish`）→ **允许**；
5. 若 `P` 中存在 `*` → **允许**；
6. 否则 → **拒绝**（HTTP 403）。

多个角色的权限取**并集**。

### 5.4 默认角色与授权矩阵

| 角色编码 | 角色名称 | 默认授权 |
|---------|---------|---------|
| `admin` | 管理员 | 拥有系统全部权限码（并在初始化数据中显式绑定全部权限）；演示管理员账号 `admin` 同时 `is_superuser = true` |
| `operator` | 运营人员 | 业务模块全部权限（provider / model / prompt / knowledge / tool / agent 的全部动作权限）；系统管理仅只读：`user:read`、`role:read`、`permission:read`；不含用户/角色/权限的任何写操作与分配操作 |

> 说明：
> - `admin` 角色在**首次初始化**时显式绑定全部权限码，保证在角色管理页面可查看、可调整；`is_superuser` 作为兜底放行机制。
> - 后续同步不会把管理员在角色管理页面手动调整过的授权重置回默认（同步只做旧码迁移、缺失预置码补齐与默认角色缺失创建，详见 FR-3.4）；对自定义角色不做任何授权变更。

---

## 6. 功能需求

### 6.1 FR-1 认证（登录态校验）

| 编号 | 需求 | 优先级 |
|------|------|--------|
| FR-1.1 | 保留现有登录流程：`POST /api/v1/auth/login` 校验验证码（Redis，5 分钟有效）→ 校验用户名/密码（bcrypt）→ 校验账号启用状态 → 更新 `last_login` → 签发 JWT（HS256，30 分钟有效，`sub` 为字符串用户 ID） | P0 |
| FR-1.2 | 新增统一认证依赖：除公开白名单外，所有接口必须通过 `Authorization: Bearer <token>` 认证；token 缺失、格式错误、签名非法、已过期、用户不存在、用户已禁用，均视为未认证 | P0 |
| FR-1.3 | 认证失败统一返回 **HTTP 401**，响应体 `{"code": 401, "message": "未登录或 token 已过期", "data": null}`；缺少 Authorization 头同样按此格式返回（不得返回 FastAPI 默认的 `{"detail": ...}`） | P0 |
| FR-1.4 | 新增 `GET /api/v1/auth/me`：仅需登录（无需额外权限码），返回当前登录用户信息、角色列表、有效权限码列表。响应 `data` 结构：`{id, username, email, is_active, is_superuser, roles: [{id, code, name}], permissions: ["agent:read", ...]}`。超级管理员的 `permissions` 返回其实际绑定的权限码列表（前端可结合 `is_superuser` 判断全部放行） | P0 |
| FR-1.5 | 业务 API 公开白名单（无需 token）：`GET /health`、`GET /api/v1/captcha`、`POST /api/v1/captcha`、`POST /api/v1/auth/login`。FastAPI 框架自带的文档路由 `/docs`、`/redoc`、`/openapi.json` 保持现状、不纳入本期统一鉴权范围 | P0 |
| FR-1.6 | 仅需登录、不校验权限码的接口：`GET /api/v1/auth/me`、`GET /api/v1/users/me`（保留兼容） | P0 |
| FR-1.7 | 退出登录：前端清除本地 token 与用户信息后跳转 `/login`；后端不提供登出接口，不维护 token 黑名单 | P1 |
| FR-1.8 | 不实现 refresh token；token 过期后前端收到 401 自动清除登录态并跳转登录页；登录成功后跳转首页 `/`（本期不要求恢复原页面） | P1 |

### 6.2 FR-2 授权（功能级权限校验）

| 编号 | 需求 | 优先级 |
|------|------|--------|
| FR-2.1 | 提供统一权限校验依赖 `require_permission(code) -> User`：内部先执行认证（FR-1），再按 5.3 规则判定权限；通过则**返回已认证的 `User` 对象**，不通过抛出无权限异常。需要当前用户信息的接口直接以 `user: User = Depends(require_permission("..."))` 取得用户（知识库上传接口即按此方式替代原 `get_current_user`，保证 `uploaded_by` 等逻辑不变） | P0 |
| FR-2.2 | 所有受保护接口（见 6.2.1 权限目录，共 72 个权限校验接口）必须挂载对应权限码的校验依赖；禁止出现未鉴权或仅鉴权未授权的受保护接口 | P0 |
| FR-2.3 | 权限判定数据来源：当前用户 → 关联角色 → 每个角色的权限码集合，取并集；不缓存 | P0 |
| FR-2.4 | 无权限统一返回 **HTTP 403**，响应体 `{"code": 403, "message": "无权限执行此操作", "data": null}` | P0 |
| FR-2.5 | 其它业务异常（`BizException` 中 code 不为 401/403 的情况）保持现有契约：HTTP 200 + 业务码 | P0 |
| FR-2.6 | 超级管理员（`is_superuser = true`）通过所有权限校验，不要求绑定具体权限码 | P0 |

#### 6.2.1 权限目录与接口映射

> 下表中“权限码”为后端校验依赖使用的权限码，前端按钮控制使用同一权限码。路由前缀均为 `/api/v1`。

**系统管理 — 用户（user）**

| 接口 | 权限码 |
|------|--------|
| `GET /users/search`、`GET /users`、`GET /users/{user_id}`、`GET /users/{user_id}/roles` | `user:read` |
| `POST /users` | `user:create` |
| `PUT /users/{user_id}/roles` | `user:assign` |
| `DELETE /users/{user_id}` | `user:delete` |
| （预留，当前无接口）用户信息修改 | `user:update` |

**系统管理 — 角色（role）**

| 接口 | 权限码 |
|------|--------|
| `GET /roles/search`、`GET /roles/`、`GET /roles/{role_id}` | `role:read` |
| `POST /roles` | `role:create` |
| `PUT /roles/{role_id}` | `role:update` |
| `DELETE /roles/{role_id}` | `role:delete` |
| `PUT /roles/{role_id}/permissions` | `role:assign` |

**系统管理 — 权限（permission）**

| 接口 | 权限码 |
|------|--------|
| `GET /permissions/search`、`GET /permissions/`、`GET /permissions/{permission_id}` | `permission:read` |
| `POST /permissions` | `permission:create` |
| `PUT /permissions/{permission_id}` | `permission:update` |
| `DELETE /permissions/{permission_id}` | `permission:delete` |

**业务 — 供应商（provider）**

| 接口 | 权限码 |
|------|--------|
| `GET /providers`、`GET /providers/{provider_id}` | `provider:read` |
| `POST /providers` | `provider:create` |
| `PUT /providers/{provider_id}` | `provider:update` |
| `DELETE /providers/{provider_id}` | `provider:delete` |
| `POST /providers/{provider_id}/test` | `provider:test` |

**业务 — 模型（model）**

| 接口 | 权限码 |
|------|--------|
| `GET /models`、`GET /models/{model_id}` | `model:read` |
| `POST /models` | `model:create` |
| `PUT /models/{model_id}` | `model:update` |
| `DELETE /models/{model_id}` | `model:delete` |

**业务 — Prompt（prompt）**

| 接口 | 权限码 |
|------|--------|
| `GET /prompts`、`GET /prompts/{prompt_id}`、`GET /prompts/{prompt_id}/versions` | `prompt:read` |
| `POST /prompts` | `prompt:create` |
| `PUT /prompts/{prompt_id}` | `prompt:update` |
| `DELETE /prompts/{prompt_id}` | `prompt:delete` |
| `POST /prompts/{prompt_id}/publish` | `prompt:publish` |
| `POST /prompts/{prompt_id}/rollback` | `prompt:rollback` |

**业务 — 知识库（knowledge）**

| 接口 | 权限码 |
|------|--------|
| `POST /knowledge-bases` | `knowledge:create` |
| `GET /knowledge-bases`、`GET /knowledge-bases/{kb_id}`、`GET /knowledge-bases/{kb_id}/documents`、`GET /knowledge-bases/{kb_id}/documents/{doc_id}/segments`、`GET /knowledge-bases/{kb_id}/segments` | `knowledge:read` |
| `PUT /knowledge-bases/{kb_id}`、`PUT /knowledge-bases/{kb_id}/config`、`PUT /knowledge-bases/{kb_id}/segments/{seg_id}` | `knowledge:update` |
| `DELETE /knowledge-bases/{kb_id}`、`DELETE /knowledge-bases/{kb_id}/documents/{doc_id}`、`DELETE /knowledge-bases/{kb_id}/segments/{seg_id}` | `knowledge:delete` |
| `POST /knowledge-bases/{kb_id}/documents` | `knowledge:upload` |
| `POST /knowledge-bases/{kb_id}/documents/{doc_id}/retry` | `knowledge:retry` |
| `POST /knowledge-bases/{kb_id}/retrieval-test` | `knowledge:test` |

> 知识库上传接口原有的 `get_current_user` 依赖由 `require_permission("knowledge:upload")` 替代；该依赖返回当前 `User` 对象，`current_user=str(user.id)` 继续传递给 `upload_document`，`uploaded_by` 记录行为保持不变。

**业务 — 工具（tool）**

| 接口 | 权限码 |
|------|--------|
| `GET /tools`、`GET /tools/{tool_id}` | `tool:read` |
| `POST /tools` | `tool:create` |
| `PUT /tools/{tool_id}` | `tool:update` |
| `DELETE /tools/{tool_id}` | `tool:delete` |
| `POST /tools/{tool_id}/enable` | `tool:enable` |
| `POST /tools/{tool_id}/disable` | `tool:disable` |
| `POST /tools/{tool_id}/test` | `tool:test` |

**业务 — Agent（agent）**

| 接口 | 权限码 |
|------|--------|
| `GET /agents`、`GET /agents/{agent_id}`、`GET /agents/{agent_id}/versions` | `agent:read` |
| `POST /agents` | `agent:create` |
| `PUT /agents/{agent_id}` | `agent:update` |
| `DELETE /agents/{agent_id}` | `agent:delete` |
| `POST /agents/{agent_id}/start` | `agent:start` |
| `POST /agents/{agent_id}/stop` | `agent:stop` |
| `POST /agents/{agent_id}/publish` | `agent:publish` |
| `POST /agents/{agent_id}/rollback` | `agent:rollback` |

> 权限目录共 51 个权限码（用户 5 + 角色 5 + 权限 4 + 供应商 5 + 模型 4 + Prompt 6 + 知识库 7 + 工具 7 + Agent 8，其中 `user:update` 为预留）。

### 6.3 FR-3 权限数据初始化与同步

| 编号 | 需求 | 优先级 |
|------|------|--------|
| FR-3.1 | 按 6.2.1 权限目录更新初始化数据：预置全部 51 个权限码（`code`、`name`、`description`），`name` 使用中文可读名称（如“创建 Agent”），`description` 简述适用范围 | P0 |
| FR-3.2 | 默认角色授权按 5.4 执行：`admin` 绑定全部权限码；`operator` 绑定业务模块全部权限码（37 个）+ `user:read`、`role:read`、`permission:read`（共 40 个） | P0 |
| FR-3.3 | 初始化脚本（`init_data.py`）对 RBAC 权限/角色/用户数据保持幂等：重复执行不产生重复记录；**即使数据库中已存在用户/角色，也必须执行权限目录同步**（现状 `seed_auth` 在存在用户时整体跳过，需改造为按权限/角色维度分别对账，并可提供仅同步 RBAC 的调用入口供引导脚本复用） | P0 |
| FR-3.4 | 存量数据同步与迁移规则：① 旧权限码更名为新码：`user:list`→`user:read`、`role:list`→`role:read`、`permission:list`→`permission:read`（优先原地更新以保留已有角色关联；若新旧码同时存在则合并关联后删除旧码）；② V1 初始数据中的通配符权限码 `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` 予以移除并清理其角色关联，同时为 `admin`、`operator` 补齐 6.2.1 对应资源的具体权限码；③ 缺失的预置权限码创建后加入 `admin`；④ 对 `operator` 仅补齐旧版本不存在的业务权限码（37 个业务码，不重复添加已迁移的 3 个只读码），不修改自定义角色、不删除管理员自建的通配符/自定义权限码、不回收管理员在角色管理页面手动调整过的授权；⑤ 若 `admin`/`operator` 角色缺失则按 5.4 创建并授权。对 V1 初始库执行一次同步后的预期结果：`admin` 拥有全部 51 码，`operator` 拥有 40 码，旧码与旧通配符码不再存在 | P0 |
| FR-3.5 | 权限码被删除时，角色关联记录必须同步清理：默认 SQLite 未开启外键约束，需在 SQLite 连接上执行 `PRAGMA foreign_keys=ON`（如 SQLAlchemy connect 事件），或在删除权限/角色时显式清理 `role_permissions` / `user_roles` 关联表；两种措施任选其一或同时采用，并补充对应测试 | P1 |
| FR-3.6 | 权限管理页面展示新权限目录；角色管理页面的权限分配使用新权限码（现有通用接口已支持，无需新增接口） | P1 |
| FR-3.7 | 存量数据库迁移触发路径：`start.bat` 通过 `bootstrap_db.py` 引导数据库，目前已有库升级时不执行 `init_data.py`。需改造 `bootstrap_db.py`：对已有数据库（包括“已是最新版本”与“缺少 alembic_version 表”的已有库路径）在迁移/标记完成后调用幂等的 RBAC 同步入口（如 `init_data.py --sync-rbac` 或独立同步函数），确保用户通过 `start.bat` 或 `python bootstrap_db.py` 升级旧库时自动完成 FR-3.3/FR-3.4 的权限同步；不得因同步失败而静默跳过（失败时输出明确错误并中止启动流程，或按现有策略备份重建） | P0 |

### 6.4 FR-4 前端权限控制

| 编号 | 需求 | 优先级 |
|------|------|--------|
| FR-4.1 | 登录成功后及页面刷新时调用 `GET /api/v1/auth/me` 加载当前用户信息、角色与权限码，保存在全局可访问的认证状态中（React Context 即可，无需引入新状态库）。权限加载完成前展示加载态，不得因权限列表暂为空而误判为无权限/403；`/auth/me` 返回 401 时清除 token、`localStorage.user` 与内存权限状态并跳转 `/login` | P0 |
| FR-4.2 | 提供 `hasPermission(code)` 判定方法，规则与后端 5.3 一致（`is_superuser` 放行、精确匹配、`资源:*`、`*`）。Mock 模式：`authService` 提供等价的当前用户接口 `getCurrentUser()`，返回 `is_superuser: true`、`roles: [{code: "admin", ...}]` 与 6.2.1 新权限目录的 51 个权限码；Mock 登录写入的用户信息同步补齐 `is_superuser` 字段，保证 Mock 模式全部菜单/按钮可用；`services/mock/data/system.ts` 旧权限列表可保持兼容或同步更新（P1），但不得作为权限判定的数据来源 | P0 |
| FR-4.3 | 侧边栏菜单按权限过滤（与 6.4.1 一致）：工作台、个人中心等仅登录菜单始终显示；业务菜单 `Agent管理` 按 `agent:read`、`模型管理` 按 `model:read`、`Prompt管理` 按 `prompt:read`、`知识库` 按 `knowledge:read`、`工具管理` 按 `tool:read` 显示；在“模型管理”分组下新增“供应商管理”入口（指向 `/models/providers`），按 `provider:read` 显示；仅登录菜单（对话日志、数据统计、以及系统管理下的 API密钥/审计日志/告警规则/系统配置）始终显示；系统管理下的用户管理/角色管理/权限管理分别按 `user:read`/`role:read`/`permission:read` 显示；系统管理分组在任一子菜单可见时显示 | P0 |
| FR-4.4 | 路由级权限控制：无权限访问受控路由时展示 403 无权限页面（组件），不渲染目标页面；未登录仍由现有 `AuthGuard` 跳转 `/login`。路由权限映射见 6.4.1，具体路径优先于前缀匹配 | P0 |
| FR-4.5 | 新增 403 无权限页面/组件（如“抱歉，您没有权限访问该页面”+ 返回首页按钮） | P0 |
| FR-4.6 | 操作按钮按权限隐藏：创建、编辑、删除、发布、回滚、启停、测试、上传、重试、分配角色/权限等操作按钮仅在具备对应权限码（含 6.4.2 标注的依赖权限）时显示；无权限时不显示（而非可点击后报错）。`/profile`、`/settings` 页面的本地模拟按钮（编辑资料、修改密码等，无后端接口）保持现状，不套用权限码 | P1 |
| FR-4.7 | `apiClient` 处理 HTTP 403：不清除 token、不跳转登录，抛出带明确提示的错误（“无权限执行此操作”）；HTTP 401 时清除 token、`localStorage.user`（并重置内存权限状态/跳转 `/login`） | P0 |
| FR-4.8 | 切换登录账号或退出登录时清空已加载的用户权限状态，避免残留上一账号权限 | P0 |
| FR-4.9 | 跨页面/弹窗的权限依赖规则：页面或弹窗在打开/操作时会调用其他资源的读接口，则该入口的显示条件/路由要求必须同时包含这些读权限；具体见 6.4.1、6.4.2 的“所需权限”与说明（如分配角色弹窗依赖 `role:read` 与 `user:read`，模型创建页依赖 `provider:read`） | P0 |
| FR-4.10 | 补建工具编辑路由 `/tools/:id/edit`：复用 `ToolCreate` 页面并支持编辑模式（加载工具详情并回填、保存调用更新接口），修复现有“编辑”按钮跳转落入“页面开发中”的问题；路由所需权限 `tool:read && tool:update` | P1 |

#### 6.4.1 前端页面权限映射

| 页面/路由 | 所需权限 |
|-----------|---------|
| `/`（工作台）、`/profile`、`/settings` | 仅需登录 |
| `/agents`、`/agents/:id`、`/agents/:id/versions`、`/agents/:id/monitor`、`/agents/:id/test` | `agent:read` |
| `/agents/create` | `agent:create` |
| `/agents/:id/edit` | `agent:update && agent:read`（编辑页需加载 Agent 详情） |
| `/models`、`/models/:id/test` | `model:read` |
| `/models/create` | `model:create && provider:read`（创建页需加载供应商下拉） |
| `/models/:id/edit` | `model:update && model:read && provider:read`（编辑页需加载模型详情与供应商下拉） |
| `/models/providers` | `provider:read` |
| `/prompts`、`/prompts/:id/versions` | `prompt:read` |
| `/prompts/create` | `prompt:create` |
| `/prompts/:id/edit` | `prompt:update && prompt:read`（编辑页需加载 Prompt 详情） |
| `/knowledge`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments` | `knowledge:read` |
| `/knowledge/create` | `knowledge:create` |
| `/knowledge/:id/test` | `knowledge:test && knowledge:read`（测试页需加载知识库详情） |
| `/tools`、`/tools/:id` | `tool:read` |
| `/tools/create` | `tool:create` |
| `/tools/:id/edit` | `tool:read && tool:update`（本期补建路由，见 FR-4.10） |
| `/system/users` | `user:read` |
| `/system/roles` | `role:read` |
| `/system/permissions` | `permission:read` |
| `/conversations*`、`/analytics*`、`/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` | 仅需登录（模块未接入后端，后续按规范接入） |

> 说明：
> - 路由权限优先级：更具体的路径优先于前缀匹配（例如 `/models/providers` 按 `provider:read` 判定，而非 `model:read`）。
> - 侧边栏“模型管理”菜单按 `model:read` 显示；模型管理分组下新增“供应商管理”子入口（指向 `/models/providers`），按 `provider:read` 显示，避免仅有 `provider:read` 的用户点进 `/models` 被 403 拦截且无入口进入供应商页。其余业务菜单分别按 `agent:read`、`prompt:read`、`knowledge:read`、`tool:read` 显示。
> - “系统管理”分组：用户管理/角色管理/权限管理分别按 `user:read`/`role:read`/`permission:read` 过滤；API密钥/审计日志/告警规则/系统配置为仅登录菜单，始终显示；分组在任一子菜单可见时显示（当前规则下登录用户始终可见该分组）。
> - 跨权限依赖原则：编辑类页面/弹窗通常同时需要目标资源的 `read` 权限（加载详情）以及其它资源的 `read` 权限（下拉选项）；实现时以本节与 6.4.2 标注的组合条件为准。

#### 6.4.2 前端按钮权限映射（主要页面）

| 页面 | 操作 | 所需权限（含依赖条件） |
|------|------|---------------------|
| 用户管理 | 创建用户 / 删除用户 / 分配角色 | `user:create` / `user:delete` / `user:assign && role:read && user:read`（分配角色弹窗需加载角色列表与用户详情） |
| 角色管理 | 创建 / 编辑 / 删除 / 分配权限 | `role:create` / `role:update` / `role:delete` / `role:assign && permission:read`（分配权限弹窗需加载权限列表） |
| 权限管理 | 创建 / 编辑 / 删除 | `permission:create` / `permission:update` / `permission:delete` |
| Agent 列表/详情/创建 | 创建 / 编辑 / 删除 / 启动 / 停止 / 回滚 | `agent:create` / `agent:update && agent:read` / `agent:delete` / `agent:start` / `agent:stop` / `agent:rollback`；启动/停止为同一个状态切换按钮，按当前状态分别校验 `agent:start`（当前为 inactive/停止态时显示启动）或 `agent:stop`（当前为 active 时显示停止） |
| Agent 发布 | — | `agent:publish` 用于后端 `POST /agents/{id}/publish` 接口校验；当前前端无发布按钮，本期不新增发布入口（权限码保留） |
| 模型管理 / 供应商 | 添加模型 / 编辑 / 删除；供应商创建 / 编辑 / 删除 / 测试连接 | `model:create && provider:read` / `model:update && model:read && provider:read` / `model:delete`；`provider:create` / `provider:update` / `provider:delete` / `provider:test` |
| Prompt 管理 | 创建 / 编辑 / 删除 / 发布 / 回滚 | `prompt:create` / `prompt:update && prompt:read` / `prompt:delete` / `prompt:publish` / `prompt:rollback` |
| 知识库 | 创建 / 编辑配置 / 删除 / 上传文档 / 重试文档 / 检索测试 | `knowledge:create` / `knowledge:update && knowledge:read` / `knowledge:delete` / `knowledge:upload && knowledge:read` / `knowledge:retry && knowledge:read` / `knowledge:test && knowledge:read` |
| 知识库文档与分段 | 删除文档 / 删除分段 / 编辑分段 | `knowledge:delete` / `knowledge:delete` / `knowledge:update && knowledge:read` |
| 工具管理 | 创建 / 编辑 / 删除 / 启用 / 禁用 / 测试 | `tool:create` / `tool:update && tool:read` / `tool:delete` / `tool:enable` / `tool:disable` / `tool:test` |
| 个人中心 / 设置 | 编辑资料、保存、修改密码（本地模拟，无后端接口） | 不纳入权限控制，保持现状（不套用 `user:update`） |

---

## 7. 接口契约变更

### 7.1 新增接口

| 方法与路径 | 认证要求 | 说明 |
|-----------|---------|------|
| `GET /api/v1/auth/me` | 仅需登录 | 获取当前用户 + 角色 + 权限码列表（见 FR-1.4） |

响应示例：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "username": "admin",
    "email": "admin@example.com",
    "is_active": true,
    "is_superuser": true,
    "roles": [{ "id": 1, "code": "admin", "name": "管理员" }],
    "permissions": ["user:read", "user:create", "..."]
  }
}
```

### 7.2 既有接口变化

| 变化类型 | 说明 |
|---------|------|
| 新增认证要求 | 6.1 FR-1.5 白名单之外的接口均要求有效 JWT，否则 HTTP 401 |
| 新增授权要求 | 6.2.1 所列接口均要求对应权限码，否则 HTTP 403 |
| 权限码更名 | `user:list` → `user:read`，`role:list` → `role:read`，`permission:list` → `permission:read` |
| 错误响应 | 认证失败改为 HTTP 401 + `{code:401,...}`；授权失败为 HTTP 403 + `{code:403,...}`；其它业务异常不变 |

### 7.3 统一错误响应

| 场景 | HTTP 状态码 | 响应体 |
|------|------------|--------|
| 未登录 / token 缺失 / token 无效或过期 / 用户不存在或已禁用 | 401 | `{"code": 401, "message": "未登录或 token 已过期", "data": null}` |
| 已登录但无权限 | 403 | `{"code": 403, "message": "无权限执行此操作", "data": null}` |
| 其它业务异常（如验证码错误、密码错误、资源不存在） | 200 | `{"code": <业务码>, "message": "<说明>", "data": null}` |

---

## 8. 非功能需求

| 类别 | 要求 |
|------|------|
| 安全 | 密码继续使用 bcrypt 哈希存储；JWT 使用 HS256；认证/授权信息不得仅依赖前端判断，后端必须强制校验；日志中不得输出完整 token、密码与验证码明文（现状 `deps.py`、`auth/service.py`、`utils/jwt_utils.py` 中的 token 打印与 `modules/captcha/service.py` 中的验证码明文打印需清理或脱敏） |
| 性能 | 权限查询沿用 `selectin` 立即加载（用户、角色、权限通常为 2~3 次 SELECT），不引入缓存；对现有接口响应时间无明显影响 |
| 兼容性 | 保持统一响应结构 `{code, message, data}` 与分页结构不变；除 401/403 外现有接口错误码不变 |
| 数据一致性 | 默认 SQLite 环境需保证权限/角色删除时关联表清理（开启 `PRAGMA foreign_keys=ON` 或显式清理关联表，见 FR-3.5），避免孤儿关联 |
| 可维护性 | 权限码集中定义（后端常量/枚举与前端常量各一处），接口与权限映射清晰；遵循项目现有分层架构（API → Service → Repository）与命名规范 |
| 测试 | 新增 pytest 自动化测试，覆盖认证、授权、通配符、超级管理员、401/403 契约、初始化/同步幂等与权限删除清理；不引入新的测试框架 |
| 前端质量 | TypeScript 严格模式下通过 `npm run build` 与 `npm run lint`；Mock 模式页面可正常访问（Mock 当前用户具备全部权限码） |

---

## 9. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| AC-1 | 未携带 token 访问任一受保护接口（如 `GET /api/v1/agents`） | HTTP 401，响应体 `code=401` |
| AC-2 | 携带过期/伪造 token 访问受保护接口 | HTTP 401，响应体 `code=401` |
| AC-3 | 已禁用用户携带有效 token 访问 | HTTP 401，响应体 `code=401` |
| AC-4 | 访问公开白名单接口（`/health`、验证码、登录）无需 token；框架文档路由 `/docs`、`/redoc`、`/openapi.json` 保持可访问 | 正常返回 |
| AC-5 | 登录成功后调用 `GET /api/v1/auth/me` | 返回用户信息、角色列表、权限码列表，字段符合 FR-1.4 |
| AC-6 | 使用仅有 `agent:read` 权限的用户调用 `POST /api/v1/agents` | HTTP 403，响应体 `code=403` |
| AC-7 | 上述用户调用 `GET /api/v1/agents` | 正常返回 |
| AC-8 | 构造一个拥有 `agent:*` 权限码（测试数据构造：创建通配符权限码并分配给测试角色）的用户，调用 `agent:publish` 等动作 | 正常放行；调用无权限的 `user:create` 仍返回 403 |
| AC-9 | 超级管理员（`is_superuser=true`，即使未绑定具体权限码）调用任意受保护接口 | 放行 |
| AC-10 | 权限覆盖核对：对照 6.2.1 的 72 个权限校验接口全部挂载对应权限码依赖；使用已登录但无任何角色/权限（`is_superuser=false`）的用户逐接口调用（`/auth/me`、`/users/me` 除外）返回 HTTP 403；未携带 token 统一 401。建议测试中遍历 `app.routes` 与权限映射表自动比对，避免人工漏项 | 全部符合 |
| AC-11 | 现有功能回归：登录、验证码、用户/角色/权限管理接口、业务模块 CRUD 与业务动作（含知识库上传文档后 `uploaded_by` 记录为当前用户 ID） | 全部通过 |
| AC-12 | 存量库同步：对旧版数据库（含 `user:list`/`role:list`/`permission:list` 与 `agent:*` 等旧通配符码）执行 `python bootstrap_db.py`（或 `start.bat` 引导流程） | 旧权限码与旧通配符码不再存在、无孤儿关联；`admin` 拥有全部 51 码，`operator` 拥有 40 码（37 业务码 + 3 只读码）；重复执行 `init_data.py --sync-rbac` 或 `bootstrap_db.py` 幂等，不产生重复记录、不覆盖管理员手动调整的授权 |
| AC-13 | 前端使用无权限账号登录 | 无权限菜单不可见；直接访问受限 URL 显示 403 页面；无权限操作按钮不显示 |
| AC-14 | 前端 token 失效后调用任意接口 | 清除 token、`localStorage.user` 与权限状态，并跳转 `/login` |
| AC-15 | 前端收到 403 响应 | 不跳转登录，提示“无权限执行此操作” |
| AC-16 | Mock 模式：登录后 `getCurrentUser()` 返回 `is_superuser: true` 与新目录 51 权限码；前端页面可正常访问和操作 | 功能不回归，全部菜单/按钮可用 |
| AC-17 | `cd app && npm run build` 与 `npm run lint` | 通过 |
| AC-18 | pytest：修复 `test/test_jwt.py::test_my_token`（改为动态生成 token 或移除过期硬编码），对依赖外部 MinIO/本机文件的 `test/test_file_uploader.py` 增加跳过标记或移出默认用例集；运行 `pytest test/test_jwt.py test/test_password.py test/test_rbac_auth.py test/test_rbac_authorization.py`（及其它无外部依赖用例）与新增 RBAC 测试 | 全部通过 |
| AC-19 | 跨权限依赖场景：仅有 `model:create` 无 `provider:read` 的用户看不到“创建模型”按钮，直接访问 `/models/create` 显示 403 页面；仅有 `user:assign` 无 `role:read` 的用户看不到“分配角色”入口 | 符合 6.4.1/6.4.2 |
| AC-20 | 工具编辑闭环：有 `tool:read && tool:update` 的用户从工具列表/详情进入 `/tools/:id/edit`，详情回填并可保存更新；无 `tool:update` 时编辑按钮隐藏且直接访问显示 403 页面 | 通过 |
| AC-21 | 权限码校验与关联清理：创建非法格式权限码（不匹配 `^[a-z]+:[a-z]+$` 且非通配符）返回业务错误；SQLite 下删除仍被角色绑定的权限后，`role_permissions` 关联已清理 | 通过 |
| AC-22 | 日志脱敏：登录、token 校验、验证码校验等流程日志中不出现完整 token、密码或验证码明文 | 通过 |

---

## 10. 影响范围

| 层 | 涉及模块/文件（参考） | 变更内容 |
|----|---------------------|---------|
| 核心 | `src/core/deps.py`、`src/core/exceptions.py`、`src/utils/jwt_utils.py` | 新增权限校验依赖（认证 + 授权，返回 `User`）；401/403 响应契约与异常处理（含缺少 Authorization 头）；清理 token 日志输出 |
| 认证 | `src/modules/auth/`、`src/modules/captcha/service.py` | 新增 `/auth/me`；清理 token/验证码明文日志输出 |
| 系统管理 | `user/`、`role/`、`permission/` 的 `api.py`、`schema.py`、`service.py` | 接口挂载登录/权限校验依赖；权限码格式校验；删除权限/角色时关联清理 |
| 业务模块 | `provider/`、`model/`、`prompt/`、`knowledge/`、`tool/`、`agent/` 的 `api.py` | 接口挂载登录/权限校验依赖；知识库上传依赖替换为 `require_permission("knowledge:upload") -> User` |
| 数据 | `init_data.py`、`bootstrap_db.py`、`src/infra/database.py` | 权限目录、默认角色授权、存量权限码迁移与幂等同步入口；已有库启动时自动触发 RBAC 同步；SQLite 外键开启（或显式关联清理） |
| 前端认证 | `services/auth.ts`、`services/api/auth.ts`、`services/mock/auth.ts`、`services/api/client.ts`、`components/AuthGuard.tsx` | `/auth/me`（及 Mock `getCurrentUser()`）对接、权限状态加载、401/403 处理、清理残留登录态 |
| 前端权限 | 新增权限常量/权限 Guard/403 页面；`layouts/DashboardLayout.tsx`、`App.tsx`、各业务与系统管理页面、`pages/tool/`（补建编辑路由） | 菜单过滤（含新增供应商管理入口）、路由拦截、按钮按权限显隐；`/tools/:id/edit` 编辑模式 |
| 前端 Mock | `services/mock/auth.ts`、`services/mock/data/system.ts` | Mock 当前用户返回超级管理员与 51 权限码；Mock 权限目录可同步更新 |
| 测试 | `test/` | 新增 RBAC 认证/授权/同步测试；修复/跳过失效的既有测试（`test_my_token`、`test_file_uploader`） |

---

## 11. 风险与约束

| 编号 | 风险/约束 | 应对 |
|------|----------|------|
| R-1 | 新增接口鉴权可能影响现有前端页面与联调脚本（任何未带 token 的调用都会 401） | 前端 `apiClient` 已统一注入 token；登录/验证码走独立方法；联调前确认所有业务请求带 token。已知例外：`pages/model/Test.tsx` 直接 `fetch` `/api/v1/chat/stream`（且读取 `localStorage.token` 与实际 `access_token` 不一致，后端也无该接口），不属于本期受保护接口，需在验收中排除或顺手改为占位/tokenStorage（不作为 401 验收对象） |
| R-2 | 权限码更名与旧通配符清理导致存量 SQLite/MySQL 数据库权限数据不一致 | FR-3.3/FR-3.4/FR-3.7：启动引导时幂等同步（补新码、迁移旧码、移除旧通配符码、补齐默认授权、清理关联）；必要时备份 `chenguang.db` 后重建 |
| R-3 | 逐接口挂载权限码易遗漏 | 建立接口-权限映射表（6.2.1）；测试遍历 `app.routes` 与映射表比对，验收 AC-10 量化核对 |
| R-4 | 前后端权限码不一致或前端漏控 | 权限码常量集中定义；后端为权威校验方，前端仅做展示控制；跨权限依赖按 6.4.1/6.4.2 组合条件实现 |
| R-5 | `test/` 既有测试失效：`test_my_token` 硬编码 token 已过期、`test_file_uploader` 依赖外部 MinIO 与本机绝对路径 | 按 AC-18 处理：`test_my_token` 改为动态生成 token，`test_file_uploader` 增加跳过标记或移出默认用例集，并补充新的 RBAC 测试 |
| R-6 | 当前 JWT 密钥（`utils/jwt_utils.py`）、验证码等配置硬编码在代码中 | 本期不在范围，记录为技术债 |
| R-7 | 已有数据库升级时 `bootstrap_db.py` 不会重新执行 `init_data.py`，迁移可能不触发 | 通过 FR-3.7 改造引导脚本，在已有库路径调用 RBAC 同步；AC-12 专门验收旧库升级 |
| R-8 | 权限管理页面手工删除容器内角色关联在 SQLite 下不级联 | 通过 FR-3.5 开启 SQLite 外键或显式清理，AC-21 验收 |

---

## 12. 待确认事项

无。需求对齐结论：

- 授权范围：仅功能级权限，不做数据归属/数据级权限；
- 权限码粒度：细粒度 `资源:动作`；
- 认证方式：沿用现有验证码 + JWT，不引入 refresh token、服务端登出；
- 智能助手：后续版本实现，本期不设计不实现。

---

## 13. 后续规划：智能助手（本期不实现）

> 本节仅用于占位与依赖说明，不构成 V2 交付内容。

- **定位**：在平台内提供对话式智能助手能力（待后续需求澄清确定具体形态、交互与范围）。
- **前置依赖**：V2 的 RBAC 认证与授权基础（登录态、权限码体系、`/auth/me`），后续智能助手的接口需按相同规范挂载登录与权限校验，并在权限目录中新增对应权限码。
- **后续动作**：进入下一轮头脑风暴 / 需求对齐，单独输出需求文档后再进入设计与开发。

---

## 14. 变更记录

| 版本 | 日期 | 说明 |
|------|------|------|
| V2.0 | 2026-12-17 | 基于 `docs/PROJECT_SPEC.md` 与现有代码现状编制；新增 RBAC 模块补全需求（认证 + 授权 + 权限数据 + 前端权限控制），预留智能助手规划 |
| V2.0-r2 | 2026-12-17 | 根据独立审查修订：补充存量库同步触发路径（bootstrap_db）、页面跨权限依赖、菜单规则、工具编辑路由、测试处理、SQLite 外键、require_permission 返回 User、Mock 权限数据、权限码格式校验与初始化幂等语义、日志脱敏范围；新增附录 A 平台总体说明 |

---

## 附录 A：平台总体说明（基于 `docs/PROJECT_SPEC.md` 更新至当前代码现状）

> 本附录整理自 V1 项目说明书并修正为当前仓库的实际状态（如数据库默认 SQLite、业务模块已实现、前端已对接真实 API 等），用于在 V2 PRD 中保留平台全貌。若与 `docs/PROJECT_SPEC.md` 冲突，以本附录与当前代码为准。

### A.1 项目概述与开发状态

辰光Agent平台是一个企业级 AI Agent 管理平台，提供 Agent 全生命周期管理、知识库（RAG）管理、Prompt 工程、模型与供应商管理、工具编排、对话日志分析等能力。采用前后端分离架构：

- **后端**：Python 3.13 + FastAPI（异步），位于 `src/`
- **前端**：React 19 + TypeScript + Vite，位于 `app/`
- **数据库**：SQLAlchemy 2.0 异步 ORM；本地默认 SQLite（`chenguang.db`），可选 MySQL
- **缓存**：本地默认 fakeredis（内存实现，接口与 Redis 一致）；可选真实 Redis
- **对象存储**：MinIO（知识库文档）
- **数据库迁移**：Alembic + `bootstrap_db.py` / `init_data.py` 引导脚本

当前状态：

| 层 | 状态 |
|---|---|
| 后端 — RBAC 基础模块（用户/角色/权限/认证/验证码） | ✅ 已实现（V2 补全认证与授权闭环） |
| 后端 — 业务模块（供应商/模型/Prompt/知识库/工具/Agent） | ✅ 已实现 CRUD 与业务动作接口 |
| 后端 — 对话日志/数据统计/API 密钥/审计日志/告警规则/系统配置 | ❌ 未实现后端模块（前端为 Mock/占位） |
| 后端 — 智能助手 | ❌ 后续规划（见正文第 13 节） |
| 前端 — 页面 UI + Mock 数据 | ✅ 已实现 |
| 前端 — 对接真实后端 API | ✅ 认证、系统管理（用户/角色/权限）、Agent/模型/Prompt/知识库/工具已对接；其余模块仍为 Mock |

### A.2 目录结构

```
rongchuang-agent-platform-v4/
├── .env / .env.example          # 后端环境变量
├── alembic.ini / alembic/       # 数据库迁移配置与版本脚本
├── bootstrap_db.py              # 数据库引导（建库/迁移/损坏时备份重建）
├── init_data.py                 # 幂等演示数据（用户/角色/权限 + 业务示例，admin/123456）
├── start.bat                    # 一键启动（GBK + CRLF 编码，勿改换行/编码）
├── wait_ready.py                # 启动等待脚本
├── requirements.txt             # Python 依赖
├── src/                         # 后端源码
│   ├── main.py                  # FastAPI 入口：CORS、中间件、路由、异常处理、lifespan
│   ├── core/                    # config、base_model、base_repository、base_schema、deps、exceptions、logger
│   ├── infra/                   # database（SQLAlchemy 异步引擎/会话）、redis_cache、minio_client
│   ├── middlewares/logging.py   # 请求日志中间件
│   ├── modules/                 # auth、captcha、user、role、permission、provider、model、prompt、knowledge、tool、agent
│   ├── utils/                   # jwt_utils、password_utils
├── app/                         # 前端源码
│   ├── .env / .env.local        # Vite 环境变量
│   ├── src/
│   │   ├── main.tsx / App.tsx   # 入口与路由
│   │   ├── layouts/DashboardLayout.tsx
│   │   ├── pages/               # 各模块页面
│   │   ├── components/ui/       # Shadcn UI 组件
│   │   ├── services/            # 数据服务层（config、api/、mock/、types/、模块切换入口）
│   │   └── hooks/
│   └── docs/                    # 前端设计文档
├── docs/                        # PROJECT_SPEC.md、prd/、ui/ 原型、design/、openapi.json
├── test/                        # pytest 测试
└── docker/docker-compose.yaml   # 可选 MySQL/Redis/MinIO 服务
```

### A.3 后端架构要点

- **启动**：`uvicorn src.main:app --port 8080 --reload`，健康检查 `GET /health`。
- **应用工厂 `create_app()`**：创建 FastAPI 实例 → 注册 `LoggingMiddleware` 与 CORS（允许 `localhost:3000`、`localhost:5173`）→ 注册全局异常处理器（`BizException` / `Exception`）→ 注册所有模块路由（统一前缀 `/api/v1`）；`lifespan` 中初始化日志、尝试确保 MinIO 桶存在、关闭时释放数据库引擎。
- **模块分层**：每个模块 `modules/<name>/` 包含 `api.py`（路由）、`service.py`（业务）、`repository.py`（数据，继承通用 `BaseRepository`）、`model.py`（ORM，继承 `BaseModel`）、`schema.py`（Pydantic 请求/响应）；依赖注入链为 API → Service → Repository。
- **核心基类**：
  - `BaseModel`：`id`（BigInteger 自增主键）、`created_at`、`updated_at`；
  - `BaseRepository[T]`：`get_by_id`、`get_all`、`create`、`update`、`delete`、`delete_by_id`、`get_page`（分页 + 模糊搜索）；
  - `ResponseSchema[T]`：`{code: 200, message: "success", data: T}`；`PageResult[T]`：`{items, total, page, page_size}`。
- **已注册路由前缀**：`/api/v1/auth`（登录；V2 新增 `/me`）、`/api/v1/captcha`、`/api/v1/users`、`/api/v1/roles`、`/api/v1/permissions`、`/api/v1/providers`、`/api/v1/models`、`/api/v1/prompts`、`/api/v1/knowledge-bases`、`/api/v1/tools`、`/api/v1/agents`。
- **认证机制（V1 现状，V2 补全）**：登录校验验证码（Redis `captcha:{key}`，5 分钟过期）→ 校验用户名/密码（bcrypt）→ 更新 `last_login` → 签发 JWT（HS256，30 分钟，`sub` 为用户 ID 字符串）；`deps.py:get_current_user()` 从 `Authorization: Bearer` 解析 token 并查询用户。**V1 仅知识库上传与 `/users/me` 使用该依赖，V2 按要求补齐全部接口与权限校验。**
- **配置**：`pydantic-settings` 从 `.env` 读取 `APP_*`、`DB_*`、`REDIS_*`、`MINIO_*`、`LOG_*`；`get_settings()` 为 `lru_cache` 单例。本地 `config.py:DATABASE_URL` 固定为 `sqlite+aiosqlite:///./chenguang.db`；`redis_cache.py` 使用 fakeredis 内存实现。
- **数据库引导与迁移**：Alembic 异步环境（`alembic upgrade head`）；`bootstrap_db.py` 处理全新建库（`init_data.py` + stamp）、缺版本表、正常升级、迁移失败备份重建；`init_data.py` 写入演示 RBAC 数据与业务示例数据（幂等）。`start.bat` 启动前端、后端并调用 `bootstrap_db.py`。

### A.4 前端架构要点

- **技术栈**：React 19、TypeScript 5.9（严格模式）、Vite 7、React Router v7、Tailwind CSS v4、Shadcn UI（Radix）、Lucide 图标；无全局状态管理库，HTTP 使用原生 `fetch` 封装。
- **启动**：`cd app && npm install && npm run dev`；`.env.local` 当前配置 `VITE_USE_MOCK=false`、`VITE_API_BASE=http://localhost:8080/api/v1`；`config.ts` 中 `USE_MOCK = VITE_USE_MOCK !== 'false'`，`API_BASE` 默认 `/api`。
- **路由结构**：`/login` 独立；其余路由在 `AuthGuard` + `DashboardLayout` 内：工作台（`/`）、个人中心（`/profile`、`/settings`）、Agent（`/agents`、`/agents/create`、`/agents/:id`、`/agents/:id/edit`、`/agents/:id/test`、`/agents/:id/versions`、`/agents/:id/monitor`）、模型（`/models`、`/models/create`、`/models/:id/edit`、`/models/:id/test`、`/models/providers`）、Prompt（`/prompts`、`/prompts/create`、`/prompts/:id/edit`、`/prompts/:id/versions`）、知识库（`/knowledge`、`/knowledge/create`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments`、`/knowledge/:id/test`）、工具（`/tools`、`/tools/create`、`/tools/:id`）、对话日志（`/conversations`、`/conversations/:id`）、数据统计（`/analytics`、`/analytics/costs`、`/analytics/evaluation`）、系统管理（`/system/users`、`/system/roles`、`/system/permissions`、`/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings`）。
- **数据服务层**：每个模块在 `services/<module>.ts` 依 `USE_MOCK` 导出 Mock 或 API 实现；`services/api/client.ts` 封装 fetch，自动注入 `Authorization: Bearer <token>`（`tokenStorage` 读写 `localStorage.access_token`），HTTP 401 清 token 跳登录，业务码非 200 抛错并解包 `data`；`services/auth.ts` 提供验证码/登录/登出/登录态判断。
- **主布局与守卫**：`DashboardLayout` 提供侧边栏菜单、面包屑、用户下拉菜单；`AuthGuard` 当前仅判断是否存在 token。V2 按 FR-4 增加权限状态与菜单/路由/按钮控制。

### A.5 数据模型速查

| 表名 | 模型类 | 关键字段 |
|------|--------|---------|
| `users` | `User` | username, email, hashed_password, is_active, is_superuser, last_login, roles(M:N) |
| `roles` | `Role` | code, name, description, permissions(M:N) |
| `permissions` | `Permission` | code, name, description |
| `user_roles` | 关联表 | user_id, role_id（复合主键） |
| `role_permissions` | 关联表 | role_id, permission_id（复合主键） |
| `model_providers` | `ModelProvider` | name, type, status, endpoint, api_key 等 |
| `models` | `LLMModel` | name, model_id, provider_id, capabilities, context_length, status, 价格、调用统计等 |
| `prompts` / `prompt_versions` | `Prompt` / `PromptVersion` | name, category, content/variables, version, status, 版本快照等 |
| `knowledge_bases` | `KnowledgeBase` | name, status, embedding_model, 分段策略（chunk_*）、检索策略（retrieval_strategy/top_k/similarity_threshold） |
| `documents` | `Document` | knowledge_base_id, file_name, file_type, minio_path, status, segment_count, uploaded_by |
| `segments` | `Segment` | knowledge_base_id, document_id, content, word_count, token_count, keywords 等 |
| `tools` | `Tool` | name, type（builtin/http_api/custom_function）, status, config, function_definition, 调用统计 |
| `agents` / `agent_versions` | `Agent` / `AgentVersion` | name, type, status, model_id, config(JSON), version, 运行统计；版本快照 config/changelog/is_current/published_by |

> 对话日志、数据统计、工作台等当前仅在前端 `services/types/` + `services/mock/` 中定义类型与 Mock 数据，后端尚无对应表与接口。Agent/Prompt/KnowledgeBase/Tool 已有 `created_by`（Document 有 `uploaded_by`），仅作记录用途，V2 不用于数据级权限过滤。

### A.6 开发约定

- **新增后端模块**：创建五件套 → 在 `src/main.py` 注册路由（`/api/v1`）→ 在 `alembic/env.py` 导入模型 → 生成并执行 Alembic 迁移；遵循 PEP 8/类型提示/`Depends` 注入/`BizException(code, message)`。
- **响应格式**：统一 `{code, message, data}` 与 `PageResult`；业务异常返回 HTTP 200 + 业务码（V2 仅 401/403 改为对应 HTTP 状态码）。
- **新增前端页面/服务**：`pages/<module>/` 创建页面并在 `index.ts` 导出 → `App.tsx` 注册路由 → `DashboardLayout` 加菜单；服务层按 `types` → `mock` → `api` → 切换入口 四步；页面统一 `import { xxxService } from '@/services/xxx'`。
- **命名**：组件 PascalCase，服务/类型文件 camelCase；路径别名 `@/` → `app/src/`；提交摘要使用单行中文；分支 `Feat_xxx`。

### A.7 环境搭建与关键依赖

```bash
# 后端
conda create -n chenguang python=3.13 && conda activate chenguang
pip install -r requirements.txt
cp .env.example .env        # 按需修改
python bootstrap_db.py      # 或 alembic upgrade head / python init_data.py
uvicorn src.main:app --port 8080 --reload

# 前端
cd app && npm install && npm run dev

# 测试
pytest test/test_jwt.py::test_encode_jwt
```

- 后端依赖：fastapi、uvicorn、sqlalchemy、aiosqlite、asyncmy、alembic、pydantic / pydantic-settings、redis、fakeredis、PyJWT、bcrypt、captcha + pillow、minio、loguru、pytest / pytest-asyncio；本地免 Docker 可用，`docker/docker-compose.yaml` 提供可选 MySQL/Redis/MinIO。
- 前端依赖：react / react-dom、react-router-dom、radix-ui、tailwindcss、lucide-react、class-variance-authority / clsx / tailwind-merge、vite、typescript。

### A.8 设计文档索引

| 文档 | 内容 |
|------|------|
| `docs/PROJECT_SPEC.md` | V1 项目说明书（部分基线已过时，以本 PRD 附录 A 为准） |
| `docs/prd/PROJECT_SPEC_V2.md` | 本文档：V2 PRD（平台总体说明 + RBAC 补全需求） |
| `docs/prd/PROJECT_SPEC_V2_REVIEW.md` | V2 PRD 审查记录 |
| `app/docs/00-架构总览.md` ～ `10-API接口规范.md` | 前端各模块设计文档与接口规范 |
| `docs/ui/v1_dashboard.html` ～ `v9_system.html` | 前端 UI 原型 |
| `docs/openapi.json` | 接口导出文件 |
