# 用户管理模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为用户管理后端接口挂载统一权限校验（`user:*`），保持 `/users/me` 仅需登录，并按权限控制前端用户管理页的创建/删除/分配角色按钮。

**Architecture:** 后端 `src/modules/user/api.py` 的 7 个受保护接口通过 `Depends(require_permission("user:*"))` 接入（`/users/me` 保留 `get_current_user`）；Service/Repository 层不变；前端 `app/src/pages/system/Users.tsx` 使用 `useAuth().hasPermission` 控制按钮，分配角色入口需同时具备 `user:assign`、`role:read`、`user:read`。

**Tech Stack:** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、React 19 + TypeScript、pytest + pytest-asyncio。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（6.2.1 用户表、6.4.1、6.4.2、FR-2.1、AC-6、AC-10、AC-19）

## Global Constraints

- 权限码：`user:read`、`user:create`、`user:update`（预留，无接口）、`user:delete`、`user:assign`。
- `/api/v1/users/me` 仅需登录（`get_current_user`），不受权限码限制。
- 无权限返回 HTTP 403 统一契约；未认证返回 HTTP 401 统一契约。
- 本模块不新增“更新用户”接口，不新增用户信息/密码修改接口。
- V2 无表结构变更；`users` 与 `user_roles` 结构保持现状。
- 不做数据级权限（不限制只能删除自己等）。

## Review Focus

- 仅具备 `user:read` 的用户调用 `POST /users`、`DELETE /users/{id}`、`PUT /users/{id}/roles`：期望均 403，而查询类接口 200。
- 具备 `user:assign` 但无 `role:read` 的前端用户：期望看不到“分配角色”入口（AC-19）。
- 未携带 token 访问 `/users/me`：期望 401；携带有效 token 且无任何权限码：期望 200。
- 删除用户后其 `user_roles` 关联：期望清理（若开启 SQLite 外键，已有 CASCADE）。
- 超级管理员未绑定任何权限码仍可调用全部用户接口。

---

## 1. 架构设计

### 1.1 后端接口与权限映射

| 方法 | 路径（前缀 `/api/v1`） | 依赖 | 权限码 |
|------|----------------------|------|--------|
| POST | `/users` | `require_permission("user:create")` | `user:create` |
| GET | `/users/search` | `require_permission("user:read")` | `user:read` |
| GET | `/users/me` | `get_current_user` | 仅登录 |
| GET | `/users/{user_id}` | `require_permission("user:read")` | `user:read` |
| GET | `/users` | `require_permission("user:read")` | `user:read` |
| PUT | `/users/{user_id}/roles` | `require_permission("user:assign")` | `user:assign` |
| GET | `/users/{user_id}/roles` | `require_permission("user:read")` | `user:read` |
| DELETE | `/users/{user_id}` | `require_permission("user:delete")` | `user:delete` |

- 路由函数参数增加 `_: User = Depends(require_permission("..."))`（无需使用用户对象时用 `_` 命名，但保持 FastAPI 依赖执行）。
- 依赖挂载不影响 Service 层逻辑与响应模型（`UserRead`、`UserWithRolesRead`、`PageResult[UserRead]`）。
- 路由顺序保持 `/me`、`/search` 在 `/{user_id}` 之前（现有顺序已满足）。

### 1.2 前端页面与服务

- 页面：`app/src/pages/system/Users.tsx`（路由 `/system/users`，所需权限 `user:read`）。
- 服务：`Users.tsx`/`Roles.tsx`/`Permissions.tsx` 现有实现按 `USE_MOCK` 直接选择 `apiSystemService`（`app/src/services/api/system.ts`）或 `mockSystemService`（`app/src/services/mock/system.ts`）；本期沿用该方式，不强制改为 `services/system.ts` 统一入口。接口类型与后端 Schema 对应。
- 权限上下文：`useAuth()`（见 `frontend-permission-plan.md`）。

## 2. UI 设计

### 2.1 页面与原型

- 原型文件：`docs/ui/v9_system.html`（用户管理视图）。
- 视觉规范：沿用现有 `docs/ui/v9_system.html` 蓝色系样式体系（`--sidebar-dark:#0F172A`、`--accent:#2563EB`、`--main-bg:#F1F5F9`，见 `ui-prototype-plan.md`；`ChenguangAgentDesign.md` 仅作辅助参考）。

### 2.2 页面结构

| 区域 | 内容 | 权限 |
|------|------|------|
| 页头 | 标题“用户管理”、搜索框（用户名/邮箱）、按钮“创建用户” | 创建按钮 `user:create` |
| 表格 | 用户名、邮箱、状态（启用/禁用）、角色标签、最后登录、操作 | 页面 `user:read` |
| 行操作 | “分配角色”按钮、“删除”按钮 | 分配角色 `user:assign && role:read && user:read`；删除 `user:delete` |
| 创建用户弹窗 | 用户名、邮箱、密码，校验必填与邮箱格式，错误提示内联 | 提交调用 `POST /users` |
| 分配角色弹窗 | 加载角色列表（依赖 `GET /roles/` 或 `/roles/search`）与用户详情；复选角色后保存 | 保存调用 `PUT /users/{id}/roles` |
| 删除确认弹窗 | 红色确认按钮“删除” | 调用 `DELETE /users/{id}` |

