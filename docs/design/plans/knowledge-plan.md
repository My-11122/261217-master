# 知识库模块 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为知识库后端 15 个接口挂载统一权限校验（`knowledge:*`，其中上传接口以 `require_permission("knowledge:upload") -> User` 替换原 `get_current_user` 并保持 `uploaded_by` 记录），并按权限控制前端知识库、文档、分段、检索测试页面与按钮。

**Architecture:** 后端 `src/modules/knowledge/api.py` 中上传接口依赖 `require_permission("knowledge:upload")` 返回 `User`，继续传递 `current_user=str(user.id)` 给 `upload_document` 写入 `uploaded_by`；其余接口挂载对应 `knowledge:*` 依赖。前端 `pages/knowledge/` 6 个页面按 6.4.1/6.4.2 控制路由与按钮，文档/分段操作依赖 `knowledge:read` 组合条件。

**Tech Stack:** FastAPI、SQLAlchemy 2.0 async、MinIO、Pydantic v2、React 19 + TypeScript、pytest + pytest-asyncio。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（6.2.1 知识库表、FR-2.1、6.4.1、6.4.2、AC-10、AC-11、AC-13）

## Global Constraints

- 权限码：`knowledge:read`、`knowledge:create`、`knowledge:update`、`knowledge:delete`、`knowledge:upload`、`knowledge:retry`、`knowledge:test`。
- 上传接口必须返回当前 `User`，`upload_document(..., current_user=str(user.id))`，`Document.uploaded_by` 仍记录当前用户 ID 字符串。
- 路由权限：`/knowledge`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments` → `knowledge:read`；`/knowledge/create` → `knowledge:create`；`/knowledge/:id/test` → `knowledge:test && knowledge:read`。
- 按钮权限：见 2.2（含 `knowledge:read` 依赖）。
- 无权限返回 HTTP 403 统一契约；未认证返回 HTTP 401 统一契约。
- 不新增接口；不改表结构；上传/重试/检索测试的既有业务逻辑保持现状。

## Review Focus

- 上传文档后 `documents.uploaded_by` 等于当前登录用户 ID 字符串（AC-11）；替换依赖后不得变成 `None` 或用户名。
- 仅有 `knowledge:read` 的用户：不能上传/重试/检索测试/修改/删除（403，按钮隐藏），可查看列表、详情、文档、分段。
- 仅有 `knowledge:upload` 无 `knowledge:read`：上传按钮隐藏且文档页路由 403（组合依赖）。
- 仅有 `knowledge:delete` 的用户：可删除文档/分段但不可编辑分段（编辑需 `knowledge:update && knowledge:read`）。
- 请求不存在的知识库 ID 且无权限：先 403，不泄露资源存在性。

---

## 1. 架构设计

### 1.1 后端接口与权限映射（15 个）

| 方法 | 路径（前缀 `/api/v1`） | 权限码 |
|------|----------------------|--------|
| POST | `/knowledge-bases` | `knowledge:create` |
| GET | `/knowledge-bases` | `knowledge:read` |
| GET | `/knowledge-bases/{kb_id}` | `knowledge:read` |
| PUT | `/knowledge-bases/{kb_id}` | `knowledge:update` |
| PUT | `/knowledge-bases/{kb_id}/config` | `knowledge:update` |
| DELETE | `/knowledge-bases/{kb_id}` | `knowledge:delete` |
| POST | `/knowledge-bases/{kb_id}/documents` | `knowledge:upload`（返回 `User`） |
| GET | `/knowledge-bases/{kb_id}/documents` | `knowledge:read` |
| DELETE | `/knowledge-bases/{kb_id}/documents/{doc_id}` | `knowledge:delete` |
| POST | `/knowledge-bases/{kb_id}/documents/{doc_id}/retry` | `knowledge:retry` |
| GET | `/knowledge-bases/{kb_id}/documents/{doc_id}/segments` | `knowledge:read` |
| GET | `/knowledge-bases/{kb_id}/segments` | `knowledge:read` |
| PUT | `/knowledge-bases/{kb_id}/segments/{seg_id}` | `knowledge:update` |
| DELETE | `/knowledge-bases/{kb_id}/segments/{seg_id}` | `knowledge:delete` |
| POST | `/knowledge-bases/{kb_id}/retrieval-test` | `knowledge:test` |

### 1.2 上传接口依赖替换（接口签名示意，非实现代码）

```python
# src/modules/knowledge/api.py（仅签名示意）
async def upload_document(
    kb_id: int,
    file: UploadFile = File(...),
    user: User = Depends(require_permission("knowledge:upload")),
    svc: KnowledgeService = Depends(get_knowledge_service),
) -> ResponseSchema[DocumentRead]: ...
# 实现约定：将 current_user=str(user.id) 原样传递给 svc.upload_document，其余逻辑不变
```

- 其余接口使用 `_: User = Depends(require_permission("..."))`，需要时使用返回的 `user`。

### 1.3 前端页面与服务

| 路由 | 页面组件 | 所需权限 |
|------|---------|---------|
| `/knowledge` | `pages/knowledge/List.tsx` | `knowledge:read` |
| `/knowledge/create` | `pages/knowledge/Create.tsx` | `knowledge:create` |
| `/knowledge/:id` | `pages/knowledge/Detail.tsx` | `knowledge:read` |
| `/knowledge/:id/documents` | `pages/knowledge/Documents.tsx` | `knowledge:read` |
| `/knowledge/:id/segments` | `pages/knowledge/Segments.tsx` | `knowledge:read` |
| `/knowledge/:id/test` | `pages/knowledge/Test.tsx` | `knowledge:test && knowledge:read` |

- 服务：`app/src/services/knowledge.ts`（Mock/API 切换，现有方法）；本期在 `api/knowledge.ts` 与 `mock/knowledge.ts` 补建 `deleteSegment(kbId, segId)` 方法（见 Task 2）。

## 2. UI 设计

### 2.1 页面与原型

- 原型：`docs/ui/v5_kb.html`。
- 视觉规范：沿用现有 `docs/ui/v5_kb.html` 蓝色系样式体系（见 `ui-prototype-plan.md`；`ChenguangAgentDesign.md` 仅作辅助参考）。

### 2.2 页面结构与按钮

| 页面 | 操作 | 所需权限（含依赖条件） |
|------|------|---------------------|
| 知识库列表 | 创建知识库 | `knowledge:create` |
| 知识库列表/详情 | 编辑配置 | `knowledge:update && knowledge:read` |
| 知识库列表/详情 | 删除知识库 | `knowledge:delete` |
| 知识库详情/文档页 | 上传文档（按钮 + 文件选择） | `knowledge:upload && knowledge:read` |
| 文档列表 | 重试文档（失败状态行） | `knowledge:retry && knowledge:read` |
| 文档列表 | 删除文档 | `knowledge:delete` |
| 分段列表 | 编辑分段 | `knowledge:update && knowledge:read` |
| 分段列表 | 删除分段（本期补建按钮与确认交互） | `knowledge:delete` |
| 知识库详情/测试页 | 检索测试（跳转 `/knowledge/:id/test` 并执行测试） | `knowledge:test && knowledge:read` |

- 上传弹窗：文件选择 + 进度/结果提示；成功后刷新文档列表。
- 无权限按钮不渲染；`/knowledge/:id/test` 直接访问时无 `knowledge:test` 或 `knowledge:read` 任一即 403 页面。
- 文档/分段列表支持分页（`PageParams`），状态徽标区分 `pending/processing/completed/failed`。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class KnowledgeBase {
      +int id
      +str name
      +str description
      +str status
      +int document_count
      +int segment_count
      +str embedding_model
      +str chunk_method
      +int chunk_size
      +int chunk_overlap
      +str retrieval_strategy
      +int top_k
      +float similarity_threshold
      +str created_by
      +list~Document~ documents
    }
    class Document {
      +int id
      +int knowledge_base_id
      +str file_name
      +str file_type
      +str file_size
      +str minio_path
      +str status
      +int segment_count
      +int word_count
      +str error_message
      +str uploaded_by
      +datetime processed_at
      +list~Segment~ segments
    }
    class Segment {
      +int id
      +int knowledge_base_id
      +int document_id
      +int position
      +str content
      +int word_count
      +int token_count
      +int hit_count
    }
    KnowledgeBase "1" -- "N" Document : contains
    Document "1" -- "N" Segment : splits
    KnowledgeBase "1" -- "N" Segment : contains
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    KNOWLEDGE_BASES ||--o{ DOCUMENTS : contains
    DOCUMENTS ||--o{ SEGMENTS : splits
    KNOWLEDGE_BASES ||--o{ SEGMENTS : contains

    KNOWLEDGE_BASES {
      BIGINT id PK
      VARCHAR(200) name
      VARCHAR(500) description
      VARCHAR(50) status
      INT document_count
      INT segment_count
      VARCHAR(100) embedding_model
      VARCHAR(20) chunk_method
      INT chunk_size
      INT chunk_overlap
      VARCHAR(20) retrieval_strategy
      INT top_k
      FLOAT similarity_threshold
      VARCHAR(100) created_by
      DATETIME created_at
      DATETIME updated_at
    }
    DOCUMENTS {
      BIGINT id PK
      BIGINT knowledge_base_id FK
      VARCHAR(500) file_name
      VARCHAR(50) file_type
      VARCHAR(50) file_size
      VARCHAR(1000) minio_path
      VARCHAR(50) status
      INT segment_count
      INT word_count
      TEXT error_message
      VARCHAR(100) uploaded_by
      DATETIME processed_at
      DATETIME created_at
      DATETIME updated_at
    }
    SEGMENTS {
      BIGINT id PK
      BIGINT knowledge_base_id FK
      BIGINT document_id FK
      INT position
      TEXT content
      INT word_count
      INT token_count
      INT hit_count
      DATETIME created_at
      DATETIME updated_at
    }
```

