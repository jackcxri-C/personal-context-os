# personal-context-os (`pcos`)

> **别再向每一个新 AI 重复介绍自己。**
> 一套零外部依赖、纯 Markdown 的**个人上下文操作系统 + 通用 Agent 技能包**——无需向量数据库，零厂商锁定。

**简体中文** | [English](./README.md)

---

## 为什么坚持纯 Markdown（No-RAG-First）？

市面上的「AI 记忆」工具往往把你的个人背景锁在私有云记忆页，或者依赖脆弱的本地向量库，容易出现上下文丢失、事实与猜测混淆、换平台带不走等问题。

`personal-context-os` 采用 **No-RAG-First** 实战路线：

1. **默认可冷读（Cold-Readable）**：每篇笔记顶部自带简短上下文头信息（归属、层级、日期、范围），每个目录自带 `INDEX.md`，任意 AI 单独抽读一篇也能准确理解，无需一次灌入全库。
2. **AI 宪法与认知边界（`AI_CONSTITUTION.md`）**：强制区分 `[Fact]`（已核实事实）、`[Opinion]`（个人观点）与 `[Inference]`（待验证推断）；本人层历史**只增不删**（旧记录标 `Superseded (YYYY-MM-DD)`）；严禁写入明文密码、API Key 与证件号。
3. **只读 + 收件箱交接协议（`ONBOARDING.md`）**：网页端 AI 只读镜像或打包文件并输出「通用交接块」；本地 Coding Agent 默认**只能写入 `00-inbox/`**，经人工核查后再归入正式目录，彻底防止多 AI 改乱库。
4. **零依赖 + 严格 UTF-8**：纯 Node.js ESM（`>= 18.0.0`，仅内置模块），无需 `npm install`，在 Windows、macOS、Linux 上一致运行，杜绝中文与 Emoji 乱码。

---

## 整体架构

```text
+-------------------------------------------------------------------+
|  本地纯 Markdown 个人知识库（兼容 Obsidian + Git，严格 UTF-8）      |
|  AI_CONSTITUTION.md | MANIFEST.md | ONBOARDING.md | 00-inbox/ ... |
+---------------------------------+---------------------------------+
                                  |
              +-------------------+-------------------+
              |                                       |
              v（只读 MCP / 本地读取）                 v（pcos bundle --max-kb 500）
+---------------------------------+     +-----------------------------------+
|  本地 Coding Agents             |     |  UTF-8 合并分卷文件                |
|  Antigravity / Claude Code /    |     |  NotebookLM / Google Drive /      |
|  Codex / Cursor / Gemini CLI    |     |  Gemini / Claude Projects         |
+----------------+----------------+     +-----------------+-----------------+
                 |                                        |
                 | 仅写入 00-inbox/                        | 输出通用交接块
                 +-------------------+--------------------+
                                     v
                     +-------------------------------+
                     |  00-inbox/（人工分拣复核）     |
                     |  + pcos audit（隐私泄露扫描）  |
                     +---------------+---------------+
                                     |
                                     v
                     +-------------------------------+
                     |  核实后的正式个人知识库        |
                     +-------------------------------+
```

---

## 快速上手

需要 **Node.js `>= 18.0.0`**，无需执行 `npm install`。

### 1. 初始化个人上下文知识库

```bash
# 轻量预设（6 个目录：inbox, profile, projects, decisions, principles, archive）
node bin/pcos.mjs init ./my-vault --preset minimal --lang zh

# 完整三层预设（16 个目录：暂存区 + 档案层 + 本人层 + 原始层）
node bin/pcos.mjs init ./my-vault --preset full --lang zh

# 英文模板与目录索引
node bin/pcos.mjs init ./my-vault-en --preset full --lang en
```

### 2. 结构健康与隐私泄露审计

每次 `git commit`、`git push` 或对外分享前运行：

```bash
node bin/pcos.mjs audit ./examples/demo-vault
```

