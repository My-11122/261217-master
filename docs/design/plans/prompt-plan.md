# Prompt 管理模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 Prompt 管理后端接口挂载统一权限校验（`prompt:*`），并按权限控制前端 Prompt 列表/创建/编辑/版本页面及创建/编辑/删除/发布/回滚按钮。

**Architecture:** 后端 `src/modules/prompt/api.py` 的 8 个接口通过 `Depends(require_permission("prompt:*"))` 接入；前端 `app/src/pages/prompt/List.tsx`、`Create.tsx`（复用创建/编辑）、`Versions.tsx` 按 6.4.1/6.4.2 控制路由与按钮；发布/回滚调用版本接口。

**Tech Stack:** FastAPI、SQLAlchemy 2.0 async、Pydantic v2、React 19 + TypeScript、pytest + pytest-asyncio。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（6.2.1 Prompt 表、6.4.1、6.4.2、AC-10、AC-13）

## Global Constraints

- 权限码：`prompt:read`、`prompt:create`、`prompt:update`、`prompt:delete`、`prompt:publish`、`prompt:rollback`。
- 路由权限：`/prompts`、`/prompts/:id/versions` → `prompt:read`；`/prompts/create` → `prompt:create`；`/prompts/:id/edit` → `prompt:update && prompt:read`。
- 按钮权限：创建 `prompt:create`；编辑 `prompt:update && prompt:read`；删除 `prompt:delete`；发布 `prompt:publish`；回滚 `prompt:rollback`。
- 无权限返回 HTTP 403 统一契约；未认证返回 HTTP 401 统一契约。
- 不新增接口；不改表结构；发布/回滚业务语义保持现状。

## Review Focus

- 仅有 `prompt:read` 的用户：不能创建/编辑/删除/发布/回滚（接口 403，前端按钮隐藏），可查看列表、详情、版本。
- 仅有 `prompt:update` 无 `prompt:read`：访问 `/prompts/:id/edit` 展示 403，列表无编辑按钮（组合依赖）。
- 发布接口 `POST /prompts/{id}/publish` 与回滚接口 `POST /prompts/{id}/rollback` 分别校验 `prompt:publish` / `prompt:rollback`，互不放大。
- 删除 Prompt 时其版本记录：`prompt_versions.prompt_id` CASCADE / 现有级联语义保持，不残留孤儿版本。
- 超级管理员或 `prompt:*` 用户可执行全部 Prompt 操作。

---

## 1. 架构设计

### 1.1 后端接口与权限映射

| 方法 | 路径（前缀 `/api/v1`） | 权限码 |
|------|----------------------|--------|
| POST | `/prompts` | `prompt:create` |
| GET | `/prompts` | `prompt:read` |
| GET | `/prompts/{prompt_id}` | `prompt:read` |
| PUT | `/prompts/{prompt_id}` | `prompt:update` |
| DELETE | `/prompts/{prompt_id}` | `prompt:delete` |
| POST | `/prompts/{prompt_id}/publish` | `prompt:publish` |
| GET | `/prompts/{prompt_id}/versions` | `prompt:read` |
| POST | `/prompts/{prompt_id}/rollback` | `prompt:rollback` |

- 路由顺序保持 `GET /{prompt_id}` 与 `/{prompt_id}/versions`、`/{prompt_id}/publish`、`/{prompt_id}/rollback` 现有定义；`POST /prompts/{id}/publish` 参数 schema 保持现有（如 `PromptPublish`/`changelog`）。

### 1.2 前端页面与服务

| 路由 | 页面组件 | 所需权限 |
|------|---------|---------|
| `/prompts` | `pages/prompt/List.tsx` | `prompt:read` |
| `/prompts/create` | `pages/prompt/Create.tsx` | `prompt:create` |
| `/prompts/:id/edit` | `pages/prompt/Create.tsx` | `prompt:update && prompt:read` |
| `/prompts/:id/versions` | `pages/prompt/Versions.tsx` | `prompt:read` |

- 服务：`app/src/services/prompt.ts`（现有 `listPrompts/getPrompt/createPrompt/updatePrompt/deletePrompt/publishPrompt/rollbackPrompt/getPromptVersions` 等）。

## 2. UI 设计

### 2.1 页面与原型

- 原型：`docs/ui/v4_prompts.html`。
- 视觉规范：`docs/design/ui/ChenguangAgentDesign.md`。

### 2.2 页面结构与按钮

| 页面 | 元素 | 权限 |
|------|------|------|
| Prompt 列表 | 搜索框、分类筛选、统计卡片 | 页面 `prompt:read` |
| Prompt 列表 | “创建 Prompt”按钮 | `prompt:create` |
| Prompt 列表/行操作 | “编辑”、“删除”；版本入口 | 编辑 `prompt:update && prompt:read`；删除 `prompt:delete` |
| 创建/编辑页 | 名称、描述、分类、标签、内容、变量定义；编辑模式回填详情；保存调用创建或更新 | 路由权限组合 |
| 版本页 | 版本列表、当前版本标记、发布新版本（带变更说明）、回滚到指定版本 | 发布 `prompt:publish`；回滚 `prompt:rollback`（页面访问 `prompt:read`） |

