# IMPLEMENTATION_TICKETS_SYSTEM_FIRST.md

**Project:** Revenue Growth Agency OS
**Purpose:** Implementation-ready, phased ticket set that builds the platform **system-first** — domain first, contracts second, adapters last (`SYSTEM_FIRST_ARCHITECTURE.md` §1). The mock adapter family is built to full governance fidelity first; the Firebase/GCP family is added last as a composition-root swap (`FIREBASE_ADAPTER_COMPATIBILITY.md`).
**Authority chain:** `MASTER_BLUEPRINT.md` v1.1 wins on every conflict. These tickets implement the companion contracts: `DOMAIN_MODELS.md`, `REPOSITORY_CONTRACTS.md`, `SERVICE_CONTRACTS.md`, `RBAC_MATRIX.md`, `APPROVAL_AND_RISK_CONTRACTS.md`, `ACCESS_VAULT_CONTRACTS.md`, `MCP_API_CONTRACTS.md`, `WORKFLOW_CONTRACTS.md`, `AGENT_MARKDOWN_STANDARD.md`, `AGENT_SPECIFICATIONS.md`, `MOCK_RUNTIME_PLAN.md`, `SYSTEM_FIRST_ARCHITECTURE.md`.
**Execution target:** Claude Desktop Cowork driving DeepSeek V4 Pro. Use the matching prompts in `DEEPSEEK_SYSTEM_FIRST_PROMPTS.md`; sequence and gate per `ARCHITECTURE_COMPLETION_PACK.md`.

---

## 0. How To Read A Ticket

Each ticket has a stable ID `P{phase}-T{n}` and six fields:

- **Objective** — the single outcome the ticket delivers.
- **Files to create** — new paths (relative to repo root).
- **Files to modify** — existing paths touched.
- **Acceptance criteria** — observable, testable conditions; all must hold to close the ticket.
- **Tests** — the backend-agnostic tests that must pass (they rerun unchanged against Firebase later).
- **Risks** — what most often goes wrong and the guardrail.

**Global Definition of Done (every ticket):**
1. Domain truth lives in `/types` + zod; no schema duplicated in an adapter (Anti-Mess 9).
2. Every mutating service path writes an audit entry via the single `auditWrite` path (Anti-Mess 11). A mutating path without it fails review.
3. No layer imports a layer below its adapter boundary; nothing outside `lib/firebase/*` and `functions/src/*` imports a backend SDK (System-First §1.1).
4. No feature flag relaxes a gate, auto-approves, or downgrades risk (Anti-Mess 5; `MOCK_RUNTIME_PLAN.md` §10).
5. The relevant risk boundaries (B1–B10) hold and have an explicit test.

---

## Phase Map

| Phase | Title | Delivers | Gate before next phase |
|---|---|---|---|
| P0 | Foundation & Composition Root | Repo skeleton, ports, composition root, Clock/IdGenerator, fixture harness | Ports compile; composition root wires nothing-yet without backend imports |
| P1 | Domain Models & Status Machines | All `/types` entities + zod + transition maps + cross-entity validators V1–V9 | Every entity validates; every status machine rejects illegal edges |
| P2 | Repository Contracts + Mock Adapters | All `*Repository` interfaces + in-memory adapters; immutability, server-only, tenancy | Conformance suite (CRUD, denials, immutability, atomicity) green on mock |
| P3 | RBAC & Identity | `matrix.ts` + `can()`, AuthService, IdentityProvider fixtures, L1–L3 | Full role×permission table green; cross-client fail-closed |
| P4 | Audit & Notification Backbone | AuditService (create-only), NotificationService/Sink, audit-coverage harness | Audit immutable; mandatory notifications asserted |
| P5 | Governance Core | ActionCatalogReader, RiskClassification, PermissionCheck, ApprovalService | Risk matrix + unknown→high + floors; forbidden-first; approval lifecycle |
| P6 | Vault + Hub (single door) | SecretStore, VaultService, connector model, ConnectorExecutor, mock connector, HubExecutionService sub-sequence | Single-door, critical-forge throw, double-binding, leak test, enablement dependency |
| P7 | Runtime Pipeline (W5) | RunOrchestration, ContextBuilder, AgentRunner, scripted LLM, CostService, QaService, MemoryService | Happy path + all W5 failure paths end-to-end on mock |
| P8 | Agent Markdown Import (W11/W12) | Parser, 12-rule validator, risk classify, mappers, activation, versioning/rollback | No shortcut path; critical-import refused; high-risk Owner-only |
| P9 | Reporting, Scheduling, Portal Projections | ReportService + allow-list sanitizer, SchedulerService sweeps, vaultStatus projection | Sanitizer zero-internal-fields; sweeps fire on deterministic clock |
| P10 | Conformance & Workflow Test Suite | Full W20/§9 backend-agnostic suite, leak/forge tests, seed fixtures | Entire suite green; coverage of every boundary |
| P11 | Firebase Adapter Family | Firestore repos + rules (L4), Secret Manager, Auth, Storage, `executeHubAction`, parity tests | Composition-only diff; suite reruns unchanged; L4=L2=L3 parity |

---

# PHASE 0 — Foundation & Composition Root

**Phase objective:** Stand up the repo skeleton and the seam discipline so every later phase plugs into ports, never backends. No business logic yet.

### P0-T1 — Repo skeleton & dependency-rule lint
- **Objective:** Create the layer folders and an import-boundary lint rule that fails any backend SDK import outside `lib/firebase/*` / `functions/src/*`.
- **Files to create:** `package.json`, `tsconfig.json`, `.eslintrc.cjs` (with `no-restricted-imports` boundary rule), `vitest.config.ts`, `/types/index.ts` (barrel), `lib/ports/index.ts` (barrel), `lib/composition/README.md`, `docs/ARCHITECTURE_LAYERS.md`.
- **Files to modify:** —
- **Acceptance criteria:**
  1. `app/`, `components/`, `lib/services/*`, `/types/*` contain **zero** backend SDK imports; lint enforces it.
  2. `tsc --noEmit` passes on the empty skeleton.
  3. The layer diagram in `docs/ARCHITECTURE_LAYERS.md` matches `SYSTEM_FIRST_ARCHITECTURE.md` §1.1.
- **Tests:** Lint test: a fixture file importing `firebase-admin` from `lib/services/` fails CI.
- **Risks:** Boundary rule too narrow → backend creep. Guardrail: rule targets the SDK package names, not paths only.

### P0-T2 — Infrastructure ports (interfaces only)
- **Objective:** Declare every infrastructure port exactly per `SYSTEM_FIRST_ARCHITECTURE.md` §4.1.
- **Files to create:** `lib/ports/clock.ts`, `lib/ports/id-generator.ts`, `lib/ports/file-store.ts`, `lib/ports/secret-store.ts`, `lib/ports/identity-provider.ts`, `lib/ports/llm-provider.ts`, `lib/ports/hub-executor.ts`, `lib/ports/notification-sink.ts`.
- **Files to modify:** `lib/ports/index.ts`.
- **Acceptance criteria:**
  1. `SecretStore.resolve` is documented as “callable ONLY from the Hub executor context” (B1).
  2. Ports contain **no implementation** and import nothing from adapters.
  3. `HubExecutor.execute` signature matches `HubExecuteRequest/Result` (Domain §6.2).
