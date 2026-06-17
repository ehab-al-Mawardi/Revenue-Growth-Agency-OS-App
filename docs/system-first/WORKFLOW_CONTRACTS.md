# WORKFLOW_CONTRACTS.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 (authoritative — §2.2, §10, §11, §12, §13, §14, §15, §16, §17, §21, §37), `SYSTEM_FIRST_ARCHITECTURE.md`, `SERVICE_CONTRACTS.md`, `DOMAIN_MODELS.md`, `IMPLEMENTATION_PHASES.md`.
**Status:** Agent & Workflow layer companion document. This file does **not** replace or amend the Blueprint. Where any statement here appears to conflict with the Blueprint, the Blueprint wins.
**Scope:** Defines every workflow in the Agency OS as a contract: trigger, actors, steps, status transitions, gates, side effects, audit events, failure paths, and escalation. No code. No new architecture.

---

## 0. Workflow Conventions (binding on every workflow below)

1. **Single execution seam.** Every external side effect flows through the Hub (`executeAction` seam / `HubExecutionService`). No workflow contains a step that calls an external tool directly (Anti-Mess Rule 4; Boundary B2).
2. **Every mutation is audited.** Every mutating step in every workflow writes an `auditLogs` entry via `auditWrite` (Anti-Mess Rule 11; Boundary B9). Audit entries are create-only.
3. **Status machines are law.** Tasks, Runs, Approvals, Vault entries, and Agent Imports move only along the legal edges defined in this document (mirroring Blueprint §10/§11/§14/§37.1 and Domain rule V6). Illegal transitions return `INVALID_TRANSITION`.
4. **Server is authoritative.** Risk levels, approval decisions, and status transitions are computed/written server-side only (Functions/services). Display values are never trusted (Domain rule V3).
5. **Fail closed.** Unknown action keys classify as `high` (V4). Forbidden lists win all conflicts (V5). Missing vault access pauses the run; it never improvises.
6. **Tenant isolation.** Every workflow step that touches client-owned data filters by `clientId` structurally (Anti-Mess Rule 6; Boundary B5).
7. **No deletes.** Termination is archival (`archivedAt`) or terminal status, never hard delete (Anti-Mess Rule 10; V8).
8. **Notifications are workflow steps**, not afterthoughts: each workflow lists its mandatory notifications (`notifications` collection, created by Functions only).

---

## 1. Workflow Index

| # | Workflow | Primary actors | Anchor |
|---|---|---|---|
| W1 | Client Onboarding | Owner/Admin, Onboarding Agent, Client | Blueprint §1, §6 `clients` |
| W2 | Access Granting (Client → Vault) | Client, Owner/Admin, Functions | §12, `ACCESS_VAULT_CONTRACTS.md` |
| W3 | Strategy & Planning | Audit/Strategy Agents, PM Agent, Manager | §1 steps 3–4 |
| W4 | Task Lifecycle | Manager+, assignee (human or agent) | §10 |
| W5 | Agent Run Pipeline (canonical execution flow) | Agent Runtime, Governance, Hub, QA | §2.2, §14 |
| W6 | Approval Workflow | Approval Engine, Manager/Owner | §11, `APPROVAL_AND_RISK_CONTRACTS.md` |
| W7 | Rework Loop | QA, Agent Runtime, Approver | §11, §16 |
| W8 | QA Review Workflow | QA Agent / human reviewer | §16 |
| W9 | Memory Update Workflow | Memory Agent / runtime hook | §15 |
| W10 | Reporting Workflow | Reporting Agent / scheduled Function | §17 |
| W11 | Agent Import & Activation | Owner/Admin, validation engine, QA, Approval | §37 |
| W12 | Agent Versioning & Rollback | Owner/Admin | §37.6 |
| W13 | Integration / Connector Lifecycle | Owner/Admin, Hub | §13 |
| W14 | Vault Entry Lifecycle (expiry, revoke, usage) | Functions, Owner/Admin | §12 |
| W15 | Cost Metering & Cap Enforcement | Cost meter, scheduler | §9, §14, B8 |
| W16 | Scheduled Sweeps | Scheduler | §21 |
| W17 | Escalation Workflows (consolidated) | Managers, Owner | §11, §16, §37 |
| W18 | Notification Workflow | Functions | §6 `notifications` |

