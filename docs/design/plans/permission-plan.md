# 权限管理模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为权限管理后端接口挂载统一权限校验（`permission:*`），增加权限码格式与唯一性校验，验证删除权限时 `role_permissions` 关联已清理（实现见 `database-plan.md` Task 2），并按权限控制前端权限管理页按钮。

**Architecture:** 后端 `src/modules/permission/api.py` 的 6 个接口通过 `Depends(require_permission("permission:*"))` 接入；`PermissionService` 在创建时校验 `code` 格式（`^[a-z]+:[a-z]+$` 或通配符 `*` / `<resource>:*`）与唯一性；删除时显式清理 `role_permissions` 的实现与测试统一归属 `database-plan.md` Task 2，本模块只做验证；前端 `app/src/pages/system/Permissions.tsx` 控制创建/编辑/删除按钮，Mock 权限目录同步 51 码。

**Tech Stack:** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、React 19 + TypeScript、pytest + pytest-asyncio。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（5.2、6.2.1 权限表、6.4.1、6.4.2、FR-3.5、AC-10、AC-21）

## Global Constraints

- 权限码：`permission:read`、`permission:create`、`permission:update`、`permission:delete`。
- 合法权限码：`^[a-z]+:[a-z]+$`；通配符 `*` 与 `^[a-z]+:\*$` 合法；非法格式返回业务错误（HTTP 200 + 业务码）。
- 权限码唯一：重复创建返回业务错误（现有唯一约束 + Service 检查）。
- 删除权限必须清理 `role_permissions`（FR-3.5）。
- 权限码由系统预置维护；对管理员自建的通配符/自定义权限码不拒绝创建。
- 不改变既有分页/搜索与响应结构。

## Review Focus

- 创建 `Agent:Create`（大写）、`agent_create`（下划线）、`agent:create:extra`（多余段）、空串：期望业务错误，不写入数据库。
- 创建 `*`、`agent:*`：期望成功；创建 `agent:*:x`、`a1:b`：期望失败。
- 更新权限：`PermissionUpdate` 仅含 `name`/`description`，不接收 `code`；更新接口只更新名称与描述，权限码不可修改。
- 删除被角色绑定的权限：`role_permissions` 无残留。
- 非超管仅有 `permission:read` 调用写接口：403。

---

## 1. 架构设计

### 1.1 后端接口与权限映射

| 方法 | 路径（前缀 `/api/v1`） | 权限码 |
|------|----------------------|--------|
| GET | `/permissions/search` | `permission:read` |
| GET | `/permissions/{permission_id}` | `permission:read` |
| GET | `/permissions/` | `permission:read` |
| POST | `/permissions` | `permission:create` |
| PUT | `/permissions/{permission_id}` | `permission:update` |
| DELETE | `/permissions/{permission_id}` | `permission:delete` |

### 1.2 权限码校验规则（仅规则说明，非实现代码）

**文件：`src/modules/permission/service.py`**

- 校验函数签名：`is_valid_permission_code(code: str) -> bool`；合法值域 = `*` ∪ 匹配 `^[a-z]+:\*$` ∪ 匹配 `^[a-z]+:[a-z]+$`（全小写字母，英文冒号）。
- 创建：`PermissionService.create_permission(data)` 先校验格式，非法抛 `BizException(code=ERR_PERM_CODE_INVALID, message="权限码格式非法，应为 资源:动作 格式")`；再校验 `get_by_code` 重复，重复抛 `BizException(code=30001, message="权限码已存在")`（保留现有码）。
- 错误码约定：`ERR_PERM_CODE_INVALID = 30002` 需在 `src/core/exceptions.py` 中按现有命名风格（参照 `ERR_PERM_NOT_FOUND = 40003`）新增常量；`30001` 为仓库现状既有的“权限码已存在”业务码（见 `src/modules/permission/service.py`），保持不变。两者均为业务异常，按 5.x 契约返回 HTTP 200 + 业务码。
- 更新：**本期 `code` 不可修改**（沿用现有 `PermissionUpdate` 仅含 `name`/`description`，前端编辑弹窗权限码输入框保持禁用）。PRD 5.2 第 7 条关于“创建/更新接口对 code 做格式校验”在本期中：创建接口校验格式与唯一性；更新接口不接收 `code`，因此不存在可被修改的非法 `code`。不新增 `code` 更新字段，也不做关联合并。
- 删除：`delete_permission(permission_id)` 先按 `permission_id` 删除 `role_permissions` 中关联行，再 `delete_by_id`（实现与测试归属 `database-plan.md` Task 2）。

