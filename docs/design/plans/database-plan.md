# 数据库设计 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为辰光Agent平台建立统一的数据模型设计文档（概念模型类图 + 物理模型 ER 模型），并约束 V2 RBAC 补全不动表结构、只做数据同步与关联清理。

**Architecture:** 后端使用 SQLAlchemy 2.0 异步 ORM（`src/infra/database.py`），本地默认 SQLite（`sqlite+aiosqlite:///./chenguang.db`），可选 MySQL；所有业务表继承 `BaseModel`（`id`、`created_at`、`updated_at`）。RBAC 为 `users` / `roles` / `permissions` 三表 + `user_roles` / `role_permissions` 两张关联表，业务模块按资源归属外键关联。

**Tech Stack:** Python 3.13、SQLAlchemy 2.0（typed ORM）、Alembic、SQLite / MySQL、Mermaid（文档绘图）。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（5.1、5.2、FR-3.4、FR-3.5、8 节、AC-12、AC-21）

## Global Constraints

- V2 不新增、不修改任何数据库表字段（PRD 5.1）；仅允许数据迁移、关联清理与 SQLite 外键开关。
- 所有业务表主键为 `BigInteger`（SQLite 变体为 `Integer`）自增，含 `created_at`、`updated_at`（`server_default=func.now()`）。
- 默认 SQLite 必须开启外键约束（`PRAGMA foreign_keys=ON`）或在业务层显式清理关联表（FR-3.5）。
- 存量库同步规则见 FR-3.4：旧码更名、旧通配符码移除、补齐预置码、不删自建权限码、不回收手动调整授权。
- 初始化脚本 `init_data.py` 与引导脚本 `bootstrap_db.py` 必须幂等（FR-3.3/FR-3.7）。

## Review Focus

- 删除仍被角色绑定的权限时，SQLite 默认不级联：期望 `role_permissions` 无孤儿行（FR-3.5、AC-21）。
- 删除角色时：期望 `user_roles`、`role_permissions` 同步清理，不残留脏关联。
- 同一权限码新旧并存（如 `user:list` 与 `user:read`）：期望合并角色关联后再删除旧码，不丢失授权。
- 管理员手工调整过 `admin`/`operator` 授权后再次执行同步：期望不被重置回默认。
- 权限被删除后，已登录用户下一次 `/auth/me` 不再返回该权限码（不缓存）。

---

## 1. 架构设计

### 1.1 数据访问层

- 引擎/会话：`src/infra/database.py`（`engine`、`AsyncSessionLocal`、`get_db` 自动 commit/rollback）。
- ORM 基类：`src/core/base_model.py`（`Base`、`TimestampMixin`、`BaseModel`）。
- 仓储基类：`src/core/base_repository.py`（`get_by_id`、`get_all`、`create`、`update`、`delete`、`delete_by_id`、`get_page`）。
- 迁移：`alembic/`，`alembic/env.py` 复用 `settings.DATABASE_URL`；V2 不生成新迁移。
- 数据引导：`init_data.py`（全量初始化 + `--sync-rbac` 同步入口）、`bootstrap_db.py`（建库/迁移/损坏重建/已有库同步触发）。

### 1.2 表清单与归属模块

| 表名 | ORM 类 | 归属模块 | 说明 |
|------|--------|---------|------|
| `users` | `User` | user | 用户账号 |
| `roles` | `Role` | role | 角色 |
| `permissions` | `Permission` | permission | 权限码目录 |
| `user_roles` | 关联表 | role | 用户-角色 M:N |
| `role_permissions` | 关联表 | role | 角色-权限 M:N |
| `model_providers` | `ModelProvider` | provider | 模型供应商 |
| `models` | `LLMModel` | model | 大语言模型 |
| `prompts` | `Prompt` | prompt | Prompt 模板 |
| `prompt_versions` | `PromptVersion` | prompt | Prompt 版本快照 |
| `knowledge_bases` | `KnowledgeBase` | knowledge | 知识库 |
| `documents` | `Document` | knowledge | 知识库文档 |
| `segments` | `Segment` | knowledge | 文档分段 |
| `tools` | `Tool` | tool | 工具注册 |
| `agents` | `Agent` | agent | Agent 配置 |
| `agent_versions` | `AgentVersion` | agent | Agent 版本快照 |
| `alembic_version` | — | 基础设施 | Alembic 版本记录 |

> 对话日志、数据统计、API 密钥、审计日志、告警规则、系统配置在本期无后端表（PRD 附录 A.5），不建表。

## 2. UI 设计

数据库设计本身无页面；数据管理通过既有页面体现：

