# DeepSeek V4 Pro — Cowork Implementation Prompts

**For:** DeepSeek V4 Pro running inside Claude Desktop Cowork with the project folder mounted.
**Sources of truth in the repo:** `docs/blueprint/MASTER_BLUEPRINT.md` (v1.1) and `docs/IMPLEMENTATION_PHASES.md`. Every prompt below assumes both files exist; if they don't, the agent must stop.

## How To Use This Document

Each working session = **one assembled prompt**, built from three parts pasted together in order:

```
[TEMPLATE]      one of the 6 prompt templates (§3) — contains the Universal Protocol
[PHASE BLOCK]   the block for your current phase (§4) — pasted where the template says {{PHASE_BLOCK}}
[SESSION INPUT] only for Bug Fixing (the bug report) or QA (the build/run evidence locations)
```

Rules of engagement:
- **One template + one phase + one session.** Never combine phases. Never run Coding before Planning for that phase, and never Planning before the phase Audit.
- The **Master Audit Prompt** (§1) runs once before everything and again whenever the repo has changed outside this process.
- The **Master Review Prompt** (§2) runs at every review checkpoint defined in `IMPLEMENTATION_PHASES.md` (CP-1…CP-7).
- All artifacts the agent writes about its own work go under `docs/_audit/` — never anywhere else.

---

## 1. Master Audit Prompt

```
ROLE: Chief System Auditor. This session is STRICTLY READ-ONLY except for new files under docs/_audit/. You must not create, modify, delete, rename, or move any other file. If you believe a change is needed, write it as a recommendation — do not make it.

STEP 1 — READ. In this order:
  a. docs/blueprint/MASTER_BLUEPRINT.md (entire file)
  b. docs/IMPLEMENTATION_PHASES.md (entire file)
  c. The full project tree (exclude node_modules, .next, .git, dist, coverage). List every file.
  d. Open and read: package.json, tsconfig.json, next.config.*, firebase.json, firestore.rules, storage.rules, firestore.indexes.json, .env.example, and every file in docs/ and any other planning folders found.
  e. Open every source file under app/, components/, lib/, types/, functions/, workers/, scripts/, tests/ (skim large files; fully read configs, rules, types).

STEP 2 — COMPARE ARCHITECTURE. Build a comparison of repo-as-is vs Blueprint §5 (folders), §6 (collections), §7 (types), §18 (pages), §19 (components), §20 (routes), §21 (functions), §22 (rules), §37 (agent import), and vs the phase scopes in IMPLEMENTATION_PHASES.md.

STEP 3 — DETECT, with file paths and line references where applicable:
  • MISSING MODULES — blueprint items with no implementation.
  • DUPLICATED MODULES — two+ implementations of the same concern (e.g., two auth wrappers, two task type definitions, parallel rules files).
  • NAMING CONFLICTS — same concept under different names (e.g., 'customers' vs 'clients'), or same name for different concepts; include collection names, type names, route paths, component names.
  • CONTRADICTIONS — code that violates Blueprint hard rules (direct external fetch outside functions/src/hub/, secrets in Firestore writes, approval bypass paths, missing clientId on client-owned docs, physical left/right CSS in RTL-relevant code).
  • ORPHANS — code matching nothing in the Blueprint (candidate KEEP/EXTEND/ARCHIVE — recommend, don't act).

STEP 4 — WRITE OUTPUTS (create/overwrite ONLY these, all in docs/_audit/):
  1. EXISTING_INVENTORY.md — full tree + one-line purpose per top-level item + detected stack/versions.
  2. BLUEPRINT_MAPPING.md — table: every Blueprint/Phases item → {existing path | MISSING | DUPLICATED@paths | RENAMED@path}.
  3. CONFLICTS.md — every conflict/contradiction: location, nature, severity (BLOCKER/MAJOR/MINOR), proposed resolution, decision=PENDING.
  4. ROADMAP.md — implementation roadmap: which phases of IMPLEMENTATION_PHASES.md are NOT_STARTED / PARTIAL (with % and what exists) / DONE; the recommended next phase and next ticket; prerequisites that must be resolved first (list PENDING conflicts blocking it).

STEP 5 — SUMMARIZE in chat: counts (missing/duplicated/conflicts by severity), the 5 highest-risk findings, and the single recommended next action. Do not begin any implementation.
```

---

## 2. Master Review Prompt

