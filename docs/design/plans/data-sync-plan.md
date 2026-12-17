# 权限数据初始化与存量同步 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按 PRD 6.2.1 权限目录更新初始化数据，提供幂等的 RBAC 同步入口 `init_data.py --sync-rbac`，并改造 `bootstrap_db.py` 使旧库升级时自动完成权限码迁移与默认授权补齐。

**Architecture:** 后端权限目录唯一来源为 `src/core/permissions.py`（见 `authorization-plan.md`）：`PERMISSION_DEFS`（51 条）、`ALL_PERMISSION_CODES`、`BUSINESS_PERMISSION_CODES`、`DEFAULT_ROLE_CODES`（admin 51 / operator 40）；`init_data.py` 直接导入这些常量，不再另行维护权限副本，并承载同步逻辑 `sync_rbac(db) -> dict[str, int]`；全量初始化在有用户时仍执行权限/角色维度对账；`bootstrap_db.py` 在已有库（缺 `alembic_version` 的已有库路径与 `alembic upgrade head` 成功路径）调用 `python init_data.py --sync-rbac`，失败则中止；`src/infra/database.py` 开启 SQLite 外键。

**Tech Stack:** Python 3.13、SQLAlchemy 2.0 async、aiosqlite、SQLite/MySQL、Alembic、subprocess 引导脚本。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（5.2、5.4、FR-3、AC-12、AC-21）

## Global Constraints

- 预置权限码 51 个；`admin` 首次初始化显式绑定全部 51 个；`operator` 绑定 40 个（37 业务码 + `user:read`、`role:read`、`permission:read`）。
- 旧码更名：`user:list→user:read`、`role:list→role:read`、`permission:list→permission:read`（原地更新优先；并存时合并关联后删旧）。
- 移除 V1 旧通配符码：`agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` 及其角色关联。
- 同步只管理 6.2.1 预置目录；不删除管理员自建的通配符/自定义权限码（上述 V1 旧通配符码与 3 个旧码除外）。
- 不回收管理员手动调整过的授权（`admin` 仅追加本次新建的缺失预置码；`operator` 仅在无任何业务码的存量迁移态补齐 37 个业务码，已迁移后不再追加/回收）；不修改自定义角色；`admin`/`operator` 缺失时按 5.4 创建并授权。
- 初始化/同步幂等；对 V1 初始库同步一次后：`admin` 51 码、`operator` 40 码，旧码与旧通配符码不存在，无孤儿关联。
- `start.bat` 保持 GBK + CRLF，不修改其编码/换行。

## Review Focus

- 旧库中 `user:list` 与 `user:read` 同时存在：期望角色对两者的关联合并到 `user:read`，`user:list` 被删除，无重复关联。
- 旧库中管理员给 `admin` 角色加了自定义权限码或删了某个预置码后重复同步：期望自定义码保留、被删的预置码不会因“补齐缺失码”误伤管理员手动调整——补齐仅针对缺失的预置权限记录，不强制回填角色绑定；`admin` 角色仅追加“新创建出来的缺失预置权限”；`operator` 仅在存量迁移态（尚无任何业务码）一次性补齐 37 个业务码；管理员从已迁移的 `operator` 移除业务码后再次同步不得加回。
- 旧库中 `operator` 不存在：期望创建并绑定 40 码；自定义角色（如 `viewer`）授权保持不变。
- 空数据库执行 `--sync-rbac` 且表不存在：期望先建表再同步，或给出明确错误；选定：`--sync-rbac` 入口先惰性 `create_all` 所需 RBAC 表，保证可独立运行。
- `bootstrap_db.py` 中同步命令失败：期望非零退出并打印错误，不静默跳过、不报告“已是最新”。
- SQLite 下删除预置权限/角色：关联表不残留（FR-3.5）。

---

## 1. 架构设计

### 1.1 同步流程（`init_data.py`）