- 系统管理 → 用户管理（`/system/users`）：展示用户与角色分配。
- 系统管理 → 角色管理（`/system/roles`）：展示角色及其权限集合。
- 系统管理 → 权限管理（`/system/permissions`）：展示 51 个权限码目录，新增权限码时有格式校验提示；编辑模式权限码只读不可修改。
- 静态原型统一维护在 `docs/ui/v9_system.html`，采用现有 `docs/ui/v1_dashboard.html` 蓝色系样式体系（见 `ui-prototype-plan.md`）；403 页面原型为 `docs/ui/v10_forbidden.html`，按钮权限显隐见 `frontend-permission-plan.md`。

## 3. 数据库设计（概念模型 + 物理模型）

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
    class ModelProvider {
      +int id
      +str name
      +str type
      +str status
      +str endpoint
      +str api_key
    }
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
    }
    class Prompt {
      +int id
      +str name
      +str content
      +json tags
      +json variables
      +str version
      +str status
    }
    class PromptVersion {
      +int id
      +int prompt_id
      +str version
      +str content
      +bool is_current
    }
    class KnowledgeBase {
      +int id
      +str name
      +str status
      +str embedding_model
      +str chunk_method
      +str retrieval_strategy
    }
    class Document {
      +int id
      +int knowledge_base_id
      +str file_name
      +str minio_path
      +str status
      +str uploaded_by
    }
    class Segment {
      +int id
      +int knowledge_base_id
      +int document_id
      +int position
      +str content
    }
    class Tool {
      +int id
      +str name
      +str type
      +str status
      +json config
      +json function_definition
    }
    class Agent {
      +int id
      +str name
      +str type
      +str status
      +int model_id
      +json config
      +str version
    }
    class AgentVersion {
      +int id
      +int agent_id
      +str version
      +json config
      +bool is_current
    }

    User "N" -- "N" Role : user_roles
    Role "N" -- "N" Permission : role_permissions
    ModelProvider "1" -- "N" LLMModel : owns
    Prompt "1" -- "N" PromptVersion : has
    KnowledgeBase "1" -- "N" Document : contains
    KnowledgeBase "1" -- "N" Segment : contains
    Document "1" -- "N" Segment : splits
    LLMModel "0..1" -- "N" Agent : bound_by
    Agent "1" -- "N" AgentVersion : has
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : has
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : has
    MODEL_PROVIDERS ||--o{ MODELS : provides
    MODELS |o--o{ AGENTS : "model_id (SET NULL)"
    PROMPTS ||--o{ PROMPT_VERSIONS : versions
    KNOWLEDGE_BASES ||--o{ DOCUMENTS : contains
    KNOWLEDGE_BASES ||--o{ SEGMENTS : contains
    DOCUMENTS ||--o{ SEGMENTS : splits
    AGENTS ||--o{ AGENT_VERSIONS : versions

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
      DATETIME created_at
      DATETIME updated_at
    }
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
```

### 3.3 约束、索引与级联规则

| 表 | 唯一约束/索引 | 外键与删除策略 |
|----|--------------|---------------|
| `users` | `username` UK+索引、`email` UK+索引 | — |
| `roles` | `code` UK | — |
| `permissions` | `code` UK | — |
| `user_roles` | 复合 PK `(user_id, role_id)` | `user_id`→`users.id` CASCADE；`role_id`→`roles.id` CASCADE |
| `role_permissions` | 复合 PK `(role_id, permission_id)` | `role_id`→`roles.id` CASCADE；`permission_id`→`permissions.id` CASCADE |
| `models` | `model_id` UK | `provider_id`→`model_providers.id` CASCADE |
| `prompt_versions` | — | `prompt_id`→`prompts.id` CASCADE |
| `documents` | — | `knowledge_base_id`→`knowledge_bases.id` CASCADE |
| `segments` | — | `knowledge_base_id`→`knowledge_bases.id` CASCADE；`document_id`→`documents.id` CASCADE |
| `tools` | `name` UK | — |
| `agents` | — | `model_id`→`models.id` SET NULL |
| `agent_versions` | — | `agent_id`→`agents.id` CASCADE |

> SQLite 默认不执行外键动作：FR-3.5 要求 `src/infra/database.py` 在同步引擎 `connect` 事件执行 `PRAGMA foreign_keys=ON`，并在权限/角色删除服务中显式清理关联表（双保险）。

### 3.4 V2 数据变更（无 DDL，仅 DML）

- 权限目录：预置 51 个权限码（PRD 6.2.1），`admin` 绑定全部 51 个，`operator` 绑定 40 个（37 业务 + 3 只读）。
- 旧码迁移：`user:list→user:read`、`role:list→role:read`、`permission:list→permission:read`（原地改名优先；新旧并存则合并 `role_permissions` 后删旧）。
- 旧通配符码清理：删除 `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` 及其 `role_permissions`。
- 所有业务表数据保持不变；`created_by` / `uploaded_by` 仅记录用途，不做数据级权限。

### 3.5 物理模型维护约定

- 表结构变更必须走 Alembic 迁移，并同步更新本计划 3.1/3.2/3.3。
- 新增模块时在 `alembic/env.py` 导入 ORM 模型，并在 `init_data.py` 中导入以保证 `Base.metadata` 完整。
- SQLite 与 MySQL 类型差异通过 `.with_variant()` 处理（如主键 BigInteger/Integer）。

## 4. 任务分解

### Task 1: 确认并固化数据库现状文档

**Files:**
- Modify: `docs/design/plans/database-plan.md`（本节即交付物，后续若有表结构变更同步更新）
- Read: `src/core/base_model.py`、`src/modules/*/model.py`、`alembic/versions/`

**Interfaces:**
- Consumes: 各模块 ORM 定义
- Produces: 类图与 ER 模型事实基线，供各模块计划引用

- [ ] **Step 1: 核对 ORM 字段与本文档 ER 一致**

Run: `for m in user role permission provider model prompt knowledge tool agent; do echo "== $m"; grep -n "mapped_column\|Table(" src/modules/$m/model.py; done`
Expected: 字段名、长度、可空性与 3.2 一致；发现偏差直接修订本文档。

- [ ] **Step 2: 确认 V2 无迁移脚本新增**

Run: `git status --short alembic/versions`
Expected: 无新增/修改迁移文件（V2 不改表结构）。

- [ ] **Step 3: Commit**

```bash
git add docs/design/plans/database-plan.md
git commit -m "docs: 新增数据库设计计划书（类图与ER模型）"
```

### Task 2: SQLite 外键约束与关联清理

> 本任务是 `PermissionService.delete_permission` 与 `RoleService.delete_role` 关联清理及 SQLite 外键开启的**唯一实现与提交位置**；`permission-plan.md` Task 3 与 `role-plan.md` Task 1 只做验证，不再重复修改服务代码。

**Files:**
- Modify: `src/infra/database.py`
- Modify: `src/modules/permission/service.py`
- Modify: `src/modules/role/service.py`
- Test: `test/test_rbac_authorization.py`（或 `test/test_rbac_sync.py`）

**Interfaces:**
- Consumes: `engine`（`AsyncEngine`）
- Produces: SQLite 连接启用 `PRAGMA foreign_keys=ON`；`PermissionService.delete_permission(permission_id: int) -> None` 与 `RoleService.delete_role(role_id: int) -> None` 显式删除关联记录后删除主记录

- [ ] **Step 1: 写失败测试（AC-21）**

```python
@pytest.mark.asyncio
async def test_delete_permission_cleans_role_permissions(client, admin_headers, db_session, bound_permission):
    res = await client.delete(f"/api/v1/permissions/{bound_permission.id}", headers=admin_headers)
    assert res.json()["code"] == 200
    assert await count_role_permissions_by_permission(db_session, bound_permission.id) == 0

@pytest.mark.asyncio
async def test_delete_role_cleans_associations(db_session):
    # 创建角色并绑定权限/用户 → RoleService(db).delete_role(role.id)
    # 断言 user_roles 与 role_permissions 中该 role_id 记录数为 0
    ...
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_authorization.py -k "delete_permission_cleans or delete_role_cleans" -v`
Expected: FAIL，`role_permissions`/`user_roles` 仍残留记录。

- [ ] **Step 3: 实现外键开启与显式清理**

- `src/infra/database.py`：对 `engine.sync_engine` 注册 `event.listens_for(..., "connect")`，当连接方言为 `sqlite` 时执行 `PRAGMA foreign_keys=ON`。
- `PermissionService.delete_permission`：先 `DELETE FROM role_permissions WHERE permission_id = :id` 再删权限。
- `RoleService.delete_role`：先删除 `user_roles` 与 `role_permissions` 中该角色关联，再删角色。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_rbac_authorization.py -k "delete_permission_cleans or delete_role_cleans" -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/infra/database.py src/modules/permission/service.py src/modules/role/service.py test/test_rbac_authorization.py
git commit -m "rbac: SQLite开启外键约束并清理权限角色关联"
```

## 5. 验收对照

| AC | 覆盖任务 | 说明 |
|----|---------|------|
| AC-12 | 各模块 `data-sync-plan.md` | 旧库权限码与通配符同步 |
| AC-21 | Task 2 | 删除权限后关联清理；SQLite 外键开启 |
| AC-11 | `test-plan.md` Task 6 | 表结构不变，业务 CRUD 回归 |
