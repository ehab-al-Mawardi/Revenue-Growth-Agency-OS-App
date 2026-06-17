# Revenue Growth Agency OS — Implementation Phases

**Source of truth:** `docs/blueprint/MASTER_BLUEPRINT.md` v1.1 (schemas §6–§7, rules §22, module specs §9–§17, §37).
**Purpose:** execution roadmap only. No architecture discussion here — when a phase needs a schema or rule, it references the Blueprint section.
**Phase contract:** every phase is independently executable, depends only on completed earlier phases, ends with green `typecheck / lint / build / test`, a change plan + changelog in `docs/_audit/`, and a git tag.

> **Numbering note:** this roadmap re-sequences the Blueprint's phase numbers (e.g., Approval Center is its own Phase 4 here). Blueprint ticket IDs are cross-referenced per phase. This document wins for *order*; the Blueprint wins for *specs*.

---

## Phase 0 — Project Audit & Existing Folder Mapping

1. **Phase Goal:** Map the existing project folder against the Blueprint, surface conflicts, and decide the starting point. Read-only outside `docs/_audit/`.
2. **Features Included:** Inventory, blueprint mapping, conflict register, readiness report. (Blueprint §4, §36.1.)
3. **Files To Create:** `docs/_audit/EXISTING_INVENTORY.md`, `docs/_audit/BLUEPRINT_MAPPING.md`, `docs/_audit/CONFLICTS.md`, `docs/_audit/READINESS.md`, `docs/blueprint/MASTER_BLUEPRINT.md` (copy in, if not present).
4. **Files To Modify:** None (hard rule).
5. **Firestore Collections:** None.
6. **API Routes:** None.
7. **Cloud Functions:** None.
8. **UI Pages:** None.
9. **Components:** None.
10. **Dependencies:** Access to the full repo; Blueprint file present.
11. **Acceptance Criteria:** All four audit docs exist; every Blueprint §5 folder / §6 collection / §18 page / §20 route / §21 function mapped to existing path or MISSING; every conflict has a proposed resolution with `decision=PENDING`; recommended starting ticket named.
12. **Risks:** Skipping this phase (later phases must refuse to run without it); misreading partial existing implementations as MISSING.
13. **Testing Checklist:** ☐ No source file modified (git status clean outside docs/_audit) ☐ Mapping table covers 100% of Blueprint items ☐ Human has reviewed CONFLICTS.md and resolved PENDING items before Phase 1.
14. **Estimated Complexity:** Low.
15. **Estimated Token Size:** ~15–30k output tokens (docs only).
16. **Estimated Development Sessions:** 1.

---

## Phase 1 — Foundation (Auth, Users, Roles, Theme, i18n)

1. **Phase Goal:** Bilingual, themed, role-guarded application shell with working auth and seeded roles. (Blueprint tickets P1-02…P1-10, §25.)
2. **Features Included:** Tooling baseline (TS strict, ESLint, Prettier, scripts); Firebase client/admin wrappers + emulators; `/types` package + zod schemas; next-intl ar/en with RTL/LTR; dark/light/system theme; AppShell with role-aware nav for the 3 areas; login + session cookies + middleware guards; user invites + custom claims; RBAC lib; first Firestore rules + rules tests.
3. **Files To Create:** `lib/firebase/{client,admin}.ts`, `types/*.ts` (§7), `lib/i18n/*` + `messages/{ar,en}.json`, `lib/auth/*`, `lib/rbac/matrix.ts`, `components/layout/{AppShell,Sidebar,Topbar,LocaleSwitcher,ThemeToggle}.tsx`, `app/[locale]/(auth)/login/page.tsx`, `app/[locale]/(auth)/invite/[token]/page.tsx`, `app/api/auth/session/route.ts`, `app/api/users/invite/route.ts`, `app/api/users/[id]/role/route.ts`, `functions/src/triggers/onUserCreated.ts`, `firestore.rules`, `tests/rules/users.rules.test.ts`, `.env.example`, seed script `scripts/seed-roles.ts`.
4. **Files To Modify:** `package.json` (deps/scripts, add-only), `next.config.*` (i18n plugin), `tsconfig.json` (paths), `firebase.json` (emulators), existing layout files flagged EXTEND in Phase 0 mapping.
5. **Firestore Collections:** `users`, `roles` (seed 12), `settings` (doc `global`), `departments` (seed).
6. **API Routes:** `POST /api/auth/session`, `POST /api/users/invite`, `PATCH /api/users/[id]/role`.
7. **Cloud Functions:** `onUserCreated` (claims + users doc).
8. **UI Pages:** Login, invite acceptance, dashboard placeholder per area (admin / agent-ops / portal), team page (users list + invite).
9. **Components:** AppShell, Sidebar, Topbar, LocaleSwitcher, ThemeToggle, Breadcrumbs, PageHeader, DataTable (base), FormField wrappers, Toast, ConfirmDialog, LoadingSkeletons.
10. **Dependencies:** Phase 0 complete; conflicts touching foundation resolved.
11. **Acceptance Criteria:** `/ar` renders RTL and `/en` LTR with no physical left/right utilities; both themes without FOUC; unauthenticated → redirect; client role cannot open admin routes; invite → accept → role enforced in middleware AND rules; rules tests green; build green.
12. **Risks:** RTL regressions (use logical properties only); claims propagation lag (force token refresh after role change); hosting decision (App Hosting vs Vercel) — decide now, record in `docs/_audit`.
13. **Testing Checklist:** ☐ rules tests: users/roles/settings × all 12 roles ☐ unit: `can()` full matrix ☐ e2e: login per role, locale switch, theme switch ☐ no server env vars under `NEXT_PUBLIC_`.
14. **Estimated Complexity:** Medium.
15. **Estimated Token Size:** ~60–90k generated code tokens.
16. **Estimated Development Sessions:** 3–4.

