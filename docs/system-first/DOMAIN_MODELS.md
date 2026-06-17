# DOMAIN_MODELS.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 §6 (collections), §7 (types), §9–§17, §37. This document restates and annotates the approved models; it introduces no new entities and changes no field shapes.
**Authority:** `/types` + zod is the single source of truth (Anti-Mess Rule 9). The interfaces below are the Blueprint §7 interfaces, completed for the entities §6 defines in table form, plus relationship and validation annotations.
**Backend note:** Timestamps are epoch numbers in `/types` (mapped to Firestore `Timestamp` by converters later; plain numbers under mock adapters). Soft delete via `archivedAt`; never hard delete in MVP.

---

## 1. Core Primitives

```ts
export type Locale = 'ar' | 'en';
export type LocalizedText = Record<Locale, string>;
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type RoleKey =
  | 'owner' | 'admin' | 'manager' | 'account_manager' | 'media_buyer'
  | 'seo' | 'tracking' | 'designer' | 'developer' | 'finance'
  | 'client' | 'ai_agent';

export interface BaseDoc {
  id: string;
  createdAt: number; updatedAt: number;
  createdBy: string;                 // userId | agentId | 'system'
  archivedAt?: number | null;        // soft delete only
}
```

**Validation (all entities):** `id` non-empty; `createdAt ≤ updatedAt`; `createdBy` non-empty; every client-owned entity carries a non-empty `clientId` (Anti-Mess Rule 6).

---

## 2. Entity Relationship Overview

```
Role 1──* User                          Department 1──* User
                                        Department 1──* AgentProfile
User (role=client) *──1 Client

Client 1──* Project ──* Task            Client 1──* VaultEntry
Client 1──* Integration                 Client 1──* Report (clientId?)
Client 1──1 vaultStatus projection

Project 1──* Task                       Project *──* User (teamUserIds)
                                        Project *──* AgentProfile (teamAgentIds)

Task 1──* AgentRun                      Task *──* Task (dependencies)
Task ?──1 Approval (approvalId)         Task ?──1 QaReview (qa.reviewId)
Task ?──1 AgentProfile (assignedAgentId) | ?──1 User (assignedUserId, reviewerUserId)

AgentProfile 1──* AgentRun              AgentProfile ?──1 Prompt (promptId)
AgentProfile *──* SOP (sopIds)          AgentProfile 1──* errorHistory (subcollection)
AgentProfile 1──1 User (managerUserId)
AgentProfile 1──* AgentProfileVersion / AgentPromptVersion / AgentDefinitionDiff

AgentRun ?──1 Approval                  AgentRun ?──1 QaReview
AgentRun 1──* RunStep (embedded; spill to subcollection at scale)

AgentImport ?──1 AgentProfile (targetAgentId, re-upload path)
AgentImport 1──1 AgentValidationReport  AgentImport 1──1 AgentRiskReport
AgentImport ?──1 AgentActivationApproval  AgentImport ?──1 QaReview

VaultEntry *──* AgentProfile (allowedAgentIds)   VaultEntry 1──* usage (subcollection)
ApiConnection / McpServer 1──* Integration (per-client enablement)

Memory: scope→scopeId → Client | Project | AgentProfile | 'global' | marketKey
Notification *──1 User                  AuditLog → any resource (resourceType/resourceId)
Billing ?──1 Client                     Report ?──1 Client, ?──1 Project
```

---

## 3. Identity & Organization

### 3.1 User

```ts
export interface User extends BaseDoc {
  email: string; displayName: string; photoURL?: string;
  roleKey: RoleKey; roleId: string;
  departmentId?: string;
  clientId?: string;                 // REQUIRED iff roleKey === 'client'
  locale: Locale; theme: 'dark' | 'light' | 'system';
  status: 'active' | 'invited' | 'disabled';
  lastLoginAt?: number;
}
```

**Validation:** valid email; `roleKey` ∈ RoleKey; `clientId` present ⇔ `roleKey === 'client'`; role changes only via the role service (claims must be re-issued; token refresh forced).

### 3.2 Role / Department