### 3.3 表字段与约束

| 表 | 关键字段 | 约束/说明 |
|----|---------|----------|
| `knowledge_bases` | `status` | 默认 `empty`，`ready/indexing/error/empty` |
| | `chunk_method` | 默认 `fixed`，`fixed/sentence/paragraph` |
| | `retrieval_strategy` | 默认 `hybrid`，`vector/fulltext/hybrid` |
| | `top_k` / `similarity_threshold` | 默认 5 / 0.7 |
| | 其余 | `embedding_model` 默认 `text-embedding-ada-002`；`created_by` 仅记录 |
| `documents` | `knowledge_base_id` | BIGINT FK→`knowledge_bases.id` CASCADE |
| | `uploaded_by` | VARCHAR(100) 可空，记录上传者（当前用户 ID 字符串）；V2 不做数据级过滤 |
| | `status` | 默认 `pending`，`pending/processing/completed/failed` |
| | `minio_path` | VARCHAR(1000) 可空，MinIO 对象路径 |
| `segments` | `knowledge_base_id` / `document_id` | BIGINT FK CASCADE |
| | `position` | INT 非空，文档内序号 |
| | `content` | TEXT 非空 |
| | `hit_count` | INT 默认 0 |

- 关系：`KnowledgeBase.documents` 与 `Document.segments` 均 `cascade="all, delete-orphan"`。
- V2 无 DDL 变更；演示数据见 `init_data.py` 的 `KNOWLEDGE_DEFS`。