---

## 2. W1 — Client Onboarding

**Trigger:** Owner/Admin creates a `clients` doc (status `onboarding`).

**Steps:**
1. Owner/Admin creates client (`clients.create/edit` permission). Audit: `client.create`.
2. System assigns `accountManagerId`; Onboarding Agent run is created on an onboarding task (low risk, auto-approved per W6) and generates the onboarding checklist (`onboarding.checklist[]`, localized labels ar/en).
3. Client user is invited (role `client`, custom claims `roleKey: 'client'`, `clientId`). Audit: `user.role_change` on claim issue.
4. Client completes checklist items via portal (`POST /api/clients/[id]/onboarding/complete-item`); each completion updates `done/doneAt` and `progress`. Audit per item.
5. Client uploads briefs/brand assets to `clients/{clientId}/**` (Storage, client uploads area only).
6. Client grants account access → W2 (Access Granting).
7. When checklist progress reaches 100% and required access is `active`, Owner/Admin moves client status `onboarding → active`. Audit: `client.status_change`.

**Status machine (`clients.status`):** `onboarding → active → paused ↔ active → churned`. Owner/Admin only; never hard-deleted.

**Failure paths:** missing access → vault `requested` stubs + `access_expiring`-family notifications to Owner/AM; stalled checklist → no automated coercion, AM notified by report cadence.

---

## 3. W2 — Access Granting (Client → Vault)

Full contract in `ACCESS_VAULT_CONTRACTS.md`. Workflow summary (Blueprint §12 flows):

1. **OAuth path:** client clicks "connect" in portal → server-initiated OAuth → tokens written **directly to the SecretStore (Secret Manager)** by a Function → vault doc created holding `secretRef` only. The value never transits Firestore or the browser session beyond the provider redirect.
2. **Manual path:** client posts an API key to the callable `submitVaultSecret` over HTTPS → value to SecretStore → vault doc with `secretRef`; the value is **never echoed back** and never written anywhere else.
3. **Agency-level path:** Owner/Admin performs the same flows from `/vault`.
4. **Agent-request path:** a run needing a provider with no active entry pauses (`failed: missing_access`), creates a vault `requested` stub, and notifies Owner/AM.

**Audit:** `vault.submit`, `vault.revoke`, and every resolution (usage subcollection + Hub audit entry). **Notification:** `access_expiring` 7 days before `expiresAt`.

---

## 4. W3 — Strategy & Planning

**Trigger:** client becomes `active`, or Manager requests a plan.

1. Audit Agent run (low risk: audit website / analyze accounts) produces an audit report (output type `report`, Storage ref).
2. Strategy Agent run consumes audit output + client/market memory and produces a strategy draft (low risk).
3. PM Agent run decomposes the approved strategy into `tasks` (each with `requiredActions[]`, `requiredTools[]`, `dependencies[]`, `priority`, declared up front so the permission check can reject before LLM spend — Blueprint §10). Task creation by an agent occurs via the runtime under `tasks.create 🔒 (via runtime)`.
4. Manager reviews the board; tasks move `backlog → ready` only when dependencies are `done`.

All agent steps here are themselves W5 runs; "low risk" still produces auto-approved approval docs with full audit trail.

---

## 5. W4 — Task Lifecycle

**Status machine (Blueprint §10, non-negotiable):**

```
backlog → ready → assigned → (awaiting_approval) → in_progress → qa_review → done
                                   │                    │            │
                                   └→ rejected/blocked  └→ failed    └→ rework → in_progress
any → cancelled (Owner/Admin/Manager only)
```

**Contract:**