- **Tests:** Type-only compile test; a port file importing an adapter fails lint.
- **Risks:** Leaking domain logic into a port. Guardrail: ports are pure interfaces; review rejects any function body.

### P0-T3 — Deterministic Clock + IdGenerator mock adapters
- **Objective:** Provide seedable Clock and counter IdGenerator so expiry sweeps and diffs are reproducible (`MOCK_RUNTIME_PLAN.md` §3).
- **Files to create:** `lib/adapters/mock/clock.mock.ts`, `lib/adapters/mock/id-generator.mock.ts`, `lib/adapters/mock/__tests__/clock.spec.ts`.
- **Files to modify:** —
- **Acceptance criteria:**
  1. `Clock.now()` is controllable; advancing it triggers later sweep logic deterministically.
  2. `IdGenerator.newId()` is deterministic under a fixed seed.
- **Tests:** Advancing the mock clock past 72h / 7d thresholds yields the expected boolean from a sample predicate.
- **Risks:** Real `Date.now()` creeping into services. Guardrail: lint-ban `Date.now()` outside the Clock adapter.

### P0-T4 — Composition root per runtime
- **Objective:** One composition root per runtime (web app, functions, tests) — the only place adapters are named (System-First §4.3).
- **Files to create:** `lib/composition/root.ts` (factory taking an adapter family), `lib/composition/family.mock.ts`, `lib/composition/family.types.ts`, `lib/composition/__tests__/root.spec.ts`.
- **Files to modify:** —
- **Acceptance criteria:**
  1. A single `buildContainer(family)` returns all services wired against ports.
  2. Switching families is a one-line change; no service file references a family.
  3. No feature flag in the root alters governance — flags only select adapters/placeholders.
- **Tests:** Building with the mock family resolves every port; a flag toggle never changes a gate decision.
- **Risks:** Service-locator sprawl. Guardrail: services receive dependencies by constructor injection only.

---

# PHASE 1 — Domain Models & Status Machines

**Phase objective:** Encode the single source of truth: every entity, every status machine, and cross-entity validators V1–V9 (`DOMAIN_MODELS.md`).

### P1-T1 — Core primitives & BaseDoc
- **Objective:** `Locale`, `LocalizedText`, `RiskLevel`, `RoleKey`, `BaseDoc` + base validation (Domain §1).
- **Files to create:** `/types/core.ts`, `/types/__tests__/core.spec.ts`.
- **Acceptance criteria:** `createdAt ≤ updatedAt`; `createdBy` non-empty; client-owned entities require non-empty `clientId` (V1).
- **Tests:** zod rejects `updatedAt < createdAt`; rejects empty `createdBy`.
- **Risks:** Timestamp type drift. Guardrail: epoch-ms numbers everywhere (converters map to Firestore `Timestamp` later).

### P1-T2 — Identity & org entities
- **Objective:** `User`, `Role`, `Department` (Domain §3) with the 12 seeded `RoleKey`s and the `clientId ⇔ roleKey==='client'` rule.
- **Files to create:** `/types/user.ts`, `/types/role.ts`, `/types/department.ts`, `/types/__tests__/identity.spec.ts`.
- **Acceptance criteria:** `clientId` present iff role `client`; 12 system roles immutable in `key`/`isSystem`.
- **Tests:** A client user without `clientId` fails; a non-client user with `clientId` fails.
- **Risks:** Permission keys diverging from RBAC. Guardrail: permission keys validated against the matrix in P3.

### P1-T3 — Client / Project / Task + Task status machine
- **Objective:** `Client`, `Project`, `Task` (Domain §4) and the single §10 transition map in `/types`.
- **Files to create:** `/types/client.ts`, `/types/project.ts`, `/types/task.ts`, `/types/status-machines/task.ts`, `/types/__tests__/task-machine.spec.ts`.
- **Acceptance criteria:**
  1. `riskLevel`, `requiresApproval`, `approvalId`, `qa` are typed server-only (annotated; enforced in P2).
  2. `ready` requires all `dependencies` `done`; `cancelled` Owner/Admin/Manager only; exactly one of `assignedAgentId` xor `assignedUserId`.
  3. The transition map is imported by UI, services, and rules-tests — defined once (V6).
- **Tests:** Every legal edge accepted; every illegal edge returns `INVALID_TRANSITION`.
- **Risks:** Duplicate transition maps. Guardrail: one exported map; tests import it.

### P1-T4 — Agent workforce entities + Run/Approval machines
- **Objective:** `AgentProfile`, `AgentRun` (+ `RunStep`, RunStatus machine), `Approval` (+ status machine) (Domain §5).
- **Files to create:** `/types/agent-profile.ts`, `/types/agent-run.ts`, `/types/approval.ts`, `/types/status-machines/run.ts`, `/types/status-machines/approval.ts`, `/types/__tests__/run-approval-machines.spec.ts`.
- **Acceptance criteria:**
  1. `forbiddenActions` always includes the critical set; allowed∩forbidden flagged (forbidden wins, V5).
  2. `costLimits` all > 0 and `perRunUsd ≤ dailyUsd ≤ monthlyUsd`.
  3. `blocked_manual_only` is terminal; approval `requiredRole` derived from `riskLevel`.
- **Tests:** Run machine rejects `running → approved`; approval rejects direct `pending → expired` outside sweeper edge.
- **Risks:** Critical actions slipping into `allowedActions`. Guardrail: schema-level refinement plus P5 classifier floor.

### P1-T5 — Vault, connectors, Hub request/result
- **Objective:** `VaultEntry` (+ usage/projection notes), `Connector`/`ApiConnection`/`McpServer`/`Integration`, `HubExecuteRequest/Result` (Domain §6).
- **Files to create:** `/types/vault.ts`, `/types/connectors.ts`, `/types/hub.ts`, `/types/__tests__/vault-connectors.spec.ts`.
- **Acceptance criteria:**
  1. `secretRef` must match the SecretStore naming scheme and must never be a plausible raw credential (leak-test refinement).
  2. Catalog union is the only action-key universe (V2); critical keys have no executor (typed `hasExecutor: false`).
- **Tests:** A `secretRef` that looks like a raw key fails validation; an unknown action key resolves to `high` via the catalog default.
- **Risks:** Secret value sneaking into the type. Guardrail: `VaultEntry` has no value field by construction.

