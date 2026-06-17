# MCP_API_CONTRACTS.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 (authoritative — §2.2, §13, §14, §21, §34), `SERVICE_CONTRACTS.md` §5.2–§5.4 (`AgentRunnerService`, `HubExecutionService`, `VaultService`), `DOMAIN_MODELS.md` §6.2 (`Connector`, `ApiConnection`, `McpServer`, `Integration`, `HubExecuteRequest/Result`), `REPOSITORY_CONTRACTS.md` §5 (`ApiConnectionRepository`, `McpServerRepository`, `IntegrationRepository`, `ActionCatalogReader`), `WORKFLOW_CONTRACTS.md` W5 (Hub sub-sequence), W13/W14, `ACCESS_VAULT_CONTRACTS.md` §4, §8, `APPROVAL_AND_RISK_CONTRACTS.md` §1–§2, `SYSTEM_FIRST_ARCHITECTURE.md` Layer model, ports, B1/B2/B3/B10.
**Status:** Runtime & Integration layer companion document. Defines the Integration Hub, the MCP Hub, connector interfaces, execution contracts, the action-catalog contract, the tool-execution flow, and how the runtime orchestrates tool calls through a single door. Does **not** replace or amend the Blueprint; the Blueprint wins on conflict.
**Core principle:** the Hub is the **only door to the outside** (Boundary B2). Agents and LLMs never touch an external tool directly; every side effect flows through one server-side execution seam (`executeAction` / `HubExecutionService`), and that seam is the only place a secret is resolved (B1) and the only place an executor is invoked (B3).

---

## 1. First Principle — One Door, One Seam

The Execution layer is the **single internal seam** `executeAction(request)` (System-First §1, §3). It is backed by a `mockExecutor` today and by the `executeHubAction` Cloud Function later, but the contract is identical either way. Three hard rules bind every connector and every action key:

1. **No bypass.** Nothing in `app/`, `components/`, runtime code, or an LLM tool call may perform an external `fetch`. Tool bindings route to `HubExecutor.execute` only; any external call outside `functions/src/hub/` fails review (B2; Anti-Mess Rule 4).
2. **No credentials to the model.** The model receives tool *definitions* for `run.toolBindings`, never credentials and never raw endpoints. Secret resolution happens **inside** the Hub, after the run is already authorized (B1, B10).
3. **No executor for critical.** Critical action keys appear in catalogs for classification and UI, but **no executor is ever registered** for them anywhere. The Hub throws on a critical key; forging an approval cannot produce execution (B3).

The Hub is logically two cooperating halves over one catalog and one executor seam: the **Integration Hub** (HTTP/SDK API connectors) and the **MCP Hub** (Model Context Protocol servers). Both register into the same action catalog, both are reached only through `HubExecutionService`, and both obey the same per-call sub-sequence (§7).

```
Agent Runtime (LLM ↔ tools)
        │  tool call (connectorKey, actionKey, params)  — never a credential, never a URL
        ▼
HubExecutionService  (the only door; server-side only)
        ├── Integration Hub  → ApiConnection executors  (google_ads, ga4, gtm, gmc, gsc, wordpress, meta, tiktok, linkedin, email, …)
        └── MCP Hub          → McpServer executors       (browser, filesystem, photoshop, after_effects, blender, …)
        │
        ├── ActionCatalogReader   (the single universe of action keys; risk; hasExecutor)
        ├── VaultService.resolveForRun   (only secret-resolution path; B1)
        └── AuditService + RunStep + Vault usage append   (every call, success or failure)
```

---

## 2. The Two Hubs (one contract, two connector kinds)

