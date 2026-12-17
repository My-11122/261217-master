# RBAC 测试实施计划 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立 RBAC 自动化测试基线：共享测试夹具（内存 SQLite + fakeredis + ASGI 客户端）、认证/授权/权限覆盖/同步测试，修复或跳过失效既有测试，并给出 AC-1～AC-22 验收对照与前端手工验证清单。

**Architecture:** 使用 pytest + pytest-asyncio + httpx `ASGITransport`，测试 app 直接使用 `from src.main import app`（模块级 `app` 已注册 `/health` 与全部路由；`create_app()` 本身不注册 `/health`，不作为测试夹具入口）；`test/conftest.py` 覆盖 `get_db` 为每个测试独立的内存 SQLite（`StaticPool`）并创建全部 ORM 表，并在测试引擎上注册与生产一致的 `PRAGMA foreign_keys=ON` connect 事件（复用 `src/infra/database.py` 导出的 helper）；覆盖 `get_redis_client` 使用独立 `fakeredis.FakeAsyncRedis`；测试数据通过工厂函数直接写库；JWT 通过 `encode_jwt({"sub": str(user.id)})` 生成，避免依赖登录验证码。

**Tech Stack:** pytest、pytest-asyncio、httpx、SQLAlchemy 2.0 async（aiosqlite 内存库）、fakeredis。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（8 节测试要求、9 节 AC-1～AC-22、AC-18）

## Global Constraints

- 不引入新的测试框架（仅 pytest / pytest-asyncio）。
- **每个测试用例使用独立的 `db_engine`（内存 SQLite）与独立 `FakeAsyncRedis`，不跨用例共享**：`admin_user`（绑定 51 码）与 `admin_headers`（超管且不预建任何权限记录）虽语义不同，但因用例级隔离，二者不会互相污染；`permission-plan.md` 中创建 `agent:create` 等预置码的用例，其所属用例的独立库中不含预置权限记录，故不会触发 `UNIQUE(code)` 冲突。夹具不得使用模块级/会话级共享的内存库。
- 异步测试使用 `@pytest.mark.asyncio`（仓库无全局 pytest 配置）。
- 默认测试集不依赖外部 MinIO 与本机绝对路径文件（AC-18）。
- `test/test_jwt.py::test_my_token` 改为动态生成 token 或移除过期硬编码，使 `pytest test/test_jwt.py` 通过。
- 可执行验收命令：`pytest test/test_jwt.py test/test_password.py test/test_sample.py test/test_async_sample.py test/test_rbac_auth.py test/test_rbac_authorization.py test/test_rbac_sync.py test/test_rbac_regression.py`（`test_file_uploader.py` 默认 skipped）。
- 测试覆盖：认证、授权、通配符、超级管理员、401/403 契约、初始化/同步幂等、权限删除清理（PRD 8 节）。
- 不修改 `start.bat`。

## Review Focus

- 测试间隔离：上一测试创建的用户/权限不得泄漏到下一测试（独立内存库 + 独立 fakeredis）。
- 无权限用户逐接口测试需带合法路径参数与请求体，确保命中的是权限依赖而非 404/422；对不存在的资源 ID，权限依赖应先于业务查询返回 403。
- 登录流程测试需预置 `captcha:{key}` 到 fakeredis 并使验证码校验后删除语义与现状一致。
- `test_file_uploader.py` 被跳过而非删除（保留示例，默认用例集不因外部依赖失败）。
- 前端无自动化测试运行器：AC-13～AC-17、AC-19、AC-20 以 `npm run build`、`npm run lint` + Mock/真实后端人工核对清单验收。

---

## 1. 架构设计

### 1.1 测试文件组织

| 文件 | 职责 |
|------|------|
| `test/conftest.py`（新建） | 内存数据库、ASGI 客户端、Redis 覆盖、用户/角色/权限工厂夹具 |
| `test/test_rbac_auth.py`（新建） | 认证：白名单、401 契约、过期/伪造 token、禁用用户、`/auth/me`、日志脱敏 |
| `test/test_rbac_authorization.py`（新建） | 授权：403 契约、只读用户、通配符、超管、72 接口映射覆盖、无权限用户逐接口 403、权限码校验、关联清理 |
| `test/test_rbac_sync.py`（新建） | 初始化/同步：新库 51/40、幂等、旧码迁移、并存合并、旧通配符清理、不回收手动授权、CLI |
| `test/test_rbac_regression.py`（新建） | AC-11 回归：登录/验证码、系统管理 CRUD、业务模块 CRUD 与业务动作、知识库上传 `uploaded_by` |
| `test/test_jwt.py`（修改） | 修复 `test_my_token`（动态 token） |
| `test/test_file_uploader.py`（修改） | 整个模块加 `pytestmark = pytest.mark.skip(reason="依赖外部 MinIO 与本机文件")` 或等价跳过标记 |

