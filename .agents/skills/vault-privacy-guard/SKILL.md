---
name: vault-privacy-guard
description: Pre-commit and pre-share privacy audit workflow for Personal Context Vaults, enforcing pcos audit and verify-live-source-before-delete/overwrite safety checks.
---

# Vault Privacy Guard Skill

Use this skill before any Git commit, Git push, cloud sync, `pcos bundle` export, or destructive vault edit.

## 1. Pre-Commit / Pre-Share Audit Workflow
1. Run the zero-dependency CLI auditor against the vault:
   ```bash
   node bin/pcos.mjs audit <vault-dir>
   ```
   (Or `pcos audit <vault-dir>` if installed globally.)
2. Inspect the report:
   - **Exit code `0`**: Structural health, UTF-8 integrity, and high-severity secret checks passed. Review any `[MEDIUM]` warnings (emails, phones, IDs) to confirm they are intentional or fictional.
   - **Exit code `1`**: **STOP immediately.** Do not commit, push, or bundle. Open every reported `file:line`, replace real credentials with `[REDACTED]` or a non-sensitive pointer, and re-run `pcos audit` until exit code is `0`.
3. If preparing files for NotebookLM, Google Drive, or cloud LLMs:
   - Run `pcos bundle <vault-dir> --out <output-dir> --max-kb 500`.
   - Confirm the summary table reports `UTF-8 Integrity: VERIFIED`.

## 2. Verify-Live-Source Before Delete or Overwrite
Before deleting, moving, or overwriting **any** existing vault file or section:
1. **Read the live file first** from disk (never rely on memory or an outdated summary).
2. **Check append-only status**: If the file lives in an Identity Layer folder (`03-decisions/`, `08-timeline/` through `13-skills-and-lessons/`), do **not** delete superseded content—mark it `Superseded (YYYY-MM-DD)` and link the new note instead.
3. **Confirm with the user** before applying destructive changes or executing `git push`.
