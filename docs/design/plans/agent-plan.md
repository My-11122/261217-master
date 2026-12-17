# Agent 管理模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 Agent 后端 10 个接口挂载统一权限校验（`agent:*`），并按权限控制前端 Agent 列表/详情/创建/编辑/版本/监控/测试页面的路由与创建/编辑/删除/启动/停止/回滚按钮（启动/停止为同一状态切换按钮，按当前状态分别校验）。

**Architecture:** 后端 `src/modules/agent/api.py` 的 10 个接口通过 `Depends(require_permission("agent:*"))` 接入；前端 `app/src/pages/agent/` 6 个页面与 `App.tsx` 路由按 6.4.1/6.4.2 控制；发布权限 `agent:publish` 仅用于后端接口与权限目录，本期前端不新增发布按钮。

**Tech Stack:** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、React 19 + TypeScript、pytest + pytest-asyncio。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（6.2.1 Agent 表、6.4.1、6.4.2、AC-8、AC-10、AC-13）

## Global Constraints

- 权限码：`agent:read`、`agent:create`、`agent:update`、`agent:delete`、`agent:start`、`agent:stop`、`agent:publish`、`agent:rollback`。
- 路由权限：`/agents`、`/agents/:id`、`/agents/:id/versions`、`/agents/:id/monitor`、`/agents/:id/test` → `agent:read`；`/agents/create` → `agent:create`；`/agents/:id/edit` → `agent:update && agent:read`。
- 按钮权限：创建 `agent:create`；编辑 `agent:update && agent:read`；删除 `agent:delete`；启动 `agent:start`；停止 `agent:stop`；回滚 `agent:rollback`；发布 `agent:publish` 仅后端校验，本期不新增前端发布入口。
- 状态切换按钮：当前 `inactive`/停止态显示“启动”（需 `agent:start`）；当前 `active` 时显示“停止”（需 `agent:stop`）。
- 无权限返回 HTTP 403 统一契约；未认证返回 HTTP 401 统一契约。
- 不新增接口；不改表结构；版本发布/回滚业务语义保持现状。

## Review Focus

- 仅有 `agent:read` 的用户：可查看列表/详情/版本/监控/测试；调用 `POST /agents`、`PUT /agents/{id}`、`DELETE`、`start`、`stop`、`publish`、`rollback` 均 403（AC-6、AC-7）。
- 状态切换：`active` Agent 对仅拥有 `agent:start` 的用户隐藏停止按钮；`inactive` Agent 对仅拥有 `agent:stop` 的用户隐藏启动按钮。
- 拥有 `agent:*` 通配符的用户调用 `agent:publish`：放行（AC-8）；调用 `user:create` 仍 403。
- 仅有 `agent:update` 无 `agent:read`：访问 `/agents/:id/edit` 显示 403（组合依赖）。
- `/agents/create` 与 `/agents/:id` 路由优先级：静态路径优先注册，避免 `create` 被当成 `:id`。
- 删除 Agent 时其版本记录 `agent_versions` 一并清理（`cascade="all, delete-orphan"` / CASCADE）。

---

## 1. 架构设计

### 1.1 后端接口与权限映射（10 个）

| 方法 | 路径（前缀 `/api/v1`） | 权限码 |
|------|----------------------|--------|
| POST | `/agents` | `agent:create` |
| GET | `/agents` | `agent:read` |
| GET | `/agents/{agent_id}` | `agent:read` |
| PUT | `/agents/{agent_id}` | `agent:update` |
| DELETE | `/agents/{agent_id}` | `agent:delete` |
| POST | `/agents/{agent_id}/start` | `agent:start` |
| POST | `/agents/{agent_id}/stop` | `agent:stop` |
| POST | `/agents/{agent_id}/publish` | `agent:publish` |
| GET | `/agents/{agent_id}/versions` | `agent:read` |
| POST | `/agents/{agent_id}/rollback` | `agent:rollback` |

- 路由通过 `_: User = Depends(require_permission("..."))` 接入；响应模型与业务逻辑不变（`AgentRead`、`AgentVersionRead`、`PageResult[AgentRead]`）。
- 请求体：`POST /agents/{id}/publish` 为 `PublishRequest{changelog: str}`；`POST /agents/{id}/rollback` 为 `RollbackRequest{version_id: int}`。
- 既有缺陷修复（由本计划 Task 3 完成）：前端 `app/src/services/api/agent.ts` 的 `rollbackAgent(id, version)` 目前发送 `{ version }` 字段，而后端 `RollbackRequest` 要求 `version_id: int`；Task 3 将方法签名改为 `rollbackAgent(id: number, versionId: number)` 并发送 `{ version_id: versionId }`，`Versions.tsx` 传入 `versionId`（现有 `handleRollback(version, versionId)` 已持有 id），Mock 服务同步调整。权限测试使用 `{"version_id": 1}`，回归测试从版本列表取真实 id。

### 1.2 前端页面与服务

