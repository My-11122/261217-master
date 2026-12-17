# 工具管理模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为工具管理后端 8 个接口挂载统一权限校验（`tool:*`），补建前端工具编辑路由 `/tools/:id/edit`（复用 `ToolCreate` 支持编辑模式：加载详情回填、保存调用更新接口），并按权限控制工具列表/详情/创建/编辑/删除/启用/禁用/测试按钮。

**Architecture:** 后端 `src/modules/tool/api.py` 的 8 个接口通过 `Depends(require_permission("tool:*"))` 接入；前端 `App.tsx` 新增 `/tools/:id/edit` 路由（`tool:read && tool:update`），`pages/tool/Create.tsx` 根据 `useParams().id` 切换创建/编辑模式；`List.tsx`、`Detail.tsx` 按 6.4.2 控制按钮，启用/禁用按当前状态分别校验 `tool:enable`/`tool:disable`。

**Tech Stack:** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、React 19 + TypeScript、React Router v7、pytest + pytest-asyncio。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（6.2.1 工具表、FR-4.10、6.4.1、6.4.2、AC-10、AC-13、AC-20）

## Global Constraints

- 权限码：`tool:read`、`tool:create`、`tool:update`、`tool:delete`、`tool:enable`、`tool:disable`、`tool:test`。
- 路由权限：`/tools`、`/tools/:id` → `tool:read`；`/tools/create` → `tool:create`；`/tools/:id/edit` → `tool:read && tool:update`（本期补建）。
- 按钮权限：创建 `tool:create`；编辑 `tool:update && tool:read`；删除 `tool:delete`；启用/禁用按当前状态分别 `tool:enable` / `tool:disable`；测试 `tool:test`。
- 无权限返回 HTTP 403 统一契约；未认证返回 HTTP 401 统一契约。
- 不新增后端接口；不改表结构；工具类型 `builtin/http_api/custom_function` 与状态 `enabled/disabled/error` 保持不变。

## Review Focus

- 有 `tool:read && tool:update` 的用户从工具列表/详情点击“编辑”进入 `/tools/:id/edit`，表单回填详情并保存更新成功（AC-20）；保存后跳转列表/详情。
- 无 `tool:update` 的用户：编辑按钮隐藏；直接访问 `/tools/:id/edit` 展示 403 页面；仅有 `tool:update` 无 `tool:read` 时也应 403（需加载详情）。
- 启用/禁用按钮：列表/详情按当前状态分别只显示“启用”（disabled 时需 `tool:enable`）或“禁用”（enabled 时需 `tool:disable`）；只有 `tool:enable` 的用户在已启用工具上不显示禁用按钮。
- 仅有 `tool:enable` 的用户调用 `POST /tools/{id}/disable`：期望 403。
- 新建工具页面 `/tools/create` 不误用编辑模式（无 `id` 参数时保持创建逻辑）。

---

## 1. 架构设计

### 1.1 后端接口与权限映射

| 方法 | 路径（前缀 `/api/v1`） | 权限码 |
|------|----------------------|--------|
| POST | `/tools` | `tool:create` |
| GET | `/tools` | `tool:read` |
| GET | `/tools/{tool_id}` | `tool:read` |
| PUT | `/tools/{tool_id}` | `tool:update` |
| DELETE | `/tools/{tool_id}` | `tool:delete` |
| POST | `/tools/{tool_id}/enable` | `tool:enable` |
| POST | `/tools/{tool_id}/disable` | `tool:disable` |
| POST | `/tools/{tool_id}/test` | `tool:test` |

### 1.2 前端编辑路由与页面改造

| 路由 | 组件 | 权限 | 模式 |
|------|------|------|------|
| `/tools` | `pages/tool/List.tsx` | `tool:read` | 列表 |
| `/tools/create` | `pages/tool/Create.tsx` | `tool:create` | 创建（无 `:id`） |
| `/tools/:id` | `pages/tool/Detail.tsx` | `tool:read` | 详情 |
| `/tools/:id/edit` | `pages/tool/Create.tsx` | `tool:read && tool:update` | 编辑（有 `:id`） |

