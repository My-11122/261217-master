# 授权模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立统一的功能级权限校验机制：`require_permission(code) -> User` 依赖、超级管理员放行、`资源:*` 与 `*` 通配符匹配、无权限返回统一 HTTP 403 契约，并保证 72 个受保护接口全部挂载对应权限码。

**Architecture:** 权限匹配为纯函数（`src/core/deps.py` 或 `src/core/permissions.py`），依赖注入在 `src/core/deps.py`；各模块 `api.py` 通过 `user: User = Depends(require_permission("<code>"))` 接入；权限数据来源为 `User.roles -> Role.permissions`（`selectin` 立即加载），每次请求实时计算，不缓存；权限目录常量集中在后端一处、前端一处。

**Tech Stack:** FastAPI 依赖注入、SQLAlchemy 2.0 async、Pydantic v2、pytest + pytest-asyncio + httpx。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（5.3、FR-2、6.2.1、AC-6～AC-10、AC-19、AC-20）

## Global Constraints

- 权限码格式 `<资源>:<动作>`，全小写英文冒号分隔；资源名：`user`、`role`、`permission`、`provider`、`model`、`prompt`、`knowledge`、`tool`、`agent`。
- 共 51 个权限码；72 个接口需权限校验（见 6.2.1）。
- 匹配顺序：`is_superuser` 放行 → 精确匹配 → `<resource>:*` → `*` → 拒绝。
- 多个角色权限取并集。
- 403 契约：HTTP 403 + `{"code": 403, "message": "无权限执行此操作", "data": None}`。
- 不做数据级/行级权限，不使用 `created_by` / `uploaded_by` 过滤。
- 业务异常（非 401/403）保持 HTTP 200 + 业务码。

## Review Focus

- 用户拥有 `agent:*` 但请求 `agent:publish`：期望放行；请求与 `agent` 不共享资源名的权限（如 `agents:read` 或 `user:create`）：期望 403，不能把前缀误判为通配符。
- 仅拥有 `*` 自定义权限码（非超管）：期望全部放行。
- 已登录但无任何角色/权限的非超管用户逐接口调用：期望除 `/auth/me`、`/users/me` 外全部 HTTP 403。
- 用户拥有多个角色，其中一个角色有权限：期望并集放行。
- 被禁用用户即使有权限码：认证阶段先返回 401，而非 403。
- 通配符 `agent:*` 请求无冒号的非法 code 不应崩溃（内部调用均为合法 code，纯函数需防御）。

---

## 1. 架构设计

### 1.1 依赖与匹配函数

**文件：`src/core/permissions.py`（本次新建，后端唯一权威目录；`deps.py` 从该模块导入）**

```python
def has_permission(user: User, code: str) -> bool: ...

def require_permission(code: str) -> Callable[..., Awaitable[User]]: ...
```

- `has_permission` 规则：
  1. `user.is_superuser` → `True`；
  2. 收集 `codes = {p.code for r in user.roles for p in r.permissions}`；
  3. `code in codes` → `True`；
  4. `resource = code.split(":", 1)[0]`，若 `f"{resource}:*" in codes` → `True`；
  5. `"*" in codes` → `True`；
  6. 否则 `False`。
- `require_permission(code)` 返回异步依赖，内部 `user: User = Depends(get_current_user)`，不满足抛 `BizException(code=403, message="无权限执行此操作")`，满足返回 `user`（供知识库上传等处使用 `user.id`）。
- `get_current_user`（见 `auth-plan.md`）先保证认证失败返回 401，再进入权限判定。

### 1.2 权限码常量

**文件：`src/core/permissions.py`（后端唯一权威目录）**

```python
class Permissions:
    USER_READ = "user:read"
    ...
    AGENT_ROLLBACK = "agent:rollback"

PERMISSION_DEFS: list[tuple[str, str, str]]  # (code, name, description) 51 条
```

资源与动作清单见 3.3。

### 1.3 接口接入方式

每个受保护路由签名增加 `_user: User = Depends(require_permission("..."))` 或 `user: User = Depends(require_permission("..."))`（需要当前用户时使用，如知识库上传）。仅需登录的路由保持 `get_current_user`。