---

## Phase 2 — Clients, Projects, Tasks

1. **Phase Goal:** Core management layer with strict client isolation. (Blueprint P2-01…P2-08, §10, §26.)
2. **Features Included:** Clients CRUD + onboarding checklist; Client Portal shell + onboarding wizard + brief/asset uploads; Projects CRUD + team membership; Tasks model with §10 status machine, kanban, detail, assignment (human or agent *fields only* — no execution); notifications (collection + bell); audit-writer lib (pulled forward from Blueprint P5-01 — every mutation from here on logs); rules for all of it.
3. **Files To Create:** `app/[locale]/(admin)/clients/**`, `projects/**`, `tasks/**`, `app/[locale]/(portal)/portal/{dashboard,onboarding,projects,assets}/**`, `components/{data,forms}/…` (ClientForm, ProjectForm, TaskForm, TaskBoard, TaskCard, StatusBadge, PriorityBadge, ChecklistWizard, NotificationBell, EmptyState, FilterBar), `lib/firebase/converters/{client,project,task}.ts`, `lib/audit/auditWrite.ts`, API route files (below), `storage.rules`, rules tests for clients/projects/tasks/storage/notifications, `docs/_audit/DEMO_PHASE_2.md`.
4. **Files To Modify:** `firestore.rules` (extend), Sidebar nav, `messages/{ar,en}.json`, `firestore.indexes.json` (`tasks(clientId,status,priority)`, `notifications(userId,read,createdAt)`).
5. **Firestore Collections:** `clients`, `projects`, `tasks`, `notifications`, `auditLogs` (writer + immutability rule now; explorer UI in Phase 7).
6. **API Routes:** `POST/PATCH /api/clients[...]`, `POST /api/clients/[id]/onboarding/complete-item`, `POST/PATCH /api/projects[...]`, `POST/PATCH /api/tasks[...]`, `POST /api/tasks/[id]/assign`, `POST /api/notifications/read`.
7. **Cloud Functions:** None new (status-transition validation lives in API layer this phase).
8. **UI Pages:** Clients list/detail (tabs: overview, projects, onboarding), Projects list/detail, Tasks board + detail, Portal dashboard, Portal onboarding wizard, Portal projects (read-only), Portal asset upload.
9. **Components:** ClientCard, ProjectCard, TaskBoard/TaskCard, StatusBadge, PriorityBadge, RiskBadge (display-only), ChecklistWizard, NotificationBell, DateRangePicker, Pagination.
10. **Dependencies:** Phase 1 (auth, roles, rules harness, shell).
11. **Acceptance Criteria:** Owner creates client → client user completes onboarding in portal → uploads land in `clients/{id}/uploads`; illegal task transitions rejected in code AND rules; client role provably cannot read another client's docs (rules test); every mutation produces an `auditLogs` entry; auditLogs update/delete denied.
12. **Risks:** Status machine drift between UI/API/rules (single transition map in `/types`, imported by all three); storage rules gaps exposing other clients' assets.
13. **Testing Checklist:** ☐ rules: cross-client read/write denial, auditLogs immutability, storage paths ☐ unit: transition validator (every legal + illegal edge) ☐ e2e: full client flow in ar+en ☐ audit entry asserted per mutating route.
14. **Estimated Complexity:** Medium-High.
15. **Estimated Token Size:** ~80–120k.
16. **Estimated Development Sessions:** 4–5.

---

## Phase 3 — Agent Registry & Agent Profiles

