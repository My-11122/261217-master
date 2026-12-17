# 前端权限框架 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在前端建立统一认证状态与权限判定能力：登录/刷新加载 `/auth/me`，提供 `hasPermission(code)`，按权限过滤菜单与拦截路由，展示 403 无权限页面，统一处理 401/403，并补齐 Mock 权限数据。

**Architecture:** 新增 `AuthContext`（React Context，无新状态库）与 `PermissionGuard` 组件、权限常量文件；`App.tsx` 为受控路由包裹守卫；`DashboardLayout.tsx` 菜单按权限元数据过滤并新增“供应商管理”入口；`apiClient` 统一处理 401（清登录态跳登录）与 403（提示无权限不跳转）；Mock 模式 `getCurrentUser()` 返回超级管理员与 51 权限码。

**Tech Stack:** React 19、TypeScript 5.9（严格模式）、Vite 7、React Router v7、Tailwind CSS v4、Shadcn UI。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（FR-4、6.4.1、6.4.2、FR-1.7/1.8、AC-13～AC-19）

## Global Constraints

- 权限码与后端完全一致，集中定义在 `app/src/constants/permissions.ts`（51 码）。
- 判定规则与后端 5.3 一致：`is_superuser` 放行、精确匹配、`<resource>:*`、`*`。
- 权限加载完成前展示加载态，不得因权限列表暂为空误判 403。
- `/auth/me` 返回 401 时清除 `access_token`、`localStorage.user` 与内存权限状态并跳转 `/login`。
- HTTP 403：不清 token、不跳登录，抛出“无权限执行此操作”。
- 登录成功跳转 `/`；退出登录清除本地 token、用户信息与权限状态。
- 不引入新状态库；`/profile`、`/settings` 本地模拟按钮不套用权限码。
- `cd app && npm run build` 与 `npm run lint` 必须通过。

## Review Focus

- 权限接口尚未返回时直接访问 `/agents`：期望显示加载态而非 403，加载完成后按权限渲染。
- 同一浏览器从管理员退出并登录无权限账号：期望前一账号的权限状态已清空，无残留菜单/按钮。
- 仅有 `provider:read` 的用户：期望“模型管理”分组标题显示（分组在任一子项可见时显示），分组内仅渲染“供应商管理”入口（`/models/providers`），点击不被 403；“模型列表”（`/models`）入口不显示。
- `/models/providers` 与 `/models/:id`、`/agents/create` 与 `/agents/:id` 等前缀重叠路由：期望具体静态路径优先匹配对应的权限规则。
- 仅 `model:create` 无 `provider:read`：期望 `/models/create` 显示 403；“创建模型”按钮隐藏。
- 只有 `agent:start` 无 `agent:stop`：期望停止态 Agent 显示启动按钮，运行态隐藏停止按钮。
- Mock 模式：期望 `getCurrentUser()` 返回 `is_superuser: true` 与 51 码，所有页面可访问。

---

## 1. 架构设计

### 1.1 新增/修改文件

| 文件 | 职责 |
|------|------|
| `app/src/constants/permissions.ts`（新建） | `PERMISSIONS` 常量（51 码）、`PermissionCode` 类型、`checkPermission(user: CurrentUser \| null, code: string): boolean`（供 `AuthContext` 内部使用；组件只通过 `useAuth().hasPermission` 判定） |
| `app/src/contexts/AuthContext.tsx`（新建） | `AuthProvider`、`useAuth()`：`{ user, loading, hasPermission(code: string): boolean, hasAllPermissions(codes: string[]): boolean, reload(), logout() }` |
| `app/src/components/PermissionGuard.tsx`（新建） | props `{ permissions: string[]; children: ReactNode }`；loading 时展示加载态，不满足渲染 `Forbidden` |
| `app/src/pages/Forbidden.tsx`（新建） | 403 页面组件，文案“抱歉，您没有权限访问该页面”+ 返回首页按钮 |
| `app/src/layouts/DashboardLayout.tsx`（修改） | 菜单按权限过滤；模型管理分组新增供应商管理子入口；分组可见性规则 |
| `app/src/App.tsx`（修改） | 在 `BrowserRouter` 内、`AuthGuard` 外层包裹 `AuthProvider`；为 6.4.1 路由配置 `PermissionGuard` |
| `app/src/services/types/auth.ts`（新建） | `CurrentUser`、`RoleBrief` 类型 |
| `app/src/services/api/auth.ts`、`mock/auth.ts`、`auth.ts`（修改） | 对接 `/auth/me`、Mock 超级管理员、登录写入 `is_superuser` |
| `app/src/services/api/client.ts`（修改） | 401/403 契约；401 派发 `auth:expired` 事件清理状态 |
| `app/src/components/AuthGuard.tsx`（修改） | 保留 token 判断；`AuthProvider` 内处理加载态与登录态失效 |