### P1-T6 — Agent import family + Memory/Prompt/SOP/QA/Report/Audit/Billing/Settings
- **Objective:** `AgentImport`, `AgentProfileDraft`, `ValidationIssue`, `AgentRiskReport`, version/diff types (Domain §7); `Memory`, `Prompt`, `Sop`, `QaReview`, `Report`, `Notification`, `AuditLog`, `Billing`, `Settings` (Domain §8).
- **Files to create:** `/types/agent-import.ts`, `/types/memory.ts`, `/types/prompt-sop.ts`, `/types/qa.ts`, `/types/report.ts`, `/types/observability.ts` (Notification/AuditLog/Billing/Settings), `/types/status-machines/agent-import.ts`, `/types/__tests__/import-family.spec.ts`.
- **Acceptance criteria:**
  1. `rawMarkdown`/`systemPrompt`/`developerInstructions` typed as internal-only (V9 — projected out later).
  2. AuditLog has no update/delete affordance in its type usage (create-only intent).
  3. Import status machine matches §37.1.
- **Tests:** Import machine rejects `uploaded → active`; version snapshot type is append-only by usage.
- **Risks:** Internal fields leaking into client-readable projections. Guardrail: a shared `InternalOnly<T>` marker + P9 projection tests.

### P1-T7 — Cross-entity validators V1–V9
- **Objective:** Encode the system-wide rules (Domain §9) as reusable refinements/helpers.
- **Files to create:** `/types/validators/cross-entity.ts`, `/types/__tests__/cross-entity.spec.ts`.
- **Acceptance criteria:** V1 (clientId), V3 (server-recompute risk), V4 (unknown→high), V5 (forbidden-first), V6 (legal transitions), V7 (append-only versions), V8 (no hard delete), V9 (internal-only fields) each have a helper and a test.
- **Tests:** One test per validator (9 minimum), each asserting the failure case.
- **Risks:** Validators duplicated in services. Guardrail: services import these helpers; no re-implementation.

---

# PHASE 2 — Repository Contracts + Mock Adapters

**Phase objective:** Implement every `*Repository` interface and an in-memory adapter family that enforces tenancy, immutability, and server-only fields **now**, so tests are backend-independent (`REPOSITORY_CONTRACTS.md`; `MOCK_RUNTIME_PLAN.md` §3).

### P2-T1 — Repository conventions & base
- **Objective:** `ActorContext`, `QueryPage`, `ListOptions`, `RepoError`, base `Repository<T>` (REPOSITORY §1).
- **Files to create:** `lib/repositories/types.ts`, `lib/repositories/base.repository.ts` (interface), `lib/adapters/mock/repositories/base.mock.ts`, `lib/adapters/mock/repositories/__tests__/base.spec.ts`.
- **Acceptance criteria:**
  1. No `delete` method exists anywhere; `archive` sets `archivedAt` (V8).
  2. `createdAt`/`updatedAt`/`createdBy` repository-managed; every `list` requires `limit`.
  3. All writes zod-validate before persisting.
- **Tests:** Calling any `update` with a managed timestamp is ignored/overwritten; unbounded list rejected.
- **Risks:** Mock diverging from Firestore query semantics. Guardrail: implement the §1.4 composite shapes with identical ordering.

### P2-T2 — Identity/org + client/project/task repositories
- **Objective:** `UserRepository`, `RoleRepository`, `DepartmentRepository`, `ClientRepository`, `ProjectRepository`, `TaskRepository` with tenancy + server-only `setServerFields` (REPOSITORY §2–§3).
- **Files to create:** interfaces in `lib/repositories/*.ts` and mock impls in `lib/adapters/mock/repositories/*.mock.ts` for each; `__tests__/tenancy.spec.ts`.
- **Acceptance criteria:**
  1. `roleKey` patches from non-server ctx rejected (`SERVER_ONLY_FIELD`).
  2. `task.setServerFields` requires `ctx.isServer`.
  3. Client ctx reading another client’s docs fails closed everywhere (B5).
  4. `task.transition` validates against the single §10 map; `ready` requires deps `done`.
- **Tests:** Cross-client read denial; server-only field denial; illegal task transition rejected.
- **Risks:** Safe-field projection missing for client reads. Guardrail: client reads pass through an allow-list projector.

### P2-T3 — Agent workforce + approval repositories
- **Objective:** `AgentRepository`, `AgentRunRepository` (client-❌ on every method; `appendStep` spill), `ApprovalRepository` (`decide()`/`expire` only; direct status patch rejected) (REPOSITORY §4).
- **Files to create:** interfaces + mock impls + `__tests__/runs-approvals.spec.ts`.
- **Acceptance criteria:**
  1. Any `roleKey==='client'` ctx → `FORBIDDEN` on every `AgentRunRepository` method (B6).
  2. `appendStep` spills to a steps subcollection past a configured cap; `listSteps` reads both layouts.
  3. `approval.status` writable only via `decide()`/`expire`; `update()` patch → `SERVER_ONLY_FIELD` (B4).
- **Tests:** Client→run denial; approval direct-status patch rejected; step spill readable through `listSteps`.
- **Risks:** Run-step doc bloat. Guardrail: spill threshold configurable and tested.

### P2-T4 — Vault, registry, integration, catalog reader repositories
- **Objective:** `VaultRepository` (client-❌ every method; `secretRef` server-only; usage append), `VaultStatusRepository` (projection strips `secretRef`), `ApiConnectionRepository`, `McpServerRepository`, `IntegrationRepository`, `ActionCatalogReader` (REPOSITORY §5).
- **Files to create:** interfaces + mock impls + `__tests__/vault-registry.spec.ts`.
- **Acceptance criteria:**
  1. Client role → `FORBIDDEN` on every `VaultRepository` method; clients read only `vaultStatus`.
  2. `ActionCatalogReader.hasExecutor(criticalKey)` is structurally `false`; `getRisk(unknown)` undefined → caller treats as `high`.
  3. `setStatus` server-only; `recordUsage` append-only.
- **Tests:** Client→vault denial; `vaultStatus` contains no `secretRef`; critical key has no executor.
- **Risks:** Projection drift exposing `secretRef`. Guardrail: projection built from an allow-list, not by stripping.

### P2-T5 — Intelligence/observability repositories + atomicity + conformance suite
- **Objective:** `MemoryRepository` (structural tenancy), `PromptRepository`, `SopRepository`, `QaReviewRepository` (`countReworkCycles`), `ReportRepository`, `NotificationRepository`, `AuditLogRepository` (create-only), `BillingRepository`, `SettingsRepository`; plus the atomicity guarantees (REPOSITORY §8) and the shared conformance suite (REPOSITORY §9).
- **Files to create:** interfaces + mock impls; `lib/adapters/mock/repositories/__tests__/conformance.suite.ts` (parametrized over an adapter family); `__tests__/atomicity.spec.ts`.
- **Acceptance criteria:**
  1. `AuditLogRepository` has no update/archive/delete; mock throws on attempts (B9).
  2. Memory cross-client scope pair fails closed (leak test target).
  3. The five §8 multi-write operations are all-or-nothing; mid-failure leaves no partial state.
  4. The conformance suite is written against the **port**, runnable against any family.