入口：
- `python init_data.py`：`create_all` → `sync_rbac(db)`（无论是否已有用户）→ 业务演示数据仅在对应表为空时写入。
- `python init_data.py --sync-rbac`：`create_all`（RBAC 表）→ `sync_rbac(db)` → 退出（不写业务演示数据）。
- 供测试/其他脚本复用：`async def sync_rbac(db: AsyncSession) -> dict[str, int]`；返回 `{"admin_permissions": 51, "operator_permissions": 40}`（实际计数）。

`sync_rbac` 算法（单事务）：
1. **旧码迁移**：对 3 组 `(old, new)`：
   - 若 `old` 存在且 `new` 不存在：原地改 `Permission.code = new`（保留 id 与 `role_permissions`）。
   - 若两者都存在：复制 `role_permissions(role_id, old_id)` 到 `(role_id, new_id)`（忽略冲突）后删除 `old` 及其关联。
2. **旧通配符码清理**：删除 `code IN ('agent:*','model:*','prompt:*','knowledge:*','tool:*')` 的权限及其 `role_permissions`。
3. **预置码补齐**：按 `PERMISSION_DEFS` 插入缺失的 51 个权限（`code`、`name`、`description`）；记录新创建的码集合 `created_codes`。
4. **角色确保与授权**：
   - `admin` 不存在则创建（code=`admin`, name=`管理员`, description 同 `ROLE_DEFS`），并绑定全部 51 码；若已存在，仅追加 `created_codes` 的绑定（保证旧库补齐的缺失预置码加入 `admin`），不回收既有授权。
   - `operator` 不存在则创建（code=`operator`, name=`运营人员`）并绑定 40 码；若已存在：仅当其当前**未绑定任何业务权限码**（即 V1 存量迁移态：仅有 3 个只读码或为空）时，补齐 `BUSINESS_PERMISSION_CODES` 中的 37 个业务码；若已绑定任一业务权限码，视为已完成迁移/已被管理员调整，后续同步不再追加或回收，保持管理员手动调整结果。该规则保证：旧库首次同步后 operator 为 40 码（3 只读 + 37 业务）；管理员此后在角色页移除某业务码，再次同步不会被加回。
   - 自定义角色不做任何变更。
   - 关于“管理员手动调整”：若管理员在角色页把某个预置码从 `admin` 移除，`created_codes` 只含本次新插入的记录，因此不会重新加回；若管理员删的是 `permissions` 表中的预置记录，再次同步会重建该权限记录并按规则 ③ 加入 `admin`（符合 FR-3.4 ③），此后不再重复。
5. **孤儿关联清理**：删除 `role_permissions` 中 `role_id` 不存在于 `roles` 或 `permission_id` 不存在于 `permissions` 的残留行（以及 `user_roles` 中 `user_id`/`role_id` 不存在于对应主表的行），保证 AC-12“无孤儿关联”。
6. 返回统计。

**幂等性**：重复执行时，步骤 1/2/5 无目标，步骤 3 `created_codes` 为空，步骤 4 无新增绑定，数据库无变化。

### 1.2 `bootstrap_db.py` 触发路径（FR-3.7）

> 基线来源说明：`bootstrap_db.py` 当前为仓库**未跟踪的新文件**（`git status` 显示 `?? bootstrap_db.py`），下述“情况 1～4”分支结构以其现有源码为准，本计划只在其上新增 RBAC 同步调用，不改变其原有分支判定与备份重建逻辑。实施前请以工作区中的实际文件为准（若其尚未纳入版本库，改造后需一并提交）。

```
情况 2（缺 alembic_version）:
  if 无用户: build_fresh()
  else:
    alembic stamp head
    run("init_data.py", "--sync-rbac")   # 新增
情况 3（正常升级）:
  alembic upgrade head 成功
  run("init_data.py", "--sync-rbac")     # 新增；returncode != 0 时抛错，main 返回非零
情况 4（迁移失败）:
  rebuild_from_backup() → build_fresh()（init_data.py 全量，已含同步）
情况 1（全新库）:
  build_fresh()（无需额外同步）
```