## 4. 任务分解

### Task 1: 知识库接口挂载权限依赖（含上传返回 User）

**Files:**
- Modify: `src/modules/knowledge/api.py`
- Test: `test/test_rbac_authorization.py`、`test/test_rbac_auth.py` 或新增上传回归测试

**Interfaces:**
- Consumes: `require_permission(code: str) -> User`、`get_current_user`（替换上传依赖）
- Produces: 15 个路由权限依赖；上传接口 `upload_document(..., user: User = Depends(require_permission("knowledge:upload")))`

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_knowledge_read_only_cannot_upload_retry_test(client, knowledge_reader_headers):
    files = {"file": ("a.txt", b"hello", "text/plain")}
    upload = await client.post("/api/v1/knowledge-bases/1/documents", files=files, headers=knowledge_reader_headers)
    assert upload.status_code == 403
    assert (await client.post("/api/v1/knowledge-bases/1/retrieval-test", json={"query": "q"}, headers=knowledge_reader_headers)).status_code == 403
    assert (await client.get("/api/v1/knowledge-bases", headers=knowledge_reader_headers)).status_code == 200

@pytest.mark.asyncio
async def test_upload_records_uploaded_by_current_user(client, uploader_headers, uploader_user, monkeypatch):
    # 模拟 upload_document 以隔离 MinIO（monkeypatch 服务方法为捕获 current_user 的桩）
    ...
    assert captured_current_user == str(uploader_user.id)
