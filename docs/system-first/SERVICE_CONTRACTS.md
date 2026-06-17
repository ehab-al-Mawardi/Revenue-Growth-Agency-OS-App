# SERVICE_CONTRACTS.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 §2.2 (canonical flow), §11–§17, §20–§21, §37; `IMPLEMENTATION_PHASES.md` (phase scopes and seams).
**Purpose:** Backend-agnostic service contracts. Services contain all business logic and orchestrate repositories + infrastructure ports. They are the **only** writers of governed state. Cloud Functions (Blueprint §21) and Next.js API routes (§20) are thin hosts that invoke these contracts; under mock adapters the same contracts run in-process.
**Universal route discipline (Blueprint §20):** session check → RBAC `can()` → zod validation → service call → audit log. Routes never hold credentials.

---

## 1. Service Dependency Graph

```
AuthService ──→ IdentityProvider, UserRepository
RbacService ──→ (pure matrix; no I/O)

ClientService ───→ ClientRepository, AuditService, NotificationService
ProjectService ──→ ProjectRepository, ClientRepository, AuditService
TaskService ─────→ TaskRepository, ProjectRepository, AgentRegistryService, AuditService, NotificationService

AgentRegistryService ──→ AgentRepository, PromptRepository, SopRepository, AuditService
AgentImportService ────→ AgentImportRepository, ValidationEngine, RiskClassificationService,
                          Permission/Tool/MemoryMappers, ActionCatalogReader, QaService,
                          AgentActivationApprovalRepository, AgentVersionRepository,
                          AgentRegistryService, FileStore, AuditService, NotificationService

RunOrchestrationService ─→ AgentRunRepository, TaskService, PermissionCheckService,
                            RiskClassificationService, ApprovalService, AgentRunnerService,
                            QaService, CostService, AuditService, NotificationService
PermissionCheckService ──→ AgentRepository, IntegrationRepository, ActionCatalogReader, CostService
RiskClassificationService→ ActionCatalogReader, SettingsRepository (tenant overrides)
ApprovalService ─────────→ ApprovalRepository, RbacService, AuditService, NotificationService, Clock
AgentRunnerService ──────→ LlmProvider, ContextBuilderService, HubExecutionService, CostService, AgentRunRepository
ContextBuilderService ───→ PromptRepository, SopRepository, MemoryService
HubExecutionService ─────→ ActionCatalogReader, IntegrationRepository, VaultService(resolve),
                            ConnectorExecutors, AuditService, VaultRepository(usage)
VaultService ────────────→ VaultRepository, VaultStatusRepository, SecretStore, AuditService, NotificationService
QaService ───────────────→ QaReviewRepository, TaskService, AgentRegistryService(perf/error), MemoryService, AuditService
MemoryService ───────────→ MemoryRepository, AgentRepository(memoryAccess)
ReportService ───────────→ ReportRepository, [Task/Run/Billing/Audit repositories read-only],
                            ReportSanitizer, FileStore, AuditService, NotificationService
AuditService ────────────→ AuditLogRepository
NotificationService ─────→ NotificationRepository / NotificationSink
CostService ─────────────→ AgentRunRepository, BillingRepository, SettingsRepository
SchedulerService ────────→ ApprovalService, VaultService, ReportService, CostService,
                            AgentRegistryService, MemoryService(learning loop)
```

No cycles: governance services (Permission, Risk, Approval) never depend on the runner; the runner depends on them.

---

## 2. Foundation Services

### 2.1 AuthService

```ts
export interface AuthService {
  mintSession(idToken: string): Promise<{ cookie: string; claims: SessionClaims }>;
  verifySession(cookie: string): Promise<SessionClaims | null>;
  invite(ctx: ActorContext, invite: { email: string; roleKey: RoleKey; clientId?: string; departmentId?: string }): Promise<{ inviteToken: string }>;
  acceptInvite(token: string, profile: { displayName: string; locale: Locale }): Promise<User>;
  changeRole(ctx: ActorContext, userId: string, roleKey: RoleKey): Promise<void>; // re-issues claims; forces token refresh
}
```
**Invariants:** Owner/Admin only for invite/changeRole (`users.manage`); roles only via this service (never generic update); `clientId` claim set iff role `client`.
**Audit:** `user.invite`, `user.accept_invite`, `user.role_change` (before/after roleKey).

