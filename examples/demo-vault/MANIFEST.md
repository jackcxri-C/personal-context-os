# Vault Manifest (`MANIFEST.md`)

> **Cold-Read Context**: Root manual and deterministic reading order for this plain-Markdown Personal Context Vault. Compatible with Obsidian, Git, and any AI agent.

## 1. Architecture Philosophy
- **Cold-Readable by Default**: Every note begins with a short context header (owner, layer, date, scope) so a single extracted file makes sense on its own.
- **Plain Markdown + Strict UTF-8**: Zero database, zero proprietary format, zero vendor lock-in.
- **Single Primary Home + Pointers**: Every insight lives in one primary folder. Cross-category references use relative Markdown links rather than duplicate copies.

## 2. Mandatory Cold-Read Order for AIs
To avoid flooding the context window, read files in this exact sequence:
1. `AI_CONSTITUTION.md` — epistemic rules, append-only history, privacy redline.
2. `MANIFEST.md` — this file (vault map and conventions).
3. `ONBOARDING.md` — multi-AI read-only / inbox-handoff safety protocol.
4. Principles & Preferences (`04-principles/INDEX.md` in `minimal`, or `06-principles/INDEX.md` in `full`).
5. Timeline & Decisions (`03-decisions/INDEX.md` in `minimal`, or `08-timeline/INDEX.md` + `11-decision-log/INDEX.md` in `full`).
6. Only then open specific project, work, or experience `INDEX.md` files relevant to the current task.

## 3. Layer Overview
- **Staging (`00-inbox/`)**: Single write entry point for raw captures and AI handoff blocks.
- **Archive Layer**: Mutable facts, projects, work, learning, finance pointers, principles (leave dated changelog entries on major updates).
- **Identity Layer**: Append-only timeline, experiences, views, decision logs, mental models, and verified skill cards.
- **Raw Layer**: Immutable conversation archives and frozen exports for traceability.

## 4. Naming Conventions
- Dated notes: `YYYY-MM-DD-kebab-topic.md`
- Folder indices: `INDEX.md` inside every numbered directory
- Templates: `templates/note-*.md`
