import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDir, isDirNonEmpty, readUtf8, writeUtf8 } from '../utils/fs-helpers.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEMPLATES_DIR = path.resolve(__dirname, '../../templates');

const PRESETS = {
  minimal: [
    {
      dir: '00-inbox',
      layer: { en: 'Staging', zh: '暂存区' },
      belongs: {
        en: 'Unclassified raw notes, AI handoff blocks, quick captures waiting for human review.',
        zh: '未分类的原始记录、AI 交接块、待人工复核的临时笔记。',
      },
      never: {
        en: 'Passwords, API keys, OTPs, bank or ID numbers in plaintext.',
        zh: '密码、API 密钥、验证码、银行卡号或证件号明文。',
      },
      maintenance: {
        en: 'Triage weekly; move verified notes to canonical folders and log dates.',
        zh: '每周分拣一次；将核实后的笔记归入正式目录并标注日期。',
      },
    },
    {
      dir: '01-profile',
      layer: { en: 'Archive', zh: '档案层' },
      belongs: {
        en: 'Stable personal facts, biography, roles, skills summary, and working preferences.',
        zh: '稳定的个人基础事实、履历、角色、技能概览与协作偏好。',
      },
      never: {
        en: 'Temporary daily chatter, unverified guesses, or plaintext credentials.',
        zh: '日常闲聊、未经核实的推测或明文凭据。',
      },
      maintenance: {
        en: 'Update in place when facts change; append a dated changelog entry at the bottom.',
        zh: '事实变化时原地更新，并在文件末尾追加带日期的变更记录。',
      },
    },
    {
      dir: '02-projects',
      layer: { en: 'Archive', zh: '档案层' },
      belongs: {
        en: 'Active and completed project briefs, milestones, deliverables, and postmortems.',
        zh: '进行中与已完结的项目简报、里程碑、真实交付与复盘。',
      },
      never: {
        en: 'Source code dumps, `.env` secrets, or uncurated chat logs.',
        zh: '完整源码倾倒、`.env` 密钥或未整理的聊天记录。',
      },
      maintenance: {
        en: 'Keep one indexable file per project using `YYYY-MM-DD-topic.md`.',
        zh: '按 `YYYY-MM-DD-主题.md` 命名，保持每个项目可独立冷读。',
      },
    },
    {
      dir: '03-decisions',
      layer: { en: 'Identity', zh: '本人层' },
      belongs: {
        en: 'Major life, career, and technical decisions with context, tradeoffs, and rollback criteria.',
        zh: '重要的人生、职业与技术决策，包含背景、权衡与回滚条件。',
      },
      never: {
        en: 'Silent deletions of past decisions or retroactive rewriting of history.',
        zh: '静默删除旧决策或事后篡改历史记录。',
      },
      maintenance: {
        en: 'Append-only. Mark superseded entries as `Superseded (YYYY-MM-DD)` and link the new record.',
        zh: '只增不删。旧决策被取代时标注「已被取代（YYYY-MM-DD）」并链接新记录。',
      },
    },
    {
      dir: '04-principles',
      layer: { en: 'Archive', zh: '档案层' },
      belongs: {
        en: 'Durable operating principles, AI interaction preferences, and communication standards.',
        zh: '长期有效的行动原则、AI 协作偏好与沟通标准。',
      },
      never: {
        en: 'One-off task instructions or contradictory duplicate rules.',
        zh: '一次性任务指令或互相冲突的重复规则。',
      },
      maintenance: {
        en: 'Promote a rule here only after it has proven useful across at least 2 real sessions.',
        zh: '仅在至少 2 次真实对话验证有效后，才将规则沉淀至此。',
      },
    },
    {
      dir: '05-archive',
      layer: { en: 'Raw / Archive', zh: '原始归档层' },
      belongs: {
        en: 'Frozen historical snapshots, raw AI transcripts, and retired project records.',
        zh: '冻结的历史快照、原始 AI 对话记录与已归档项目材料。',
      },
      never: {
        en: 'Active working drafts or sensitive credentials.',
        zh: '活跃草稿或敏感凭据。',
      },
      maintenance: {
        en: 'Immutable once archived; reference via relative links rather than duplicating.',
        zh: '归档后保持只读；通过相对路径引用，不重复复制。',
      },
    },
  ],
  full: [
    {
      dir: '00-inbox',
      layer: { en: 'Staging', zh: '暂存区' },
      belongs: {
        en: 'Unclassified raw notes, AI handoff blocks, and quick captures pending human verification.',
        zh: '未分类的原始记录、AI 交接块及待人工复核的临时笔记。',
      },
      never: {
        en: 'Passwords, API keys, OTPs, or plaintext bank/ID numbers.',
        zh: '密码、API 密钥、验证码、银行卡号或证件号明文。',
      },
      maintenance: {
        en: 'Local agents may write ONLY here. Triage weekly into canonical folders.',
        zh: '本地 Agent 仅允许写入此目录。每周分拣至正式分类。',
      },
    },
    {
      dir: '01-profile',
      layer: { en: 'Archive Layer', zh: '档案层' },
      belongs: {
        en: 'Core identity facts, career summary, location, languages, and public links.',
        zh: '核心基础事实、职业概览、常驻地、语言与公开链接。',
      },
      never: {
        en: 'Government IDs, home street addresses, or private credentials.',
        zh: '身份证号、精确家庭住址或私密凭据。',
      },
      maintenance: {
        en: 'Update in place with a dated changelog entry for major revisions.',
        zh: '允许原地更新，重大变更需在文末留变更记录。',
      },
    },
    {
      dir: '02-work',
      layer: { en: 'Archive Layer', zh: '档案层' },
      belongs: {
        en: 'Employment history, role scopes, verified deliverables, and performance notes.',
        zh: '工作履历、岗位职责、可复查交付物与绩效复盘。',
      },
      never: {
        en: 'Employer confidential source code, customer PII, or NDA-protected secrets.',
        zh: '雇主涉密源码、客户隐私数据或受 NDA 保护的机密。',
      },
      maintenance: {
        en: 'Distinguish verified facts from subjective reflections.',
        zh: '明确区分可核实事实与主观感受。',
      },
    },
    {
      dir: '03-learning',
      layer: { en: 'Archive Layer', zh: '档案层' },
      belongs: {
        en: 'Courses, reading syntheses, study roadmaps, and structured domain notes.',
        zh: '课程记录、阅读提炼、学习路线与结构化领域笔记。',
      },
      never: {
        en: 'Unedited copy-paste dumps from books or websites.',
        zh: '未经消化的整篇网页或书籍复制粘贴。',
      },
      maintenance: {
        en: 'Link practical applications in `04-projects/` or `13-skills-and-lessons/`.',
        zh: '与 `04-projects/` 或 `13-skills-and-lessons/` 建立指针关联。',
      },
    },
    {
      dir: '04-projects',
      layer: { en: 'Archive Layer', zh: '档案层' },
      belongs: {
        en: 'Project charters, architecture notes, shipped artifacts, and retrospectives.',
        zh: '项目章程、架构笔记、已交付成果与复盘总结。',
      },
      never: {
        en: 'API keys, `.env` values, or raw binary assets.',
        zh: 'API 密钥、`.env` 配置值或原始二进制大文件。',
      },
      maintenance: {
        en: 'Name files `YYYY-MM-DD-project-topic.md` with clear status headers.',
        zh: '使用 `YYYY-MM-DD-项目主题.md` 命名并标注当前状态。',
      },
    },
    {
      dir: '05-finance-pointers',
      layer: { en: 'Archive Layer', zh: '档案层' },
      belongs: {
        en: 'High-level financial principles, budget rules, and pointers to where records live.',
        zh: '宏观财务原则、预算规则与资产存放位置指针。',
      },
      never: {
        en: 'Account numbers, card numbers, PINs, seed phrases, or tax IDs.',
        zh: '银行卡号、账户密码、助记词或税号/证件号。',
      },
      maintenance: {
        en: 'Store pointers only (e.g., "Managed in password manager vault X").',
        zh: '仅记录位置指针（如「存于密码管理器 X」），绝不落明文数字。',
      },
    },
    {
      dir: '06-principles',
      layer: { en: 'Archive Layer', zh: '档案层' },
      belongs: {
        en: 'Working preferences, AI collaboration rules, communication style, and decision heuristics.',
        zh: '工作偏好、AI 协作准则、沟通风格与判断原则。',
      },
      never: {
        en: 'Temporary task prompts or unverified one-off tweaks.',
        zh: '临时性提示词或未经验证的一次性调整。',
      },
      maintenance: {
        en: 'Keep concise so AIs can cold-read this folder right after `MANIFEST.md`.',
        zh: '保持精炼，方便 AI 在阅读 `MANIFEST.md` 后第一时间冷读。',
      },
    },
    {
      dir: '07-resources',
      layer: { en: 'Archive Layer', zh: '档案层' },
      belongs: {
        en: 'Curated tools, references, checklists, and reusable templates.',
        zh: '精选工具、参考资料、检查清单与可复用模板。',
      },
      never: {
        en: 'Link graveyards without annotations or private auth URLs.',
        zh: '无说明的链接堆积或带鉴权令牌的私密链接。',
      },
      maintenance: {
        en: 'Include one sentence explaining why each resource matters.',
        zh: '每条资源附带一句「为何保留」的说明。',
      },
    },
    {
      dir: '08-timeline',
      layer: { en: 'Identity Layer (Append-Only)', zh: '本人层（只增不删）' },
      belongs: {
        en: 'Chronological life and career milestones with exact dates and factual anchors.',
        zh: '按时间顺序记录的人生与职业关键节点及准确日期。',
      },
      never: {
        en: 'Fabricated dates or silent removal of past milestones.',
        zh: '编造日期或静默删改历史节点。',
      },
      maintenance: {
        en: 'Append-only. Correct errors via dated errata rather than erasing history.',
        zh: '只增不删。勘误请用带日期的补充说明，不直接抹除原文。',
      },
    },
    {
      dir: '09-experiences',
      layer: { en: 'Identity Layer (Append-Only)', zh: '本人层（只增不删）' },
      belongs: {
        en: 'First-hand stories, turning points, verbatim reflections, and observed facts.',
        zh: '亲历故事、转折点、原话记录与客观事实。',
      },
      never: {
        en: 'AI-embellished fiction or retroactively polished quotes.',
        zh: 'AI 润色编造的情节或事后篡改的用户原话。',
      },
      maintenance: {
        en: 'Keep facts, verbatim quotes, and feelings in separate sections.',
        zh: '将客观事实、用户原话与主观感受分节书写。',
      },
    },
    {
      dir: '10-views',
      layer: { en: 'Identity Layer (Append-Only)', zh: '本人层（只增不删）' },
      belongs: {
        en: 'Personal stances on technology, work, design, and industry trends.',
        zh: '对技术、工作、设计与行业趋势的个人立场与观点。',
      },
      never: {
        en: 'Presenting personal opinions as universal verified facts.',
        zh: '将个人观点伪装成已核实的客观事实。',
      },
      maintenance: {
        en: 'Append-only. When a view evolves, mark old entry `Superseded (YYYY-MM-DD)` and link new view.',
        zh: '只增不删。观点演变时标注「已被取代（YYYY-MM-DD）」并链接新观点。',
      },
    },
    {
      dir: '11-decision-log',
      layer: { en: 'Identity Layer (Append-Only)', zh: '本人层（只增不删）' },
      belongs: {
        en: 'Major decisions, alternatives considered, expected outcomes, and rollback criteria.',
        zh: '重大决策、备选方案、预期结果与回滚触发条件。',
      },
      never: {
        en: 'Deleting failed decisions or hiding uncertainty.',
        zh: '删除失败决策或隐藏当时的不确定性。',
      },
      maintenance: {
        en: 'Append-only. Always follow newer dated records when conflicts appear.',
        zh: '只增不删。出现冲突时以较新日期的记录为准。',
      },
    },
    {
      dir: '12-mental-models',
      layer: { en: 'Identity Layer (Append-Only)', zh: '本人层（只增不删）' },
      belongs: {
        en: 'Recurring frameworks, heuristics, and cognitive tools tested in real work.',
        zh: '在真实工作中反复验证过的思维模型与分析框架。',
      },
      never: {
        en: 'Generic textbook summaries detached from personal practice.',
        zh: '脱离个人实践的泛泛教科书摘要。',
      },
      maintenance: {
        en: 'Cite at least one concrete experience or project that validated the model.',
        zh: '至少引用一个真实经历或项目作为该模型的验证依据。',
      },
    },
    {
      dir: '13-skills-and-lessons',
      layer: { en: 'Identity Layer (Append-Only)', zh: '本人层（只增不删）' },
      belongs: {
        en: 'Verified reusable skill cards, hard-won lessons, and repeatable SOPs.',
        zh: '经实战验证的可复用技能卡、踩坑教训与标准操作法。',
      },
      never: {
        en: 'Untested advice copied from social media.',
        zh: '未经亲测验证的二手建议。',
      },
      maintenance: {
        en: 'Include trigger condition, exact steps, and verification criteria.',
        zh: '需写明触发场景、具体步骤与验收标准。',
      },
    },
    {
      dir: '14-chat-archives',
      layer: { en: 'Raw Layer (Immutable)', zh: '原始层（不可变）' },
      belongs: {
        en: 'Immutable original AI conversation exports preserved for auditability.',
        zh: '用于溯源核查的不可变原始 AI 对话导出记录。',
      },
      never: {
        en: 'Unredacted API keys, tokens, or personal ID numbers.',
        zh: '未脱敏的 API 密钥、令牌或个人证件号。',
      },
      maintenance: {
        en: 'Never rewrite raw transcripts; distill insights into canonical folders instead.',
        zh: '不改写原始记录；提炼后的结论应归档至正式目录。',
      },
    },
    {
      dir: '15-exports',
      layer: { en: 'Raw Layer (Immutable)', zh: '原始层（不可变）' },
      belongs: {
        en: 'Frozen third-party exports, snapshots, and generated reference bundles.',
        zh: '冻结的第三方数据导出、快照与参考打包文件。',
      },
      never: {
        en: 'Live working notes or secrets.',
        zh: '日常编辑中的活跃笔记或密钥。',
      },
      maintenance: {
        en: 'Keep dated snapshots; run `pcos audit` before sharing externally.',
        zh: '保留日期快照；对外分享前务必执行 `pcos audit`。',
      },
    },
  ],
};

