---
description: 产物审核、提交与推送：双智能体并行审核 → 按用户指定消息本地提交 → push 到 GitHub
argument-hint: "[commit消息]"
---

执行项目约定的「产物审核、提交与推送流程」（参数 `$ARGUMENTS` 为可选的 commit 消息）：

1. **双智能体并行审核**：在同一条消息中并行启动 `ai-review-agent`（AI-Review-Agent）与 `my-review-agent`（My-Review-Agent），提示词开头原样使用工作内容「你帮我审查一遍」「我自己审查一遍」，并传入本次任务的产物清单。等待两者全部完成后汇总意见；任一不通过则修复问题后重新并行审核，最多 3 轮（含首轮），仍不通过或意见冲突则中止并交回用户决策。
2. **本地提交**：审核通过后，仅将本次任务的产物加入暂存区（先 `git status` 核对，逐文件 `git add <路径>`，禁止 `git add -A` / `git add .` 带入无关改动或敏感文件），再执行 `git commit -m "<用户指定消息>"`。commit 消息必须由用户指定：
   - 若 `$ARGUMENTS` 非空，直接使用 `$ARGUMENTS` 作为 commit 消息（去掉外层引号）；
   - 若 `$ARGUMENTS` 为空，询问用户指定 commit 消息，收到答复后继续执行，无需用户再次触发。
   用户指定的消息按原样使用，优先于默认的单行中文摘要格式。
3. **推送 GitHub**：先 `git remote -v` 确认 `github` remote 指向 `https://github.com/My-11122/261217-master.git`（`origin` 为 Gitee，禁止推送），若指向不符则中止并交回用户确认；再执行 `git push github <当前分支>`（分支以 `git branch --show-current` 为准）。推送完成后向用户报告提交哈希与推送结果。

未通过审核前不得提交或推送。