```ts
export interface Role extends BaseDoc {
  key: RoleKey; name: LocalizedText;
  permissions: string[];             // permission keys per RBAC_MATRIX.md
  isSystem: boolean;                 // the 12 seeded roles; not deletable
}
export interface Department extends BaseDoc {
  key: string; name: LocalizedText;
  type: 'human' | 'agent' | 'mixed';
  managerUserId?: string; managerAgentId?: string;
}
```

**Validation:** the 12 system roles are seeded and immutable in `key`/`isSystem`; permission keys must exist in the RBAC matrix; department `key` unique.

---

## 4. Client / Project / Task

### 4.1 Client

```ts
export interface ChecklistItem { key: string; label: LocalizedText; done: boolean; doneAt?: number; }

export interface Client extends BaseDoc {
  name: string; companyName: string; industry?: string; country?: string;
  status: 'onboarding' | 'active' | 'paused' | 'churned';
  accountManagerId?: string;
  websiteUrl?: string; brandAssetsPath?: string;   // FileStore path
  onboarding: { checklist: ChecklistItem[]; progress: number };  // progress 0–100, derived
  billingRef?: string; notes?: string;
}
```

**Validation:** `name`/`companyName` non-empty; `progress` = done/total × 100 (recomputed, never trusted from input); `websiteUrl` valid URL when present.

### 4.2 Project

```ts
export interface Project extends BaseDoc {
  clientId: string; name: string;
  type: 'ads' | 'seo' | 'web' | 'creative' | 'full_funnel';
  status: 'draft' | 'active' | 'on_hold' | 'done';
  startDate?: number; endDate?: number;
  budget?: { amount: number; currency: string };
  ownerUserId: string; teamUserIds: string[]; teamAgentIds: string[];
  kpis: { key: string; target: number; current?: number }[];
}
```

**Validation:** `clientId` must reference an existing, non-archived client; `endDate ≥ startDate`; `budget.amount > 0`; team membership drives staff visibility (🔒 scope in the RBAC matrix), so `teamUserIds`/`teamAgentIds` must reference existing users/agents.

### 4.3 Task

```ts
export type TaskStatus =
  | 'backlog' | 'ready' | 'assigned' | 'awaiting_approval'
  | 'in_progress' | 'qa_review' | 'rework' | 'done' | 'cancelled' | 'blocked';

export interface Task extends BaseDoc {
  clientId: string; projectId: string;
  title: string; description?: string;
  status: TaskStatus;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  riskLevel: RiskLevel;              // SERVER-COMPUTED = max(risk of requiredActions); recomputed at run time
  requiresApproval: boolean;         // SERVER-COMPUTED: riskLevel ≥ medium
  approvalId?: string;               // SERVER-ONLY field
  assignedAgentId?: string; assignedUserId?: string; reviewerUserId?: string;
  requiredActions: string[];         // action keys, e.g. 'google_ads.pause_keyword'
  requiredTools: string[];           // connector keys
  dependencies: string[];            // task ids; must all be 'done' before 'ready'
  dueDate?: number;
  output?: { type: 'draft' | 'execution' | 'report' | 'asset'; refPath?: string; summary?: string };
  qa?: { status: 'pending' | 'pass' | 'fail' | 'rework'; reviewId?: string };  // SERVER-ONLY
}
```

**Status machine (Blueprint §10 — the single transition map lives in `/types` and is imported by UI, services, and rules tests):**

```
backlog → ready → assigned → (awaiting_approval) → in_progress → qa_review → done
                                   │                    │            │
                                   └→ rejected/blocked  └→ failed    └→ rework → in_progress
any → cancelled (Owner/Admin/Manager only)
```

**Validation:** exactly one primary executor (`assignedAgentId` xor `assignedUserId`; both set only when a human supervises an agent); `reviewerUserId` defaults to the assigned agent's `managerUserId`; cannot enter `ready` until all `dependencies` are `done`; `assignedAgentId` must reference an **active** agent whose backing import (if any) is `active` (§37.1 assignment validator); `riskLevel`, `requiresApproval`, `approvalId`, `qa` are server-only — client-facing writes to them are rejected.

---

## 5. Agent Workforce

### 5.1 AgentProfile

