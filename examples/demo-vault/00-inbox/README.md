# `00-inbox/` — Triage & Archival Rules

> **Cold-Read Context**: Staging area for all incoming notes, quick captures, and AI handoff blocks. Nothing in `00-inbox/` is considered canonical until human-verified.

## Rules
1. **Agent Write Boundary**: Local coding agents may write **only** into `00-inbox/` using the naming pattern `YYYY-MM-DD-inbox-topic.md`.
2. **Weekly Triage**: Review items in `00-inbox/` once per week:
   - Verify facts and verbatim quotes against the original conversation.
   - Redact any accidental credentials as `[REDACTED]`.
   - Move each verified item to its **single primary canonical folder** and register it in that folder's `INDEX.md`.
   - Add relative links (pointers) if another folder should reference it—never duplicate the note.
3. **Audit Before Sync**: Run `pcos audit <vault-dir>` before pushing to Git or bundling for cloud AI tools.