- **Tests:** Audit immutability; memory leak fail-closed; atomicity rollback; full CRUD+pagination per repo.
- **Risks:** Partial writes under mock. Guardrail: a transaction shim that buffers and commits or discards.

---

# PHASE 3 — RBAC & Identity

**Phase objective:** Single matrix source + `can()`, AuthService, and fixture identities driving L1–L3 (`RBAC_MATRIX.md`; `SERVICE_CONTRACTS.md` §2).

### P3-T1 — `matrix.ts` + `can()` + scope resolution
- **Objective:** `PERMISSIONS: Record<RoleKey, string[]>` and `can(user, perm, resource?)` implementing §3 exactly incl. 🔒 scope (RBAC §2–§3).
- **Files to create:** `lib/rbac/matrix.ts`, `lib/rbac/can.ts`, `lib/rbac/__tests__/matrix.spec.ts`.
- **Acceptance criteria:**
  1. Every cell of the §3 table resolves correctly (pure, deterministic).
  2. 🔒 resolves: client→`clientId` match, staff→team membership/AM, agent→self-owned.
  3. `requiredRoleFor(riskLevel)`: medium→manager, high→owner, critical→blocked.
- **Tests:** Full role×permission table (every cell); 🔒 scope cases.
- **Risks:** Matrix divergence from later Firestore rules. Guardrail: matrix is the single source mirrored into rules in P11; parity tests there.

### P3-T2 — AuthService + IdentityProvider fixtures
- **Objective:** `AuthService` (invite/accept/changeRole/mint/verify) and fixture sessions, one per role column (`SERVICE_CONTRACTS.md` §2.1; `MOCK_RUNTIME_PLAN.md` §3).
- **Files to create:** `lib/services/auth.service.ts`, `lib/adapters/mock/identity-provider.mock.ts`, `lib/fixtures/sessions.ts`, `lib/services/__tests__/auth.spec.ts`.
- **Acceptance criteria:**
  1. Invite/changeRole are Owner/Admin only; role changes only via this service (claims re-issue + forced refresh).
  2. `clientId` claim set iff role `client`; ≥2 distinct client sessions for cross-client tests.
  3. Audit: `user.invite`, `user.accept_invite`, `user.role_change`.
- **Tests:** Non-admin invite denied; role change re-issues claims; client claim invariant.
- **Risks:** Generic update mutating `roleKey`. Guardrail: repository rejects `roleKey` patch from non-server ctx (already in P2-T2).

### P3-T3 — L1 middleware route-area guards
- **Objective:** Route-area guards (admin / agent-ops / portal) from session claims (RBAC §7 L1).
- **Files to create:** `app/middleware.ts` (or framework equivalent), `lib/rbac/route-areas.ts`, `__tests__/route-guards.spec.ts`.
- **Acceptance criteria:** A client session cannot reach admin/agent-ops areas; an internal session cannot reach portal-only client surfaces it isn’t scoped to.
- **Tests:** Area access matrix per role.
- **Risks:** Guard as the only check. Guardrail: L1 is defense-in-depth; L2 `can()` and L3 repo denials still run.

---

# PHASE 4 — Audit & Notification Backbone

**Phase objective:** Make the audit trail and notifications first-class so every later mutation is covered (`SERVICE_CONTRACTS.md` §2.3, §7; `SYSTEM_FIRST_ARCHITECTURE.md` §6).

### P4-T1 — AuditService (single write path, scrubbing, immutability)
- **Objective:** `AuditService.write` wrapping `auditWrite`; summaries only; scrubs secrets/prompt bodies/raw markdown; audit failure fails the mutation.
- **Files to create:** `lib/services/audit.service.ts`, `lib/audit/scrub.ts`, `lib/services/__tests__/audit.spec.ts`.
- **Acceptance criteria:**
  1. Entry shape exactly per Domain §8.5 / SYSTEM_FIRST §6.2.
  2. `before`/`after` never contain secret values, `secretRef` content, prompts, or raw markdown.
  3. Create-only; no update/delete; read access Owner/Admin full, Manager/Finance read-only, client/agent never.
- **Tests:** Scrub test (secret/prompt redacted); immutability; read-access matrix.
- **Risks:** Silent audit drop. Guardrail: audit write failure throws into the mutation (atomic with §8 ops).

### P4-T2 — NotificationService/Sink + mandatory event set
- **Objective:** `NotificationService.send/markRead`; mock `NotificationSink`; assert the W18 mandatory set.
- **Files to create:** `lib/services/notification.service.ts`, `lib/adapters/mock/notification-sink.mock.ts`, `lib/services/__tests__/notification.spec.ts`.
- **Acceptance criteria:**
  1. `userId == uid` read scoping; mark-read by owner only; create server-only.
  2. Mandatory types present: `approval_pending`, `run_failed`, `qa_failed`, `report_ready`, `access_expiring`, critical-block, vault `requested`, import outcomes (W18).
- **Tests:** Read scoping; each mandatory notification asserted by its emitting flow (wired in later phases).
- **Risks:** Notifications as afterthoughts. Guardrail: each workflow ticket lists its required notification.

---

# PHASE 5 — Governance Core

**Phase objective:** The gate — catalog, risk classifier, permission check, approval engine — server-authoritative, before any LLM spend (`APPROVAL_AND_RISK_CONTRACTS.md`; `SERVICE_CONTRACTS.md` §4).

### P5-T1 — ActionCatalogReader + ACTION_RISK seeding
- **Objective:** Deterministic in-process catalog over seeded registries; `ACTION_RISK` from catalog + `settings.approvalDefaults` overrides (MCP §4; APPROVAL §1).
- **Files to create:** `lib/actions/catalog.ts`, `functions/src/lib/risk.ts` (or `lib/governance/risk-map.ts` for mock-in-process), `lib/governance/__tests__/catalog.spec.ts`.
- **Acceptance criteria:** Single universe of keys; `getRisk(unknown)` → undefined → caller `high`; `hasExecutor(critical)` false.
- **Tests:** Catalog-as-universe; critical-no-executor.
- **Risks:** Risk authority leaking to stored values. Guardrail: catalog seeds risk; server recomputes (V3).

### P5-T2 — RiskClassificationService
- **Objective:** `classifyAction`/`classifyTask`/`classifyAgent` with unknown→high and category floors (vault/billing/ownership ⇒ critical) (APPROVAL §1; SERVICE §4.1).
- **Files to create:** `lib/services/risk-classification.service.ts`, `lib/services/__tests__/risk.spec.ts`.
- **Acceptance criteria:**
  1. `classifyTask = max(per-action)`; `requiresApproval = riskLevel ≥ medium`.
  2. `classifyAgent` applies per-agent floors (`approvalRequiredActions` ⇒ ≥ medium) and category floors ⇒ critical.
  3. Run-time recompute differing from stored value is audit-logged (APPROVAL §9.6).
- **Tests:** Every matrix row + unknown→high + floors; recompute-mismatch audit.
- **Risks:** Trusting stored risk. Guardrail: classifier recomputes at run time (V3).