```ts
export interface AgentProfile extends BaseDoc {
  key: string;                       // stable, e.g. 'google_ads_agent', unique
  name: LocalizedText; avatarUrl?: string;
  departmentKey: string; jobTitle: LocalizedText; description: LocalizedText;
  skills: string[];                  // task→agent matching tags
  allowedActions: string[];          // whitelist; empty ⇒ analysis-only agent
  forbiddenActions: string[];        // hard blacklist; evaluated BEFORE allowed; wins on conflict;
                                     // always includes critical actions ('*.delete_account', 'billing.*')
  toolAccess: string[];              // connector keys ⊆ enabled connectors for the client
  memoryAccess: { scopes: ('client'|'campaign'|'agent'|'company'|'market')[]; clientScoped: boolean };
  costLimits: { perRunUsd: number; dailyUsd: number; monthlyUsd: number };
  model: { provider: 'anthropic' | 'other'; modelId: string; temperature?: number };
  promptId?: string; sopIds: string[];
  managerUserId: string;             // accountable human; receives failures/QA fails
  status: 'active' | 'paused' | 'retired';
  performance: { score: number; runs: number; qaPassRate: number; errorRate: number };
}
// Subcollection agents/{id}/errors: { runId, ts, errorClass, message }
```

**Validation:** `key` unique; `departmentKey` must exist; no action key in both allowed and forbidden (forbidden wins; flagged); `costLimits` all > 0 and `perRunUsd ≤ dailyUsd ≤ monthlyUsd`; `paused` ⇒ no new runs; `retired` ⇒ unassignable; `performance` written only by the rollup service.

### 5.2 AgentRun

```ts
export type RunStatus =
  | 'pending' | 'awaiting_approval' | 'approved' | 'running'
  | 'qa_review' | 'completed' | 'failed' | 'rejected' | 'blocked_manual_only';

export interface RunStep {
  ts: number; type: 'thought' | 'tool_call' | 'tool_result' | 'error';
  summary: string; connectorKey?: string; action?: string; costUsd?: number;
}

export interface AgentRun extends BaseDoc {
  taskId: string; agentId: string; clientId: string; projectId?: string;
  status: RunStatus; riskLevel: RiskLevel; approvalId?: string;
  context: { memoryRefs: string[]; promptId?: string; sopIds: string[]; inputSummary: string }; // reproducibility manifest
  toolBindings: { connectorKey: string; actions: string[] }[];
  steps: RunStep[];                  // cap at N then spill to agentRuns/{id}/steps (1MB doc risk, §34)
  result?: { summary: string; outputRefs: string[]; success: boolean };
  cost: { tokensIn: number; tokensOut: number; usd: number };
  qaReviewId?: string; error?: string;
  startedAt?: number; finishedAt?: number;
}
```

**Validation / invariants:** created only by the runtime (task → `assigned` with `assignedAgentId`); status transitions written only by the orchestration service; `blocked_manual_only` is terminal for critical actions; cost meter aborts at cap breach (`failed`, `cost_cap`); **never readable by the client role** in any adapter.

### 5.3 Approval

```ts
export interface Approval extends BaseDoc {
  runId?: string; taskId: string; clientId: string;
  actionKey: string; riskLevel: RiskLevel;
  requiredRole: 'manager' | 'owner';
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'reworked';
  requestedByAgentId: string;
  payloadSummary: string; payloadRef?: string;
  decision?: { deciderUserId: string; decidedAt: number; reason?: string; conditions?: string };
  history: { ts: number; event: string; byId: string }[];   // append-only
  expiresAt?: number;                // default now + 72h
}
```

**Validation / invariants:** `requiredRole` derived from `riskLevel` (medium→manager, high→owner); low risk auto-approved with `decision.deciderUserId = 'system'` and full trail; `reason` **mandatory on rejection**; `conditions` injected into run context on resume; every transition appends to `history` and writes an audit entry; status writable only by the approval engine.

---

## 6. Access Vault & Hub