| 路由 | 页面组件 | 所需权限 |
|------|---------|---------|
| `/agents` | `pages/agent/List.tsx` | `agent:read` |
| `/agents/create` | `pages/agent/Create.tsx` | `agent:create` |
| `/agents/:id` | `pages/agent/Detail.tsx` | `agent:read` |
| `/agents/:id/edit` | `pages/agent/Create.tsx` | `agent:update && agent:read` |
| `/agents/:id/test` | `pages/agent/Test.tsx` | `agent:read` |
| `/agents/:id/versions` | `pages/agent/Versions.tsx` | `agent:read` |
| `/agents/:id/monitor` | `pages/agent/Monitor.tsx` | `agent:read` |

- 服务：`app/src/services/agent.ts`（Mock/API 切换，现有 `getAgents/getAgent/createAgent/updateAgent/deleteAgent/startAgent/stopAgent/rollbackAgent/getAgentVersions/publishAgent` 等，名称以 `app/src/services/api/agent.ts` 为准）。

## 2. UI 设计

### 2.1 页面与原型

- 原型：`docs/ui/v2_agents.html`。
- 视觉规范：沿用现有 `docs/ui/v2_agents.html` 蓝色系样式体系（见 `ui-prototype-plan.md`；`ChenguangAgentDesign.md` 仅作辅助参考）。

### 2.2 页面结构与按钮

| 页面 | 操作 | 所需权限 |
|------|------|---------|
| Agent 列表 | 新建 Agent（跳 `/agents/create`） | `agent:create` |
| Agent 列表/详情 | 编辑（跳 `/agents/:id/edit`） | `agent:update && agent:read` |
| Agent 列表/详情 | 删除 | `agent:delete` |
| Agent 列表/详情 | 启动/停止切换按钮（按当前状态） | `agent:start`（inactive/停止态）/ `agent:stop`（active 态） |
| 版本页 | 回滚到指定版本 | `agent:rollback` |
| 版本页/详情 | 发布按钮 | 本期不新增（权限码保留，仅后端 `POST /agents/{id}/publish` 校验 `agent:publish`） |

