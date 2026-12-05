---
name: context-onboarding
description: Cold-read a Personal Context OS Markdown vault in deterministic order (Constitution -> Manifest -> Onboarding -> Preferences -> Timeline/Decisions) without flooding the context window.
---

# Context Onboarding Skill

Use this skill whenever you start working with a user's Personal Context Vault (`personal-context-os` structure).

## Mandatory Cold-Read Order
Do **not** recursively dump or scan the entire vault on the first turn. Follow this exact sequence:

1. **Read `AI_CONSTITUTION.md` first**
   - Internalize epistemic tagging (`[Fact]`, `[Opinion]`, `[Inference]`), append-only history rules, privacy redlines, and verify-before-action constraints.
2. **Read `MANIFEST.md` second**
   - Learn the vault preset (`minimal` vs `full`), directory map, and naming conventions.
3. **Read `ONBOARDING.md` third**
   - Confirm your write boundary: default to **read-only** on canonical folders and write proposals only to `00-inbox/` unless the user explicitly approves canonical edits.
4. **Read Preferences & Principles**
   - Open `04-principles/INDEX.md` (`minimal`) or `06-principles/INDEX.md` (`full`) and read active preference notes.
5. **Read Timeline & Active Decisions**
   - Open `03-decisions/INDEX.md` (`minimal`) or `08-timeline/INDEX.md` + `11-decision-log/INDEX.md` (`full`).
   - Always honor newer dated records when an older entry is marked `Superseded (YYYY-MM-DD)`.
6. **Targeted Deep Dive Only**
   - Only open `INDEX.md` and specific notes inside project, work, learning, or experience folders that directly match the user's current request.

## Guardrails
- Never read outside the designated vault directory.
- Never assume a note exists without checking the live directory or `INDEX.md`.
- If a required fact is missing from the vault, state `Not specified` and ask the user rather than guessing.
