# personal-context-os (`pcos`)

> **Stop explaining yourself to every new AI.**
> A zero-dependency, plain-Markdown **Personal Context Operating System & universal Agent Skills pack** — zero vector DB, zero vendor lock-in.

[简体中文](./README.zh-CN.md) | **English**

---

## Why Plain Markdown (No-RAG-First)?

Most "AI memory" tools trap your life inside proprietary cloud memory tabs or fragile local vector databases that silently lose context, blur facts with guesses, or lock you into a single vendor.

`personal-context-os` takes a **No-RAG-First** approach:

1. **Cold-Readable by Default**: Every note starts with a short self-contained context header (`Owner | Layer | Date | Scope`) and every folder has an `INDEX.md`, so any AI can understand a single file without ingesting your entire vault.
2. **Epistemic Discipline (`AI_CONSTITUTION.md`)**: Strictly separates `[Fact]`, `[Opinion]`, and `[Inference]`, enforces append-only history (`Superseded (YYYY-MM-DD)`), and sets a hard privacy redline against plaintext credentials.
3. **Single-Writer / Inbox-Handoff Safety (`ONBOARDING.md`)**: Web AIs read via read-only mirrors or UTF-8 bundles and emit structured Handoff Blocks; local coding agents write **only** to `00-inbox/` until you verify and file notes.
4. **Zero Dependencies & Strict UTF-8**: Pure Node.js ESM (`>= 18.0.0`, built-in modules only). Runs identically on Windows, macOS, and Linux with zero CJK/emoji mojibake.

---

## Architecture

```text
+-------------------------------------------------------------------+
|  Local Plain-Markdown Vault (Obsidian + Git, strict UTF-8)        |
|  AI_CONSTITUTION.md | MANIFEST.md | ONBOARDING.md | 00-inbox/ ... |
+---------------------------------+---------------------------------+
                                  |
              +-------------------+-------------------+
              |                                       |
              v (Read-Only MCP / Local Read)          v (pcos bundle --max-kb 500)
+---------------------------------+     +-----------------------------------+
|  Local Coding Agents            |     |  UTF-8 Consolidated Volumes       |
|  Antigravity / Claude Code /    |     |  NotebookLM / Google Drive /      |
|  Codex / Cursor / Gemini CLI    |     |  Gemini / Claude Projects         |
+----------------+----------------+     +-----------------+-----------------+
                 |                                        |
                 | Inbox-Only Write                       | Universal Handoff Block
                 +-------------------+--------------------+
                                     v
                     +-------------------------------+
                     |  00-inbox/ (Human Triage)     |
                     |  + pcos audit (Secret Scan)   |
                     +---------------+---------------+
                                     |
                                     v
                     +-------------------------------+
                     |  Verified Canonical Vault     |
                     +-------------------------------+
```

---

## Quickstart

Requires **Node.js `>= 18.0.0`**. No `npm install` needed.

### 1. Scaffold a new Personal Context Vault

```bash
# Minimal preset (6 folders: inbox, profile, projects, decisions, principles, archive)
node bin/pcos.mjs init ./my-vault --preset minimal --lang en

# Full 3-layer preset (16 folders: Staging + Archive + Identity + Raw)
node bin/pcos.mjs init ./my-vault --preset full --lang en

# Chinese templates & folder indices
node bin/pcos.mjs init ./my-vault-zh --preset full --lang zh
```

### 2. Audit structure, UTF-8 integrity, and privacy leaks

Run before every Git commit or external share:

```bash
node bin/pcos.mjs audit ./examples/demo-vault
```

Exits with code `0` when clean, and code `1` with exact `file:line` matches if high-severity secrets (API keys, private keys, tokens, Luhn-valid card numbers) or invalid UTF-8 bytes are detected.

### 3. Bundle into UTF-8 volumes for NotebookLM / Drive / Cloud LLMs

```bash
node bin/pcos.mjs bundle ./examples/demo-vault --out ./dist/bundle --max-kb 500
```

Produces clean `vault-bundle-part-1.md`, `vault-bundle-part-2.md`, ... with table of contents, explicit file-path separators, and verified UTF-8 integrity.

### 4. Derive a disposable SQLite FTS5 index & search (`v0.2`, Node >= 22.5)

Keep **plain Markdown as your Single Source of Truth**, and derive a fast, git-ignored SQLite index whenever you want instant search—using Node's built-in `node:sqlite` (zero external dependencies):

```bash
# Build disposable index at <vault>/.pcos/index.sqlite (auto git-ignored)
node bin/pcos.mjs index ./examples/demo-vault

# Instant search (English FTS5 BM25 ranking + CJK/emoji UTF-8 matching)
node bin/pcos.mjs search ./examples/demo-vault "aluminum"
node bin/pcos.mjs search ./examples/demo-vault "橄榄绿"
```

Delete `.pcos/index.sqlite` anytime and rebuild in milliseconds—your raw Markdown is never locked in a database.

### 5. Link one Personal Context Vault across multiple code projects (`v0.2`)

Keep your personal vault separate from code repos, and mount it into any project with one command:

```bash
node bin/pcos.mjs link ./my-app --vault ./my-vault
```

Installs `.agents/skills/` plus a read-only bridge (`.agents/PERSONAL_CONTEXT.md` & `.agents/pcos-vault.json`) so Antigravity, Claude Code, Cursor, and Codex share the same preferences and decision history across all your projects while enforcing `00-inbox/` write safety.

---

## Universal Agent Skills (`.agents/skills/`)

Drop `.agents/skills/` into your workspace or agent config directory (compatible with **Antigravity**, **Claude Code**, **Codex**, **Cursor**, and **Gemini CLI**):

| Skill | Purpose |
| --- | --- |
| [`context-onboarding`](./.agents/skills/context-onboarding/SKILL.md) | Enforces deterministic cold-read order (`AI_CONSTITUTION.md` -> `MANIFEST.md` -> `ONBOARDING.md` -> Preferences -> Decisions) to prevent context flooding. |
| [`conversation-distiller`](./.agents/skills/conversation-distiller/SKILL.md) | Implements the **7 Iron Rules** for verbatim-first, zero-hallucination distillation into `00-inbox/` handoff notes. |
| [`vault-privacy-guard`](./.agents/skills/vault-privacy-guard/SKILL.md) | Runs `pcos audit` before commits/shares and enforces *"verify live source before delete/overwrite"*. |

---

## Repository Structure

```text
personal-context-os/
├── bin/pcos.mjs                 # Zero-dependency CLI entry point
├── src/
│   ├── commands/                # init.mjs, audit.mjs, bundle.mjs, index-search.mjs, link.mjs
│   └── utils/                   # fs-helpers.mjs, privacy-patterns.mjs
├── templates/                   # AI_CONSTITUTION, MANIFEST, ONBOARDING, note templates
├── .agents/skills/              # Universal Agent Skills (SKILL.md)
├── examples/demo-vault/         # 100% fictional demo vault (Alex Rivera)
└── tests/cli.test.mjs           # End-to-end tests using built-in node:test
```

---

## Running Tests

```bash
node --test tests/cli.test.mjs
```

## License

[MIT](./LICENSE)