```

- [ ] **Step 2: 运行确认失败**

Run: `pytest test/test_rbac_authorization.py -k knowledge_read_only -v`
Expected: FAIL。

- [ ] **Step 3: 挂载依赖**

按 1.1 替换/挂载；上传接口按 1.2 改为 `Depends(require_permission("knowledge:upload"))`，删除原 `Depends(get_current_user)` 导入（若未使用）。

- [ ] **Step 4: 运行确认通过**

Run: `pytest test/test_rbac_authorization.py -k knowledge_read_only -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/modules/knowledge/api.py test/test_rbac_authorization.py
git commit -m "rbac: 知识库接口挂载权限并保留上传用户记录"
```

### Task 2: 前端路由与按钮权限（含补建分段删除入口）

**Files:**
- Modify: `app/src/App.tsx`（`/knowledge/:id/test` 组合权限）
- Modify: `app/src/pages/knowledge/List.tsx`
- Modify: `app/src/pages/knowledge/Detail.tsx`
- Modify: `app/src/pages/knowledge/Documents.tsx`
- Modify: `app/src/pages/knowledge/Segments.tsx`（补建删除分段按钮与确认交互）
- Modify: `app/src/pages/knowledge/Test.tsx`
- Modify: `app/src/services/api/knowledge.ts`（新增 `deleteSegment(kbId: number, segId: number): Promise<void>`，调用 `DELETE /knowledge-bases/{kbId}/segments/{segId}`）
- Modify: `app/src/services/mock/knowledge.ts`（同步新增 `deleteSegment(kbId: number, segId: number): Promise<void>` 的 Mock 实现）

**Interfaces:**
- Consumes: `useAuth().hasPermission`、`knowledgeService.deleteSegment(kbId, segId)`
- Produces: 按钮权限符合 2.2；测试页路由守卫 `knowledge:test && knowledge:read`；分段列表具备删除入口（`knowledge:delete`）

- [ ] **Step 1: 实现**

- 按 2.2 为各按钮加条件渲染；确保文档/分段页的操作按钮均同时校验 `knowledge:read` 依赖（按 PRD 映射）。
- 分段页（`Segments.tsx`）：现状仅有“编辑/保存/取消”按钮，无删除入口；在每行操作区新增“删除”按钮（需 `knowledge:delete` 权限才渲染），点击弹出确认框，确认后调用 `knowledgeService.deleteSegment(kbId, seg.id)` 并刷新分段列表（同时维护知识库/文档 `segment_count` 的现有刷新逻辑）。
- 服务层：`api/knowledge.ts` 新增 `deleteSegment`（`apiClient.delete(`/knowledge-bases/${kbId}/segments/${segId}`)`）；`mock/knowledge.ts` 新增对应 Mock（从分段列表中移除并更新计数）。`services/knowledge.ts` 现有切换导出无需改动。
- `DeleteDocument` 沿用现有方法；无需新增后端接口（后端已提供 `DELETE /knowledge-bases/{kb_id}/segments/{seg_id}`）。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS；人工检查：有 `knowledge:delete` 时可见并可删除分段，无该权限时删除按钮不渲染。

- [ ] **Step 3: Commit**

```bash
git add app/src/App.tsx app/src/pages/knowledge/List.tsx app/src/pages/knowledge/Detail.tsx app/src/pages/knowledge/Documents.tsx app/src/pages/knowledge/Segments.tsx app/src/pages/knowledge/Test.tsx app/src/services/api/knowledge.ts app/src/services/mock/knowledge.ts
git commit -m "frontend: 知识库页面路由与按钮接入权限控制并补建分段删除"
```

### Task 3: 原型同步

**Files:**
- Modify: `docs/ui/v5_kb.html`

- [ ] **Step 1: 更新原型按钮权限演示**

按 2.2 覆盖创建/编辑配置/删除/上传/重试/检索测试、删除文档/分段、编辑分段按钮显隐（见 `ui-prototype-plan.md` Task 5）。

- [ ] **Step 2: 人工验收并提交**

Run: 浏览器打开 `docs/ui/v5_kb.html` 切换权限角色
Expected: 按钮显隐符合规则。

```bash
git add docs/ui/v5_kb.html
git commit -m "docs(ui): 知识库原型补充按钮权限演示"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-10 | Task 1 |
| AC-11 | `test-plan.md` Task 6（`test/test_rbac_regression.py`）含上传 `uploaded_by` 断言 |
| AC-13 | Task 2、Task 3 |
| AC-19 | Task 1/2 组合依赖（`knowledge:test && knowledge:read` 等） |