function buildFolderIndex(folder, lang) {
  if (lang === 'zh') {
    return `# ${folder.dir} — 目录索引

- **所属层级**：${folder.layer.zh}
- **适用范围**：单目录冷读入口

## 这里应该放什么
${folder.belongs.zh}

## 这里绝对不要放什么
${folder.never.zh}

## 已有条目
<!-- 按日期倒序或主题列出条目，例如：- [2026-01-15-示例.md](./2026-01-15-示例.md) -->
- （暂无条目）

## 维护规则
${folder.maintenance.zh}
`;
  }

  return `# ${folder.dir} — Folder Index

- **Layer**: ${folder.layer.en}
- **Scope**: Cold-readable directory entrypoint

## What belongs here
${folder.belongs.en}

## What NEVER belongs here
${folder.never.en}

## Existing entries
<!-- List entries newest-first, e.g.: - [2026-01-15-example.md](./2026-01-15-example.md) -->
- (No entries yet)

## Maintenance rules
${folder.maintenance.en}
`;
}

function buildZhRootDocs(preset) {
  const folderList = PRESETS[preset].map((f) => `- \`${f.dir}/\`（${f.layer.zh}）：${f.belongs.zh}`).join('\n');

  const constitution = `# AI 宪法（AI_CONSTITUTION）

> **冷读上下文**：本文件是个人知识库的最高协作准则。任何 AI（Antigravity、Claude、Codex、Cursor、Gemini、NotebookLM、ChatGPT）在读取或引用本库任何笔记前，必须先遵守以下规则。

## 1. 认知边界与证据标注
- 严格区分三类信息：
  - **[事实]（Fact）**：原始材料可核查的经历、日期、交付物或客观数据。
  - **[观点]（Opinion）**：用户的个人立场、判断或偏好（不等于普适事实）。
  - **[推断]（Inference）**：尚未验证的假设、延伸分析或待确认项。
- 缺少证据时直接说明「未提及」或「待验证」，绝不编造经历、数字或引用。

## 2. 只增不删的历史规则（Append-Only）
- 涉及观点、决策与时间线的记录**只增不删**。
- 当旧观点或旧决策被取代时，保留原文，在顶部标注 \`已被取代（YYYY-MM-DD）\` 并链接新记录。
- 出现冲突时，默认以日期更新的记录为准，并列出冲突供用户确认。

## 3. 隐私红线
- 密码、API 密钥、Token、验证码、银行卡号、证件号明文**绝不写入本库**。
- 涉及资产或账号时，仅记录位置指针（如「存于密码管理器」），脱敏处统一写 \`[REDACTED]\`。

## 4. 先核查再行动（Verify-Before-Action）
- 在未实际检查实时源文件前，不得断言某文件/链接不存在，也不得覆盖或删除任何既有内容。
`;

  const manifest = `# 个人知识库说明书（MANIFEST）

> **冷读上下文**：本文件定义了知识库的目录结构与推荐冷读顺序，避免 AI 一次性灌入过多无关文件导致上下文污染。

## 1. 预设架构
- 当前预设：\`${preset}\`
- 编码标准：严格 UTF-8 纯文本 Markdown，兼容 Obsidian 与 Git。

## 2. 推荐冷读顺序
1. \`AI_CONSTITUTION.md\`（最高协作准则与隐私红线）
2. \`MANIFEST.md\`（本文件：目录地图与冷读顺序）
3. \`ONBOARDING.md\`（多 AI 读写安全与交接协议）
4. 偏好与原则目录（\`04-principles/\` 或 \`06-principles/\`）
5. 决策与时间线目录（\`03-decisions/\` 或 \`08-timeline/\` + \`11-decision-log/\`）
6. 仅按当前任务需要，再查阅具体项目或经历目录的 \`INDEX.md\`。

## 3. 目录总览
${folderList}

## 4. 命名约定
- 正式笔记统一使用日期前缀：\`YYYY-MM-DD-主题.md\`。
- 每篇笔记开头保留简短的「冷读上下文」头信息，确保单独抽出一篇也能被 AI 准确理解。
`;

  const onboarding = `# 多 AI 协作与交接协议（ONBOARDING）

> **冷读上下文**：本协议用于防止多个 AI 同时改写知识库导致结构混乱、内容覆盖或隐私泄露。

## 1. 单写入者 + 收件箱交接模型（Single-Writer / Inbox-Handoff）
- **网页端 AI（ChatGPT / Gemini / Claude Web / NotebookLM）**：
  - 仅通过只读镜像、云盘打包文件（\`pcos bundle\`）或只读 MCP 读取知识库。
  - 严禁直接修改正式目录；对话结束时输出标准「通用交接块」。
- **本地 Coding Agent（Antigravity / Claude Code / Codex / Cursor）**：
  - 未经用户明确核准，**仅允许写入 \`00-inbox/\`**，不得静默修改或覆盖正式目录。
  - 提交 Git 或对外分享前，必须先运行 \`pcos audit\` 检查结构与隐私泄露。

## 2. 通用交接块模板（Universal Handoff Block）
\`\`\`markdown
## Handoff Block — YYYY-MM-DD
- **来源工具**：<ChatGPT / Gemini / Claude / 等>
- **建议归类**：<单一主分类>

### 摘要（仅基于本次对话）
- [事实] ...
- [观点] ...

### 用户原话（逐字保留）
> 「...」

### 原始记录指针
- 归档位置：\`14-chat-archives/YYYY-MM-DD-主题.md\`（或粘贴关键原文）
\`\`\`
`;

  const inboxReadme = `# 00-inbox 收件箱分拣规则

- **定位**：所有新捕获笔记与 AI 交接块的唯一入口。
- **Agent 写入规则**：本地 Agent 只能向本目录写入新文件，文件名使用 \`YYYY-MM-DD-inbox-主题.md\`。
- **人工分拣流程**：
  1. 核对事实与用户原话，确认无编造内容。
  2. 运行 \`pcos audit\` 确认无密钥或隐私泄露。
  3. 移入单一主分类目录，并在该目录的 \`INDEX.md\` 中登记；跨分类关联仅写指针链接，不复制多份。
`;

  return { constitution, manifest, onboarding, inboxReadme };
}