### 2.2 RbacService

```ts
export interface RbacService {
  can(claims: SessionClaims, permission: string, resource?: { clientId?: string; teamUserIds?: string[]; ownerId?: string }): boolean;
  // Implements the §8 matrix exactly, incl. 🔒 scope resolution (own/assigned via team membership / clientId / self).
  requiredRoleFor(riskLevel: RiskLevel): 'manager' | 'owner' | 'blocked';   // medium→manager, high→owner, critical→blocked
}
```
**Invariants:** pure and deterministic; the full role×permission table is unit-tested; mirrored later in Firestore rules via claims — `can()` and rules must never diverge (single matrix source `lib/rbac/matrix.ts`).

### 2.3 AuditService

```ts
export interface AuditService {
  write(entry: { actorType: 'user'|'agent'|'system'; actorId: string; action: string;
                 resourceType: string; resourceId: string; clientId?: string;
                 riskLevel?: RiskLevel; before?: unknown; after?: unknown; ip?: string }): Promise<{ auditId: string }>;
}
```
**Invariants:** the single `auditWrite` path (Anti-Mess 11); summaries only — scrubs secret values, prompt bodies, raw markdown before persisting; never throws into the caller's main flow in a way that silently drops the entry (audit failure fails the mutation).

---

## 3. Management Services

### 3.1 ClientService / ProjectService / TaskService

```ts
export interface ClientService {
  create(ctx: ActorContext, input: NewClientInput): Promise<Client>;       // also seeds onboarding checklist
  update(ctx: ActorContext, id: string, patch: ClientPatch): Promise<Client>; // AM limited fields per §22
  completeOnboardingItem(ctx: ActorContext, clientId: string, itemKey: string): Promise<Client>;
  archive(ctx: ActorContext, id: string): Promise<void>;
}

export interface ProjectService {
  create(ctx: ActorContext, input: NewProjectInput): Promise<Project>;
  update(ctx: ActorContext, id: string, patch: ProjectPatch): Promise<Project>;
  setTeam(ctx: ActorContext, id: string, team: { teamUserIds: string[]; teamAgentIds: string[] }): Promise<Project>;
}

export interface TaskService {
  create(ctx: ActorContext, input: NewTaskInput): Promise<Task>;
  // riskLevel/requiresApproval computed here via RiskClassificationService from requiredActions — never accepted from input.
  transition(ctx: ActorContext, taskId: string, to: TaskStatus): Promise<Task>;
  assign(ctx: ActorContext, taskId: string, assignee: { agentId?: string; userId?: string; reviewerUserId?: string }): Promise<Task>;
  // Assignment validator: agentId must be an ACTIVE agent whose backing import (if any) is 'active' (§37.1);
  // reviewer defaults to agent.managerUserId; assignment to an agent triggers run creation (event → RunOrchestrationService).
}
```
**Audit:** `client.create/update/archive`, `client.onboarding_item_done`, `project.create/update/team_change`, `task.create/transition/assign` — every mutation.
**Notifications:** assignment, onboarding completion to AM.

---

## 4. Governance Services (the gate)

### 4.1 RiskClassificationService

```ts
export interface RiskClassificationService {
  classifyAction(actionKey: string): RiskLevel;
  // ACTION_RISK seeded from the Approval Matrix; tenant overrides from settings.approvalDefaults;
  // UNKNOWN ACTION → 'high' (fail-safe, §11). Server is authoritative; recomputed at run time.
  classifyTask(requiredActions: string[]): RiskLevel;       // = max(per-action)
  classifyAgent(allowedActions: string[]): AgentRiskReport; // §37.4: max(allowed), category floors
  // (any vault/billing/ownership-touching capability ⇒ critical), reasons + classifierVersion recorded.
}
```