- 新增辅助 `def sync_rbac_subprocess() -> None`：内部执行 `run("init_data.py", "--sync-rbac")`；`run(..., check=True)` 失败抛 `CalledProcessError`，`main` 的 `except` 输出 `[错误]` 并 `sys.exit(1)`，实现“不得静默跳过”。

### 1.3 数据库连接（FR-3.5）

- `src/infra/database.py` 监听 `engine.sync_engine` 的 `connect` 事件，SQLite 方言执行 `PRAGMA foreign_keys=ON`。
- 角色/权限删除服务显式清理关联表（见 `database-plan.md` Task 2、`role-plan.md`、`permission-plan.md`）。

## 2. UI 设计

- 权限管理页面（`/system/permissions`，原型 `docs/ui/v9_system.html`）：展示 51 个新权限码目录，按资源分组或搜索；创建/编辑弹窗提示格式要求（`资源:动作`、通配符 `*` / `资源:*`）。
- 角色管理页面（`/system/roles`）：分配权限弹窗列出 51 码并按资源分组；`admin` 默认可看到全部权限勾选，`operator` 可见 40 项勾选。
- 初始化后管理员登录进入系统管理，用户/角色/权限页面数据与 5.4 一致。

## 3. 数据库设计

### 3.1 概念模型（类图）

```mermaid
classDiagram
    class User {
      +int id
      +str username
      +str email
      +bool is_active
      +bool is_superuser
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
    User "N" -- "N" Role : user_roles
    Role "N" -- "N" Permission : role_permissions
```

### 3.2 物理模型（ER 模型）

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : has
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : has

    USERS {
      BIGINT id PK
      VARCHAR(50) username UK
      VARCHAR(100) email UK
      VARCHAR(255) hashed_password
      BOOL is_active
      BOOL is_superuser
      DATETIME last_login
    }
    ROLES {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
      VARCHAR(200) description
    }
    PERMISSIONS {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
      VARCHAR(200) description
    }
    USER_ROLES {
      BIGINT user_id PK,FK
      BIGINT role_id PK,FK
    }
    ROLE_PERMISSIONS {
      BIGINT role_id PK,FK
      BIGINT permission_id PK,FK
    }