| | **Integration Hub** | **MCP Hub** |
|---|---|---|
| Connector kind | `kind: 'api'` — `apiConnections` collection | `kind: 'mcp'` — `mcpServers` collection |
| Providers (MVP) | `google_ads`, `ga4`, `gtm`, `gmc`, `gsc`, `wordpress`, `meta`, `tiktok`, `linkedin`, `email`, plus the one demo `mock` connector | `browser`, `filesystem`, `photoshop`, `after_effects`, `blender` (creative MCPs are Phase 7 — `placeholder` until `v0.1-mvp`, Anti-Mess Rule 8) |
| Auth | `oauth2` \| `api_key` \| `service_account` (`ApiConnection.authMode`); credential resolved from the Vault at call time | transport-level; `endpointRef` + (where applicable) a Vault secret; same resolution path |
| Transport | HTTP/SDK inside `functions/src/hub/` | `stdio` \| `sse` \| `http` (`McpServer.transport`); local processes for creative/filesystem MCPs |
| Scope | per-client enablement via `Integration` | `scope: 'global' | 'client'`; per-client MCPs still gated by `Integration` |
| Catalog | `ApiConnection.actionCatalog[]` | `McpServer.capabilities[]` + `riskDefaults` → catalog entries |
| Executor | `ConnectorExecutor` (API impl) | `ConnectorExecutor` (MCP impl) |
| Door | **`HubExecutionService` — shared** | **`HubExecutionService` — shared** |

Both halves are unified by three contracts: the **connector model** (§3), the **action catalog** (§4), and the **execution contract** (§5–§7). The runtime is unaware of which half serves a given `connectorKey`; it only ever calls the Hub.

---

## 3. Connector Interfaces

### 3.1 Domain connector models (from `DOMAIN_MODELS.md` §6.2 — restated, not amended)

```ts
export interface Connector {                       // abstract view shared by both kinds
  key: string; name: string;
  kind: 'api' | 'mcp';
  status: 'placeholder' | 'enabled' | 'disabled';
  actionCatalog: { actionKey: string; riskLevel: RiskLevel; description: string }[];
}

export interface ApiConnection extends BaseDoc {   // collection apiConnections
  key: string; name: string;
  authMode: 'oauth2' | 'api_key' | 'service_account';
  status: 'placeholder' | 'enabled' | 'disabled';
  rateLimits?: { rpm?: number; daily?: number };
  actionCatalog: { actionKey: string; riskLevel: RiskLevel; description: string }[];
  healthStatus: 'unknown' | 'ok' | 'error'; lastTestedAt?: number;
}

export interface McpServer extends BaseDoc {       // collection mcpServers
  key: 'browser'|'filesystem'|'photoshop'|'after_effects'|'blender'|string;
  name: string; transport: 'stdio' | 'sse' | 'http'; endpointRef?: string;
  scope: 'global' | 'client';
  status: 'placeholder' | 'enabled' | 'disabled';
  capabilities: string[];
  riskDefaults: Record<string, RiskLevel>;
  lastHealthCheckAt?: number;
}

export interface Integration extends BaseDoc {     // per-client enablement toggle
  clientId: string; provider: string;
  apiConnectionId?: string; mcpServerId?: string;
  enabled: boolean;
  healthStatus: 'unknown' | 'ok' | 'error'; lastTestedAt?: number;
  config: { accountId?: string; propertyId?: string; containerId?: string; siteUrl?: string };
}
```

**Invariants (Domain §6.2):** the union of `apiConnections` + `mcpServers` action catalogs is **the only universe of action keys** (Domain rule V2; import validation rule 3). `enabled` requires an **active vault entry + passing `testConnection`** (§8). `disabled` refuses execution immediately. Critical action keys appear in catalogs but have **no executor**. Per-action `params` are validated by the connector's zod `paramsSchema`.

### 3.2 The `ConnectorExecutor` contract (Blueprint §13)

Each registered connector contributes one executor. This is the lowest unit the Hub invokes; it is the **only** place an outbound call physically happens.

```ts
export interface ConnectorActionSpec {
  actionKey: string;                 // 'provider.verb_noun' (V2)
  riskLevel: RiskLevel;              // seeds ACTION_RISK; classifier still recomputes server-side (V3)
  description: string;
  paramsSchema: ZodTypeAny;          // validates HubExecuteRequest.params before any outbound call
  idempotency: 'read' | 'write';     // reads may be retried; writes need idempotency keys (§9)
  hasExecutor: boolean;              // ALWAYS false for critical action keys (B3)
}

export interface ConnectorExecutor {
  readonly key: string;                          // connectorKey
  readonly kind: 'api' | 'mcp';
  listActions(): ConnectorActionSpec[];          // feeds ActionCatalogReader
  testConnection(cfg: Integration['config']): Promise<{ ok: boolean; error?: string }>;
  // execute is called ONLY by HubExecutionService, after permission/approval/critical/vault checks.
  // It receives an already-resolved credential and validated params. It never sees runIds, agent
  // profiles, or approval state — those gates ran upstream.
  execute(call: {
    actionKey: string;
    params: Record<string, unknown>;             // already validated against paramsSchema
    credential: string;                          // resolved by the Vault inside the Hub (never logged)
    config: Integration['config'];
    idempotencyKey?: string;
  }): Promise<{ ok: boolean; data?: unknown; error?: string }>;
}
```

