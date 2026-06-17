# MOCK_RUNTIME_PLAN.md

**Project:** Revenue Growth Agency OS
**Derived from:** `SYSTEM_FIRST_ARCHITECTURE.md` §1–§4 (ports, adapter matrix, composition, fidelity), `SERVICE_CONTRACTS.md` (service graph, runtime services §5), `REPOSITORY_CONTRACTS.md` §1, §8, §9 (conventions, atomicity, conformance suite), `MCP_API_CONTRACTS.md` (Hub seam, mock executor, mock connector), `ACCESS_VAULT_CONTRACTS.md` §10–§11, `MASTER_BLUEPRINT.md` v1.1 (authoritative — §2.2, §3, §13, §14, §34; `IMPLEMENTATION_PHASES.md` Phase 5 emulator flag).
**Status:** Runtime & Integration layer companion document. Defines the mock runtime architecture, the local mock adapters behind every port, the scripted LLM, the single `mock` connector, and the fidelity rules that keep "mock now, Firebase later" honest. Does **not** replace or amend the Blueprint; the Blueprint wins on conflict.
**Core principle:** the mock runtime runs the **entire governed flow in-process with full fidelity** — same domain, same services, same status machines, same gates. Adapters are swapped at one composition root; **no feature flag ever alters governance behavior** (Anti-Mess Rule 5). Flags select adapters; they never bypass a gate or auto-approve anything.

---

## 1. First Principle — Same System, Mock Side Effects

System-First §1: Domain first, contracts second, adapters last. The mock runtime is the **adapters-last** layer in its first incarnation. Everything above the adapter boundary — domain types, validators, status machines, the permission check, the risk classifier, the approval engine, the QA gate, the runtime, and the Hub sub-sequence — runs **unchanged** whether the backend is mock or Firebase. Only **side-effect fidelity** differs: a mock executor "executes" without calling Google; an in-memory store persists without Firestore; a scripted LLM emits deterministic tool calls without spending tokens.

This is what makes the MVP a real system and not a prototype: the governance invariants are enforced by the mock adapters today exactly as the Firestore rules will enforce them later (System-First §4.4). A test written against the mock runtime asserts the same denial the production rules will assert.

---

## 2. Mock Runtime Architecture

```
                 Composition Root  (one per runtime: web app | functions | tests)
                          │  wires adapters → services (mock family selected)
                          ▼
   Application Services (UNCHANGED)        Governance (UNCHANGED)
   Auth / Client / Project / Task /        PermissionCheck → RiskClassification
   AgentRegistry / AgentImport /           → Approval → QA
   RunOrchestration / Runner / Context /         │
   HubExecution / Vault / Memory / QA /          ▼
   Report / Cost / Scheduler / Audit       depends on PORTS only
                          │
                          ▼  (ports — interfaces only)
   Repositories · SecretStore · HubExecutor · LlmProvider · IdentityProvider · FileStore ·
   NotificationSink · Clock · IdGenerator
                          │
                          ▼  (mock family implements every port)
   In-memory maps + JSON fixtures · in-memory SecretStore (FIREBASE_EMULATORS) · mockExecutor ·
   scripted LlmProvider · fixture sessions · temp-dir FileStore · in-memory notifications ·
   deterministic Clock · counter IdGenerator
```

**Properties:**

- **In-process.** Under mock adapters, Cloud Functions and Next.js routes are thin hosts that invoke the same service contracts in-process (SERVICE_CONTRACTS preamble). There is no network hop to a backend.
- **Deterministic.** `Clock` and `IdGenerator` are seedable so runs are reproducible; the scripted LLM emits fixed tool-call sequences for CI (System-First §4.2; Prompts doc mandate).
- **One swap point.** Switching mock → Firebase is a **composition-root change only** (System-First §4.3). No service or domain file changes.

---

## 3. Local Mock Adapters (per port)

