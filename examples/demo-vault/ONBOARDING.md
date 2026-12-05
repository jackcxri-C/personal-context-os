# Multi-AI Onboarding & Handoff Protocol (`ONBOARDING.md`)

> **Cold-Read Context**: Defines how multiple AIs safely share one Personal Context Vault without corrupting structure, overwriting canonical notes, or leaking secrets.

## 1. Single-Writer / Inbox-Handoff Safety Model

| AI Surface | Access Mode | Allowed Action |
| --- | --- | --- |
| **Web AIs** (ChatGPT, Gemini, Claude Web, NotebookLM) | **Read-Only** (via cloud mirror, MCP, or `pcos bundle` UTF-8 uploads) | Read context; output a **Universal Handoff Block** at the end of important sessions. |
| **Local Coding Agents** (Antigravity, Claude Code, Codex, Cursor, Gemini CLI) | **Inbox-Only Write** | Read canonical folders; write drafts/handoffs **only to `00-inbox/`** unless the user explicitly approves canonical edits. |
| **Human Owner** | **Canonical Maintainer** | Reviews `00-inbox/`, runs `pcos audit`, moves verified notes into canonical folders, and commits to Git. |

## 2. Universal Handoff Block Template
When finishing a substantive session in a Web AI (or a local agent), emit this block verbatim so it can be dropped into `00-inbox/YYYY-MM-DD-handoff-topic.md`:

```markdown
## Universal Handoff Block — YYYY-MM-DD
- **Source AI**: <ChatGPT / Gemini / Claude / NotebookLM / Local Agent>
- **Topic**: <Short topic title>
- **Suggested Primary Folder**: <Single canonical folder, e.g., 11-decision-log/>

### Summary (Source-Only)
- [Fact] ...
- [Opinion] ...
- [Inference / Open Question] ...

### Verbatim User Quotes
> "..."

### Pending Confirmation / Conflicts
- None (or list existing note + date vs. new statement + date)

### Raw Transcript / Pointer
- Saved at: `14-chat-archives/YYYY-MM-DD-topic.md` (or paste essential raw excerpt below)
```

## 3. Pre-Commit & Pre-Share Checklist
1. Verify no secrets, tokens, or plaintext IDs were captured.
2. Run `pcos audit <vault-dir>` and confirm exit code `0`.
3. When uploading to NotebookLM or cloud LLMs, generate clean UTF-8 volumes via:
   `pcos bundle <vault-dir> --out ./dist/bundle --max-kb 500`