- 无权限按钮不渲染（非禁用）；页面无权限由路由守卫展示 403 页面。
- 交互：加载态禁用提交按钮；成功后 Toast 并刷新列表；失败展示后端 `message`。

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
    }
    User "N" -- "N" Role : user_roles
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : has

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
    }
    USER_ROLES {
      BIGINT user_id PK,FK
      BIGINT role_id PK,FK
    }
```

### 3.3 表字段与约束

| 表 | 字段 | 类型 | 约束/说明 |
|----|------|------|----------|
| `users` | `id` | BIGINT（SQLite INTEGER） | PK 自增 |
| | `username` | VARCHAR(50) | 唯一、索引、非空 |
| | `email` | VARCHAR(100) | 唯一、索引、非空 |
| | `hashed_password` | VARCHAR(255) | 非空，bcrypt 哈希 |
| | `is_active` | BOOL | 默认 true |
| | `is_superuser` | BOOL | 默认 false |
| | `last_login` | DATETIME | 可空 |
| | `created_at` / `updated_at` | DATETIME | 数据库默认 `now()` |
| `user_roles` | `user_id` | BIGINT | 复合 PK，FK→`users.id` CASCADE |
| | `role_id` | BIGINT | 复合 PK，FK→`roles.id` CASCADE |

- 关系：`User.roles` 通过 `user_roles` 多对多，`lazy="selectin"`。
- 本模块无 DDL 变更；创建/删除/分配角色沿用现有 Repository 逻辑。

## 4. 任务分解

### Task 1: 用户接口挂载权限依赖

**Files:**
- Modify: `src/modules/user/api.py`
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission(code: str)`、`get_current_user`
- Produces: 上述 8 个路由的依赖签名符合 1.1 映射

- [ ] **Step 1: 写失败测试（AC-6 风格）**

```python
@pytest.mark.asyncio
async def test_user_read_only_cannot_create_or_delete(client, user_reader_headers):
    create = await client.post("/api/v1/users", json={"username": "u1", "email": "u1@example.com", "password": "123456"}, headers=user_reader_headers)
    assert create.status_code == 403 and create.json()["code"] == 403
    delete = await client.delete("/api/v1/users/1", headers=user_reader_headers)
    assert delete.status_code == 403

@pytest.mark.asyncio
async def test_user_read_only_can_list_search_and_detail(client, user_reader_headers):
    assert (await client.get("/api/v1/users", headers=user_reader_headers)).status_code == 200
    assert (await client.get("/api/v1/users/search", headers=user_reader_headers)).status_code == 200
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_authorization.py -k user_read_only -v`
Expected: FAIL（受保护接口未校验权限）。

- [ ] **Step 3: 挂载依赖**

按 1.1 在 `create_user`、`list_search_results`、`get_user`、`list_users`、`user_assign_roles`、`get_user_roles_list`、`delete_user` 上添加 `Depends(require_permission(...))`；`get_current_user` 端点（`/users/me`）保持 `Depends(get_current_user)`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_rbac_authorization.py -k user_read_only -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/modules/user/api.py test/test_rbac_authorization.py
git commit -m "rbac: 用户管理接口挂载权限校验"
```

### Task 2: 用户管理页按钮权限控制

**Files:**
- Modify: `app/src/pages/system/Users.tsx`
- Modify: `app/src/services/api/system.ts`、`mock/system.ts`（如需补充返回类型）

**Interfaces:**
- Consumes: `useAuth().hasPermission`
- Produces: 创建按钮 `user:create`；删除按钮 `user:delete`；分配角色按钮 `user:assign && role:read && user:read`

- [ ] **Step 1: 接入权限判定**

- `const { hasPermission } = useAuth()`；用条件渲染包裹按钮（不渲染而非 disabled）。
- 分配角色按钮条件：`hasPermission(PERMISSIONS.USER_ASSIGN) && hasPermission(PERMISSIONS.ROLE_READ) && hasPermission(PERMISSIONS.USER_READ)`。
- 弹窗打开后才加载角色列表/用户详情；按钮隐藏时无需请求。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/pages/system/Users.tsx app/src/services/api/system.ts app/src/services/mock/system.ts
git commit -m "frontend: 用户管理页按权限显示操作按钮"
```

### Task 3: 原型同步

**Files:**
- Modify: `docs/ui/v9_system.html`（用户管理视图与按钮权限演示）

**Interfaces:**
- Consumes: PRD 6.4.2 用户管理行

- [ ] **Step 1: 更新原型**

按 2.2 在原型用户管理视图中加入创建/分配角色/删除按钮及演示用角色切换可见性（详见 `ui-prototype-plan.md` Task 2）。

- [ ] **Step 2: 人工验收**

Run: 浏览器打开 `docs/ui/v9_system.html` 切换 `no_permission` / `operator` / `admin`
Expected: 按钮显隐与权限一致。

- [ ] **Step 3: Commit**

```bash
git add docs/ui/v9_system.html
git commit -m "docs(ui): 用户管理原型补充按钮权限演示"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-6、AC-7 | Task 1 |
| AC-10 | Task 1 + `authorization-plan.md` Task 4 |
| AC-11 | `test-plan.md` Task 6（`test/test_rbac_regression.py`）用户管理回归 |
| AC-13 | Task 2、Task 3 |
| AC-19 | Task 2 |
