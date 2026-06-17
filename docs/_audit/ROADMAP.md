# IMPLEMENTATION ROADMAP — Revenue Growth Agency OS

**Audit date:** 2026-06-12
**Blueprint version:** v1.1
**Source:** `docs/IMPLEMENTATION_PHASES.md` execution order

---

## Phase Status Overview

| Phase | Name | Status | Completion | Key Findings |
|---|---|---|---|---|
| **0** | Project Audit & Existing Folder Mapping | **IN PROGRESS** | ~80% | Audit docs being written this session. 3 of 4 target files will be complete. |
| 1 | Foundation | NOT_STARTED | 0% | All 10 tickets (P1-02..P1-10) pending. Zero config/source files exist. |
| 2 | Core Management | NOT_STARTED | 0% | All 8 tickets (P2-01..P2-08) pending. |
| 3 | Agent Registry & Profiles | NOT_STARTED | 0% | All 2 tickets (P3-01..P3-02) pending. |
| 3.5 | Agent Upload & Definition | NOT_STARTED | 0% | All 8 tickets (P3.5-01..P3.5-08) pending. |
| 4 | Approval Center | NOT_STARTED | 0% | Pending. |
| 5 | Access Vault | NOT_STARTED | 0% | Pending. |
| 6 | Agent Runtime | NOT_STARTED | 0% | Pending. |
| 7 | Reports & Analytics | NOT_STARTED | 0% | Pending. |
| 8 | Memory System | NOT_STARTED | 0% | Pending. |
| 9 | MCP/API Hub | NOT_STARTED | 0% | Pending. |
| 10 | External Integrations | NOT_STARTED | 0% | Pending. |

**Legend:** NOT_STARTED (0%) / PARTIAL (1–99%) / DONE (100%, all acceptance criteria met, tests green, changelog complete)

---

## Phase 0 — Current State