### 6.1 VaultEntry (+ projection)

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
// Subcollection accessVault/{id}/usage: { ts, runId, agentId, actionKey, ok } — written by the Hub on every resolve.
// Projection collection vaultStatus: client-safe subset (provider, label, status, expiresAt) — NO secretRef.
```

**Validation / invariants:** `secretRef` must match the SecretStore naming scheme and must never be a plausible raw credential (CI leak test); `revoked` blocks resolution immediately, including in-flight; resolution requires `runId → agentId ∈ allowedAgentIds` **and** `actionKey ∈ allowedActions`; clients read only `vaultStatus`, never vault docs.

### 6.2 Connectors & Integrations

```ts
export interface Connector {
  key: string; name: string;
  kind: 'api' | 'mcp';
  status: 'placeholder' | 'enabled' | 'disabled';
  actionCatalog: { actionKey: string; riskLevel: RiskLevel; description: string }[];
}

export interface ApiConnection extends BaseDoc {          // collection apiConnections
  key: string; name: string;
  authMode: 'oauth2' | 'api_key' | 'service_account';
  status: 'placeholder' | 'enabled' | 'disabled';
  rateLimits?: { rpm?: number; daily?: number };
  actionCatalog: { actionKey: string; riskLevel: RiskLevel; description: string }[];
  healthStatus: 'unknown' | 'ok' | 'error'; lastTestedAt?: number;
}

export interface McpServer extends BaseDoc {              // collection mcpServers
  key: 'browser'|'filesystem'|'photoshop'|'after_effects'|'blender'|string;
  name: string; transport: 'stdio' | 'sse' | 'http'; endpointRef?: string;
  scope: 'global' | 'client';
  status: 'placeholder' | 'enabled' | 'disabled';
  capabilities: string[];
  riskDefaults: Record<string, RiskLevel>;
  lastHealthCheckAt?: number;
}

export interface Integration extends BaseDoc {            // per-client toggle
  clientId: string; provider: string;
  apiConnectionId?: string; mcpServerId?: string;
  enabled: boolean;
  healthStatus: 'unknown' | 'ok' | 'error'; lastTestedAt?: number;
  config: { accountId?: string; propertyId?: string; containerId?: string; siteUrl?: string };
}

export interface HubExecuteRequest {
  runId: string; agentId: string; clientId: string;
  connectorKey: string; actionKey: string; params: Record<string, unknown>;
}
export interface HubExecuteResult { ok: boolean; data?: unknown; error?: string; loggedAuditId: string; }
```

**Validation / invariants:** the union of `apiConnections` + `mcpServers` action catalogs is **the only universe of action keys** (import validation rule 3); `enabled` requires an active vault entry + passing `testConnection`; `disabled` refuses execution immediately; critical action keys appear in catalogs (for classification/UI) but have **no executor**; per-action `params` validated by the connector's zod `paramsSchema`.

---

## 7. Agent Import Family (§37)

```ts
export type AgentImportStatus =
  | 'uploaded' | 'parsed' | 'validation_failed' | 'pending_review'
  | 'approved' | 'rejected' | 'active' | 'archived';

export type MemoryAccessLevel = 'none' | 'read' | 'write' | 'read_write';

export interface AgentProfileDraft {
  name: string; jobTitle: string; department: string; purpose: string;
  responsibilities: string[]; skills: string[];
  allowedActions: string[]; forbiddenActions: string[]; approvalRequiredActions: string[];
  toolsRequired: string[]; mcpApiAccessRequired: string[];
  memoryAccess: {
    clientMemory: MemoryAccessLevel; campaignMemory: MemoryAccessLevel;
    agentMemory: MemoryAccessLevel; companyMemory: MemoryAccessLevel;
    marketMemory: MemoryAccessLevel;
  };
  inputRequirements: string[]; outputFormat: string;
  sops: string[]; qualityRules: string[]; riskRules: string[]; kpis: string[];
  errorHandling: string[]; escalationRules: string[]; exampleTasks: string[];
  systemPrompt: string; developerInstructions?: string; notes?: string;
}

export interface ValidationIssue {
  code: string;                      // 'MISSING_FIELD', 'UNKNOWN_TOOL', ...
  severity: 'error' | 'warning';    // any error ⇒ validation_failed
  field?: string; message: LocalizedText; suggestion?: string;
}