```

### 3.3 预置权限目录（51 个）

`PERMISSION_DEFS` 定义（`code` / `name`）：

| 资源 | code → name |
|------|-------------|
| user | `user:read` 查看用户；`user:create` 创建用户；`user:update` 修改用户（预留）；`user:delete` 删除用户；`user:assign` 分配角色 |
| role | `role:read` 查看角色；`role:create` 创建角色；`role:update` 修改角色；`role:delete` 删除角色；`role:assign` 分配权限 |
| permission | `permission:read` 查看权限；`permission:create` 创建权限；`permission:update` 修改权限；`permission:delete` 删除权限 |
| provider | `provider:read` 查看供应商；`provider:create` 创建供应商；`provider:update` 修改供应商；`provider:delete` 删除供应商；`provider:test` 测试供应商连接 |
| model | `model:read` 查看模型；`model:create` 创建模型；`model:update` 修改模型；`model:delete` 删除模型 |
| prompt | `prompt:read` 查看 Prompt；`prompt:create` 创建 Prompt；`prompt:update` 修改 Prompt；`prompt:delete` 删除 Prompt；`prompt:publish` 发布 Prompt；`prompt:rollback` 回滚 Prompt |
| knowledge | `knowledge:read` 查看知识库；`knowledge:create` 创建知识库；`knowledge:update` 修改知识库；`knowledge:delete` 删除知识库；`knowledge:upload` 上传文档；`knowledge:retry` 重试文档；`knowledge:test` 检索测试 |
| tool | `tool:read` 查看工具；`tool:create` 创建工具；`tool:update` 修改工具；`tool:delete` 删除工具；`tool:enable` 启用工具；`tool:disable` 禁用工具；`tool:test` 测试工具 |
| agent | `agent:read` 查看 Agent；`agent:create` 创建 Agent；`agent:update` 修改 Agent；`agent:delete` 删除 Agent；`agent:start` 启动 Agent；`agent:stop` 停止 Agent；`agent:publish` 发布 Agent；`agent:rollback` 回滚 Agent |

描述（`description`）简述适用范围，例如 `agent:create` → “创建 Agent”；`user:update` → “预留：用户信息修改”。

### 3.4 角色授权矩阵

| 角色 | 授权 | 数量 |
|------|------|------|
| `admin` | 全部 51 码 | 51 |
| `operator` | provider/model/prompt/knowledge/tool/agent 全部动作（37）+ `user:read`、`role:read`、`permission:read` | 40 |

### 3.5 存量库同步预期

| 对象 | 同步前（V1 初始库） | 同步后 |
|------|-------------------|--------|
| `permissions` | `user:list`、`role:list`、`permission:list` + 9 条旧通配符/动作码（共 12 条） | 51 条预置码；3 个旧码已更名；5 个旧通配符码已删除 |
| `admin` 角色权限 | 12 条（含通配符） | 51 条 |
| `operator` 角色权限 | 3 条只读码 | 40 条 |
| `role_permissions` / `user_roles` 孤儿行 | 可能存在 | 0（由 `sync_rbac` 步骤 5 清理） |

> 数量说明：V1 `PERM_DEFS` 12 条中 `user:list/role:list/permission:list` 更名后保留，`user:create/user:update/user:delete/role:assign` 本就是新码，`agent:*` 等 5 条通配符删除；缺失的预置码同步补齐并加入 `admin`。

## 4. 任务分解

### Task 1: 权限目录导入与 `sync_rbac`

**Files:**
- Modify: `src/core/permissions.py`（补充 `DEFAULT_ROLE_CODES`，与 `PERMISSION_DEFS` 同属后端唯一目录）
- Modify: `init_data.py`（导入常量，不再定义本地 `PERM_DEFS`）
- Test: `test/test_rbac_sync.py`

**Interfaces:**
- Consumes: `src/core/permissions.py` 的 `PERMISSION_DEFS: list[tuple[str, str, str]]`（51 条）、`ALL_PERMISSION_CODES: set[str]`、`BUSINESS_PERMISSION_CODES: set[str]`、`DEFAULT_ROLE_CODES: dict[str, set[str]]`（`admin` 51、`operator` 40）；ORM 模型 `User`、`Role`、`Permission`、`user_roles`、`role_permissions`
- Produces:
  - `async def sync_rbac(db: AsyncSession) -> dict[str, int]`
  - `async def seed_auth(db: AsyncSession) -> None`（创建演示管理员用户仅当 `users` 为空时；总是调用 `sync_rbac`）

- [ ] **Step 1: 写失败测试（新库 + 幂等）**

```python
@pytest.mark.asyncio
async def test_sync_rbac_fresh_db_and_idempotent(db_session):
    result = await sync_rbac(db_session)
    assert result["admin_permissions"] == 51
    assert result["operator_permissions"] == 40
    first = await snapshot_rbac(db_session)
    await sync_rbac(db_session)
    assert await snapshot_rbac(db_session) == first
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_sync.py -k fresh_db_and_idempotent -v`
Expected: FAIL（`sync_rbac` 不存在 / 旧常量 12 条）。

- [ ] **Step 3: 实现常量导入与 `sync_rbac`**

- `src/core/permissions.py` 按 3.3 定义 `PERMISSION_DEFS` 51 条及 `DEFAULT_ROLE_CODES`（`admin` 51、`operator` 40）；`init_data.py` 通过 `from src.core.permissions import PERMISSION_DEFS, ALL_PERMISSION_CODES, BUSINESS_PERMISSION_CODES, DEFAULT_ROLE_CODES` 复用，删除旧 `PERM_DEFS`（12 条）。
- 实现 1.1 六步算法（含孤儿关联清理）；使用 `select` 查询并在同一事务内 flush；`admin`/`operator` 角色缺失时创建；`operator` 补齐仅在“未绑定任何业务码”的存量迁移态触发。
- `seed_auth`：删除“存在用户则整体跳过”的早退；创建默认管理员用户仍以 `get_by_username("admin")` 幂等判断；随后调用 `sync_rbac`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_rbac_sync.py -k fresh_db_and_idempotent -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add init_data.py test/test_rbac_sync.py
git commit -m "rbac: 更新51个权限目录与幂等同步逻辑"
```