### 1.2 共享夹具接口（`test/conftest.py`）

```python
from src.main import app as fastapi_app  # 模块级 app：已注册 /health 与全部路由

@pytest_asyncio.fixture
async def db_engine() -> AsyncEngine: ...          # sqlite+aiosqlite:///:memory: + StaticPool，create_all，注册 PRAGMA foreign_keys=ON connect 事件

@pytest_asyncio.fixture
async def db_session(db_engine) -> AsyncSession: ...

@pytest_asyncio.fixture
async def redis_client() -> FakeAsyncRedis: ...    # 每个测试独立实例

@pytest_asyncio.fixture
async def app(db_engine, redis_client) -> FastAPI: # 返回 fastapi_app，并设置 dependency_overrides[get_db] / [get_redis_client]

@pytest_asyncio.fixture
async def client(app) -> AsyncClient: ...          # httpx.AsyncClient(transport=ASGITransport(app=app), base_url="http://test")

async def create_user(db, username="u", password="123456", *, is_superuser=False, is_active=True, roles: list[Role] | None = None) -> User: ...  # 密码使用 bcrypt 哈希
async def create_role(db, code: str, permission_codes: list[str]) -> Role: ...   # 自动创建不存在的 Permission
def auth_headers(user: User) -> dict[str, str]: ...                              # {"Authorization": f"Bearer {encode_jwt({'sub': str(user.id)})}"}
def user_factory(*, is_superuser: bool = False, is_active: bool = True, codes: set[str] | None = None) -> User: ...  # 纯内存构造 User/Role/Permission 对象（不写库），供 has_permission 纯函数测试
```

- 测试 `app` 使用 `src.main:app`，不重新调用 `create_app()`；`ASGITransport` 默认不运行 lifespan，因此不会触发 `ensure_bucket_exists()`。
- `get_db` 覆盖方案唯一选定：基于测试 `db_engine` 创建独立 `async_sessionmaker`，每次请求创建新会话、成功 `commit`、异常 `rollback`；测试工厂函数写入后显式 `commit`，确保后续请求会话可见。
- `db_engine` 必须注册与生产相同的 SQLite 外键开启逻辑（`src/infra/database.py` 导出 helper，例如 `enable_sqlite_foreign_keys(dbapi_connection, connection_record)`，生产与测试共同引用），确保 FK 级联/清理测试与生产一致。
- 辅助函数归属：`snapshot_rbac`、`all_permission_codes`、`role_permission_count`、`role_has_code`、`remove_role_permission`、`count_orphan_role_permissions`、`count_orphan_user_roles` 定义在 `test/test_rbac_sync.py`；`count_role_permissions_by_permission` 定义在 `test/test_rbac_authorization.py`。

### 1.3 可复用夹具语义（全部在 `test/conftest.py` 提供）

| 夹具名 | 定义/角色权限码 | 用途 |
|--------|----------------|------|
| `admin_headers` | 超级管理员（`is_superuser=True`），**不预建任何权限记录** | 需要跳过权限校验的调用（含创建 `agent:create` 等已存在于 51 码目录的权限码，避免唯一约束冲突） |
| `admin_user` | 用户名 `admin`、`is_superuser=True`、角色 `admin` 绑定 51 码（每个测试独立内存库） | 登录 + `/auth/me` 用例（AC-5） |
| `superuser_headers` | `is_superuser=True`，无权限绑定 | AC-9 |
| `no_permission_headers` | 无角色/无权限 | AC-10 逐接口 403 |
| `inactive_user` | `is_active=False` 的普通用户 | AC-3 |
| `user_token` | 普通已登录用户的请求头（`auth_headers(user)`） | `/users/me` 仅登录用例 |
| `existing_permission` | 预置自定义权限 `demo:read` | 权限重复创建用例 |
| `bound_permission` | 预置自定义权限 `demo:bound` 并绑定到测试角色 | 删除权限清理关联用例 |
| `user_reader_headers` | `user:read` | 用户模块只读 |
| `role_reader_headers` | `role:read` | 角色模块只读 |
| `permission_reader_headers` | `permission:read` | 权限模块只读 |
| `provider_reader_headers` | `provider:read` | 供应商只读 |
| `model_reader_headers` | `model:read` | 模型只读 |
| `prompt_reader_headers` | `prompt:read` | Prompt 只读 |
| `knowledge_reader_headers` | `knowledge:read` | 知识库只读 |
| `tool_reader_headers` | `tool:read` | 工具只读 |
| `agent_reader_headers` | `agent:read` | Agent 只读 |
| `agent_wildcard_headers` | 测试创建 `agent:*` 权限并分配给测试角色 | AC-8（各计划统一使用此名称） |
| `uploader_headers` / `uploader_user` | `knowledge:upload` + `knowledge:read` | 上传 `uploaded_by` 回归 |

