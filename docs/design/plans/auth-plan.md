# 认证模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 补全平台认证闭环：除白名单外全部接口统一校验登录态，认证失败返回统一 HTTP 401 契约，新增 `GET /api/v1/auth/me` 返回当前用户、角色与权限码，并清理日志中的敏感信息。

**Architecture:** 认证依赖位于 `src/core/deps.py`（`get_current_user`），异常契约位于 `src/core/exceptions.py`；登录逻辑在 `src/modules/auth/service.py`，当前用户接口在 `src/modules/auth/api.py`；验证码在 `src/modules/captcha/`（Redis/fakeredis，5 分钟）。前端登录页与 `apiClient` 按 401 契约清理登录态并跳转 `/login`。

**Tech Stack:** FastAPI、PyJWT（HS256，30 分钟）、bcrypt、fakeredis/Redis、Pydantic v2、React 19 + TypeScript。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（FR-1、7.1、7.3、8 节、AC-1～AC-5、AC-14、AC-22）

## Global Constraints

- 公开白名单：`GET /health`、`GET /api/v1/captcha`、`POST /api/v1/captcha`、`POST /api/v1/auth/login`；框架文档 `/docs`、`/redoc`、`/openapi.json` 保持现状。
- 认证失败（token 缺失、格式错误、签名非法、过期、用户不存在、用户禁用）统一返回 HTTP 401 + `{"code": 401, "message": "未登录或 token 已过期", "data": None}`；缺少 Authorization 头不得返回 FastAPI 默认 `{"detail": ...}`。
- 仅需登录、不校验权限码：`GET /api/v1/auth/me`、`GET /api/v1/users/me`。
- JWT 保持 HS256、30 分钟有效期、`sub` 为字符串用户 ID；不实现 refresh token、服务端登出、token 黑名单。
- 日志不得输出完整 token、密码、验证码明文（覆盖 `deps.py`、`auth/service.py`、`utils/jwt_utils.py`、`captcha/service.py`）。
- 响应结构保持 `{code, message, data}`。

## Review Focus

- 请求完全不带 `Authorization` 头访问受保护接口：期望 HTTP 401 且 body 为统一契约，而非 `{"detail": "Not authenticated"}`。
- `Authorization: Bearer <过期/伪造 token>`、`sub` 非数字、用户被删除、用户 `is_active=False`：期望全部 HTTP 401 且信息一致。
- 禁用用户持有效 token 调用 `/auth/me`：期望 HTTP 401，而非返回用户信息。
- 超级管理员 `/auth/me`：`permissions` 返回其实际绑定权限码列表（可为空），不展开通配符。
- 登录成功响应不含验证码、密码或 token 明文日志。

---

## 1. 架构设计

### 1.1 认证链路

```
POST /api/v1/auth/login
  → CaptchaService.verify_captcha (Redis captcha:{key}, 5min)
  → UserRepository.get_by_username
  → User.is_active 校验
  → verify_password (bcrypt)
  → 更新 users.last_login
  → encode_jwt({"sub": str(user.id), "username", "email"})  30min HS256
  → TokenResponse{access_token, token_type="bearer"}

受保护请求
  → Authorization: Bearer <token>
  → deps.get_current_user
      → verify_jwt → int(payload["sub"]) → db.get(User, user_id)
      → 用户存在且 is_active
  → require_permission(code)（见 authorization-plan.md）
```

### 1.2 关键改动决策

- `src/utils/jwt_utils.py`：移除 `encode_jwt` 中 `print(payload)` 与 `print(token)`；保留 `verify_jwt`。
- `src/core/deps.py`：`get_current_user` 改用 `HTTPBearer(auto_error=False)`（或手动读取 `Request.headers["Authorization"]`）获取凭证，缺凭证/格式错直接抛 `BizException(401, "未登录或 token 已过期")`；删除 token 打印；用户不存在/禁用统一抛同一 401 文案。
- `src/core/exceptions.py`：`biz_exception_handler` 按 `exc.code` 映射 HTTP 状态码：401→401、403→403、其它→200；补充 `HTTPException` 处理器，对 FastAPI 自身抛出的 401/403 规范化为统一响应体。
- `src/modules/auth/schema.py` 新增 `RoleBrief(id, code, name)`、`CurrentUserRead(id, username, email, is_active, is_superuser, roles: list[RoleBrief], permissions: list[str])`。
- `src/modules/auth/api.py` 新增 `GET /auth/me`（`response_model=ResponseSchema[CurrentUserRead]`），仅依赖 `get_current_user`；权限码取用户所有角色权限并集、去重；超级管理员同样返回实际绑定列表。
- `src/modules/auth/service.py` 移除 `logger.info(f"生成token: {token}")`。
- `src/modules/captcha/service.py` 移除 `stored_code`、`captcha.code` 明文 `print`。