### 1.3 前端页面与服务

- 页面：`app/src/pages/system/Permissions.tsx`（路由 `/system/permissions`，需 `permission:read`）。
- 服务：`Permissions.tsx` 按 `USE_MOCK` 直接使用 `apiSystemService`（`app/src/services/api/system.ts`）或 `mockSystemService`；真实 API 已支持通用 CRUD，无新增接口。
- Mock：`app/src/services/mock/data/system.ts` 权限列表可同步为 51 码（不作为权限判定来源）。

## 2. UI 设计

### 2.1 页面与原型

- 原型：`docs/ui/v9_system.html`（权限管理视图）。
- 视觉规范：沿用现有 `docs/ui/v9_system.html` 蓝色系样式体系（见 `ui-prototype-plan.md`；`ChenguangAgentDesign.md` 仅作辅助参考）。

### 2.2 页面结构

| 区域 | 内容 | 权限 |
|------|------|------|
| 页头 | 标题“权限管理”、搜索框、按钮“创建权限” | 创建 `permission:create` |
| 表格 | ID、权限码（等宽）、名称、描述、创建时间、操作 | 页面 `permission:read` |
| 行操作 | “编辑”、“删除” | 编辑 `permission:update`；删除 `permission:delete` |
| 创建/编辑弹窗 | 权限码（创建可填；编辑模式禁用不可修改）、名称、描述；权限码下方灰色提示“格式：资源:动作，如 agent:create；支持 * 与 资源:*”；前端基础校验 + 展示后端业务错误 | 创建/编辑 |
| 删除确认弹窗 | 红色确认按钮 | 删除 |