### Task 2: 存量旧库迁移测试（AC-12）

**Files:**
- Modify: `init_data.py`（迁移逻辑完善）
- Test: `test/test_rbac_sync.py`

**Interfaces:**
- Consumes: `sync_rbac`
- Produces: 旧码更名、并存合并、通配符清理、不回收手动授权、自建码保留

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_sync_rbac_migrates_v1_database(db_session):
    # 构造 V1 权限：user:list/role:list/permission:list + 通配符 agent:* ... + 自定义 custom:x
    # operator 绑定 3 个旧只读码；admin 绑定 12 条 + 自定义码；自定义角色 viewer 绑定 user:list
    # 额外构造存量孤儿行：role_permissions 插入不存在的 role_id/permission_id 各一条，user_roles 插入不存在的 user_id 一条
    await sync_rbac(db_session)
    codes = await all_permission_codes(db_session)
    assert "user:list" not in codes and "agent:*" not in codes and "custom:x" in codes
    assert await role_permission_count(db_session, "admin") == 51 + 1
    assert await role_permission_count(db_session, "operator") == 40
    assert await viewer_permissions(db_session) == {"user:read"}
    assert await count_orphan_role_permissions(db_session) == 0
    assert await count_orphan_user_roles(db_session) == 0

@pytest.mark.asyncio
async def test_sync_rbac_merges_duplicate_old_and_new_codes(db_session):
    # 同时存在 user:list 与 user:read，且不同角色分别绑定
    await sync_rbac(db_session)
    assert await role_has_code(db_session, "viewer", "user:read") is True
    assert "user:list" not in await all_permission_codes(db_session)

@pytest.mark.asyncio
async def test_sync_rbac_does_not_revoke_manual_adjustments(db_session):
    # 管理员手动从 admin 移除某预置码、给 admin 加自定义码后同步
    await sync_rbac(db_session)
    assert await role_has_code(db_session, "admin", "agent:create") is False
    assert await role_has_code(db_session, "admin", "custom:x") is True
    # 管理员手动从 operator 移除一个业务码（如 agent:create）后再次同步：不得加回
    await remove_role_permission(db_session, "operator", "agent:create")
    await sync_rbac(db_session)
    assert await role_has_code(db_session, "operator", "agent:create") is False
    assert await role_permission_count(db_session, "operator") == 39
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_rbac_sync.py -k "migrates_v1 or merges_duplicate or does_not_revoke" -v`
Expected: FAIL（缺少迁移/合并/保留逻辑）。

- [ ] **Step 3: 实现迁移细节**

- 旧码：`old` 存在且 `new` 存在时，用 `INSERT ... ON CONFLICT` 语义（SQLAlchemy 先查重再插）合并 `role_permissions`，再删除 `old` 及其关联；仅 `old` 存在时更新 `code`。
- 旧通配符码：删除前先删 `role_permissions` 对应行。
- `admin` 授权仅追加 `created_codes`；`operator` 仅在存量迁移态（无任何业务码）追加 37 个业务码；两者均绝不删除/回收既有绑定，也不在已迁移态重复追加被手动移除的码。
- `sync_rbac` 仅处理预置目录与旧码/旧通配符码，其余权限码原样保留。
- 孤儿清理：通过 `NOT EXISTS`/左连接子查询删除 `role_permissions` 与 `user_roles` 中引用的主记录不存在的行；在开启外键的库中这些行本应不存在，此步骤保证存量 SQLite 未开启外键时产生的脏数据被清理。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_rbac_sync.py -v`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add init_data.py test/test_rbac_sync.py
git commit -m "rbac: 实现旧库权限码迁移与通配符清理"
```

### Task 3: CLI 入口 `--sync-rbac`

**Files:**
- Modify: `init_data.py`
- Test: `test/test_rbac_sync.py`

**Interfaces:**
- Produces: `main(argv: list[str] | None = None) -> None`；`python init_data.py --sync-rbac` 仅执行 RBAC 同步与建表

- [ ] **Step 1: 写测试**

```python
@pytest.mark.asyncio
async def test_full_init_always_syncs_rbac_even_if_users_exist(monkeypatch):
    # 已有用户的情况下执行 seed_auth，仍应补齐 51 码并保持用户数不变
    ...