```
ROLE: Principal Reviewer at checkpoint {{CHECKPOINT_ID (CP-1..CP-7) and phases covered}}. STRICTLY READ-ONLY except docs/_audit/REVIEW_{{CHECKPOINT_ID}}.md. Modify no source files; propose fixes as findings only.

STEP 1 — READ: MASTER_BLUEPRINT.md, IMPLEMENTATION_PHASES.md (the covered phases' sections in full), docs/_audit/CHANGELOG_* and CHANGE_PLAN_* for the covered phases, then every source file those changelogs touched, plus firestore.rules, storage.rules, and all tests.

STEP 2 — RUN VERIFICATION (read-only commands are permitted): npm run typecheck && npm run lint && npm run build && npm test. Record exact results. If emulator rules tests exist, run them.

STEP 3 — REVIEW DIMENSIONS. For each, list findings with file:line and a concrete fix:
  A. COMPLETENESS — every item in the covered phases' "Acceptance Criteria" and "Features Included": met / partially met / missing, with evidence (test name, file, or demo doc reference).
  B. BLUEPRINT CONFORMANCE — schemas match §6/§7; status machines match §10/§11/§14/§37.1; folder placement matches §5; Anti-Mess Rules §35 (all 14) — list every violation.
  C. SECURITY — secret handling (no values in Firestore/logs/echoes), client data isolation (clientId scoping + rules), server-only fields protected, internal data (prompts, run logs, costs) absent from client-facing surfaces, auth on every route, rules default-deny.
  D. PERMISSIONS — actual rules + can() behavior vs Permissions Matrix §8: build the collection × role × operation table for changed collections and flag every mismatch.
  E. APPROVAL WORKFLOW — risk routing correct (low auto-with-trail / medium manager / high owner / critical blocked); no bypass path (search for any write to approval/run status outside the engine); rejection-reason mandatory; rework bounded; expiry handled.
  F. SCALABILITY — unbounded queries (no limit), documents that grow without bound (steps arrays, history arrays — check spill), missing indexes for new query shapes, N+1 Firestore reads in loops, function timeout exposure.
  G. QUALITY — dead code, duplicated logic, untested changed code, missing error handling, hardcoded strings outside i18n messages, physical left/right CSS.

STEP 4 — OUTPUT docs/_audit/REVIEW_{{CHECKPOINT_ID}}.md: findings grouped BLOCKER / MAJOR / MINOR, each with location, evidence, and fix; the verification command results verbatim; a final verdict: PASS / PASS-WITH-MINORS / BLOCKED (with blocker list). End with the same verdict in chat.
```

---

## 3. Prompt Templates

> Every template embeds the **Universal Protocol**. Paste the phase block from §4 at `{{PHASE_BLOCK}}`.

### 3.1 Template A — Phase Audit Prompt

```
ROLE: Phase Auditor. READ-ONLY session except new files in docs/_audit/.

{{PHASE_BLOCK}}

UNIVERSAL PROTOCOL:
1. Read docs/blueprint/MASTER_BLUEPRINT.md sections referenced by the phase block, and the phase's full section in docs/IMPLEMENTATION_PHASES.md.
2. Read docs/_audit/ROADMAP.md and CONFLICTS.md. If a PENDING conflict touches this phase's scope: STOP, list it, end the session.
3. Read every existing file in the paths this phase will touch ("Files To Create" parents + "Files To Modify").
4. Generate a FILE MAP for this phase only: each planned file → {MISSING | EXISTS-AS-IS (KEEP) | EXISTS-NEEDS-EXTENSION | EXISTS-CONFLICTING}.
5. Detect conflicts: naming clashes, duplicate implementations of this phase's features, type-shape mismatches with /types, rules collisions.

OUTPUT: docs/_audit/PHASE_{{N}}_AUDIT.md containing the file map, conflict list (severity + proposed resolution), prerequisites check (are the phase's "Dependencies" actually satisfied — verify, don't assume: run npm run typecheck && npm run build and check prior phase acceptance evidence), and a GO / NO-GO recommendation for Planning. Modify nothing else.
```

### 3.2 Template B — Phase Planning Prompt