### 4.2 PermissionCheckService

```ts
export interface PermissionCheckService {
  checkRun(input: { task: Task; agent: AgentProfile; clientId: string }): Promise<
    | { ok: true }
    | { ok: false; reasonCode: 'forbidden_action' | 'action_not_allowed' | 'tool_not_granted'
                            | 'tool_not_enabled' | 'cost_cap' | 'agent_not_active' | 'missing_access' }>;
  // Per §14.1: requiredActions ⊆ agent.allowedActions; requiredActions ∩ agent.forbiddenActions = ∅
  // (forbidden wins, checked FIRST); requiredTools ⊆ agent.toolAccess ∩ client-enabled integrations;
  // cost caps not exhausted; fails BEFORE any LLM spend.
}
```

### 4.3 ApprovalService

```ts
export interface ApprovalService {
  request(ctx: ActorContext, req: { runId?: string; taskId: string; clientId: string; actionKey: string;
          riskLevel: RiskLevel; requestedByAgentId: string; payloadSummary: string; payloadRef?: string }): Promise<Approval>;
  // low → auto-create with status 'approved', decider 'system', full audit trail;
  // medium → requiredRole 'manager'; high → 'owner'; critical → NEVER creates a decidable approval
  // (caller must route the run to blocked_manual_only and notify the Owner).
  decide(ctx: ActorContext, approvalId: string,
         decision: { status: 'approved' | 'rejected'; reason?: string; conditions?: string }): Promise<Approval>;
  // Server-side role verification vs requiredRole (medium = Manager+, high = Owner; Admin-high only via
  // settings flag). Rejection requires reason. Conditions are injected into the resumed run context.
  rework(ctx: ActorContext, originalApprovalId: string, revised: { payloadSummary: string; payloadRef?: string }): Promise<Approval>;
  // New approval doc; original keeps history with link. Bounded by the QA 3-cycle rule upstream.
  sweepExpired(ctx: ActorContext): Promise<number>;   // 72h default → 'expired'; parked runs → failed (approval_expired)
}
```
**Audit:** `approval.request`, `approval.decide` (incl. auto), `approval.expire`, `approval.rework` — each also appends `history[]`.
**Notifications:** `approval_pending` to the role queue; decision result to the requesting agent's manager.

---

## 5. Runtime Services

### 5.1 RunOrchestrationService

```ts
export interface RunOrchestrationService {
  createRunForTask(ctx: ActorContext, taskId: string): Promise<AgentRun>;       // onTaskAssigned host
  advance(ctx: ActorContext, runId: string): Promise<AgentRun>;                 // onRunCreated host: drives §2.2 pipeline
  // pending → permission check → risk classify →
  //   critical: status 'blocked_manual_only' + Owner notification (terminal)
  //   medium/high: ApprovalService.request → status 'awaiting_approval' (parked)
  //   low/approved: → 'running' → AgentRunnerService.execute
  onApprovalDecided(ctx: ActorContext, approvalId: string): Promise<void>;      // resume or reject parked run
  onRunCompleted(ctx: ActorContext, runId: string): Promise<void>;              // → QaService.open, perf counters, cost rollup
  triggerManualRun(ctx: ActorContext, taskId: string): Promise<AgentRun>;       // Owner/Manager (POST /api/runs)
  getMediatedRun(ctx: ActorContext, runId: string): Promise<RedactedRun>;       // strips internals for non-admin (GET /api/runs/[id])
}
```
**Invariants:** the pipeline order is fixed and unskippable; no code path reaches `HubExecutionService` without a decided (or auto-approved) approval; client role never reads runs (the mediated read is for internal non-admin roles).

### 5.2 ContextBuilderService / AgentRunnerService

