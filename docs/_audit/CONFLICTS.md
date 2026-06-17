# CONFLICTS REGISTER — Revenue Growth Agency OS

**Audit date:** 2026-06-12
**Blueprint version:** v1.1

---

## How to read this register

Each entry = one detectable conflict or contradiction between the existing project and the Blueprint.
- **Severity:** BLOCKER (must resolve before any implementation) / MAJOR (should resolve before the relevant phase) / MINOR (cosmetic, naming, or documentation-level)
- **Decision:** All are PENDING until explicitly resolved by the project owner.

---

## Conflicts Detected

### C-001 — Missing `docs/_archive/` directory

- **Location:** `docs/` (root)
- **Nature:** Blueprint §5 recommends `docs/_archive/` as a deprecation target. It does not exist. This is not blocking — the directory is only needed once something gets deprecated.
- **Severity:** MINOR
- **Proposed resolution:** Create `docs/_archive/` as an empty directory with a `.gitkeep` when Phase 0 completes.
- **Decision:** PENDING

### C-002 — Missing `messages/` directory vs Blueprint placement

- **Location:** Project root vs `lib/i18n/messages/`
- **Nature:** Blueprint §5 shows `messages/` at the project root in the folder tree, but the comment `→ (lives in lib/i18n/messages)` indicates the actual location is `lib/i18n/messages/`. The canonical path is ambiguous. IMPLEMENTATION_PHASES.md Phase 1 lists `messages/{ar,en}.json` under Files To Create.
- **Severity:** MINOR
- **Proposed resolution:** Follow the Phase 1 spec: create `messages/` at root initially, or commit to `lib/i18n/messages/{ar,en}.json`. Settle during Phase 1 planning.
- **Decision:** PENDING

### C-003 — Hosting decision not made

- **Location:** `docs/blueprint/MASTER_BLUEPRINT.md` §33, `docs/IMPLEMENTATION_PHASES.md` Phase 1 risk #12
- **Nature:** The Blueprint leaves the hosting decision (Firebase App Hosting vs Vercel) unresolved for Phase 1 (P1-03). This affects `next.config.*`, deploy configuration, and environment variable setup.
- **Severity:** MAJOR — must be decided before P1-03 (Firebase setup).
- **Proposed resolution:** Record decision in `docs/_audit/` during Phase 1 Planning. Firebase App Hosting is the natural choice for a Firebase-heavy stack; Vercel has better Next.js DX.
- **Decision:** PENDING

### C-004 — Phase numbering mismatch between Blueprint and IMPLEMENTATION_PHASES.md

- **Location:** `docs/blueprint/MASTER_BLUEPRINT.md` §24 vs `docs/IMPLEMENTATION_PHASES.md` §Recommended Execution Order
- **Nature:** The Blueprint's ticket numbering (§24) groups Phases differently:
  - Blueprint Phase 3 = Agent Workforce (registry + runtime + approval center + hub + QA + run timeline)
  - Blueprint Phase 4 = Access & Integrations (vault + connectors)
  - Blueprint Phase 5 = Reports, Memory, Audit
  - IMPLEMENTATION_PHASES.md splits these into finer-grained phases (3, 3.5, 4, 5, 6, 7, 8, 9, 10).
  
  The IMPLEMENTATION_PHASES.md explicitly states: "This document wins for *order*; the Blueprint wins for *specs*." This is not actually a conflict — it's a documented design decision — but it creates risk of ticket-ID confusion.
- **Severity:** MINOR
- **Proposed resolution:** Always reference the IMPLEMENTATION_PHASES.md phase number for sequencing and the Blueprint ticket ID for specifications. The mapping is documented in the IMPLEMENTATION_PHASES.md phase headers. No action needed beyond awareness.
- **Decision:** PENDING (acknowledge)

### C-005 — Phase 3.5 sequencing ambiguity

