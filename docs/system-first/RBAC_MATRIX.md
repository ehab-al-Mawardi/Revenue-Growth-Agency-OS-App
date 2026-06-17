# RBAC_MATRIX.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 §8 (Permissions Matrix — reproduced authoritatively), §11 (approval routing), §22 (security rules plan), §37.7 (agent import security). This document adds no new permissions and relaxes nothing.
**Implementation anchor:** `lib/rbac/matrix.ts` exports `PERMISSIONS: Record<RoleKey, string[]>` + `can(user, perm, resource?)`. The same matrix is mirrored in Firestore Security Rules via custom claims (`roleKey`, `clientId`) — single source, no divergence (rules tests enforce parity).

---

## 1. Roles (12, seeded, system)

| RoleKey | Description |
|---|---|
| `owner` | Agency owner; ultimate authority; sole decider of high-risk approvals (default) and sole creator of critical-capability agents |
| `admin` | Operations admin; near-owner except security-sensitive decisions |
| `manager` | Department/account manager; decides medium-risk approvals |
| `account_manager` | Client relationship owner; scoped to assigned clients |
| `media_buyer`, `seo`, `tracking`, `designer`, `developer` | Specialist staff; act only on clients/projects where they are team members |
| `finance` | Cost/billing visibility and management |
| `client` | External client user; portal only; bound to one `clientId` claim |
| `ai_agent` | System actor; "permissions" enforced server-side by the runtime against the agent profile, not by auth claims alone |

## 2. Legend & Scope Semantics