| Step | Rule |
|---|---|
| Create | Manager+ (or scoped staff / runtime per RBAC). `clientId` + `projectId` mandatory. `requiredActions[]`/`requiredTools[]` declared at creation. Audit: `task.create`. |
| Ready | Only when all `dependencies[]` are `done`. |
| Assign | Exactly one primary executor (`assignedAgentId` xor `assignedUserId`; both set only when a human supervises an agent). `reviewerUserId` defaults to the agent's `managerUserId`. Assignment validator **refuses** any `assignedAgentId` whose backing profile/import is not `active` (§37.1). Audit: `task.assign`. |
| Risk | `task.riskLevel = max(risk of requiredActions)` via classifier; stored for display; **recomputed server-side at run time** (V3). `requiresApproval = riskLevel ≥ medium`. |
| Server-only fields | `riskLevel`, `approvalId`, `qa` writable only by Functions/services — never by presentation paths (Boundary, §22). |
| Execution | Agent assignment triggers W5. Human execution updates status along whitelisted transitions only. |
| QA gate | Every task whose run executed an external action must pass QA (W8) before `done`. |
| Cancel | Owner/Admin/Manager only, from any status. Audit: `task.cancel`. |

---

## 6. W5 — Agent Run Pipeline (Canonical Execution Flow)

**This workflow is fixed and unskippable** (Blueprint §2.2; SERVICE_CONTRACTS §5.1 invariants). No code path reaches the Hub without a decided (or auto-approved) approval.

**Trigger:** task moves to `assigned` with `assignedAgentId` → `onTaskAssigned` creates an `agentRuns` doc (`pending`).

```
Task (ready) → AgentRun (pending)
  → 1. Permission Check
  → 2. Risk Classification
  → 3. Approval Engine (W6)         [medium/high parked: awaiting_approval]
  → 4. Context Assembly
  → 5. Execution Loop (LLM ↔ Hub)   [running]
  → 6. Result & Logging
  → 7. QA Review (W8)               [qa_review]
  → 8. Report hook (W10) + Memory update (W9)
```

**Run status machine:** `pending → awaiting_approval → approved → running → qa_review → completed` with terminal branches `failed`, `rejected`, `blocked_manual_only`.

**Step contracts:**

1. **Permission Check** (before any LLM spend):
   - `task.requiredActions ∩ agent.forbiddenActions = ∅` — forbidden checked **first**, wins all conflicts (V5);
   - `task.requiredActions ⊆ agent.allowedActions`;
   - `task.requiredTools ⊆ agent.toolAccess ∩ client-enabled integrations`;
   - cost caps not exhausted; agent status `active`.
   - Fail → run `failed` with coded reason (`forbidden_action` | `action_not_allowed` | `tool_not_granted` | `tool_not_enabled` | `cost_cap` | `agent_not_active` | `missing_access`); manager notified; audit entry (denied governed attempt — RBAC_MATRIX §8.3).
2. **Risk Classification** (server recomputes; unknown → `high`):
   - `critical` → run `blocked_manual_only` (terminal), Owner notified, audit entry. **No executor exists for critical actions anywhere** (Boundary B3).
   - `high` → approval routed to Owner; `medium` → Manager+; `low` → auto-approved (approval doc still created, decider `'system'`).
3. **Approval Engine** — see W6. Run parked `awaiting_approval`; `onApprovalDecided` resumes (`approved → running`) or rejects (`rejected`).
4. **Context Assembly** (`lib/agents/context.ts`): system prompt (Prompt Library via `agent.promptId`) + SOPs (`agent.sopIds`) + scoped memory (top-N; **structurally filtered by `clientId`**) + task brief + approval `conditions` if any. Context manifest stored on `run.context` for reproducibility.
5. **Execution Loop:** the LLM receives tool definitions only for `run.toolBindings`; every model tool call routes to the Hub — the model never receives credentials or raw endpoints (Anti-Mess 4; B10). Steps streamed to `run.steps[]` (`thought` | `tool_call` | `tool_result` | `error`); cost meter updates `run.cost` per step; cap breach → abort, `failed`, reason `cost_cap` (W15).
6. **Result:** drafts → Storage (`output.type: 'draft'`); executions → audit refs; `run.result` written; status → `qa_review`.
7. **QA:** `onRunCompleted` opens a `qaReviews` doc (W8).
8. **Hooks:** QA pass → task `done`, report hook, memory write per `agent.memoryAccess`.