```ts
export interface ContextBuilderService {
  build(run: AgentRun, agent: AgentProfile, task: Task, approvalConditions?: string): Promise<{
    systemPrompt: string;            // from Prompt Library via agent.promptId
    sops: Sop[];                     // agent.sopIds
    memories: Memory[];              // top-N scoped via MemoryService — STRUCTURALLY filtered by clientId
    inputSummary: string;            // task brief
    manifest: AgentRun['context'];   // stored on the run for reproducibility
  }>;
}

export interface AgentRunnerService {
  execute(ctx: ActorContext, runId: string): Promise<AgentRun>;
  // LLM receives tool definitions ONLY for run.toolBindings; every model tool call routes to
  // HubExecutionService — the model NEVER receives credentials or raw endpoints (Anti-Mess 4).
  // Streams steps to AgentRunRepository.appendStep; CostService meters every step;
  // cap breach → abort, status 'failed', reason 'cost_cap'. Outputs: drafts → FileStore,
  // executions → audit refs; finish → status 'qa_review'.
}
```

### 5.3 HubExecutionService (the only door)

```ts
export interface HubExecutionService extends HubExecutor {
  execute(req: HubExecuteRequest): Promise<HubExecuteResult>;
  // Sequence (server-side only — the executeHubAction host):
  // 1. Resolve connector from registries; status must be 'enabled' (MVP: 'mock'; placeholders → NOT_IMPLEMENTED).
  // 2. Verify integration enabled for req.clientId.
  // 3. Verify critical boundary: ActionCatalogReader.hasExecutor(actionKey) — critical keys THROW (no executor exists).
  // 4. Resolve credentials via VaultService.resolveForRun (allowedAgentIds + allowedActions checks inside).
  // 5. Validate params against the connector action's zod paramsSchema.
  // 6. Execute via ConnectorExecutor; idempotent reads retried (exp backoff, max 3); writes never auto-retried
  //    without idempotency keys; per-connector rate limits applied.
  // 7. Log: run step + auditLogs entry (loggedAuditId) + vault usage append. Every call, success or failure.
  testConnection(ctx: ActorContext, connectorKey: string): Promise<{ ok: boolean; error?: string }>;
  toggle(ctx: ActorContext, connectorKey: string, enabled: boolean): Promise<void>;  // Owner/Admin; audit-logged; disable = immediate refusal
}
```

### 5.4 VaultService

```ts
export interface VaultService {
  submitSecret(ctx: ActorContext, input: { clientId: string; provider: string; label: string;
               accessType: VaultEntry['accessType']; value: string; scopes: string[];
               allowedAgentIds: string[]; allowedActions: string[]; expiresAt?: number }): Promise<{ entryId: string }>;
  // Value → SecretStore ONLY; vault doc gets secretRef; value never echoed, never logged, never persisted elsewhere.
  requestAccess(ctx: ActorContext, req: { clientId: string; provider: string; reason: string }): Promise<VaultEntry>; // 'requested' stub + Owner/AM notification
  revoke(ctx: ActorContext, entryId: string): Promise<void>;   // immediate; blocks in-flight resolution; secret destroy is an explicit admin action
  resolveForRun(server: ActorContext, q: { entryProvider: string; clientId: string; runId: string;
                agentId: string; actionKey: string }): Promise<{ credential: string }>;
  // CALLABLE ONLY from HubExecutionService context. Verifies status 'active', agentId ∈ allowedAgentIds,
  // actionKey ∈ allowedActions; records usage; returns FORBIDDEN otherwise. Missing entry ⇒ caller fails
  // the run with 'missing_access' + requestAccess stub.
  sweepExpiring(ctx: ActorContext): Promise<void>;             // expire + 'access_expiring' notification 7 days prior
}
```

### 5.5 QaService