1. **Phase Goal:** The agent workforce exists as governed data: 8 departments, ~28 seeded profiles, editable by Owner/Admin — no execution yet. (Blueprint P3-01, P3-02, §9.)
2. **Features Included:** `agents` collection per §9; seed script for all departments/profiles (toolAccess empty, status active); agents directory grouped by department; profile detail + edit form (skills, allowed/forbidden actions as free keys for now, cost limits, model config, manager); performance fields scaffolded (zeros); prompt/SOP libraries (CRUD, versioned) so profiles can reference `promptId`/`sopIds`.
3. **Files To Create:** `app/[locale]/(agent-ops)/agents/page.tsx` + `[agentId]/page.tsx`, `(agent-ops)` shell/nav, `components/agents/{AgentCard,AgentAvatar,AgentProfileForm}.tsx`, `lib/firebase/converters/agent.ts`, `scripts/seed-agents.ts`, prompt/SOP pages + forms (`(agent-ops)/library/**`), rules tests `agents/prompts/sops`.
4. **Files To Modify:** `firestore.rules`, Sidebar, messages, types (`AgentProfile` already in §7 — wire zod).
5. **Firestore Collections:** `agents` (+ `agents/{id}/errors` subcollection scaffold), `prompts`, `sops`.
6. **API Routes:** `POST/PATCH /api/agents/[id]` (Owner/Admin), `POST/PATCH /api/prompts[...]`, `POST/PATCH /api/sops[...]`.
7. **Cloud Functions:** None new.
8. **UI Pages:** Agents directory, agent profile detail/edit, prompt library, SOP library.
9. **Components:** AgentCard, AgentAvatar, AgentProfileForm, AgentMemoryAccessMatrix (read/edit), CostMeter (static display).
10. **Dependencies:** Phase 1 (roles/RBAC); Phase 2 only for shell consistency (no data dependency).
11. **Acceptance Criteria:** All seeded agents render by department in both locales; Owner edits allowed/forbidden actions and they persist; non-admin cannot write agents (rules test); profiles reference real prompt/SOP docs; tasks can set `assignedAgentId` (from Phase 2) pointing at a real agent.
12. **Risks:** Action keys are free text until Phase 9's connector catalog exists — keep a provisional `lib/actions/catalog.ts` constant list now so Phases 3.5/4/6 validate against something stable.
13. **Testing Checklist:** ☐ seed idempotency ☐ rules: agents write Owner/Admin only ☐ e2e: edit profile round-trip ☐ snapshot: directory in ar-RTL + dark.
14. **Estimated Complexity:** Medium.
15. **Estimated Token Size:** ~50–70k.
16. **Estimated Development Sessions:** 2–3.

---

## Phase 3.5 — Agent Upload & Agent Definition System

1. **Phase Goal:** Hire agents from `.md` job files: upload → parse → validate → risk-classify → review → approve → activate, with versioning. (Blueprint §37, tickets P3.5-01…P3.5-08.)
2. **Features Included:** Markdown standard + template; upload pipeline (Storage `agent-imports/{importId}/source.md`, Owner/Admin, `.md` ≤1MB); parser/extractor → `AgentProfileDraft`; 12-rule validation engine + reports; risk classification + permission/tool/memory mappers (validated against `lib/actions/catalog.ts` from Phase 3); import stepper UI (4 pages); activation approval (never automatic — uses a dedicated `agentActivationApprovals` doc this phase; folds into the generic Approval Center in Phase 4); version snapshots + diffs on re-upload; full audit events.
3. **Files To Create:** `lib/agents/import/{parser,extractor,validator,riskClassifier,permissionMapper,toolMapper,memoryMapper,differ}.ts`, `types/agent-import.ts`, `docs/blueprint/AGENT_DEFINITION_TEMPLATE.md`, `app/[locale]/(agent-ops)/agents/import/page.tsx` + `[importId]/{page,validation/page,approve/page}.tsx`, components (AgentMarkdownUploader, AgentImportStepper, AgentParsedProfilePreview, AgentValidationReport, AgentRiskBadge, AgentPermissionMapper, AgentToolMapper, AgentApprovalActions, AgentActivationChecklist, AgentPromptPreview, AgentSOPPreview, AgentVersionDiffViewer), `functions/src/{triggers/onAgentMarkdownUploaded,lib/agentImport/*,callable/activateImportedAgent}.ts`, fixtures `tests/fixtures/agent-defs/*.md` (valid + one per validation rule), rules tests, `docs/_audit/DEMO_PHASE_3_5.md`.
4. **Files To Modify:** `firestore.rules`, `storage.rules` (agent-imports path), agent profile page (Versions tab), task assignment validator (refuse non-active imported agents), Sidebar, messages.
5. **Firestore Collections:** `agentImports`, `agentValidationReports`, `agentRiskReports`, `agentActivationApprovals`, `agentProfileVersions`, `agentPromptVersions`, `agentDefinitionDiffs`.
6. **API Routes:** `POST/GET /api/agents/import`, `GET /api/agents/import/[importId]`, `POST …/validate`, `POST …/comment`, `POST …/approve`, `POST …/reject`, `POST …/activate`.
7. **Cloud Functions:** `onAgentMarkdownUploaded`, `parseAgentMarkdown`, `extractAgentProfile`, `validateAgentProfile`, `classifyAgentRisk`, `createAgentActivationApproval`, `activateImportedAgent`.
8. **UI Pages:** `/agents/import`, `/agents/import/[importId]`, `…/validation`, `…/approve`; Versions tab on `/agents/[agentId]`.
9. **Components:** the 13 listed in Files To Create.
10. **Dependencies:** Phases 1, 3 (registry, RBAC, provisional action catalog); Phase 2's audit writer + storage rules harness. **Not** dependent on Phase 4 (uses its own activation approval doc).
11. **Acceptance Criteria:** Template `.md` round-trips to a fully valid draft; each of the 12 validation rules fails its fixture; any `error` blocks activation; no code path activates without an approved activation doc (shortcut-attempt test); unapproved/imported-inactive agents unassignable; critical-risk agents refuse import activation; re-upload produces diff + leaves active version untouched until approval; `rawMarkdown`/`systemPrompt`/`developerInstructions` unreadable by client and ai_agent roles; all §37.6 audit events emitted.
12. **Risks:** Markdown parsing brittleness (heading-keyed map + tolerant list parsing + verbatim fenced blocks; never regex the whole doc); permission inflation via uploaded files (requests are intersected with catalog, never granted as written).
13. **Testing Checklist:** ☐ unit: parser/extractor round-trip, 12 rule fixtures, differ, mappers (unknown tool=error, unknown action=high+warning) ☐ rules: all 7 collections × roles, version immutability ☐ integration: upload→activate happy path + rejection path in emulator ☐ e2e: stepper flow ar+en.
14. **Estimated Complexity:** High.
15. **Estimated Token Size:** ~100–140k.
16. **Estimated Development Sessions:** 5–6.