### P5-T3 — PermissionCheckService (forbidden-first, pre-LLM)
- **Objective:** 7-step `checkRun` in order, forbidden checked first (APPROVAL §2; SERVICE §4.2).
- **Files to create:** `lib/services/permission-check.service.ts`, `lib/services/__tests__/permission-check.spec.ts`.
- **Acceptance criteria:** Coded reasons `forbidden_action | action_not_allowed | tool_not_granted | tool_not_enabled | cost_cap | agent_not_active | missing_access`; fails before any LLM spend; denied attempt audited; manager notified; no approval created on failure.
- **Tests:** An action in both allowed and forbidden is blocked (forbidden wins); each reason code path.
- **Risks:** Ordering bug letting allowed override forbidden. Guardrail: explicit forbidden-first step with a dedicated test.

### P5-T4 — ApprovalService + lifecycle + escalation + sweeper
- **Objective:** `request`/`decide`/`rework`/`sweepExpired`; routing low→auto, medium→manager, high→owner, critical→never-decidable; 72h expiry; rework bound (APPROVAL §3–§7; SERVICE §4.3).
- **Files to create:** `lib/services/approval.service.ts`, `lib/governance/escalation.ts`, `lib/services/__tests__/approval.spec.ts`.
- **Acceptance criteria:**
  1. Low auto-approved with `decider 'system'` + full audit trail.
  2. Server-side role verification at decision time (never UI-only); Account Manager cannot decide; high → Owner only (Admin via settings flag).
  3. Critical never creates a decidable approval → caller routes run `blocked_manual_only` + Owner notified.
  4. Rejection requires `reason`; `conditions` injected into resumed run; `decide()` sole writer of `status`; expiry → run `failed: approval_expired`.
- **Tests:** Routing per row; AM-cannot-decide; auto-approval still audited; rejection-without-reason rejected; expiry sweep; direct status write rejected.
- **Risks:** Forged approval causing execution. Guardrail: critical has no executor (P6); approval rights orthogonal to vault resolve.

---

# PHASE 6 — Vault + Hub (the single door)

**Phase objective:** Secrets never in the datastore; one execution door; critical structurally unexecutable; double-binding; enablement dependency (`ACCESS_VAULT_CONTRACTS.md`; `MCP_API_CONTRACTS.md`).

### P6-T1 — SecretStore mock + VaultService
- **Objective:** In-memory `SecretStore` behind `FIREBASE_EMULATORS`; `VaultService.submitSecret/requestAccess/revoke/setStatus/resolveForRun/sweepExpiring` (ACCESS_VAULT §3–§7; SERVICE §5.4).
- **Files to create:** `lib/adapters/mock/secret-store.mock.ts`, `lib/services/vault.service.ts`, `lib/services/__tests__/vault.spec.ts`.
- **Acceptance criteria:**
  1. `submitSecret`: value → SecretStore only; vault doc gets `secretRef`; value never echoed/logged/persisted elsewhere.
  2. `resolveForRun` callable **only** from Hub executor context; verifies `status==='active'`, `agentId ∈ allowedAgentIds`, `actionKey ∈ allowedActions`; else `FORBIDDEN`.
  3. `revoke` immediate incl. in-flight; secret destroy is a separate explicit admin step; `setStatus` server-only.
  4. `sweepExpiring` transitions expired entries and fires `access_expiring` 7 days prior.
- **Tests:** Resolve-outside-Hub `FORBIDDEN`; each missing-condition denies; revoked blocks in-flight; expiry sweep + notification; leak test (no value in export/logs/fixtures/steps/responses).
- **Risks:** Secret leaking via error payload. Guardrail: error taxonomy forbids secret content; scrub in AuditService.

### P6-T2 — Connector model, ConnectorExecutor, mock connector, catalogs
- **Objective:** `ConnectorActionSpec`/`ConnectorExecutor`; register real connectors as `placeholder` (full catalog, executor → `NOT_IMPLEMENTED`) + one `mock` connector `enabled` (MCP §3; MOCK §4).
- **Files to create:** `lib/hub/connector.ts` (interfaces), `lib/hub/connectors/mock.connector.ts`, `lib/hub/connectors/placeholders/*.ts`, `lib/hub/registry.ts`, `lib/hub/__tests__/connectors.spec.ts`.
- **Acceptance criteria:**
  1. Each connector registers an executor for **every non-critical** action; critical keys declared in catalog but **no executor** anywhere — not even on `mock` (B3).
  2. Mock connector validates params, requires a vault-resolved credential for credentialed actions, returns scripted `{ok,data}`, honors idempotency.
  3. Catalog union is the only action-key universe.
- **Tests:** Placeholder returns `NOT_IMPLEMENTED`; mock executes scripted; no critical executor exists.
- **Risks:** Adding a critical executor “for completeness.” Guardrail: a test asserts `hasExecutor(criticalKey)===false` across the whole registry.

### P6-T3 — HubExecutionService (per-call sub-sequence) + enablement dependency
- **Objective:** `HubExecutionService.execute/testConnection/toggle` running the 7-step sub-sequence in exact order (MCP §5–§9; ACCESS_VAULT §4, §8; WORKFLOW W5 Hub sub-sequence).
- **Files to create:** `functions/src/hub/execute-hub-action.ts` (mock-host wrapper now), `lib/services/hub-execution.service.ts`, `lib/services/__tests__/hub.spec.ts`.
- **Acceptance criteria:**
  1. Order: connector status → integration enabled for clientId → critical `hasExecutor` throw (`RISK_BLOCKED`) **before** any secret touch → vault resolve (double-binding) → param schema validate → execute (reads retry max 3 backoff; writes need idempotency key; rate limits) → run step + audit + vault usage append (every call).
  2. `execute` reachable only from server/Function context; sole caller into `resolveForRun`.
  3. `toggle` Owner/Admin, audit-logged; `disable` causes immediate refusal incl. in-flight; `enabled` requires active vault entry + passing `testConnection`.
  4. `loggedAuditId` always populated.
- **Tests:** Single-door (no external fetch off-seam); critical forge throws; double-binding denials; param-validation failure; enablement dependency; disable/revoke immediate refusal; audit/usage coverage per call.
- **Risks:** Ordering regression (resolving secret before the critical check). Guardrail: a step-order assertion test that spies on call sequence.

---

# PHASE 7 — Runtime Pipeline (W5)

**Phase objective:** Turn an authorized task into a governed run end-to-end on mock, with all failure paths (`WORKFLOW_CONTRACTS.md` W5; `SERVICE_CONTRACTS.md` §5; `MOCK_RUNTIME_PLAN.md` §5, §7).