例外与特殊说明：
- `GET /api/v1/users/me`：`get_current_user`；
- `GET /api/v1/auth/me`：`get_current_user`；
- `POST /api/v1/knowledge-bases/{kb_id}/documents`：替换原 `get_current_user` 为 `require_permission("knowledge:upload")`，返回值仍为 `User`，`uploaded_by` 逻辑不变。

### 1.4 接口-权限映射核对

`test/test_rbac_authorization.py` 中维护 `EXPECTED_ROUTE_PERMISSION: dict[tuple[str, str], str]`（72 项），通过遍历 `app.routes` 断言 72 个受保护接口全部覆盖且无多余、权限码全部存在于 51 码目录。遍历时**排除**公开白名单（`/health`、`GET/POST /api/v1/captcha`、`POST /api/v1/auth/login`、`/docs`、`/redoc`、`/openapi.json`）与仅需登录接口（`GET /api/v1/auth/me`、`GET /api/v1/users/me`）；`app` 夹具使用 `from src.main import app`（模块级 app 已注册 `/health`，`create_app()` 不包含 `/health`）。

## 2. UI 设计

### 2.1 403 无权限页面

- 路由组件 `Forbidden`（页面文案“抱歉，您没有权限访问该页面”，带“返回首页”按钮），视觉风格沿用现有 `docs/ui/v1_dashboard.html` 蓝色系样式体系（`--main-bg:#F1F5F9`、`--accent:#2563EB`、白色卡片圆角 8px）。
- 静态原型：新增 `docs/ui/v10_forbidden.html`（HTML + CSS + 原生 JS），展示 403 图标/文案/返回按钮，供前端开发对照（见 `ui-prototype-plan.md`）。

### 2.2 前端权限可见性