```ts
export interface QaService {
  open(ctx: ActorContext, runId: string): Promise<QaReview>;   // reviewerType 'agent' (QA Agent) or 'human' for high-risk
  submitVerdict(ctx: ActorContext, reviewId: string, verdict: {
    checks: QaReview['checks']; verdict: 'pass' | 'fail' | 'rework'; reworkInstructions?: string }): Promise<QaReview>;
  // pass → task 'done' + report hook + memory-write hook;
  // fail → run 'failed', manager notified, agent errorHistory append;
  // rework → task 'rework' with instructions fed back; MAX 3 cycles then human escalation.
}
```

### 5.6 MemoryService

```ts
export interface MemoryService {
  readForRun(server: ActorContext, q: { agent: AgentProfile; clientId: string; projectId?: string;
             tags?: string[]; topN: number }): Promise<Memory[]>;
  // Resolves scope pairs from agent.memoryAccess (clientScoped ⇒ only the run's clientId);
  // cross-client requests fail closed; company memory readable by internal agents only and
  // NEVER passed through to client-facing output verbatim.
  writeLearning(server: ActorContext, w: { agent: AgentProfile; scope: Memory['scope']; scopeId: string;
               kind: Memory['kind']; content: string; sourceRunId: string; confidence: number; tags: string[] }): Promise<Memory>;
  // Verifies the agent's memoryAccess grants write on that scope.
  runLearningLoop(ctx: ActorContext): Promise<void>;           // scheduled: compact duplicates, promote campaign→market
}
```

---

## 6. Agent Import Service (§37)

```ts
export interface AgentImportService {
  registerUpload(ctx: ActorContext, file: { fileName: string; bytes: Buffer }): Promise<AgentImport>;
  // Owner/Admin only; .md only; ≤1MB; FileStore path agent-imports/{importId}/source.md; status 'uploaded'.
  parse(ctx: ActorContext, importId: string): Promise<AgentImport>;
  // Heading-keyed section map, list-aware, fenced blocks verbatim (System Prompt / Developer Instructions);
  // unknown headings → notes + warning; unparseable → 'validation_failed'.
  extract(ctx: ActorContext, importId: string): Promise<AgentProfileDraft>;     // zod-validated draft
  validate(ctx: ActorContext, importId: string): Promise<AgentValidationReport>;
  // The 12 rules of §37.3 exactly; any 'error' ⇒ 'validation_failed' + full report; activation impossible
  // until a corrected re-upload (new import doc; original archived). Warnings require checklist acknowledgement.
  classifyRisk(ctx: ActorContext, importId: string): Promise<AgentRiskReport>;  // §37.4 incl. category floors
  mapToProfile(ctx: ActorContext, importId: string): Promise<{ draftProfile: AgentProfile; mapperNotes: string[] }>;
  // Permission Mapper: requested actions ∩ system action catalog (requests, never grants — Anti-Mess 13);
  // Tool Mapper: requested tools ∩ registered connectors (unknown tool = error);
  // Memory Mapper: 5-level matrix → §9 memoryAccess, least privilege, clientScoped unless Owner overrides;
  // approvalRequiredActions ⇒ per-agent risk floor ≥ medium; cost limits default from settings.costCaps.
  comment(ctx: ActorContext, importId: string, body: string): Promise<void>;    // Manager+
  approve(ctx: ActorContext, importId: string, checklist: { warningsAcknowledged: string[];
          costLimits: AgentProfile['costLimits']; managerUserId: string }): Promise<AgentActivationApproval>;
  reject(ctx: ActorContext, importId: string, reason: string): Promise<void>;   // reason mandatory
  activate(ctx: ActorContext, importId: string): Promise<AgentProfile>;
  // ONLY after an approved agentActivationApprovals doc — no shortcut path exists (tested);
  // high-risk agents: Owner decision (Admin only via settings flag); CRITICAL-risk agents: REFUSED —
  // direct to manual Owner creation (§11: critical = manual only).
  // Writes version snapshots + diff (re-upload), atomically swaps the live agents doc, marks previous
  // supersededAt — the active version is never mutated before approval (§37.6).
  rollback(ctx: ActorContext, agentId: string, toVersion: number): Promise<AgentActivationApproval>;
  // Re-activation of a prior snapshot THROUGH the same approval flow — never a direct write.
}
```
**Audit (every step, §37.6):** `agentImport.uploaded`, `.parsed`, `.validation_passed`, `.validation_failed`, `.risk_classified`, `.permissions_mapped`, `.tools_mapped`, `.qa_reviewed`, `.approved`, `.rejected`, `.activated`, `.archived`, `.version_updated` — each with `importId`, `agentId?`, before/after summary.
**Hard denials:** client and ai_agent contexts get FORBIDDEN on every method; an agent can never upload, modify its own profile, expand its own permissions, or activate anything; the runtime never exposes import endpoints as tools.

