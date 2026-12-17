# 项目记忆

> 本文件与 `AGENTS.md` 保持同步，是 Claude Code 自动加载的核心项目记忆。

## 仓库指南

### 项目结构与模块组织

**后端 (FastAPI + Python 3.13)** 位于 `src/`：
- `core/` — 共享基础设施：配置 (pydantic-settings)、依赖注入 (`deps.py`：`get_db`、`get_current_user`、`PageParams`)、异常、日志、基类 (Model、Repository、Schema)
- `infra/` — 数据库 (SQLAlchemy 2.0 async)、缓存、MinIO 客户端。本地开发免 Docker：`config.py:DATABASE_URL` 硬编码 `sqlite+aiosqlite:///./chenguang.db`，缓存用 fakeredis（内存实现，接口与 Redis 一致）；`docker/docker-compose.yaml` 仅提供可选的 MySQL/Redis/MinIO 真实服务
- `modules/` — 功能模块 (user、auth、captcha、permission、role、provider、model、prompt、knowledge、tool、agent)，每个模块五件套：`model.py` (ORM)、`schema.py` (Pydantic)、`repository.py`、`service.py`、`api.py`；全部路由挂载在 `/api/v1` 前缀下
- `middlewares/` (LoggingMiddleware)、`utils/` (jwt_utils、password_utils)、`main.py` (应用工厂：lifespan、CORS、路由注册、异常处理器)

**前端 (React 19 + TypeScript + Vite)** 位于 `app/`：
- `src/pages/` 模块页面、`src/services/` API 层 (`VITE_USE_MOCK` 切换 mock/真实)、`src/components/ui/` shadcn/Radix 组件、`src/layouts/` DashboardLayout；路径别名 `@/*` → `./src/*`

**引导脚本** (根目录)：`start.bat` 一键启动、`bootstrap_db.py` 建库/迁移/损坏时备份重建、`init_data.py` 演示数据 (幂等)。演示账号 `admin` / `123456`。`start.bat` 必须保持 **GBK 编码 + CRLF 换行**，否则 CMD 解析错乱。

### 构建、测试与开发命令

| 任务 | 命令 |
|------|------|
| 一键启动 (前后端+数据库) | `start.bat` |
| 后端开发服务器 | `uvicorn src.main:app --port 8080 --reload` |
| 前端开发服务器 | `cd app && npm run dev`（本机执行策略禁 npm.ps1 时用 `npm.cmd run dev`） |
| 前端构建 | `cd app && npm run build` |
| 前端代码检查 | `cd app && npm run lint` |
| 运行后端测试 | `pytest` |
| 运行单个测试 | `pytest test/test_jwt.py::test_encode_jwt` |
| 生成数据库迁移 | `alembic revision --autogenerate -m "msg"` |
| 应用数据库迁移 | `alembic upgrade head`（`env.py` 复用 `settings.DATABASE_URL`） |
| 启动可选基础设施 | `docker compose -f docker/docker-compose.yaml up -d` |

### 代码风格与命名约定

**后端 (Python)**：
- 遵循 PEP 8 / PEP 257，必须使用类型提示 (Pydantic v2、SQLAlchemy 2.0 类型化)
- 通过 `Depends` 依赖注入；自定义异常 `BizException(code, message)` (core/exceptions.py)

**前端 (TypeScript/React)**：
- ESLint 扁平配置 (`eslint.config.js`)：`js.configs.recommended`、`tseslint.configs.recommended`、`react-hooks`、`react-refresh`
- TypeScript 严格模式 (`tsconfig.app.json`)：`strict`、`noUnusedLocals`、`noUnusedParameters` 均为 true
- 组件 PascalCase、单文件一组件；服务文件导出单例；API 类型镜像后端 Pydantic Schema

### 测试指南

- 后端：pytest + pytest-asyncio，测试在 `test/`；异步测试需 `@pytest.mark.asyncio` 装饰器（无全局 pytest 配置文件）
- 前端：暂未配置测试运行器 (Vitest/Jest 尚未引入)

### 提交与 PR 规范

提交为单行中文摘要（如 "知识库文件上传完成"、"rbac 模块基础功能完成"）。分支命名 `Feat_xxx`；PR 流程：Fork → 功能分支 → 提交 → 创建 PR。

### 产物审核、提交与推送流程（一命令触发）

**所有生成的产物**（代码、文档、HTML、脚本、配置等）完成后必须经过审核，并在通过后提交、推送：