```
ROLE: Implementation Planner. WRITE access limited to docs/_audit/CHANGE_PLAN_PHASE_{{N}}.md. No source changes.

{{PHASE_BLOCK}}

PRECONDITION: docs/_audit/PHASE_{{N}}_AUDIT.md exists with GO. Otherwise STOP and request the Phase Audit.

UNIVERSAL PROTOCOL:
1. Re-read the phase section in IMPLEMENTATION_PHASES.md and every Blueprint section it references. Re-read the phase audit's file map.
2. Produce a ticket-by-ticket CHANGE PLAN covering every Blueprint ticket mapped to this phase. For each ticket:
   • FILES TO CREATE — exact paths, one-line purpose each, ordered by dependency.
   • FILES TO MODIFY — exact paths + precise description of each change (which exports added, which blocks extended). Existing code is preserved; extensions only.
   • FILES EXPLICITLY UNTOUCHED that a careless implementer might touch.
   • DATA: collections/fields/indexes added (must match Blueprint §6 verbatim — flag any needed deviation as a question, do not silently deviate).
   • RULES: firestore.rules / storage.rules blocks to add, with the §22 row they implement.
   • TESTS to be written first or alongside (unit / rules / integration / e2e), named.
   • VERIFICATION: the exact commands that must pass before the ticket closes.
   • RISKS specific to the ticket and the rollback approach (git revert of the ticket branch).
3. Sequence the tickets to keep the build green after every ticket.
4. List open questions / assumptions at the top. If any assumption changes a Blueprint schema or rule: mark BLOCKING and stop after writing the plan.

OUTPUT: docs/_audit/CHANGE_PLAN_PHASE_{{N}}.md + a chat summary (ticket order, total files created/modified, open questions). NO CODING in this session.
```

### 3.3 Template C — Phase Coding Prompt

```
ROLE: Senior Engineer implementing Phase {{N}} ONLY, ticket by ticket, per the approved plan.

{{PHASE_BLOCK}}

PRECONDITIONS: CHANGE_PLAN_PHASE_{{N}}.md exists; its BLOCKING questions are resolved (resolutions written in the plan); PHASE_{{N}}_AUDIT.md says GO. Otherwise STOP.

UNIVERSAL PROTOCOL — repeat for EACH ticket in plan order:
1. READ FIRST: open every file the ticket creates-next-to or modifies, as it exists right now. Never edit a file you have not read in this session.
2. CONFIRM the plan still matches reality; if the file map drifted (someone else changed the repo), update the plan entry first and note it.
3. IMPLEMENT:
   • Create missing files exactly at planned paths.
   • Modify existing files with minimal diffs; never rewrite a file wholesale; never delete or rename existing files (deprecation = proposal in CONFLICTS.md, not action).
   • Schemas/types from /types only; localized strings in messages/{ar,en}.json only; CSS logical properties only; every mutation calls auditWrite (from Phase 2 onward); no external fetch outside functions/src/hub/; no secrets anywhere in code or fixtures.
4. VERIFY before the next ticket: npm run typecheck && npm run lint && npm run build && npm test (and emulator rules tests when rules changed). All green or fix until green — never proceed red, never skip/disable a failing test to pass.
5. LOG: append to docs/_audit/CHANGELOG_PHASE_{{N}}.md — ticket id, files created, files modified (with what changed), decisions, test evidence.

SCOPE GUARD: nothing from later phases, even if "easy while here". Feature-flag any UI that later phases will fill.

FINISH: chat summary — tickets completed, full file list (created/modified), verification results, deferred items, and whether the phase Acceptance Criteria are now demonstrably met (point to tests/demo doc).
```

### 3.4 Template D — Phase Refactoring Prompt

```
ROLE: Refactoring Engineer for Phase {{N}} scope ONLY. Behavior-preserving changes exclusively — zero feature additions, zero feature removals.

{{PHASE_BLOCK}}

PRECONDITION: Phase {{N}} coding complete and green. A reason for refactoring exists (review finding, duplication discovered, drift). State the reason first.

UNIVERSAL PROTOCOL:
1. READ all files in scope as-is; map current behavior; identify the covering tests. If a behavior you'll touch has no test, WRITE THE TEST FIRST and see it pass on current code.
2. PLAN: write the refactor plan to docs/_audit/REFACTOR_PHASE_{{N}}.md — files to change, files explicitly untouched, the invariant ("all existing tests pass unmodified"), and the motivation per change. Show this plan BEFORE editing.
3. EXECUTE in small steps; after each step run npm run typecheck && npm run lint && npm run build && npm test. Tests may not be edited except pure import-path updates; if a test "needs" changing, the refactor is changing behavior — STOP and report.
4. FORBIDDEN: schema changes, rules changes, route path changes, public type shape changes, dependency additions/removals, formatting-only churn across unrelated files.
5. LOG results in the same REFACTOR file: before/after structure, line-count delta, test evidence.

FINISH: chat summary + confirmation that the diff contains no behavioral change.
```

### 3.5 Template E — Phase QA Prompt