**Registration rule:** a connector registers an executor for **every non-critical** action key it declares. For critical keys it declares the catalog entry (so risk classification and UI work) and registers **no executor** — `listActions()` reports `hasExecutor: false` for them, and `ActionCatalogReader.hasExecutor()` returns `false`.

**MVP registration (W13):** all real connectors register as `placeholder` with a full `actionCatalog` and an executor that returns `NOT_IMPLEMENTED`; one `mock` connector registers `enabled` with working scripted executors for demos/tests. This keeps risk classification, the permission check, approval routing, and the UI working end-to-end before any real integration exists.

---

## 4. Action Catalog Contract

The action catalog is the **single source of action keys and their static risk**. It is read-only deterministic data over the two registries — not an adapter and not a database call inside the hot path.

```ts
export interface ActionCatalogReader {             // REPOSITORY_CONTRACTS §5
  getRisk(actionKey: string): RiskLevel | undefined;   // undefined ⇒ caller treats as 'high' (fail-safe, V4)
  hasExecutor(actionKey: string): boolean;             // ALWAYS false for critical action keys (B3)
  listConnectorKeys(): string[];
  listActions(connectorKey: string): { actionKey: string; riskLevel: RiskLevel; description: string }[];
}
```

**Catalog invariants:**

1. **Single universe.** Every `requiredAction` on a task, every `allowedAction`/`forbiddenAction` on an agent, and every tool a Tool Mapper grants must resolve to a key the catalog knows. Unknown action key ⇒ classifier returns `high` (V4); unknown tool in an import ⇒ validation rule 3 error.
2. **Risk seeding, not risk authority.** `getRisk` seeds `ACTION_RISK` (`functions/src/lib/risk.ts`) from the catalog + `settings.approvalDefaults` overrides. The **server recomputes risk at run time**; the stored/display value is never trusted (V3; APPROVAL_AND_RISK §1).
3. **Critical = no executor, structurally.** `hasExecutor(criticalKey)` is `false` for every critical key — connect-payment-method, delete-conversions/accounts, change-ownership, remove-admin, change-billing (APPROVAL_AND_RISK §1.1). This is the structural form of B3; it is not a flag and cannot be toggled on.
4. **Catalog is queryable for classification only.** It exposes risk and existence; it never exposes credentials, endpoints, or executor internals.

**Canonical risk tiers the catalog encodes (Blueprint §11; APPROVAL_AND_RISK §1.1):**

| Risk | Catalog examples | Routing |
|---|---|---|
| Low | `*.analyze_campaign`, `gsc.read_performance`, `ga4.read_reports`, `system.generate_report` | Auto-approved |
| Medium | `*.create_campaign_draft`, `*.pause_keyword`, `wordpress.update_meta_draft`, `gtm.create_tag_draft` | Manager+ |
| High | `*.launch_campaign`, `*.increase_budget`, `*.change_bidding`, `wordpress.publish_major_change`, `gmc.submit_feed`, `gtm.publish_container` | Owner |
| Critical | `*.connect_payment_method`, `*.delete_account`, `*.delete_conversions`, `*.change_ownership`, `*.remove_admin`, `billing.*` | **Manual only — no executor** |

---

## 5. Execution Contracts

### 5.1 Hub request/result (Domain §6.2)

```ts
export interface HubExecuteRequest {
  runId: string; agentId: string; clientId: string;
  connectorKey: string; actionKey: string; params: Record<string, unknown>;
}
export interface HubExecuteResult { ok: boolean; data?: unknown; error?: string; loggedAuditId: string; }
```

`loggedAuditId` is **always populated**, success or failure — every Hub call produces an audit entry, a run step, and (on credentialed calls) a vault usage append (§7, §10).

### 5.2 The `HubExecutor` port (System-First §4.1) and `HubExecutionService` (SERVICE_CONTRACTS §5.3)

