# 辰光Agent平台 — 产品需求文档（PRD）V3.0（全量版）

| 项目 | 内容 |
|------|------|
| 文档名称 | 辰光Agent平台产品需求文档 V3.0（全量版） |
| 文档编号 | PROJECT_SPEC_V3 |
| 版本 | V3.0（全量整合版） |
| 编写日期 | 2026-12-18 |
| 适用范围 | 辰光Agent平台（后端 FastAPI + 前端 React） |
| 基线文档 | `docs/PROJECT_SPEC.md`（V1 项目说明书）、`docs/prd/PROJECT_SPEC_V2.md`（V2 RBAC 补全 PRD） |
| 本文档性质 | **全量版**：整合 V1 的平台总体说明与 V2 的功能需求，形成单份自洽的完整需求规格 |
| 本期新增 | RBAC 模块补全（认证 + 授权 + 权限数据 + 前端权限控制） |
| 后续规划 | 智能助手、对话日志、数据统计、API 密钥、审计日志、告警规则、系统配置（见第 12 节） |

> **阅读指引**：本文档为全量版，第 1～4 章为背景、现状与范围；第 5～9 章为平台总体说明（架构、技术栈、数据模型、开发约定、环境）；第 10～11 章为 V3 本期 RBAC 补全的功能需求与验收标准。若需了解"为什么做"，读第 1～4 章；若需了解"系统是什么"，读第 5～9 章；若需了解"本期做什么、怎么验收"，读第 10～11 章。

---

## 目录

