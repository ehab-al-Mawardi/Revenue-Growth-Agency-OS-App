# SYSTEM_FIRST_ARCHITECTURE.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 (authoritative), `IMPLEMENTATION_PHASES.md`, `DEEPSEEK_COWORK_PROMPTS.md`
**Status:** Architecture companion document. This file does **not** replace or amend the Blueprint. Where any statement here appears to conflict with the Blueprint, the Blueprint wins.
**Purpose:** Define the system-first, backend-agnostic shape of the platform so that (a) the MVP can run entirely on mock data providers today, and (b) the Firebase implementation defined in Blueprint §2/§3/§6/§21/§22 can be plugged in later without changing domain or service code.

---

## 1. System-First Principle

The platform is a **company-shaped system** (Blueprint §1). The system is designed top-down from governance invariants, not bottom-up from a database:

1. **Domain first.** Entities, status machines, and invariants (Blueprint §6–§17, §37) are defined in `/types` + zod as the single source of truth (Anti-Mess Rule 9).
2. **Contracts second.** All persistence, secret resolution, external execution, LLM access, and notification delivery happen behind **ports** (TypeScript interfaces). Domain and service code depend only on ports.
3. **Adapters last.** Concrete backends implement the ports:
   - **Now (MVP / tests / demos):** in-memory + fixture-seeded mock adapters.
   - **Later (per Blueprint §3):** Firebase Auth, Firestore, Firebase Storage, Cloud Functions, Google Secret Manager, Cloud Run.

This is already the Blueprint's own pattern, generalized: the run pipeline executes through a **single internal seam** `executeAction(request)` backed by a mock executor until Phase 9 swaps in the real Hub; secrets go through a **`SecretStore` interface with a fake implementation** behind the emulator flag; §34 explicitly notes "connector/runtime contracts are storage-agnostic." This document extends that same seam discipline to persistence (repositories) and services.

### 1.1 Dependency rule

```
Presentation → Application Services → Domain (types, status machines, validators)
                       │
                       ▼ (depends on interfaces only)
              Ports (Repositories, SecretStore, HubExecutor, LlmProvider,
                     Clock, IdGenerator, NotificationSink, FileStore)
                       │
                       ▼ (implements)
              Adapters: [mock/in-memory]  |  [Firebase/Firestore/GSM]
```