## 2. UI 设计（手工验收清单）

前端无自动化测试运行器，按以下清单人工核对：

| 场景 | 操作 | 预期 |
|------|------|------|
| 无权限账号登录 | 使用仅 `agent:read` 用户登录 | 侧边栏仅显示工作台、Agent管理、对话日志、数据统计、系统管理（仅登录子项）；其余菜单不可见 |
| 路由拦截 | 直接访问 `/models/create`、`/system/users` | 显示 403 页面“抱歉，您没有权限访问该页面”+“返回首页” |
| 按钮隐藏 | 进入 Agent 列表 | 不显示新建/编辑/删除/启停/回滚按钮 |
| 跨权限依赖 | 仅 `model:create` 无 `provider:read` | 列表无“添加模型”；访问 `/models/create` 显示 403 |
| 跨权限依赖 | 仅 `user:assign` 无 `role:read` | 用户管理无“分配角色”入口 |
| 工具编辑闭环 | 有 `tool:read && tool:update` | 从列表/详情进入 `/tools/:id/edit` 回填并保存成功；无 `tool:update` 时编辑按钮隐藏且 URL 403 |
| 401 失效 | 清除/伪造 token 后调用任意接口 | 清理 token、`localStorage.user`、权限状态并跳转 `/login` |
| 403 响应 | 无权限用户触发接口 | 不跳转登录，提示“无权限执行此操作” |
| Mock 模式 | `VITE_USE_MOCK` 非 `false` 登录 | 全部菜单/按钮可用；`getCurrentUser()` 返回超管 + 51 码 |

- 原型验收：`docs/ui/v10_forbidden.html`、`v3_models.html`、`v6_tools.html`、`v9_system.html`（见 `ui-prototype-plan.md`）。

## 3. 数据库设计（测试数据模型）

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class TestUser {
      +int id
      +str username
      +bool is_active
      +bool is_superuser
      +Role[] roles
    }
    class TestRole {
      +int id
      +str code
      +Permission[] permissions
    }
    class TestPermission {
      +int id
      +str code
    }
    TestUser "N" -- "N" TestRole : user_roles
    TestRole "N" -- "N" TestPermission : role_permissions
```

### 3.2 物理模型（ER 模型，测试内存库同生产表结构）

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : has
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : has

    USERS {
      BIGINT id PK
      VARCHAR(50) username UK
      VARCHAR(100) email UK
      VARCHAR(255) hashed_password
      BOOL is_active
      BOOL is_superuser
    }
    ROLES {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
    }
    PERMISSIONS {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
    }
    USER_ROLES {
      BIGINT user_id PK,FK
      BIGINT role_id PK,FK
    }
    ROLE_PERMISSIONS {
      BIGINT role_id PK,FK
      BIGINT permission_id PK,FK
    }
```

- 测试内存库通过 `Base.metadata.create_all` 建表，需导入全部 ORM 模型（`src.modules.*.model`）。
- 测试不写生产 `chenguang.db`；`test_rbac_sync.py` 使用独立内存库验证同步算法，`bootstrap_db.py` 可在备份后手工验证。

## 4. 任务分解

### Task 1: 测试夹具 `test/conftest.py`

**Files:**
- Create: `test/conftest.py`
- Test: 冒烟用例通过 `client.get("/health")`

**Interfaces:**
- Produces: `db_engine`、`db_session`、`redis_client`、`app`、`client`、`create_user`、`create_role`、`auth_headers` 及 1.3 角色夹具