**`ToolCreate` 改造约定：**
- `const { id } = useParams(); const isEdit = Boolean(id)`。
- 编辑模式挂载时调用 `toolService.getTool(Number(id))` 加载详情回填表单；加载中显示加载态，失败提示错误。
- 字段映射规则：
  - `name`、`description`、`config` 直接回填；`config` 缺省字段与表单默认值合并（如 `timeout` 默认值），避免未定义访问。
  - **`type` 在编辑模式只读（禁用）**：现有后端 `ToolUpdate` 不含 `type` 字段、服务层不更新类型，故编辑表单不得提交 `type` 变更；创建模式仍可选择类型。
  - `function_definition.parameters` 回填为表单 `parameters` 数组：遍历 `parameters.properties` 每项生成 `{ name, type, required: parameters.required.includes(name), description }`；提交时再反向生成 `{ type:"object", properties, required }`，保证参数定义不丢失。
  - 既有不一致记录与显示映射：前端表单类型选项为 `api/function/database`，后端实际类型为 `http_api/builtin/custom_function`（演示数据中存在 `http_api`/`builtin`）。编辑模式仅做**显示类型映射**用于渲染与表单联动：`http_api → api`、`custom_function → function`、`builtin → function`（内置工具不显示 HTTP 配置区），Select 显示映射后的类型且禁用；提交更新 payload 不携带 `type`，不重构类型体系。
  - Task 2 验证需包含：编辑演示工具（后端 `type=http_api`）时 HTTP API 配置区可见，可修改 URL/方法/Header/超时并成功保存（请求体保留原 `type` 语义，后端忽略 `type` 字段）。
- 提交时：创建模式调用 `toolService.createTool(payload)`（含 `type`）；编辑模式调用 `toolService.updateTool(Number(id), payload)`（仅 `name/description/config/function_definition`）；成功后 `navigate('/tools')` 或详情。
- 标题与提交按钮文案区分“创建工具”/“保存修改”。

### 1.3 服务层

- `app/src/services/tool.ts` 已按 Mock/API 切换，使用现有 `getTools/getTool/createTool/updateTool/deleteTool/enableTool/disableTool/testTool` 方法（名称以 `app/src/services/api/tool.ts` 为准）；不新增后端接口。

## 2. UI 设计

### 2.1 页面与原型

- 原型：`docs/ui/v6_tools.html`（含新增编辑视图）。
- 视觉规范：沿用现有 `docs/ui/v6_tools.html` 蓝色系样式体系（见 `ui-prototype-plan.md`；`ChenguangAgentDesign.md` 仅作辅助参考）。

### 2.2 页面结构与按钮

| 页面 | 操作 | 所需权限 |
|------|------|---------|
| 工具列表 | 注册工具/创建按钮（跳 `/tools/create`） | `tool:create` |
| 工具列表 | 启用/禁用切换按钮（按当前状态） | `tool:enable`（disabled 时）/ `tool:disable`（enabled 时） |
| 工具列表 | 编辑（跳 `/tools/:id/edit`） | `tool:update && tool:read` |
| 工具列表 | 删除 | `tool:delete` |
| 工具详情 | 编辑（跳 `/tools/:id/edit`） | `tool:update && tool:read` |
| 工具详情-测试页签 | 执行测试按钮 | `tool:test` |
| 创建/编辑页 | 提交表单 | 创建 `tool:create` / 编辑 `tool:read && tool:update` |

- 编辑页表单布局与创建页一致，回填已有值；类型切换时配置区字段自适应（沿用现有 `Create.tsx` 逻辑）。
- 无权限按钮不渲染；直接访问无权 URL 展示 403 页面。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class Tool {
      +int id
      +str name
      +str description
      +str type
      +str status
      +json config
      +json function_definition
      +int call_count_7d
      +float success_rate
      +int avg_latency
      +str created_by
    }
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    TOOLS {
      BIGINT id PK
      VARCHAR(200) name UK
      TEXT description
      VARCHAR(50) type
      VARCHAR(50) status
      JSON config
      JSON function_definition
      INT call_count_7d
      NUMERIC(5,2) success_rate
      INT avg_latency
      VARCHAR(100) created_by
      DATETIME created_at
      DATETIME updated_at
    }
