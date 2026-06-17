# FIREBASE_ADAPTER_COMPATIBILITY.md

**Project:** Revenue Growth Agency OS
**Derived from:** `SYSTEM_FIRST_ARCHITECTURE.md` §1.1 (dependency rule), §4 (ports, adapter matrix, composition), §5 (risk boundaries), `MASTER_BLUEPRINT.md` v1.1 (authoritative — §2, §3, §5, §6, §12, §21, §22), `REPOSITORY_CONTRACTS.md` §1, §8, §9, `SERVICE_CONTRACTS.md` (service hosts), `MCP_API_CONTRACTS.md` (Hub seam), `MOCK_RUNTIME_PLAN.md`, `ACCESS_VAULT_CONTRACTS.md` §10, `RBAC_MATRIX.md` §6–§7.
**Status:** Runtime & Integration layer companion document. Defines the Firebase/GCP adapter strategy and explains, port by port, how Firebase plugs in later **without rewriting domain or service code**. Does **not** replace or amend the Blueprint; the Blueprint wins on conflict.
**Core principle:** **adapters last** (System-First §1). The Firebase implementation is added as the second family behind the same ports the mock family already implements. Switching mock → Firebase is a **composition-root change only**; no domain type, validator, status machine, service, or governance gate is touched.

---

## 1. First Principle — The Dependency Rule Is the Guarantee

```
Presentation → Application Services → Domain (types, status machines, validators)
                       │
                       ▼ (depends on INTERFACES only)
              Ports (Repositories, SecretStore, HubExecutor, LlmProvider,
                     IdentityProvider, FileStore, NotificationSink, Clock, IdGenerator)
                       │
                       ▼ (implements)
              Adapters:  [mock/in-memory]   →   [Firebase/Firestore/GSM]
```

The dependency rule (System-First §1.1): **no layer may import from a layer below its adapter boundary.** Concretely — nothing in `app/`, `components/`, or service code imports the Firebase SDK directly; only `lib/firebase/*` adapters and `functions/src/*` do (Blueprint §5 isolation; admin SDK server-side only). Because domain and service code depend on **ports**, they cannot tell which adapter family is wired in. That is precisely what lets Firebase arrive without a rewrite: the code that contains the business logic never references a backend at all.

---

## 2. Adapter Strategy — Two Families, One Set of Ports

The mock family already implements every port (`MOCK_RUNTIME_PLAN.md` §3). The Firebase family implements the **same** interfaces with concrete backends (Blueprint §3; System-First §4.2):

| Port | Mock family (now) | Firebase/GCP family (later) | Domain/service change to swap |
|---|---|---|---|
| Repositories (`*Repository`) | In-memory maps + JSON fixtures | Firestore via typed converters (Anti-Mess 9); composite indexes per §6; rules per §22 | **None** |
| `SecretStore` | In-memory fake behind `FIREBASE_EMULATORS` | Google Secret Manager; only the Hub SA holds `secretAccessor` IAM | **None** |
| `HubExecutor` | `mockExecutor` (placeholders → `NOT_IMPLEMENTED`; `mock` connector scripted) | `executeHubAction` Cloud Function — the only secret-resolving executor | **None** |
| `LlmProvider` | Deterministic scripted tool calls | Anthropic API (default), pluggable per agent profile `model` field | **None** |
| `IdentityProvider` | Static fixture sessions per role | Firebase Auth + custom claims (`roleKey`, `clientId`) | **None** |
| `FileStore` | In-memory / temp dir | Firebase Storage; rules per §22 storage section | **None** |
| `NotificationSink` | In-memory list | `notifications` collection writes via Functions | **None** |
| `Clock` / `IdGenerator` | Deterministic | Server time / UUID | **None** |

The "domain/service change to swap" column is **None** for every row — that is the whole compatibility claim, made concrete.

---

## 3. Port-by-Port Firebase Mapping

### 3.1 Repositories → Firestore (typed converters + rules)

The repository interfaces deliberately mirror Firestore's document/query model (REPOSITORY preamble), so the Firestore adapter is a thin mapping:

- **Typed converters** translate `/types` + zod entities to/from Firestore documents; epoch-ms timestamps map to Firestore `Timestamp` (Domain backend note).
- **Composite indexes** back the required query shapes (REPOSITORY §1.4): `tasks(clientId, status, priority)`, `agentRuns(status, createdAt)`, `approvals(status, requiredRole, createdAt)`, `notifications(userId, read, createdAt)`, `memories(scope, scopeId, createdAt)`, `auditLogs(clientId, ts)`.
- **`ActorContext` scoping** that the mock enforces in code becomes Firestore rules from claims — the **same** structural denials, now at the rules layer (L3 → L4 parity).
- **Run-step spill:** `appendStep` spills to the `agentRuns/{id}/steps` subcollection past the 1 MB doc cap (§34); both layouts read through `listSteps()`.
- **Atomicity:** the multi-write operations in REPOSITORY §8 use Firestore batched writes / transactions where the mock used synchronous all-or-nothing.