- **Location:** `docs/IMPLEMENTATION_PHASES.md` §Recommended Execution Order
- **Nature:** The recommended order is `0 → 1 → 2 → 3 → 4 → 5 → 6 → [3.5 ∥ 7] → 8 → 9 → 10`. Phase 3.5 is shown parallel with Phase 7, but the Phase 3.5 block in DEEPSEEK_COWORK_PROMPTS.md says it "needs only Phases 1+3" and "can run any time after Phase 3." The Blueprint §27½ says "runs after Phase 3 (registry + approvals exist) and may run in parallel with Phase 4." There are three different sequencing suggestions.
- **Severity:** MINOR
- **Proposed resolution:** Phase 3.5's actual dependency is Phases 1+3 (registry + provisional catalog). The IMPLEMENTATION_PHASES.md placement (parallel with 7) is the worst-case slot; it can run as early as post-Phase 3. Decide the actual slot during Phase 3 completion review.
- **Decision:** PENDING

### C-006 — Empty directories may cause confusion

- **Location:** All 11 top-level directories
- **Nature:** `app/`, `components/`, `functions/`, `lib/`, `public/`, `scripts/`, `tests/`, `types/`, `workers/` exist as empty directories. A naive tool or agent might interpret their existence as partial implementation (e.g., "`app/` exists, so Next.js is installed"). In reality, these are placeholders with zero content.
- **Severity:** MINOR
- **Proposed resolution:** Ensure Phase 1 starts by installing dependencies and populating these directories from scratch. The empty directories are harmless scaffolding and match the Blueprint structure. No action needed — just a note for Phase 1 planning.
- **Decision:** PENDING

### C-007 — No `.gitignore` detected

- **Location:** Project root
- **Nature:** No `.gitignore` file was found. While not explicitly mandated by the Blueprint (which focuses on `.env.example`), a `.gitignore` is essential for any real project. The Blueprint does reference `.next`, `node_modules`, and `.git` as excluded paths in §36.1 and §4.1 audit instructions.
- **Severity:** MAJOR — should be created before any code is written (Phase 1, P1-02 tooling baseline).
- **Proposed resolution:** Create `.gitignore` as part of P1-02 (tooling baseline) with standard Next.js + Firebase entries. Note: the Master Audit Prompt considers this read-only, so this is a recommendation for Phase 1, not an action for this session.
- **Decision:** PENDING

---

## Summary

| Severity | Count | IDs |
|---|---|---|
| BLOCKER | 0 | — |
| MAJOR | 2 | C-003 (hosting decision), C-007 (no .gitignore) |
| MINOR | 5 | C-001, C-002, C-004, C-005, C-006 |

**No implementation-level conflicts exist** because no implementation code exists. All conflicts are structural/process-level and none block Phase 0 from completing.

---

## Items Explicitly NOT Conflicts

The following Blueprint items were checked and found to have no conflict, despite being common sources of drift:

1. **Folder naming:** The existing top-level directory names match Blueprint §5 exactly (`app/`, `components/`, `lib/`, `types/`, `functions/`, `tests/`, `docs/`). No rename needed.
2. **Document naming:** `docs/blueprint/MASTER_BLUEPRINT.md` exists at the expected path. `docs/IMPLEMENTATION_PHASES.md` exists. `docs/DEEPSEEK_COWORK_PROMPTS.md` exists.
3. **Collection naming:** No Firestore collections exist, so no naming drift is possible.
4. **Type naming:** No types exist, so no type-shape conflicts.
5. **Route naming:** No routes exist, so no path collisions.
6. **Anti-Mess Rule violations:** None detectable — no code exists to violate rules 1–14.
7. **Secret leakage:** No secrets exist to leak.
8. **Cross-client data isolation:** No client data exists to isolate.
9. **RTL/CSS physical properties:** No CSS exists to violate logical-property rules.
10. **Direct external fetch:** No external API calls exist to check.
11. **Approval bypass:** No approval logic exists to bypass.
