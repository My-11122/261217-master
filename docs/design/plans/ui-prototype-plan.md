# UI 原型设计 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 基于现有 HTML + CSS + 原生 JavaScript 静态原型（`docs/ui/`）更新 V2 RBAC 相关页面原型：403 无权限页、权限目录与角色授权、供应商管理入口、工具编辑页，以及菜单/按钮按权限显隐的交互示范，作为前端实现与验收的视觉基线。

**Architecture:** 原型为单文件静态 HTML（内联 CSS/JS，无构建依赖），视觉与布局沿用现有 `docs/ui/v1_dashboard.html` 的蓝色系样式体系（不推倒重做 v1～v9）；每个业务模块一个原型文件（`v1`～`v9`），V2 新增 `v0_login.html`（登录页）与 `v10_forbidden.html`（403 页）；原型中通过模拟权限对象（`currentUser.permissions`）切换不同角色视图，验证菜单/路由/按钮显隐规则。`docs/design/ui/ChenguangAgentDesign.md` 为既有未跟踪参考文档，其令牌摘要已写入本计划，不纳入本次提交。

**Tech Stack:** HTML5、CSS3（Flex/Grid、CSS 变量）、原生 JavaScript（ES6，无框架）、可选 Playwright 截图（人工验收）。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（FR-4、6.4.1、6.4.2、AC-13、AC-19、AC-20）；样式基线：`docs/ui/v1_dashboard.html` `:root` 变量

## Global Constraints

- 仅 PC 端页面（无移动端/小程序适配要求）；桌面 12 栅格、侧边栏 240px。
- 样式令牌沿用 `docs/ui/v1_dashboard.html` 现有 `:root` 定义：`--sidebar-dark:#0F172A`、`--accent:#2563EB`、`--main-bg:#F1F5F9`、白色卡片（圆角 8px / 6px / 4px 分层）、表格隔行浅色背景；错误/删除为红色文本按钮。不采用 `ChenguangAgentDesign.md` 的 `#2C3E50/#EFA47F` 色板，也不重写既有原型视觉。
- 原型文件位于 `docs/ui/`，不引入 npm 构建或外部 CDN 依赖（可离线打开）。
- 原型中的权限规则必须与 PRD 6.4.1/6.4.2 完全一致，包括跨权限依赖组合条件。
- 原型只做静态演示，不连接真实后端；Mock 数据可写死在文件内。
- 本次只交付文档计划，不在此阶段改写 HTML 代码（任务由实现阶段执行）。

## Review Focus

- 原型菜单权限切换：无权限项从 DOM 移除而非仅隐藏为灰色，防止误以为可点击。
- 仅有 `provider:read` 的模拟用户：“模型管理”下仍能看到“供应商管理”入口，点击进入供应商页而不出现 403。
- 仅有 `agent:start` 的用户：停止态 Agent 显示“启动”，运行态不显示“停止”按钮。
- 403 页面“返回首页”可在静态原型中演示跳转回 `v1_dashboard.html`。
- 按钮禁用条件与权限依赖：分配角色按钮在无 `role:read` 时隐藏；创建模型按钮在无 `provider:read` 时隐藏。

---

## 1. 架构设计

### 1.1 原型与页面映射

| 原型文件 | 覆盖模块 | V2 变更 |
|---------|---------|---------|
| `docs/ui/v0_login.html`（新增） | 登录页 | 新增静态原型：验证码 + 用户名 + 密码、错误提示、加载态 |
| `docs/ui/v1_dashboard.html` | 工作台、登录态布局（个人中心 `/profile` 暂无独立原型，沿用该布局与样式） | 侧边栏同步权限过滤示意与供应商入口 |
| `docs/ui/v2_agents.html` | Agent 列表/详情/创建/版本 | 按钮按 6.4.2 显隐（创建/编辑/删除/启停/回滚） |
| `docs/ui/v3_models.html` | 模型管理 | 新增“供应商管理”入口与供应商管理页/弹窗（创建/编辑/删除/测试连接）；模型创建/编辑按钮组合条件 |
| `docs/ui/v4_prompts.html` | Prompt 管理 | 创建/编辑/删除/发布/回滚按钮显隐 |
| `docs/ui/v5_kb.html` | 知识库、文档、分段 | 创建/编辑配置/删除/上传/重试/检索测试与文档分段操作显隐 |
| `docs/ui/v6_tools.html` | 工具管理 | 创建/编辑/删除/启停/测试显隐；新增编辑页（回填表单）原型 |
| `docs/ui/v7_conversations.html` | 对话日志 | 仅登录可见，无变更 |
| `docs/ui/v8_analytics.html` | 数据统计 | 仅登录可见，无变更 |
| `docs/ui/v9_system.html` | 用户/角色/权限/API密钥/审计/告警/系统配置 | 权限目录更新为 51 码；角色分配权限弹窗按资源分组；分配角色/权限按钮组合条件 |
| `docs/ui/v10_forbidden.html`（新增） | 403 无权限页 | 新增 |

