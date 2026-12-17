# 角色管理模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为角色管理后端接口挂载统一权限校验（`role:*`），验证删除角色时 `user_roles` 与 `role_permissions` 关联已清理（实现见 `database-plan.md` Task 2），并按权限控制前端角色管理页的创建/编辑/删除/分配权限按钮。

**Architecture:** 后端 `src/modules/role/api.py` 的 7 个接口通过 `Depends(require_permission("role:*"))` 接入；删除角色关联清理实现与测试统一归属 `database-plan.md` Task 2（`RoleService.delete_role` 显式删除两张关联表 + SQLite 外键开启），本模块只做验证；前端 `app/src/pages/system/Roles.tsx` 用 `useAuth().hasPermission` 控制按钮，分配权限弹窗需 `role:assign && permission:read`。

**Tech Stack:** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、React 19 + TypeScript、pytest + pytest-asyncio。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（6.2.1 角色表、6.4.1、6.4.2、FR-3.5、AC-10、AC-21）

## Global Constraints

- 权限码：`role:read`、`role:create`、`role:update`、`role:delete`、`role:assign`。
- 无权限返回 HTTP 403 统一契约；未认证返回 HTTP 401 统一契约。
- 删除角色必须清理 `user_roles`、`role_permissions`（SQLite 默认不级联，FR-3.5）。
- 不改变既有角色 CRUD/分配权限的业务语义与响应结构。
- 不做数据级权限（如“不能删除默认角色”不在本期需求内）。

## Review Focus

- 仅具备 `role:read` 的用户调用 `POST /roles`、`PUT /roles/{id}`、`DELETE /roles/{id}`、`PUT /roles/{id}/permissions`：期望 403，查询 200。
- 删除仍被用户绑定且拥有权限的角色：期望 `user_roles` 与 `role_permissions` 无残留、角色记录被删除（AC-21 角色侧）。
- 具备 `role:assign` 但无 `permission:read` 的前端用户：期望“分配权限”按钮不显示（AC-19 同类）。
- 分配权限时引用不存在的权限 ID：保持现有业务错误（HTTP 200 + 业务码）。
- 角色编码 `code` 唯一冲突：保持现有数据库/业务错误行为。

---

## 1. 架构设计

### 1.1 后端接口与权限映射

| 方法 | 路径（前缀 `/api/v1`） | 权限码 |
|------|----------------------|--------|
| GET | `/roles/search` | `role:read` |
| POST | `/roles` | `role:create` |
| GET | `/roles/{role_id}` | `role:read` |
| GET | `/roles/` | `role:read` |
| PUT | `/roles/{role_id}` | `role:update` |
| DELETE | `/roles/{role_id}` | `role:delete` |
| PUT | `/roles/{role_id}/permissions` | `role:assign` |

- 路由顺序保持 `/search` 在 `/{role_id}` 之前（现有顺序已满足）。
- 删除角色关联清理：`delete_role(role_id: int) -> None` 在同一会话内先删除 `user_roles`、`role_permissions` 中该角色关联再删除 `roles` 记录（实现与测试归属 `database-plan.md` Task 2）。

### 1.2 前端页面与服务

- 页面：`app/src/pages/system/Roles.tsx`（路由 `/system/roles`，需 `role:read`）。
- 服务：`Roles.tsx` 按 `USE_MOCK` 直接使用 `apiSystemService`（`app/src/services/api/system.ts`）或 `mockSystemService`（`app/src/services/mock/system.ts`）；沿用现有方法名（`searchRoles/createRole/updateRole/deleteRole/assignRolePermissions/getPermissions` 等）。
- 权限上下文：`useAuth()`。

## 2. UI 设计

### 2.1 页面与原型

- 原型文件：`docs/ui/v9_system.html`（角色管理视图）。
- 视觉规范：沿用现有 `docs/ui/v9_system.html` 蓝色系样式体系（见 `ui-prototype-plan.md`；`ChenguangAgentDesign.md` 仅作辅助参考）。

### 2.2 页面结构

| 区域 | 内容 | 权限 |
|------|------|------|
| 页头 | 标题“角色管理”、搜索框、按钮“创建角色” | 创建 `role:create` |
| 表格 | 角色名称、编码、描述、权限数量、操作 | 页面 `role:read` |
| 行操作 | “编辑”、“分配权限”、“删除” | 编辑 `role:update`；分配权限 `role:assign && permission:read`；删除 `role:delete` |
| 创建/编辑弹窗 | 角色编码、名称、描述 | 提交 `POST /roles` 或 `PUT /roles/{id}` |
| 分配权限弹窗 | 加载权限列表（依赖 `GET /permissions/`），按资源分组复选，显示已选计数 | 保存 `PUT /roles/{id}/permissions` |
| 删除确认弹窗 | 红色确认“删除” | `DELETE /roles/{id}` |