| Port | Mock adapter | Behavior & enforced invariants |
|---|---|---|
| **Repositories** (`*Repository`) | In-memory maps + JSON fixtures | Same query semantics as Firestore (composite shapes in REPOSITORY §1.4); pagination with `limit` required; `createdAt`/`updatedAt`/`createdBy` repository-managed; zod-validated on write; **immutability and server-only-field denials enforced now** so tests are backend-independent. |
| **`SecretStore`** | In-memory fake behind the `FIREBASE_EMULATORS` flag (Phase 5 mandate) | `store(name, value) → { secretRef }` (value never echoed); `resolve(secretRef)` callable **only from the Hub executor context**; `destroy(secretRef)` supported. The fake never stores a value resolvable from a datastore export (leak-test parity). |
| **`HubExecutor`** | `mockExecutor` | Placeholders return `NOT_IMPLEMENTED`; the one `mock` connector runs scripted executors; the **full §7 Hub sub-sequence** runs — connector status, integration check, critical `hasExecutor` throw, vault resolve with double-binding, param validation, run step + audit + usage append. |
| **`LlmProvider`** | Scripted, deterministic | Returns fixed `{ steps, tokensIn, tokensOut, usd }` per scripted scenario; emits tool calls only for `run.toolBindings`; receives **no credentials**. Cost numbers feed the cost meter so cap-breach tests are real. |
| **`IdentityProvider`** | Static fixture sessions, one per RBAC role | `verifySession` resolves a fixed `SessionClaims { uid, roleKey, clientId? }` per role (§8 columns); `setClaims` updates the fixture map. Backs cross-client and role × permission tests. |
| **`NotificationSink`** | In-memory list | `notify(...)` appends; tests assert mandatory notifications (`approval_pending`, `run_failed`, `qa_failed`, `report_ready`, `access_expiring`, critical-block, vault `requested` stubs, import outcomes — W18). |
| **`FileStore`** | In-memory / temp dir | `put` enforces `contentType`/`maxBytes` (e.g. agent-import `.md`, ≤ 1 MB); `getUrl` returns a temp URL; `delete` admin/Function-use only. |
| **`Clock`** | Deterministic | `now()` returns a controllable epoch ms so expiry sweeps (72h approval, 7-day vault notice) are testable without waiting. |
| **`IdGenerator`** | Counter/seeded | `newId()` deterministic for reproducible fixtures and diffs. |

**Repository universal invariants the mock enforces (REPOSITORY §1.3, §4):** no `delete` method anywhere (archive via `archivedAt`); `auditLogs` create-only (throws on update/delete); version collections immutable once written; server-only fields (`task.riskLevel`/`approvalId`/`qa`, `approval.status`, import `status`, vault `setStatus`) writable only via service methods with `ctx.isServer`; client-scoped reads fail closed on cross-client access.

---

## 4. The Mock Connector & Its Action Catalog