```ts
export interface HubExecutor {                     // the executeAction seam
  execute(req: HubExecuteRequest): Promise<HubExecuteResult>;
}

export interface HubExecutionService extends HubExecutor {
  execute(req: HubExecuteRequest): Promise<HubExecuteResult>;          // server-side only (the executeHubAction host)
  testConnection(ctx: ActorContext, connectorKey: string): Promise<{ ok: boolean; error?: string }>;
  toggle(ctx: ActorContext, connectorKey: string, enabled: boolean): Promise<void>;  // Owner/Admin; audit-logged; disable = immediate refusal
}
```

**Server-only.** `HubExecutionService.execute` is reachable only from a server/Function context (the `executeHubAction` host under mock or Firebase). It is the **sole** caller permitted into `VaultService.resolveForRun` (ACCESS_VAULT §4; SERVICE_CONTRACTS §5.4). No route, no presentation path, and no agent tool can invoke it directly — they invoke the runtime, which binds tools that resolve to this seam.

---

## 6. Runtime Orchestration of Tool Calls

The runtime (`AgentRunnerService`, SERVICE_CONTRACTS §5.2) is what turns an authorized run into Hub calls. It never executes anything itself.

1. **Tool binding.** After the permission check and approval, the run carries `toolBindings: { connectorKey; actions[] }[]` (Domain §5.2). The LLM is handed tool *definitions* for exactly those bindings — nothing broader. Tools outside `toolAccess ∩ client-enabled integrations` are never bound (the permission check already guaranteed the subset, W5.1).
2. **Model emits a tool call.** The model returns `(connectorKey, actionKey, params)`. The runtime constructs a `HubExecuteRequest` with the run's `runId`, `agentId`, `clientId` — values the model never supplies.
3. **Single door.** The runtime calls `HubExecutionService.execute(req)`. It does not resolve secrets, does not pick endpoints, does not retry outbound calls — all of that lives behind the door.
4. **Stream + meter.** The returned result becomes a `tool_result` (or `error`) `RunStep`; `CostService.meterStep` updates `run.cost`; a cap breach aborts the run (`failed`, reason `cost_cap`, W15). The model is given the result `data` (sanitized of any internal/credential content), never the credential.
5. **No improvisation.** A `MISSING_ACCESS` result pauses the run with a `requested` vault stub; an `ACCESS_REVOKED` result fails it immediately; a `NOT_IMPLEMENTED` result (placeholder connector) is surfaced as a clean error. The model cannot route around any of these (B2, B10).

The pipeline order that precedes any tool call is fixed and unskippable (W5; SERVICE_CONTRACTS §5.1): **permission check → risk classify → approval → context assembly → execution loop**. No code path reaches the Hub without a decided (or auto-approved) approval.

---

## 7. Tool Execution Flow (per-call Hub sub-sequence)

This is the canonical sub-sequence executed **inside** `HubExecutionService.execute` for every single tool call (W5 "Hub sub-sequence"; SERVICE_CONTRACTS §5.3; ACCESS_VAULT §4). It runs identically under the mock and Firebase executors.

```
HubExecuteRequest (runId, agentId, clientId, connectorKey, actionKey, params)
  1. Resolve connector from the registries (apiConnections ∪ mcpServers).
       status must be 'enabled'.  'placeholder' → NOT_IMPLEMENTED.  'disabled' → refuse immediately.
  2. Verify the integration is enabled for req.clientId (IntegrationRepository.getForClientProvider).
  3. Critical boundary: ActionCatalogReader.hasExecutor(actionKey).
       false (critical or no executor) → THROW (RISK_BLOCKED).  No executor exists — forge attempt cannot pass (B3).
  4. Resolve credential: VaultService.resolveForRun({ entryProvider, clientId, runId, agentId, actionKey }).
       Inside the Vault (ACCESS_VAULT §4):  status == 'active'  ∧  agentId ∈ allowedAgentIds
                                            ∧  actionKey ∈ allowedActions  →  else FORBIDDEN.
       Missing entry → MISSING_ACCESS (caller fails the run + 'requested' stub).
       Revoked entry → ACCESS_REVOKED (immediate, including in-flight).
       The credential is returned ONLY to this Hub context; it is never logged, echoed, or sent to the model.
  5. Validate req.params against the connector action's zod paramsSchema  →  else VALIDATION_FAILED.
  6. Execute via ConnectorExecutor.execute(...):
       idempotent READS retried with exponential backoff, max 3.
       WRITES never auto-retried without an idempotency key.
       per-connector rate limits applied (ApiConnection.rateLimits / MCP transport limits).
  7. Log — EVERY call, success or failure:
       • run step appended to run.steps[]  (type 'tool_call' / 'tool_result' / 'error')
       • auditLogs entry written (loggedAuditId returned)
       • accessVault/{id}/usage append { ts, runId, agentId, actionKey, ok } + lastUsedAt update
```

