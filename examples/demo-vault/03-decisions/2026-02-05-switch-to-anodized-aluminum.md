# 2026-02-05 — Decision: Switch Housing to Anodized 6061 Aluminum

> **Cold-Read Context**: Owner: `Alex Rivera (Fictional Persona)` | Layer: `Identity (Append-Only)` | Date: `2026-02-05` | Status: `Active` (Supersedes [2025-11-12-use-3d-printed-nylon-shell.md](./2025-11-12-use-3d-printed-nylon-shell.md))

## 1. Decision Statement
- **[Opinion / Commitment]**: Machine the Luma v2 lamp head from 6061 aluminum with matte bead-blasted anodizing instead of SLS PA12 nylon.

## 2. Verified Context & Constraints
- **[Fact]**: Upgrading to a 12W high-CRI LED module caused the nylon test shell to reach 58°C in 90 minutes, exceeding the 50°C comfort threshold.
- **[Fact]**: The aluminum test block stayed at 43.5°C after 4 hours under identical ambient conditions.

## 3. Alternatives Considered
| Option | Pros | Cons | Why Chosen / Rejected |
| --- | --- | --- | --- |
| SLS PA12 Nylon | Low setup cost | Poor thermal conductivity at 12W | Rejected (failed thermal test) |
| CNC 6061 Aluminum | Acts as passive heatsink; premium feel | Higher per-unit cost at 50 units | **Chosen** |

## 4. Expected Outcomes
- **[Inference]**: Zero thermal throttling over multi-hour desk use and stronger perceived build quality at the spring showcase.

## 5. Rollback / Revisit Criteria
- Revisit if per-unit machined cost exceeds \$38 at 50-unit volume or lead time slips past 3 weeks.
