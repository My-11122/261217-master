# 模型管理模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为模型管理后端接口挂载统一权限校验（`model:*`），并按权限控制前端模型管理页的添加/编辑/删除按钮（含 `provider:read` 跨权限依赖）及路由访问（`/models/create`、`/models/:id/edit`）。

**Architecture:** 后端 `src/modules/model/api.py` 的 5 个接口通过 `Depends(require_permission("model:*"))` 接入；前端 `app/src/pages/model/List.tsx`、`Create.tsx`（复用创建/编辑）、`Test.tsx` 按 6.4.1/6.4.2 控制路由与按钮；模型创建/编辑页面需要加载供应商下拉，因此依赖 `provider:read`。

**Tech Stack:** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、React 19 + TypeScript、pytest + pytest-asyncio。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（6.2.1 模型表、6.4.1、6.4.2、FR-4.9、AC-10、AC-13、AC-19）

## Global Constraints

- 权限码：`model:read`、`model:create`、`model:update`、`model:delete`。
- 路由权限：`/models`、`/models/:id/test` → `model:read`；`/models/create` → `model:create && provider:read`；`/models/:id/edit` → `model:update && model:read && provider:read`；`/models/providers` → `provider:read`（供应商模块）。
- 按钮权限：添加模型 `model:create && provider:read`；编辑 `model:update && model:read && provider:read`；删除 `model:delete`。
- 无权限返回 HTTP 403 统一契约；未认证返回 HTTP 401 统一契约。
- 不新增接口；不改表结构；`/models/:id/test` 页面已知直连 `/chat/stream` 的占位实现不列入 401 验收（PRD R-1）。

## Review Focus

- 仅有 `model:create` 无 `provider:read` 的用户：不显示“添加模型”按钮；直接访问 `/models/create` 展示 403 页面（AC-19）。
- 仅有 `provider:read` 的用户：“模型管理”分组标题显示（因供应商子项可见），分组内仅显示“供应商管理”入口，访问 `/models` 显示 403，访问 `/models/providers` 正常。
- 编辑页权限组合：仅有 `model:update` 无 `model:read` 时访问 `/models/:id/edit` 应 403（编辑页需加载详情）。
- 删除供应商后其模型：数据库 `CASCADE` 行为保持；模型删除不影响绑定它的 Agent（`agents.model_id` 为 `SET NULL`）。
- 超级管理员/通配符 `model:*` 用户可执行全部模型操作。

---

## 1. 架构设计

### 1.1 后端接口与权限映射

| 方法 | 路径（前缀 `/api/v1`） | 权限码 |
|------|----------------------|--------|
| POST | `/models` | `model:create` |
| GET | `/models` | `model:read` |
| GET | `/models/{model_id}` | `model:read` |
| PUT | `/models/{model_id}` | `model:update` |
| DELETE | `/models/{model_id}` | `model:delete` |

- 路由通过 `_: User = Depends(require_permission("..."))` 接入；列表分页 `PageResult[ModelRead]`。

### 1.2 前端页面与服务

| 路由 | 页面组件 | 所需权限 |
|------|---------|---------|
| `/models` | `pages/model/List.tsx` | `model:read` |
| `/models/create` | `pages/model/Create.tsx` | `model:create && provider:read` |
| `/models/:id/edit` | `pages/model/Create.tsx` | `model:update && model:read && provider:read` |
| `/models/:id/test` | `pages/model/Test.tsx` | `model:read` |

- 服务：`app/src/services/model.ts`（现有 `getModels/getModel/createModel/updateModel/deleteModel/getProviders/getProvider/createProvider/updateProvider/deleteProvider/testProviderConnection` 等方法，名称以 `app/src/services/api/model.ts` 为准）。
- 路由守卫：`PermissionGuard`（`frontend-permission-plan.md`）。

## 2. UI 设计

### 2.1 页面与原型

- 原型：`docs/ui/v3_models.html`（模型列表、创建/编辑、测试、供应商管理）。
- 视觉规范：沿用现有 `docs/ui/v3_models.html` 的蓝色系样式体系（见 `ui-prototype-plan.md`；`ChenguangAgentDesign.md` 仅作辅助参考）。

### 2.2 页面结构与按钮

| 页面 | 元素 | 权限 |
|------|------|------|
| 模型列表 | 搜索框、状态筛选、统计卡片 | 页面 `model:read` |
| 模型列表 | 顶部“供应商管理”按钮（现有 `List.tsx`，跳转 `/models/providers`） | `provider:read`（无该权限时不渲染，避免点击后 403） |
| 模型列表 | “添加模型”按钮（跳转 `/models/create`） | `model:create && provider:read` |
| 模型列表 | 行操作：“测试”（跳转 `/models/:id/test`）、“编辑”、“删除” | 测试：页面已有 `model:read`；编辑 `model:update && model:read && provider:read`；删除 `model:delete` |
| 创建/编辑页 | 表单字段：名称、模型标识 `model_id`、供应商下拉（加载 `GET /providers`）、能力标签、上下文长度、价格、描述、是否默认；编辑模式回填详情 | 路由组合权限；供应商下拉加载失败提示 |
| 删除确认 | 红色确认按钮 | `DELETE /models/{id}` |