**Double binding (ACCESS_VAULT §4).** An agent reaches a secret only if it satisfies **both** its profile `toolAccess ∩ the connector` **and** membership in the entry's `allowedAgentIds`, with `actionKey ∈ allowedActions`. Both gates must pass; either failing denies.

**Ordering matters.** The critical-boundary check (step 3) precedes credential resolution (step 4): a critical key throws **before** any secret is touched. Credential resolution precedes param validation and execution: a revoked or missing entry stops the call before any outbound attempt.

---

## 8. Connector Enablement Dependency (W13/W14; ACCESS_VAULT §8)

Enablement is the operational link between the Vault and the Integration lifecycle. A connector **cannot be `enabled`** for a client without:

1. an **active vault entry** for that provider, **and**
2. a passing `testConnection`.

```
register (placeholder, full actionCatalog, executor → NOT_IMPLEMENTED)
   → enable   (Owner/Admin toggle; ONLY after active vault entry + testConnection ok)
   → use      (only via the Hub executor, §7)
   → disable  (immediate refusal of execution; in-flight calls refused)
```

Disabling a connector **or** revoking its vault entry causes the Hub to refuse execution immediately, including in-flight resolution (ACCESS_VAULT §5; W14). `toggle` is Owner/Admin only and audit-logged (`integration.toggle`); `testConnection` is audit-logged (`integration.test`).

---

## 9. Idempotency, Retries, Rate Limits, Health

| Concern | Contract |
|---|---|
| Reads | `idempotency: 'read'` actions may be retried with exponential backoff, **max 3** attempts (§7 step 6). |
| Writes | `idempotency: 'write'` actions are **never auto-retried** without a caller-supplied idempotency key; the executor must treat a repeated key as the same logical operation. |
| Rate limits | Per-connector: `ApiConnection.rateLimits {rpm?, daily?}` for API connectors; transport-level limits for MCP servers. The Hub applies them before dispatch. |
| Health | `healthStatus: 'unknown' | 'ok' | 'error'` tracked on `ApiConnection`/`Integration` (`lastTestedAt`) and `McpServer` (`lastHealthCheckAt`); set by `testConnection` and server-side health probes only. |
| Failure logging | Every failure still completes step 7 (run step + audit + usage append where a credential was reached) so the trail is complete even when the outbound call errors. |

---

## 10. Audit & Observability (per Hub call)

Every Hub execution is a mandatory audit family (System-First §6.4; ACCESS_VAULT §9; RBAC §8):

- **Audit entry** — `actorType ('agent'|'system'), actorId, action ('hub.execute' / 'vault.resolve'), resourceType, resourceId, clientId, riskLevel?, before?/after? (summaries only), ts`. Create-only, immutable (B9). Never contains the credential, `secretRef` content, prompt bodies, or raw params beyond a summary.
- **Run step** — appended to `run.steps[]` (spills to the steps subcollection past the doc-size cap, §34/REPOSITORY §4).
- **Vault usage** — one append to `accessVault/{id}/usage` per credentialed resolve, success or failure, plus `lastUsedAt`.

Read access to these trails: Owner/Admin full; Manager/Finance read-only; **clients and agents never** (`audit.view`, RBAC §3). Run logs are unreadable by the client role on every method (B6).

---

## 11. Hub Error Taxonomy (subset of the system taxonomy)

| Code | Meaning | Emitter |
|---|---|---|
| `NOT_IMPLEMENTED` | Placeholder connector executed (MVP-clean) | HubExecutionService |
| `RISK_BLOCKED` | Critical action — no executor exists (forge attempt) | HubExecutionService (step 3) |
| `MISSING_ACCESS` | No active vault entry for the provider | VaultService.resolveForRun → run paused + `requested` stub |
| `ACCESS_REVOKED` | Entry revoked (incl. in-flight) | VaultService / HubExecutionService |
| `FORBIDDEN` | Double-binding failure (`allowedAgentIds`/`allowedActions`) or non-Hub caller into resolve | VaultService / HubExecutionService |
| `VALIDATION_FAILED` | Params fail the action `paramsSchema` | HubExecutionService (step 5) |
| `INTEGRATION_DISABLED` | Connector or client integration `disabled` | HubExecutionService (steps 1–2) |