---

## 7. Reporting, Cost, Scheduling

```ts
export interface ReportSanitizer {
  sanitizeClientPayload(internal: unknown): unknown;
  // ALLOW-LIST serialization (never deny-list): output provably contains zero internal fields —
  // no costs, run logs, agent internals, prompts, company memory. Structural CI test target.
}

export interface ReportService {
  generate(ctx: ActorContext, req: { type: Report['type']; clientId?: string; projectId?: string;
           period: { from: number; to: number }; audience: 'internal' | 'client' }): Promise<Report>;
  publishToPortal(ctx: ActorContext, reportId: string, publish: boolean): Promise<Report>;  // audit-logged; 'report_ready' notification
  download(ctx: ActorContext, reportId: string): Promise<{ url: string }>;                  // visibility per RBAC matrix
}

export interface CostService {
  meterStep(server: ActorContext, runId: string, cost: { tokensIn: number; tokensOut: number; usd: number }): Promise<
    { withinCaps: true } | { withinCaps: false; breached: 'perRun' | 'daily' | 'monthly' | 'globalDaily' }>;
  rollupDaily(ctx: ActorContext): Promise<void>;     // billing docs per client + global; next-day cap enforcement
}

export interface SchedulerService {                  // hosts: scheduled Functions (later) / cron-in-process (mock)
  hourly(): Promise<void>;                           // ApprovalService.sweepExpired + VaultService.sweepExpiring
  daily(): Promise<void>;                            // reports, performance rollups, cost rollups, learning loop, queue sweep
}

export interface NotificationService {
  send(ctx: ActorContext, n: { userId: string; type: string; title: LocalizedText; body: string; link?: string }): Promise<void>;
  markRead(ctx: ActorContext, notificationId: string): Promise<void>;
}
```

---

## 8. Service-Level Error Taxonomy

| Code | Meaning | Typical emitter |
|---|---|---|
| `FORBIDDEN` | RBAC/scoping denial | every service via `can()` / repository denial |
| `INVALID_TRANSITION` | illegal status-machine edge | Task/Run/Approval/Import services |
| `RISK_BLOCKED` | critical action — manual only | RunOrchestration, ApprovalService, HubExecution, AgentImport.activate |
| `APPROVAL_REQUIRED` | medium+ action awaiting decision | RunOrchestration |
| `APPROVAL_EXPIRED` | 72h sweep terminated the request | ApprovalService → run `failed` |
| `COST_CAP` | per-run/daily/monthly/global cap breached | CostService → run `failed` |
| `MISSING_ACCESS` | no active vault entry for the provider | VaultService.resolveForRun → run paused + request stub |
| `ACCESS_REVOKED` | entry revoked (incl. in-flight) | VaultService / HubExecution |
| `NOT_IMPLEMENTED` | placeholder connector executed | HubExecution (MVP-clean) |
| `VALIDATION_FAILED` | zod/12-rule failure | all services / AgentImportService |
| `REWORK_LIMIT` | 3 rework cycles exhausted → human escalation | QaService |

Errors are coded, localized (`LocalizedText` messages where user-facing), audit-logged where they terminate a governed flow (run failure, approval expiry, blocked critical), and never include secret values or internal prompt bodies in their payloads.