- 无权限按钮不渲染；编辑按钮隐藏时仍需路由守卫兜底（直接访问 URL → 403）。
- 仅 `model:update` 无 `provider:read`：列表无编辑按钮；直接访问 `/models/:id/edit` 展示 403。
- 仅 `model:read` 无 `provider:read`：列表顶部“供应商管理”按钮不渲染；直接访问 `/models/providers` 展示 403。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class LLMModel {
      +int id
      +str name
      +str model_id
      +int provider_id
      +str capabilities
      +int context_length
      +str status
      +decimal input_price
      +decimal output_price
      +str currency
      +bool is_default
      +str description
    }
    class ModelProvider {
      +int id
      +str name
      +str type
      +str endpoint
      +str status
    }
    class Agent {
      +int id
      +str name
      +int model_id
    }
    ModelProvider "1" -- "N" LLMModel : provides
    LLMModel "0..1" -- "N" Agent : bound_by
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    MODEL_PROVIDERS ||--o{ MODELS : provides
    MODELS |o--o{ AGENTS : "model_id (SET NULL)"

    MODELS {
      BIGINT id PK
      VARCHAR(100) name
      VARCHAR(100) model_id UK
      BIGINT provider_id FK
      VARCHAR(500) capabilities
      INT context_length
      VARCHAR(50) status
      NUMERIC(10,6) input_price
      NUMERIC(10,6) output_price
      VARCHAR(10) currency
      BOOL is_default
      TEXT description
      DATETIME created_at
      DATETIME updated_at
    }
    MODEL_PROVIDERS {
      BIGINT id PK
      VARCHAR(100) name
      VARCHAR(50) type
      VARCHAR(50) status
      VARCHAR(500) endpoint
    }
    AGENTS {
      BIGINT id PK
      VARCHAR(200) name
      BIGINT model_id FK
    }
```

### 3.3 表字段与约束

| 字段 | 类型 | 约束/说明 |
|------|------|----------|
| `id` | BIGINT | PK 自增 |
| `name` | VARCHAR(100) | 非空，显示名称 |
| `model_id` | VARCHAR(100) | 唯一，模型标识符（如 `gpt-4`） |
| `provider_id` | BIGINT | 非空，FK→`model_providers.id` CASCADE |
| `capabilities` | VARCHAR(500) | 可空，逗号分隔 `function_call,vision,streaming` |
| `context_length` | INT | 默认 4096 |
| `status` | VARCHAR(50) | 默认 `available`，`available/unavailable/rate_limited` |
| `input_price` / `output_price` | NUMERIC(10,6) | 默认 0，每 1K tokens |
| `currency` | VARCHAR(10) | 默认 `USD` |
| `is_default` | BOOL | 默认 false |
| `description` | TEXT | 可空 |
| `created_at` / `updated_at` | DATETIME | 数据库默认 `now()` |

- 关系：`LLMModel.provider` `lazy="selectin"`。
- V2 无 DDL 变更。

## 4. 任务分解

### Task 1: 模型接口挂载权限依赖

**Files:**
- Modify: `src/modules/model/api.py`
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission(code: str)`
- Produces: 5 个路由的权限依赖

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_model_read_only_cannot_mutate(client, model_reader_headers):
    assert (await client.post("/api/v1/models", json={"name": "m", "model_id": "m1", "provider_id": 1}, headers=model_reader_headers)).status_code == 403
    assert (await client.delete("/api/v1/models/1", headers=model_reader_headers)).status_code == 403
    assert (await client.get("/api/v1/models", headers=model_reader_headers)).status_code == 200
```

- [ ] **Step 2: 运行确认失败**

Run: `pytest test/test_rbac_authorization.py -k model_read_only -v`
Expected: FAIL。

- [ ] **Step 3: 挂载 1.1 依赖并运行**

Run: `pytest test/test_rbac_authorization.py -k model_read_only -v`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add src/modules/model/api.py test/test_rbac_authorization.py
git commit -m "rbac: 模型管理接口挂载权限校验"
```

### Task 2: 前端路由与按钮权限

**Files:**
- Modify: `app/src/App.tsx`（`/models/create`、`/models/:id/edit` 组合权限）
- Modify: `app/src/pages/model/List.tsx`
- Modify: `app/src/pages/model/Create.tsx`

**Interfaces:**
- Consumes: `useAuth().hasPermission`
- Produces: 列表按钮按 2.2 显隐；创建/编辑页路由守卫组合权限

- [ ] **Step 1: 实现按钮显隐**

- 添加模型：`model:create && provider:read`。
- 编辑：`model:update && model:read && provider:read`。
- 删除：`model:delete`。
- 顶部“供应商管理”按钮：`provider:read`（仅有 `model:read` 的用户不渲染）。

- [ ] **Step 2: 实现路由守卫**

按 `frontend-permission-plan.md` 1.3 为 `/models/create`、`/models/:id/edit` 配置组合权限数组；确保 `/models/providers` 优先于 `/models/:id`。

- [ ] **Step 3: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add app/src/App.tsx app/src/pages/model/List.tsx app/src/pages/model/Create.tsx
git commit -m "frontend: 模型管理按钮与路由组合权限控制"
```

### Task 3: 原型同步

**Files:**
- Modify: `docs/ui/v3_models.html`

- [ ] **Step 1: 更新模型页按钮权限演示**

按 2.2 在原型列表展示按钮显隐与组合条件（见 `ui-prototype-plan.md` Task 3）。

- [ ] **Step 2: 人工验收并提交**

Run: 浏览器打开 `docs/ui/v3_models.html` 切换 `no_permission` / `model_reader` / `admin`
Expected: 按钮显隐符合规则。

```bash
git add docs/ui/v3_models.html
git commit -m "docs(ui): 模型管理原型补充按钮权限演示"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-10 | Task 1 |
| AC-13 | Task 2、Task 3 |
| AC-19 | Task 2 |
| AC-11 | `test-plan.md` Task 6（`test/test_rbac_regression.py`）模型回归 |