- **Status:** IN PROGRESS (~80%)
- **Completed:** `EXISTING_INVENTORY.md`, `BLUEPRINT_MAPPING.md`, `CONFLICTS.md` (writing this session)
- **Remaining:** Final summary in chat (this session's STEP 5)
- **Acceptance criteria status:**
  - ☐ All four audit docs exist (`ROADMAP.md` is the 4th; `READINESS.md` per §36.1 is noted below)
  - ✅ Every Blueprint §5 folder mapped (70+ entries)
  - ✅ Every Blueprint §6 collection mapped (29 collections)
  - ✅ Every Blueprint §18 page mapped (31 pages)
  - ✅ Every Blueprint §20 route mapped (29 routes)
  - ✅ Every Blueprint §21 function mapped (22 functions)
  - ☑ Every conflict has proposed resolution with `decision=PENDING` (7 conflicts, 0 BLOCKER)
  - ✅ Git status clean outside `docs/_audit/` (no source files exist to modify)
  - ✅ Recommended starting ticket named (below)

**Note on READINESS.md:** The Blueprint §36.1 specifies `READINESS.md` as the 4th audit output. The Master Audit Prompt from DEEPSEEK_COWORK_PROMPTS.md specifies `ROADMAP.md` as the 4th output. This document (`ROADMAP.md`) combines both needs: phase readiness + recommended next action. Per the Phase 0 block in DEEPSEEK_COWORK_PROMPTS.md, this phase IS the Master Audit — use the Master Audit Prompt (§1).

---

## Recommended Execution Sequence

Per `docs/IMPLEMENTATION_PHASES.md` §Recommended Execution Order:

```
0 → 1 → 2 → 3 → 4 → 5 → 6 → [3.5 ∥ 7] → 8 → 9 → 10
```

**Strict spine:** 0 → 1 → 2 → 3 → 4 → 5 → 6. Approvals (4) and Vault (5) before Runtime (6) — the run pipeline is born governed. No "temporary auto-approve" code to rip out.

---

## Recommended Next Phase

### Phase 0 — Complete the Audit (current session)

Finish writing the 4 output files and deliver the chat summary with counts and highest-risk findings.

### Phase 1 — Foundation (recommended next action)

**Why Phase 1 next:** This is a greenfield project. Nothing exists to build on. Phase 1 establishes the entire tooling baseline: Next.js, TypeScript, Firebase, i18n, theming, auth, roles, RBAC, and the first Firestore rules. Every subsequent phase depends on it.

**Recommended starting ticket:** P1-02 (Tooling baseline: TS strict, ESLint, Prettier, path aliases, scripts)

**What P1-02 involves:**
- Initialize `package.json` with Next.js 14+, Firebase, shadcn/ui, next-intl, zod, Tailwind, Vitest, Playwright
- Create `tsconfig.json` with strict mode and path aliases
- Create `.eslintrc.*` and `.prettierrc.*`
- Verify `npm run typecheck && npm run lint && npm run build` passes on a scaffolded Next.js app

**Immediate prerequisite (before P1-02):**
- Resolve C-003: Decide Firebase App Hosting vs Vercel (MAJOR)
- Create `.gitignore` as the first file in the repo (C-007, MAJOR)

**Phase 1 dependencies from Phase 0:**
- Phase 0 must be complete (all 4 audit docs exist)
- All PENDING conflicts with severity MAJOR must be resolved (C-003, C-007)

---

## Phase-by-Phase Prerequisites & Blockers

### Phase 1 — Foundation

| Prerequisite | Status | Action |
|---|---|---|
| Phase 0 complete | IN PROGRESS | Finish this session |
| C-003 hosting decision | PENDING | Owner decision required |
| C-007 .gitignore | PENDING | Create during P1-02 |
| Hosting platform account | UNKNOWN | Firebase project + Vercel account (or App Hosting) |

**Blocker conflicts:** None (C-003 and C-007 should be resolved during Phase 1, not before it starts)

**Phase 1 tickets:** P1-02 through P1-10 (P1-01 is the audit itself, tracked as Phase 0)
**Estimated sessions:** 3–4
**Estimated tokens:** ~60–90k

### Phase 2 — Core Management

| Prerequisite | Status | Action |
|---|---|---|
| Phase 1 complete (CP-1 passed) | NOT_STARTED | Wait for Phase 1 |
| Audit writer lib design | NOT_STARTED | Pull forward from P5-01 |

**Blocker conflicts:** None

**Phase 2 tickets:** P2-01 through P2-08
**Estimated sessions:** 4–5
**Estimated tokens:** ~80–120k

### Phase 3 — Agent Registry & Profiles

| Prerequisite | Status | Action |
|---|---|---|
| Phase 1 complete (roles/RBAC) | NOT_STARTED | Wait for Phase 1 |
| Phase 2 (shell consistency, no data dependency) | NOT_STARTED | Can start in parallel with Phase 2's tail |
| Provisional action catalog (`lib/actions/catalog.ts`) | NOT_STARTED | Created this phase; needed by 3.5/4/6/9 |

**Blocker conflicts:** None

**Phase 3 tickets:** P3-01, P3-02
**Estimated sessions:** 2–3
**Estimated tokens:** ~50–70k

### Phase 3.5 — Agent Upload & Definition

| Prerequisite | Status | Action |
|---|---|---|
| Phase 3 complete (registry + provisional catalog) | NOT_STARTED | Wait |
| Phase 2 complete (audit writer + storage rules) | NOT_STARTED | Wait |
| Sequencing decision (C-005) | PENDING | Owner to decide: run after Phase 3, or parallel with Phase 7 |

**Blocker conflicts:** None

**Phase 3.5 tickets:** P3.5-01 through P3.5-08
**Estimated sessions:** 5–6
**Estimated tokens:** ~100–140k

### Phase 4 — Approval Center

| Prerequisite | Status | Action |
|---|---|---|
| Phases 1–2 complete | NOT_STARTED | Wait |
| Phase 3.5 (optional — adapter only if it shipped) | NOT_STARTED | Can proceed without 3.5 |

**Blocker conflicts:** None

**Phase 4 tickets:** (P3-05 generalized + sweeper)
**Estimated sessions:** 2–3
**Estimated tokens:** ~50–70k

### Phase 5 — Access Vault

| Prerequisite | Status | Action |
|---|---|---|
| Phases 1–2, 4 complete | NOT_STARTED | Wait |
| GCP Secret Manager setup | UNKNOWN | Project owner / GCP admin action |
| Emulator SecretStore interface design | NOT_STARTED | Planning decision |

**Blocker conflicts:** None

**Phase 5 tickets:** P4-01..P4-03, P4-06
**Estimated sessions:** 2–3
**Estimated tokens:** ~45–65k

### Phase 6 — Agent Runtime

| Prerequisite | Status | Action |
|---|---|---|
| Phases 1–5 complete | NOT_STARTED | Wait |
| Anthropic API key for staging | UNKNOWN | Owner to provision |
| Mock LLM provider design for CI | NOT_STARTED | Planning decision |

**Blocker conflicts:** None

**Phase 6 tickets:** P3-03..P3-09 (excluding P3-01/02 done in Phase 3, P3-05 done in Phase 4)
**Estimated sessions:** 5–7
**Estimated tokens:** ~110–150k

### Phase 7 — Reports & Analytics

| Prerequisite | Status | Action |
|---|---|---|
| Phases 1–6 complete (data to report on) | NOT_STARTED | Wait |

**Phase 7 tickets:** P5-01, P5-04, P5-05
**Estimated sessions:** 3
**Estimated tokens:** ~60–80k

### Phases 8, 9, 10 — Post-MVP

All phases NOT_STARTED. Depend on Phases 1–7 (8), Phases 1–7 (9), Phases 1–9 (10). No blocker conflicts.

---

## Milestone Map (Tags)

```
v0.0-audit        ← CURRENT (after Phase 0, this session)
v0.1-foundation   ← after Phase 1 (CP-1)
v0.2-core         ← after Phase 2 (CP-2)
v0.3-agents       ← after Phase 3
v0.4-governance   ← after Phases 4+5 (CP-3)
v0.5-runtime      ← after Phase 6 (CP-4)
v0.6-agent-import ← after Phase 3.5
v0.1-mvp          ← after Phase 7 + CP-5  (MVP release tag)
v0.8-memory       ← after Phase 8
v0.9-hub          ← after Phase 9 (CP-6)
v1.0-integrations ← after Phase 10
```

---

## Review Checkpoint Schedule

| Checkpoint | After Phase | Gate |
|---|---|---|
| CP-1 Foundation Review | Phase 1 | RTL/i18n, auth/session security, rules harness |
| CP-2 Isolation Review | Phase 2 | Cross-client isolation, audit coverage, status machine |
| CP-3 Governance Review | Phase 4+5 | Approval bypass, secret leaks, decision forgery |
| CP-4 Runtime Review | Phase 6 | Cost caps, critical-block, prompt-injection, run isolation |
| CP-5 MVP QA | Phase 7 (+3.5) | Full MVP acceptance pass, both locales/themes |
| CP-6 Hub Review | Phase 9 | No-external-fetch scan, catalog single-source, seam regression |
| CP-7 Per-Connector Review | Each Phase 10 connector | Token handling, risk mapping, sandbox tests |

---

## Recommended Next Action

**Complete Phase 0 this session** (deliver 4 audit docs + chat summary).

**Then immediately begin Phase 1, ticket P1-02** (Tooling baseline):
1. Resolve hosting decision (C-003) — Firebase App Hosting vs Vercel
2. Initialize the project: `npx create-next-app@latest` with TypeScript, Tailwind, App Router
3. Install remaining deps: Firebase, shadcn/ui, next-intl, zod, Vitest, Playwright
4. Create `.gitignore` with standard Next.js + Firebase entries
5. Create `tsconfig.json` with strict mode + path aliases matching Blueprint §5
6. Verify green: `npm run typecheck && npm run lint && npm run build`

**Prerequisites that must be resolved before any code is written:**
- C-003: Hosting decision (MAJOR)
- C-007: Create `.gitignore` (MAJOR)

**No BLOCKER conflicts exist.** The path from audit to implementation is clear.