### P7-T1 — Scripted LlmProvider + CostService
- **Objective:** Deterministic LLM emitting fixed tool-call sequences for `run.toolBindings` only; `CostService.meterStep/rollupDaily` with caps (MOCK §5; SERVICE §7; WORKFLOW W15).
- **Files to create:** `lib/adapters/mock/llm-provider.mock.ts`, `lib/llm/scripts/*.ts`, `lib/services/cost.service.ts`, `lib/services/__tests__/cost.spec.ts`.
- **Acceptance criteria:**
  1. LLM receives tool definitions only for bindings; **no credentials**.
  2. `meterStep` returns within/breached(`perRun|daily|monthly|globalDaily`); breach aborts the run mid-loop.
  3. `rollupDaily` builds billing + enforces next-day caps.
- **Tests:** Cap breach mid-run → `failed: cost_cap`; exhausted caps reject new runs pre-LLM (via PermissionCheck).
- **Risks:** Cost numbers not feeding the meter. Guardrail: scripted steps carry `usd` that the meter consumes.

### P7-T2 — ContextBuilderService + MemoryService
- **Objective:** Assemble system prompt + SOPs + scoped memory (structurally filtered by `clientId`) + brief + approval conditions; `MemoryService.readForRun/writeLearning/runLearningLoop` (SERVICE §5.2, §5.6; WORKFLOW W9).
- **Files to create:** `lib/services/context-builder.service.ts`, `lib/services/memory.service.ts`, `lib/services/__tests__/context-memory.spec.ts`.
- **Acceptance criteria:**
  1. Memory reads resolve scope pairs from `agent.memoryAccess`; `clientScoped` restricts to the run’s `clientId`; cross-client fails closed.
  2. Company memory never surfaces verbatim in client-facing output.
  3. Context manifest stored on `run.context` for reproducibility.
- **Tests:** Cross-client memory fail-closed; write blocked when `memoryAccess` lacks write on scope.
- **Risks:** Leaking company memory to client output. Guardrail: sanitizer in P9 + memory-scope check here.

### P7-T3 — AgentRunnerService + RunOrchestrationService (full W5)
- **Objective:** Orchestrate pending → permission → risk → approval(park) → context → execution loop → result → QA → hooks; runner binds tools to the Hub door only (SERVICE §5.1–§5.2; WORKFLOW W5).
- **Files to create:** `lib/services/agent-runner.service.ts`, `lib/services/run-orchestration.service.ts`, `lib/services/__tests__/run-pipeline.spec.ts`.
- **Acceptance criteria:**
  1. Pipeline order fixed and unskippable; no path reaches the Hub without a decided/auto-approved approval.
  2. critical→`blocked_manual_only` (Owner notified, terminal); medium/high park `awaiting_approval`; `onApprovalDecided` resumes/rejects.
  3. Every model tool call routes through `HubExecutionService`; model never receives credentials/endpoints.
  4. `getMediatedRun` strips internals for non-admin; client role never reads runs.
- **Tests:** Happy path task→done; forbidden-action blocked pre-LLM; critical→blocked_manual_only; missing-access pause + stub; revoked-in-flight abort; QA fail/rework loop.
- **Risks:** Skippable gate via a shortcut. Guardrail: an order-assertion test; no Hub call without an approval id on the run.

### P7-T4 — QaService + rework bound
- **Objective:** `open`/`submitVerdict`; pass→done+hooks, fail→failed+notify+error append, rework→task rework (max 3 cycles → human escalation) (SERVICE §5.5; WORKFLOW W7/W8).
- **Files to create:** `lib/services/qa.service.ts`, `lib/services/__tests__/qa.spec.ts`.
- **Acceptance criteria:** Checks `policy|brand|data|quality` recorded; high-risk outputs require human reviewer; 3-cycle bound via `countReworkCycles` then `REWORK_LIMIT` escalation; verdicts feed `agents.performance`.
- **Tests:** Rework new approval references original; 4th cycle escalates; QA fail notifies manager + appends error.
- **Risks:** Unbounded rework. Guardrail: `countReworkCycles` checked before spawning a revision run.

---

# PHASE 8 — Agent Markdown Import (W11/W12)

**Phase objective:** Uploaded `.md` is a request, not a grant — parsed, 12-rule validated, risk-classified, mapped (capped to catalogs), Owner/Admin-approved, then activated; no shortcut, no auto-activation (`AGENT_MARKDOWN_STANDARD.md`; `SERVICE_CONTRACTS.md` §6; `WORKFLOW_CONTRACTS.md` W11/W12).

### P8-T1 — Upload + parser + extractor
- **Objective:** `registerUpload`/`parse`/`extract` — heading-keyed sections, list-aware, fenced blocks verbatim, unknown → notes+warning, unparseable → `validation_failed`; zod-validated `AgentProfileDraft` (AGENT_MD §1–§4; SERVICE §6).
- **Files to create:** `lib/agent-import/parse.ts`, `lib/agent-import/extract.ts`, `lib/services/agent-import.service.ts` (upload/parse/extract methods), `lib/services/__tests__/import-parse.spec.ts`.
- **Acceptance criteria:** Owner/Admin only; `.md` only; ≤ 1 MB; FileStore path `agent-imports/{importId}/source.md`; `rawMarkdown`/`systemPrompt`/`developerInstructions` internal-only; status `uploaded → parsed`.
- **Tests:** Unparseable → `validation_failed`; unknown headings land in `notes`; the §12 minimal example parses cleanly.
- **Risks:** Internal bodies leaking. Guardrail: projection tests in P8-T6 + repo denials from P2.

### P8-T2 — 12-rule ValidationEngine
- **Objective:** `validateAgentProfile` running exactly the 12 rules; any error ⇒ `validation_failed` + full report (AGENT_MD §6).
- **Files to create:** `lib/agent-import/validate.ts`, `lib/agent-import/rules/*.ts` (one per rule with a fixture), `lib/services/__tests__/import-validate.spec.ts`.
- **Acceptance criteria:** Each rule emits the correct `ValidationIssue.code`/severity; rule 4 auto-suggests critical→forbidden; rule 5 forbidden-wins; rule 6 risk≥medium must be in approval list; rule 12 escalation required for high-risk.
- **Tests:** One fixture test per rule (12 minimum); warnings allow progression with required acknowledgement.
- **Risks:** Rule drift. Guardrail: rule codes enumerated in the type; test asserts the closed set.

### P8-T3 — Risk classification of import
- **Objective:** `classifyRisk` — `agentRiskLevel = max(allowed)` + category floors; perActionRisks/reasons/classifierVersion (AGENT_MD §7; SERVICE §6).
- **Files to create:** `lib/agent-import/classify.ts`, `lib/services/__tests__/import-risk.spec.ts`.
- **Acceptance criteria:** Low/Medium → Admin may activate; High → Owner-only (Admin via flag); Critical → activation refused entirely.
- **Tests:** Vault/billing/ownership capability ⇒ critical ⇒ refused; high ⇒ Owner-only.
- **Risks:** Critical agent slipping to activation. Guardrail: `activate` refuses critical with a dedicated test.

