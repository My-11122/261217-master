# 供应商管理模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为供应商管理后端接口挂载统一权限校验（`provider:*`），并在前端补全“供应商管理”入口（`/models/providers`，按 `provider:read` 显示）与创建/编辑/删除/测试连接按钮的权限控制。

**Architecture:** 后端 `src/modules/provider/api.py` 的 6 个接口通过 `Depends(require_permission("provider:*"))` 接入；前端 `app/src/pages/model/Providers.tsx`（已存在，路由 `/models/providers`）补齐路由权限守卫与按钮权限；侧边栏在“模型管理”分组下新增“供应商管理”子入口。供应商是模型创建/编辑页的前置依赖（`provider:read`）。

**Tech Stack:** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、React 19 + TypeScript、pytest + pytest-asyncio。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（6.2.1 供应商表、6.4.1、6.4.2、FR-4.3、FR-4.9、AC-10、AC-13、AC-19）

## Global Constraints

- 权限码：`provider:read`、`provider:create`、`provider:update`、`provider:delete`、`provider:test`。
- 无权限返回 HTTP 403 统一契约；未认证返回 HTTP 401 统一契约。
- `/models/providers` 路由所需权限 `provider:read`，优先于 `model:read` 前缀匹配规则。
- “模型管理”分组标题按 `model:read || provider:read` 显示（分组在任一子项可见时显示）；子项“模型列表”按 `model:read`、子项“供应商管理”按 `provider:read` 显示。
- 不新增后端接口；不改变现有响应结构。
- 不做数据级权限（api_key 是否脱敏不在本期范围，保持现状）。

## Review Focus

- 仅有 `provider:read` 的用户：可见“供应商管理”入口、可访问 `/models/providers` 并查看列表/详情；但看不到创建/编辑/删除/测试按钮，直接调用写接口返回 403。
- 仅有 `model:read` 无 `provider:read` 的用户：看不到供应商管理入口，直接访问 `/models/providers` 显示 403 页面。
- `POST /providers/{id}/test` 在仅有 `provider:read` 时：期望 403（测试连接是独立权限 `provider:test`）。
- 删除供应商时其下模型：沿用数据库 `ON DELETE CASCADE` / 业务现状，不因权限改造破坏。
- 请求不存在的供应商 ID 且无权限：权限校验先于业务查询，返回 403（不泄露资源是否存在）。

---

## 1. 架构设计

### 1.1 后端接口与权限映射

| 方法 | 路径（前缀 `/api/v1`） | 权限码 |
|------|----------------------|--------|
| POST | `/providers` | `provider:create` |
| GET | `/providers` | `provider:read` |
| GET | `/providers/{provider_id}` | `provider:read` |
| PUT | `/providers/{provider_id}` | `provider:update` |
| DELETE | `/providers/{provider_id}` | `provider:delete` |
| POST | `/providers/{provider_id}/test` | `provider:test` |

- 所有路由通过 `_: User = Depends(require_permission("..."))` 接入；依赖在服务调用前执行。
- 列表接口为分页 `PageResult[ProviderRead]`（`PageParams`：`page`、`page_size`、`keyword`）。

### 1.2 前端页面与路由

| 路由 | 页面组件 | 所需权限 | 说明 |
|------|---------|---------|------|
| `/models/providers` | `app/src/pages/model/Providers.tsx` | `provider:read` | 侧边栏“模型管理”分组下新增子入口 |

- 服务：`app/src/services/model.ts`（Mock/API 切换；`getProviders/createProvider/updateProvider/deleteProvider/testProviderConnection` 等现有方法）。
- 路由守卫与菜单过滤：见 `frontend-permission-plan.md`（`App.tsx`、`DashboardLayout.tsx`）。

## 2. UI 设计

### 2.1 页面与原型

- 原型文件：`docs/ui/v3_models.html`（新增供应商管理视图与侧边栏子入口）。
- 视觉规范：沿用现有 `docs/ui/v3_models.html` 蓝色系样式体系（见 `ui-prototype-plan.md`；`ChenguangAgentDesign.md` 仅作辅助参考）；面包屑“模型管理 > 供应商管理”。

### 2.2 页面结构

| 区域 | 内容 | 权限 |
|------|------|------|
| 页头 | 标题“供应商管理”、按钮“添加供应商” | 添加 `provider:create` |
| 概览（可选） | 统计卡片：供应商总数/已连接/异常 | 页面 `provider:read` |
| 表格 | 名称、类型（openai/anthropic/aliyun/azure/local/custom）、状态徽标（connected/disconnected/error）、Endpoint、描述、操作 | 页面 `provider:read` |
| 行操作 | “测试连接”、“编辑”、“删除” | 测试 `provider:test`；编辑 `provider:update`；删除 `provider:delete` |
| 创建/编辑弹窗 | 名称、类型下拉、Endpoint、API Key、描述；必填校验 | 创建/编辑 |
| 测试连接交互 | 按钮加载态“测试中...”，结果 Toast（成功/失败原因） | `POST /providers/{id}/test` |
| 删除确认弹窗 | 红色确认按钮 | `DELETE /providers/{id}` |