通过时退出码为 `0`；若发现高危密钥（OpenAI / GitHub / AWS / Cloudflare Token、私钥头、Luhn 校验通过的卡号）或非法 UTF-8 字节，会精确报出 `文件:行号` 并返回非零退出码 `1`。

### 3. 合并打包为 UTF-8 分卷（供 NotebookLM / Drive / 云端 LLM 上传）

```bash
node bin/pcos.mjs bundle ./examples/demo-vault --out ./dist/bundle --max-kb 500
```

自动生成带目录索引与文件路径分隔符的 `vault-bundle-part-1.md` 等分卷，并在终端输出文件数、体积、分卷数与 UTF-8 完整性校验结果。

### 4. 派生可随时重建的 SQLite FTS5 全文索引与搜索（`v0.2`，需 Node >= 22.5）

坚持**纯 Markdown 做唯一真相源（Single Source of Truth）**，需要高速检索时，直接用 Node 内置的 `node:sqlite` 零依赖派生一份本地索引（`.pcos/index.sqlite`，自动写入 `.gitignore`）：

```bash
# 从纯 Markdown 一键派生本地 SQLite 全文索引
node bin/pcos.mjs index ./examples/demo-vault

# 毫秒级搜索（英文走 FTS5 BM25 排序，中文/Emoji 自动走 UTF-8 精准匹配）
node bin/pcos.mjs search ./examples/demo-vault "aluminum"
node bin/pcos.mjs search ./examples/demo-vault "橄榄绿"
```

索引文件坏了随时删掉重新 `pcos index`，既享受数据库级搜索速度，又绝不被数据库绑架原始记忆。

### 5. 一行命令把个人记忆挂载到任意新工程（`v0.2`）

把个人库独立放在本地目录，不和业务代码混在一起；在任何新工程里执行：

```bash
node bin/pcos.mjs link ./my-app --vault ./my-vault
```

自动将 `.agents/skills/` 与跨工程只读桥接文件（`.agents/PERSONAL_CONTEXT.md` 和 `.agents/pcos-vault.json`）装入目标工程，让 Antigravity / Claude Code / Cursor / Codex 在不同项目间安全共享同一份个人偏好与决策背景。

---

## 通用 Agent 技能包（`.agents/skills/`）

直接将 `.agents/skills/` 放入项目或 Agent 技能目录，兼容 **Antigravity、Claude Code、Codex、Cursor、Gemini CLI**：

| 技能 | 作用 |
| --- | --- |
| [`context-onboarding`](./.agents/skills/context-onboarding/SKILL.md) | 教 Agent 按固定冷读顺序读取（宪法 -> 说明书 -> 交接协议 -> 偏好 -> 决策），避免上下文污染。 |
| [`conversation-distiller`](./.agents/skills/conversation-distiller/SKILL.md) | 落地 **7 条铁律**：仅基于原文、逐字保留原话、不编造日期数字、单一主分类+指针、冲突待确认清单、自动脱敏 `[REDACTED]`、显式标注取代日期。 |
| [`vault-privacy-guard`](./.agents/skills/vault-privacy-guard/SKILL.md) | 在提交/分享前引导执行 `pcos audit`，并强制执行「删改前先核查实时源文件」规则。 |

---

## 仓库目录结构

```text
personal-context-os/
├── bin/pcos.mjs                 # 零依赖 CLI 入口
├── src/
│   ├── commands/                # init.mjs, audit.mjs, bundle.mjs, index-search.mjs, link.mjs
│   └── utils/                   # fs-helpers.mjs, privacy-patterns.mjs
├── templates/                   # AI 宪法、说明书、交接协议与笔记模板
├── .agents/skills/              # 通用 Agent 技能包（SKILL.md）
├── examples/demo-vault/         # 100% 虚构人物示例库（Alex Rivera）
└── tests/cli.test.mjs           # 基于内置 node:test 的端到端测试
```

---

## 运行测试

```bash
node --test tests/cli.test.mjs
```

## 开源协议

[MIT](./LICENSE)
