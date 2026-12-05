---
name: conversation-distiller
description: Distill raw AI conversations or transcripts into verbatim-first, zero-hallucination Personal Context OS handoff notes following the 7 Iron Rules.
---

# Conversation Distiller Skill

Use this skill when the user asks to distill a conversation, meeting transcript, or chat log into structured Personal Context Vault notes (for `00-inbox/` or handoff).

## The 7 Iron Rules
1. **Source-Only**: Extract strictly from the provided conversation or transcript. Add zero external filler, assumptions, or unstated motivations.
2. **Verbatim User Quotes**: Preserve key user statements verbatim inside quotation marks (`"..."` or `「...」`). If wording is reconstructed or uncertain, mark it explicitly as `[uncertain wording]`.
3. **Exact Dates, Numbers, and Names**: Keep dates, metrics, and proper nouns exact. If a detail is missing in the source, write `Not specified`—never extrapolate or round.
4. **Single Primary Category + Pointer Suggestions**: Assign every distilled item to **one** primary canonical folder. If it relates to another folder, list a relative link under `Pointer Suggestions`—never create duplicate copies.
5. **Pending Confirmation List**: Whenever classification is ambiguous or a new statement conflicts with an existing vault record, do **not** auto-decide. Record both the old date/statement and new date/statement in `Pending Confirmation`.
6. **Automatic Secret Redaction**: Replace any API keys, passwords, tokens, OTPs, phone numbers, or ID/card numbers with `[REDACTED]`.
7. **Explicit Superseding**: If the user replaces an older plan, view, or decision, mark it explicitly as `Superseded (YYYY-MM-DD)` with the replacement date and pointer.

## Mandatory Output Structure
Always emit the distilled note using this exact Markdown structure:

```markdown
# YYYY-MM-DD — Distilled Handoff: <Topic>

> **Cold-Read Context**: Source: `<Conversation / Tool>` | Date: `YYYY-MM-DD` | Status: `Inbox Draft (Pending Human Review)`

## Coverage Note
- Source range covered: <e.g., turns 1–18 or transcript lines 1–120>
- Omissions / redactions: <None or list `[REDACTED]` items>

## Distilled Entries
### 1. <Entry Title>
- **Primary Folder**: `<e.g., 11-decision-log/>`
- **Epistemic Tag**: `[Fact]` | `[Opinion]` | `[Inference]`
- **Date**: `YYYY-MM-DD` (or `Not specified`)
- **Summary**: ...
- **Verbatim User Quote**: "..."

## Pending Confirmation
- None (or list ambiguities / conflicts with both dates)

## Pointer Suggestions
- `<Primary Entry>` -> link from `<Secondary Folder/INDEX.md>`

## Rule Candidates
- None (or durable workflow rules observed across sessions that may belong in `principles/`)
```

## Write Boundary
Save the output only to `00-inbox/YYYY-MM-DD-inbox-<topic>.md` unless the user explicitly approves writing directly to a canonical folder.