- 权限码较长时表格列不换行溢出（等宽字体 + 省略号 tooltip）。
- 51 个预置权限码按资源名称首段排序展示（接口返回顺序或前端按 `code` 排序）。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class Permission {
      +int id
      +str code
      +str name
      +str description
      +datetime created_at
      +datetime updated_at
    }
    class Role {
      +int id
      +str code
      +str name
      +list~Permission~ permissions
    }
    Role "N" -- "N" Permission : role_permissions
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : has
    ROLES ||--o{ ROLE_PERMISSIONS : has

    PERMISSIONS {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
      VARCHAR(200) description
      DATETIME created_at
      DATETIME updated_at
    }
    ROLE_PERMISSIONS {
      BIGINT role_id PK,FK
      BIGINT permission_id PK,FK
    }
    ROLES {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
    }
```

### 3.3 字段与约束说明

| 表 | 字段 | 说明 |
|----|------|------|
| `permissions` | `id` BIGINT PK 自增；`code` VARCHAR(100) 唯一非空；`name` VARCHAR(100) 非空；`description` VARCHAR(200) 可空；`created_at`/`updated_at` | 无结构变更 |
| `role_permissions` | `role_id`、`permission_id` 复合 PK；两侧 FK CASCADE | 删除权限时清理 |

- 合法值域：`*`、`<resource>:*`（`<resource>` 为 `[a-z]+`）、`<resource>:<action>`（两段均为 `[a-z]+`）。
- 预置目录 51 码见 `authorization-plan.md` 3.3；不新增表字段。
- 删除权限不级联依赖 SQLite 外键时必须显式清理（与 `database-plan.md` Task 2 双保险）。

## 4. 任务分解

### Task 1: 权限接口挂载权限依赖

**Files:**
- Modify: `src/modules/permission/api.py`
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission(code: str)`
- Produces: 6 个路由的权限依赖

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_permission_read_only_cannot_create_or_delete(client, permission_reader_headers):
    res = await client.post("/api/v1/permissions", json={"code": "x:y", "name": "XY"}, headers=permission_reader_headers)
    assert res.status_code == 403
    assert (await client.delete("/api/v1/permissions/1", headers=permission_reader_headers)).status_code == 403
    assert (await client.get("/api/v1/permissions/", headers=permission_reader_headers)).status_code == 200
```

- [ ] **Step 2: 运行确认失败**

Run: `pytest test/test_rbac_authorization.py -k permission_read_only -v`
Expected: FAIL。

- [ ] **Step 3: 挂载依赖并运行**

Run: `pytest test/test_rbac_authorization.py -k permission_read_only -v`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add src/modules/permission/api.py test/test_rbac_authorization.py
git commit -m "rbac: 权限管理接口挂载权限校验"
```

### Task 2: 权限码格式与唯一性校验（AC-21）

**Files:**
- Modify: `src/modules/permission/service.py`（及 `schema.py` 如需）
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Produces: `is_valid_permission_code(code: str) -> bool`；创建/更新校验行为

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
@pytest.mark.parametrize("bad", ["Agent:Create", "agent_create", "agent:create:x", "", "agent:"])
async def test_create_permission_rejects_invalid_code(client, admin_headers, bad):
    res = await client.post("/api/v1/permissions", json={"code": bad, "name": "bad"}, headers=admin_headers)
    assert res.status_code == 200 and res.json()["code"] != 200

@pytest.mark.asyncio
@pytest.mark.parametrize("good", ["agent:create", "*", "agent:*"])
async def test_create_permission_accepts_valid_and_wildcard(client, admin_headers, good):
    res = await client.post("/api/v1/permissions", json={"code": good, "name": good}, headers=admin_headers)
    assert res.json()["code"] == 200

@pytest.mark.asyncio
async def test_create_duplicate_permission_returns_business_error(client, admin_headers, existing_permission):
    res = await client.post("/api/v1/permissions", json={"code": existing_permission.code, "name": "dup"}, headers=admin_headers)
    assert res.json()["code"] != 200
```

- [ ] **Step 2: 运行确认失败**

Run: `pytest test/test_rbac_authorization.py -k "permission_rejects_invalid or permission_accepts or duplicate_permission" -v`
Expected: FAIL（非法码当前被写入）。

- [ ] **Step 3: 实现校验**

- `is_valid_permission_code(code)` 按 1.2 合法值域判定（`*`、`<资源>:*`、`<资源>:<动作>`）。
- `create_permission` 先格式校验再唯一校验；`update_permission` 不修改 `code`（`PermissionUpdate` 不含该字段），不新增字段。测试中 `admin_headers` 为超级管理员且不预建权限记录（见 `test-plan.md` 1.3），故创建 `agent:create` 不会与已有记录冲突。

- [ ] **Step 4: 运行确认通过**

Run: `pytest test/test_rbac_authorization.py -k "permission_rejects_invalid or permission_accepts or duplicate_permission" -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/modules/permission/service.py test/test_rbac_authorization.py
git commit -m "rbac: 权限码格式与唯一性校验"
```

### Task 3: 验证删除权限关联清理（AC-21；实现归属 `database-plan.md` Task 2）

> 删除权限时清理 `role_permissions` 的实现与测试由 `database-plan.md` Task 2 统一完成（唯一归属），本任务不重复修改 `permission/service.py`，仅在模块验收时核对测试通过：
> `test_delete_permission_cleans_role_permissions` 使用夹具 `bound_permission` 与 `admin_headers`，断言删除后按 `permission_id` 查询 `role_permissions` 为 0。

- [ ] **Step 1: 运行关联清理用例**

Run: `pytest test/test_rbac_authorization.py -k delete_permission_cleans -v`
Expected: PASS（在 `database-plan.md` Task 2 完成后）。

### Task 4: 前端权限管理页与 Mock 目录

**Files:**
- Modify: `app/src/pages/system/Permissions.tsx`
- Modify: `app/src/services/mock/data/system.ts`（同步 51 码结构，可选兼容保持）

**Interfaces:**
- Consumes: `useAuth().hasPermission`、现有通用 CRUD 服务
- Produces: 创建 `permission:create`、编辑 `permission:update`、删除 `permission:delete` 按钮显隐

- [ ] **Step 1: 实现按钮权限与表单提示**

按 2.2 接入 `hasPermission`；表单增加格式提示与错误展示；表格按权限码排序展示。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/pages/system/Permissions.tsx app/src/services/mock/data/system.ts
git commit -m "frontend: 权限管理页按权限显示按钮并展示新目录"
```

### Task 5: 原型同步

**Files:**
- Modify: `docs/ui/v9_system.html`

- [ ] **Step 1: 更新权限管理视图**

展示 51 条权限码目录、格式校验错误态与按钮显隐（详见 `ui-prototype-plan.md` Task 2）。

- [ ] **Step 2: 人工验收并提交**

```bash
git add docs/ui/v9_system.html
git commit -m "docs(ui): 权限管理原型更新为51权限目录"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-10 | Task 1 |
| AC-11 | `test-plan.md` Task 6（`test/test_rbac_regression.py`）权限管理回归 |
| AC-13 | Task 4、Task 5 |
| AC-21 | Task 2（权限码校验）+ `database-plan.md` Task 2（关联清理实现） |