**Hub sub-sequence (per tool call; SERVICE_CONTRACTS §5.3):** resolve connector (must be `enabled`; placeholders → `NOT_IMPLEMENTED`) → verify integration enabled for `clientId` → verify an executor exists (critical keys **throw**) → resolve credential via vault (`allowedAgentIds` + `allowedActions` checks) → validate params (per-action schema) → execute (idempotent reads retried, exp backoff max 3; writes never auto-retried without idempotency keys; per-connector rate limits) → log run step + audit entry + vault usage append. **Every call, success or failure, is logged.**

---

## 7. W6 — Approval Workflow

Full contract in `APPROVAL_AND_RISK_CONTRACTS.md`. Workflow summary:

**Lifecycle:** `pending → approved | rejected | expired`; `rejected` may → `reworked` (W7).

| Risk | Decider | Behavior |
|---|---|---|
| Low | system (auto) | Approval doc created `approved`, decider `'system'` — full audit trail even for auto |
| Medium | Manager / Admin / Owner | `approval_pending` notification to role queue; server verifies role at decision time |
| High | Owner only (Admin only via per-tenant settings flag) | Owner notified |
| Critical | **No one** | Never creates a decidable approval; run → `blocked_manual_only`; Owner notified |

Rejection requires a `reason`. Optional `conditions` (e.g., "budget cap $50/day") are injected into the resumed run context. `expiresAt` default 72h; hourly sweeper sets `expired`; parked run → `failed (approval_expired)`. Every transition appends `history[]` + audit entry. Decisions only via API/Function with server-side role verification; direct writes to `approval.status` are denied (B4).

---

## 8. W7 — Rework Loop

**Trigger:** approval `rejected` with reason, or QA verdict `rework`.

1. Task status → `rework`; rejection reason / `reworkInstructions` recorded.
2. Runtime spawns a **revision run** with the reason/instructions injected into context.
3. New draft produced → **new** approval doc referencing the original via `history[]` (the old approval is never mutated back to pending).
4. Bound: **max 3 rework cycles**, then human escalation (`REWORK_LIMIT`) to the agent's `managerUserId` (W17).

Audit: `approval.rework`, `task.status_change`, QA events.

---

## 9. W8 — QA Review Workflow

**Trigger:** run reaches `qa_review` (`onRunCompleted`).

**Reviewer selection:** QA Agent (`reviewerType: 'agent'`) by default; **human reviewer for high-risk outputs**; high-risk outputs destined for client publication additionally require human re-confirmation (Owner/Manager) before publication (Blueprint §16 "Final approval").

**Checks (each recorded with pass + notes):**

| Check | Verifies | Performed by |
|---|---|---|
| `policy` | No forbidden actions, no critical-risk side effects, platform/ad policies respected | QA Agent (rules + LLM) |
| `brand` | Tone, terminology, visual identity vs client memory brand profile | QA Agent (+ Designer for creative) |
| `data` | Report numbers match source data; tracking changes verified against GA4/GTM state | Data Quality Agent |
| `quality` | Meets task brief and SOP acceptance criteria | QA Agent |

**Verdicts:**
- `pass` → task `done`; report hook; memory-write hook.
- `fail` → run `failed`; manager notified; error appended to `agents/{id}/errors` (Learning Loop input).
- `rework` → W7 (max 3 cycles → human escalation).

QA outcomes feed `agents.performance` rollups (`qaPassRate`, `errorRate`, composite `score`). Audit: `qa.open`, `qa.verdict`.

---

## 10. W9 — Memory Update Workflow