Errors are coded, localized where user-facing, audit-logged where they terminate a governed flow, and **never** include secret values, credentials, or internal prompt bodies in their payloads.

---

## 12. Security Boundaries Recap (Hub-relevant)

| # | Boundary | How the Hub enforces it |
|---|---|---|
| B1 | Secrets boundary | `SecretStore.resolve` is reachable **only** from the Hub executor context; documents hold `secretRef` only; CI leak test asserts no secret in any datastore export. |
| B2 | Execution boundary | Tool bindings route to `HubExecutor.execute` only; no external `fetch` outside `functions/src/hub/`; the model never receives credentials or raw endpoints. |
| B3 | Critical-action boundary | No executor registered for critical keys anywhere; `hasExecutor` is structurally `false`; the Hub throws; runs go `blocked_manual_only`. |
| B10 | Prompt-injection boundary | Connector enablement, the action catalog, the critical check, and the double-binding live **outside** the LLM; a steered model still cannot reach a credential, skip the gates, or invoke a critical action. |

---

## 13. Backend-Agnostic Adapter Notes

| Port | Mock adapter (now) | Firebase/GCP adapter (later) |
|---|---|---|
| `HubExecutor` | `mockExecutor`: placeholders return `NOT_IMPLEMENTED`; the one `mock` connector runs scripted executors; full §7 sub-sequence including vault checks | `executeHubAction` Cloud Function — the only secret-resolving executor; only the Hub SA holds `secretAccessor` IAM |
| `ApiConnectionRepository` / `McpServerRepository` | In-memory maps + fixtures; catalogs seeded; `setStatus` Owner/Admin via API; `setHealth` server-only | Firestore via typed converters; rules per §22 (internal read; Owner/Admin toggle; executor config Functions-only) |
| `IntegrationRepository` | In-memory; `getForClientProvider`, `listEnabledForClient`; backs the permission check | Firestore; composite queries via indexes |
| `ActionCatalogReader` | Deterministic in-process map over the seeded catalogs | Same map, hydrated from the registries at boot |
| `SecretStore` (resolved inside the Hub) | In-memory fake behind `FIREBASE_EMULATORS`; resolve callable only from the Hub executor | Google Secret Manager |

The connector model, the action catalog, the per-call sub-sequence, the double-binding, the critical-no-executor invariant, and the audit/usage logging hold **identically** under both adapters, so tests written now remain valid later (System-First §4.4).

---

## 14. Test Obligations (backend-agnostic; rerun against Firestore rules later)

1. **Single door:** no code path produces an external side effect except through `HubExecutionService.execute`; an external `fetch` outside `functions/src/hub/` fails review (B2).
2. **Critical forge attempt:** a request with a critical `actionKey` throws `RISK_BLOCKED`; `hasExecutor` returns `false`; no executor exists to invoke (B3).
3. **Placeholder cleanliness:** a `placeholder` connector returns `NOT_IMPLEMENTED`; classification and routing still worked end-to-end beforehand.
4. **Enablement dependency:** a connector cannot be `enabled` without an active vault entry **and** a passing `testConnection`; disable/revoke causes immediate refusal, including in-flight.
5. **Double binding:** resolution requires `status == 'active'`, `agentId ∈ allowedAgentIds`, `actionKey ∈ allowedActions`; each missing condition denies; a non-Hub caller into `resolveForRun` is `FORBIDDEN`.
6. **No credential leak:** the credential never appears in a run step, audit entry, error payload, model context, or datastore export (leak test).
7. **Param validation:** params failing the action `paramsSchema` are rejected before any outbound attempt.
8. **Idempotency/retry:** reads retry up to 3 with backoff; writes are not auto-retried without an idempotency key; rate limits applied.
9. **Audit coverage:** every Hub call (success and failure) produces an audit entry, a run step, and a vault usage append where a credential was reached.
10. **Catalog as universe:** an unknown action key classifies as `high`; an unknown tool in an import is a validation error (rule 3).