---

## Phase 4 — Approval Center

1. **Phase Goal:** Generic, risk-routed approval engine + UI — the governance gate every later phase plugs into. (Blueprint §11, ticket P3-05; absorbs Phase 3.5's activation approvals.)
2. **Features Included:** `approvals` collection per §7; risk classifier lib (`ACTION_RISK` seeded from Approval Matrix, unknown→high, tenant overrides via `settings`); approval lifecycle (pending/approved/rejected/expired/reworked + history); server-side role routing (low=auto-with-trail, medium=Manager+, high=Owner, critical=blocked-manual-only); Approval Center UI (pending queue, history, decision dialog with mandatory rejection reason + optional conditions); expiry sweeper; notifications wiring; migration adapter so `agentActivationApprovals` render in the same center.
3. **Files To Create:** `lib/approvals/{riskClassifier,engine}.ts` (+ mirrored `functions/src/lib/risk.ts`), `app/[locale]/(admin)/approvals/**`, `components/approvals/{ApprovalCard,DecisionDialog,RiskMatrix}.tsx`, `app/api/approvals/[id]/decide/route.ts`, `functions/src/triggers/onApprovalDecided.ts` (stub consumers; runtime consumes it in Phase 6), `functions/src/scheduled/sweepExpirations.ts`, rules tests.
4. **Files To Modify:** `firestore.rules` (approvals: deny direct status writes), `settings` doc shape (approvalDefaults), Sidebar, messages, Phase 3.5 approve route (delegate to engine).
5. **Firestore Collections:** `approvals` (and `settings.approvalDefaults`).
6. **API Routes:** `POST /api/approvals/[id]/decide`.
7. **Cloud Functions:** `onApprovalDecided`, `sweepExpirations` (hourly).
8. **UI Pages:** Approvals center (queue + history + detail), risk matrix view in Settings.
9. **Components:** ApprovalCard, DecisionDialog, RiskMatrix, RiskBadge (now live).
10. **Dependencies:** Phases 1–2 (roles, notifications, audit writer); Phase 3.5 optional (adapter only if it shipped).
11. **Acceptance Criteria:** Medium approval undecidable by Account Manager but decidable by Manager (server-verified, not UI-only); high = Owner only; critical request → `blocked_manual_only`, Owner notified, no decision path exists; auto-approved low actions still produce approval doc + audit entry; rejection requires reason; expiry sweeper expires 72h-old pendings in emulator test; direct Firestore write to `approvals.status` denied.
12. **Risks:** Decision forgery via direct writes (rules + API-only decisions, tested); classifier divergence between app and functions (single shared source compiled to both).
13. **Testing Checklist:** ☐ unit: every Approval Matrix row + unknown→high + tenant override ☐ rules: status write denial, role-scoped reads ☐ integration: full lifecycle incl. expiry + rework status ☐ e2e: decide dialog both locales.
14. **Estimated Complexity:** Medium.
15. **Estimated Token Size:** ~50–70k.
16. **Estimated Development Sessions:** 2–3.

---

## Phase 5 — Access Vault

1. **Phase Goal:** Secrets architecture: Secret Manager storage, reference-only Firestore docs, scoped resolution, lifecycle + usage logs. (Blueprint §12, tickets P4-01…P4-03, P4-06.)
2. **Features Included:** `submitVaultSecret` callable (value → Secret Manager, never Firestore/logs/echo); vault admin UI (entries, request, revoke, expiry alerts); `vaultStatus` projection collection + portal access page (client submits/connects, sees status only); `allowedAgentIds`/`allowedActions` scoping fields; usage subcollection scaffold (written by Hub from Phase 6/9); expiry sweep + `access_expiring` notifications (extends Phase 4 sweeper).
3. **Files To Create:** `functions/src/callable/submitVaultSecret.ts`, `functions/src/lib/secrets.ts`, `lib/vault/*` (reference helpers only), `app/[locale]/(admin)/vault/**`, `app/[locale]/(portal)/portal/access/page.tsx`, `components/{VaultEntryCard,VaultRequestForm}.tsx`, `app/api/vault/{submit,[id]/revoke}/route.ts`, projection sync function `functions/src/triggers/onVaultEntryWrite.ts`, secret-leak test `tests/security/no-secrets-in-firestore.test.ts`, rules tests.
4. **Files To Modify:** `firestore.rules` (accessVault: clients denied entirely; vaultStatus: own clientId), sweeper, Sidebar, portal nav, messages, `.env.example` (GCP_SECRET_MANAGER_PROJECT).
5. **Firestore Collections:** `accessVault` (+ `accessVault/{id}/usage`), `vaultStatus` (projection).
6. **API Routes:** `POST /api/vault/submit`, `POST /api/vault/[id]/revoke`.
7. **Cloud Functions:** `submitVaultSecret`, `onVaultEntryWrite` (projection), sweeper extension.
8. **UI Pages:** Vault (admin), Portal access page.
9. **Components:** VaultEntryCard, VaultRequestForm, HealthDot (status).
10. **Dependencies:** Phases 1–2, 4 (notifications/sweeper). Real GCP Secret Manager (emulate with an interface + in-memory impl for tests).
11. **Acceptance Criteria:** Submitted test secret absent from Firestore emulator export (automated assert); only the Hub/Functions service account has accessor IAM (documented + checked); client sees `vaultStatus` only, never `secretRef`; revoke flips status and (from Phase 6) blocks resolution; expiring entries notify 7 days ahead.
12. **Risks:** Secret echo in logs/errors (log scrubber wrapper around the callable); local dev without GCP (SecretStore interface with fake impl behind `FIREBASE_EMULATORS`).
13. **Testing Checklist:** ☐ security: leak test, no-echo test ☐ rules: vault read denial for clients/staff, projection scoping ☐ integration: submit→active→revoke lifecycle ☐ e2e: portal access submission.
14. **Estimated Complexity:** Medium-High (security-critical).
15. **Estimated Token Size:** ~45–65k.
16. **Estimated Development Sessions:** 2–3.

---

## Phase 6 — Agent Runtime

1. **Phase Goal:** Tasks become governed agent runs: permission check → risk classification → approval gate → mediated mock execution → QA → done, with cost caps and full step logs. (Blueprint §14, §16; tickets P3-03/04/06/07/08/09.)
2. **Features Included:** `agentRuns` per §7; `onTaskAssigned`/`onRunCreated` pipeline (permission check vs profile, risk classify, route through Phase 4 approvals); resume on `onApprovalDecided`; minimal Anthropic loop with tool mediation through a **single internal executor seam** (`executeAction(request)`) backed by a mock executor this phase (Phase 9 swaps in the real Hub behind the same seam — no future dependency); cost meter + per-run/daily caps; step logging with subcollection spill; QA reviews (human QA queue, QA Agent stub) with pass/fail/rework (max 3); run timeline UI; performance rollups; vault resolution check (revoked/missing access fails run).
3. **Files To Create:** `functions/src/triggers/{onTaskAssigned,onRunCreated,onRunCompleted,onQaDecided}.ts`, `functions/src/callable/runAgentLoop.ts`, `functions/src/hub/{executeAction.ts,mockExecutor.ts}` (the seam), `lib/agents/{context,llm,runner}.ts`, `functions/src/scheduled/{rollupAgentPerformance,rollupCosts}.ts`, `app/[locale]/(agent-ops)/{runs/**,queue/page.tsx,qa/**}`, `components/agents/{RunTimeline,RunStepItem}.tsx`, `types/qa.ts`, rules tests, `docs/_audit/DEMO_PHASE_6.md`.
4. **Files To Modify:** `firestore.rules` (agentRuns/qaReviews: Functions-write, client-deny), task detail (run history tab), `firestore.indexes.json` (`agentRuns(status,createdAt)`), `.env.example` (ANTHROPIC_API_KEY, caps), Sidebar, messages.
5. **Firestore Collections:** `agentRuns` (+ `…/steps` spill), `qaReviews`, `billing` (cost rollups).
6. **API Routes:** `POST /api/runs` (manual trigger), `GET /api/runs/[id]` (mediated read).
7. **Cloud Functions:** `onTaskAssigned`, `onRunCreated`, `onRunCompleted`, `onQaDecided`, `runAgentLoop`, `rollupAgentPerformance`, `rollupCosts`.
8. **UI Pages:** Run queue, run detail (timeline/cost/QA), QA review queue.
9. **Components:** RunTimeline, RunStepItem, CostMeter (live), QA verdict dialog.
10. **Dependencies:** Phases 1–5 (profiles, approvals, vault). LLM key for staging; mock LLM for CI.
11. **Acceptance Criteria:** Demo: medium-risk task → Manager approval → mock execution → QA pass → done, with steps/cost/audit recorded; forbidden action → failed run, manager notified; critical action → `blocked_manual_only` and provably unexecutable (executor seam throws); cost cap aborts mid-loop; rework bounded at 3 then escalates; client role cannot read any run (rules test); revoked vault entry fails the run.
12. **Risks:** Function timeout on loops (cap iterations; Cloud Run noted for Phase 10); run doc >1MB (spill steps early); LLM nondeterminism in tests (mock provider in CI).
13. **Testing Checklist:** ☐ unit: permission check, cap math, rework counter ☐ integration: happy path, rejection, expiry, cap-abort, revoked-vault, critical-block ☐ rules: agentRuns/qaReviews access ☐ e2e: timeline renders ar+en.
14. **Estimated Complexity:** High (the heart of the system).
15. **Estimated Token Size:** ~110–150k.
16. **Estimated Development Sessions:** 5–7.

---

## Phase 7 — Reports & Analytics

1. **Phase Goal:** Internal and client-facing reporting plus the audit explorer; the system becomes observable. (Blueprint §17, tickets P5-01, P5-04, P5-05.)
2. **Features Included:** Report builders (executive, agent, campaign-basic, finance-basic) from Firestore data; client-report **sanitizer** (zero internal fields — costs, run logs, agent internals); `reports` lifecycle (generating→ready, optional PDF to Storage); portal published reports; report center UI; scheduled generation; audit log explorer UI (writer existed since Phase 2); notification on `report_ready`.
3. **Files To Create:** `lib/reports/{builders/*,sanitizer.ts}`, `functions/src/scheduled/generateScheduledReports.ts`, `app/[locale]/(admin)/{reports/**,audit/page.tsx}`, `app/[locale]/(portal)/portal/reports/**`, `components/reports/{ReportViewer,ChartBlocks}.tsx`, `components/AuditRow.tsx`, `app/api/reports/{generate,[id]/download}/route.ts`, `app/api/audit/route.ts`, sanitizer leak test, rules tests.
4. **Files To Modify:** `firestore.rules` (reports visibility incl. client `audience+published` clause; auditLogs reads), Sidebar/portal nav, messages, `firestore.indexes.json` (`auditLogs(clientId,ts)`).
5. **Firestore Collections:** `reports` (and reads across tasks/runs/billing/auditLogs).
6. **API Routes:** `POST /api/reports/generate`, `GET /api/reports/[id]/download`, `GET /api/audit`.
7. **Cloud Functions:** `generateScheduledReports` (daily).
8. **UI Pages:** Reports center, report detail, portal reports, audit explorer.
9. **Components:** ReportViewer, ChartBlocks, AuditRow, KpiGrid, StatCard (live data).
10. **Dependencies:** Phases 1–6 (data to report on). PDF rendering optional this phase (JSON/HTML reports first).
11. **Acceptance Criteria:** Client report payload contains zero internal fields (automated structural test, not eyeballing); unpublished report invisible in portal; audit explorer filters by client/actor/action; scheduled job produces an executive report in emulator; report_ready notification fires.
12. **Risks:** Unbounded aggregate queries (paginate + date-bound everything); sanitizer bypass via new fields (allow-list serialization, never deny-list).
13. **Testing Checklist:** ☐ unit: each builder + sanitizer allow-list ☐ rules: report visibility matrix, audit read scoping ☐ integration: generate→ready→publish ☐ e2e: portal report ar+en, dark/light snapshots.
14. **Estimated Complexity:** Medium.
15. **Estimated Token Size:** ~60–80k.
16. **Estimated Development Sessions:** 3.

---

## Phase 8 — Memory System

1. **Phase Goal:** Five-scope memory feeding agent context, with structural cross-client isolation and a learning loop. (Blueprint §15, tickets P5-02, P5-03 remainder.)
2. **Features Included:** `memories` per §6 (client/campaign/agent/company/market scopes, confidence, tags, expiry); scoped read/write helpers honoring agent `memoryAccess`; context builder integration (runtime now injects top-N scoped memories); post-QA memory-write hook (`onQaDecided` extension); memory browser UI; Learning Loop scheduled job (dedupe/compact, promote repeated campaign learnings to market scope); memory leak tests.
3. **Files To Create:** `lib/memory/{read,write,scoping}.ts`, `app/[locale]/(agent-ops)/memory/**`, `components/MemoryCard.tsx`, `functions/src/scheduled/learningLoop.ts`, `functions/src/lib/memoryHooks.ts`, rules tests incl. cross-client denial, leak test `tests/security/memory-isolation.test.ts`.
4. **Files To Modify:** `lib/agents/context.ts` (inject memories), `functions/src/triggers/onQaDecided.ts` (write hook), `firestore.rules`, `firestore.indexes.json` (`memories(scope,scopeId,createdAt)`), Sidebar, messages.
5. **Firestore Collections:** `memories`.
6. **API Routes:** `GET/POST /api/memories` (internal, scoped), `PATCH /api/memories/[id]` (Manager+ curation).
7. **Cloud Functions:** `learningLoop` (daily), memory-write hook inside `onQaDecided`.
8. **UI Pages:** Memory browser (filter by scope/scopeId/tags).
9. **Components:** MemoryCard, scope filter bar.
10. **Dependencies:** Phases 1–6 (runs/QA produce learnings). Embeddings explicitly deferred (tag/recency retrieval now; `embeddingRef` field reserved).
11. **Acceptance Criteria:** Completed QA-passed run writes a learning to the correct scope; context builder for client A provably never receives client B memories (test fails closed); agent without a scope in `memoryAccess` gets nothing from it; learning loop compacts duplicates in emulator; company memory never appears in client-facing report payloads (sanitizer test extended).
12. **Risks:** Memory bloat/noise (confidence threshold + expiry + compaction); retrieval quality without embeddings (acceptable for MVP; revisit in Phase 10+).
13. **Testing Checklist:** ☐ unit: scoping helpers, retrieval ranking ☐ security: isolation tests ☐ integration: run→QA→memory write ☐ e2e: browser filters.
14. **Estimated Complexity:** Medium.
15. **Estimated Token Size:** ~45–60k.
16. **Estimated Development Sessions:** 2–3.

---

## Phase 9 — MCP/API Hub

1. **Phase Goal:** Formal execution layer: connector registry, action catalogs, the real `executeHubAction` behind the Phase 6 seam, health checks, rate limits — all connectors as placeholders. (Blueprint §13, tickets P3-06 formalization, P4-04, P4-05.)
2. **Features Included:** `ConnectorExecutor` contract + Hub router; seed ALL connectors (`google_ads, ga4, gtm, gmc, gsc, wordpress, meta, tiktok, linkedin, email` in `apiConnections`; `browser, filesystem, photoshop, after_effects, blender` in `mcpServers`) status `placeholder` with full action catalogs + risk levels; replace `lib/actions/catalog.ts` (Phase 3 provisional) with catalog generated from registries — single source from here on; swap Phase 6 mock behind the seam: `executeHubAction` resolves connector → checks enabled+vault scoping → resolves secret → executes → logs to run steps + audit + vault usage; enable/disable/test endpoints + Integration Center UI; per-connector rate limits + idempotency-aware retry wrapper; critical actions have **no executor** (test).
3. **Files To Create:** `lib/integrations/core/{Connector,HubRouter,catalog}.ts`, `lib/integrations/{google-ads,ga4,gtm,gmc,gsc,wordpress,meta,tiktok,linkedin,email}/placeholder.ts`, `lib/integrations/mcp/{browser,filesystem,photoshop,ae,blender}/placeholder.ts`, `functions/src/hub/{executeHubAction.ts,registry.ts,ratelimit.ts}`, `app/[locale]/(admin)/integrations/**`, `components/{ConnectorCard,HealthDot}.tsx`, `app/api/integrations/[key]/{test,toggle}/route.ts`, seed script, rules tests, critical-no-executor test.
4. **Files To Modify:** `functions/src/hub/executeAction.ts` (seam now routes to Hub; mock kept for tests), Phase 3.5 tool mapper + validation rule 3 (validate against generated catalog), `firestore.rules`, Sidebar, messages.
5. **Firestore Collections:** `integrations` (per-client toggles), `mcpServers`, `apiConnections`.
6. **API Routes:** `POST /api/integrations/[key]/test`, `POST /api/integrations/[key]/toggle`.
7. **Cloud Functions:** `executeHubAction` (the only secret-resolving executor).
8. **UI Pages:** Integration / API-MCP Center (cards, catalogs, health, per-client enablement).
9. **Components:** ConnectorCard, HealthDot, action catalog table.
10. **Dependencies:** Phases 5 (vault resolution), 6 (seam + run pipeline), 4 (risk levels).
11. **Acceptance Criteria:** A run's tool call routes through `executeHubAction` and is logged in run steps + auditLogs + vault usage; disabled connector refuses immediately; placeholder executors return clean NOT_IMPLEMENTED; `grep`-style + runtime tests prove no external `fetch` exists outside `functions/src/hub/`; critical action keys throw at the Hub; Phase 3.5 imports now validate tools against the live catalog.
12. **Risks:** Catalog drift vs Phase 3 provisional keys (write a migration check comparing old constants to generated catalog); seam regression (keep Phase 6 integration suite green against the real Hub).
13. **Testing Checklist:** ☐ unit: router resolution, rate limiter, retry-idempotency guard ☐ integration: run→Hub→mock-connector e2e, revoked-vault block, disable-mid-flight ☐ security: no-external-fetch scan, critical-throw ☐ e2e: Integration Center toggle+test.
14. **Estimated Complexity:** Medium-High.
15. **Estimated Token Size:** ~80–110k.
16. **Estimated Development Sessions:** 4.

---

## Phase 10 — External Integrations (Google Ads, GA4, GTM, WordPress, GMC)

1. **Phase Goal:** First five real connectors live behind the Hub, ordered read-first → drafts → governed mutations; long-running work moves to Cloud Run + Cloud Tasks. (Blueprint §30.)
2. **Features Included:** OAuth flows (server-initiated, tokens → Secret Manager via vault); per connector in order **GA4 (read) → GSC (read) → Google Ads (read → drafts → mutations) → GTM → WordPress → GMC**: real `testConnection`, read actions, then writes mapped to existing risk levels (launch campaign/budget/bidding/GMC = high; pause keyword/campaign draft = medium); Cloud Run worker for `runAgentLoop` long jobs + Cloud Tasks queue with retries; sandbox-account integration tests; quota/rate config per connector; status flips `placeholder→enabled` only after tests.
3. **Files To Create:** `lib/integrations/{ga4,gsc,google-ads,gtm,wordpress,gmc}/{client.ts,actions/*.ts,oauth.ts}`, `functions/src/hub/oauth/{googleAuthStart,googleAuthCallback}.ts`, `workers/agent-runner/` (Cloud Run service: Dockerfile, server, shared lib build), `functions/src/lib/taskQueue.ts`, per-connector integration tests (sandbox creds via CI secrets), `docs/_audit/DEMO_PHASE_10.md`.
4. **Files To Modify:** Connector registry seeds (real action params/zod schemas), `firebase.json`/deploy config (Cloud Run), `.env.example` (GOOGLE_OAUTH_CLIENT_ID/SECRET refs), vault provider configs, rate limits, runtime dispatch (long runs → queue).
5. **Firestore Collections:** No new collections; heavy writes to `integrations`, `accessVault/usage`, `agentRuns`.
6. **API Routes:** `GET /api/oauth/google/start`, `GET /api/oauth/google/callback` (+ per-provider variants).
7. **Cloud Functions / Run:** OAuth callbacks; `enqueueRun`; Cloud Run `agent-runner` service; connector executors registered in Hub.
8. **UI Pages:** No new pages — Integration Center cards go live; client detail "Integrations" tab shows real health/config (propertyId, accountId, containerId, siteUrl).
9. **Components:** Connector config forms per provider.
10. **Dependencies:** Phases 5, 6, 9 complete; Google Ads developer token + OAuth app approvals (apply at Phase 5–9 time — lead-time risk); sandbox/test accounts per platform.
11. **Acceptance Criteria:** Per connector: OAuth round-trip stores tokens only in Secret Manager; `testConnection` green; one real read action surfaces data in a report; one medium write (e.g., pause keyword) executes only after Manager approval with full audit + vault usage trail; one high action (campaign launch) blocked until Owner approval; token refresh works; revocation kills access; Cloud Run worker completes a >9-minute run.
12. **Risks:** API approval lead times (start applications early; ship read-only first); quota tiers (basic-access limits on Google Ads); breaking API versions (pin SDKs, isolate behind connector contract); token refresh edge cases (proactive refresh + retry-once).
13. **Testing Checklist:** ☐ integration per connector vs sandbox: auth, read, medium write w/ approval, refresh, revoke ☐ load: queue retry/backoff ☐ security: tokens absent from Firestore export ☐ regression: Phases 6+9 suites still green.
14. **Estimated Complexity:** High (highest external risk).
15. **Estimated Token Size:** ~150–200k across sub-phases (per connector ~25–40k).
16. **Estimated Development Sessions:** 8–12 (1–2 per connector + 2 for Cloud Run/queue).

---

## Recommended Execution Order

```
0 → 1 → 2 → 3 → 4 → 5 → 6 → [3.5 ∥ 7] → 8 → 9 → 10
```

- **Strict spine:** 0 → 1 → 2 → 3 → 4 → 5 → 6. Approvals (4) and Vault (5) before Runtime (6) so the run pipeline is born governed — this is the order that minimizes technical debt (no "temporary auto-approve" code to rip out later).
- **Phase 3.5** needs only Phases 1+3 (it ships its own activation-approval doc), so it can run any time after Phase 3; the lowest-friction slot is **in parallel with Phase 7**, after Phase 4 exists to absorb its approvals natively. Run it earlier only if uploading agent definitions is needed to unblock seeding.
- **Phase 7 before 8:** reports expose data problems that memory would otherwise silently learn from.
- **Phase 9 before 10:** never write a real connector before the registry/seam it must live behind.
- **MVP tag (`v0.1-mvp`)** lands after Phase 7 (matches Blueprint MVP scope: management core, governed runs with mock execution, vault, basic reports/audit, bilingual UI). Phases 8–10 are post-MVP hardening and capability.

## Recommended Review Checkpoints

| Checkpoint | After | Review focus | Gate |
|---|---|---|---|
| CP-1 Foundation Review | Phase 1 | RTL/i18n quality, auth/session security, rules harness | Run §36.6 + §36.8 prompts |
| CP-2 Isolation Review | Phase 2 | Cross-client isolation, audit coverage, status machine | §36.8 rules review mandatory |
| CP-3 Governance Review | Phase 4+5 | Approval bypass attempts, secret-leak tests, decision forgery | Security-focused §36.6; human pen-test hour |
| CP-4 Runtime Review | Phase 6 | Cost caps, critical-block, prompt-injection posture, run isolation | Full demo + §36.6 |
| CP-5 MVP QA | Phase 7 (+3.5) | Blueprint §36.9 acceptance pass, both locales, both themes | RELEASE/BLOCKED verdict |
| CP-6 Hub Review | Phase 9 | No-external-fetch scan, catalog single-source, seam regression | §36.6 + automated scans |
| CP-7 Per-Connector Review | Each Phase 10 connector | Token handling, risk mapping of writes, sandbox test evidence | One review per connector before enabling |

## Recommended Git Milestones (tags)

```
v0.0-audit        after Phase 0
v0.1-foundation   after Phase 1 (CP-1)
v0.2-core         after Phase 2 (CP-2)
v0.3-agents       after Phase 3
v0.4-governance   after Phases 4+5 (CP-3)
v0.5-runtime      after Phase 6 (CP-4)
v0.6-agent-import after Phase 3.5
v0.1-mvp          after Phase 7 + CP-5  ← MVP release tag (kept per Blueprint naming)
v0.8-memory       after Phase 8
v0.9-hub          after Phase 9 (CP-6)
v1.0-integrations after Phase 10 (all five connectors enabled, CP-7 each)
```

## Recommended Branch Strategy

- **`main`** — always releasable; protected; merges only via PR with green CI (typecheck, lint, unit, rules tests). Auto-deploys **staging**; production promotion is a manual Owner-approved action from a tag.
- **`phase/<n>-<name>`** — one integration branch per phase (`phase/6-agent-runtime`), branched from `main`, deleted after merge + tag.
- **`ticket/p<n>-<nn>-<slug>`** — one branch per Blueprint ticket, PR'd into its phase branch; squash-merge with the ticket ID in the commit title.
- **`fix/<slug>`** — bug fixes off `main` (use §36.7 prompt), cherry-picked into an active phase branch if needed.
- **Rules:** no cross-phase branches; no direct commits to `main`; Firestore rules/indexes changes always reviewed by the §36.8 prompt before merge; rebase phase branches on `main` before final merge; every merged phase = changelog in `docs/_audit/` + tag.

---

*End of IMPLEMENTATION_PHASES.md. Begin with Phase 0 using Blueprint prompt §36.1.*