**Trigger:** QA `pass` hook, or Memory Agent run, or inline runtime step.

1. The memory service verifies the writing agent's `memoryAccess` grants **write** on the target scope; `clientScoped: true` restricts writes/reads to the run's `clientId` (fail closed on cross-client).
2. Entry written with `scope`, `scopeId`, `kind` (`fact|preference|learning|constraint|result`), `content`, `sourceRunId`, `confidence`, `tags[]`, optional `expiresAt` (market facts decay).
3. Conflicts resolved by recency × confidence.
4. **Learning Loop** (scheduled, daily): compacts duplicates; promotes repeated campaign learnings to market memory.

**Scope table (Blueprint §15):**

| Scope | scopeId | Written by | Read by |
|---|---|---|---|
| client | clientId | Onboarding, AM, Memory Agent | any agent on that client's tasks (if profile allows) |
| campaign | projectId | Performance + Analytics agents | Performance, Strategy, Revenue Intelligence |
| agent | agentId | the agent itself + Learning Loop | that agent only |
| company | 'global' | Owner/Admin, Memory Agent | all internal agents; **never** surfaced verbatim in client-facing output |
| market | marketKey | Strategy, market research runs | Strategy, Revenue Intelligence, Performance |

Clients never read `memories` (B6).

---

## 11. W10 — Reporting Workflow

**Trigger:** scheduled Function (daily, builds due reports per §17 cadence) or Reporting Agent run or `POST /api/reports/generate`.

1. Aggregate Firestore (+ later live API data via Hub) → `reports` doc, status `generating → ready` (or `failed`).
2. Optional PDF to Storage (`reports/{clientId}/**` mirrors report visibility).
3. **Client-audience payloads pass the Report Sanitizer: allow-list serialization** — provably zero internal fields (costs, run logs, agent internals, prompts, company memory). Enforced by the builder, not by trust (Anti-Mess 7, 14; B6).
4. If `audience: 'client'` and `publishedToPortal: true` → appears in portal; `report_ready` notification. Publication is audit-logged (`report.publish`).

Report types and cadence per Blueprint §17 (executive weekly, client monthly/weekly per contract, campaign weekly, agent weekly, QA weekly, finance monthly, revenue monthly).

---

## 12. W11 — Agent Import & Activation Workflow (§37)

**Principle:** hiring an employee from a structured job file. **No auto-activation path exists** (Anti-Mess 13; B7). Uploaded markdown is untrusted input: its action/tool lists are *requests*, mapped and capped — never granted as written.

**Pipeline (canonical, enforced by status machine):**

```
Owner/Admin → upload .md → Storage agent-imports/{importId}/source.md   (uploaded)
  → parse: heading-keyed section map                                    (parsed | validation_failed)
  → extract: sections → AgentProfileDraft
  → validate: 12 rules (AGENT_MARKDOWN_STANDARD.md §6)                   (validation_failed → report, STOP)
  → classify risk: per-action + agent-level (+ category floors)
  → Permission Mapper: requested actions ∩ system action catalog
  → Tool Mapper: requested tools ∩ registered connectors (Hub only)
  → Memory Mapper: requested scopes → memoryAccess matrix (least privilege)
  → QA Agent review of the definition (brand/policy/coherence)
  → Owner/Admin review UI (editable mapper output)                      (pending_review)
  → agentActivationApprovals decision                                   (approved | rejected)
  → activateImportedAgent: agents doc + version snapshots               (active)
  → agent appears in registry and may receive tasks
```

**Status machine:** `uploaded → parsed → (validation_failed) | pending_review → approved | rejected → active → archived`. Transitions written **only** by Functions; direct `status` writes denied by rules.