### 3.2 `SecretStore` → Google Secret Manager (Boundary B1)

`store` / `resolve` / `destroy` map onto Secret Manager. The single hard rule survives unchanged: **`resolve` is callable only from the Hub executor context**, and only the Hub service account holds `secretAccessor` IAM (System-First §4.2; ACCESS_VAULT §10). Firestore still holds `secretRef` only — never a value. The CI secret-leak test (no submitted secret in a datastore export) reruns against the real export.

### 3.3 `HubExecutor` → the `executeHubAction` Cloud Function (Boundaries B2, B3)

The `executeAction` seam becomes the `executeHubAction` Cloud Function — the **only** secret-resolving executor (System-First §4.2; MCP §5.2). The per-call sub-sequence (MCP §7) is byte-for-byte the same: connector status → integration check → critical `hasExecutor` throw → vault resolve with double-binding → param validation → execute (retries/idempotency/rate limits) → run step + audit + usage append. Placeholders still return `NOT_IMPLEMENTED`; real connectors swap their executors from placeholder to live HTTP/SDK implementations behind the unchanged interface. Critical keys still register **no executor** anywhere (B3).

### 3.4 `IdentityProvider` → Firebase Auth + custom claims

Fixture sessions become Firebase Auth sessions; `SessionClaims { uid, roleKey, clientId? }` are minted as **custom claims**. `setClaims` re-issues claims on role change and forces a token refresh (AuthService invariant). The same claims drive both `can()` (L2) and the Firestore rules (L4) — single matrix source, no divergence.

### 3.5 `FileStore` → Firebase Storage

`put` / `getUrl` / `delete` map to Storage with rules per §22: `clients/{clientId}/**` (internal team + client uploads area), `reports/{clientId}/**` (mirrors report visibility), `internal/**` (staff only), `agent-imports/{importId}/**` (Owner/Admin write, `.md`, ≤ 1 MB; read Owner/Admin + Functions; clients ❌). The `maxBytes`/`contentType` checks the mock enforced become Storage rules.

### 3.6 `NotificationSink` → `notifications` collection

In-memory appends become Function-written `notifications` docs; `userId == uid` read scoping and owner-only mark-read move to rules. The mandatory notification set (W18) is unchanged.

---

## 4. Security Rules Parity (Blueprint §22; RBAC §6–§7)

Defense in depth: every check exists at least twice (RBAC §7). The mock family enforces L2 (application `can()`), L3 (repository scoping/immutability/server-only), L5 (runtime governance), and L6 (structural). The Firebase family **adds L4 — Firestore/Storage rules** — derived from the **same** matrix:

| Layer | Mock (now) | Firebase (later) |
|---|---|---|
| L1 Middleware | route-area guards from session claims | unchanged (adapter-independent) |
| L2 Application | `can(claims, perm, resource)` before every mutation | unchanged (pure function) |
| L3 Repository | `ActorContext` scoping + server-only + immutability denials | unchanged contracts; Firestore adapter mirrors |
| **L4 Rules** | *(not present under mock)* | **Firestore/Storage rules from claims (`roleKey`, `clientId`), default-deny, emulator-tested in CI; parity tests against L2/L3** |
| L5 Runtime governance | profile-based per-run evaluation | unchanged (adapter-independent) |
| L6 Structural | critical executor-less; secrets behind the Hub; portal reads projections | unchanged |

The Collection × Role plan (RBAC §6) **is** the Firestore rules specification: `agentRuns` client-❌ on every method; `accessVault` client-❌ entirely (portal reads `vaultStatus`, never `secretRef`); `approvals` direct status writes denied; `auditLogs` create-only, update/delete never; version snapshots immutable; imports Functions-only transitions with `rawMarkdown`/`systemPrompt`/`developerInstructions` never leaving internal surfaces. Rules tests assert that L4 and `can()` (L2) **never diverge** — the single matrix source `lib/rbac/matrix.ts` is mirrored into rules via claims.

---

## 5. Boundary Preservation (the swap changes fidelity, not invariants)

Each risk boundary (System-First §5) holds **identically** under both families. The Firebase swap changes *how* a boundary is enforced (an in-code denial becomes a rule), never *whether* it is.