- 无权限按钮不渲染；列表加载态骨架；错误提示使用后端 `message`。

### 2.3 侧边栏菜单

```
模型管理（分组标题：model:read || provider:read，任一子项可见时显示）
  ├─ 模型列表   /models             (model:read)
  └─ 供应商管理 /models/providers   (provider:read)
```

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class ModelProvider {
      +int id
      +str name
      +str type
      +str status
      +str endpoint
      +str api_key
      +str description
    }
    class LLMModel {
      +int id
      +str name
      +str model_id
      +int provider_id
      +int context_length
      +str status
    }
    ModelProvider "1" -- "N" LLMModel : provides
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    MODEL_PROVIDERS ||--o{ MODELS : provides

    MODEL_PROVIDERS {
      BIGINT id PK
      VARCHAR(100) name
      VARCHAR(50) type
      VARCHAR(50) status
      VARCHAR(500) endpoint
      TEXT api_key
      VARCHAR(500) description
      DATETIME created_at
      DATETIME updated_at
    }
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
    }
```

### 3.3 表字段与约束

| 字段 | 类型 | 约束/说明 |
|------|------|----------|
| `id` | BIGINT（SQLite INTEGER） | PK 自增 |
| `name` | VARCHAR(100) | 非空，供应商名称 |
| `type` | VARCHAR(50) | 非空，`openai/anthropic/aliyun/azure/local/custom` |
| `status` | VARCHAR(50) | 默认 `disconnected`，`connected/disconnected/error` |
| `endpoint` | VARCHAR(500) | 非空 |
| `api_key` | TEXT | 可空，API 密钥（注释称加密存储，现状明文存储，本期不改） |
| `description` | VARCHAR(500) | 可空 |
| `created_at` / `updated_at` | DATETIME | 数据库默认 `now()` |

- 外键：`models.provider_id → model_providers.id` `ON DELETE CASCADE`。
- V2 无 DDL 变更；初始化沿用 `init_data.py` 的 5 个演示供应商。

## 4. 任务分解

### Task 1: 供应商接口挂载权限依赖

**Files:**
- Modify: `src/modules/provider/api.py`
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission(code: str)`
- Produces: 6 个路由的权限依赖

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_provider_read_only_cannot_mutate_or_test(client, provider_reader_headers):
    assert (await client.post("/api/v1/providers", json={"name": "p", "type": "openai", "endpoint": "http://x"}, headers=provider_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/providers/1/test", headers=provider_reader_headers)).status_code == 403
    assert (await client.get("/api/v1/providers", headers=provider_reader_headers)).status_code == 200
```

- [ ] **Step 2: 运行确认失败**

Run: `pytest test/test_rbac_authorization.py -k provider_read_only -v`
Expected: FAIL。

- [ ] **Step 3: 挂载 1.1 依赖并运行**

Run: `pytest test/test_rbac_authorization.py -k provider_read_only -v`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add src/modules/provider/api.py test/test_rbac_authorization.py
git commit -m "rbac: 供应商管理接口挂载权限校验"
```

### Task 2: 前端路由、菜单与按钮权限

**Files:**
- Modify: `app/src/App.tsx`（路由包裹 `provider:read`，见 `frontend-permission-plan.md` Task 4）
- Modify: `app/src/layouts/DashboardLayout.tsx`（新增供应商管理子入口）
- Modify: `app/src/pages/model/Providers.tsx`

**Interfaces:**
- Consumes: `useAuth().hasPermission`
- Produces: `/models/providers` 路由守卫；菜单入口；按钮显隐符合 2.2

- [ ] **Step 1: 接入权限控制**

- 路由包裹 `PermissionGuard permissions={[PERMISSIONS.PROVIDER_READ]}`。
- 菜单配置新增 `{ path: '/models/providers', label: '供应商管理', permission: PERMISSIONS.PROVIDER_READ }` 于模型管理分组。
- `Providers.tsx`：添加按钮 `provider:create`；测试连接 `provider:test`；编辑 `provider:update`；删除 `provider:delete`。无权限时不渲染。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/App.tsx app/src/layouts/DashboardLayout.tsx app/src/pages/model/Providers.tsx
git commit -m "frontend: 供应商管理路由菜单与按钮接入权限控制"
```

### Task 3: 原型同步

**Files:**
- Modify: `docs/ui/v3_models.html`

- [ ] **Step 1: 更新原型**

按 2.2、2.3 增加供应商管理视图与菜单子入口（见 `ui-prototype-plan.md` Task 3）。

- [ ] **Step 2: 人工验收并提交**

Run: 浏览器打开 `docs/ui/v3_models.html` 切换 `provider_reader` / `no_permission`
Expected: 入口与按钮显隐符合规则。

```bash
git add docs/ui/v3_models.html
git commit -m "docs(ui): 供应商管理原型与入口"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-10 | Task 1 |
| AC-13 | Task 2、Task 3 |
| AC-19 | Task 2（菜单与路由依赖） |
| AC-11 | `test-plan.md` Task 6（`test/test_rbac_regression.py`）供应商回归 |