**Gates:**
- Any validation `error` ⇒ `validation_failed`; activation impossible until a corrected file is re-uploaded (new import doc; original archived). Warnings allow progression but each must be acknowledged in the Activation Checklist.
- Activation requires an **approved** `agentActivationApprovals` doc — never auto-approved.
- High-risk agents: **Owner** activation decision (Admin only via settings flag).
- **Critical-risk agents cannot be activated via import by anyone** — the activation function refuses and directs to manual Owner creation with explicit per-action setup.
- Activation checklist: warnings acknowledged, mapper outputs confirmed, cost limits set (default from `settings.costCaps`), manager assigned.
- A task assignment validator refuses any `assignedAgentId` whose backing import/profile is not `active`.

**Actors:** Owner (everything); Admin (all except activating high-risk agents unless settings flag); Manager (view + request import + comment on validation reports); other staff (view activated profiles only); Client ❌ everything; AI Agent ❌ everything (cannot upload, modify its own profile, expand its own permissions, or activate anything; the runtime never exposes import endpoints as tools).

**Audit events (all via `auditWrite`):** `agentImport.uploaded`, `.parsed`, `.validation_passed`, `.validation_failed`, `.risk_classified`, `.permissions_mapped`, `.tools_mapped`, `.qa_reviewed`, `.approved`, `.rejected`, `.activated`, `.archived`, `.version_updated` — each with `importId`, `agentId?`, before/after summary.

---

## 13. W12 — Agent Versioning & Rollback

**Re-upload (new version):** re-upload with `targetAgentId` → new import → full W11 pipeline → on approval, `activateImportedAgent`:
1. writes `agentProfileVersions` (n+1) + `agentPromptVersions` (n+1) — **immutable once written** (B9);
2. computes `agentDefinitionDiffs` (field diffs + permission delta + risk delta); **permission expansions highlighted and require explicit Owner confirmation**;
3. atomically swaps the live `agents` doc; previous version marked `supersededAt`, never deleted.

**Invariant:** the active version is **never mutated before the new version is approved**.

**Rollback:** re-activating a prior snapshot **through the same approval flow** — never a direct write. Audit: `agentImport.version_updated`.

---

## 14. W13 — Integration / Connector Lifecycle

**Lifecycle (Blueprint §13):** `register` (code module + `apiConnections`/`mcpServers` doc, status `placeholder`) → `enable` (Owner/Admin toggles **only after** an active vault entry exists + `testConnection` passes) → `use` (only via the Hub executor) → `disable` (immediate refusal of execution).

- MVP: all connectors `placeholder` with full `actionCatalog` (so risk classification and UI work end-to-end) and an executor returning `NOT_IMPLEMENTED`; plus one `mock` connector for demos/tests.
- The union of connector action catalogs is **the only universe of action keys** (Domain rule V2; import validation rule 3).
- Critical action keys appear in catalogs for classification/UI but have **no executor**.
- Per-connector rate limits; health status tracked (`unknown|ok|error`).

**Audit:** `integration.toggle`, `integration.test` (RBAC_MATRIX §8.5).

---

## 15. W14 — Vault Entry Lifecycle

Full contract in `ACCESS_VAULT_CONTRACTS.md`. Workflow summary:

**Status machine:** `requested → active → expired | revoked`.

- `requested`: stub created by agent-request path or client intent; Owner/AM notified.
- `active`: secret in SecretStore; `secretRef` on the doc; resolvable by the Hub executor only, subject to `allowedAgentIds` + `allowedActions`.
- `expired`: hourly sweeper on `expiresAt`; `access_expiring` notification 7 days prior.
- `revoked`: Hub refuses resolution **immediately, including in-flight**; secret destroyed in SecretStore by explicit admin action.

Every resolution appends to `accessVault/{id}/usage` and writes an audit entry.

---

## 16. W15 — Cost Metering & Cap Enforcement

**Caps (Boundary B8):** per-run / daily / monthly per agent (`agent.costLimits`) + global daily cap (`settings.costCaps`).

1. Every run step is metered (`tokensIn`, `tokensOut`, `usd`) into `run.cost`.
2. Breach of any cap mid-run → abort; run `failed`, reason `cost_cap`; manager notified; audit entry.
3. Daily rollup builds `billing` docs per client + global and **enforces next-day caps**.
4. Permission Check (W5 step 1) rejects new runs when caps are already exhausted — before any LLM spend.
5. Finance report (monthly) surfaces agent LLM costs, API costs, per-client cost vs fee. Costs never reach client-facing surfaces (Anti-Mess 7).

