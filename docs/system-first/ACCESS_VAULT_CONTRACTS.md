# ACCESS_VAULT_CONTRACTS.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 (authoritative — §2.2, §6, §12, §13, §21, §22, §34), `SERVICE_CONTRACTS.md` §5.3–§5.4, `DOMAIN_MODELS.md` §6.1, `REPOSITORY_CONTRACTS.md` §5, `RBAC_MATRIX.md` §4, §6, `SYSTEM_FIRST_ARCHITECTURE.md` B1.
**Status:** Agent & Workflow layer companion document. Defines the Access Vault architecture, secret-resolution path, entry lifecycle, agent↔access binding, usage logging, and audit trail. Does not replace or amend the Blueprint; the Blueprint wins on conflict.

---

## 1. First Principle

**Firestore (the primary datastore) never contains a secret value.** A vault entry stores a `secretRef` — the Secret Manager resource name — and nothing resolvable to a credential. Real secrets live in Google Secret Manager (the `SecretStore` port; in-memory fake behind the emulator flag for MVP/tests). Only the Hub Cloud Function service account holds `secretAccessor` IAM (Boundary B1; Anti-Mess Rule 3).

The secret value never appears in: the datastore, logs, fixtures, API responses, run steps, error payloads, or the browser. A CI leak test asserts a datastore export contains no submitted secret.

---

## 2. Entry Shape & Projection

```ts
export interface VaultEntry extends BaseDoc {
  clientId: string;
  provider: 'google_ads'|'ga4'|'gtm'|'gmc'|'gsc'|'wordpress'|'meta'|'tiktok'|'linkedin'|'email'|'other';
  label: string;
  accessType: 'oauth' | 'api_key' | 'login_delegated' | 'partner_access';
  secretRef: string;                 // SecretStore resource name — NEVER a value
  scopes: string[];
  status: 'requested' | 'active' | 'expired' | 'revoked';
  grantedBy: string; expiresAt?: number;
  allowedAgentIds: string[]; allowedActions: string[];
  lastUsedAt?: number;
}
// Subcollection accessVault/{id}/usage: { ts, runId, agentId, actionKey, ok } — Hub-written on every resolve.
// Projection collection vaultStatus: client-safe subset (provider, label, status, expiresAt) — NO secretRef.
```

**Invariants:** `secretRef` must match the SecretStore naming scheme and must never be a plausible raw credential (CI leak test); clients read only `vaultStatus`, never `accessVault` docs; `revoked` blocks resolution immediately, including in-flight.

---

## 3. Granting Flows (Blueprint §12)

| # | Flow | Mechanism |
|---|---|---|
| 1 | **Client grants access** (portal `/portal/access`) | (a) OAuth: server-initiated; tokens written **straight to SecretStore by a Function**; vault doc created with the ref. (b) Manual: API key posted to the callable `submitVaultSecret` over HTTPS; stored in SecretStore; **value never echoed back**, never written to Firestore. |
| 2 | **Owner/Admin grants agency-level access** (`/vault`) | Same OAuth/manual mechanisms. |
| 3 | **Agent requests access** | A run needing a provider with no active entry pauses (`failed: missing_access`); a vault `requested` stub + Owner/AM notification are created. The run never improvises around the missing credential. |

`submitVaultSecret` (callable): value → SecretStore only; vault doc gets `secretRef`; the value is never echoed, logged, or persisted elsewhere. `requestAccess` creates a `requested` stub + notification.

---

## 4. The Only Resolution Path

**Only the `executeHubAction` Cloud Function (the Hub executor) can resolve a secret** (`VaultService.resolveForRun`, callable only from `HubExecutionService` context). No role — including Owner — can resolve a secret in-app (`vault.use` is server-only). The model never receives credentials.

Resolution sequence inside the Hub (subset of W5 Hub sub-sequence):
1. Verify the vault entry `status == 'active'`.
2. Verify `runId → agentId ∈ entry.allowedAgentIds`.
3. Verify `actionKey ∈ entry.allowedActions`.
4. Resolve the credential from SecretStore via `secretRef`.
5. Record usage: append `{ ts, runId, agentId, actionKey, ok }` to `accessVault/{id}/usage`; update `lastUsedAt`; write a Hub audit entry.
6. Any failure of 1–3 → `FORBIDDEN`; missing entry → `MISSING_ACCESS` (caller fails the run with a `requested` stub); revoked entry → `ACCESS_REVOKED` (immediate, including in-flight).

**Double binding for which agents reach which access:** an agent must satisfy **both** its profile `toolAccess` ∩ the connector **and** membership in the entry's `allowedAgentIds`, with the requested `actionKey` ∈ `allowedActions`. Both gates must pass (Blueprint §12).

---

## 5. Entry Lifecycle (status machine)

```
requested → active → expired
                  → revoked
```

| Status | Meaning | Enforcement |
|---|---|---|
| `requested` | Stub from agent-request or client intent | No resolution possible; Owner/AM notified. |
| `active` | Secret in SecretStore; ref on the doc | Resolvable by the Hub executor only, subject to §4 checks. |
| `expired` | Past `expiresAt` | Hourly sweeper sets it; `access_expiring` notification **7 days prior**. Resolution refused. |
| `revoked` | Manually revoked | Hub refuses resolution **immediately, including in-flight**; secret destroyed in SecretStore by an **explicit admin action** (separate from the doc status change). |