| # | Boundary | Mock enforcement | Firebase enforcement (same invariant) |
|---|---|---|---|
| B1 | Secrets | `resolve` reachable only from the Hub; in-memory fake; no value in export | Secret Manager; only Hub SA `secretAccessor`; same leak test |
| B2 | Execution | tool bindings → `HubExecutor` only; no external fetch off-seam | same; `executeHubAction` is the only door |
| B3 | Critical | no executor registered; Hub throws | same; no executor in any Function |
| B4 | Approval | Approval Engine sole writer of `status`; direct writes denied | rules deny direct `approval.status` writes |
| B5 | Tenant | mock repos fail closed on cross-client | rules filter every query by `clientId` from claims |
| B6 | Internal-data | portal reads projections; runs client-❌ | rules + API projection both enforce |
| B7 | Untrusted import | status transitions service-only; shortcut test | rules deny direct `status` writes |
| B8 | Cost | meter in the run loop; rollups | same; Function-side rollups |
| B9 | Immutability | append-only audit/versions in mock repos | rules `update/delete: false` |
| B10 | Prompt-injection | governance outside the LLM, evaluated server-side | unchanged |

---

## 6. Migration Path (composition-root swap, phased per Blueprint)

1. **Keep one composition root per runtime** (web app, functions, tests). It is the only place adapters are named (System-First §4.3).
2. **Phase in Firebase adapters behind the ports**, per `IMPLEMENTATION_PHASES.md`: Auth/identity, Firestore repositories + rules, Storage, Secret Manager (Phase 5 flips the `FIREBASE_EMULATORS` fake to the real store), then the Hub Cloud Function (Phase 6/9 swaps `mockExecutor` for `executeHubAction` and placeholder executors for live ones).
3. **Flip the composition root** to wire the Firebase family. Services, domain, governance, and the Hub sub-sequence are unchanged.
4. **Rerun the shared contract-test suite** against Firestore rules + the emulator (REPOSITORY §9; MOCK §9). Tests written against ports pass unchanged; the new L4 rules tests assert parity with L2/L3.
5. **No feature flag alters governance** during or after migration — flags select adapters, never bypass gates (Anti-Mess 5).

Connectors migrate **independently** of this swap: a `placeholder` connector becomes `enabled` by registering a live executor behind the unchanged `ConnectorExecutor` interface and satisfying the enablement dependency (active vault entry + passing `testConnection`, MCP §8). Adding a real integration is not a domain change.

---

## 7. Why No Domain Rewrite Is Needed (summary of the guarantee)

- **Single source of truth is `/types` + zod**, not the database (Anti-Mess 9). Firestore converters serialize that truth; they do not redefine it.
- **All persistence, secrets, execution, LLM access, and notification delivery sit behind ports** (System-First §1.2). Domain and service code import interfaces only.
- **The run pipeline already executes through one seam** (`executeAction`); the Firebase Hub is a new implementation of that seam, not a new pipeline.
- **The RBAC matrix is one source** mirrored into rules via claims; rules are generated from the same matrix the mock enforced, so adding L4 cannot introduce divergence.
- **The mock family was built to Firestore-rule fidelity** (System-First §4.4): immutability, server-only fields, client-scoped fail-closed, and secret hygiene were enforced from day one, so the rules formalize behavior that already holds rather than introducing new behavior.

The result: Firebase is **added**, never **retrofitted**. The composition root changes; the system does not.

---

## 8. Test Obligations (added at the Firebase phase; parity with mock)

1. **Rules parity:** for every cell of the RBAC matrix (§3) and every Collection × Role rule (§6), the Firestore rule decision matches `can()` (L2) and the repository denial (L3).
2. **Default-deny:** any collection/path without an explicit allow is denied; emulator-tested in CI.
3. **Secret leak (real export):** a Firestore export contains no submitted secret; `resolve` is rejected outside the Hub SA context.
4. **Critical forge attempt (Function):** `executeHubAction` throws on a critical `actionKey`; no executor exists in any Function.
5. **Immutability (rules):** `update`/`delete` denied on `auditLogs` and version snapshots; direct `approval.status` / task server-only / import `status` writes denied.
6. **Tenant isolation (rules):** a `client` token cannot read another client's docs in any collection; `agentRuns` and `accessVault` unreadable by the client role on every path.
7. **Contract-suite rerun:** the entire backend-agnostic suite (repository, vault, approval/risk, RBAC, workflow, Hub) passes unchanged against the Firebase family.
8. **Composition-only diff:** the migration commit touches the composition root and `lib/firebase/*` / `functions/src/*` adapters; it touches **no** domain, service, or governance file.