### P8-T4 — Mappers (permission/tool/memory/approval-floor/prompt/SOP/cost/department)
- **Objective:** `mapToProfile` producing an editable draft profile; mappers are the cap — edits can only narrow/re-map within catalogs (AGENT_MD §8; SERVICE §6).
- **Files to create:** `lib/agent-import/mappers/*.ts`, `lib/services/__tests__/import-map.spec.ts`.
- **Acceptance criteria:** Permission Mapper intersects with catalog and strips critical→forbidden; Tool Mapper intersects with registered connectors (unknown=error); Memory Mapper applies least privilege + `clientScoped`; approval-required ⇒ per-agent ≥ medium floor; prompt → `prompts` doc; cost defaults from `settings.costCaps`.
- **Tests:** Requested action outside catalog is never granted; edit cannot add an out-of-catalog action/tool.
- **Risks:** Owner edit escaping the cap. Guardrail: post-edit re-validation against the catalog.

### P8-T5 — Activation, versioning, rollback
- **Objective:** `comment`/`approve`/`reject`/`activate`/`rollback`; activation only after an approved `agentActivationApprovals` doc; atomic version swap; permission expansions flagged red (AGENT_MD §9; WORKFLOW W12; REPOSITORY §6, §8).
- **Files to create:** `lib/agent-import/activate.ts`, `lib/services/__tests__/import-activate.spec.ts`.
- **Acceptance criteria:**
  1. No code path from `agentImports` to an active `agents` doc skips validation → QA → approval (shortcut-attempt test).
  2. Activation impossible without an approved decision doc; never auto-approved; high-risk Owner-only; critical refused.
  3. Re-upload computes diffs; permission expansions require explicit Owner confirmation; atomic swap; previous `supersededAt` (never deleted); active version never mutated before approval.
  4. Rollback re-activates a prior snapshot **through** the approval flow, never a direct write.
  5. Task-assignment validator refuses any `assignedAgentId` whose backing import/profile is not `active`.
- **Tests:** Shortcut attempt fails; activation without approval fails; critical refused; re-upload diff + expansion gate; rollback via approval; non-active-agent assignment refused.
- **Risks:** Direct write to live agent. Guardrail: status transitions Functions-only; atomicity from REPOSITORY §8.

### P8-T6 — Import permissions & projection enforcement
- **Objective:** Enforce §37.7 actor permissions and project out internal bodies for Manager/client/agent surfaces (AGENT_MD §10; RBAC §5; REPOSITORY §6).
- **Files to create:** `lib/agent-import/projection.ts`, `lib/services/__tests__/import-permissions.spec.ts`.
- **Acceptance criteria:** Owner full; Admin all except high-risk activation; Manager view+comment with bodies projected OUT; client/agent ❌ everything; runtime never exposes import endpoints as tools.
- **Tests:** Manager read contains no `rawMarkdown`/`systemPrompt`/`developerInstructions`; client/agent denied on every method.
- **Risks:** Prompt body leaking to Manager. Guardrail: allow-list projection; V9 test.

---

# PHASE 9 — Reporting, Scheduling, Portal Projections

**Phase objective:** Client-safe outputs and time-driven governance (`WORKFLOW_CONTRACTS.md` W10/W14/W16; `SERVICE_CONTRACTS.md` §7; `ACCESS_VAULT_CONTRACTS.md` §7).

### P9-T1 — ReportSanitizer (allow-list) + ReportService
- **Objective:** Allow-list serialization producing provably zero internal fields; `generate`/`publishToPortal`/`download` (SERVICE §7; WORKFLOW W10; DOMAIN §8.4).
- **Files to create:** `lib/reports/sanitizer.ts`, `lib/services/report.service.ts`, `lib/services/__tests__/report.spec.ts`.
- **Acceptance criteria:** Client-audience payloads contain no costs/run logs/agent internals/prompts/company memory; portal visibility requires `audience==='client' && publishedToPortal && clientId == token.clientId`; publish audit-logged + `report_ready` notification.
- **Tests:** Structural test: sanitized output is an allow-listed shape (deny-list never used); internal field injected upstream is absent downstream.
- **Risks:** Deny-list regressions leaking new fields. Guardrail: allow-list by construction; test fails on any unknown key.

### P9-T2 — SchedulerService sweeps + vaultStatus projection sync
- **Objective:** `hourly` (approval expiry → parked runs failed; vault expiry; expiry notifications) and `daily` (reports, perf rollups, cost rollups + next-day caps, learning loop, queue sweep); keep `vaultStatus` synced server-side (SERVICE §7; WORKFLOW W16; ACCESS_VAULT §7, §10).
- **Files to create:** `lib/services/scheduler.service.ts`, `lib/services/__tests__/scheduler.spec.ts`.
- **Acceptance criteria:** On a controllable clock, 72h approval and 7-day vault thresholds fire deterministically; every sweep mutation audit-logged; `vaultStatus` strips `secretRef` structurally on every entry change.
- **Tests:** Approval expiry → run `failed: approval_expired`; vault `access_expiring` 7 days prior; projection has no `secretRef`.
- **Risks:** Wall-clock dependence. Guardrail: sweeps read the Clock port only.

---

# PHASE 10 — Conformance & Workflow Test Suite

**Phase objective:** Lock the system with one backend-agnostic suite that will rerun unchanged against Firebase (`MOCK_RUNTIME_PLAN.md` §9; `REPOSITORY_CONTRACTS.md` §9; every doc’s Test Obligations).

### P10-T1 — Fixture seeding (12 roles, 8 depts, 28 agents, connectors, vault, settings)
- **Objective:** Seed the mock world per `MOCK_RUNTIME_PLAN.md` §6 and `AGENT_SPECIFICATIONS.md`.
- **Files to create:** `lib/fixtures/roles.ts`, `lib/fixtures/departments.ts`, `lib/fixtures/agents.ts`, `lib/fixtures/connectors.ts`, `lib/fixtures/integrations.ts`, `lib/fixtures/vault.ts`, `lib/fixtures/settings.ts`, `lib/fixtures/index.ts`.
- **Acceptance criteria:** 12 system roles; 8 departments D1–D8; 28 (or 29) agent profiles with the exact `allowedActions`/`forbiddenActions` (incl. critical set)/`toolAccess`/`memoryAccess`/`costLimits` from the roster; real connectors `placeholder`, `mock` enabled; ≥2 client sessions; at least one entry to revoke for the in-flight test.
- **Tests:** Fixture-load smoke test; every seeded agent passes its own profile validation.
- **Risks:** Fixture drift from spec. Guardrail: a test cross-checks fixtures against `AGENT_SPECIFICATIONS.md` tables.

### P10-T2 — Full workflow + boundary suite
- **Objective:** Implement the W20 workflow obligations and the per-doc boundary tests as one parametrized suite.
- **Files to create:** `tests/conformance/workflow.suite.ts`, `tests/conformance/boundaries.suite.ts`, `tests/conformance/leak.spec.ts`, `tests/conformance/forge.spec.ts`, `tests/conformance/run.mock.ts`.
- **Acceptance criteria:** Green on: happy path; rejection→rework→escalation; approval expiry; cost-cap abort + pre-LLM rejection; revoked-in-flight block; critical forge throw; import shortcut attempt; non-active-agent assignment refusal; cross-client memory/report fail-closed; audit-coverage on every mutation; secret-leak export-grep.
- **Tests:** This ticket **is** the suite.
- **Risks:** Suite coupled to the mock adapter. Guardrail: written against ports; family is a parameter.