### 1.3 前端对接

- `app/src/services/api/client.ts`：HTTP 401 时清 `access_token`、`localStorage.user`、重置内存权限状态并跳 `/login`；HTTP 403 不清 token 不跳转，抛出“无权限执行此操作”。
- `app/src/services/api/auth.ts`：新增 `getCurrentUser(): Promise<CurrentUser>` 调用 `GET /auth/me`（带 Bearer token）；`logout()` 清除 token 与 `user`。
- `app/src/services/mock/auth.ts`：`getCurrentUser()` 返回 `is_superuser: true`、`roles: [{id:1, code:"admin", name:"管理员"}]`、51 个新权限码；`login` 写入的 `localStorage.user` 补齐 `is_superuser: true`。
- `app/src/contexts/AuthContext.tsx`（见 `frontend-permission-plan.md`）：`AuthProvider` 置于 `BrowserRouter` 内并包裹整个 `Routes`，因此 `AuthGuard`、`PermissionGuard` 均可调用 `useAuth()`；登录后与刷新时调用 `getCurrentUser()`，401 清理并跳转；`Login.tsx` 登录成功后调用 `useAuth().reload()` 再 `navigate('/')`。

## 2. UI 设计

### 2.1 页面与原型

| 页面 | 路由 | 原型文件 | 认证交互 |
|------|------|---------|---------|
| 登录页 | `/login` | `docs/ui/v0_login.html`（新增，见 `ui-prototype-plan.md` Task 0；现有组件 `app/src/pages/Login.tsx`） | 验证码 + 用户名 + 密码；登录成功跳 `/` |
| 个人中心 | `/profile` | 暂无独立原型，沿用 `docs/ui/v1_dashboard.html` 的布局与样式 | 仅需登录 |
| 403 无权限页 | — | `docs/ui/v10_forbidden.html`（见 `ui-prototype-plan.md` Task 1） | 见 `frontend-permission-plan.md` |

### 2.2 登录页交互（静态原型交付约定）