### 1.2 原型交互架构（单文件内）

- 顶部/侧边栏提供演示用“角色切换器”（仅原型可见）：`admin（超管）`、`operator（40 码）`、`agent_reader（仅 agent:read）`、`provider_reader（仅 provider:read）`、`no_permission（无权限）`。
- 切换角色后，JS 按权限规则重新计算菜单可见项、按钮显隐与当前页访问结果（无权页面展示内嵌 403 视图或跳转 `v10_forbidden.html?from=...`）。
- 权限判定实现与前端 `hasPermission` 一致（超管、精确、`资源:*`、`*`）。
- 原型不持久化登录态；刷新重置为 `admin`。

### 1.3 组件与规范

- 表格行操作按钮：默认文本按钮，删除为红色文本无背景；hover 显示操作。
- 弹窗：确认删除居中弹窗、确认按钮红色；分配权限弹窗为资源分组多选列表。
- 空状态/加载态：列表加载骨架；无权限页面为独立卡片。
- 可访问性：对比度 ≥ 4.5:1，按钮含 `title`/`aria-label`，语义化 `<nav>`、`<main>`、`<header>`。

## 2. UI 设计

### 2.0 登录页（`v0_login.html`）

- 布局：左侧品牌区（沿用现有登录页/工作台配色）+ 右侧登录卡片；字段用户名、密码、验证码输入框 + 验证码图片（点击刷新）；“登录”主按钮（`--accent:#2563EB`）。
- 交互（原生 JS 模拟）：必填校验、验证码刷新占位、错误提示条（验证码错误/密码错误等）、提交加载态“登录中...”；成功后跳转 `v1_dashboard.html`（模拟 `/`）。
- 验收：离线打开可操作；错误态与加载态可见；色板与 `v1_dashboard.html` 一致。

### 2.1 403 页面（`v10_forbidden.html`）

```
┌─────────────────────────────────────────┐
│            [禁止/锁图标]                 │
│              403 无权限                  │
│       抱歉，您没有权限访问该页面          │
│        [ 返回首页 ]  [ 退出登录 ]        │
└─────────────────────────────────────────┘
```

- 垂直水平居中，卡片宽度约 420px，页面背景 `--main-bg:#F1F5F9`，卡片白色圆角 8px，主按钮 `--accent:#2563EB`。
- 从 URL 查询参数 `?from=/models/create` 可展示受限路径（可选演示）。

### 2.2 权限管理目录（`v9_system.html` 权限管理页）

- 表格列：ID、权限码（等宽字体）、名称、描述、创建时间、操作（编辑/删除）。
- 按资源分组或资源徽标着色（user/role/permission/provider/model/prompt/knowledge/tool/agent 九类）。
- 新增/编辑弹窗字段：权限码（提示格式 `资源:动作`，允许 `*` 与 `资源:*`）、名称、描述；前端校验失败提示“权限码格式非法”。
- 角色管理 → 分配权限弹窗：按资源分组折叠/复选，显示已选计数（如 `已选 40/51`）。

### 2.3 供应商管理（`v3_models.html` 内）

- 侧边栏“模型管理”下新增“供应商管理”子入口，面包屑“模型管理 > 供应商管理”。
- 页面：顶部“添加供应商”按钮；卡片/表格展示名称、类型、状态（已连接/断开/错误）、Endpoint、操作（测试连接/编辑/删除）。
- 测试连接按钮调用模拟结果（成功/失败 Toast）；无 `provider:test` 权限时隐藏。

### 2.4 工具编辑页（`v6_tools.html` 内）

- 路由 `/tools/:id/edit` 对应原型视图：标题“编辑工具”，表单回填工具名称/描述/类型/配置/Function Definition，底部“保存/取消”。
- 由列表/详情“编辑”按钮跳转；保存后返回列表并 Toast 成功。

### 2.5 菜单与按钮权限演示

- 菜单项遵循 `frontend-permission-plan.md` 1.4 规则；原型角色切换器可直观验证。
- 按钮显隐严格对照 PRD 6.4.2：包含组合依赖（如分配角色需 `user:assign && role:read && user:read`；分配权限需 `role:assign && permission:read`；创建/编辑模型需 `provider:read`）。

## 3. 数据库设计

### 3.1 概念模型（原型展示的数据对象类图）