W13/MCP: MVP registers **all real connectors as `placeholder`** (full `actionCatalog`, executor → `NOT_IMPLEMENTED`) plus **one `mock` connector** registered `enabled` with working scripted executors. The `mock` connector is the only one that "succeeds" in MVP and is the tool every seeded agent carries (AGENT_SPECIFICATIONS §4 — every department's tool map includes `mock`).

```ts
// Representative mock connector registration (kind: 'api', status: 'enabled')
mock: {
  'mock.read_data'      : { riskLevel: 'low',    idempotency: 'read',  hasExecutor: true },
  'mock.generate_draft' : { riskLevel: 'low',    idempotency: 'read',  hasExecutor: true },
  'mock.write_draft'    : { riskLevel: 'medium', idempotency: 'write', hasExecutor: true },
  'mock.publish_change' : { riskLevel: 'high',   idempotency: 'write', hasExecutor: true },
  // NO critical action is given an executor anywhere — not even on the mock connector (B3).
}
```

**Mock executor behavior:**
- Validates `params` against the action `paramsSchema` (so VALIDATION_FAILED paths are exercised).
- Requires a resolved credential through the vault for credentialed actions (so double-binding and usage logging are exercised even under mock).
- Returns scripted `{ ok, data }` (or a scripted `{ ok: false, error }` for failure-path tests).
- Honors idempotency: a repeated write idempotency key returns the same logical result.

This lets the **happy path run end-to-end** (task → run → permission check → risk classify → approval → mock-execute → QA → done, W20.1) and lets every failure path be deterministically reproduced.

---

## 5. Scripted LLM Runtime

The mock `LlmProvider` is the deterministic engine for the execution loop (W5 step 5):

- It is handed tool definitions for `run.toolBindings` only; it never receives credentials or raw endpoints (B2/B10 hold under mock).
- Each scripted scenario defines an ordered sequence of `thought` / `tool_call` steps and a final result; the runtime streams them to `run.steps[]` exactly as a real model would.
- Reported `{ tokensIn, tokensOut, usd }` per step feed `CostService.meterStep`, so per-run / daily / monthly / global cap breaches abort mid-run for real (`failed`, reason `cost_cap`, W15).
- Scripts cover: a clean execution, a forbidden-action attempt (blocked at the permission check before the LLM runs), a critical-action attempt (blocked at risk classification → `blocked_manual_only`), a missing-access pause, a revoked-in-flight abort, and a QA `fail`/`rework` loop.

---

## 6. Fixture Seeding

The mock runtime boots from JSON fixtures that mirror the seeded production state (Blueprint §6; AGENT_SPECIFICATIONS):

1. **Roles** — the 12 seeded system roles (`isSystem`, immutable key).
2. **Sessions** — one fixture `SessionClaims` per role column for RBAC and tenancy tests, plus at least two distinct `client` sessions for cross-client leak tests.
3. **Departments** — the 8 agent departments (D1–D8).
4. **Agent profiles** — the ~28 seeded profiles (`active`, tools empty/`mock` in MVP), with `allowedActions`/`forbiddenActions`/`toolAccess`/`memoryAccess`/`costLimits` per spec; `forbiddenActions` always includes the critical set.
5. **Connectors** — real connectors as `placeholder` with full catalogs; the `mock` connector `enabled`.
6. **Integrations** — a small set of per-client `Integration` toggles (some enabled with a backing mock vault entry, some disabled) to exercise enablement dependency.
7. **Vault entries** — `active` mock entries (with `secretRef` only — never a real secret) and `requested` stubs, plus an entry to revoke for the in-flight block test.
8. **Settings** — `approvalDefaults`, `costCaps`, feature flags (`phase6Integrations`, `creativeMcp`) — flags that **select adapters/placeholders only**, never relax a gate.

---

## 7. Mock Governed Flow (what runs in-process)

The canonical execution flow (System-First §3; W5) runs in full under mock adapters:

```
Task (ready) → AgentRun (pending)
  → Permission Check    (mock AgentRepository + IntegrationRepository + ActionCatalogReader + CostService)
  → Risk Classification (in-process ACTION_RISK map; unknown → high; recomputed server-side)
       critical → blocked_manual_only (mockExecutor has no critical executor; Owner notified in-memory)
       high/medium → ApprovalService.request → awaiting_approval (parked)
       low → auto-approved (approval doc + decider 'system' + audit, even under mock)
  → Approval Engine     (mock ApprovalRepository; decide() server-only; 72h expiry via deterministic Clock)
  → Context Assembly    (mock Prompt/SOP/Memory repositories; memory STRUCTURALLY filtered by clientId)
  → Execution Loop      (scripted LlmProvider ↔ mockExecutor via the single Hub door)
  → Result & Logging    (run.steps[] + auditLogs + vault usage; all in-memory but create-only/immutable)
  → QA Review           (mock QaReviewRepository; pass/fail/rework; 3-cycle bound via countReworkCycles)
  → Report hook + Memory update (allow-list sanitizer; scoped writes per agent memoryAccess)
```

**Atomicity (REPOSITORY §8).** The mock adapters provide synchronous all-or-nothing for the multi-write operations Firestore will later batch: approval decision (`status` + `history[]` + parked-run transition + notification), cost-cap abort, imported-agent activation (new `agents` doc + version snapshots + diff + previous `supersededAt`), vault revoke (status + projection sync, observed before any subsequent resolve), and QA verdict (review + task transition + memory hook). A failure mid-operation leaves no partial state.

---

## 8. Mock Fidelity Requirements (System-First §4.4 — non-negotiable)

The mock adapters must **preserve, not relax** the invariants the Firestore rules will later enforce:

1. **`auditLogs` create-only** — the mock audit repository throws on update/delete; an unaudited mutating path fails review (Anti-Mess 11).
2. **Version immutability** — `agentProfileVersions` / `agentPromptVersions` immutable once written; `markSuperseded` is the sole permitted (server-only) mutation.
3. **Server-only fields** — `task.riskLevel`/`approvalId`/`qa`, `approval.status`, import `status`, vault `setStatus` writable only via service methods, never via a generic repository `update` from a presentation-facing path.
4. **Client-scoped reads fail closed** — the mock repository takes the caller's `SessionClaims` and denies cross-client access, mirroring §22; `agentRuns`, `accessVault`, imports, and `memories` are hard-denied to the client role on every method.
5. **Secret hygiene** — no repository or store ever holds or returns a raw secret value; `secretRef` only; a mock datastore export contains no submitted secret (CI export-grep equivalent).
6. **Governance is flag-independent** — `featureFlags` select adapters or keep connectors as placeholders; **no flag auto-approves, skips a gate, or downgrades a risk level** (Anti-Mess 5; System-First §4.3).

---

## 9. Conformance — One Suite, Both Adapters

A single shared contract-test suite (REPOSITORY §9; the mechanism that keeps "mock now, Firebase later" honest) runs against **both** adapter families:

1. CRUD + pagination semantics per repository.
2. Every hard denial: client→runs, client→vault, client/agent→imports, cross-client reads, server-only transitions and fields.
3. Immutability: audit append-only; version snapshots; approval status via `decide()` only.
4. Status machines: every legal and illegal edge for Task, Run, Approval, Vault entry, AgentImport.
5. Atomicity of the §7 multi-write operations.
6. Secret hygiene: no raw value stored or returned; `secretRef` only.
7. Hub: single-door, critical forge attempt throws, placeholder `NOT_IMPLEMENTED`, double-binding, per-call audit/usage coverage (MCP §14).
8. Workflow happy path + failure paths (W20): rejection→rework→escalation, approval expiry, cost-cap abort, revoked-in-flight block, import shortcut attempt, non-active-agent assignment refusal, cross-client leak fail-closed, audit-coverage.

Because the suite is written against the **ports**, not the adapters, every test that passes on mock is the same test rerun against Firestore rules + the emulator later — no rewrite.

---

## 10. What the Mock Runtime Must Never Do

- Never relax a gate, auto-approve a medium+ action, or downgrade a risk level for convenience (Anti-Mess 5).
- Never register an executor for a critical action key — not even on the `mock` connector (B3).
- Never resolve a secret outside the Hub executor context, never echo a submitted secret, never place a secret in a fixture, log, run step, audit entry, or response (B1).
- Never let the scripted LLM receive a credential or a raw endpoint (B2/B10).
- Never expose `agentRuns`, `accessVault`, imports, system prompts, developer instructions, raw markdown, or costs to a client-role context (B6, V9).
- Never hard-delete; termination is archival or terminal status (V8).

These are the same prohibitions the Firebase rules will encode; enforcing them in the mock is what makes the later swap a composition change rather than a governance rewrite.