- 菜单、路由、按钮的权限映射由 `frontend-permission-plan.md` 与各模块计划定义。
- 无权限时不展示按钮；直接访问受限 URL 展示 403 页面；接口 403 弹出“无权限执行此操作”且不跳转登录。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class User {
      +int id
      +bool is_superuser
      +bool is_active
      +list~Role~ roles
      +has_permission(code) bool
    }
    class Role {
      +int id
      +str code
      +str name
      +list~Permission~ permissions
    }
    class Permission {
      +int id
      +str code
      +str name
      +str description
    }
    User "N" -- "N" Role : user_roles
    Role "N" -- "N" Permission : role_permissions
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : has
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : has

    USERS {
      BIGINT id PK
      VARCHAR(50) username UK
      BOOL is_active
      BOOL is_superuser
    }
    ROLES {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
      VARCHAR(200) description
    }
    PERMISSIONS {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
      VARCHAR(200) description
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

### 3.3 权限码目录（51 个）

| 资源 | 权限码（数量） |
|------|---------------|
| user | `user:read`、`user:create`、`user:update`（预留）、`user:delete`、`user:assign`（5） |
| role | `role:read`、`role:create`、`role:update`、`role:delete`、`role:assign`（5） |
| permission | `permission:read`、`permission:create`、`permission:update`、`permission:delete`（4） |
| provider | `provider:read`、`provider:create`、`provider:update`、`provider:delete`、`provider:test`（5） |
| model | `model:read`、`model:create`、`model:update`、`model:delete`（4） |
| prompt | `prompt:read`、`prompt:create`、`prompt:update`、`prompt:delete`、`prompt:publish`、`prompt:rollback`（6） |
| knowledge | `knowledge:read`、`knowledge:create`、`knowledge:update`、`knowledge:delete`、`knowledge:upload`、`knowledge:retry`、`knowledge:test`（7） |
| tool | `tool:read`、`tool:create`、`tool:update`、`tool:delete`、`tool:enable`、`tool:disable`、`tool:test`（7） |
| agent | `agent:read`、`agent:create`、`agent:update`、`agent:delete`、`agent:start`、`agent:stop`、`agent:publish`、`agent:rollback`（8） |

- 权限码不新增表字段；使用现有 `permissions` 表。
- 权限数据每次请求通过 `selectin` 实时加载，不引入缓存。

## 4. 任务分解

### Task 1: 权限匹配纯函数与 51 码目录

**Files:**
- Create: `src/core/permissions.py`
- Modify: `src/core/deps.py`
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Produces:
  - `PERMISSION_DEFS: list[tuple[str, str, str]]`（51 条 `(code, name, description)`）
  - `ALL_PERMISSION_CODES: set[str]`
  - `BUSINESS_PERMISSION_CODES: set[str]`（37 个业务码）
  - `has_permission(user: User, code: str) -> bool`
  - `require_permission(code: str) -> Callable[..., Awaitable[User]]`

- [ ] **Step 1: 写失败测试（匹配规则）**

```python
def test_has_permission_rules(user_factory):
    assert has_permission(user_factory(is_superuser=True), "user:create") is True
    assert has_permission(user_factory(codes={"agent:read"}), "agent:read") is True
    assert has_permission(user_factory(codes={"agent:*"}), "agent:publish") is True
    assert has_permission(user_factory(codes={"agent:*"}), "user:create") is False
    assert has_permission(user_factory(codes={"*"}), "anything:go") is True
    assert has_permission(user_factory(codes=set()), "agent:read") is False
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_authorization.py -k has_permission_rules -v`
Expected: FAIL（ImportError）。

- [ ] **Step 3: 实现 `permissions.py` 与 `require_permission`**

- `permissions.py` 定义 `PERMISSION_DEFS`（按 3.3，名称使用中文，如 `("agent:create", "创建 Agent", "创建 Agent")`）、`ALL_PERMISSION_CODES`、`BUSINESS_PERMISSION_CODES`、`has_permission`。
- `deps.py` 定义 `require_permission(code: str)`；内部依赖 `get_current_user`，不满足抛 `BizException(403, "无权限执行此操作")`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_rbac_authorization.py -k has_permission_rules -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/core/permissions.py src/core/deps.py test/test_rbac_authorization.py
git commit -m "rbac: 新增权限匹配函数与require_permission依赖"
```

### Task 2: 403 契约测试

**Files:**
- Test: `test/test_rbac_authorization.py`
- Modify: `src/core/exceptions.py`（若尚未完成 401/403 状态码映射）

**Interfaces:**
- Consumes: `require_permission`、`test/conftest.py` 测试夹具（`client`、`agent_reader_headers` 等）
- Produces: 403 HTTP 契约

- [ ] **Step 1: 写失败测试（AC-6、AC-7）**

```python
@pytest.mark.asyncio
async def test_read_only_user_forbidden_on_create(client, agent_reader_headers):
    res = await client.post("/api/v1/agents", json={"name": "a", "type": "conversation"}, headers=agent_reader_headers)
    assert res.status_code == 403
    assert res.json() == {"code": 403, "message": "无权限执行此操作", "data": None}

    ok = await client.get("/api/v1/agents", headers=agent_reader_headers)
    assert ok.status_code == 200
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_authorization.py -k read_only_user_forbidden -v`
Expected: FAIL（当前接口未挂载权限依赖）。

- [ ] **Step 3: 确认异常处理器映射**

`src/core/exceptions.py`：`code==403` → HTTP 403（`auth-plan.md` Task 1 已完成）。

- [ ] **Step 4: 在 Agent 路由挂载依赖后运行通过**

Run: `pytest test/test_rbac_authorization.py -k read_only_user_forbidden -v`
Expected: 在 `agent-plan.md` Task 1 完成后 PASS。

- [ ] **Step 5: Commit**

```bash
git add test/test_rbac_authorization.py
git commit -m "test: 补充403授权契约用例"
```

### Task 3: 通配符与超级管理员放行测试

**Files:**
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission`、测试数据构造（权限码可创建 `agent:*`）
- Produces: AC-8、AC-9 用例

- [ ] **Step 1: 写测试（AC-8、AC-9）**

```python
@pytest.mark.asyncio
async def test_wildcard_permission_allows_matching_resource(client, agent_wildcard_headers):
    # 测试角色拥有 agent:*；POST /agents/{id}/publish 放行；POST /users 仍 403
    ...

@pytest.mark.asyncio
async def test_superuser_without_permissions_allowed(client, superuser_headers):
    res = await client.get("/api/v1/agents", headers=superuser_headers)
    assert res.status_code == 200
```

- [ ] **Step 2: 运行测试确认状态**

Run: `pytest test/test_rbac_authorization.py -k "wildcard or superuser" -v`
Expected: 依赖各模块路由接入后 PASS；PASS 后提交。

- [ ] **Step 3: Commit**

```bash
git add test/test_rbac_authorization.py
git commit -m "test: 补充通配符与超级管理员授权用例"
```

### Task 4: 72 接口权限覆盖核对（AC-10）

**Files:**
- Test: `test/test_rbac_authorization.py`
- Create/Modify: `test/conftest.py`（测试夹具，见 `test-plan.md`）

**Interfaces:**
- Consumes: `from src.main import app`、`app.routes`（测试 app 使用模块级 app，覆盖依赖；不重新调用 `create_app()`）
- Produces: `EXPECTED_ROUTE_PERMISSION: dict[tuple[str, str], str]`（72 项）与遍历断言

- [ ] **Step 1: 写测试**

```python
LOGIN_ONLY = {("GET", "/api/v1/auth/me"), ("GET", "/api/v1/users/me")}

EXPECTED_ROUTE_PERMISSION: dict[tuple[str, str], str] = {
    ("GET", "/api/v1/users/search"): "user:read",
    # ... 共 72 项，逐条对应 PRD 6.2.1
}

def test_all_protected_routes_have_permission_mapping(app):
    actual = { ... }  # 遍历 app.routes，收集 /api/v1 下不属于公开白名单/LOGIN_ONLY 的路由
    assert actual == EXPECTED_ROUTE_PERMISSION

@pytest.mark.asyncio
async def test_no_permission_user_gets_403_on_every_protected_route(client, no_permission_headers):
    for (method, path), _ in EXPECTED_ROUTE_PERMISSION.items():
        assert (method, path) not in LOGIN_ONLY
        res = await client.request(method, path.replace("{user_id}", "1")..., headers=no_permission_headers)
        assert res.status_code == 403

@pytest.mark.asyncio
async def test_no_token_gets_401_on_protected_and_login_only_route(client):
    for (method, path) in list(EXPECTED_ROUTE_PERMISSION) + list(LOGIN_ONLY):
        res = await client.request(method, path.replace("{user_id}", "1")..., headers={})
        assert res.status_code == 401
```

- [ ] **Step 2: 运行测试确认覆盖缺口**

Run: `pytest test/test_rbac_authorization.py -k "route_permission_mapping or no_permission_user" -v`
Expected: FAIL，列出尚未挂载权限依赖的接口。

- [ ] **Step 3: 逐模块补齐路由依赖**

按 `user-plan.md`、`role-plan.md`、`permission-plan.md`、`provider-plan.md`、`model-plan.md`、`prompt-plan.md`、`knowledge-plan.md`、`tool-plan.md`、`agent-plan.md` 完成挂载；`GET /users/me` 加入白名单映射集合（仅登录）。

- [ ] **Step 4: 运行测试确认全部通过**

Run: `pytest test/test_rbac_authorization.py -k "route_permission_mapping or no_permission_user" -v`
Expected: PASS，72 项全部覆盖。

- [ ] **Step 5: Commit**

```bash
git add test/test_rbac_authorization.py
git commit -m "test: 核对72个受保护接口权限映射"
```

### Task 5: 403 前端提示验证（实现归属 `frontend-permission-plan.md` Task 3、Task 6）

本任务不单独改动或提交文件：`Forbidden.tsx` 由 `frontend-permission-plan.md` Task 3 创建，`api/client.ts` 的 403/401 处理由该计划 Task 6 实现。本任务只做验证：

- Consumes: HTTP 403 响应体 `{code:403, message:"无权限执行此操作"}`
- Produces: 验证结论（403 不跳转登录并提示“无权限执行此操作”）

- [ ] **Step 1: 前端 403 处理验证（人工/构建验证）**

Run: `cd app && npm run build && npm run lint`
Expected: PASS；并按 `frontend-permission-plan.md` 人工清单核对 403 不跳转、不清理 token。

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-6、AC-7 | Task 2 + 对应模块计划 |
| AC-8、AC-9 | Task 3 |
| AC-10 | Task 4 |
| AC-15 | Task 5 |
| AC-19、AC-20 | 前端计划与对应模块计划 |