- 状态徽标：`active` 运行中、`inactive` 已停止、`draft` 草稿、`error` 异常。
- 启动/停止调用后刷新列表/详情状态；失败展示后端 `message`。
- 无权限按钮不渲染；`/agents/:id/edit` 直接访问时按组合权限守卫。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class Agent {
      +int id
      +str name
      +str description
      +str type
      +str status
      +int model_id
      +json config
      +float success_rate
      +int call_count_7d
      +str version
      +str created_by
      +list~AgentVersion~ versions
    }
    class AgentVersion {
      +int id
      +int agent_id
      +str version
      +json config
      +str changelog
      +bool is_current
      +str published_by
      +datetime published_at
    }
    class LLMModel {
      +int id
      +str name
      +str model_id
    }
    Agent "1" -- "N" AgentVersion : has
    LLMModel "0..1" -- "N" Agent : bound_by
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    AGENTS ||--o{ AGENT_VERSIONS : versions
    MODELS |o--o{ AGENTS : "model_id (SET NULL)"

    AGENTS {
      BIGINT id PK
      VARCHAR(200) name
      TEXT description
      VARCHAR(50) type
      VARCHAR(50) status
      BIGINT model_id FK
      JSON config
      NUMERIC(5,2) success_rate
      INT call_count_7d
      VARCHAR(50) version
      VARCHAR(100) created_by
      DATETIME created_at
      DATETIME updated_at
    }
    AGENT_VERSIONS {
      BIGINT id PK
      BIGINT agent_id FK
      VARCHAR(50) version
      JSON config
      VARCHAR(500) changelog
      BOOL is_current
      VARCHAR(100) published_by
      DATETIME published_at
      DATETIME created_at
      DATETIME updated_at
    }
    MODELS {
      BIGINT id PK
      VARCHAR(100) name
      VARCHAR(100) model_id UK
    }
```

### 3.3 表字段与约束

| 表 | 关键字段 | 约束/说明 |
|----|---------|----------|
| `agents` | `type` | 非空，`conversation/tool/analysis/creative/workflow` |
| | `status` | 默认 `draft`，`active/inactive/error/draft` |
| | `model_id` | BIGINT 可空，FK→`models.id` `ON DELETE SET NULL` |
| | `config` | JSON 可空，完整配置（含绑定知识库/工具/提示词等） |
| | `version` | VARCHAR(50) 默认 `v0.1` |
| | `created_by` | VARCHAR(100) 可空，仅记录 |
| `agent_versions` | `agent_id` | BIGINT FK→`agents.id` CASCADE |
| | `version` / `config` | 版本号、配置快照 |
| | `is_current` | BOOL 默认 false |
| | `published_by` / `published_at` | 可空，发布记录 |

- 关系：`Agent.versions` 按 `id desc` 排序、`cascade="all, delete-orphan"`。
- V2 无 DDL 变更；演示数据见 `init_data.py` 的 `AGENT_DEFS`。

## 4. 任务分解

### Task 1: Agent 接口挂载权限依赖

**Files:**
- Modify: `src/modules/agent/api.py`
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission(code: str)`
- Produces: 10 个路由的权限依赖

- [ ] **Step 1: 写失败测试（AC-6、AC-7）**

```python
@pytest.mark.asyncio
async def test_agent_read_only_cannot_create_or_control(client, agent_reader_headers):
    assert (await client.post("/api/v1/agents", json={"name": "a", "type": "conversation"}, headers=agent_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/agents/1/start", headers=agent_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/agents/1/stop", headers=agent_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/agents/1/publish", json={"changelog": "v2"}, headers=agent_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/agents/1/rollback", json={"version_id": 1}, headers=agent_reader_headers)).status_code == 403
    assert (await client.get("/api/v1/agents", headers=agent_reader_headers)).status_code == 200
```

- [ ] **Step 2: 运行确认失败**

Run: `pytest test/test_rbac_authorization.py -k agent_read_only -v`
Expected: FAIL。

- [ ] **Step 3: 挂载 1.1 依赖并运行**

Run: `pytest test/test_rbac_authorization.py -k agent_read_only -v`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add src/modules/agent/api.py test/test_rbac_authorization.py
git commit -m "rbac: Agent管理接口挂载权限校验"
```

### Task 2: 通配符 `agent:*` 放行验证（AC-8）

**Files:**
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission`、测试角色构造通配符权限码
- Produces: 通配符用户调用 `agent:publish` 放行、`user:create` 403 的用例

- [ ] **Step 1: 写测试**

```python
@pytest.mark.asyncio
async def test_agent_wildcard_allows_publish_but_not_user_create(client, agent_wildcard_headers):
    res = await client.post("/api/v1/agents/1/publish", json={"changelog": "v2"}, headers=agent_wildcard_headers)
    assert res.status_code in (200, 404)  # 通过权限校验，进入业务逻辑
    denied = await client.post("/api/v1/users", json={"username": "x", "email": "x@example.com", "password": "p"}, headers=agent_wildcard_headers)
    assert denied.status_code == 403
```

- [ ] **Step 2: 运行测试**

Run: `pytest test/test_rbac_authorization.py -k agent_wildcard -v`
Expected: PASS（依赖 Task 1 与 user-plan Task 1）。

- [ ] **Step 3: Commit**

```bash
git add test/test_rbac_authorization.py
git commit -m "test: 补充Agent通配符权限放行用例"
```

### Task 3: 前端路由与按钮权限

**Files:**
- Modify: `app/src/App.tsx`（`/agents/create`、`/agents/:id/edit` 组合权限）
- Modify: `app/src/pages/agent/List.tsx`
- Modify: `app/src/pages/agent/Detail.tsx`
- Modify: `app/src/pages/agent/Versions.tsx`
- Modify: `app/src/services/api/agent.ts`（回滚请求体改为 `version_id`）
- Modify: `app/src/services/mock/agent.ts`（同步回滚方法签名）

**Interfaces:**
- Consumes: `useAuth().hasPermission`
- Produces: 按钮与路由权限符合 2.2（启停按状态分支）

- [ ] **Step 1: 实现按钮显隐**

- 列表/详情：新建 `agent:create`；编辑 `agent:update && agent:read`；删除 `agent:delete`；状态切换按钮：`status === 'active'` 时渲染“停止”需 `agent:stop`，否则渲染“启动”需 `agent:start`。
- 版本页：回滚按钮 `agent:rollback`；不新增发布按钮；`handleRollback(version, versionId)` 调用 `rollbackAgent(Number(id), versionId)`。
- 回滚接口字段修复：`api/agent.ts` 的 `rollbackAgent(id: number, versionId: number)` 发送 `{ version_id: versionId }`；`mock/agent.ts` 的 `rollbackAgent` 同步改为接收 `versionId: number`（按 id 查找版本或兼容原行为）。

- [ ] **Step 2: 实现路由守卫**

按 `frontend-permission-plan.md` 1.3 为 `/agents/create`、`/agents/:id/edit` 配置组合权限；确保 `/agents/create` 优先于 `/agents/:id`。

- [ ] **Step 3: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add app/src/App.tsx app/src/pages/agent/List.tsx app/src/pages/agent/Detail.tsx app/src/pages/agent/Versions.tsx app/src/services/api/agent.ts app/src/services/mock/agent.ts
git commit -m "frontend: Agent页面路由与按钮接入权限控制并修复回滚请求字段"
```

### Task 4: 原型同步

**Files:**
- Modify: `docs/ui/v2_agents.html`

- [ ] **Step 1: 更新原型**

按 2.2 在原型展示创建/编辑/删除/启停/回滚按钮显隐与状态切换逻辑（见 `ui-prototype-plan.md` Task 5）。

- [ ] **Step 2: 人工验收并提交**

Run: 浏览器打开 `docs/ui/v2_agents.html` 切换权限角色
Expected: 按钮显隐符合规则；运行中 Agent 显示停止，停止态显示启动。

```bash
git add docs/ui/v2_agents.html
git commit -m "docs(ui): Agent原型补充按钮权限演示"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-6、AC-7 | Task 1 |
| AC-8 | Task 2 |
| AC-10 | Task 1 |
| AC-13 | Task 3、Task 4 |
| AC-11 | `test-plan.md` Task 6（`test/test_rbac_regression.py`）Agent 回归 |