| Symbol | Meaning | `can()` resolution |
|---|---|---|
| ✅ | Full | permission granted unconditionally |
| 👁 | Read-only | read variant of the permission only |
| 🔒 | Own/assigned scope only | granted iff the resource resolves to the caller: client → `resource.clientId === claims.clientId`; staff → caller ∈ project `teamUserIds` (or is the client's `accountManagerId`); agent → resource belongs to the agent itself (own profile, own runs, assigned tasks) |
| ❌ | None | denied |

---

## 3. Permission Matrix (Blueprint §8, authoritative)

| Permission | Owner | Admin | Manager | Acct Mgr | Media Buyer | SEO | Tracking | Designer | Developer | Finance | Client | AI Agent |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `users.manage` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `roles.manage` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `clients.create/edit` | ✅ | ✅ | 👁 | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | 👁 | ❌ | ❌ |
| `clients.view` | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ✅ | 🔒 (self) | 🔒 (scoped) |
| `projects.manage` | ✅ | ✅ | ✅ | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 👁 (own) | ❌ |
| `tasks.create` | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ❌ | ❌ | 🔒 (via runtime) |
| `tasks.execute` | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ❌ | ❌ | 🔒 (assigned) |
| `agents.manage` | ✅ | ✅ | 👁 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `agents.view` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 👁 | ❌ | 🔒 (self) |
| `runs.view` | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ❌ | ❌ | 🔒 (own) |
| `approvals.decide.medium` | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `approvals.decide.high` | ✅ | ❌* | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `vault.manage` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🔒 (submit own) | ❌ |
| `vault.use` (resolve secret) | ❌ (server-only) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🔒 (via Hub Fn only) |
| `integrations.manage` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `reports.internal.view` | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ✅ | ❌ | 🔒 |
| `reports.client.view` | ✅ | ✅ | ✅ | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | 👁 | 🔒 (own, published) | ❌ |
| `audit.view` | ✅ | ✅ | 👁 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 👁 | ❌ | ❌ |
| `billing.manage` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| `settings.manage` | ✅ | ✅ (non-security) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `memory.write` | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ❌ | ❌ | 🔒 (scoped) |

\* Admin may be granted `approvals.decide.high` per tenant via a `settings` flag; default is Owner-only. **Critical risk is never decidable in-app — manual only.** No role — including Owner — can resolve a secret in-app: `vault.use` is exclusively the Hub's server-side executor on behalf of an authorized run.

---

## 4. Approval Decision Rights (derived from §11)

| Risk level | Required decider | Behavior |
|---|---|---|
| Low | system (auto) | Approval doc auto-created `approved`, decider `'system'` — full audit trail even for auto |
| Medium | Manager, Admin, Owner | Notification → Manager+ decides; server verifies role at decision time, never UI-only |
| High | Owner (Admin only via settings flag) | Owner-only decision by default |
| Critical | **No one** | Run → `blocked_manual_only`; the Hub has no executor for critical actions — unexecutable even if a doc is forged; Owner notified |

Rejection always requires a `reason`. Decisions only via API/Function; direct writes to `approval.status` are denied at the repository/rules layer.

## 5. Agent Import Permissions (§37.7)

| Actor | Can |
|---|---|
| Owner | Everything: upload, review, edit mappings, approve/reject, activate, change permissions/tools/memory, archive, rollback |
| Admin | Same as Owner **except** activating high-risk agents (Owner-only) unless a settings flag grants it |
| Manager | View profiles + import list/reports; request a new agent import (creates a request notification); comment on validation reports |
| Other staff | View activated agent profiles only |
| Client | ❌ Nothing: no import files, validation reports, system prompts, developer instructions, or raw markdown — enforced by rules **and** API projection |
| AI Agent | ❌ Cannot upload agents, modify its own profile, expand its own permissions, or activate anything; the runtime never exposes import endpoints as tools |

Additionally: **critical-risk agents cannot be activated via import by anyone** — the activation path refuses and directs to manual Owner creation with explicit per-action setup.

## 6. Collection × Role Access Plan (mirror of §22 — what rules/adapters enforce)

| Collection | Read | Write |
|---|---|---|
| `users` | self; Owner/Admin all; Manager team | self (profile fields only); role changes via Function only |
| `roles`, `settings` | authed internal | Owner (Admin: non-security settings keys) |
| `clients` | Owner/Admin/Manager/Finance all; staff if project member; client only `clientId == token.clientId` (safe fields projected) | Owner/Admin; AM limited fields |
| `projects` / `tasks` | internal: team members + Manager+; client: own clientId, safe fields | Manager+ create; assignee whitelisted status transitions; server-only fields (`riskLevel`, `approvalId`, `qa`) Functions-only |
| `agents` | internal read; agent: self only | Owner/Admin only |
| `agentImports` + validation/risk reports + diffs | Owner/Admin full; Manager read + comment only; client ❌; ai_agent ❌ (`rawMarkdown`/`systemPrompt`/`developerInstructions` never leave internal surfaces) | upload via API/Function; status transitions Functions-only |
| `agentActivationApprovals` | Owner/Admin | decide via API/Function only; never auto-approved |
| `agentProfileVersions` / `agentPromptVersions` | Owner/Admin; Manager metadata (prompt bodies Owner/Admin only) | Functions only; **immutable once written** |
| `agentRuns` | internal scoped; **client ❌ always** | Functions only |
| `approvals` | Manager+ and requesting context; client only docs flagged `clientVisible` | decisions via API/Function; direct status writes denied |
| `accessVault` | Owner/Admin metadata; **client ❌ entirely** (portal reads `vaultStatus` projection, never `secretRef`) | Functions only |
| `integrations` / `mcpServers` / `apiConnections` | internal read | Owner/Admin toggle via API; executor config Functions-only |
| `reports` | internal per matrix; client: `clientId == token.clientId && audience=='client' && publishedToPortal` | Functions + Owner/Admin |
| `memories` | internal scoped (client-scoped entries require project membership); **client ❌** | Functions + Manager+ |
| `notifications` | `userId == uid` | mark-read by owner only; create by Functions |
| `auditLogs` | Owner/Admin; Manager/Finance read-only | **create: Functions only; update/delete: never (immutable)** |
| `billing` | Owner/Finance | Functions + Finance |

**Storage paths:** `clients/{clientId}/**` — internal team members of that client + the client's own users; client writes to uploads area only. `reports/{clientId}/**` — mirrors report visibility. `internal/**` — staff only. `agent-imports/{importId}/**` — write Owner/Admin only (`.md`, ≤1MB); read Owner/Admin + Functions; clients ❌.

## 7. Enforcement Layers (defense in depth — every check exists at least twice)

| Layer | Mechanism | Backend-agnostic status |
|---|---|---|
| L1 Middleware | route-area guards (admin / agent-ops / portal) from session claims | adapter-independent |
| L2 Application | `can(claims, perm, resource)` in every route/service before any mutation | pure function, identical under mock and Firebase |
| L3 Repository | `ActorContext` scoping + server-only-field + immutability denials (mirrors §22 semantics) | mock adapters enforce now; Firestore rules enforce later |
| L4 Rules (later) | Firestore/Storage rules from claims (`roleKey`, `clientId`), default-deny, emulator-tested in CI | Firebase phase; parity tests against L2/L3 |
| L5 Runtime governance | agent "permissions" = profile `allowedActions`/`forbiddenActions`/`toolAccess`/`memoryAccess`/cost caps, evaluated server-side per run — not claims-based | adapter-independent |
| L6 Structural | critical actions have no executor; secrets only behind `SecretStore` reachable from the Hub executor; portal reads projections/sanitized payloads only | adapter-independent |

## 8. RBAC Audit Logging Requirements

Permission-relevant events that **must** produce `auditLogs` entries:

1. `user.role_change` (before/after roleKey; claims re-issue noted).
2. `approval.decide` for every decision **including system auto-approvals** of low-risk actions.
3. Every denied governed attempt that terminates a flow: permission-check run failures (coded reason), critical-action block (`run.blocked_manual_only`), activation attempts without an approved doc.
4. `vault.submit`, `vault.revoke`, every secret resolution (via vault usage subcollection + Hub audit entry).
5. `integration.toggle`, `integration.test`.
6. All §37.6 agent-import events.
7. `settings.manage` changes to `approvalDefaults` and `costCaps` (security keys — Owner only).

## 9. Mandatory RBAC Tests (backend-agnostic; rerun against Firestore rules later)

1. `can()` full role × permission table (every cell of §3).
2. Cross-client denial: a `client` session provably cannot read another client's docs in any collection.
3. `agentRuns` and `accessVault` unreadable by client role on every method.
4. Medium approval undecidable by Account Manager, decidable by Manager; high by Owner only; Admin-high only with the settings flag; critical undecidable by everyone.
5. Direct writes to `approval.status`, task server-only fields, and import `status` rejected for non-server contexts.
6. `auditLogs` and version snapshots immutable.
7. ai_agent context: cannot read other agents' profiles, cannot touch imports, cannot expand own permissions.
8. Manager import reads contain no `rawMarkdown` / `systemPrompt` / `developerInstructions` for non-Owner/Admin where restricted (prompt bodies Owner/Admin only).