```mermaid
classDiagram
    class PrototypeUser {
      +number id
      +string username
      +boolean is_superuser
      +string[] roles
      +string[] permissions
    }
    class PrototypeRole {
      +number id
      +string code
      +string name
      +number permissionCount
    }
    class PrototypePermission {
      +number id
      +string code
      +string name
      +string resource
    }
    class PrototypeProvider {
      +number id
      +string name
      +string type
      +string status
      +string endpoint
    }
    PrototypeUser "N" -- "N" PrototypeRole : roles
    PrototypeRole "N" -- "N" PrototypePermission : permissions
    PrototypeProvider "1" -- "N" PrototypeModel : owns
    class PrototypeModel {
      +number id
      +string name
      +string model_id
      +number provider_id
    }
```

### 3.2 物理模型（原型 Mock 与真实表字段对应 ER）

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : has
    ROLES ||--o{ ROLE_PERMISSIONS : has
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : has
    MODEL_PROVIDERS ||--o{ MODELS : provides

    USERS {
      BIGINT id PK
      VARCHAR(50) username UK
      BOOL is_superuser
    }
    ROLES {
      BIGINT id PK
      VARCHAR(100) code UK
      VARCHAR(100) name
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
    MODEL_PROVIDERS {
      BIGINT id PK
      VARCHAR(100) name
      VARCHAR(50) type
      VARCHAR(50) status
      VARCHAR(500) endpoint
    }
    MODELS {
      BIGINT id PK
      VARCHAR(100) name
      VARCHAR(100) model_id UK
      BIGINT provider_id FK
    }
```

- 原型 Mock 字段与真实表字段同名/同义；不在原型中发明后端不存在的字段（如权限 `resource` 由 `code` 冒号前段推导，仅作展示分组）。

## 4. 任务分解

### Task 0: 新增登录页原型

**Files:**
- Create: `docs/ui/v0_login.html`

**Interfaces:**
- Consumes: `docs/ui/v1_dashboard.html` 现有 `:root` 样式变量
- Produces: 独立静态登录页原型（可离线打开，含校验、错误提示、加载态、跳转占位）

- [ ] **Step 1: 编写静态原型结构**

按 2.0 布局实现用户名/密码/验证码表单与原生 JS 交互；验证码图片使用内联 SVG/Canvas 占位、点击刷新；“登录”成功后 `location.href='v1_dashboard.html'`。

- [ ] **Step 2: 人工验收**

Run: 浏览器打开 `docs/ui/v0_login.html`
Expected: 必填校验与错误提示可见、登录按钮加载态生效、色板与 `v1_dashboard.html` 一致。

- [ ] **Step 3: Commit**

```bash
git add docs/ui/v0_login.html
git commit -m "docs(ui): 新增登录页静态原型"
```

### Task 1: 新增 403 无权限页面原型

**Files:**
- Create: `docs/ui/v10_forbidden.html`

**Interfaces:**
- Consumes: `docs/ui/v1_dashboard.html` 现有 `:root` 样式变量
- Produces: 独立静态 403 页面（可离线打开，含返回首页与退出登录占位交互）

- [ ] **Step 1: 编写静态原型结构**

按 2.1 布局，内联 CSS 变量沿用现有蓝色系色板，页面含语义化 `<main>` 与按钮；“返回首页”指向 `v1_dashboard.html`，“退出登录”清空 `localStorage` 占位并跳转 `v0_login.html`。

- [ ] **Step 2: 人工验收**

Run: 浏览器打开 `docs/ui/v10_forbidden.html`
Expected: 卡片居中、色板与 `v1_dashboard.html` 一致、按钮可点击；窄窗口无横向滚动。

- [ ] **Step 3: Commit**

```bash
git add docs/ui/v10_forbidden.html
git commit -m "docs(ui): 新增403无权限页面原型"
```

### Task 2: 权限目录与角色授权原型更新（`v9_system.html`）

**Files:**
- Modify: `docs/ui/v9_system.html`

**Interfaces:**
- Consumes: 51 权限码目录（`authorization-plan.md` 3.3）
- Produces: 权限管理页 51 条 Mock 数据；角色管理分配权限弹窗分组多选；按钮权限组合条件演示

- [ ] **Step 1: 更新权限 Mock 与页面**

- 权限管理表格数据替换为 51 条新码（可按资源分组折叠）。
- 新增/编辑弹窗含格式校验提示与错误态展示。
- 角色管理：`admin` 51/51、`operator` 40/51；分配权限弹窗按资源分组复选并显示已选计数；分配权限按钮仅在 `role:assign && permission:read` 时显示。
- 用户管理：分配角色按钮仅在 `user:assign && role:read && user:read` 时显示，弹窗加载角色列表。

- [ ] **Step 2: 人工验收**

Run: 浏览器打开 `docs/ui/v9_system.html`，切换原型角色切换器
Expected: 权限页显示 51 条；`operator` 视图下无创建用户/分配角色/创建角色/分配权限/创建权限按钮；权限码搜索可过滤。

- [ ] **Step 3: Commit**

```bash
git add docs/ui/v9_system.html
git commit -m "docs(ui): 更新权限目录与角色授权原型"
```

### Task 3: 供应商管理与模型按钮原型（`v3_models.html`）

**Files:**
- Modify: `docs/ui/v3_models.html`

**Interfaces:**
- Consumes: `provider:*` 与 `model:*` 权限码
- Produces: 模型管理分组下“供应商管理”入口与供应商管理视图原型

- [ ] **Step 1: 更新原型**

- 侧边栏模型管理分组新增“供应商管理”子项（`provider:read`）。
- 增加供应商管理视图：列表（名称/类型/状态/Endpoint/操作）、添加/编辑弹窗、删除确认、测试连接 Toast。
- 模型列表：添加模型按钮条件 `model:create && provider:read`；编辑按钮 `model:update && model:read && provider:read`；删除 `model:delete`。

- [ ] **Step 2: 人工验收**

Run: 浏览器打开 `docs/ui/v3_models.html`，切换 `provider_reader` 与 `no_permission` 角色
Expected: `provider_reader` 可见“模型管理”分组标题与“供应商管理”入口，可查看供应商列表与详情，但创建/编辑/删除/测试连接按钮全部隐藏；`no_permission` 下模型/供应商菜单均不显示。

- [ ] **Step 3: Commit**

```bash
git add docs/ui/v3_models.html
git commit -m "docs(ui): 新增供应商管理入口与页面原型"
```

### Task 4: 工具编辑页与按钮原型（`v6_tools.html`）

**Files:**
- Modify: `docs/ui/v6_tools.html`

**Interfaces:**
- Produces: `/tools/:id/edit` 对应静态原型视图；工具列表/详情按钮权限显隐

- [ ] **Step 1: 更新原型**

- 列表/详情“编辑”按钮跳转编辑视图（由编辑按钮触发显示编辑表单并回填 Mock 数据）。
- 按钮条件：创建 `tool:create`、编辑 `tool:update && tool:read`、删除 `tool:delete`、启用/停用 `tool:enable`/`tool:disable`、测试 `tool:test`。
- 无 `tool:update` 时编辑按钮隐藏；直接展示编辑视图时呈现 403 视图。

- [ ] **Step 2: 人工验收**

Run: 浏览器打开 `docs/ui/v6_tools.html`，切换角色验证按钮
Expected: 符合 6.4.2；编辑表单可回填并“保存”回到列表。

- [ ] **Step 3: Commit**

```bash
git add docs/ui/v6_tools.html
git commit -m "docs(ui): 新增工具编辑页原型与按钮权限演示"
```

### Task 5: 其余模块原型按钮权限标注（`v1/v2/v4/v5/v7/v8`）

**Files:**
- Modify: `docs/ui/v1_dashboard.html`
- Modify: `docs/ui/v2_agents.html`
- Modify: `docs/ui/v4_prompts.html`
- Modify: `docs/ui/v5_kb.html`
- Verify: `docs/ui/v7_conversations.html`、`docs/ui/v8_analytics.html`（仅登录）

**Interfaces:**
- Consumes: PRD 6.4.2
- Produces: 所有原型按钮显隐与权限依赖一致；侧边栏菜单过滤示意统一

- [ ] **Step 1: 按模块补充权限显隐**

- `v2_agents.html`：创建 `agent:create`；编辑 `agent:update && agent:read`；删除 `agent:delete`；启停按当前状态分别 `agent:start`/`agent:stop`；回滚 `agent:rollback`。
- `v4_prompts.html`：创建/编辑/删除/发布/回滚对应码。
- `v5_kb.html`：创建/编辑配置/删除/上传文档/重试文档/检索测试、删除文档/分段、编辑分段对应码与 `knowledge:read` 依赖。
- `v1_dashboard.html`：侧边栏同步新菜单规则（含供应商入口占位）与角色切换器。

- [ ] **Step 2: 人工验收**

Run: 逐个打开原型切换 `no_permission` 角色
Expected: 仅登录菜单（工作台、对话日志、数据统计、系统管理的仅登录子项）可见，所有业务按钮隐藏；受控页面显示 403 示意。

- [ ] **Step 3: Commit**

```bash
git add docs/ui/v1_dashboard.html docs/ui/v2_agents.html docs/ui/v4_prompts.html docs/ui/v5_kb.html
git commit -m "docs(ui): 统一各模块原型按钮与菜单权限显隐"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-13 | Task 2～5 |
| AC-19 | Task 2、Task 3 |
| AC-20 | Task 4 |
| AC-16 | Task 1～5（Mock 超级管理员默认视图全量可用） |