- 按钮无权限时不渲染；弹窗打开时处理加载/失败态；成功 Toast 并刷新列表。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class Role {
      +int id
      +str code
      +str name
      +str description
      +list~Permission~ permissions
    }
    class User {
      +int id
      +str username
    }
    class Permission {
      +int id
      +str code
      +str name
      +str description
    }
    Role "N" -- "N" Permission : role_permissions
    Role "N" -- "N" User : user_roles
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : has
    ROLES ||--o{ USER_ROLES : has
    USERS ||--o{ USER_ROLES : has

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
    }
    ROLE_PERMISSIONS {
      BIGINT role_id PK,FK
      BIGINT permission_id PK,FK
    }
    USER_ROLES {
      BIGINT user_id PK,FK
      BIGINT role_id PK,FK
    }
    USERS {
      BIGINT id PK
      VARCHAR(50) username UK
    }
```

### 3.3 表字段与关联清理

| 表 | 字段 | 说明 |
|----|------|------|
| `roles` | `id` PK；`code` UK `VARCHAR(100)`；`name` `VARCHAR(100)`；`description` `VARCHAR(200)` NULL；`created_at`、`updated_at` | 无结构变更 |
| `role_permissions` | `role_id` FK→`roles.id` CASCADE；`permission_id` FK→`permissions.id` CASCADE；复合 PK | 删除角色/权限时清理 |
| `user_roles` | `user_id` FK→`users.id` CASCADE；`role_id` FK→`roles.id` CASCADE；复合 PK | 删除角色/用户时清理 |

- 关系加载：`Role.permissions` 为 `lazy="selectin"`。
- 删除策略：`src/infra/database.py` 开启 SQLite `PRAGMA foreign_keys=ON` + `RoleService.delete_role` 显式删除关联（双保险）；该实现与测试统一归属 `database-plan.md` Task 2。

## 4. 任务分解

### Task 1: 角色接口挂载权限依赖

> 删除角色时的 `user_roles` / `role_permissions` 关联清理由 `database-plan.md` Task 2 统一实现与测试（唯一归属），本任务不重复修改 `role/service.py`。

**Files:**
- Modify: `src/modules/role/api.py`
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission(code: str)`
- Produces: 上述 7 个路由的权限依赖

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_role_read_only_cannot_mutate(client, role_reader_headers):
    assert (await client.post("/api/v1/roles", json={"code": "x", "name": "X"}, headers=role_reader_headers)).status_code == 403
    assert (await client.delete("/api/v1/roles/1", headers=role_reader_headers)).status_code == 403
    assert (await client.get("/api/v1/roles/", headers=role_reader_headers)).status_code == 200
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_authorization.py -k role_read_only -v`
Expected: FAIL。

- [ ] **Step 3: 实现**

按 1.1 在角色 API 路由上挂载 `require_permission(...)` 依赖；不改 Service 删除逻辑（见 `database-plan.md` Task 2）。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_rbac_authorization.py -k "role_read_only or delete_role_cleans" -v`
Expected: `role_read_only` PASS；`delete_role_cleans` 依赖 `database-plan.md` Task 2 完成后 PASS。

- [ ] **Step 5: Commit**

```bash
git add src/modules/role/api.py test/test_rbac_authorization.py
git commit -m "rbac: 角色管理接口挂载权限校验"
```

### Task 2: 角色管理页按钮权限控制

**Files:**
- Modify: `app/src/pages/system/Roles.tsx`

**Interfaces:**
- Consumes: `useAuth().hasPermission`
- Produces: 创建 `role:create`；编辑 `role:update`；删除 `role:delete`；分配权限 `role:assign && permission:read`

- [ ] **Step 1: 接入条件渲染**

按 2.2 使用 `hasPermission` 包裹按钮；分配权限弹窗打开时才请求权限列表。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/pages/system/Roles.tsx
git commit -m "frontend: 角色管理页按权限显示操作按钮"
```

### Task 3: 原型同步（与 `ui-prototype-plan.md` Task 2 合并执行）

**Files:**
- Modify: `docs/ui/v9_system.html`

- [ ] **Step 1: 更新角色管理视图**

补充创建/编辑/删除/分配权限按钮的权限演示与分配权限弹窗分组复选。

- [ ] **Step 2: 人工验收并提交**

Run: 浏览器打开 `docs/ui/v9_system.html` 切换角色
Expected: `operator` 视图下无创建/编辑/删除/分配权限按钮（operator 仅有 `role:read`）。

```bash
git add docs/ui/v9_system.html
git commit -m "docs(ui): 角色管理原型补充权限演示"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-10 | Task 1 |
| AC-11 | `test-plan.md` Task 6（`test/test_rbac_regression.py`）角色回归 |
| AC-13、AC-19 | Task 2、Task 3 |
| AC-21 | `database-plan.md` Task 2（角色删除关联清理唯一实现） |