```

- [ ] **Step 2: 实现 CLI 参数解析**

- `main()` 使用 `argparse` 解析 `--sync-rbac`；全量初始化路径同样调用 `sync_rbac`；
- `--sync-rbac` 先 `Base.metadata.create_all`（或仅 RBAC 表）再同步，输出统计（如 `[sync-rbac] 权限 51, admin 51, operator 40`）。

- [ ] **Step 3: 手工验证**

Run: `python init_data.py --sync-rbac`（在测试库/备份副本上）或依赖 pytest
Expected: 退出码 0，重复执行无新增。

- [ ] **Step 4: Commit**

```bash
git add init_data.py test/test_rbac_sync.py
git commit -m "rbac: 新增init_data --sync-rbac同步入口"
```

### Task 4: `bootstrap_db.py` 已有库自动同步（FR-3.7）

**Files:**
- Modify: `bootstrap_db.py`
- Test: `test/test_rbac_sync.py`（可使用临时脚本/子进程测试 bootstrap 辅助函数）

**Interfaces:**
- Produces: `def sync_rbac_subprocess() -> None`（运行 `init_data.py --sync-rbac`，非零退出抛 `CalledProcessError`）

- [ ] **Step 1: 实现改造**

- 情况 2（有用户、缺 `alembic_version`）：`stamp head` 后调用 `sync_rbac_subprocess()`。
- 情况 3（`upgrade head` 成功）：调用 `sync_rbac_subprocess()`。
- 失败不捕获为成功：让 `CalledProcessError` 传播到 `__main__` 的异常处理，打印 `[错误]` 并 `sys.exit(1)`。

- [ ] **Step 2: 验证**

Run: `python bootstrap_db.py`（当前仓库已有库，幂等）
Expected: 输出显示同步结果，退出码 0；`permissions` 表为 51 条（在备份后验证，勿破坏本地演示数据可先复制 `chenguang.db`）。

- [ ] **Step 3: Commit**

```bash
git add bootstrap_db.py test/test_rbac_sync.py
git commit -m "rbac: bootstrap_db已有库升级时自动同步权限数据"
```

### Task 5: 权限管理页展示新目录（与 `permission-plan.md` 协同）

**Files:**
- Verify: `app/src/pages/system/Permissions.tsx`
- Modify: `app/src/services/mock/data/system.ts`（同步 51 码，可选但建议）

**Interfaces:**
- Consumes: `GET /api/v1/permissions/search`、`GET /api/v1/permissions/`
- Produces: 页面无需新增接口即可展示新目录与分配新权限码

- [ ] **Step 1: 手动/构建验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 2: Commit**

```bash
git add app/src/services/mock/data/system.ts
git commit -m "frontend: 同步Mock权限目录为51个新权限码"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-12 | Task 1～4 |
| AC-16 | Task 5 + `frontend-permission-plan.md` |
| AC-21 | `database-plan.md` Task 2 |