No layer may import from a layer below its adapter boundary. Concretely: nothing in `app/`, `components/`, or service code may import the Firebase SDK directly; only `lib/firebase/*` adapters and `functions/src/*` do (matching Blueprint §5's `lib/firebase/` isolation and the rule that the admin SDK is server-side only).

---

## 2. Layer Model (Blueprint §2.1, restated with port boundaries)

| Layer | Responsibility | Backend-agnostic mechanism |
|---|---|---|
| **Presentation** | Admin Dashboard, Client Portal, Agent Ops Center; i18n ar/en, RTL/LTR, dark/light | Consumes services + view projections only. Never touches a repository directly. |
| **Application** | Route handlers / server actions: session guard → RBAC `can()` → zod validation → service call → audit log (Blueprint §20 rule) | Services injected; routes hold no credentials. |
| **Governance** | Permission Check → Risk Classifier → Approval Engine → QA Gate | Pure domain logic + repositories. The classifier is deterministic data (`ACTION_RISK` map), not an adapter. |
| **Agent Workforce** | Registry/profiles, runtime (run creation, context assembly, tool binding), queue, run logs, cost meter | Runtime calls `HubExecutor` port (the `executeAction` seam) — never a provider SDK. LLM behind `LlmProvider` port (`lib/agents/llm.ts`). |
| **Execution (API/MCP Hub)** | The **only** door to the outside. Connector registry + server-side router. | `ConnectorExecutor` contract (Blueprint §13). MVP: all connectors `placeholder` + one `mock` connector. Critical actions have **no executor registered anywhere**. |
| **Intelligence** | Memory (5 scopes), Prompt Library, SOP Library, Learning Loop | Memory access behind scoped repository methods; context builder filters by `clientId` structurally. |
| **Data** | Persistence, files, secrets, identity | Ports: `*Repository`, `FileStore`, `SecretStore`, `IdentityProvider`. Firebase adapters in Phase 1+ per Blueprint; mock adapters available throughout. |
| **Observability** | `auditLogs` (immutable), run step logs, QA reports, cost tracking, notifications | `AuditService` (wraps the `auditWrite` lib); every mutating service path calls it (Anti-Mess Rule 11). |

---

## 3. Canonical Execution Flow (non-negotiable, Blueprint §2.2)

```
Task (ready) → AgentRun (pending)
  → Permission Check   (requiredActions ⊆ allowedActions, ∅ ∩ forbiddenActions,
                        requiredTools ⊆ toolAccess ∩ enabled integrations, cost caps)
  → Risk Classification (action → low | medium | high | critical; unknown → high)
       critical → blocked_manual_only (no executor exists; Owner notified)
       high     → approval (Owner)
       medium   → approval (Manager)
       low      → auto-approved (approval doc still created, decider = 'system')
  → Approval Engine    (run parked until decided; 72h default expiry)
  → Hub (HubExecutor port → connector resolved → secret resolved via SecretStore
         by the server-side executor only, after allowedAgentIds/allowedActions check)
  → Execution Log      (run.steps[] + auditLogs)
  → QA Review          (pass / fail / rework, max 3 rework cycles then human escalation)
  → Report hook → Memory update (scoped writes per agent memoryAccess)
```

Every box in this flow is a **service contract** (see `SERVICE_CONTRACTS.md`); every persisted artifact is a **repository contract** (see `REPOSITORY_CONTRACTS.md`). The flow itself is identical under mock and Firebase adapters — only side-effect fidelity differs.

---

## 4. Backend-Agnostic Strategy

### 4.1 Ports

```ts
// Pure infrastructure ports — no domain logic inside adapters.
export interface Clock { now(): number; }                       // epoch ms (BaseDoc timestamps)
export interface IdGenerator { newId(): string; }

export interface FileStore {                                    // Firebase Storage later
  put(path: string, data: Blob | Buffer, meta?: { contentType?: string; maxBytes?: number }): Promise<{ path: string }>;
  getUrl(path: string): Promise<string>;
  delete(path: string): Promise<void>;                          // admin/Function use only
}

export interface SecretStore {                                  // Google Secret Manager later (Blueprint §12)
  store(name: string, value: string): Promise<{ secretRef: string }>;  // value never echoed back
  resolve(secretRef: string): Promise<string>;                  // callable ONLY from the Hub executor context
  destroy(secretRef: string): Promise<void>;
}

export interface IdentityProvider {                             // Firebase Auth later
  verifySession(token: string): Promise<SessionClaims | null>;  // { uid, roleKey, clientId? }
  setClaims(uid: string, claims: { roleKey: RoleKey; clientId?: string }): Promise<void>;
}

export interface LlmProvider {                                  // lib/agents/llm.ts abstraction (Blueprint §3)
  complete(req: { model: string; system: string; messages: unknown[]; tools?: unknown[];
                  maxCostUsd: number }): Promise<{ steps: RunStep[]; tokensIn: number; tokensOut: number; usd: number }>;
}

export interface HubExecutor {                                  // the executeAction seam (Phases doc, Phase 6/9)
  execute(req: HubExecuteRequest): Promise<HubExecuteResult>;
}

export interface NotificationSink {
  notify(n: Omit<Notification, keyof BaseDoc | 'read' | 'readAt'>): Promise<void>;
}
```

### 4.2 Adapter matrix

| Port | Mock adapter (now) | Firebase adapter (later) |
|---|---|---|
| Repositories | In-memory maps + JSON fixtures; same query semantics, same immutability enforcement | Firestore via typed converters (Anti-Mess Rule 9); rules per Blueprint §22 |
| `FileStore` | In-memory / temp dir | Firebase Storage; rules per Blueprint §22 storage section |
| `SecretStore` | In-memory fake behind `FIREBASE_EMULATORS` flag (already mandated by Phases doc, Phase 5) | Google Secret Manager; only the Hub service account has `secretAccessor` IAM |
| `IdentityProvider` | Static fixture sessions per role (one per §8 column) | Firebase Auth + custom claims (`roleKey`, `clientId`) |
| `LlmProvider` | Deterministic scripted tool calls (mandated for CI by the Prompts doc) | Anthropic API (default), pluggable per agent profile `model` field |
| `HubExecutor` | `mockExecutor` (no-op "executes" for demos/tests); placeholders return `NOT_IMPLEMENTED` | `executeHubAction` Cloud Function — the only secret-resolving executor |
| `NotificationSink` | In-memory list | `notifications` collection writes via Functions |

### 4.3 Composition

A single composition root per runtime (`web app`, `functions`, `tests`) wires adapters into services. Switching mock → Firebase is a composition-root change only. **No feature flag may alter governance behavior** (Anti-Mess Rule 5: no temporary auto-approve); flags select adapters, never bypass gates.

### 4.4 Mock-data fidelity requirements

Mock adapters must preserve, not relax, the invariants the Firebase rules will later enforce, so that tests written now remain valid later:

- `auditLogs`: create-only; mock repository throws on update/delete.
- Version collections (`agentProfileVersions`, `agentPromptVersions`): immutable once written.
- Server-only fields (`task.riskLevel`, `task.approvalId`, `task.qa`, `approval.status`, import `status`): writable only via service methods, never via generic repository `update` from presentation-facing code paths.
- Client-scoped reads: mock repositories take the caller's `SessionClaims` context and fail closed on cross-client access, mirroring Blueprint §22.

---

## 5. Risk Boundaries

Risk boundaries are the lines that **structure**, not trust, enforces. Each maps to a Blueprint hard rule and must hold identically under mock and Firebase adapters.

| # | Boundary | Enforcement | Source |
|---|---|---|---|
| B1 | **Secrets boundary.** No secret value ever in the primary datastore, logs, fixtures, or responses; documents hold `secretRef` only. | `SecretStore.resolve` reachable only from `HubExecutor` implementation; CI secret-leak test asserts datastore export contains no submitted secret. | §12, §23, Anti-Mess 3 |
| B2 | **Execution boundary.** Agents/LLMs never call external tools directly; every side effect goes through the Hub seam. | Tool bindings route to `HubExecutor.execute` only; any external `fetch` outside `functions/src/hub/` fails review; the model never receives credentials or raw endpoints. | §2.2, §13, §14, Anti-Mess 4 |
| B3 | **Critical-action boundary.** `critical` risk is manual-only — undecidable in-app and unexecutable in code. | No executor registered for critical action keys; `HubExecutor` throws; runs go `blocked_manual_only`. Tested by a "forge attempt" test. | §11, §8 footnote |
| B4 | **Approval boundary.** No medium+ side effect without a decided approval; low actions still produce an auto-approved approval doc with full trail. Decisions only via API/Function with server-side role verification. | Approval Engine is the sole writer of `approval.status`; direct status writes denied. | §11, §22, Anti-Mess 5 |
| B5 | **Tenant boundary.** Every client-owned document carries `clientId`; every query filters by it; memory context builder filters structurally; client role limited to `token.clientId` everywhere. | Repository contracts require claims-scoped query methods; cross-client leak tests fail closed. | §15, §22, Anti-Mess 6 |
| B6 | **Internal-data boundary.** Costs, run logs, agent internals, system prompts, developer instructions, raw imported markdown never reach client-facing surfaces. | Portal reads projections (`vaultStatus`) and **allow-list** sanitized report payloads; `agentRuns` unreadable by client role; rules + API projection both enforce. | §17, §22, §37.7, Anti-Mess 7, 14 |
| B7 | **Untrusted-input boundary.** Uploaded agent definitions are requests, not grants: action/tool lists are intersected with the connector catalog, validated by the 12-rule engine, risk-classified, QA-reviewed, and Owner/Admin-approved; no auto-activation path; critical-risk agents cannot be activated via import. | Status machine transitions written only by Functions/services; shortcut-attempt test asserts failure. | §37, Anti-Mess 13 |
| B8 | **Cost boundary.** Per-run / daily / monthly caps per agent + global daily cap; breach aborts the run (`failed`, reason `cost_cap`). | Cost meter inside the run loop; rollups enforce next-day caps. | §9, §14, §34 |
| B9 | **Immutability boundary.** Audit logs and version snapshots are write-once; rollback is re-activation through the approval flow, never mutation; the active agent version is never mutated before its replacement is approved. | Repository-level immutability + (later) rules `update/delete: false`. | §22, §37.6, Anti-Mess 10 |
| B10 | **Prompt-injection boundary.** Hub mediation, the risk classifier, and forbidden-action lists live **outside** the LLM; a steered model still cannot exceed its profile, skip approvals, or reach critical actions. | Governance evaluated server-side against stored profile, not model output. | §34 (Security risks) |

---

## 6. Audit Logging Requirements (architecture level)

1. **Every mutation writes an audit entry** via the shared `auditWrite` helper (`AuditService`); a mutating code path without it fails review (Anti-Mess 11).
2. **Entry shape** (Blueprint §6): `actorType ('user'|'agent'|'system'), actorId, action ('verb.noun'), resourceType, resourceId, clientId?, riskLevel?, before? (summary), after? (summary), ip?, ts`.
3. **Immutability:** create-only; update/delete denied at the adapter level now and by rules later.
4. **Mandatory event families:**
   - Every external side effect (Hub execution) → audit entry + run step + vault usage entry.
   - Every approval transition (including auto-approved low) → audit entry + `approval.history[]` append.
   - Every agent-import lifecycle event (§37.6 full list: `agentImport.uploaded … .version_updated`) with `importId`, `agentId?`, before/after summary.
   - Role changes, vault submit/revoke, integration enable/disable/test, report publish, task assignment.
5. **Read access:** Owner/Admin full; Manager/Finance read-only; clients and agents never (Permissions Matrix §8 `audit.view`).
6. **Mock parity:** the mock audit repository enforces the same create-only constraint so audit-coverage tests are backend-independent.

---

## 7. What This Document Does Not Change

- Tech stack choices (Blueprint §3) stand; this document only names the seams that make the stack pluggable.
- Folder structure (§5), collections (§6), types (§7), permissions (§8), status machines (§10/§11/§14/§37.1), phases and ordering (IMPLEMENTATION_PHASES.md) all stand unchanged.
- The Anti-Mess Rules (§35, all 14) bind every contract in the companion documents.