export interface AgentRiskReport {
  agentRiskLevel: RiskLevel;         // = max(risk of allowedActions); unknown action → high;
                                     // vault/billing/ownership capability ⇒ floor critical
  perActionRisks: { actionKey: string; riskLevel: RiskLevel }[];
  reasons: string[]; classifierVersion: string;
}

export interface AgentImport extends BaseDoc {
  uploadedBy: string; fileName: string;
  filePath: string;                  // 'agent-imports/{importId}/source.md'
  rawMarkdown: string;               // INTERNAL-ONLY: never client/agent readable
  extractedJson?: AgentProfileDraft;
  validationReport: ValidationIssue[];
  riskReport?: AgentRiskReport;
  status: AgentImportStatus;
  targetAgentId?: string;            // re-upload → versioning path
  qaReviewId?: string; approvalId?: string;
}

export interface AgentProfileVersion extends BaseDoc {    // IMMUTABLE
  agentId: string; version: number; importId: string;
  profileSnapshot: AgentProfile;
  activatedAt: number; activatedBy: string; supersededAt?: number;
}
export interface AgentPromptVersion extends BaseDoc {     // IMMUTABLE; bodies Owner/Admin-read only
  agentId: string; version: number; importId: string;
  systemPrompt: string; developerInstructions?: string;
  status: 'active' | 'superseded';
}
export interface AgentDefinitionDiff extends BaseDoc {
  agentId: string; fromVersion: number; toVersion: number; importId: string;
  fieldDiffs: { field: string; before: unknown; after: unknown; changeType: string }[];
  permissionDelta: { addedActions: string[]; removedActions: string[]; addedTools: string[]; memoryChanges: string[] };
  riskDelta: string;                 // permission EXPANSIONS require explicit Owner confirmation
}
```

**Status machine (§37.1):** `uploaded → parsed → (validation_failed) | pending_review → approved | rejected → active → archived`. Transitions written only by services/Functions; uploads Owner/Admin only, `.md` only, ≤ 1 MB.

**Validation:** the 12-rule engine (§37.3) verbatim — required fields; department must exist; tools must exist in the connector registry; critical actions in `allowedActions` are errors (auto-suggested to forbidden); allowed∩forbidden conflicts are errors (forbidden wins); risk ≥ medium actions must appear in `approvalRequiredActions`; duplicate name/key without `targetAgentId` is an error; excessive memory/tool permissions are warnings requiring explicit Owner acknowledgement; missing Output Format / Quality Rules / Escalation Rules (when high-risk actions present) are errors. Any error ⇒ `validation_failed`; warnings must each be acknowledged in the Activation Checklist.

---

## 8. Intelligence & Observability

### 8.1 Memory

```ts
export interface Memory extends BaseDoc {
  scope: 'client' | 'campaign' | 'agent' | 'company' | 'market';
  scopeId: string;                   // clientId | projectId | agentId | 'global' | marketKey
  kind: 'fact' | 'preference' | 'learning' | 'constraint' | 'result';
  content: string;
  sourceRunId?: string;
  confidence: number;                // 0–1
  tags: string[];
  embeddingRef?: string;             // reserved; embeddings deferred
  expiresAt?: number;                // market facts decay
}
```

**Invariants:** scope/scopeId pairing per Blueprint §15 (client→clientId, campaign→projectId, agent→agentId, company→'global', market→marketKey); cross-client leakage structurally prevented (context builder filters by `clientId`; client-scoped reads denied across clients); company memory never surfaces verbatim in client-facing output; conflicting entries resolved by recency × confidence; Learning Loop compacts duplicates and promotes repeated campaign learnings to market scope.

### 8.2 Prompt / SOP

```ts
export interface Prompt extends BaseDoc {
  key: string; name: string; version: number;
  agentRoleKeys: string[]; locale: Locale;
  template: string; variables: string[];
  status: 'draft' | 'active' | 'deprecated'; changelog: string[];
}
export interface Sop extends BaseDoc {
  key: string; name: LocalizedText; departmentKey: string;
  steps: { order: number; instruction: string; requiredToolKeys: string[] }[];
  appliesToAgentIds: string[]; version: number; status: 'draft' | 'active' | 'deprecated';
}
```

### 8.3 QaReview

```ts
export interface QaReview extends BaseDoc {
  runId: string; taskId: string;
  reviewerType: 'agent' | 'human'; reviewerId: string;
  checks: { key: 'policy' | 'brand' | 'data' | 'quality'; pass: boolean; notes?: string }[];
  verdict: 'pass' | 'fail' | 'rework';
  reworkInstructions?: string;
}
```

**Invariants:** every run that produced output passes QA before its task can be `done`; rework bounded to **3 cycles** then human escalation; high-risk outputs additionally re-confirmed by a human before client publication; verdicts feed `agents.performance`.

### 8.4 Report

```ts
export interface Report extends BaseDoc {
  type: 'executive' | 'client' | 'campaign' | 'agent' | 'qa' | 'finance' | 'revenue';
  clientId?: string; projectId?: string;
  period: { from: number; to: number };
  audience: 'internal' | 'client';
  status: 'generating' | 'ready' | 'failed';
  data: unknown;                     // summary JSON; client-audience payloads pass the ALLOW-LIST sanitizer
  filePath?: string;                 // optional PDF in FileStore
  generatedByAgentId?: string;
  publishedToPortal: boolean;
}
```

**Invariants:** client-audience payloads contain **zero** internal fields (costs, run logs, agent internals) — enforced by an allow-list serializer, never a deny-list; portal visibility requires `audience='client' && publishedToPortal=true && clientId == token.clientId`.

### 8.5 Notification / AuditLog / Billing / Settings

```ts
export interface Notification extends BaseDoc {
  userId: string;
  type: 'approval_pending' | 'run_failed' | 'qa_failed' | 'report_ready' | 'access_expiring' | string;
  title: LocalizedText; body: string; link?: string;
  read: boolean; readAt?: number;
}