- [ ] **Step 1: 实现夹具**

- 内存 SQLite：`create_async_engine("sqlite+aiosqlite:///:memory:", poolclass=StaticPool, connect_args={"check_same_thread": False})`；`Base.metadata.create_all` 前导入全部 ORM。
- `app.dependency_overrides[get_db]` 使用基于测试 `db_engine` 的独立会话工厂：每次请求创建新会话，成功 `commit`、异常 `rollback`；工厂写入后显式 `commit`；`db_session` 仅供直接查询断言使用。
- `get_redis_client` 覆盖为测试 `FakeAsyncRedis(decode_responses=True)`。
- `client` 使用 `httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")`，不触发 MinIO lifespan（ASGITransport 默认不运行 lifespan）。

- [ ] **Step 2: 校验夹具可导入并运行冒烟测试**

先运行 `pytest --collect-only test/conftest.py` 确认夹具文件语法可加载；随后在 Task 2 创建 `test/test_rbac_auth.py` 后运行：
Run: `pytest test/test_rbac_auth.py -k smoke -v`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add test/conftest.py
git commit -m "test: 新增RBAC测试共享夹具"
```

### Task 2: 认证测试（AC-1～AC-5、AC-22）

**Files:**
- Create: `test/test_rbac_auth.py`

**Interfaces:**
- Consumes: `client`、`redis_client`、`create_user`、`create_role`、`auth_headers`
- Produces: 认证与 `/auth/me` 测试用例（设计见 `auth-plan.md` Task 1～4）

- [ ] **Step 1: 用例清单**

1. `test_smoke_health`：`GET /health` → 200（使用 `src.main:app`）。
2. `test_protected_without_token_returns_401_contract`（AC-1）：覆盖 `GET /api/v1/agents` 与 `GET /api/v1/users/me`。
3. `test_expired_or_forged_token_returns_401`（AC-2）。
4. `test_inactive_user_token_returns_401`（AC-3）。
5. `test_public_whitelist_no_token`：`/health`、`GET /api/v1/captcha`、`POST /api/v1/captcha`（发送合法请求体 `{"key":"no-such-key","code":"0000"}`，断言 HTTP 状态不为 401 且为统一响应结构）、`POST /api/v1/auth/login`（断言不因缺少 token 返回 401）、`/docs`、`/redoc`、`/openapi.json`（AC-4）。
6. `test_login_then_me_returns_roles_and_permissions`（AC-5）：预置 `captcha:test-key=ABCD`；POST 登录（`admin_user`/`123456`）；GET `/auth/me` 断言字段与权限数组。
7. `test_users_me_login_only`：`user_token` 访问 `/users/me` → 200；无 token → 401。
8. `test_no_sensitive_plaintext_in_logs`（AC-22）：临时挂 loguru sink 并同时捕获 `capsys.out`/`capsys.err`，实际执行登录、`verify_jwt`/受保护接口、验证码创建与校验，断言输出中不包含完整 token、密码（`123456`）或验证码明文。

- [ ] **Step 2: 运行**

Run: `pytest test/test_rbac_auth.py -v`
Expected: 全部 PASS（依赖 `auth-plan.md` 实现）。

- [ ] **Step 3: Commit**

```bash
git add test/test_rbac_auth.py
git commit -m "test: 新增RBAC认证与auth/me测试"
```

### Task 3: 授权测试（AC-6～AC-10、AC-19、AC-21）

**Files:**
- Create: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: 全部角色夹具、`EXPECTED_ROUTE_PERMISSION`（72 项）
- Produces: 授权、覆盖核对、权限码校验、关联清理用例（设计见 `authorization-plan.md`、`permission-plan.md`、`database-plan.md`）

- [ ] **Step 1: 用例清单**

1. `test_read_only_user_forbidden_on_create` 与 `test_read_only_user_allowed_on_read`（AC-6、AC-7）。
2. `test_wildcard_permission_allows_matching_resource` / `test_wildcard_resource_boundary`（AC-8）。
3. `test_superuser_without_permissions_allowed`（AC-9）。
4. `test_all_protected_routes_have_permission_mapping`：遍历 `app.routes` 比对 72 项映射（AC-10）；排除公开白名单与 `LOGIN_ONLY = {("GET","/api/v1/auth/me"), ("GET","/api/v1/users/me")}`。
5. `test_no_permission_user_gets_403_on_every_protected_route`：无权限用户逐接口 403（AC-10，遍历 72 项映射，不含 `LOGIN_ONLY`）。
6. `test_unauthenticated_gets_401_on_protected_routes`：无 token 遍历 72 项映射 + `LOGIN_ONLY` + 仅登录接口均 401（AC-10）。
7. 各模块只读用户用例（`*-plan.md` Task 1）。
8. `test_create_permission_rejects_invalid_code` / `test_create_permission_accepts_valid_and_wildcard` / `test_create_duplicate_permission_returns_business_error`（AC-21）。
9. `test_delete_permission_cleans_role_permissions` / `test_delete_role_cleans_associations`（AC-21）。

- [ ] **Step 2: 运行**

Run: `pytest test/test_rbac_authorization.py -v`
Expected: 全部 PASS（依赖各模块路由依赖挂载与 `permission-plan.md`/`database-plan.md` 实现）。

- [ ] **Step 3: Commit**

```bash
git add test/test_rbac_authorization.py
git commit -m "test: 新增RBAC授权与接口覆盖测试"
```

### Task 4: 同步测试（AC-12）

**Files:**
- Create: `test/test_rbac_sync.py`

**Interfaces:**
- Consumes: `sync_rbac`、`seed_auth`、`db_session`
- Produces: 新库初始化、幂等、旧库迁移、并存合并、通配符清理、手动授权保留、CLI 行为用例（设计见 `data-sync-plan.md` Task 1～4）

- [ ] **Step 1: 用例清单**

1. `test_sync_rbac_fresh_db_and_idempotent`：51/40、重复执行快照不变。
2. `test_sync_rbac_migrates_v1_database`：旧码更名、通配符删除、自定义码保留、viewer 照常迁移、admin 51（+自定义）。
3. `test_sync_rbac_merges_duplicate_old_and_new_codes`：旧新并存合并关联。
4. `test_sync_rbac_does_not_revoke_manual_adjustments`：不回收手动调整。
5. `test_full_init_always_syncs_rbac_even_if_users_exist`：已有用户仍同步。

- [ ] **Step 2: 运行**

Run: `pytest test/test_rbac_sync.py -v`
Expected: 全部 PASS（依赖 `data-sync-plan.md` 实现）。

- [ ] **Step 3: Commit**

```bash
git add test/test_rbac_sync.py
git commit -m "test: 新增RBAC初始化与存量同步测试"
```

### Task 5: 修复/跳过既有失效测试（AC-18）

**Files:**
- Modify: `test/test_jwt.py`
- Modify: `test/test_file_uploader.py`

**Interfaces:**
- Consumes: `encode_jwt`、`verify_jwt`
- Produces: `test_my_token` 动态生成 token；`test_file_uploader` 默认跳过

- [ ] **Step 1: 修复 `test_my_token`**

```python
def test_my_token():
    token = encode_jwt({"sub": "2", "username": "leifengyang"})
    payload = verify_jwt(token)
    assert payload["sub"] == "2"