```

### 3.3 表字段与约束

| 字段 | 类型 | 约束/说明 |
|------|------|----------|
| `id` | BIGINT | PK 自增 |
| `name` | VARCHAR(200) | 唯一，非空 |
| `description` | TEXT | 可空 |
| `type` | VARCHAR(50) | 非空，`builtin/http_api/custom_function` |
| `status` | VARCHAR(50) | 默认 `disabled`，`enabled/disabled/error` |
| `config` | JSON | 可空，依类型而异的配置 |
| `function_definition` | JSON | 可空，OpenAI Function Calling 定义 |
| `call_count_7d` | INT | 默认 0 |
| `success_rate` | NUMERIC(5,2) | 默认 0 |
| `avg_latency` | INT | 默认 0（ms） |
| `created_by` | VARCHAR(100) | 可空，仅记录用途 |
| `created_at` / `updated_at` | DATETIME | 数据库默认 `now()` |

- 工具无外键关联；Agent 对工具的引用在 `agents.config` JSON 中（无物理外键）。
- V2 无 DDL 变更；演示数据见 `init_data.py` 的 `TOOL_DEFS`。

## 4. 任务分解

### Task 1: 工具接口挂载权限依赖

**Files:**
- Modify: `src/modules/tool/api.py`
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission(code: str)`
- Produces: 8 个路由的权限依赖

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_tool_read_only_cannot_mutate_toggle_or_test(client, tool_reader_headers):
    assert (await client.post("/api/v1/tools", json={"name": "t", "type": "builtin"}, headers=tool_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/tools/1/enable", headers=tool_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/tools/1/disable", headers=tool_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/tools/1/test", json={"input": {}}, headers=tool_reader_headers)).status_code == 403
    assert (await client.get("/api/v1/tools", headers=tool_reader_headers)).status_code == 200
```

- [ ] **Step 2: 运行确认失败**

Run: `pytest test/test_rbac_authorization.py -k tool_read_only -v`
Expected: FAIL。

- [ ] **Step 3: 挂载 1.1 依赖并运行**

Run: `pytest test/test_rbac_authorization.py -k tool_read_only -v`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add src/modules/tool/api.py test/test_rbac_authorization.py
git commit -m "rbac: 工具管理接口挂载权限校验"
```

### Task 2: 补建 `/tools/:id/edit` 路由与编辑模式（FR-4.10、AC-20）

**Files:**
- Modify: `app/src/App.tsx`（新增路由 `tools/:id/edit`，权限 `tool:read && tool:update`）
- Modify: `app/src/pages/tool/Create.tsx`
- Test: `npm run build && npm run lint`

**Interfaces:**
- Consumes: `useParams()`、`toolService.getTool(id)`、`toolService.updateTool(id, payload)`
- Produces: 编辑模式表单回填与保存更新；创建模式行为不变

- [ ] **Step 1: 实现编辑模式**

按 1.2 改造 `ToolCreate`：`useParams` 取 `id`，`useEffect` 加载详情回填（`type` 显示映射为 `http_api→api`/`custom_function→function`/`builtin→function` 并只读，`function_definition.parameters` 还原为 `parameters` 数组，`config` 默认值合并）；提交根据 `isEdit` 分支调用 update/create（更新 payload 不含 `type`）；加载态与错误提示。

- [ ] **Step 2: 注册路由**

`App.tsx` 在 `tools/create` 之后、`tools/:id` 之前/之后按具体静态路径优先注册 `tools/:id/edit`，包裹 `PermissionGuard permissions={[PERMISSIONS.TOOL_READ, PERMISSIONS.TOOL_UPDATE]}`。

- [ ] **Step 3: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add app/src/App.tsx app/src/pages/tool/Create.tsx
git commit -m "frontend: 补建工具编辑路由并支持编辑模式"
```

### Task 3: 工具列表/详情按钮权限

**Files:**
- Modify: `app/src/pages/tool/List.tsx`
- Modify: `app/src/pages/tool/Detail.tsx`

**Interfaces:**
- Consumes: `useAuth().hasPermission`
- Produces: 按钮按 2.2 显隐；启用/禁用按状态与权限分支

- [ ] **Step 1: 实现**

- 列表：创建按钮 `tool:create`；编辑 `tool:update && tool:read`；删除 `tool:delete`；启用/禁用切换按钮按 `tool.status` 分别校验 `tool:enable` / `tool:disable`；测试入口/操作 `tool:test`（按现有页面结构）。
- 详情：编辑按钮 `tool:update && tool:read`；执行测试按钮 `tool:test`（现有 `Detail.tsx` 无启用/禁用按钮，本期不新增；启停切换仅在列表页控制）。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/pages/tool/List.tsx app/src/pages/tool/Detail.tsx
git commit -m "frontend: 工具管理按钮按权限显隐"
```

### Task 4: 原型同步

**Files:**
- Modify: `docs/ui/v6_tools.html`

- [ ] **Step 1: 更新原型**

按 2.2 增加编辑视图与原型的按钮权限演示（见 `ui-prototype-plan.md` Task 4）。

- [ ] **Step 2: 人工验收并提交**

Run: 浏览器打开 `docs/ui/v6_tools.html` 切换权限角色
Expected: 编辑视图可回填；按钮显隐符合规则。

```bash
git add docs/ui/v6_tools.html
git commit -m "docs(ui): 工具编辑页原型与按钮权限演示"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-10 | Task 1 |
| AC-13 | Task 3、Task 4 |
| AC-20 | Task 2、Task 3、Task 4 |
| AC-11 | `test-plan.md` Task 6（`test/test_rbac_regression.py`）工具回归 |