---

## 17. W16 — Scheduled Sweeps

| Schedule | Workflow steps |
|---|---|
| Hourly | Expire approvals past `expiresAt` (parked runs → `failed: approval_expired`); expire vault entries; send expiry notifications. |
| Daily | Generate due reports (W10); roll up agent performance (`qaPassRate`, `errorRate`, `score`); roll up costs + enforce next-day caps (W15); run the Learning Loop (W9.4); queue sweep. |

Every sweep mutation is audit-logged (`approval.expire`, vault expiry events, rollup writes).

---

## 18. W17 — Escalation Workflows (consolidated)

| # | Trigger | Escalates to | Mechanism |
|---|---|---|---|
| E1 | Critical-risk action requested | Owner | Run → `blocked_manual_only` (terminal); notification; audit. Critical is undecidable in-app and unexecutable in code. |
| E2 | High-risk action | Owner | Approval routed `requiredRole: 'owner'`; Admin only via settings flag. |
| E3 | Medium-risk action | Manager+ | Approval routed `requiredRole: 'manager'`. |
| E4 | QA `fail` | Agent's `managerUserId` | Notification + `agents/{id}/errors` append. |
| E5 | 3rd rework cycle exhausted | Human (manager/reviewer) | `REWORK_LIMIT`; task held for human handling. |
| E6 | Permission-check failure | Agent's manager | Run `failed` with coded reason; notification; audit. |
| E7 | Cost cap breach | Agent's manager (+ Owner via rollup alerts) | Run `failed: cost_cap`; daily rollup alerting. |
| E8 | Missing/revoked access | Owner / Account Manager | Run paused/failed (`missing_access` / `ACCESS_REVOKED`); vault `requested` stub. |
| E9 | Approval expiry (72h) | Requesting agent's manager | Run `failed: approval_expired`; notification. |
| E10 | Imported agent classified high risk | Owner | Activation decision restricted to Owner. |
| E11 | Imported agent classified critical risk | Owner (manual path) | Activation refused entirely; directed to manual Owner creation. |
| E12 | Validation warnings (rules 8–9) | Owner in review | Must be explicitly acknowledged in the Activation Checklist. |
| E13 | High-risk output for client publication | Owner/Manager | Human re-confirmation required before publication (QA "Final approval"). |
| E14 | Agent definition's own `## Escalation Rules` | Per-agent | Imported agents must declare escalation rules when high-risk allowed actions are present (validation rule 12); the runtime surfaces them in context. |

---

## 19. W18 — Notification Workflow

Notifications are created by Functions only; readable only by `userId == uid`; mark-read by owner only.

**Mandatory notification events:** `approval_pending` (role queue), approval decision result (requesting agent's manager), `run_failed`, `qa_failed`, `report_ready`, `access_expiring` (7 days prior), critical-block Owner notification, vault `requested` stubs, agent-import request (Manager request path), import decision outcomes.

---

## 20. Workflow Test Obligations (backend-agnostic; rerun against Firebase later)

1. Happy path: task → run → approval → mock-execute → QA → done.
2. Rejection → rework → new approval referencing original; 3-cycle bound → escalation.
3. Approval expiry → run `failed (approval_expired)`.
4. Cost cap breach mid-run → abort; exhausted caps reject new runs pre-LLM.
5. Revoked vault entry blocks an in-flight run.
6. Critical action: run → `blocked_manual_only`; Hub executor throws ("forge attempt" test).
7. Import shortcut attempt: no path from `agentImports` to active `agents` doc skipping validation → QA → approval.
8. Assignment to a non-active imported agent refused.
9. Cross-client memory/report leakage fails closed.
10. Every workflow mutation produced an audit entry (audit-coverage test).