- 无权限按钮不渲染；操作成功后刷新/Toast；失败展示后端 `message`。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class Prompt {
      +int id
      +str name
      +str description
      +str category
      +json tags
      +str content
      +json variables
      +str version
      +str status
      +str created_by
      +list~PromptVersion~ versions
    }
    class PromptVersion {
      +int id
      +int prompt_id
      +str version
      +str content
      +str changelog
      +bool is_current
      +str published_by
      +datetime published_at
    }
    Prompt "1" -- "N" PromptVersion : has
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    PROMPTS ||--o{ PROMPT_VERSIONS : versions

    PROMPTS {
      BIGINT id PK
      VARCHAR(200) name
      VARCHAR(500) description
      VARCHAR(50) category
      JSON tags
      TEXT content
      JSON variables
      VARCHAR(50) version
      VARCHAR(50) status
      VARCHAR(100) created_by
      DATETIME created_at
      DATETIME updated_at
    }
    PROMPT_VERSIONS {
      BIGINT id PK
      BIGINT prompt_id FK
      VARCHAR(50) version
      TEXT content
      VARCHAR(500) changelog
      BOOL is_current
      VARCHAR(100) published_by
      DATETIME published_at
      DATETIME created_at
      DATETIME updated_at
    }
```

### 3.3 表字段与约束

| 表 | 字段 | 类型/约束 |
|----|------|-----------|
| `prompts` | `name` | VARCHAR(200) 非空 |
| | `description` | VARCHAR(500) 可空 |
| | `category` | VARCHAR(50) 默认 `general` |
| | `tags` | JSON 可空（数组） |
| | `content` | TEXT 非空 |
| | `variables` | JSON 可空（数组） |
| | `version` | VARCHAR(50) 默认 `v0.1` |
| | `status` | VARCHAR(50) 默认 `draft`（`draft/published`） |
| | `created_by` | VARCHAR(100) 可空，仅记录用途，不做数据级权限 |
| `prompt_versions` | `prompt_id` | BIGINT FK→`prompts.id` CASCADE |
| | `version` | VARCHAR(50) 非空 |
| | `content` | TEXT 非空（版本快照） |
| | `changelog` | VARCHAR(500) 可空 |
| | `is_current` | BOOL 默认 false |
| | `published_by` | VARCHAR(100) 可空 |
| | `published_at` | DATETIME 可空 |

- 关系：`Prompt.versions` 按 `id desc` 排序、`lazy="selectin"`。
- V2 无 DDL 变更；演示数据沿用 `init_data.py` 的 `PROMPT_DEFS`。

## 4. 任务分解

### Task 1: Prompt 接口挂载权限依赖

**Files:**
- Modify: `src/modules/prompt/api.py`
- Test: `test/test_rbac_authorization.py`

**Interfaces:**
- Consumes: `require_permission(code: str)`
- Produces: 8 个路由的权限依赖

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_prompt_read_only_cannot_mutate_publish_rollback(client, prompt_reader_headers):
    assert (await client.post("/api/v1/prompts", json={"name": "p", "content": "hi"}, headers=prompt_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/prompts/1/publish", json={}, headers=prompt_reader_headers)).status_code == 403
    assert (await client.post("/api/v1/prompts/1/rollback", json={"version": "v1.0"}, headers=prompt_reader_headers)).status_code == 403
    assert (await client.get("/api/v1/prompts/1/versions", headers=prompt_reader_headers)).status_code == 200
```

- [ ] **Step 2: 运行确认失败**

Run: `pytest test/test_rbac_authorization.py -k prompt_read_only -v`
Expected: FAIL。

- [ ] **Step 3: 挂载 1.1 依赖并运行**

Run: `pytest test/test_rbac_authorization.py -k prompt_read_only -v`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add src/modules/prompt/api.py test/test_rbac_authorization.py
git commit -m "rbac: Prompt管理接口挂载权限校验"
```

### Task 2: 前端路由与按钮权限

**Files:**
- Modify: `app/src/App.tsx`
- Modify: `app/src/pages/prompt/List.tsx`
- Modify: `app/src/pages/prompt/Create.tsx`
- Modify: `app/src/pages/prompt/Versions.tsx`

**Interfaces:**
- Consumes: `useAuth().hasPermission`
- Produces: 路由与按钮权限符合 2.2

- [ ] **Step 1: 实现**

- 路由：`/prompts/create` 包裹 `prompt:create`；`/prompts/:id/edit` 包裹 `prompt:update && prompt:read`。
- 列表按钮：创建 `prompt:create`；编辑 `prompt:update && prompt:read`；删除 `prompt:delete`。
- 版本页：发布按钮 `prompt:publish`；回滚按钮 `prompt:rollback`。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/App.tsx app/src/pages/prompt
git commit -m "frontend: Prompt管理路由与按钮接入权限控制"
```

### Task 3: 原型同步

**Files:**
- Modify: `docs/ui/v4_prompts.html`

- [ ] **Step 1: 更新原型按钮权限演示**

按 2.2 在原型展示创建/编辑/删除/发布/回滚按钮显隐（见 `ui-prototype-plan.md` Task 5）。

- [ ] **Step 2: 人工验收并提交**

Run: 浏览器打开 `docs/ui/v4_prompts.html` 切换权限角色
Expected: 按钮显隐符合规则。

```bash
git add docs/ui/v4_prompts.html
git commit -m "docs(ui): Prompt原型补充按钮权限演示"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-10 | Task 1 |
| AC-13 | Task 2、Task 3 |
| AC-11 | Task 1 回归 |