/**
 * Execute `pcos init <target-dir> [--preset minimal|full] [--lang en|zh] [--force]`
 * @param {object} options
 * @returns {{ targetDir: string, preset: string, lang: string, createdCount: number }}
 */
export function runInit(options) {
  const { targetDir, preset = 'minimal', lang = 'en', force = false } = options;

  if (!targetDir) {
    throw new Error('Missing required argument: <target-dir>');
  }
  if (!PRESETS[preset]) {
    throw new Error(`Invalid preset "${preset}". Expected "minimal" or "full".`);
  }
  if (lang !== 'en' && lang !== 'zh') {
    throw new Error(`Invalid language "${lang}". Expected "en" or "zh".`);
  }

  const resolvedTarget = path.resolve(targetDir);
  if (isDirNonEmpty(resolvedTarget) && !force) {
    throw new Error(
      `Refusing to overwrite non-empty directory: ${resolvedTarget}\nPass --force to initialize anyway.`
    );
  }

  ensureDir(resolvedTarget);
  let createdCount = 0;

  if (lang === 'zh') {
    const docs = buildZhRootDocs(preset);
    writeUtf8(path.join(resolvedTarget, 'AI_CONSTITUTION.md'), docs.constitution);
    writeUtf8(path.join(resolvedTarget, 'MANIFEST.md'), docs.manifest);
    writeUtf8(path.join(resolvedTarget, 'ONBOARDING.md'), docs.onboarding);
    writeUtf8(path.join(resolvedTarget, '00-inbox', 'README.md'), docs.inboxReadme);
    createdCount += 4;
  } else {
    const rootCopies = [
      ['AI_CONSTITUTION.md', 'AI_CONSTITUTION.md'],
      ['MANIFEST.md', 'MANIFEST.md'],
      ['ONBOARDING.md', 'ONBOARDING.md'],
      ['INBOX_README.md', path.join('00-inbox', 'README.md')],
    ];
    for (const [srcName, destRel] of rootCopies) {
      const content = readUtf8(path.join(TEMPLATES_DIR, srcName));
      writeUtf8(path.join(resolvedTarget, destRel), content);
      createdCount += 1;
    }
  }

  // Copy reusable note templates into vault/templates/
  const noteTemplates = ['note-decision.md', 'note-experience.md', 'note-skill-card.md'];
  for (const tpl of noteTemplates) {
    const srcPath = path.join(TEMPLATES_DIR, tpl);
    if (fs.existsSync(srcPath)) {
      writeUtf8(path.join(resolvedTarget, 'templates', tpl), readUtf8(srcPath));
      createdCount += 1;
    }
  }

  // Create preset directories and per-folder INDEX.md
  for (const folder of PRESETS[preset]) {
    const folderPath = path.join(resolvedTarget, folder.dir);
    ensureDir(folderPath);
    writeUtf8(path.join(folderPath, 'INDEX.md'), buildFolderIndex(folder, lang));
    createdCount += 1;
  }

  return {
    targetDir: resolvedTarget,
    preset,
    lang,
    createdCount,
  };
}