export interface AuditLog {                                // create-only; NOT BaseDoc-mutable
  id: string; ts: number;
  actorType: 'user' | 'agent' | 'system'; actorId: string;
  action: string;                    // 'verb.noun', e.g. 'approval.decide'
  resourceType: string; resourceId: string;
  clientId?: string; riskLevel?: RiskLevel;
  before?: unknown; after?: unknown; // summaries, never full secrets/prompts
  ip?: string;
}

export interface Billing extends BaseDoc {
  clientId?: string; period: string;
  agentCostsUsd: number; apiCostsUsd: number;
  items: unknown[]; invoiceStatus?: string;
}

export interface Settings {                                // doc 'global'
  defaultLocale: Locale; themes: unknown;
  approvalDefaults: { riskMatrixOverrides?: Record<string, RiskLevel> };
  costCaps: { dailyUsd: number; perRunUsd: number };
  featureFlags: { phase6Integrations: boolean; creativeMcp: boolean };
}
```

**AuditLog invariants:** immutable (no update/delete in any adapter); `before`/`after` are summaries and must never contain secret values, raw markdown, or system prompt bodies.

---

## 9. Cross-Entity Validation Rules (system-wide)

| Rule | Statement | Source |
|---|---|---|
| V1 | Every client-owned doc carries `clientId`; every query on it filters by `clientId`. | Anti-Mess 6 |
| V2 | Action keys follow `provider.verb_noun` and must exist in the generated connector catalog (provisional `lib/actions/catalog.ts` until Phase 9). | §37.2, Phases doc |
| V3 | `task.riskLevel` = max risk of `requiredActions`; recomputed server-side at run time; display value never trusted. | §10 |
| V4 | Unknown action key classifies as **high** (fail-safe). | §11 |
| V5 | Forbidden lists are evaluated before allowed lists and win all conflicts. | §9 |
| V6 | Status fields with machines (Task, Run, Approval, AgentImport) accept only legal transitions; the transition map is defined once in `/types`. | §10/§11/§14/§37.1, Phases doc |
| V7 | Version snapshot collections are append-only; rollback = re-activation via approval, never edit. | §37.6 |
| V8 | No entity is hard-deleted; archive via `archivedAt`. | Anti-Mess 10 |
| V9 | `rawMarkdown`, `systemPrompt`, `developerInstructions` are internal-only fields, projected out of every client/agent-readable surface. | §37.7, Anti-Mess 14 |