1. **双智能体并行审核**：在同一条消息中并行启动两个子智能体（定义见 `.claude/agents/`；Claude Code 中使用 Agent/Task 工具），将本次任务产物范围（`git diff`、`git status` 中的本次改动）传入各自提示词，等待两者全部完成后汇总意见。审查为只读，输出「结论（通过/不通过）+ 问题清单（文件路径、行号、建议）」。任一不通过则修复后重新并行审核，最多 3 轮（含首轮）；仍不通过或两者意见冲突无法裁定则中止并交回用户决策。
   - `AI-Review-Agent`（`ai-review-agent`）：工作内容为「你帮我审查一遍」，原样作为提示词开头
   - `My-Review-Agent`（`my-review-agent`）：工作内容为「我自己审查一遍」，原样作为提示词开头
2. **本地提交**：审核通过后，将本次任务的产物提交到本地 git 仓库。**commit 消息必须由用户指定**，不得自行拟定（未提供时先询问，收到答复后继续执行）；用户指定的消息优先于上文默认的单行中文摘要格式。仅提交本次任务的产物：先 `git status` 核对，逐文件 `git add <路径>`，禁止 `git add -A` / `git add .` 带入无关改动或敏感文件（`.env`、`*.db`、日志等）。
3. **推送远程**：本地提交完成后必须 push 到远程 GitHub 仓库。推送前用 `git remote -v` 确认 remote 指向：`github` → `https://github.com/My-11122/261217-master.git`（推送目标）；`origin` → `https://gitee.com/leifengyang/chenguang-agent-platform.git`（Gitee，禁止推送）；若 remote 指向与预期不符则中止并交回用户确认。命令：`git push github <当前分支>`（以 `git branch --show-current` 为准，当前为 `master`）。本流程为直接推送模式，不改用上文 `Feat_xxx` 分支 + PR 流程。

**触发命令**：`rongchuang-review-commit-push`（可作为纯文本短语发送，也可使用斜杠命令 `/rongchuang-review-commit-push [commit消息]`，定义见 `.claude/commands/rongchuang-review-commit-push.md`）。收到后依次执行上述 1 → 2 → 3（审核 → 按用户指定消息本地提交 → push 到 GitHub）；未提供 commit 消息时先询问，答复后继续，无需再次触发。

### 环境与配置

- 复制 `.env.example` → `.env`；设置经 `BaseSettings` 加载，`core/config.py:get_settings()` 为 `lru_cache` 单例
- 前端：`app/.env.local` 当前设 `VITE_API_BASE=http://localhost:8080/api/v1`、`VITE_USE_MOCK=false`（代码默认值为 `/api`，且 USE_MOCK 仅在显式为 `'false'` 时关闭）

### 关键模式

- **Repository 模式**：`BaseRepository[T]` 提供 CRUD + `get_page(offset, limit, keyword, search_fields)`
- **Service 模式**：Repository 之上的薄层，负责 ORM → Pydantic Schema 转换
- **版本控制**：Agent 用语义化版本字符串 (`v1.0`)；发布创建 `AgentVersion` 快照
- **认证**：JWT 置于 `Authorization: Bearer <token>`，在 `deps.py:get_current_user()` 验证
- **分页**：`PageParams` → `PageResult<T>` (items、total、page、page_size)

## Claude Code 配置

- 配置模板：`settings.example.json`，本地生效需 `cp settings.example.json settings.json`
- `settings.example.json` 定义了：
  - `permissions.deny`：拒绝危险操作、读取 `.venv/` `.idea/`
  - `permissions.allow`：允许运行项目解释器、包管理器、git 只读命令
  - `env`：项目所需环境变量（如 PYTHONPATH、NODE_PATH）
- 本地覆盖：编辑 `settings.json`，已在 `.gitignore` 忽略

## 记忆层级

| 优先级 | 文件 | 用途 |
|--------|------|------|
| 1 (最高) | `CLAUDE.md` (根目录) | 项目核心记忆，Claude Code 自动加载 |
| 2 | `.claude/CLAUDE.md` | 扩展记忆 |
| 3 | `~/.claude/CLAUDE.md` | 用户级记忆 |
| 4 | 企业级记忆 | 组织级配置 |

## 相关文件

- `README.md`：项目说明
- `AGENTS.md`：仓库指南（与本文件同步维护，改动需两边一致）
- `settings.example.json`：Claude Code 配置模板
