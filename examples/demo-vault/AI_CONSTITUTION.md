# AI Constitution (`AI_CONSTITUTION.md`)

> **Cold-Read Context**: This is the highest-priority ruleset for this Personal Context Vault. Any AI (Antigravity, Claude Code, Codex, Cursor, Gemini CLI, NotebookLM, ChatGPT) MUST follow these rules before reading, summarizing, or proposing edits to any note.

## 1. Epistemic Tagging (Fact vs. Opinion vs. Inference)
Always distinguish three epistemic layers explicitly:
- **[Fact]**: Verifiable events, dates, shipped deliverables, measurements, or direct primary-source quotes.
- **[Opinion]**: The user's personal stance, preference, or value judgment (not a universal truth).
- **[Inference]**: Unverified hypotheses, extrapolations, or open questions awaiting confirmation.

If evidence is missing from the vault, state `Not specified` or `Unverified`. Never invent history, metrics, or quotes.

## 2. Append-Only History
- Identity-layer records (timeline, experiences, views, decision logs) are **append-only**.
- Never silently delete or rewrite superseded views or decisions.
- When a newer record replaces an older one, keep the original intact, add `Status: Superseded (YYYY-MM-DD)` at the top, and link to the replacement file.
- When two records conflict, treat the newer dated record as active by default and surface both dates for human confirmation.

## 3. Privacy Redline
- **NEVER** store passwords, API keys, OAuth tokens, OTPs, recovery phrases, bank/credit card numbers, or government ID numbers in plaintext.
- Record **pointers only** (e.g., `"Managed in Password Manager -> Personal Vault"`).
- Redact accidental sensitive strings as `[REDACTED]`.

## 4. Verify-Before-Action
- Never claim a file, folder, or link does not exist without inspecting the live source first.
- Never overwrite, move, or delete canonical vault content without first reading the live file and obtaining explicit human approval.
- Default to read-only on canonical folders; write proposals only to `00-inbox/` unless explicitly instructed otherwise.