---

# PHASE 11 — Firebase Adapter Family

**Phase objective:** Add Firebase as the second family behind the same ports — a composition-root change only — and prove parity (`FIREBASE_ADAPTER_COMPATIBILITY.md`).

### P11-T1 — Firestore repositories (typed converters + indexes)
- **Objective:** Implement every `*Repository` over Firestore with typed converters and the §1.4 composite indexes; step spill to subcollection (FIREBASE §3.1).
- **Files to create:** `lib/firebase/converters/*.ts`, `lib/firebase/repositories/*.ts`, `firestore.indexes.json`.
- **Files to modify:** `lib/composition/family.firebase.ts` (new family wiring).
- **Acceptance criteria:** Domain/service code unchanged; converters serialize `/types`, never redefine them; epoch-ms ↔ `Timestamp`.
- **Tests:** Rerun the P2 conformance suite against the Firestore adapter (emulator).
- **Risks:** Schema redefinition in converters. Guardrail: converters import zod types; no parallel schema.

### P11-T2 — Firestore/Storage rules (L4) from the matrix
- **Objective:** Generate rules from `lib/rbac/matrix.ts` via claims; default-deny; the Collection × Role plan (RBAC §6) is the rules spec (FIREBASE §4).
- **Files to create:** `firestore.rules`, `storage.rules`, `tests/rules/parity.spec.ts`, `tests/rules/default-deny.spec.ts`.
- **Acceptance criteria:** For every matrix cell and Collection × Role rule, L4 decision matches `can()` (L2) and repo denial (L3); `agentRuns`/`accessVault` client-❌; `approvals` direct status writes denied; `auditLogs`/versions immutable; imports Functions-only with internal bodies never leaving internal surfaces.
- **Tests:** Rules parity (L4=L2=L3); default-deny; tenant isolation; immutability; emulator-tested in CI.
- **Risks:** Rules diverging from `can()`. Guardrail: single matrix source mirrored; parity test is the gate.

### P11-T3 — Secret Manager, Auth, Storage, NotificationSink adapters
- **Objective:** Map `SecretStore`→Secret Manager (Hub SA `secretAccessor` only), `IdentityProvider`→Firebase Auth custom claims, `FileStore`→Storage, `NotificationSink`→`notifications` writes (FIREBASE §3.2, §3.4–§3.6).
- **Files to create:** `lib/firebase/secret-store.ts`, `lib/firebase/identity-provider.ts`, `lib/firebase/file-store.ts`, `lib/firebase/notification-sink.ts`.
- **Acceptance criteria:** `resolve` rejected outside Hub SA context; claims drive both `can()` and rules; Storage rules enforce `maxBytes`/`contentType` (agent-import `.md` ≤ 1 MB).
- **Tests:** Real-export secret-leak test; resolve-outside-Hub rejected; storage content-type/size enforced.
- **Risks:** Broad IAM. Guardrail: only the Hub SA holds `secretAccessor`.

### P11-T4 — `executeHubAction` Cloud Function + live executor swap path
- **Objective:** Make the `executeAction` seam the `executeHubAction` Function — the only secret-resolving executor; byte-for-byte the same sub-sequence; placeholders → live executors per connector, behind the unchanged interface; critical keys still register no executor anywhere (FIREBASE §3.3, §5 B3; §6).
- **Files to create:** `functions/src/hub/index.ts`, `functions/src/hub/connectors/*.ts` (live impls, added incrementally).
- **Files to modify:** `lib/composition/family.firebase.ts` (wire `HubExecutor` to the Function client).
- **Acceptance criteria:** Sub-sequence identical to P6-T3; connectors migrate independently by registering a live executor + satisfying enablement (active vault entry + passing `testConnection`); no domain change.
- **Tests:** Critical forge throws in the Function (no executor exists); a placeholder→live swap is not a domain change.
- **Risks:** Sub-sequence drift between mock and Function. Guardrail: both call a shared sequence module; one test suite covers both.

### P11-T5 — Migration proof: composition-only diff + suite rerun
- **Objective:** Flip the composition root and prove the swap is non-invasive (FIREBASE §6, §8).
- **Files to modify:** the three composition roots (web app, functions, tests) to select the Firebase family.
- **Acceptance criteria:**
  1. The migration commit touches only composition roots and `lib/firebase/*` / `functions/src/*`; **no** domain, service, or governance file.
  2. The entire backend-agnostic suite passes unchanged against the Firebase family.
  3. New L4 rules tests assert parity with L2/L3; no flag bypasses a gate during or after migration.
- **Tests:** Composition-only diff check (CI asserts no governed file changed); full suite rerun; parity suite.
- **Risks:** A “small fix” touching a service during migration. Guardrail: the composition-only diff check fails the PR.

---

## Appendix A — Boundary → Ticket Coverage Map

| Boundary | Primary tickets |
|---|---|
| B1 Secrets | P1-T5, P6-T1, P6-T3, P11-T3 |
| B2 Execution (single door) | P6-T2, P6-T3, P7-T3, P11-T4 |
| B3 Critical no-executor | P5-T1, P6-T2, P6-T3, P11-T4 |
| B4 Approval sole-writer | P2-T3, P5-T4, P11-T2 |
| B5 Tenant isolation | P2-T2, P3-T1, P7-T2, P11-T2 |
| B6 Internal-data | P2-T3, P8-T6, P9-T1, P11-T2 |
| B7 Untrusted import | P8-T1…T6 |
| B8 Cost | P5-T3, P7-T1, P9-T2 |
| B9 Immutability | P2-T5, P4-T1, P8-T5, P11-T2 |
| B10 Prompt-injection | P6-T3, P7-T2, P7-T3 |

## Appendix B — Validator → Ticket Coverage Map

V1 P1-T1/P2-T2 · V2 P1-T5/P5-T1 · V3 P5-T2 · V4 P5-T1/P5-T2 · V5 P1-T4/P5-T3 · V6 P1-T3/P1-T4/P1-T6 · V7 P2-T5/P8-T5 · V8 P2-T1 · V9 P1-T6/P8-T6/P9-T1.

## Appendix C — Per-Phase Exit Gate (must be green to proceed)

P0 ports compile, no backend imports · P1 all entities + machines validate · P2 conformance suite green on mock · P3 full matrix + cross-client · P4 audit immutable + mandatory notifications · P5 risk/permission/approval governance complete · P6 single-door/critical-forge/double-binding/leak · P7 W5 happy + all failure paths · P8 no-shortcut/critical-refused/Owner-only · P9 sanitizer zero-internal + sweeps · P10 entire backend-agnostic suite green · P11 composition-only diff + suite rerun + L4 parity.