`setStatus` is **server-only**. `revoke` is immediate and blocks in-flight resolution; the secret destroy in SecretStore is a deliberate, separate admin step.

---

## 6. Access Control (RBAC_MATRIX §4, §6)

| Capability | Owner | Admin | Manager+ | Client | AI Agent |
|---|---|---|---|---|---|
| `vault.manage` (create/configure entries) | ✅ | ✅ | ❌ | 🔒 submit own only | ❌ |
| Read vault **metadata** (`accessVault` docs) | ✅ | ✅ | ❌ | ❌ (client reads `vaultStatus` projection only) | ❌ |
| Read `secretRef` | ❌ (never surfaced to any role in-app) | ❌ | ❌ | ❌ | ❌ |
| `vault.use` (resolve secret) | ❌ server-only | ❌ | ❌ | ❌ | 🔒 **via the Hub Function only**, on behalf of an authorized run |

**Repository hard denials:** the `VaultRepository` returns `FORBIDDEN` to a client role on **every** method (clients use `vaultStatus`); `secretRef` is returned only to a server context; entry creation occurs only via the vault service (the secret is already in SecretStore). The `vaultStatus` projection strips `secretRef` structurally and is the only vault surface a client ever reads.

**Storage:** vault entries are Firestore docs (refs only), not files; there is no credential file to store. `agent-imports/**` and `internal/**` storage paths are unrelated to vault secrets.

---

## 7. Expiry & Usage Operations

- **Expiry sweep** (`VaultService.sweepExpiring`, hourly via `SchedulerService.hourly`): entries past `expiresAt` → `expired`; an `access_expiring` notification is sent **7 days before** expiry.
- **Usage log** (`accessVault/{id}/usage`): one append per resolve, success or failure — the per-secret audit trail. Readable by Owner/Admin.
- **`lastUsedAt`** updated on each resolve for staleness review.

---

## 8. Connector Enablement Dependency (Blueprint §13)

A connector cannot be `enabled` for a client without an **active vault entry** for that provider plus a passing `testConnection`. Disabling a connector or revoking the vault entry causes the Hub to refuse execution immediately. This is the operational link between the Vault and the Integration lifecycle (`WORKFLOW_CONTRACTS.md` W13/W14).

---

## 9. Audit Logging Requirements (vault)

Vault events that **must** produce `auditLogs` entries (RBAC_MATRIX §8.4; Blueprint §12):

1. `vault.submit` — secret submitted (entry created; **never** the value).
2. `vault.request` — `requested` stub created.
3. `vault.revoke` — revocation (and the separate secret-destroy admin action).
4. **Every secret resolution** — via the `usage` subcollection append **and** a Hub audit entry (`vault.resolve` / Hub execution entry), success or failure.
5. Expiry transitions (sweeper).

Audit entries carry `actorType, actorId, action, resourceType ('vaultEntry'), resourceId, clientId, ts`, and **never** the secret value or `secretRef` content beyond the reference string already stored. Create-only; immutable (B9). Read access: Owner/Admin; Manager/Finance read-only; clients/agents never.

---

## 10. Backend-Agnostic Adapter Notes

| Port | Mock adapter (now) | Firebase/GCP adapter (later) |
|---|---|---|
| `SecretStore` | In-memory fake behind `FIREBASE_EMULATORS`; `store` returns a ref, `resolve` callable only from the Hub executor context, `destroy` supported | Google Secret Manager; only the Hub SA has `secretAccessor` IAM |
| `VaultRepository` | In-memory maps; client-role `FORBIDDEN` on every method; `setStatus` server-only; usage append; leak-test parity | Firestore via typed converters; rules per §22 (`accessVault`: Functions-only writes, client read denied entirely) |
| `vaultStatus` projection | In-memory client-safe subset, `secretRef` stripped structurally | Firestore projection synced server-side on entry change |

The resolution checks, status machine, double-binding, usage logging, and leak invariants hold **identically** under mock and Firebase adapters, so tests written now remain valid later (System-First §4.4).

---

## 11. Test Obligations (backend-agnostic; rerun against Firestore rules later)

1. No secret value appears in a datastore export, logs, fixtures, run steps, or responses (leak test).
2. `resolveForRun` is reachable only from the Hub executor context; any other caller is `FORBIDDEN`.
3. Resolution requires `status == 'active'`, `agentId ∈ allowedAgentIds`, `actionKey ∈ allowedActions`; each missing condition denies.
4. `revoked` blocks an in-flight resolution immediately.
5. Client role gets `FORBIDDEN` on every `VaultRepository` method; client can read only `vaultStatus` (no `secretRef`).
6. Expiry sweep transitions entries and fires `access_expiring` 7 days prior.
7. Every resolve appends a usage record and writes an audit entry (success and failure).
8. Connector cannot be `enabled` without an active vault entry + passing `testConnection`.