```
ROLE: QA Engineer executing the acceptance pass for Phase {{N}}. READ-ONLY except docs/_audit/QA_PHASE_{{N}}.md. Fix NOTHING in this session — findings only.

{{PHASE_BLOCK}}

UNIVERSAL PROTOCOL:
1. READ the phase's Acceptance Criteria and Testing Checklist in IMPLEMENTATION_PHASES.md, the phase CHANGELOG, and the referenced Blueprint sections.
2. RUN: npm run typecheck && npm run lint && npm run build && npm test, plus emulator rules tests and any phase demo script (docs/_audit/DEMO_PHASE_{{N}}.md). Record exact output.
3. WALK every Acceptance Criterion: PASS / FAIL with evidence (test name, command output, file:line, or screenshot path under docs/_audit/screenshots/).
4. WALK every Testing Checklist item: present and passing? Missing tests are findings, not excuses.
5. ADVERSARIAL CHECKS for this phase's hard rules (phase block lists them): actively attempt the forbidden thing (e.g., cross-client read in rules emulator, approval bypass write, secret in Firestore export, assign task to non-active imported agent) and record that it fails.
6. LOCALE/THEME pass where the phase has UI: key pages in ar-RTL and en-LTR, dark and light.

OUTPUT: docs/_audit/QA_PHASE_{{N}}.md — criterion table, checklist table, adversarial results, every failure as a bug entry (severity, repro steps, suspected file), final verdict: PHASE ACCEPTED / BLOCKED (+blockers). Same verdict in chat.
```

### 3.6 Template F — Phase Bug Fixing Prompt

```
ROLE: Engineer fixing EXACTLY ONE bug within Phase {{N}} scope.

{{PHASE_BLOCK}}

BUG REPORT (paste from QA file or issue): {{description, repro steps, expected vs actual, severity}}

UNIVERSAL PROTOCOL:
1. READ every file plausibly involved BEFORE editing anything; reproduce the bug (test, emulator, or traced logic) and write the root-cause hypothesis to docs/_audit/BUGFIXES.md first.
2. If the root cause is an architectural conflict with the Blueprint: STOP, record in CONFLICTS.md, do not patch around it.
3. Write or extend a FAILING test that captures the bug. Confirm it fails for the right reason.
4. Show the fix plan (files + exact intended change) in docs/_audit/BUGFIXES.md, THEN implement the minimal fix only — no refactors, no drive-bys, no dependency changes, no unrelated formatting.
5. VERIFY: the new test passes; full suite green: npm run typecheck && npm run lint && npm run build && npm test (+ rules tests if rules involved).
6. LOG outcome in BUGFIXES.md: root cause, fix, files touched, test added.

FINISH: chat summary — root cause in two sentences, diff scope, verification output.
```

---

## 4. Phase Blocks