```

- [ ] **Step 2: 跳过外部依赖测试**

在 `test/test_file_uploader.py` 顶部添加 `import pytest` 与 `pytestmark = pytest.mark.skip(reason="依赖外部 MinIO 与本机文件路径")`。

- [ ] **Step 3: 运行完整验收命令**

Run: `pytest test/test_jwt.py test/test_password.py test/test_sample.py test/test_async_sample.py test/test_rbac_auth.py test/test_rbac_authorization.py test/test_rbac_sync.py test/test_rbac_regression.py -v`
Expected: 全部 PASS；`test_file_uploader.py` 若单独运行显示 skipped。

- [ ] **Step 4: Commit**

```bash
git add test/test_jwt.py test/test_file_uploader.py
git commit -m "test: 修复过期JWT用例并跳过外部MinIO用例"
```

### Task 6: AC-11 现有功能回归测试

**Files:**
- Create: `test/test_rbac_regression.py`

**Interfaces:**
- Consumes: `client`、`admin_headers`、`uploader_headers`、`uploader_user`、`redis_client`、`admin_user`；知识库上传可通过 monkeypatch `KnowledgeService.upload_document` 或 MinIO 客户端隔离外部依赖
- Produces: AC-11 回归用例集

- [ ] **Step 1: 回归用例清单**

1. 登录与验证码：`GET /captcha` 返回 key+图片；预置 `captcha:{key}` 后 `POST /auth/login` 成功并更新 `last_login`；错误验证码/错误密码/禁用账号返回 HTTP 200 + 业务码。
2. 系统管理 CRUD：`admin_headers` 下用户创建/分页搜索/查询/分配角色/查询角色/删除；角色创建/搜索/详情/更新/分配权限/删除；权限创建/搜索/详情/更新/删除。
3. 业务模块 CRUD 与业务动作：provider（CRUD + `POST /providers/{id}/test`）；model（CRUD）；prompt（CRUD + publish（`{"changelog":"v2"}`）+ versions + rollback（从 versions 取 id，发送 `{"version_id": <id>}`））；knowledge（CRUD + 文档上传/重试/分段编辑/删除/检索测试，上传服务隔离外部 MinIO）；tool（CRUD + enable/disable/test）；agent（CRUD + start/stop/publish/rollback（`{"version_id": <id>}`）+ versions）。
4. 知识库上传 `uploaded_by`：`uploader_headers` 上传后，`KnowledgeService.upload_document` 收到的 `current_user == str(uploader_user.id)` 且落库 `Document.uploaded_by == str(uploader_user.id)`。
5. 已知既有缺陷与处置：前端 `api/prompt.ts`、`api/agent.ts` 的 `rollbackPrompt/rollbackAgent` 字段不一致问题由 `prompt-plan.md` Task 2 与 `agent-plan.md` Task 3 修复为发送 `{version_id}`；`pages/model/Test.tsx` 直连 `/api/v1/chat/stream`（PRD R-1）按 PRD 排除，不作为 401 验收对象。

- [ ] **Step 2: 运行回归测试**

Run: `pytest test/test_rbac_regression.py -v`
Expected: 全部 PASS（依赖各模块计划实现；上传用例不访问外部 MinIO）。

- [ ] **Step 3: Commit**

```bash
git add test/test_rbac_regression.py
git commit -m "test: 新增RBAC现有功能回归测试"
```

### Task 7: 前端构建与手工验收（AC-13～AC-17、AC-19、AC-20）

**Files:**
- Verify: `app/`（无测试运行器，仅构建/lint + 手工清单）

- [ ] **Step 1: 构建与 lint**

Run: `cd app && npm run build && npm run lint`
Expected: 退出码 0，无 TS/ESLint 错误（AC-17）。

- [ ] **Step 2: 按第 2 节清单人工验收**

Run: `cd app && npm run dev`（连接本地后端与 Mock 两种模式）
Expected: AC-13～AC-16、AC-19、AC-20 场景符合预期；逐项记录验收结果。

- [ ] **Step 3: 输出验收结论**

将手工验收结果汇总在本次任务回复中（不在仓库写入验收记录文件、不提交）；如需留档由用户另行指定文件位置。

## 5. 验收对照

| AC | 用例/任务 | 类型 |
|----|----------|------|
| AC-1、AC-2、AC-3 | `test_rbac_auth.py` Task 2 | 自动化 |
| AC-4 | `test_rbac_auth.py::test_public_whitelist_no_token` | 自动化 |
| AC-5 | `test_rbac_auth.py::test_login_then_me_returns_roles_and_permissions` | 自动化 |
| AC-6、AC-7 | `test_rbac_authorization.py` Task 3 | 自动化 |
| AC-8、AC-9 | `test_rbac_authorization.py` Task 3 | 自动化 |
| AC-10 | `test_rbac_authorization.py` 映射核对 + 逐接口 403/401 | 自动化 |
| AC-11 | Task 6 `test/test_rbac_regression.py` 回归用例清单 + 上传 `uploaded_by` 断言 | 自动化 |
| AC-12 | `test_rbac_sync.py` Task 4；`bootstrap_db.py` 备份后手工验证 | 自动化 + 手工 |
| AC-13～AC-17 | Task 7 构建/lint + 第 2 节人工清单 | 手工 |
| AC-18 | Task 5 | 自动化 |
| AC-19、AC-20 | Task 7 人工清单 + 原型验收 | 手工 |
| AC-21 | `test_rbac_authorization.py` 权限码校验/关联清理 | 自动化 |
| AC-22 | `test_rbac_auth.py::test_no_sensitive_plaintext_in_logs` | 自动化 |