### 1.2 权限判定规则（规则示意，非实现代码）

- 常量（`app/src/constants/permissions.ts`）：`PERMISSIONS` 对象集中定义 51 个权限码（键为 `USER_READ` 这类大写下划线名称，值为 `user:read` 这类字符串），导出类型 `PermissionCode`。
- 判定函数签名：`checkPermission(user: CurrentUser | null, code: string): boolean`，规则顺序与后端 5.3 一致：
  1. `user` 为空 → `false`；
  2. `user.is_superuser === true` → `true`；
  3. `user.permissions` 精确包含 `code` → `true`；
  4. `user.permissions` 包含 `<资源>:*`（资源取 `code` 冒号前段）→ `true`；
  5. `user.permissions` 包含 `*` → `true`；
  6. 否则 `false`。
- `AuthContext.hasPermission(code)` 委托 `checkPermission(user, code)`；`hasAllPermissions(codes)` 为 `codes.every(hasPermission)`。

### 1.3 路由权限映射（6.4.1，具体路径优先）

按“精确路径优先于动态/前缀”顺序匹配，映射表集中定义在 `App.tsx` 或 `app/src/constants/routePermissions.ts`：

| 路由 | 所需权限 |
|------|---------|
| `/`、`/profile`、`/settings` | 仅登录 |
| `/agents`、`/agents/:id`、`/agents/:id/versions`、`/agents/:id/monitor`、`/agents/:id/test` | `agent:read` |
| `/agents/create` | `agent:create` |
| `/agents/:id/edit` | `agent:update` && `agent:read` |
| `/models`、`/models/:id/test` | `model:read` |
| `/models/create` | `model:create` && `provider:read` |
| `/models/:id/edit` | `model:update` && `model:read` && `provider:read` |
| `/models/providers` | `provider:read` |
| `/prompts`、`/prompts/:id/versions` | `prompt:read` |
| `/prompts/create` | `prompt:create` |
| `/prompts/:id/edit` | `prompt:update` && `prompt:read` |
| `/knowledge`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments` | `knowledge:read` |
| `/knowledge/create` | `knowledge:create` |
| `/knowledge/:id/test` | `knowledge:test` && `knowledge:read` |
| `/tools`、`/tools/:id` | `tool:read` |
| `/tools/create` | `tool:create` |
| `/tools/:id/edit` | `tool:read` && `tool:update`（FR-4.10） |
| `/system/users` | `user:read` |
| `/system/roles` | `role:read` |
| `/system/permissions` | `permission:read` |
| `/conversations*`、`/analytics*`、`/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` | 仅登录 |

### 1.4 菜单过滤规则（FR-4.3）

| 菜单项 | 路径 | 显示条件 |
|--------|------|---------|
| 工作台 | `/` | 仅登录 |
| Agent管理 | `/agents` | `agent:read` |
| 模型管理（分组标题） | — | `model:read \|\| provider:read`（分组在任一子项可见时显示） |
| 模型管理 → 模型列表 | `/models` | `model:read` |
| 模型管理 → 供应商管理 | `/models/providers` | `provider:read` |
| Prompt管理 | `/prompts` | `prompt:read` |
| 知识库 | `/knowledge` | `knowledge:read` |
| 工具管理 | `/tools` | `tool:read` |
| 对话日志 | `/conversations` | 仅登录 |
| 数据统计 | `/analytics` | 仅登录 |
| 系统管理 → 用户管理 | `/system/users` | `user:read` |
| 系统管理 → 角色管理 | `/system/roles` | `role:read` |
| 系统管理 → 权限管理 | `/system/permissions` | `permission:read` |
| 系统管理 → API密钥/审计日志/告警规则/系统配置 | `/system/*` | 仅登录（始终显示） |
| 系统管理分组 | — | 任一子菜单可见时显示（登录用户当前始终可见） |

### 1.5 401/403 与状态清理

- `client.ts`：
  - 401：按固定顺序执行——① `tokenStorage.remove()`、`localStorage.removeItem('user')`（持久化层清理，先做，保证硬跳转前已清干净）；② `window.dispatchEvent(new Event('auth:expired'))` 通知 `AuthContext` 清空内存状态；③ `window.location.href = '/login'` 跳转（整页刷新，内存态随之重置）；④ 抛出 `new Error('Unauthorized')`。顺序不可调整：先清理再跳转，避免“跳转后被监听器覆盖”的歧义。
  - 403：读取响应体 `message`（默认“无权限执行此操作”），抛出该 Error，不清理 token、不跳转。
- `AuthContext` 监听 `auth:expired` 事件，将内存 `user` 置空；`logout()` 清空 token/user/内存状态；`login` 成功后调用 `reload()` 重新加载 `getCurrentUser()`。
- `AuthProvider` 挂载位置：在 `App.tsx` 的 `<BrowserRouter>` 内包裹整个 `<Routes>`（即 `<BrowserRouter><AuthProvider><Routes>…</Routes></AuthProvider></BrowserRouter>`），使 `Login`、`AuthGuard`、`PermissionGuard` 与 `DashboardLayout` 均能调用 `useAuth()`。
- `AuthProvider` 挂载时若存在 token，调用 `authService.getCurrentUser()`；401 走清理跳转；成功后写入状态；无 token 则 `loading=false`、`user=null`。
- `DashboardLayout` 用户下拉“退出登录”改为调用 `useAuth().logout()`（而不是直接 `authService.logout()`），确保切换账号前清空内存权限状态（FR-4.8）。

## 2. UI 设计

### 2.1 403 无权限页面（静态原型）

- 文件：`docs/ui/v10_forbidden.html`（与 `ui-prototype-plan.md` Task 1 对应），包含：居中卡片、锁形/禁止图标、标题“403 无权限”、说明“抱歉，您没有权限访问该页面”、主按钮“返回首页”（`href="/"`）、次按钮“退出登录”（清除 token 回登录页的占位交互）。
- 视觉：沿用现有 `docs/ui/v1_dashboard.html` 蓝色系令牌——页面背景 `--main-bg:#F1F5F9`、白色卡片圆角 8px、主按钮 `--accent:#2563EB`、文字 `#0F172A` 系；与 `docs/ui/v10_forbidden.html` 原型一致。
- 响应式：桌面居中；窄屏自适应 padding（项目仅 PC 端，优雅降级即可）。

### 2.2 菜单与路由交互

- 权限变更后下次刷新（`/auth/me`）生效；不需要实时推送。
- 登录后加载态：布局内显示骨架/加载指示，不闪烁 403 页面。
- 路由 `*` 兜底“页面开发中”保持不变，但 `/tools/:id/edit` 必须命中真实路由而非兜底。

## 3. 数据库设计

### 3.1 概念模型（类图，前端消费的只读视图）

```mermaid
classDiagram
    class CurrentUser {
      +number id
      +string username
      +string email
      +boolean is_active
      +boolean is_superuser
      +RoleBrief[] roles
      +string[] permissions
    }
    class RoleBrief {
      +number id
      +string code
      +string name
    }
    CurrentUser "1" -- "N" RoleBrief : roles
```

### 3.2 物理模型（ER 模型，关联到后端 RBAC 表）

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
      BOOL is_active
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

### 3.3 前端本地存储

| 键 | 值 | 生命周期 |
|----|----|---------|
| `localStorage.access_token` | JWT 字符串 | 登录写入；401/退出/登录失效删除 |
| `localStorage.user` | 登录用户基础信息 JSON（含 `is_superuser`） | 登录写入；401/退出删除 |
| `AuthContext` 内存态 | `CurrentUser`（含 roles/permissions） | 加载 `/auth/me` 写入；401/退出/切换账号清空；不持久化 |

- 权限判定**不**使用 `services/mock/data/system.ts` 旧权限列表作为数据来源（FR-4.2）。

## 4. 任务分解

### Task 1: 权限常量与类型

**Files:**
- Create: `app/src/constants/permissions.ts`
- Create: `app/src/services/types/auth.ts`
- Test: `npm run build`

**Interfaces:**
- Produces: `PERMISSIONS`（51 键值常量）、`PermissionCode`、`CurrentUser`、`RoleBrief`

- [ ] **Step 1: 定义权限常量与类型**

按 PRD 6.2.1 列出 51 个权限码；`CurrentUser` 字段与后端 `CurrentUserRead` 一致。

- [ ] **Step 2: 验证类型编译**

Run: `cd app && npm run build`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/constants/permissions.ts app/src/services/types/auth.ts
git commit -m "frontend: 新增权限码常量与当前用户类型"
```

### Task 2: AuthContext 与 `hasPermission`

**Files:**
- Create: `app/src/contexts/AuthContext.tsx`
- Modify: `app/src/components/AuthGuard.tsx`
- Modify: `app/src/services/auth.ts`、`api/auth.ts`、`mock/auth.ts`
- Modify: `app/src/pages/Login.tsx`（登录成功后调用 `useAuth().reload()` 再 `navigate('/')`）
- Test: `npm run build`

**Interfaces:**
- Produces: `useAuth()` 返回 `{ user: CurrentUser | null, loading: boolean, hasPermission(code: string): boolean, hasAllPermissions(codes: string[]): boolean, reload(): Promise<void>, logout(): void }`；`authService.getCurrentUser(): Promise<CurrentUser>`

- [ ] **Step 1: 实现 API 与 Mock `getCurrentUser`**

- `api/auth.ts`：带 token `GET /auth/me`，解包 `data`。
- `mock/auth.ts`：返回 `is_superuser: true`、`roles: [{id: 1, code: 'admin', name: '管理员'}]`、51 码；`login` 写入 `localStorage.user` 含 `is_superuser: true`。
- `auth.ts` 导出 `CurrentUser` 类型与统一服务。

- [ ] **Step 2: 实现 AuthProvider**

- 初始化：有 token 时 `loading=true` 调用 `getCurrentUser()`，成功写入 `user`、失败清理；无 token 直接 `loading=false`。
- 提供 `hasPermission` 按 1.2 规则；`logout()` 调用 `authService.logout()` 并清空状态；监听 `auth:expired` 清空状态。
- `AuthGuard`：无 token 跳 `/login`；有 token 且 `loading` 显示加载态；`user` 为空且非加载中跳 `/login`。
- `Login.tsx`：登录成功后调用 `reload()` 加载当前用户权限，再 `navigate('/')`。

- [ ] **Step 3: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add app/src/contexts/AuthContext.tsx app/src/components/AuthGuard.tsx app/src/services/auth.ts app/src/services/api/auth.ts app/src/services/mock/auth.ts app/src/pages/Login.tsx
git commit -m "frontend: 新增AuthContext加载当前用户权限"
```

### Task 3: 403 页面与 PermissionGuard

**Files:**
- Create: `app/src/pages/Forbidden.tsx`
- Create: `app/src/components/PermissionGuard.tsx`
- Test: `npm run build`

**Interfaces:**
- Consumes: `useAuth()`
- Produces: `<PermissionGuard permissions={string[]}>{children}</PermissionGuard>`；`<Forbidden />`

- [ ] **Step 1: 实现 Forbidden 与 PermissionGuard**

- `Forbidden`：文案“抱歉，您没有权限访问该页面”，按钮“返回首页” `navigate('/')`。
- `PermissionGuard`：`loading` 返回加载占位；`permissions.every(hasPermission)` 不满足返回 `<Forbidden />`，满足渲染 `children`。
- `AuthGuard`：位于 `AuthProvider` 内，从 `useAuth()` 读取状态：无 token 跳 `/login`；`loading` 显示加载占位；`user` 为空且非加载中跳 `/login`；否则渲染 `children`。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/pages/Forbidden.tsx app/src/components/PermissionGuard.tsx
git commit -m "frontend: 新增403页面与路由权限守卫组件"
```

### Task 4: 路由接入权限守卫

**Files:**
- Modify: `app/src/App.tsx`
- Create: `app/src/constants/routePermissions.ts`（集中映射，必选）

**Interfaces:**
- Consumes: `<PermissionGuard>`、`AuthProvider`、`useAuth`（来自 `frontend-permission-plan.md` Task 2）
- Produces: 所有 6.4.1 路由按权限拦截，具体路径优先；`/tools/:id/edit` 路由指向 `ToolCreate`

- [ ] **Step 1: 包裹 AuthProvider 并配置路由**

- 在 `App.tsx` 中采用 `<BrowserRouter><AuthProvider><Routes>…</Routes></AuthProvider></BrowserRouter>` 结构（Provider 在 `AuthGuard` 外层），使 `AuthGuard`、`PermissionGuard`、`Login` 与 `DashboardLayout` 均可调用 `useAuth()`。
- 按 1.3 表为每条 `Route` 的 `element` 包裹 `PermissionGuard`；静态路径路由在配置顺序上置于动态路径之前（如 `/models/providers`、`/agents/create`、`/tools/create`、`/knowledge/create`、`/prompts/create`、`/models/create`）。
- `/tools/:id/edit` 指向 `ToolCreate`（与 `tool-plan.md` 协同）。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build`
Expected: 路由无重复/冲突，构建 PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/App.tsx app/src/constants/routePermissions.ts
git commit -m "frontend: 路由按权限拦截并补建工具编辑路由"
```

### Task 5: 菜单权限过滤与供应商入口

**Files:**
- Modify: `app/src/layouts/DashboardLayout.tsx`

**Interfaces:**
- Consumes: `useAuth().hasPermission`
- Produces: 菜单按 1.4 规则过滤；模型管理分组含“供应商管理”入口 `/models/providers`

- [ ] **Step 1: 菜单配置增加权限元数据**

- 为菜单项标注 `permission?: string` 或 `always: true`；系统管理子项按表过滤，分组可见性为 `children.some(visible)`。
- 模型管理项：分组标题可见条件 `model:read || provider:read`；子项“模型列表”（`/models`）按 `model:read`、“供应商管理”（`/models/providers`）按 `provider:read` 分别过滤；仅有 `provider:read` 时保留分组标题并只渲染供应商子入口（唯一规则，与 PRD 6.4.1“分组在任一子菜单可见时显示”一致）。
- 退出登录按钮改为调用 `useAuth().logout()`，确保清空内存权限状态（FR-4.8）。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/layouts/DashboardLayout.tsx
git commit -m "frontend: 侧边栏按权限过滤并新增供应商管理入口"
```

### Task 6: apiClient 401/403 处理

**Files:**
- Modify: `app/src/services/api/client.ts`

**Interfaces:**
- Produces: 401 清理并派发 `auth:expired`；403 抛出“无权限执行此操作”

- [ ] **Step 1: 实现响应处理**

- 401：删除 token 与 `localStorage.user`，派发事件，跳转 `/login`。
- 403：尝试解析 JSON `message`，抛出 `new Error(message || '无权限执行此操作')`。
- 其余非 2xx 保持原逻辑；业务码非 200 抛错。

- [ ] **Step 2: 验证**

Run: `cd app && npm run build && npm run lint`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add app/src/services/api/client.ts
git commit -m "frontend: apiClient统一处理401清理与403提示"
```

## 5. 验收对照

| AC | 覆盖任务 |
|----|---------|
| AC-13 | Task 3～5 + 各模块页面计划 |
| AC-14 | Task 2、Task 6 |
| AC-15 | Task 6 |
| AC-16 | Task 2 + `data-sync-plan.md` Task 5 |
| AC-17 | 各任务 `npm run build` / `lint` |
| AC-19、AC-20 | Task 4 + 模块计划 |