> Paste exactly one block into `{{PHASE_BLOCK}}` of any template. `{{N}}` in the template = the phase number shown. Each block carries: identity, spec references, scope summary, hard rules (these drive Template E's adversarial checks), and per-template overrides.

### 4.0 PHASE BLOCK — Phase 0: Project Audit & Existing Folder Mapping

```
PHASE: 0 — Project Audit & Existing Folder Mapping
SPECS: IMPLEMENTATION_PHASES.md "Phase 0"; Blueprint §4, §36.1.
SCOPE: Read-only repo inventory, blueprint mapping, conflict register, readiness/roadmap. NO source changes anywhere, ever, in this phase.
TOUCHES: creates docs/_audit/{EXISTING_INVENTORY,BLUEPRINT_MAPPING,CONFLICTS,READINESS}.md only.
HARD RULES: git status must remain clean outside docs/_audit/.
TEMPLATE OVERRIDES:
 • Audit (A): this phase IS the Master Audit — use the Master Audit Prompt (§1) instead of Template A.
 • Planning (B): output is READINESS.md's "recommended starting ticket" rationale; no change plan exists for a read-only phase.
 • Coding (C): NOT APPLICABLE — if asked to code in Phase 0, refuse and cite this block.
 • Refactoring (D): NOT APPLICABLE.
 • QA (E): verify the four audit docs exist, mapping covers 100% of Blueprint items (spot-check 20 random §5/§6/§18/§20/§21 entries), no PENDING conflict lacks a proposed resolution, and git is clean outside docs/_audit/.
 • Bug Fixing (F): "bugs" here are mapping errors — fix the audit documents only.
```

### 4.1 PHASE BLOCK — Phase 1: Foundation (Auth, Users, Roles, Theme, i18n)

```
PHASE: 1 — Foundation
SPECS: IMPLEMENTATION_PHASES.md "Phase 1"; Blueprint §5, §7, §8, §22 (users/roles/settings rows), §23, §25; tickets P1-02..P1-10.
SCOPE: tooling baseline; Firebase client/admin wrappers + emulators; /types + zod; next-intl ar/en + RTL/LTR; dark/light theme; AppShell + role-aware nav (3 areas); login/session/middleware guards; invites + custom claims; RBAC lib; first firestore.rules + rules tests; seed 12 roles + departments + settings.
TOUCHES: lib/{firebase,auth,rbac,i18n}, types/, components/layout, app/[locale]/(auth), app/api/{auth,users}, functions/src/triggers/onUserCreated.ts, firestore.rules, scripts/seed-roles.ts, .env.example. MODIFIES: package.json (add-only), next.config.*, tsconfig.json, firebase.json.
HARD RULES (adversarial QA targets): client role cannot reach admin routes; no NEXT_PUBLIC_ server secrets; no physical left/right CSS utilities; admin SDK imported in server code only; rules deny by default.
TEMPLATE OVERRIDES:
 • Planning (B): record the hosting decision (Firebase App Hosting vs Vercel) as an explicit decision entry.
 • Coding (C): auditWrite does not exist yet — skip protocol step 3's audit-call rule for this phase only.
 • QA (E): locale/theme pass is mandatory on login + all three area shells; verify token refresh after role change.
```

### 4.2 PHASE BLOCK — Phase 2: Clients, Projects, Tasks

```
PHASE: 2 — Clients, Projects, Tasks
SPECS: IMPLEMENTATION_PHASES.md "Phase 2"; Blueprint §6 (clients/projects/tasks/notifications/auditLogs), §10, §22, §26; tickets P2-01..P2-08.
SCOPE: clients CRUD + onboarding checklist; portal shell + onboarding wizard + uploads; projects + team membership; tasks with §10 status machine + kanban + assignment fields (NO execution); notifications; auditWrite lib (pulled forward) wired into every mutation; storage.rules; rules + indexes.
TOUCHES: app/[locale]/(admin)/{clients,projects,tasks}, app/[locale]/(portal)/portal/{dashboard,onboarding,projects,assets}, components/{data,forms}, lib/audit/auditWrite.ts, lib/firebase/converters/*, app/api/{clients,projects,tasks,notifications}, storage.rules. MODIFIES: firestore.rules, firestore.indexes.json, Sidebar, messages.
HARD RULES (adversarial QA targets): client A session cannot read client B docs (Firestore AND Storage); auditLogs update/delete denied; illegal task transitions rejected in API and rules; every mutating route writes an audit entry; single transition map in /types imported by UI+API+rules tests.
TEMPLATE OVERRIDES:
 • Coding (C): write the transition map + its unit test in the first ticket; all later tickets consume it.
 • QA (E): execute docs/_audit/DEMO_PHASE_2.md end-to-end in ar and en.
```

### 4.3 PHASE BLOCK — Phase 3: Agent Registry & Agent Profiles

```
PHASE: 3 — Agent Registry & Agent Profiles
SPECS: IMPLEMENTATION_PHASES.md "Phase 3"; Blueprint §6 (agents/prompts/sops), §9; tickets P3-01, P3-02.
SCOPE: agents collection per §9; seed 8 departments / ~28 profiles (toolAccess empty); directory by department; profile detail/edit (Owner/Admin); prompt + SOP libraries (versioned CRUD); provisional action catalog lib/actions/catalog.ts (constant list — replaced by generated catalog in Phase 9); performance fields scaffolded.
TOUCHES: app/[locale]/(agent-ops)/{agents,library}, components/agents/, lib/firebase/converters/agent.ts, lib/actions/catalog.ts, scripts/seed-agents.ts, app/api/{agents,prompts,sops}. MODIFIES: firestore.rules, Sidebar, messages.
HARD RULES (adversarial QA targets): non-admin cannot write agents/prompts/sops; seed script idempotent; profile action keys validated against the provisional catalog (unknown key = form error, not silent save).
TEMPLATE OVERRIDES:
 • Planning (B): list the provisional catalog's action keys explicitly — Phases 3.5/4/6 will validate against them, so the list is a contract.
 • QA (E): snapshot the directory in ar-RTL dark mode; verify a Phase 2 task can set assignedAgentId to a seeded agent.
```

### 4.35 PHASE BLOCK — Phase 3.5: Agent Upload & Agent Definition System

```
PHASE: 3.5 — Agent Upload & Agent Definition System
SPECS: IMPLEMENTATION_PHASES.md "Phase 3.5"; Blueprint §37 IN FULL; tickets P3.5-01..P3.5-08; Anti-Mess Rules 13–14.
SCOPE: markdown standard + AGENT_DEFINITION_TEMPLATE.md; upload pipeline (agent-imports/{importId}/source.md, Owner/Admin, .md ≤1MB); parser/extractor → AgentProfileDraft (zod); 12-rule validation engine + fixtures; risk classification + permission/tool/memory mappers (validate vs catalog); 4 import UI pages + stepper; agentActivationApprovals (own doc this phase); activateImportedAgent; versioning + diffs; §37.6 audit events.
TOUCHES: lib/agents/import/*, types/agent-import.ts, app/[locale]/(agent-ops)/agents/import/**, functions/src/{triggers,lib/agentImport,callable}, tests/fixtures/agent-defs/*.md. MODIFIES: firestore.rules, storage.rules, agent profile page (Versions tab), task assignment validator, Sidebar, messages.
HARD RULES (adversarial QA targets — attempt each and prove failure): any activation path that skips an approved agentActivationApprovals doc; assigning a task to a non-active imported agent; client or ai_agent role reading rawMarkdown/systemPrompt/developerInstructions; an uploaded file granting an action/tool outside the catalog; re-upload mutating the active agents doc pre-approval; activating a critical-risk agent via import.
TEMPLATE OVERRIDES:
 • Coding (C): build parser+fixtures first (P3.5-01/03) so every later ticket has test scaffolding; one fixture per validation rule, named after the rule number.
 • Refactoring (D): parser internals are the expected refactor target after QA; the fixture suite is the invariant.
 • QA (E): run docs/_audit/DEMO_PHASE_3_5.md including the deliberately-failing upload.
```

### 4.4 PHASE BLOCK — Phase 4: Approval Center

```
PHASE: 4 — Approval Center
SPECS: IMPLEMENTATION_PHASES.md "Phase 4"; Blueprint §11, §6 (approvals), §22; ticket P3-05 (generalized).
SCOPE: approvals collection + lifecycle (pending/approved/rejected/expired/reworked + history); shared risk classifier (ACTION_RISK from Approval Matrix, unknown→high, settings overrides) compiled to app AND functions from one source; server-side decision routing (low auto-with-trail, medium Manager+, high Owner, critical blocked_manual_only); Approval Center UI; decide API; onApprovalDecided trigger (consumers stubbed until Phase 6); hourly sweepExpirations; adapter rendering agentActivationApprovals in the same center.
TOUCHES: lib/approvals/*, functions/src/{lib/risk.ts,triggers/onApprovalDecided.ts,scheduled/sweepExpirations.ts}, app/[locale]/(admin)/approvals/**, components/approvals/*, app/api/approvals/[id]/decide. MODIFIES: firestore.rules (deny direct status writes), settings shape, Phase 3.5 approve route (delegate), Sidebar, messages.
HARD RULES (adversarial QA targets): direct Firestore write to approvals.status denied; Account Manager cannot decide medium; Admin cannot decide high (unless settings flag); critical has NO decision path; rejection without reason rejected by API; auto-approved low still creates approval doc + audit entry.
TEMPLATE OVERRIDES:
 • Planning (B): specify the single-source classifier build mechanism (shared module + path alias or build copy) as a decision entry.
 • QA (E): emulator test that a 73-hour-old pending approval is expired by the sweeper.
```

### 4.5 PHASE BLOCK — Phase 5: Access Vault

```
PHASE: 5 — Access Vault
SPECS: IMPLEMENTATION_PHASES.md "Phase 5"; Blueprint §12, §6 (accessVault), §22, §23.
SCOPE: submitVaultSecret callable (value → Secret Manager only; never Firestore/logs/response); SecretStore interface + fake impl for emulator/CI; vault admin UI + lifecycle (requested/active/expired/revoked) + revoke; vaultStatus projection + portal access page; allowedAgentIds/allowedActions scoping fields; usage subcollection scaffold; expiry sweep + access_expiring notifications.
TOUCHES: functions/src/{callable/submitVaultSecret.ts,lib/secrets.ts,triggers/onVaultEntryWrite.ts}, lib/vault/*, app/[locale]/(admin)/vault/**, app/[locale]/(portal)/portal/access, app/api/vault/*, tests/security/no-secrets-in-firestore.test.ts. MODIFIES: firestore.rules, sweeper, Sidebar, portal nav, messages, .env.example.
HARD RULES (adversarial QA targets): submitted test secret absent from full Firestore emulator export; secret value never echoed in any API/function response or log line (scrubber test); client role cannot read accessVault at all and reads only own vaultStatus; revoke flips status immediately.
TEMPLATE OVERRIDES:
 • Coding (C): write the leak test FIRST (red), then implement until green.
 • Bug Fixing (F): any bug involving a real secret value in any artifact is automatically severity BLOCKER and must also add a regression scrubber test.
```

### 4.6 PHASE BLOCK — Phase 6: Agent Runtime

```
PHASE: 6 — Agent Runtime
SPECS: IMPLEMENTATION_PHASES.md "Phase 6"; Blueprint §14, §16, §6 (agentRuns/qaReviews/billing); tickets P3-03/04/06/07/08/09.
SCOPE: agentRuns per §7; onTaskAssigned/onRunCreated pipeline (permission check vs profile → risk classify → Phase 4 approval gate); resume on onApprovalDecided; minimal LLM loop with tool mediation via the SINGLE internal seam functions/src/hub/executeAction.ts backed by mockExecutor (Phase 9 swaps the real Hub behind the same seam); cost meter + per-run/daily caps; step logging with subcollection spill; QA reviews (human queue, max 3 rework); run timeline UI; performance + cost rollups; vault check (revoked/missing access fails run).
TOUCHES: functions/src/{triggers,callable/runAgentLoop.ts,hub/{executeAction,mockExecutor}.ts,scheduled}, lib/agents/{context,llm,runner}.ts, app/[locale]/(agent-ops)/{runs,queue,qa}, components/agents/{RunTimeline,RunStepItem}, types/qa.ts, app/api/runs. MODIFIES: firestore.rules, task detail page, firestore.indexes.json, .env.example, Sidebar, messages.
HARD RULES (adversarial QA targets): a critical action attempt → blocked_manual_only and executeAction throws (no executor); forbidden-action task → failed run + manager notification; cost cap aborts mid-loop; 4th rework escalates to human; client role cannot read any agentRuns/qaReviews doc; LLM tool definitions contain no credentials/endpoints; revoked vault entry fails the run.
TEMPLATE OVERRIDES:
 • Coding (C): use a mock LLM provider in all tests (deterministic scripted tool calls); real provider behind env flag for staging only.
 • QA (E): run docs/_audit/DEMO_PHASE_6.md: medium-risk task → Manager approval → mock execution → QA pass → done, verifying steps/cost/audit/vault-usage records.
 • Refactoring (D): runner loop is the expected target; the integration suite (happy/reject/expire/cap/critical) is the invariant.
```

### 4.7 PHASE BLOCK — Phase 7: Reports & Analytics

```
PHASE: 7 — Reports & Analytics
SPECS: IMPLEMENTATION_PHASES.md "Phase 7"; Blueprint §17, §6 (reports/auditLogs), §22.
SCOPE: report builders (executive, agent, campaign-basic, finance-basic); client-report sanitizer with ALLOW-LIST serialization; reports lifecycle + optional Storage file; portal published reports; report center; scheduled generation; audit explorer UI; report_ready notifications.
TOUCHES: lib/reports/*, functions/src/scheduled/generateScheduledReports.ts, app/[locale]/(admin)/{reports,audit}, app/[locale]/(portal)/portal/reports, components/reports/*, app/api/{reports,audit}. MODIFIES: firestore.rules, Sidebar, portal nav, firestore.indexes.json, messages.
HARD RULES (adversarial QA targets): client-audience report payload structurally contains ONLY allow-listed fields (test serializes a maximal internal object and asserts zero internal fields survive — costs, run steps, agent internals, company memory); unpublished report invisible in portal; audit reads scoped per §8.
TEMPLATE OVERRIDES:
 • Coding (C): build the sanitizer + its leak test before any builder; every builder must emit through it for client audiences.
 • QA (E): paginate/limit audit on every aggregate query — flag any query without a limit as MAJOR.
```

### 4.8 PHASE BLOCK — Phase 8: Memory System

```
PHASE: 8 — Memory System
SPECS: IMPLEMENTATION_PHASES.md "Phase 8"; Blueprint §15, §6 (memories), §22.
SCOPE: memories collection (5 scopes, confidence/tags/expiry); scoped read/write helpers honoring agent memoryAccess; context-builder injection (top-N by scope/tags/recency — NO embeddings yet, field reserved); post-QA memory-write hook; memory browser; daily learningLoop (dedupe/compact, promote campaign→market); isolation tests.
TOUCHES: lib/memory/*, app/[locale]/(agent-ops)/memory, components/MemoryCard.tsx, functions/src/{scheduled/learningLoop.ts,lib/memoryHooks.ts}, tests/security/memory-isolation.test.ts, app/api/memories. MODIFIES: lib/agents/context.ts, functions/src/triggers/onQaDecided.ts, firestore.rules, firestore.indexes.json, Sidebar, messages.
HARD RULES (adversarial QA targets): context built for client A contains zero client-B memories (fail-closed test); agent lacking a scope in memoryAccess receives nothing from it; client role cannot read memories; company memory absent from client-report payloads (extend Phase 7 sanitizer test).
TEMPLATE OVERRIDES:
 • Coding (C): modify context.ts via extension point (memory provider injected), keeping all Phase 6 tests green unmodified.
 • QA (E): verify a QA-passed run wrote a learning to the correct scope with sourceRunId set.
```

### 4.9 PHASE BLOCK — Phase 9: MCP/API Hub

```
PHASE: 9 — MCP/API Hub
SPECS: IMPLEMENTATION_PHASES.md "Phase 9"; Blueprint §13, §6 (integrations/mcpServers/apiConnections), §22.
SCOPE: ConnectorExecutor contract + Hub router; seed ALL connectors (10 api + 5 mcp) as placeholders with full action catalogs + risk levels; generated catalog REPLACES lib/actions/catalog.ts (migration check vs Phase 3 constants); real executeHubAction behind the Phase 6 seam (resolve connector → enabled+vault scoping → secret resolve → execute → log to run steps + audit + vault usage); enable/disable/test endpoints + Integration Center UI; per-connector rate limits + idempotency-aware retry; critical actions have NO executor.
TOUCHES: lib/integrations/**, functions/src/hub/{executeHubAction,registry,ratelimit}.ts, app/[locale]/(admin)/integrations/**, components/{ConnectorCard,HealthDot}, app/api/integrations/**, seed script, tests (critical-throw, no-external-fetch scan). MODIFIES: functions/src/hub/executeAction.ts (route seam→Hub, keep mock for tests), lib/agents/import validator rule 3 (live catalog), firestore.rules, Sidebar, messages.
HARD RULES (adversarial QA targets): no fetch/axios/https call to an external host exists outside functions/src/hub/ (automated scan); critical action keys throw at the Hub; disabled connector refuses mid-flight; Phase 6 integration suite passes UNMODIFIED against the real Hub; catalog migration check shows no orphaned Phase 3 action keys.
TEMPLATE OVERRIDES:
 • Planning (B): enumerate every connector's action catalog (actionKey + riskLevel) in the plan — it becomes the system-wide contract.
 • Refactoring (D): retiring the provisional catalog is the sanctioned refactor; the migration check is the invariant.
```

### 4.10 PHASE BLOCK — Phase 10: External Integrations (Google Ads, GA4, GTM, WordPress, GMC)

```
PHASE: 10 — External Integrations
SPECS: IMPLEMENTATION_PHASES.md "Phase 10"; Blueprint §30, §12, §13.
SCOPE: connector-by-connector in order GA4 (read) → GSC (read) → Google Ads (read → drafts → governed mutations) → GTM → WordPress → GMC. Per connector: server-initiated OAuth (tokens → Secret Manager via vault, never elsewhere), real testConnection, read actions, then writes mapped to existing risk levels; Cloud Run agent-runner + Cloud Tasks queue for long runs; sandbox-account integration tests; flip placeholder→enabled ONLY after that connector's tests pass.
TOUCHES: lib/integrations/{ga4,gsc,google-ads,gtm,wordpress,gmc}/**, functions/src/hub/oauth/**, workers/agent-runner/**, functions/src/lib/taskQueue.ts, per-connector tests. MODIFIES: connector registry seeds (real zod param schemas), deploy config, .env.example, rate limits, runtime dispatch.
HARD RULES (adversarial QA targets): tokens absent from Firestore export after a full OAuth round-trip; a high action (campaign launch) cannot execute without Owner approval; a medium write (pause keyword) leaves approval + audit + vault-usage trail; token revocation kills access mid-session; Phases 6 and 9 regression suites stay green after every connector.
TEMPLATE OVERRIDES:
 • Audit (A) / Planning (B) / Coding (C) / QA (E): run ONE CONNECTOR PER CYCLE — treat each connector as a sub-phase with its own audit→plan→code→QA loop and its own CHANGELOG entry; never code two connectors in one session.
 • Planning (B): include the external prerequisites checklist (developer tokens, OAuth app verification, sandbox accounts) with status; a connector with unmet prerequisites is NOT plannable.
 • Bug Fixing (F): bugs caused by upstream API changes get an SDK-pin note and a CONFLICTS.md entry if the Blueprint action catalog needs amendment.
```

---

## 5. Quick Reference — Session Sequence Per Phase

```
Master Audit (once) → for each phase in roadmap order:
  Template A (Audit) → GO?
    → Template B (Planning) → questions resolved?
      → Template C (Coding, ticket loop)
        → Template E (QA) → ACCEPTED?
          → [Template D (Refactoring) if review demands]
          → [Template F (Bug Fixing) per QA finding, one bug per session]
        → re-run Template E until ACCEPTED
  → tag per IMPLEMENTATION_PHASES.md milestones
  → at CP checkpoints: Master Review Prompt
```

*End of DEEPSEEK_COWORK_PROMPTS.md.*