1. [背景与目标](#1-背景与目标)
2. [术语定义](#2-术语定义)
3. [现状基线](#3-现状基线)
4. [V3 范围](#4-v3-范围)
5. [平台总体说明](#5-平台总体说明)
6. [后端架构](#6-后端架构)
7. [前端架构](#7-前端架构)
8. [数据模型](#8-数据模型)
9. [接口总览](#9-接口总览)
10. [V3 功能需求（RBAC 补全）](#10-v3-功能需求rbac-补全)
11. [验收标准](#11-验收标准)
12. [后续规划](#12-后续规划)
13. [开发约定与环境](#13-开发约定与环境)
14. [设计文档索引](#14-设计文档索引)
15. [变更记录](#15-变更记录)

---

## 1. 背景与目标

### 1.1 背景

辰光Agent平台是一个**企业级 AI Agent 管理平台**，提供 Agent 全生命周期管理、知识库（RAG）管理、Prompt 工程、模型与供应商管理、工具编排、对话日志分析等能力。平台采用前后端分离架构，后端 FastAPI（异步），前端 React 19 + TypeScript + Vite。

平台已完成以下能力并经过功能验证：

- **RBAC 基础数据**：用户、角色、权限三张表及多对多关联；
- **认证**：验证码 + 用户名密码登录，签发 JWT；
- **系统管理**：用户 / 角色 / 权限的增删改查与分配；
- **业务模块**：供应商（Provider）、模型（Model）、Prompt、知识库（Knowledge）、工具（Tool）、Agent 的后端 CRUD 接口与前端页面。

但平台的 RBAC 只完成了"数据表与界面"，**认证与授权尚未形成闭环**：除知识库上传与 `GET /users/me` 外，业务接口均未校验登录态；系统没有任何"用户是否有权限操作某资源"的判断；权限码只覆盖了少数接口；前端只判断本地是否存在 token，不按权限控制页面与操作。

> 注：现有自动化测试中 `test/test_jwt.py::test_my_token` 使用已过期的硬编码 token、`test/test_file_uploader.py` 依赖外部 MinIO 与本机文件路径，本期一并整理，见 AC-18。

### 1.2 V3 目标

在不重做已有系统管理 CRUD 的前提下，**补全现有 RBAC 模块**，交付一个可验收的"认证 + 授权"闭环：

1. **认证**：公开白名单之外的所有接口统一校验登录态，未认证 / 登录失效返回明确的 401 契约；提供当前用户及其角色、权限码查询接口，供前端使用。
2. **授权**：建立统一的功能级权限校验机制，按照"资源:动作"细粒度权限码，对全部已实现业务接口及系统管理接口执行权限校验；无权限返回明确的 403 契约。
3. **权限数据**：建立完整、规范的权限码目录，并更新初始化数据与默认角色授权。
4. **前端权限控制**：登录后加载当前用户权限，按权限隐藏菜单、拦截路由、隐藏操作按钮，并正确处理 401 / 403。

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
| 认证（Authentication） | 确认请求者身份，即"登录"：校验验证码 + 用户名 + 密码，签发 JWT，后续请求通过 `Authorization: Bearer <token>` 证明身份 |
| 授权（Authorization） | 在身份已知的前提下，判断当前用户是否有权限执行某个操作，即"权限校验" |
| 权限码（Permission Code） | 平台中最小授权单元的编码，格式为 `资源:动作`，例如 `agent:create` |
| 角色（Role） | 一组权限的集合，例如 `admin`、`operator`；用户通过角色获得权限 |
| 超级管理员 | `users.is_superuser = true` 的用户，绕过权限码校验，拥有全部功能权限 |
| 功能级权限 | 只判断"用户能否执行某类操作"，不判断"某条具体数据是否属于该用户" |
| Mock 模式 | 前端通过 `VITE_USE_MOCK` 开关使用内存模拟数据而非真实后端接口的运行方式 |
| 路由前缀 | 所有后端接口统一挂载在 `/api/v1` 下（健康检查 `/health` 除外） |

---

## 3. 现状基线

### 3.1 已实现能力

| 类别 | 现状 |
|------|------|
| 后端框架 | FastAPI（异步），路由统一挂载 `/api/v1`，统一响应 `{code, message, data}` |
| 数据库 | SQLAlchemy 2.0 异步 ORM；本地开发默认 SQLite（`chenguang.db`），可选 MySQL |
| 缓存 | Redis 接口，本地开发默认 fakeredis；用于验证码存储（5 分钟过期） |
| 对象存储 | MinIO（知识库文档上传） |
| 认证 | `POST /api/v1/auth/login`（验证码 + 用户名 + 密码），bcrypt 校验密码，JWT HS256，有效期 30 分钟 |
| RBAC 数据 | `users`、`roles`、`permissions`、`user_roles`、`role_permissions`；`User.roles` 与 `Role.permissions` 均 `lazy="selectin"` |
| 系统管理接口 | 用户查询/创建/删除 + 分配角色 + 查询用户角色（无"更新用户"接口）；角色 CRUD + 分配权限；权限 CRUD + 分页搜索 |
| 业务接口 | 供应商、模型、Prompt、知识库（含文档上传/分段）、工具、Agent（含版本发布/回滚、启停）的 CRUD 及业务动作接口，业务模块共 52 条路由（provider 6 + model 5 + prompt 8 + knowledge 15 + tool 8 + agent 10） |
| 前端 | React 19 + TS + Vite；路由守卫 `AuthGuard` 仅判断 `localStorage` 中是否存在 `access_token`；`apiClient` 注入 Bearer token、HTTP 401 时清 token 并跳转 `/login` |
| 演示数据 | `init_data.py` 初始化用户/角色/权限及业务演示数据；管理员账号 `admin / 123456`，`is_superuser = true` |

### 3.2 差距分析（V3 待解决）

| 编号 | 现状问题 | 影响 | V3 处理 |
|------|---------|------|---------|
| G-1 | 除知识库上传接口与 `GET /users/me` 外，业务接口与系统管理接口均未依赖 `get_current_user` 校验登录态 | 未登录即可调用任意接口，认证形同虚设 | 全部受保护接口统一鉴权 |
| G-2 | 无权限校验依赖与判定逻辑，系统未使用 `permissions` 表做授权 | 无法实现"判断某用户是否有操作该资源的权限" | 新增统一权限校验依赖与匹配规则 |
| G-3 | 后端 `BizException(code=401)` 返回 HTTP 200，前端仅在 HTTP 401 时清 token 跳登录 | token 过期被当作普通业务错误，不会跳转登录 | 统一 401 / 403 HTTP 契约 |
| G-4 | 权限码不完整且风格不统一：`user:list`/`role:list` 与 `agent:*` 混用，缺少大量动作权限码 | 无法覆盖全部接口，角色无法精确授权 | 建立统一 `资源:动作` 权限目录 |
| G-5 | `GET /users/me` 仅返回基础信息，不含角色与权限码 | 前端无法据此渲染菜单和按钮 | 新增 `GET /auth/me` 返回用户 + 角色 + 权限码 |
| G-6 | 前端仅做"有无 token"判断，菜单、路由、按钮不区分权限 | 无权限用户仍可进入页面并触发操作 | 前端权限加载、菜单过滤、路由与按钮控制 |
| G-7 | 前端 `apiClient` 未处理 403（落入通用 `!res.ok` 分支抛出 `Error('API Error: 403')`） | 无权限时只显示泛化错误 | 403 统一提示"无权限"，不跳登录 |
| G-8 | 权限/角色删除时关联表清理依赖数据库级联，而默认 SQLite 未开启 `PRAGMA foreign_keys=ON` | 删除权限后 `role_permissions` 残留孤儿记录 | 开启 SQLite 外键或显式清理关联表 |
| G-9 | 工具"编辑"按钮跳转的路由 `/tools/:id/edit` 在 `App.tsx` 中不存在 | 点击落入"页面开发中"占位页 | 补建工具编辑路由与编辑模式 |
| G-10 | 已有数据库升级路径不触发权限同步：`bootstrap_db.py` 对已有库只做迁移/stamp，不调用 `init_data.py` | 存量库升级后权限码仍为旧数据，权限体系不完整 | 改造引导脚本，在已有库路径调用幂等 RBAC 同步 |

---

## 4. V3 范围

### 4.1 本期范围（In Scope）

1. **认证补全**
   - 公开白名单之外的所有接口统一认证；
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
   - 403 处理与无权限提示；
   - 补建工具编辑路由。
5. **测试**
   - 补充 RBAC 自动化测试，覆盖认证、授权、通配符、超级管理员、403/401 契约、初始化/同步幂等与权限删除关联清理；
   - 修复/隔离既有失效测试（`test_my_token`、`test_file_uploader`）。

### 4.2 本期不做（Out of Scope / 非目标）

| 项目 | 说明 |
|------|------|
| 智能助手 | 后续版本实现，本期仅保留规划（见第 12 节），不设计接口、不写代码 |
| 数据级 / 行级权限 | 不判断资源归属（如"只能改自己创建的 Agent"），不新增归属字段，也不利用现有 `created_by` / `uploaded_by` 等字段做数据范围过滤 |
| 多租户 / 部门 / 组织架构 | 不引入 |
| 刷新令牌（refresh token） | 保持 JWT 30 分钟有效期，过期后重新登录 |
| 服务端登出 / token 黑名单 | 登出仅由前端清除本地 token，服务端不维护黑名单 |
| 第三方登录 / SSO | 不引入 |
| 权限缓存 | 每次请求实时查询用户权限，不引入额外缓存层 |
| 权限变更实时生效 | 权限调整对在线用户在下一次加载 `/auth/me`（刷新页面或重新登录）后生效 |
| 未实现模块的权限接入 | 对话日志、数据统计、API 密钥、审计日志、告警规则、系统配置等当前仅前端 Mock/占位，且无后端模块，不在本期接入权限（**仅前端登录可见**，即这些页面已位于 `AuthGuard` 之内；因无后端接口，本期不存在接口级鉴权），待后端实现时按本规范接入 |
| 用户信息修改、密码修改、找回密码 | 不新增对应接口；保留已有 `user:update` 权限码供后续使用 |
| 数据库表结构变更 | 本期不新增、不修改任何数据库表字段 |

---

## 5. 平台总体说明

### 5.1 项目概述与开发状态

辰光Agent平台的目标是为企业内部提供统一的大模型与 Agent 整合、管理能力。采用前后端分离架构：

- **后端**：Python 3.13 + FastAPI（异步），位于 `src/`
- **前端**：React 19 + TypeScript + Vite，位于 `app/`
- **数据库**：SQLAlchemy 2.0 异步 ORM；本地默认 SQLite（`chenguang.db`），可选 MySQL
- **缓存**：本地默认 fakeredis（内存实现，接口与 Redis 一致）；可选真实 Redis
- **对象存储**：MinIO（知识库文档）
- **数据库迁移**：Alembic + `bootstrap_db.py` / `init_data.py` 引导脚本

当前状态：

| 层 | 状态 |
|---|---|
| 后端 — RBAC 基础模块（用户/角色/权限/认证/验证码） | ✅ 已实现（V3 补全认证与授权闭环） |
| 后端 — 业务模块（供应商/模型/Prompt/知识库/工具/Agent） | ✅ 已实现 CRUD 与业务动作接口 |
| 后端 — 对话日志/数据统计/API 密钥/审计日志/告警规则/系统配置 | ❌ 未实现后端模块（前端为 Mock/占位） |
| 后端 — 智能助手 | ❌ 后续规划（见第 12 节） |
| 前端 — 页面 UI + Mock 数据 | ✅ 已实现 |
| 前端 — 对接真实后端 API | ✅ 认证、系统管理（用户/角色/权限）、Agent/模型/Prompt/知识库/工具已对接；其余模块仍为 Mock |

### 5.2 目录结构

```
rongchuang-agent-platform-v4/
├── .env / .env.example          # 后端环境变量
├── alembic.ini / alembic/       # 数据库迁移配置与版本脚本
│   ├── env.py                   # 迁移环境（异步引擎）
│   └── versions/                # 迁移版本文件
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
├── docs/                        # PROJECT_SPEC.md、prd/（含本文档 PROJECT_SPEC_V3.md）、ui/ 原型、design/、openapi.json
├── test/                        # pytest 测试
└── docker/docker-compose.yaml   # 可选 MySQL/Redis/MinIO 服务
```

---

## 6. 后端架构

### 6.1 启动与应用工厂

- **启动命令**：`uvicorn src.main:app --port 8080 --reload`；健康检查 `GET /health`（返回 `{"status": "ok"}`，不在 `/api/v1` 下）。
- **应用工厂 `create_app()`**：
  1. 创建 FastAPI 实例；
  2. 注册 `LoggingMiddleware`（请求耗时日志）与 CORS（允许 `http://localhost:3000`、`http://localhost:5173`，允许携带凭证、全部方法与请求头）；
  3. 注册全局异常处理器（`BizException` / `Exception`）；
  4. 注册全部模块路由（统一前缀 `/api/v1`）。
- **`lifespan`**：启动时配置日志、尝试确保 MinIO 桶存在（失败仅记录错误，不阻断启动）；关闭时释放数据库引擎。

### 6.2 模块分层

每个业务模块 `modules/<name>/` 包含五件套：

```
modules/<module_name>/
├── api.py          # 路由层：接收请求 → 调用 Service → 封装 ResponseSchema 返回
├── service.py      # 业务层：业务逻辑 + 校验 → 调用 Repository
├── repository.py   # 数据层：继承 BaseRepository，提供特定查询方法
├── model.py        # ORM 模型：继承 BaseModel（自带 id/created_at/updated_at）
└── schema.py       # Pydantic 模型：请求体（Create/Update）+ 响应体（Read）
```

**依赖注入链**：

```
API 层 ← Depends(get_xxx_service)
  └── Service ← __init__(db: AsyncSession)
        └── Repository ← __init__(Model, db)
              └── BaseRepository（通用 CRUD + 分页搜索）
```

### 6.3 核心基类

**`BaseModel`**（`src/core/base_model.py`）：所有 ORM 模型继承。自带字段 `id`（BigInteger 自增主键，SQLite 下通过 `with_variant(Integer, "sqlite")` 兼容自增）、`created_at`、`updated_at`。

**`BaseRepository[T]`**（`src/core/base_repository.py`）：泛型类，T 必须是 `BaseModel` 子类。提供 `get_by_id`、`get_all`、`create`、`update`、`delete`、`delete_by_id`，核心方法 `get_page(offset, limit, keyword, search_fields)` 提供通用分页 + 模糊搜索。

**`ResponseSchema[T]` / `PageResult[T]`**（`src/core/base_schema.py`）：

```python
class ResponseSchema(BaseModel, Generic[T]):
    code: int = 200
    message: str = "success"
    data: Optional[T] = None

class PageResult(BaseModel, Generic[T]):
    items: list[T] = []
    total: int = 0
    page: int = 1
    page_size: int = 20
```

**`PageParams`**（`src/core/deps.py`）：通用分页参数，通过 `Depends()` 注入。字段 `page`（默认 1，≥1）、`page_size`（默认 10，1~100）、`keyword`（可选）；只读属性 `offset = (page-1)*page_size`。注意：`PageParams.page_size` 默认 10（请求侧默认值），`PageResult.page_size` 默认 20（响应结构体的字段默认值）；实际分页条数以请求传入值为准。

### 6.4 已注册路由前缀

`/api/v1/auth`（登录；本期新增 `/me`）、`/api/v1/captcha`、`/api/v1/users`、`/api/v1/roles`、`/api/v1/permissions`、`/api/v1/providers`、`/api/v1/models`、`/api/v1/prompts`、`/api/v1/knowledge-bases`、`/api/v1/tools`、`/api/v1/agents`。

### 6.5 认证机制

**当前（V1 基线）**：

1. **登录流程** `POST /api/v1/auth/login`：前端提交 `{username, password, captcha_key, captcha_code}` → 后端校验验证码（Redis `captcha:{key}`，5 分钟过期）→ 校验用户名/密码（bcrypt）→ 校验账号启用状态 → 更新 `last_login` → 签发 JWT（HS256，30 分钟，`sub` 为用户 ID 字符串）。
2. **接口鉴权**：`src/core/deps.py:get_current_user()` 从 `Authorization: Bearer <token>` 提取 token，解码 JWT 取 `user_id`，查询数据库返回完整 `User` 对象（含角色，`lazy="selectin"` 立即加载）。**当前仅 `GET /users/me` 与知识库上传接口使用该依赖**。注意：`src/modules/user/api.py` 中 `/me` 的处理函数与所依赖的 `get_current_user` **同名**（局部遮蔽），本期统一替换依赖时需注意区分。
3. **验证码** `GET /api/v1/captcha`：生成 4 位随机字符 + UUID key，存入 Redis，返回 base64 图片 + key。

**本期补全**：公开白名单之外的全部接口统一挂载认证依赖，其中需权限码校验的 72 条再挂载授权依赖，见第 10 章。

### 6.6 配置管理

通过 `.env` + `pydantic-settings` 管理，`get_settings()` 为 `lru_cache` 单例：

```env
APP_NAME=辰光Agent
APP_ENV=dev
APP_DEBUG=true
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=123456
DB_NAME=chenguang
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=123456
REDIS_DB=0
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=knowledge-docs
MINIO_SECURE=false
LOG_LEVEL=DEBUG
LOG_DIR=logs
```

- 本地开发免 Docker：`config.py:DATABASE_URL` 固定返回 `sqlite+aiosqlite:///./chenguang.db`。
- 缓存：`infra/redis_cache.py` 使用 `fakeredis.aioredis.FakeRedis`，接口与真实 Redis 完全一致。
- 说明：上列示例值取自 `.env.example`；本地实际 `.env` 中 `DB_*` 与 `REDIS_*` 通常被注释，使用上述默认值 + SQLite + fakeredis 运行。
- 可选真实 MySQL/Redis/MinIO 由 `docker/docker-compose.yaml` 提供。

### 6.7 数据库引导与迁移

- **Alembic**：异步环境（`alembic/env.py` 复用 `settings.DATABASE_URL`）；`alembic revision --autogenerate -m "msg"` 生成迁移，`alembic upgrade head` 执行。
- **`bootstrap_db.py`**（由 `start.bat` 调用）处理四种情况：
  1. 数据库文件不存在 → 建表 + 灌入演示数据 + `alembic stamp head`；
  2. 缺少迁移版本表 → 有业务数据则 `stamp head`，否则重新初始化（执行 `init_data.py`：`create_all` 建表 + 灌入演示数据）；
  3. 迁移版本落后 → `alembic upgrade head`；
  4. 迁移失败（脏状态）→ 备份旧库（`chenguang.db.bak_<时间戳>`）后重建。
- **`init_data.py`**：写入演示 RBAC 数据与业务示例数据；对用户/角色/权限数据保持幂等（重复执行不产生重复记录）。**本期需改造为按权限/角色维度分别对账，见 FR-3.3。**

---

## 7. 前端架构

### 7.1 技术栈

| 类别 | 技术 | 版本 |
|------|------|------|
| 框架 | React + TypeScript | React 19, TS 5.9（严格模式） |
| 构建 | Vite | 7.x |
| 路由 | React Router | v7 |
| UI 组件库 | Shadcn UI（Radix UI） | 最新 |
| 样式 | Tailwind CSS | v4 |
| 图标 | Lucide React | 最新 |
| 状态管理 | React useState + Context（无全局状态库） | - |
| HTTP 客户端 | 原生 `fetch` 封装 | - |

### 7.2 启动与环境

```bash
cd app
npm install
npm run dev          # 依据 .env.local 决定 Mock/真实

# 连接真实后端
VITE_USE_MOCK=false VITE_API_BASE=http://localhost:8080/api/v1 npm run dev
```

`services/config.ts`：

```typescript
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'   // 仅显式 'false' 时走真实 API
export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080/api'
```

### 7.3 路由结构

`/login` 为独立页面（无侧边栏）；其余路由均嵌套在 `path="/"` 的父路由内，父路由 element 为 `<AuthGuard><DashboardLayout /></AuthGuard>`，因此都先经登录校验再渲染在 `DashboardLayout` 中。

| 路径 | 页面组件 | 说明 |
|---|---|---|
| `/login` | `Login` | 独立路由 |
| `/`（index） | `Dashboard` | 工作台 |
| `/profile`、`/settings` | `Profile`、`Settings` | 个人中心 / 设置 |
| `/agents`、`/agents/create`、`/agents/:id`、`/agents/:id/edit`、`/agents/:id/test`、`/agents/:id/versions`、`/agents/:id/monitor` | Agent 各页面 | `/agents/:id/edit` 复用 `AgentCreate` |
| `/models`、`/models/create`、`/models/:id/edit`、`/models/:id/test`、`/models/providers` | 模型各页面 | `/models/:id/edit` 复用 `ModelCreate` |
| `/prompts`、`/prompts/create`、`/prompts/:id/edit`、`/prompts/:id/versions` | Prompt 各页面 | `/prompts/:id/edit` 复用 `PromptCreate` |
| `/knowledge`、`/knowledge/create`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments`、`/knowledge/:id/test` | 知识库各页面 | |
| `/tools`、`/tools/create`、`/tools/:id` | 工具各页面 | 本期补建 `/tools/:id/edit`（见 FR-4.10） |
| `/conversations`、`/conversations/:id` | 对话日志 | 前端 Mock |
| `/analytics`、`/analytics/costs`、`/analytics/evaluation` | 数据统计 | 前端 Mock |
| `/system/users`、`/system/roles`、`/system/permissions`、`/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` | 系统管理各页面 | 前三者对接真实 API，其余 Mock |
| `*`（兜底） | 内联占位 | 文本"页面开发中..." |

`AuthGuard`（`app/src/components/AuthGuard.tsx`）依赖 `authService.isLoggedIn()`（实现为 `!!tokenStorage.get()`，即判断 `localStorage` 中是否存在 `access_token`）；未通过时 `<Navigate to="/login" state={{ from: location }} replace />`。

### 7.4 侧边栏菜单结构（`DashboardLayout.tsx`）

**分组一：平台功能**（一级菜单）：工作台 `/`、Agent管理 `/agents`、模型管理 `/models`、Prompt管理 `/prompts`、知识库 `/knowledge`、工具管理 `/tools`、对话日志 `/conversations`、数据统计 `/analytics`。（当前代码中"模型管理"为一级菜单；本期按 FR-4.3 新增与之平级的"供应商管理" `/models/providers` 一级菜单项，插入位置紧邻"模型管理"之后；菜单顺序不作为验收项。）

**分组二：系统设置**（含可折叠的"系统管理"主菜单）：用户管理 `/system/users`、角色管理 `/system/roles`、权限管理 `/system/permissions`、API密钥 `/system/api-keys`、审计日志 `/system/audit`、告警规则 `/system/alerts`、系统配置 `/system/settings`。

其他要点：系统子菜单默认收起（`systemMenuOpen = false`）；一级菜单激活态使用前缀匹配，系统子菜单使用精确匹配；面包屑首项固定"首页"，系统路径会插入"系统管理"层级；右上角用户下拉菜单提供"我的账户/个人资料"→`/profile`、"账户设置"→`/settings`、"退出登录"（调用 `authService.logout()` 后跳转 `/login`）。

### 7.5 数据服务层（Mock/API 切换）

这是前端最重要的架构设计——**Mock/API 无缝切换**：

```
app/src/services/
├── config.ts              # USE_MOCK 开关 + API_BASE
├── agent.ts               # 对外暴露：export const agentService = USE_MOCK ? mock : api
├── model.ts               # 同上模式（model / prompt / knowledge / tool / conversation / analytics / dashboard / system / auth）
├── types/                 # TypeScript 类型定义
│   ├── common.ts          # ApiResponse, PaginatedResponse, PaginationParams
│   ├── agent.ts           # Agent, AgentConfig, AgentVersion, AgentStats
│   ├── model.ts           # Model, ModelProvider, ModelCapability
│   ├── prompt.ts          # Prompt, PromptVariable, PromptVersion
│   ├── knowledge.ts       # KnowledgeBase, Document, Segment, RetrievalResult
│   ├── tool.ts            # Tool, ToolDetail, HttpApiConfig, FunctionDefinition
│   ├── conversation.ts    # Conversation, ConversationTurn, TurnTrace
│   ├── analytics.ts       # AnalyticsOverview, DailyStats, CostAnalysis, Evaluation
│   ├── dashboard.ts       # DashboardStats, TrendData, AgentRanking, Alert
│   └── system.ts          # User, Role, Permission, ApiKey, AuditLog, AlertRule
├── mock/                  # Mock 实现（带模拟延迟，内存数据操作）
│   ├── agent.ts / model.ts / ...
│   └── data/              # Mock 静态数据（中文内容，15-20 条/列表）
└── api/                   # 真实 API 实现（调用 apiClient）
    ├── client.ts          # fetch 封装
    ├── agent.ts / model.ts / ...
```

页面统一调用方式：`import { agentService } from '@/services/agent'`，再 `await agentService.getAgents({ page: 1, pageSize: 20 })`。

**前端类型字段速查**（字段级定义以 `app/src/services/types/<module>.ts` 为准；实际数据字段名与后端 Pydantic Schema 对齐，采用 snake_case）：

| 类型 | 关键字段 |
|------|---------|
| `Agent` / `AgentConfig` / `AgentVersion` | id, name, description, type(conversation/tool/analysis/creative/workflow), status(active/inactive/error/draft), model_id, config, success_rate, call_count_7d, version；`AgentConfig`：model（模型参数）、prompt（系统提示词）、rag（知识库检索配置）、tools（工具列表）、advanced（欢迎语/建议问题/超时）；`AgentVersion`：版本、changelog、is_current |
| `Model` / `ModelProvider` | Model：id, name, model_id, provider_id, capabilities[], context_length, status, input_price, output_price, currency, is_default；ModelProvider：id, name, type(openai/anthropic/aliyun/azure/local/custom), status, endpoint, model_count |
| `Prompt` / `PromptVariable` | Prompt：id, name, description, category, tags[], content, variables[], version, status(draft/published), created_by；PromptVariable：name, type(string/number/boolean/text), description, default_value, required |
| `KnowledgeBase` / `Document` / `Segment` | KnowledgeBase：id, name, description, status, document_count, segment_count, embedding_model, 分段/检索策略字段, created_by；Document：id, file_name, file_type, status, segment_count, word_count, minio_path, uploaded_by；Segment：id, content, word_count, token_count, hit_count, position |
| `Tool` / `ToolDetail` | Tool：id, name, description, type(builtin/http_api/custom_function), status, call_count_7d, success_rate, avg_latency, function_definition；ToolDetail：+ config(function_definition) |
| `Conversation` / `ConversationTurn` / `TurnTrace` | Conversation：id, agent_id, agent_name, turn_count, total_tokens, total_cost, satisfaction；ConversationTurn：role(user/assistant), content, trace；TurnTrace：steps[](receive/retrieval/tool_call/prompt_build/llm_call/response), input_tokens, output_tokens |
| `User` / `Role` / `ApiKey` / `AuditLog` / `AlertRule` / `SystemSettings` | User：id, username, email, is_active, roles[]；Role：id, code, name, description, permissions[]；ApiKey：id, name, key, permissions, status, rate_limit, call_count；AuditLog：id, user, action, module, target_id, detail, ip_address；AlertRule：id, name, condition(metric/operator/threshold/duration), status |
| 通用 | `ApiResponse<T>`：{code, message, data}；`PaginatedResponse<T>`：{items, total, page, page_size} |

各服务模块导出与方法清单（下表为真实 API 模式 `apiXxxService` 的方法集合；Mock 模式的 `mockSystemService` 另有部分仅 Mock 方法，如 `getRolesPaged`、`getPermissionsPaged`、`updateUser`、`getApiKeys` 等）：

| 模块 | 入口导出 | 主要方法 |
|------|---------|---------|
| agent | `agentService` | `getAgents`、`getAgent`、`createAgent`、`updateAgent`、`deleteAgent`、`startAgent`、`stopAgent`、`publishAgent`、`getAgentVersions`、`rollbackAgent` |
| model | `modelService` | `getProviders`、`getProvider`、`createProvider`、`updateProvider`、`deleteProvider`、`testProviderConnection`、`getModels`、`getModel`、`createModel`、`updateModel`、`deleteModel` |
| prompt | `promptService` | `getPrompts`、`getPrompt`、`createPrompt`、`updatePrompt`、`deletePrompt`、`publishPrompt`、`getPromptVersions`、`rollbackPrompt` |
| knowledge | `knowledgeService` | `getKnowledgeBases`、`getKnowledgeBase`、`createKnowledgeBase`、`updateKnowledgeBase`、`updateKnowledgeBaseConfig`、`deleteKnowledgeBase`、`getDocuments`、`uploadDocument`、`deleteDocument`、`retryDocument`、`getSegments`、`getDocumentSegments`、`updateSegment`、`testRetrieval` |
| tool | `toolService` | `getTools`、`getTool`、`createTool`、`updateTool`、`deleteTool`、`enableTool`、`disableTool`、`testTool` |
| conversation | `conversationService` | `getConversations`、`getConversation`、`getConversationTurns`、`getTraceSteps`、`exportConversation` |
| analytics | `analyticsService` | `getUsageStats`、`getCostStats`、`getEvaluationStats`、`exportReport` |
| dashboard | `dashboardService` | `getDashboardStats`、`getTrendData`、`getTopAgents`、`getRecentAlerts`、`getResourceUsage` |
| system | `systemService` | `getUsers`、`getUser`、`createUser`、`deleteUser`、`assignUserRoles`、`getCurrentUser`、`getRoles`、`searchRoles`、`getRole`、`createRole`、`updateRole`、`deleteRole`、`assignRolePermissions`、`getPermissions`、`searchPermissions`、`createPermission`、`updatePermission`、`deletePermission` |
| auth | `authService` | `getCaptcha`、`login`、`logout`、`isLoggedIn` |

### 7.6 API 客户端（`services/api/client.ts`）

- 导出 `tokenStorage` 与单例 `apiClient = new ApiClient(API_BASE)`；`ApiClient` 类本身不导出。
- **Token 存储**：`tokenStorage` 读写 `localStorage` 键名 `access_token`，方法 `get()` / `set(token)` / `remove()`。
- **请求头**：默认 `Content-Type: application/json`；若 `tokenStorage.get()` 有值则注入 `Authorization: Bearer <token>`；body 为 `FormData` 时删除 `Content-Type`，由浏览器生成 multipart boundary。
- **GET 查询参数**：用 `URL` + `searchParams` 拼接，忽略 `undefined`/`null`。
- **响应处理**（`handleResponse`）：
  - HTTP **401** → `tokenStorage.remove()` + `window.location.href = '/login'`，抛出 `Error('Unauthorized')`；
  - HTTP **403** → 当前无专门处理，落入通用 `!res.ok` 分支抛出 `Error('API Error: 403')`（本期按 FR-4.7 改造）；
  - 其它非 2xx → 抛出 `Error('API Error: <status>')`；
  - 业务码 → 若 `json.code` 存在且不为 200/0，抛出 `Error(json.message || '请求失败')`；
  - 返回值 → 若 `json.data !== undefined` 返回 `data`，否则返回整个 `json`。
- **方法**：`get<T>(path, { params? })`、`post<T>(path, body?)`、`put<T>(path, body?)`、`delete<T>(path)`。

> 已知例外：`pages/model/Test.tsx` 直接 `fetch` `/api/v1/chat/stream`（读取的 token 键名与实际 `access_token` 不一致，后端也无该接口），不属于本期受保护接口，验收时排除。

### 7.7 认证服务（`services/auth.ts`）

```typescript
import { authService } from '@/services/auth'

const captcha = await authService.getCaptcha()          // { key, image }
await authService.login({ username, password, captcha_key, captcha_code })
authService.logout()
authService.isLoggedIn()
```

- `apiAuthService` 直接使用 `fetch`（含 `rawPost`），不经过 `ApiClient`，因此不触发 401 自动跳转；`login` 成功后 `tokenStorage.set(result.access_token)`，`logout` 移除 `access_token` 与 `localStorage.user`。
- `mockAuthService`：验证码返回固定 `{ key: 'mock-captcha-key', image: '' }`，登录仅校验用户名/密码非空，生成 `mock-token-<timestamp>` 并写入 `localStorage.user`。

### 7.8 页面组件结构

每个模块的页面文件位于 `app/src/pages/<module>/`，通过 `index.ts` 统一导出。页面通用模式：`useState` 管理本地状态 → `useEffect` 调用 service 加载数据 → 使用 Shadcn UI 组件（Card、Table、Badge、Button 等）构建 UI → 列表页支持搜索、筛选、分页 → 详情页支持编辑、删除确认对话框。

---

## 8. 数据模型

### 8.1 关系概览

```
Users ──M:N──> Roles ──M:N──> Permissions
       (user_roles)     (role_permissions)

ModelProvider 1──N LLMModel
Agent 1──N AgentVersion
Prompt 1──N PromptVersion
KnowledgeBase 1──N Document 1──N Segment
Tool（独立）
```

- `user_roles`：用户-角色关联表（复合主键 `user_id` + `role_id`）
- `role_permissions`：角色-权限关联表（复合主键 `role_id` + `permission_id`）
- 关联关系使用 `lazy="selectin"` 立即加载

### 8.2 表与模型速查

| 表名 | 模型类 | 关键字段 |
|------|--------|---------|
| `users` | `User` | username, email, hashed_password, is_active, is_superuser, last_login, roles(M:N) |
| `roles` | `Role` | code, name, description, permissions(M:N) |
| `permissions` | `Permission` | code, name, description |
| `user_roles` | 关联表 | user_id, role_id（复合主键） |
| `role_permissions` | 关联表 | role_id, permission_id（复合主键） |
| `model_providers` | `ModelProvider` | name, type, status, endpoint, api_key, description |
| `models` | `LLMModel` | name, model_id, provider_id, capabilities, context_length, status, input_price, output_price, currency, is_default, description |
| `prompts` | `Prompt` | name, description, category, tags, content, variables, version, status, created_by |
| `prompt_versions` | `PromptVersion` | prompt_id, version, content, changelog, is_current, published_by, published_at |
| `knowledge_bases` | `KnowledgeBase` | name, description, status, document_count, segment_count, embedding_model, chunk_method, chunk_size, chunk_overlap, retrieval_strategy, top_k, similarity_threshold, created_by |
| `documents` | `Document` | knowledge_base_id, file_name, file_type, file_size, minio_path, status, segment_count, word_count, error_message, uploaded_by, processed_at |
| `segments` | `Segment` | knowledge_base_id, document_id, position, content, word_count, token_count, hit_count |
| `tools` | `Tool` | name, description, type（builtin/http_api/custom_function）, status, config, function_definition, call_count_7d, success_rate, avg_latency, created_by |
| `agents` | `Agent` | name, description, type, status, model_id, config(JSON), success_rate, call_count_7d, version, created_by |
| `agent_versions` | `AgentVersion` | agent_id, version, config, changelog, is_current, published_by, published_at |

> 对话日志、数据统计、工作台等当前仅在前端 `services/types/` + `services/mock/` 中定义类型与 Mock 数据，后端尚无对应表与接口。Agent/Prompt/KnowledgeBase/Tool 已有 `created_by`（Document 有 `uploaded_by`），仅作记录用途，本期不用于数据级权限过滤。

---

## 9. 接口总览

### 9.1 接口数量统计

全部路由挂载在 `/api/v1` 下，另有健康检查 `GET /health`。**基线（V1 现状代码）共 76 条模块路由**；本期新增 `GET /auth/me` 后为 **77 条**：

| 模块 | 前缀 | 路由数（基线） | 说明 |
|---|---|---|---|
| auth | `/auth` | 1 | `POST /login`（本期新增 `GET /me`） |
| captcha | `/captcha` | 2 | `GET /captcha`（获取）、`POST /captcha`（验证） |
| user | `/users` | 8 | 创建/查询/删除、`/me`、`/search`、`/{id}/roles`（无更新接口） |
| role | `/roles` | 7 | CRUD、`/search`、`/{id}/permissions`（列表为 `/roles/`，带尾斜杠） |
| permission | `/permissions` | 6 | CRUD、`/search`（列表为 `/permissions/`，带尾斜杠） |
| provider | `/providers` | 6 | CRUD、`/{id}/test` |
| model | `/models` | 5 | CRUD + 列表（支持 `provider_id` 过滤） |
| prompt | `/prompts` | 8 | CRUD、`/{id}/publish`、`/{id}/versions`、`/{id}/rollback` |
| knowledge | `/knowledge-bases` | 15 | 知识库 CRUD、配置、文档上传/删除/重试、分段查询/更新/删除、检索测试 |
| tool | `/tools` | 8 | CRUD、`/{id}/enable`、`/{id}/disable`、`/{id}/test` |
| agent | `/agents` | 10 | CRUD、`/{id}/start`、`/{id}/stop`、`/{id}/publish`、`/{id}/versions`、`/{id}/rollback` |
| **合计** | | **76** | 基线模块路由总数 |

**接口分类口径**（术语在本节统一定义，全文一致。三类**互斥且穷尽**，合计覆盖全部 76 条基线模块路由；`/health` 单独列示）：

| 口径 | 数量 | 构成 | 后端行为 |
|------|------|------|---------|
| **公开白名单** | 3（模块路由内）+ `/health` | `POST /auth/login`、`GET /captcha`、`POST /captcha`；`/health` 不在模块路由内 | 无需 token |
| **仅需登录** | 基线 1 → 本期 2 | 基线：`GET /users/me`；本期新增 `GET /auth/me` | 需 token，不校验权限码 |
| **需权限码校验** | **72** | 76 − 公开 3 − 仅需登录 1 = 72 | 需 token + 权限码校验 |

> 术语说明：本文档在需要精确表述时，统一使用"**需权限码校验接口**"指代 10.3.1 中的 72 条（即需同时通过认证与授权的接口）；"**仅需登录接口**"指代上述 2 条；"**受保护接口**"作为广义口径指公开白名单之外的接口（本期共 74 条）。FR-1.2 的"除公开白名单外所有接口必须认证"覆盖"仅需登录 2 条 + 需权限码校验 72 条"共 74 条。

> 当前仅 2 条路由显式挂载了登录依赖：`GET /api/v1/users/me` 与 `POST /api/v1/knowledge-bases/{kb_id}/documents`（`upload_document`）。其余模块路由尚无鉴权依赖，仅做 Service 注入与 `PageParams`/参数依赖——本期按第 10 章统一补齐。

### 9.2 响应契约

**统一成功响应**：

```json
{ "code": 200, "message": "success", "data": { } }
```

**分页响应**：

```json
{
  "code": 200,
  "message": "success",
  "data": { "items": [], "total": 100, "page": 1, "page_size": 20 }
}
```

**业务异常**（保持 HTTP 200 + 业务码，401/403 除外）：

```python
raise BizException(code=10001, message="验证码不存在或已过期")
# → HTTP 200, body: {"code": 10001, "message": "...", "data": null}
```

### 9.3 各模块 Schema 关键字段

| 模块 | 请求 Schema | 响应 Schema |
|------|------------|------------|
| auth | `LoginRequest`(username, password, captcha_key, captcha_code) | `TokenResponse`(access_token, token_type) |
| captcha | `CaptchaVerifyRequest`(key, code) | `CaptchaRead`(key, image) / `bool` |
| user | `UserCreate`(username, email, password)、`UserAssignRoles`(role_ids) | `UserRead`(id, username, email, is_active)、`UserWithRolesRead`(+roles) |
| role | `RoleCreate`(code, name, description)、`RoleUpdate`(name, description)、`RoleAssignPermissions`(permission_ids) | `RoleRead`(id, code, name, description, permissions) |
| permission | `PermissionCreate`(code, name, description)、`PermissionUpdate`(name, description) | `PermissionRead`(id, code, name, description) |
| provider | `ProviderCreate`/`ProviderUpdate`(name, type, endpoint, api_key, description) | `ProviderRead`(id, name, type, status, endpoint, description, model_count) |
| model | `ModelCreate`（含 model_id, provider_id, capabilities, context_length, 价格等）、`ModelUpdate` | `ModelRead`（含 provider_name, capabilities, context_length, status, 价格, is_default） |
| prompt | `PromptCreate`/`PromptUpdate`(name, description, category, tags, content, variables)、`PublishRequest`(changelog)、`RollbackRequest`(version_id) | `PromptRead`（含 version, status, created_by）、`PromptVersionRead`、`PromptVariableSchema` |
| knowledge | `KnowledgeBaseCreate`、`KnowledgeBaseUpdate`、`KnowledgeBaseConfigUpdate`、`SegmentUpdate`(content)、`RetrievalTestRequest`(query, strategy, top_k, similarity_threshold) | `KnowledgeBaseRead`、`DocumentRead`、`SegmentRead`、`RetrievalTestResult`(segment_id, document_id, document_name, content, score, position) |
| tool | `ToolCreate`(name, description, type, config, function_definition)、`ToolUpdate`、`ToolTestRequest`(input) | `ToolRead`（含 call_count_7d, success_rate, avg_latency）、`ToolTestResponse`(success, output, error, latency_ms)、`FunctionDefinitionSchema` |
| agent | `AgentCreate`/`AgentUpdate`(name, description, type, model_id, config)、`PublishRequest`、`RollbackRequest` | `AgentRead`（含 status, success_rate, call_count_7d, version）、`AgentVersionRead`、`AgentConfigSchema`(model, prompt, rag, tools, advanced) |

---

## 10. V3 功能需求（RBAC 补全）

### 10.1 角色与权限模型

#### 10.1.1 数据模型（沿用现有，无表结构变更）

```
Users ──M:N──> Roles ──M:N──> Permissions
       (user_roles)     (role_permissions)
```

- `users`：`id`、`username`、`email`、`hashed_password`、`is_active`、`is_superuser`、`last_login`
- `roles`：`id`、`code`、`name`、`description`
- `permissions`：`id`、`code`、`name`、`description`
- 关联关系：`User.roles`、`Role.permissions`（`lazy="selectin"`）

**本期不新增、不修改任何数据库表字段。**

#### 10.1.2 权限码规范

1. 格式统一为 `<资源>:<动作>`，全小写，使用英文冒号分隔。
2. 资源名使用单数英文名词：`user`、`role`、`permission`、`provider`、`model`、`prompt`、`knowledge`、`tool`、`agent`。
3. 通用动作固定为：`read`（查询类）、`create`（新增）、`update`（修改）、`delete`（删除）。
4. 业务特有动作使用语义化动词，如 `assign`、`start`、`stop`、`publish`、`rollback`、`test`、`upload`、`retry`、`enable`、`disable`。
5. 历史权限码 `user:list`、`role:list`、`permission:list` 在本期统一更名为 `user:read`、`role:read`、`permission:read`，存量数据库同步迁移。
6. 权限码由系统预置维护，前端权限校验使用与后端完全相同的字符串常量，集中定义在一处。
7. 非通配符权限码须匹配 `^[a-z]+:[a-z]+$`（权限创建/更新接口对 `code` 做格式校验，非法格式返回业务错误）；通配符 `*` 与 `<资源>:*` 是合法的授权匹配码，允许作为权限码存在并分配给角色（可由权限管理接口创建，或由初始化/测试数据构造）。
8. 初始化同步只管理 10.3.1 预置目录中的权限码，不删除或改写管理员自建的通配符/自定义权限码（本条第 5 项列明的 V1 旧权限码，及 FR-3.4 列明的 V1 旧通配符码除外）。
9. 权限创建接口校验 `code` 唯一（现有数据库唯一约束），重复创建返回业务错误。

#### 10.1.3 权限匹配规则

给定用户（非超级管理员）拥有权限码集合 `P` 与实际请求所需权限码 `code`，判定按以下**有序**步骤执行：

1. 若 `user.is_active == False` → **拒绝**（认证阶段即拒绝，HTTP 401）；
2. 若 `user.is_superuser == True` → **允许**；
3. 若 `code` 精确存在于 `P` → **允许**；
4. 若 `P` 中存在 `<resource>:*` 且 `code` 的资源部分与 `<resource>` 相同（如拥有 `agent:*`，请求 `agent:publish`）→ **允许**；
5. 若 `P` 中存在 `*` → **允许**；
6. 否则 → **拒绝**（HTTP 403）。

> 步骤 1 优先于步骤 2：已禁用用户即使 `is_superuser = true` 也在认证阶段被拒绝（HTTP 401），不进入权限判定。

多个角色的权限取**并集**。

#### 10.1.4 默认角色与授权矩阵

| 角色编码 | 角色名称 | 默认授权 |
|---------|---------|---------|
| `admin` | 管理员 | 拥有系统全部权限码（并在初始化数据中显式绑定全部权限）；演示管理员账号 `admin` 同时 `is_superuser = true` |
| `operator` | 运营人员 | 业务模块全部权限（provider / model / prompt / knowledge / tool / agent 的全部动作权限）；系统管理仅只读：`user:read`、`role:read`、`permission:read`；不含用户/角色/权限的任何写操作与分配操作 |

> 说明：
> - `admin` 角色在**首次初始化**时显式绑定全部权限码，保证在角色管理页面可查看、可调整；`is_superuser` 作为兜底放行机制。
> - **首次初始化 vs 存量同步的判定规则**：同步对"角色-权限关联"的补齐以"该权限码是否已存在于数据库"为判据，而非以"角色当前是否绑定"为判据——即只补充**数据库中尚不存在、本次新建的预置权限码**（FR-3.4 ③/④），**不重新添加数据库已存在的权限码**。因此管理员在角色管理页面手动解除的授权不会被同步重新加回；管理员手动调整过的授权得以保留。
> - 同步只做旧码迁移、缺失预置码创建并关联、默认角色缺失创建；不修改自定义角色、不删除管理员自建的权限码。

### 10.2 FR-1 认证（登录态校验）

| 编号 | 需求 | 优先级 |
|------|------|--------|
| FR-1.1 | 保留现有登录流程：`POST /api/v1/auth/login` 校验验证码（Redis，5 分钟有效）→ 校验用户名/密码（bcrypt）→ 校验账号启用状态 → 更新 `last_login` → 签发 JWT（HS256，30 分钟有效，`sub` 为字符串用户 ID） | P0 |
| FR-1.2 | 新增统一认证依赖：除公开白名单外，所有接口必须通过 `Authorization: Bearer <token>` 认证；token 缺失、格式错误、签名非法、已过期、用户不存在、用户已禁用，均视为未认证 | P0 |
| FR-1.3 | **Bearer token 认证**失败统一返回 **HTTP 401**，响应体 `{"code": 401, "message": "未登录或 token 已过期", "data": null}`；缺少 Authorization 头同样按此格式返回（不得返回 FastAPI 默认的 `{"detail": ...}`）。注意：此处"认证失败"仅指后续请求的 token 认证，**不含登录接口本身的凭据错误**（验证码错误、密码错误等仍按 10.6.3 返回 HTTP 200 + 业务码） | P0 |
| FR-1.4 | 新增 `GET /api/v1/auth/me`：仅需登录（无需额外权限码），返回当前登录用户信息、角色列表、有效权限码列表。响应 `data` 结构：`{id, username, email, is_active, is_superuser, roles: [{id, code, name}], permissions: ["agent:read", ...]}`。超级管理员的 `permissions` 返回其实际绑定的权限码列表（前端可结合 `is_superuser` 判断全部放行） | P0 |
| FR-1.5 | 业务 API 公开白名单（无需 token）：`GET /health`、`GET /api/v1/captcha`、`POST /api/v1/captcha`、`POST /api/v1/auth/login`。FastAPI 框架自带的文档路由 `/docs`、`/redoc`、`/openapi.json` 保持现状、不纳入本期统一鉴权范围 | P0 |
| FR-1.6 | 仅需登录、不校验权限码的接口：`GET /api/v1/auth/me`、`GET /api/v1/users/me`（保留兼容） | P0 |
| FR-1.7 | 退出登录：前端清除本地 token 与用户信息后跳转 `/login`；后端不提供登出接口，不维护 token 黑名单 | P1 |
| FR-1.8 | 不实现 refresh token；token 过期后前端收到 401 自动清除登录态并跳转登录页；登录成功后跳转首页 `/`（本期不要求恢复原页面） | P1 |

### 10.3 FR-2 授权（功能级权限校验）

| 编号 | 需求 | 优先级 |
|------|------|--------|
| FR-2.1 | 提供统一权限校验依赖 `require_permission(code) -> User`：内部先执行认证（FR-1），再按 10.1.3 规则判定权限；通过则**返回已认证的 `User` 对象**，不通过抛出无权限异常。需要当前用户信息的接口直接以 `user: User = Depends(require_permission("..."))` 取得用户（知识库上传接口即按此方式替代原 `get_current_user`，保证 `uploaded_by` 等逻辑不变） | P0 |
| FR-2.2 | 所有**需权限码校验接口**（见 10.3.1 权限目录，共 72 个）必须挂载对应权限码的校验依赖；禁止出现未挂载依赖的该 72 条接口。仅需登录接口（`/auth/me`、`/users/me`）与公开白名单不在此列（分别按 FR-1.6、FR-1.5 处理） | P0 |
| FR-2.3 | 权限判定数据来源：当前用户 → 关联角色 → 每个角色的权限码集合，取并集；不缓存 | P0 |
| FR-2.4 | 无权限统一返回 **HTTP 403**，响应体 `{"code": 403, "message": "无权限执行此操作", "data": null}` | P0 |
| FR-2.5 | 其它业务异常（`BizException` 中 code 不为 401/403 的情况）保持现有契约：HTTP 200 + 业务码 | P0 |
| FR-2.6 | 超级管理员（`is_superuser = true`）通过所有权限校验，不要求绑定具体权限码 | P0 |

> 实现要点：
> - `require_permission(code)` 以 `get_current_user` 作为子依赖完成认证（保持 token 解析逻辑单点），再执行授权判定；即"先认证、后授权"。
> - 401 / 403 的实现机制：认证失败与授权失败分别抛出可携带 HTTP 状态码的异常，由 `src/core/exceptions.py` 的全局异常处理器转换为 `HTTP 401 / 403` + 统一响应体（`{code, message, data: null}`）。`BizException` 保持"HTTP 200 + 业务码"的既有语义不变（FR-2.5）。

#### 10.3.1 权限目录与接口映射

> 下表中"权限码"为后端校验依赖使用的权限码，前端按钮控制使用同一权限码。路由前缀均为 `/api/v1`。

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

> 权限目录共 **51 个权限码**（用户 5 + 角色 5 + 权限 4 + 供应商 5 + 模型 4 + Prompt 6 + 知识库 7 + 工具 7 + Agent 8，其中 `user:update` 为预留，当前无对应接口）。因此**实际映射到接口的权限码为 50 个**（51 − `user:update`），对应 72 条权限校验接口。

### 10.4 FR-3 权限数据初始化与同步

> **V1 初始权限数据（迁移基线）**：现有 `init_data.py` 的 `PERM_DEFS` 共 **12 条**，即下文 FR-3.4 迁移规则的输入：`user:list`、`user:create`、`user:update`、`user:delete`、`role:list`、`role:assign`、`permission:list`，以及 5 个通配符码 `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*`。默认角色授权：`admin` 绑定上述全部 12 条；`operator` 仅绑定 3 条只读码（`user:list`、`role:list`、`permission:list`）。

| 编号 | 需求 | 优先级 |
|------|------|--------|
| FR-3.1 | 按 10.3.1 权限目录更新初始化数据：预置全部 51 个权限码（`code`、`name`、`description`），`name` 使用中文可读名称（如"创建 Agent"），`description` 简述适用范围 | P0 |
| FR-3.2 | 默认角色授权按 10.1.4 执行：`admin` 绑定全部权限码；`operator` 绑定业务模块全部权限码（37 个）+ `user:read`、`role:read`、`permission:read`（共 40 个） | P0 |
| FR-3.3 | 初始化脚本（`init_data.py`）对 RBAC 权限/角色/用户数据保持幂等：重复执行不产生重复记录；**即使数据库中已存在用户/角色，也必须执行权限目录同步**（现状 `seed_auth` 在存在用户时整体跳过，需改造为按权限/角色维度分别对账，并可提供仅同步 RBAC 的调用入口供引导脚本复用） | P0 |
| FR-3.4 | 存量数据同步与迁移规则：① 旧权限码更名为新码：`user:list`→`user:read`、`role:list`→`role:read`、`permission:list`→`permission:read`（优先原地更新以保留已有角色关联；若新旧码同时存在则合并关联后删除旧码）；② V1 初始数据中的通配符权限码 `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*`（恰为 V1 全部业务通配符码；V1 未预置 `provider:*`）予以移除并清理其角色关联（补齐规则见 ③④，`operator` 补齐范围以 ④ 为唯一权威描述）；③ 缺失的预置权限码创建后加入 `admin`；④ 对 `operator` 仅补齐旧版本不存在的业务权限码（37 个业务码，不重复添加已迁移的 3 个只读码），不修改自定义角色、不删除管理员自建的通配符/自定义权限码、不回收管理员在角色管理页面手动调整过的授权；⑤ 若 `admin`/`operator` 角色缺失则按 10.1.4 创建并授权。对 V1 初始库执行一次同步后的预期结果：`admin` 拥有全部 51 码，`operator` 拥有 40 码，旧码与旧通配符码不再存在 | P0 |
| FR-3.5 | 权限码被删除时，角色关联记录必须同步清理：默认 SQLite 未开启外键约束，需在 SQLite 连接上执行 `PRAGMA foreign_keys=ON`（如 SQLAlchemy connect 事件），或在删除权限/角色时显式清理 `role_permissions` / `user_roles` 关联表；两种措施任选其一或同时采用，并补充对应测试 | P1 |
| FR-3.6 | 权限管理页面展示新权限目录；角色管理页面的权限分配使用新权限码（现有通用接口已支持，无需新增接口） | P1 |
| FR-3.7 | 存量数据库迁移触发路径：`start.bat` 通过 `bootstrap_db.py` 引导数据库，目前已有库升级时不执行 `init_data.py`。需改造 `bootstrap_db.py`：对已有数据库（包括"已是最新版本"与"缺少 alembic_version 表"的已有库路径）在迁移/标记完成后调用幂等的 RBAC 同步入口（如 `init_data.py --sync-rbac` 或独立同步函数），确保用户通过 `start.bat` 或 `python bootstrap_db.py` 升级旧库时自动完成 FR-3.3/FR-3.4 的权限同步；不得因同步失败而静默跳过（失败时输出明确错误并中止启动流程，或按现有策略备份重建） | P0 |

### 10.5 FR-4 前端权限控制

| 编号 | 需求 | 优先级 |
|------|------|--------|
| FR-4.1 | 登录成功后及页面刷新时调用 `GET /api/v1/auth/me` 加载当前用户信息、角色与权限码，保存在全局可访问的认证状态中（React Context 即可，无需引入新状态库）。权限加载完成前展示加载态，不得因权限列表暂为空而误判为无权限/403；`/auth/me` 返回 401 时清除 token、`localStorage.user` 与内存权限状态并跳转 `/login` | P0 |
| FR-4.2 | 提供 `hasPermission(code)` 判定方法，规则与后端 10.1.3 一致（`is_superuser` 放行、精确匹配、`资源:*`、`*`）。Mock 模式：`authService` 提供等价的当前用户接口 `getCurrentUser()`，返回 `is_superuser: true`、`roles: [{code: "admin", ...}]` 与 10.3.1 新权限目录的 51 个权限码；Mock 登录写入的用户信息同步补齐 `is_superuser` 字段，保证 Mock 模式全部菜单/按钮可用；`services/mock/data/system.ts` 旧权限列表可保持兼容或同步更新（P1），但不得作为权限判定的数据来源 | P0 |
| FR-4.3 | 侧边栏菜单按权限过滤（与 10.5.1 一致）：工作台、个人中心等**仅前端登录可见菜单**始终显示；业务菜单 `Agent管理` 按 `agent:read`、`模型管理` 按 `model:read`、`Prompt管理` 按 `prompt:read`、`知识库` 按 `knowledge:read`、`工具管理` 按 `tool:read` 显示；新增与"模型管理"**平级**的"供应商管理"菜单项（指向 `/models/providers`），按 `provider:read` 独立显示；仅前端登录可见菜单（对话日志、数据统计、以及系统管理下的 API密钥/审计日志/告警规则/系统配置）始终显示；系统管理下的用户管理/角色管理/权限管理分别按 `user:read`/`role:read`/`permission:read` 显示；系统管理分组在任一子菜单可见时显示 | P0 |
| FR-4.4 | 路由级权限控制：无权限访问受控路由时展示 403 无权限页面（组件），不渲染目标页面；未登录仍由现有 `AuthGuard` 跳转 `/login`。路由权限映射见 10.5.1，具体路径优先于前缀匹配 | P0 |
| FR-4.5 | 新增 403 无权限页面/组件（如"抱歉，您没有权限访问该页面"+ 返回首页按钮） | P0 |
| FR-4.6 | 操作按钮按权限隐藏：创建、编辑、删除、发布、回滚、启停、测试、上传、重试、分配角色/权限等操作按钮仅在具备对应权限码（含 10.5.2 标注的依赖权限）时显示；无权限时不显示（而非可点击后报错）。`/profile`、`/settings` 页面的本地模拟按钮（编辑资料、修改密码等，无后端接口）保持现状，不套用权限码 | P1 |
| FR-4.7 | `apiClient` 处理 HTTP 403：不清除 token、不跳转登录，抛出带明确提示的错误（"无权限执行此操作"）；HTTP 401 时清除 token、`localStorage.user`（并重置内存权限状态/跳转 `/login`） | P0 |
| FR-4.8 | 切换登录账号或退出登录时清空已加载的用户权限状态，避免残留上一账号权限 | P0 |
| FR-4.9 | 跨页面/弹窗的权限依赖规则：页面或弹窗在打开/操作时会调用其他资源的读接口，则该入口的显示条件/路由要求必须同时包含这些读权限；具体见 10.5.1、10.5.2 的"所需权限"与说明（如分配角色弹窗依赖 `role:read` 与 `user:read`，模型创建页依赖 `provider:read`） | P0 |
| FR-4.10 | 补建工具编辑路由 `/tools/:id/edit`：复用 `ToolCreate` 页面并支持编辑模式（加载工具详情并回填、保存调用更新接口），修复现有"编辑"按钮跳转落入"页面开发中"的问题；路由所需权限 `tool:read && tool:update` | P1 |

#### 10.5.1 前端页面权限映射

| 页面/路由 | 所需权限 |
|-----------|---------|
| `/`（工作台）、`/profile`、`/settings` | 仅前端登录可见（无权限码需求） |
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
| `/conversations*`、`/analytics*`、`/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` | 仅前端登录可见（模块未接入后端，后续按规范接入权限码） |

> 说明：
> - 路由权限优先级：更具体的路径优先于前缀匹配（例如 `/models/providers` 按 `provider:read` 判定，而非 `model:read`）。实现时按"静态段更具体优先"排序，`/models/providers` 优先于 `/models/:id`。
> - 侧边栏"模型管理"菜单按 `model:read` 显示；**"供应商管理"入口（指向 `/models/providers`）作为与"模型管理"平级的独立菜单项，按 `provider:read` 独立显示**——即当用户仅有 `provider:read` 而无 `model:read` 时，"模型管理"不显示、"供应商管理"仍显示，保证此类用户有入口进入供应商页（避免仅有 `provider:read` 的用户点进 `/models` 被 403 拦截且无入口）。其余业务菜单分别按 `agent:read`、`prompt:read`、`knowledge:read`、`tool:read` 显示。
> - "系统管理"分组：用户管理/角色管理/权限管理分别按 `user:read`/`role:read`/`permission:read` 过滤；API密钥/审计日志/告警规则/系统配置为仅前端登录可见菜单，始终显示；分组在任一子菜单可见时显示（当前规则下登录用户始终可见该分组）。
> - 术语提示：本表及 FR-4.3 中的"仅前端登录可见"指前端 `AuthGuard` 层的可见性，与 §9.1 定义的接口级"仅需登录接口"不是同一概念。
> - 跨权限依赖原则：编辑类页面/弹窗通常同时需要目标资源的 `read` 权限（加载详情）以及其它资源的 `read` 权限（下拉选项）；实现时以本节与 10.5.2 标注的组合条件为准。

#### 10.5.2 前端按钮权限映射（主要页面）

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
| 工具管理 | 创建 / 编辑 / 删除 / 启用 / 禁用 / 测试 | `tool:create` / `tool:read && tool:update` / `tool:delete` / `tool:enable` / `tool:disable` / `tool:test` |
| 个人中心 / 设置 | 编辑资料、保存、修改密码（本地模拟，无后端接口） | 不纳入权限控制，保持现状（不套用 `user:update`） |

### 10.6 接口契约变更

#### 10.6.1 新增接口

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

#### 10.6.2 既有接口变化

| 变化类型 | 说明 |
|---------|------|
| 新增认证要求 | 10.2 FR-1.5 白名单之外的接口均要求有效 JWT，否则 HTTP 401 |
| 新增授权要求 | 10.3.1 所列接口均要求对应权限码，否则 HTTP 403 |
| 权限码更名 | `user:list` → `user:read`，`role:list` → `role:read`，`permission:list` → `permission:read` |
| 错误响应 | 认证失败改为 HTTP 401 + `{code:401,...}`；授权失败为 HTTP 403 + `{code:403,...}`；其它业务异常不变 |

#### 10.6.3 统一错误响应

| 场景 | HTTP 状态码 | 响应体 |
|------|------------|--------|
| 未登录 / token 缺失 / token 无效或过期 / 用户不存在或已禁用 | 401 | `{"code": 401, "message": "未登录或 token 已过期", "data": null}` |
| 已登录但无权限 | 403 | `{"code": 403, "message": "无权限执行此操作", "data": null}` |
| 其它业务异常（如验证码错误、密码错误、资源不存在） | 200 | `{"code": <业务码>, "message": "<说明>", "data": null}` |

### 10.7 非功能需求

| 类别 | 要求 |
|------|------|
| 安全 | 密码继续使用 bcrypt 哈希存储；JWT 使用 HS256；认证/授权信息不得仅依赖前端判断，后端必须强制校验；日志中不得输出完整 token、密码与验证码明文（现状 `deps.py`、`auth/service.py`、`utils/jwt_utils.py` 中的 token 打印与 `modules/captcha/service.py` 中的验证码明文打印需清理或脱敏） |
| 性能 | 权限查询沿用 `selectin` 立即加载（用户、角色、权限通常为 2~3 次 SELECT），不引入缓存；对现有接口响应时间无明显影响 |
| 兼容性 | 保持统一响应结构 `{code, message, data}` 与分页结构不变；除 401/403 外现有接口错误码不变 |
| 数据一致性 | 默认 SQLite 环境需保证权限/角色删除时关联表清理（开启 `PRAGMA foreign_keys=ON` 或显式清理关联表，见 FR-3.5），避免孤儿关联 |
| 可维护性 | 权限码集中定义（后端常量/枚举与前端常量各一处），接口与权限映射清晰；遵循项目现有分层架构（API → Service → Repository）与命名规范 |
| 测试 | 新增 pytest 自动化测试，覆盖认证、授权、通配符、超级管理员、401/403 契约、初始化/同步幂等与权限删除清理；不引入新的测试框架 |
| 前端质量 | TypeScript 严格模式下通过 `npm run build` 与 `npm run lint`；Mock 模式页面可正常访问（Mock 当前用户具备全部权限码） |

### 10.8 影响范围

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

### 10.9 风险与约束

| 编号 | 风险/约束 | 应对 |
|------|----------|------|
| R-1 | 新增接口鉴权可能影响现有前端页面与联调脚本（任何未带 token 的调用都会 401） | 前端 `apiClient` 已统一注入 token；登录/验证码走独立方法；联调前确认所有业务请求带 token。已知例外：`pages/model/Test.tsx` 直接 `fetch` `/api/v1/chat/stream`（且读取 `localStorage.token` 与实际 `access_token` 不一致，后端也无该接口），不属于本期受保护接口，需在验收中排除或顺手改为占位/tokenStorage（不作为 401 验收对象） |
| R-2 | 权限码更名与旧通配符清理导致存量 SQLite/MySQL 数据库权限数据不一致 | FR-3.3/FR-3.4/FR-3.7：启动引导时幂等同步（补新码、迁移旧码、移除旧通配符码、补齐默认授权、清理关联）；必要时备份 `chenguang.db` 后重建 |
| R-3 | 逐接口挂载权限码易遗漏 | 建立接口-权限映射表（10.3.1）；测试遍历 `app.routes` 与映射表比对，验收 AC-10 量化核对 |
| R-4 | 前后端权限码不一致或前端漏控 | 权限码常量集中定义；后端为权威校验方，前端仅做展示控制；跨权限依赖按 10.5.1/10.5.2 组合条件实现 |
| R-5 | `test/` 既有测试失效：`test_my_token` 硬编码 token 已过期、`test_file_uploader` 依赖外部 MinIO 与本机绝对路径 | 按 AC-18 处理：`test_my_token` 改为动态生成 token，`test_file_uploader` 增加跳过标记或移出默认用例集，并补充新的 RBAC 测试 |
| R-6 | 当前 JWT 密钥（`utils/jwt_utils.py`）、验证码等配置硬编码在代码中 | 本期不在范围，记录为技术债 |
| R-7 | 已有数据库升级时 `bootstrap_db.py` 不会重新执行 `init_data.py`，迁移可能不触发 | 通过 FR-3.7 改造引导脚本，在已有库路径调用 RBAC 同步；AC-12 专门验收旧库升级 |
| R-8 | 权限管理页面手工删除容器内角色关联在 SQLite 下不级联 | 通过 FR-3.5 开启 SQLite 外键或显式清理，AC-21 验收 |

### 10.10 待确认事项

无。需求对齐结论：

- 授权范围：仅功能级权限，不做数据归属/数据级权限；
- 权限码粒度：细粒度 `资源:动作`；
- 认证方式：沿用现有验证码 + JWT，不引入 refresh token、服务端登出；
- 智能助手：后续版本实现，本期不设计不实现。

---

## 11. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| AC-1 | 未携带 token 访问任一需权限码校验接口（如 `GET /api/v1/agents`）或任一仅需登录接口 | HTTP 401，响应体 `code=401` |
| AC-2 | 携带过期/伪造 token 访问公开白名单之外的接口 | HTTP 401，响应体 `code=401` |
| AC-3 | 已禁用用户携带有效 token 访问 | HTTP 401，响应体 `code=401` |
| AC-4 | 访问公开白名单接口（`/health`、验证码、登录）无需 token；框架文档路由 `/docs`、`/redoc`、`/openapi.json` 保持可访问 | 正常返回 |
| AC-5 | 登录成功后调用 `GET /api/v1/auth/me` | 返回用户信息、角色列表、权限码列表，字段符合 FR-1.4 |
| AC-6 | 使用仅有 `agent:read` 权限的用户调用 `POST /api/v1/agents` | HTTP 403，响应体 `code=403` |
| AC-7 | 上述用户调用 `GET /api/v1/agents` | 正常返回 |
| AC-8 | 构造一个拥有 `agent:*` 权限码（测试数据构造：创建通配符权限码并分配给测试角色）的用户，调用 `agent:publish` 等动作 | 正常放行；调用无权限的 `user:create` 仍返回 403 |
| AC-9 | 超级管理员（`is_superuser=true`，即使未绑定具体权限码）调用任意需权限码校验接口 | 放行 |
| AC-10 | 权限覆盖核对：对照 10.3.1 的 **72 条需权限码校验接口**全部挂载对应权限码依赖；使用已登录但无任何角色/权限（`is_superuser=false`）的用户对这 72 条接口逐条调用，全部返回 HTTP 403（公开白名单 3 条与仅需登录 2 条 `/auth/me`、`/users/me` 不在遍历范围内）；未携带 token 调用这 72 条统一 401。建议测试中遍历 `app.routes` 与权限映射表自动比对，避免人工漏项 | 全部符合 |
| AC-11 | 现有功能回归：登录、验证码、用户/角色/权限管理接口、业务模块 CRUD 与业务动作（含知识库上传文档后 `uploaded_by` 记录为当前用户 ID） | 全部通过 |
| AC-12 | 存量库同步：对旧版数据库（含 `user:list`/`role:list`/`permission:list` 与 `agent:*` 等旧通配符码）执行 `python bootstrap_db.py`（或 `start.bat` 引导流程） | 旧权限码与旧通配符码不再存在、无孤儿关联；`admin` 拥有全部 51 码，`operator` 拥有 40 码（37 业务码 + 3 只读码）；重复执行 `init_data.py --sync-rbac` 或 `bootstrap_db.py` 幂等，不产生重复记录、不覆盖管理员手动调整的授权 |
| AC-13 | 前端使用无权限账号登录 | 无权限菜单不可见；直接访问受限 URL 显示 403 页面；无权限操作按钮不显示 |
| AC-14 | 前端 token 失效后调用任意接口 | 清除 token、`localStorage.user` 与权限状态，并跳转 `/login` |
| AC-15 | 前端收到 403 响应 | 不跳转登录，提示"无权限执行此操作" |
| AC-16 | Mock 模式：登录后 `getCurrentUser()` 返回 `is_superuser: true` 与新目录 51 权限码；前端页面可正常访问和操作 | 功能不回归，全部菜单/按钮可用 |
| AC-17 | `cd app && npm run build` 与 `npm run lint` | 通过 |
| AC-18 | pytest：修复 `test/test_jwt.py::test_my_token`（改为动态生成 token 或移除过期硬编码），对依赖外部 MinIO/本机文件的 `test/test_file_uploader.py` 增加跳过标记或移出默认用例集；运行 `pytest test/test_jwt.py test/test_password.py test/test_rbac_auth.py test/test_rbac_authorization.py test/test_rbac_sync.py`（及其它无外部依赖用例）与新增 RBAC 测试；其中 `test_rbac_auth.py` 覆盖认证与 401 契约、`test_rbac_authorization.py` 覆盖授权/通配符/超级管理员与 403 契约、`test_rbac_sync.py` 覆盖初始化与同步幂等及权限删除关联清理 | 全部通过 |
| AC-19 | 跨权限依赖场景：仅有 `model:create` 无 `provider:read` 的用户看不到"创建模型"按钮，直接访问 `/models/create` 显示 403 页面；仅有 `user:assign` 无 `role:read`（或无 `user:read`）的用户看不到"分配角色"入口 | 符合 10.5.1/10.5.2 |
| AC-20 | 工具编辑闭环：有 `tool:read && tool:update` 的用户从工具列表/详情进入 `/tools/:id/edit`，详情回填并可保存更新；无 `tool:update` 时编辑按钮隐藏且直接访问显示 403 页面 | 通过 |
| AC-21 | 权限码校验与关联清理：创建非法格式权限码（不匹配 `^[a-z]+:[a-z]+$` 且非通配符）返回业务错误；SQLite 下删除仍被角色绑定的权限后，`role_permissions` 关联已清理 | 通过 |
| AC-22 | 日志脱敏：登录、token 校验、验证码校验等流程日志中不出现完整 token、密码或验证码明文 | 通过 |

---

## 12. 后续规划

> 本章为占位与依赖说明，不构成 V3 交付内容。

### 12.1 智能助手

- **定位**：在平台内提供对话式智能助手能力（待后续需求澄清确定具体形态、交互与范围）。
- **前置依赖**：V3 的 RBAC 认证与授权基础（登录态、权限码体系、`/auth/me`），后续智能助手的接口需按相同规范挂载登录与权限校验，并在权限目录中新增对应权限码。
- **后续动作**：进入下一轮头脑风暴 / 需求对齐，单独输出需求文档后再进入设计与开发。

### 12.2 未实现后端模块

以下模块当前前端 UI 与 Mock 数据已就绪（类型定义见 `app/src/services/types/`），后端尚无对应表与接口，本期**仅前端登录可见**、不接入权限；待后端实现时按第 10 章同一权限规范补充权限码与校验依赖：

> "仅前端登录可见"的落点：这些页面已位于 `AuthGuard` 之内，未登录访问会被重定向到 `/login`（前端守卫层）；因后端无接口，本期不存在对应的 401/403 后端校验。注意此处的"仅前端登录可见"与 §9.1 的接口级口径"仅需登录接口"（需 token 的后端接口）不是同一概念。后续接入后端接口时，须按 FR-1/FR-2 规范补齐鉴权与权限码，届时新增对应 AC。

| 模块 | 预期能力要点 |
|------|------------|
| 对话日志 | 对话列表/详情、多轮链路追踪（receive/retrieval/tool_call/prompt_build/llm_call/response）、标注、导出 |
| 数据统计 | 用量统计、费用分析、效果评估与报表导出 |
| API 密钥 | 密钥管理、权限范围、速率限制、调用统计 |
| 审计日志 | 操作审计记录（用户、动作、模块、目标、IP） |
| 告警规则 | 告警条件配置（指标/操作符/阈值/持续时长）、状态管理 |
| 系统配置 | 系统名称、默认模型、默认温度、SMTP 等全局配置 |

### 12.3 其他技术债

| 事项 | 说明 |
|------|------|
| JWT 密钥、验证码配置硬编码 | 不在 V3 范围，记录为技术债（R-6） |
| `pages/model/Test.tsx` 直连 `/chat/stream` | 已知占位实现（token 键名不一致、后端无该接口），本期不处理，验收时排除 |
| 前端表单校验、图表集成 | `app/docs` 中记录的前端待完善项（React Hook Form + Zod、Recharts），本期不涉及 |

---

## 13. 开发约定与环境

### 13.1 后端开发规范

**新增业务模块的标准步骤**：

1. 在 `src/modules/` 下创建模块目录；
2. 创建 `model.py`（继承 `BaseModel`）；
3. 创建 `schema.py`（Pydantic: XxxCreate / XxxUpdate / XxxRead）；
4. 创建 `repository.py`（继承 `BaseRepository[Model]`，定义 `SEARCH_FIELDS`——供 `get_page` 做关键词模糊搜索的字段名列表，如 `["name", "description"]`）；
5. 创建 `service.py`（注入 Repository，实现业务逻辑）；
6. 创建 `api.py`（定义路由，通过 `Depends` 注入 Service，并按第 10 章规范为每条路由挂载 `require_permission("<资源>:<动作>")` 权限校验依赖）；
7. 在 `src/main.py` 的 `create_app()` 中注册路由：`app.include_router(router, prefix="/api/v1")`；
8. 在 `alembic/env.py` 中导入新模型；
9. 执行 `alembic revision --autogenerate -m "xxx"` + `alembic upgrade head`。

按 V3 权限规范，除上述 9 步外还需：
10. 在权限码目录中为该模块新增 `<资源>:<动作>` 权限码（10.1.2），并在 `init_data.py` 中录入（FR-3.1）与补入默认角色授权（FR-3.2）；
11. 前端补充 `services/types/`、`services/mock/`、`services/api/` 与切换入口（13.2），并按 10.5.1/10.5.2 补充菜单、路由与按钮权限映射；
12. 补充对应测试（10.7）。

**响应格式**：统一 `{code, message, data}` 与 `PageResult`；业务异常返回 HTTP 200 + 业务码（V3 仅 401/403 改为对应 HTTP 状态码）。

**命名约定**：PEP 8 / PEP 257，必须使用类型提示（Pydantic v2、SQLAlchemy 2.0 类型化）；通过 `Depends` 依赖注入；自定义异常 `BizException(code, message)`。

### 13.2 前端开发规范

**新增页面的标准步骤**：

1. 在 `app/src/pages/<module>/` 下创建页面组件；
2. 在 `index.ts` 中导出；
3. 在 `App.tsx` 中添加路由；
4. 在 `DashboardLayout.tsx` 中添加导航菜单项（如需要）。

**新增服务接口的标准步骤**：

1. 在 `services/types/<module>.ts` 中定义类型；
2. 在 `services/mock/<module>.ts` 中实现 Mock 版本；
3. 在 `services/api/<module>.ts` 中实现 API 版本；
4. 在 `services/<module>.ts` 中做 Mock/API 切换导出。

**命名与风格**：组件 PascalCase、单文件一组件；服务/类型文件 camelCase；路径别名 `@/` → `app/src/`；服务文件导出单例；API 类型镜像后端 Pydantic Schema；ESLint 扁平配置（`js.configs.recommended`、`tseslint.configs.recommended`、`react-hooks`、`react-refresh`）；TypeScript 严格模式（`strict`、`noUnusedLocals`、`noUnusedParameters`）。

### 13.3 测试

- 后端：pytest + pytest-asyncio，测试在 `test/`；异步测试需 `@pytest.mark.asyncio` 装饰器（无全局 pytest 配置文件）。
- 前端：暂未配置测试运行器（Vitest/Jest 尚未引入）。

### 13.4 环境搭建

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

**常用命令**：

| 任务 | 命令 |
|------|------|
| 一键启动（前后端 + 数据库） | `start.bat` |
| 后端开发服务器 | `uvicorn src.main:app --port 8080 --reload` |
| 前端开发服务器 | `cd app && npm run dev`（本机执行策略禁 `npm.ps1` 时用 `npm.cmd run dev`） |
| 前端构建 / 检查 | `cd app && npm run build` / `npm run lint` |
| 运行后端测试 | `pytest` |
| 生成 / 应用迁移 | `alembic revision --autogenerate -m "msg"` / `alembic upgrade head` |
| 启动可选基础设施 | `docker compose -f docker/docker-compose.yaml up -d` |

- 后端依赖：fastapi、uvicorn、sqlalchemy、aiosqlite、asyncmy、alembic、pydantic / pydantic-settings、redis、fakeredis、PyJWT、bcrypt、captcha + pillow、minio、loguru、pytest / pytest-asyncio；本地免 Docker 可用，`docker/docker-compose.yaml` 提供可选 MySQL/Redis/MinIO。
- 前端依赖：react / react-dom、react-router-dom、radix-ui、tailwindcss、lucide-react、class-variance-authority / clsx / tailwind-merge、vite、typescript。
- 健康检查：后端 `GET http://localhost:8080/health`；前端浏览器访问 `http://localhost:5173`。

### 13.5 提交与分支

- 提交为单行中文摘要；分支命名 `Feat_xxx`；PR 流程：Fork → 功能分支 → 提交 → 创建 PR。
- 产物审核、提交与推送按项目既定流程执行（双智能体并行审核 → 按用户指定消息本地提交 → push 到 GitHub remote）。

---

## 14. 设计文档索引

| 文档 | 内容 |
|------|------|
| `docs/PROJECT_SPEC.md` | V1 项目说明书（部分基线已过时，以本文档为准；其第十二节的逐文件历史变更明细保留于原文档，本文档 §15 仅保留版本级摘要） |
| `docs/prd/PROJECT_SPEC_V2.md` | V2 增量 PRD（RBAC 补全），本文档的需求来源 |
| `docs/prd/PROJECT_SPEC_V2_REVIEW.md` | V2 PRD 审查记录 |
| `docs/prd/PROJECT_SPEC_V3.md` | 本文档：V3 全量 PRD |
| `docs/design/plans/README.md` 及 `*-plan.md` | V2 各模块实施计划书（架构/UI/数据库/任务分解/验收对照） |
| `docs/design/ui/ChenguangAgentDesign.md` | 设计稿辅助参考（既有未纳入本期提交范围） |
| `app/docs/00-架构总览.md` ～ `10-API接口规范.md` | 前端各模块设计文档与接口规范 |
| `docs/ui/v1_dashboard.html` ～ `v9_system.html` | 前端 UI 原型 |
| `docs/openapi.json` | 接口导出文件 |

---

## 15. 变更记录

| 版本 | 日期 | 说明 |
|------|------|------|
| V1.0 | 2026-03-20 | 项目说明书（`docs/PROJECT_SPEC.md`）：平台概述、目录结构、前后端架构、数据模型、开发约定、环境搭建 |
| V2.0 | 2026-12-17 | 基于 V1 与现有代码现状编制；新增 RBAC 模块补全需求（认证 + 授权 + 权限数据 + 前端权限控制），预留智能助手规划 |
| V2.0-r2 | 2026-12-17 | 根据独立审查修订：补充存量库同步触发路径（bootstrap_db）、页面跨权限依赖、菜单规则、工具编辑路由、测试处理、SQLite 外键、require_permission 返回 User、Mock 权限数据、权限码格式校验与初始化幂等语义、日志脱敏范围；新增附录 A 平台总体说明 |
| V3.0 | 2026-12-18 | **全量整合版**：将 V1 项目说明书与 V2 RBAC 补全 PRD 合并为单份自洽文档。V1 的平台总体说明（架构、目录、数据模型、开发约定、环境）升格为正文第 5～9 章与第 13 章；V2 的 RBAC 功能需求、权限目录、验收标准并入第 10～11 章；新增"接口总览"章节（76 条路由核对）与"后续规划"章节（整合智能助手与 6 个未实现后端模块）；差距分析由 G-1～G-7 扩充为 G-1～G-10 |
| V3.0-r2 | 2026-12-18 | 根据对照代码的事实核查与无上下文读者测试修订：① 修正业务接口路由数（52 条，非 76）；② 第 9 节统一定义"受保护/仅需登录/公开白名单"口径并给出 76/72 的算术构成；③ 修正失效章节引用 `10.2.1`→`10.3.1`；④ 权限匹配规则改为有序步骤（已禁用用户在认证阶段即拒绝，优先于超级管理员放行）；⑤ 明确"供应商管理"为与"模型管理"平级的独立菜单项；⑥ 补充 V1 初始权限数据基线（12 条）与"同步不回收手动调整"的判定规则；⑦ 澄清 FR-1.3 "认证失败"不含登录凭据错误；⑧ 修正 `API_BASE` 回退值、captcha 路由写法、`bootstrap_db.py` 情况 2 措辞、`BaseModel.id` SQLite 变体、system 服务补 `getCurrentUser`、服务调用示例 `getAgents`；⑨ 测试范围在 4.1 与 10.7 对齐，AC-18 补 `test_rbac_sync.py`；⑩ 13.1 补权限码接入等后续步骤并说明 `SEARCH_FIELDS` |
| V3.0-r3 | 2026-12-18 | 根据双智能体并行审核修订：① §9.1 接口分类改为"公开白名单 / 仅需登录 / 需权限码校验"三类互斥穷尽口径，并同步修正 FR-2.2、AC-1、AC-9、AC-10 的术语表述；② 消除 `### 10.4` 重复标题；③ FR-3.4 ② 补齐规则改由 ③④ 唯一描述，消除与 ④ 的范围歧义；④ 区分前端"仅前端登录可见"与接口级"仅需登录接口"（并统一 10.5.1、FR-4.3 中的菜单措辞）；⑤ 统一工具编辑权限写法为 `tool:read && tool:update`；⑥ 补充菜单插入位置说明与 `/users/me` 处理函数同名遮蔽提示；⑦ 补索引 `docs/design/ui/`；⑧ 补"前端类型字段速查"表（§7.5）与 V1 历史变更明细指引（§14），提升全量自洽性 |