- 表单字段：用户名、密码、验证码输入框 + 验证码图片（点击刷新 `GET /captcha`）。
- 错误态：验证码错误/用户不存在/密码错误/账号禁用以业务错误文案展示（HTTP 200 + 业务码）。
- 加载态：登录按钮禁用并显示“登录中...”。
- token 失效：任意页面接口返回 401 → 清理本地登录态 → 跳转 `/login`。
- 原型使用纯 HTML + CSS + 原生 JavaScript 模拟：输入校验、验证码刷新、错误提示条、跳转占位。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class User {
      +int id
      +str username
      +str email
      +str hashed_password
      +bool is_active
      +bool is_superuser
      +datetime last_login
      +list~Role~ roles
    }
    class Role {
      +int id
      +str code
      +str name
      +str description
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
      VARCHAR(100) email UK
      VARCHAR(255) hashed_password
      BOOL is_active
      BOOL is_superuser
      DATETIME last_login
      DATETIME created_at
      DATETIME updated_at
    }
    ROLES {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
      VARCHAR(200) description
      DATETIME created_at
      DATETIME updated_at
    }
    PERMISSIONS {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
      VARCHAR(200) description
      DATETIME created_at
      DATETIME updated_at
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

### 3.3 认证数据规则

- 表结构无变更；`last_login` 登录成功后更新为当前时间。
- 密码仅存 bcrypt 哈希（`users.hashed_password`），任何接口/日志不返回或打印明文。
- `/auth/me` 权限计算：`sorted({p.code for r in user.roles for p in r.permissions})`；`User.roles`、`Role.permissions` 均为 `selectin` 立即加载，无额外缓存。
- 验证码键：`captcha:<uuid>`，TTL 5 分钟，校验后删除（现状保留）。

## 4. 任务分解

### Task 1: 统一 401 契约与缺失 Authorization 头处理

**Files:**
- Modify: `src/core/deps.py`
- Modify: `src/core/exceptions.py`
- Test: `test/test_rbac_auth.py`

**Interfaces:**
- Consumes: `verify_jwt(token: str) -> dict`、`get_db`
- Produces: `get_current_user(...) -> User`；401 响应 `{"code":401,"message":"未登录或 token 已过期","data":null}`（HTTP 401）

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_protected_without_token_returns_401_contract(client):
    # 使用已挂载 get_current_user 的 /users/me 验证 401 契约；全部业务接口的 401 覆盖见 authorization-plan.md
    res = await client.get("/api/v1/users/me")
    assert res.status_code == 401
    assert res.json() == {"code": 401, "message": "未登录或 token 已过期", "data": None}

@pytest.mark.asyncio
async def test_expired_or_forged_token_returns_401(client):
    res = await client.get("/api/v1/users/me", headers={"Authorization": "Bearer bad"})
    assert res.status_code == 401
    assert res.json()["code"] == 401

@pytest.mark.asyncio
async def test_inactive_user_token_returns_401(client, inactive_user):
    token = encode_jwt({"sub": str(inactive_user.id)})
    res = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401
    assert res.json()["code"] == 401
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_auth.py -k "without_token or expired_or_forged or inactive" -v`
Expected: FAIL（当前缺少 Authorization 头由 `OAuth2PasswordBearer` 返回 HTTP 401 + `{"detail":"Not authenticated"}`，不符合统一契约；过期/伪造 token 与禁用用户返回 HTTP 200 + 业务码 401）。

- [ ] **Step 3: 实现契约**

- `deps.py` 用 `HTTPBearer(auto_error=False)` 读取凭证，缺失或解析失败直接抛 `BizException(401, "未登录或 token 已过期")`；`verify_jwt`/`int(sub)`/查询用户失败、用户不存在、`is_active=False` 均抛同一异常。
- `exceptions.py` 的 `biz_exception_handler` 将 `code==401` 映射为 HTTP 401、`code==403` 为 HTTP 403，其余保持 HTTP 200；新增 `HTTPException` 处理器对 401/403 输出统一体。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_rbac_auth.py -k "without_token or expired_or_forged or inactive" -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/core/deps.py src/core/exceptions.py test/test_rbac_auth.py
git commit -m "rbac: 统一401认证响应契约"
```

### Task 2: 新增 `GET /api/v1/auth/me`

**Files:**
- Modify: `src/modules/auth/schema.py`
- Modify: `src/modules/auth/api.py`
- Modify: `src/modules/auth/service.py`
- Test: `test/test_rbac_auth.py`

**Interfaces:**
- Consumes: `get_current_user`（返回 `User`，已加载 `roles`、`permissions`）
- Produces: `GET /api/v1/auth/me` 响应 `ResponseSchema[CurrentUserRead]`；`CurrentUserRead{id, username, email, is_active, is_superuser, roles: list[RoleBrief], permissions: list[str]}`；`AuthService.get_current_user_info(user: User) -> CurrentUserRead`

- [ ] **Step 1: 写失败测试（登录后调用 /auth/me，AC-5）**

```python
@pytest.mark.asyncio
async def test_login_then_me_returns_roles_and_permissions(client, admin_user, redis_client):
    await redis_client.set("captcha:test-key", "ABCD", ex=300)
    login = await client.post("/api/v1/auth/login", json={
        "username": "admin", "password": "123456",
        "captcha_key": "test-key", "captcha_code": "ABCD",
    })
    token = login.json()["data"]["access_token"]
    res = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    data = res.json()["data"]
    assert data["username"] == "admin"
    assert data["is_superuser"] is True
    assert data["roles"][0]["code"] == "admin"
    assert "user:read" in data["permissions"]
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_auth.py -k login_then_me -v`
Expected: FAIL（404）。

- [ ] **Step 3: 实现接口与 DTO**

- `schema.py` 定义 `RoleBrief`、`CurrentUserRead`。
- `service.py` 新增 `get_current_user_info(user)`：收集角色与去重排序后的权限码；登录日志仅记录 `user.id`/`username`，不记录 token。
- `api.py` 新增 `@router.get("/me")`，依赖 `get_current_user`，返回 `ResponseSchema(data=...)`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_rbac_auth.py -k login_then_me -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/modules/auth/schema.py src/modules/auth/api.py src/modules/auth/service.py test/test_rbac_auth.py
git commit -m "auth: 新增auth/me返回当前用户角色与权限"
```

### Task 3: 白名单与 `/users/me` 兼容

**Files:**
- Modify: `src/modules/user/api.py`（仅确认 `/users/me` 依赖）
- Test: `test/test_rbac_auth.py`

**Interfaces:**
- Consumes: `get_current_user`
- Produces: 白名单路由无需 token；`/users/me` 仅需登录

- [ ] **Step 1: 写测试（AC-4）**

```python
@pytest.mark.asyncio
async def test_public_whitelist_no_token(client):
    assert (await client.get("/health")).status_code == 200
    assert (await client.get("/api/v1/captcha")).status_code == 200
    assert (await client.get("/docs")).status_code == 200

@pytest.mark.asyncio
async def test_users_me_requires_login_only(client, user_token):
    ok = await client.get("/api/v1/users/me", headers=user_token)
    no = await client.get("/api/v1/users/me")
    assert ok.status_code == 200 and no.status_code == 401
```

- [ ] **Step 2: 运行测试确认基线符合预期**

Run: `pytest test/test_rbac_auth.py -k "whitelist or users_me" -v`
Expected: PASS（`/users/me` 已使用 `get_current_user`）。

- [ ] **Step 3: Commit**

```bash
git add test/test_rbac_auth.py
git commit -m "test: 补充认证白名单与users/me用例"
```

### Task 4: 日志脱敏（AC-22）

**Files:**
- Modify: `src/utils/jwt_utils.py`
- Modify: `src/modules/auth/service.py`
- Modify: `src/modules/captcha/service.py`
- Modify: `src/core/deps.py`
- Test: `test/test_rbac_auth.py`

**Interfaces:**
- Consumes: 无
- Produces: 登录/校验/验证码流程日志不包含 token、密码、验证码明文

- [ ] **Step 1: 写测试（同时捕获 loguru sink 与 stdout/stderr，并实际走登录/验证码/token 校验流程）**

```python
@pytest.mark.asyncio
async def test_no_sensitive_plaintext_in_logs(client, redis_client, admin_user, capsys, monkeypatch):
    # 挂载临时 loguru sink 收集日志；预置 captcha:test-key=SECRETCODE
    # 1) POST /auth/login（含密码 123456 与验证码 SECRETCODE）→ 取 token、记录密码/验证码/token
    # 2) GET /users/me 携带该 token 触发 verify_jwt/get_current_user
    # 3) 验证码生成：monkeypatch 生成函数固定返回 "ZXCV"（或 create_captcha 后从 redis 读取 captcha:{key} 的值作为断言目标），
    #    调用 create_captcha 并对该明文执行 verify_captcha
    captured = capsys.readouterr()
    logs = sink_messages + captured.out + captured.err
    for secret in (token, "123456", "SECRETCODE", generated_code):
        assert secret not in "\n".join(logs)
```

- 说明：`CaptchaService.create_captcha()` 正常只返回 `key`/`image`，测试中通过 monkeypatch 生成函数固定验证码，或直接读取 fakeredis 中 `captcha:{key}` 的值作为 `generated_code`。

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_auth.py -k sensitive_plaintext -v`
Expected: FAIL（`jwt_utils.py`、`captcha/service.py` 的 `print` 写入 stdout，`auth/service.py` 的 `logger.info` 经 loguru sink 输出明文）。

- [ ] **Step 3: 移除明文输出**

- `jwt_utils.py` 删除 `print(f"准备encode payload ...")`、`print(f"生成完成的token: {token}")`。
- `auth/service.py` 删除 `logger.info(f"生成token: {token}")`，可改为 `logger.info("用户登录成功 id={} username={}", user.id, user.username)`。
- `captcha/service.py` 删除 `print(stored_code)`、`print(captcha.code)`。
- `deps.py` 删除 `print(f"前端传递的token: {token}")`、失败时的 token 打印。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_rbac_auth.py -k sensitive_plaintext -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/utils/jwt_utils.py src/modules/auth/service.py src/modules/captcha/service.py src/core/deps.py test/test_rbac_auth.py
git commit -m "auth: 清理token与验证码明文日志"
```

### Task 5: 前端登录态与 `/auth/me` 对接（实现归属 `frontend-permission-plan.md`）

本任务不单独改动或提交文件，避免与 `frontend-permission-plan.md` 重复归属：
- `frontend-permission-plan.md` Task 1 创建 `app/src/services/types/auth.ts`（`CurrentUser`、`RoleBrief`）与 `app/src/constants/permissions.ts`。
- `frontend-permission-plan.md` Task 2 创建 `app/src/contexts/AuthContext.tsx`，修改 `app/src/components/AuthGuard.tsx`、`app/src/services/auth.ts`、`api/auth.ts`、`mock/auth.ts` 与 `app/src/pages/Login.tsx`（登录成功后 `reload()` 并 `navigate('/')`）。
- `frontend-permission-plan.md` Task 6 负责 `app/src/services/api/client.ts` 的 401（清 `access_token`、`localStorage.user`，派发 `auth:expired`，跳 `/login`）与 403（抛“无权限执行此操作”，不跳转）。
- 本任务验收：`cd app && npm run build && npm run lint` 通过，且按 `frontend-permission-plan.md` AC-14/AC-15 手工清单核对。

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-1、AC-2、AC-3 | Task 1 |
| AC-4 | Task 3 |
| AC-5 | Task 2 |
| AC-14、AC-15 | `frontend-permission-plan.md` Task 2、Task 6（本计划 Task 5 为对接约定） |
| AC-22 | Task 4 |
| AC-18 | `test-plan.md`（修复 `test_my_token`、跳过 `test_file_uploader`） |
