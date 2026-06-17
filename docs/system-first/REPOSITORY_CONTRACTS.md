# REPOSITORY_CONTRACTS.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 §6 (collections + indexes), §22 (security rules plan), §12, §37; `IMPLEMENTATION_PHASES.md` (seam/interface conventions).
**Purpose:** Backend-agnostic persistence contracts. Services depend on these interfaces only. Two adapter families implement them: **mock (in-memory + fixtures) now**, **Firestore (typed converters + security rules per §22) later**. The interfaces deliberately mirror Firestore's document/query model so the later adapter is a thin mapping, while remaining implementable over any document store.
**Scope note:** These are contracts only — method signatures, invariants, and query shapes. No implementation.

---

## 1. Conventions

### 1.1 Caller context

Every repository method takes an `ActorContext` as its first argument. Repositories use it for **scoping and invariant enforcement**, mirroring what Firestore rules will enforce later, so mock-backed tests exercise the same denials.

```ts
export interface ActorContext {
  actorType: 'user' | 'agent' | 'system';
  actorId: string;
  roleKey?: RoleKey;                 // from session claims (users)
  clientId?: string;                 // from session claims (client role)
  isServer: boolean;                 // true for service/Function execution paths
}
```

Repositories enforce **structural** invariants (tenancy, immutability, server-only fields). Business authorization (`can()`, approval routing) lives in services per `SERVICE_CONTRACTS.md` — repositories are the last line of defense, not the first.

### 1.2 Generic shapes

```ts
export interface QueryPage<T> { items: T[]; cursor?: string; }   // every list is paginated — no unbounded queries

export interface ListOptions {
  limit: number;                     // REQUIRED (no unbounded queries; review rule)
  cursor?: string;
  orderBy?: { field: string; dir: 'asc' | 'desc' }[];
  includeArchived?: boolean;         // default false
}

export interface RepoError extends Error {
  code: 'NOT_FOUND' | 'FORBIDDEN' | 'IMMUTABLE' | 'CONFLICT'
      | 'INVALID_TRANSITION' | 'SERVER_ONLY_FIELD' | 'VALIDATION';
}
```

### 1.3 Base repository

```ts
export interface Repository<T extends BaseDoc> {
  getById(ctx: ActorContext, id: string): Promise<T | null>;
  create(ctx: ActorContext, data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Promise<T>;
  update(ctx: ActorContext, id: string, patch: Partial<T>): Promise<T>;   // rejects server-only fields for non-server ctx
  archive(ctx: ActorContext, id: string): Promise<void>;                  // sets archivedAt; NEVER deletes (Anti-Mess 10)
  list(ctx: ActorContext, opts: ListOptions): Promise<QueryPage<T>>;
}
```

**Universal invariants (all repositories, both adapters):**
1. No `delete` method exists anywhere except where a Function-only destroy is Blueprint-specified (secret destruction lives in `SecretStore`, not a repository).
2. `createdAt`/`updatedAt`/`createdBy` are repository-managed; callers cannot set them.
3. All writes validate against the entity's zod schema before persisting (Anti-Mess 9: typed converters).
4. Every list method requires `limit`; adapters must support the composite query shapes listed in §1.4 (Firestore: composite indexes; mock: in-memory filtering with identical semantics).
5. Repositories never write audit entries themselves; the calling service does (single `auditWrite` path, Anti-Mess 11). Exception: `VaultUsage` appends, which the Hub executor writes as part of resolution.

### 1.4 Required query shapes (→ Firestore composite indexes, Blueprint §6)

`tasks(clientId, status, priority)` · `agentRuns(status, createdAt)` · `approvals(status, requiredRole, createdAt)` · `notifications(userId, read, createdAt)` · `memories(scope, scopeId, createdAt)` · `auditLogs(clientId, ts)`.

---

## 2. Identity & Organization Repositories

```ts
export interface UserRepository extends Repository<User> {
  getByEmail(ctx: ActorContext, email: string): Promise<User | null>;
  listByRole(ctx: ActorContext, roleKey: RoleKey, opts: ListOptions): Promise<QueryPage<User>>;
  listByClient(ctx: ActorContext, clientId: string, opts: ListOptions): Promise<QueryPage<User>>;
  // Role changes are NOT a generic update: only the server path may change roleKey/roleId
  // (claims re-issue is a service concern; repository rejects roleKey patches from non-server ctx).
}

export interface RoleRepository extends Repository<Role> {
  getByKey(ctx: ActorContext, key: RoleKey): Promise<Role | null>;
  // Invariant: isSystem roles — key and isSystem are immutable; archive forbidden for the 12 seeded roles.
}

export interface DepartmentRepository extends Repository<Department> {
  getByKey(ctx: ActorContext, key: string): Promise<Department | null>;
  listByType(ctx: ActorContext, type: Department['type'], opts: ListOptions): Promise<QueryPage<Department>>;
}
```

**Scoping (mirrors §22):** users — self-read always; Owner/Admin all; Manager team; self-update limited to profile fields (locale, theme, displayName, photoURL).

---

## 3. Client / Project / Task Repositories

```ts
export interface ClientRepository extends Repository<Client> {
  listByStatus(ctx: ActorContext, status: Client['status'], opts: ListOptions): Promise<QueryPage<Client>>;
  updateChecklistItem(ctx: ActorContext, clientId: string, itemKey: string, done: boolean): Promise<Client>;
  // progress recomputed inside this method; never accepted from callers.
}

export interface ProjectRepository extends Repository<Project> {
  listByClient(ctx: ActorContext, clientId: string, opts: ListOptions): Promise<QueryPage<Project>>;
  listByTeamMember(ctx: ActorContext, userId: string, opts: ListOptions): Promise<QueryPage<Project>>;
  // Team membership queries back the 🔒 (own/assigned scope) checks in the RBAC matrix.
}

export interface TaskRepository extends Repository<Task> {
  listByClient(ctx: ActorContext, clientId: string, filter: { status?: TaskStatus; priority?: Task['priority'] }, opts: ListOptions): Promise<QueryPage<Task>>;
  listByProject(ctx: ActorContext, projectId: string, opts: ListOptions): Promise<QueryPage<Task>>;
  listAgentQueue(ctx: ActorContext, agentId: string, opts: ListOptions): Promise<QueryPage<Task>>;
  // = tasks where assignedAgentId == agentId and status in ['assigned','in_progress'],
  //   ordered priority desc, dueDate asc (Blueprint §9 taskQueue: derived, never stored).
  transition(ctx: ActorContext, taskId: string, to: TaskStatus, meta?: { byId: string }): Promise<Task>;
  // Validates against the single §10 transition map; INVALID_TRANSITION otherwise.
  // 'cancelled' only for Owner/Admin/Manager ctx. 'ready' requires all dependencies 'done'.
  setServerFields(ctx: ActorContext, taskId: string,
    fields: Partial<Pick<Task, 'riskLevel' | 'requiresApproval' | 'approvalId' | 'qa'>>): Promise<Task>;
  // ctx.isServer REQUIRED; mirrors §22 "server-only fields writable only by Functions".
}
```

**Tenancy invariant:** all three repositories reject any read/write where `ctx.roleKey === 'client' && ctx.clientId !== doc.clientId` (or where the client would receive non-safe fields — adapters project safe fields for client reads per §22).

---

## 4. Agent Workforce Repositories

```ts
export interface AgentRepository extends Repository<AgentProfile> {
  getByKey(ctx: ActorContext, key: string): Promise<AgentProfile | null>;
  listByDepartment(ctx: ActorContext, departmentKey: string, opts: ListOptions): Promise<QueryPage<AgentProfile>>;
  listAssignable(ctx: ActorContext, opts: ListOptions): Promise<QueryPage<AgentProfile>>;   // status === 'active' only
  updatePerformance(ctx: ActorContext, agentId: string, perf: AgentProfile['performance']): Promise<void>; // server-only (rollup)
  appendError(ctx: ActorContext, agentId: string, err: { runId: string; ts: number; errorClass: string; message: string }): Promise<void>;
  listErrors(ctx: ActorContext, agentId: string, opts: ListOptions): Promise<QueryPage<{ runId: string; ts: number; errorClass: string; message: string }>>;
  // Writes: Owner/Admin (or server) only. ai_agent ctx may read ONLY its own profile (🔒 self).
}

export interface AgentRunRepository extends Repository<AgentRun> {
  listByStatus(ctx: ActorContext, status: RunStatus, opts: ListOptions): Promise<QueryPage<AgentRun>>;
  listByTask(ctx: ActorContext, taskId: string, opts: ListOptions): Promise<QueryPage<AgentRun>>;
  listByAgent(ctx: ActorContext, agentId: string, opts: ListOptions): Promise<QueryPage<AgentRun>>;
  appendStep(ctx: ActorContext, runId: string, step: RunStep): Promise<void>;
  // Adapter must spill to a steps subcollection past a configured cap (1MB doc risk, §34) —
  // both storage layouts readable through listSteps().
  listSteps(ctx: ActorContext, runId: string, opts: ListOptions): Promise<QueryPage<RunStep>>;
  transition(ctx: ActorContext, runId: string, to: RunStatus, meta?: { error?: string }): Promise<AgentRun>;
  updateCost(ctx: ActorContext, runId: string, cost: AgentRun['cost']): Promise<void>;
  // ALL writes require ctx.isServer (runs are Functions-only writes, §22).
  // HARD DENIAL: any ctx with roleKey 'client' gets FORBIDDEN on every method — clients never read runs.
}

export interface ApprovalRepository extends Repository<Approval> {
  listPending(ctx: ActorContext, requiredRole: 'manager' | 'owner', opts: ListOptions): Promise<QueryPage<Approval>>;
  listByClient(ctx: ActorContext, clientId: string, opts: ListOptions): Promise<QueryPage<Approval>>;
  listClientVisible(ctx: ActorContext, clientId: string, opts: ListOptions): Promise<QueryPage<Approval>>; // portal: flagged docs only
  decide(ctx: ActorContext, approvalId: string,
         decision: { status: 'approved' | 'rejected'; deciderUserId: string; reason?: string; conditions?: string }): Promise<Approval>;
  // ctx.isServer required (decisions only via API/Function); appends history; reason mandatory on rejection.
  expireOlderThan(ctx: ActorContext, ts: number): Promise<number>;     // sweeper; pending → expired
  appendHistory(ctx: ActorContext, approvalId: string, ev: { ts: number; event: string; byId: string }): Promise<void>;
  // Direct status patches via update() are rejected with SERVER_ONLY_FIELD — decide()/expire are the only paths.
}
```

---

## 5. Vault & Hub Registry Repositories

```ts
export interface VaultRepository extends Repository<VaultEntry> {
  listByClient(ctx: ActorContext, clientId: string, opts: ListOptions): Promise<QueryPage<VaultEntry>>;
  listExpiring(ctx: ActorContext, withinMs: number, opts: ListOptions): Promise<QueryPage<VaultEntry>>;
  setStatus(ctx: ActorContext, id: string, status: VaultEntry['status']): Promise<VaultEntry>;  // server-only
  recordUsage(ctx: ActorContext, id: string, u: { ts: number; runId: string; agentId: string; actionKey: string; ok: boolean }): Promise<void>;
  listUsage(ctx: ActorContext, id: string, opts: ListOptions): Promise<QueryPage<{ ts: number; runId: string; agentId: string; actionKey: string; ok: boolean }>>;
  // HARD DENIALS: client role gets FORBIDDEN on every method of THIS repository (clients use vaultStatus);
  // secretRef is returned only to server ctx; creation only via the vault service (secret already in SecretStore).
}

export interface VaultStatusRepository {   // projection, read-mostly
  listForClient(ctx: ActorContext, clientId: string, opts: ListOptions): Promise<QueryPage<{
    id: string; provider: string; label: string; status: VaultEntry['status']; expiresAt?: number;
  }>>;
  upsertFromEntry(ctx: ActorContext, entry: VaultEntry): Promise<void>;  // server-only projection sync; strips secretRef structurally
}

export interface ApiConnectionRepository extends Repository<ApiConnection> {
  getByKey(ctx: ActorContext, key: string): Promise<ApiConnection | null>;
  setStatus(ctx: ActorContext, key: string, status: ApiConnection['status']): Promise<void>;      // Owner/Admin via API only
  setHealth(ctx: ActorContext, key: string, health: ApiConnection['healthStatus']): Promise<void>; // server-only
}

export interface McpServerRepository extends Repository<McpServer> {
  getByKey(ctx: ActorContext, key: string): Promise<McpServer | null>;
}

export interface IntegrationRepository extends Repository<Integration> {
  getForClientProvider(ctx: ActorContext, clientId: string, provider: string): Promise<Integration | null>;
  listEnabledForClient(ctx: ActorContext, clientId: string, opts: ListOptions): Promise<QueryPage<Integration>>;
  // Backs the permission check: agent toolAccess ⊆ enabled connectors for the client.
}

export interface ActionCatalogReader {     // read-only view over the registries — the single universe of action keys
  getRisk(actionKey: string): RiskLevel | undefined;       // undefined ⇒ caller treats as 'high' (fail-safe)
  hasExecutor(actionKey: string): boolean;                 // ALWAYS false for critical actions
  listConnectorKeys(): string[];
  listActions(connectorKey: string): { actionKey: string; riskLevel: RiskLevel; description: string }[];
}
```

---

## 6. Agent Import Repositories (§37)

```ts
export interface AgentImportRepository extends Repository<AgentImport> {
  listByStatus(ctx: ActorContext, status: AgentImportStatus, opts: ListOptions): Promise<QueryPage<AgentImport>>;
  listForAgent(ctx: ActorContext, targetAgentId: string, opts: ListOptions): Promise<QueryPage<AgentImport>>;
  transition(ctx: ActorContext, importId: string, to: AgentImportStatus): Promise<AgentImport>;
  // ctx.isServer required for ALL transitions (§37.1: written only by Functions).
  // Reads: Owner/Admin full. Manager: read with rawMarkdown/systemPrompt/developerInstructions projected OUT.
  // client and ai_agent ctx: FORBIDDEN on every method.
  addComment(ctx: ActorContext, importId: string, comment: { byId: string; ts: number; body: string }): Promise<void>; // Manager+
}

export interface AgentValidationReportRepository extends Repository<AgentValidationReport> {
  getByImport(ctx: ActorContext, importId: string): Promise<AgentValidationReport | null>;
}
export interface AgentRiskReportRepository extends Repository<AgentRiskReport & BaseDoc & { importId: string }> {
  getByImport(ctx: ActorContext, importId: string): Promise<(AgentRiskReport & BaseDoc) | null>;
}
export interface AgentActivationApprovalRepository extends Repository<AgentActivationApproval> {
  getByImport(ctx: ActorContext, importId: string): Promise<AgentActivationApproval | null>;
  decide(ctx: ActorContext, id: string, decision: { status: 'approved' | 'rejected'; deciderUserId: string; reason?: string }): Promise<AgentActivationApproval>;
  // Owner/Admin via API/Function only; NEVER auto-approved; high-risk agents: Owner only (settings flag may extend to Admin).
}

export interface AgentVersionRepository {
  // IMMUTABLE APPEND-ONLY STORE — no update/archive of written versions in any adapter.
  appendProfileVersion(ctx: ActorContext, v: Omit<AgentProfileVersion, 'id' | 'createdAt' | 'updatedAt'>): Promise<AgentProfileVersion>;
  appendPromptVersion(ctx: ActorContext, v: Omit<AgentPromptVersion, 'id' | 'createdAt' | 'updatedAt'>): Promise<AgentPromptVersion>;
  appendDiff(ctx: ActorContext, d: Omit<AgentDefinitionDiff, 'id' | 'createdAt' | 'updatedAt'>): Promise<AgentDefinitionDiff>;
  markSuperseded(ctx: ActorContext, agentId: string, version: number, supersededAt: number): Promise<void>;
  // markSuperseded is the SOLE permitted mutation, server-only (the §37.6 swap).
  listProfileVersions(ctx: ActorContext, agentId: string, opts: ListOptions): Promise<QueryPage<AgentProfileVersion>>;
  listPromptVersions(ctx: ActorContext, agentId: string, opts: ListOptions): Promise<QueryPage<AgentPromptVersion>>;
  getDiff(ctx: ActorContext, agentId: string, fromVersion: number, toVersion: number): Promise<AgentDefinitionDiff | null>;
  // Prompt version BODIES readable by Owner/Admin only; Manager sees metadata.
}
```

---

## 7. Intelligence & Observability Repositories

```ts
export interface MemoryRepository extends Repository<Memory> {
  queryScoped(ctx: ActorContext, q: {
    scopes: { scope: Memory['scope']; scopeId: string }[];   // pre-resolved by the context builder from the agent's memoryAccess
    tags?: string[]; minConfidence?: number; topN: number;   // MVP retrieval: tag/keyword + recency × confidence
  }): Promise<Memory[]>;
  // STRUCTURAL TENANCY: a scope pair ('client', X) is served only if ctx is server-side AND the
  // requesting run's clientId === X; cross-client requests fail closed (leak test target).
  writeScoped(ctx: ActorContext, entry: Omit<Memory, keyof BaseDoc>): Promise<Memory>;
  // Server-only; the memory service verifies the writing agent's memoryAccess grants write on that scope.
  compactDuplicates(ctx: ActorContext, scope: Memory['scope'], scopeId: string): Promise<number>;       // Learning Loop
  promoteToMarket(ctx: ActorContext, sourceIds: string[], marketKey: string): Promise<Memory>;          // Learning Loop
  expireOlderThan(ctx: ActorContext, ts: number): Promise<number>;
}

export interface PromptRepository extends Repository<Prompt> {
  getActiveByKey(ctx: ActorContext, key: string): Promise<Prompt | null>;
  listForAgentRole(ctx: ActorContext, agentRoleKey: string, opts: ListOptions): Promise<QueryPage<Prompt>>;
}
export interface SopRepository extends Repository<Sop> {
  getByIds(ctx: ActorContext, ids: string[]): Promise<Sop[]>;
  listByDepartment(ctx: ActorContext, departmentKey: string, opts: ListOptions): Promise<QueryPage<Sop>>;
}

export interface QaReviewRepository extends Repository<QaReview> {
  getByRun(ctx: ActorContext, runId: string): Promise<QaReview | null>;
  listPendingHuman(ctx: ActorContext, opts: ListOptions): Promise<QueryPage<QaReview>>;
  countReworkCycles(ctx: ActorContext, taskId: string): Promise<number>;   // backs the 3-cycle bound
}

export interface ReportRepository extends Repository<Report> {
  listInternal(ctx: ActorContext, filter: { type?: Report['type']; clientId?: string }, opts: ListOptions): Promise<QueryPage<Report>>;
  listPublishedForClient(ctx: ActorContext, clientId: string, opts: ListOptions): Promise<QueryPage<Report>>;
  // Client ctx may use listPublishedForClient ONLY, and only for ctx.clientId; adapter additionally
  // verifies audience === 'client' && publishedToPortal === true on every returned doc.
  setStatus(ctx: ActorContext, id: string, status: Report['status']): Promise<void>;   // server-only
}

export interface NotificationRepository extends Repository<Notification> {
  listForUser(ctx: ActorContext, userId: string, unreadOnly: boolean, opts: ListOptions): Promise<QueryPage<Notification>>;
  markRead(ctx: ActorContext, id: string): Promise<void>;     // only by the owning user
  // create: server-only (Functions per §22).
}

export interface AuditLogRepository {
  // CREATE-ONLY. There is no update, archive, or delete on this interface, by design.
  append(ctx: ActorContext, entry: Omit<AuditLog, 'id' | 'ts'>): Promise<AuditLog>;   // ctx.isServer required
  query(ctx: ActorContext, filter: { clientId?: string; actorId?: string; action?: string;
        resourceType?: string; from?: number; to?: number }, opts: ListOptions): Promise<QueryPage<AuditLog>>;
  // Reads: Owner/Admin; Manager/Finance read-only; client/ai_agent FORBIDDEN.
}

export interface BillingRepository extends Repository<Billing> {
  getForPeriod(ctx: ActorContext, period: string, clientId?: string): Promise<Billing | null>;
  upsertRollup(ctx: ActorContext, rollup: Omit<Billing, keyof BaseDoc>): Promise<Billing>;   // server-only (scheduled)
}

export interface SettingsRepository {
  getGlobal(ctx: ActorContext): Promise<Settings>;
  updateGlobal(ctx: ActorContext, patch: Partial<Settings>): Promise<Settings>;
  // Owner full; Admin non-security keys only (approvalDefaults and cost caps are security keys → Owner).
}
```

---

## 8. Transaction & Consistency Boundaries

Adapters must provide atomicity for these multi-write operations (Firestore: batched writes/transactions; mock: synchronous all-or-nothing):

| Operation | Writes that must be atomic | Source |
|---|---|---|
| Approval decision | `approval.status` + `history[]` append + parked run transition + notification | §11, §21 `onApprovalDecided` |
| Run cost-cap abort | `run.status = failed` + final cost + agent error append | §9, §14 |
| Imported agent activation | new/updated `agents` doc + `agentProfileVersions` (n+1) + `agentPromptVersions` (n+1) + (`agentDefinitionDiffs` on re-upload) + previous version `supersededAt` — **"atomically swaps the live agents doc"; the active version is never mutated before the new version is approved** | §37.6 |
| Vault revoke | `status = revoked` + projection sync; Hub must observe revocation before any subsequent resolve (in-flight block test) | §12, Phase 5 |
| QA verdict | `qaReviews` doc + task transition (`done`/`rework`) + memory-write hook trigger | §16, §21 |

## 9. Adapter Conformance Test Suite

A single shared contract-test suite runs against **both** adapter families (the mechanism that keeps "mock now, Firebase later" honest):

1. CRUD + pagination semantics per repository.
2. Every hard denial above (client→runs, client→vault, client/agent→imports, cross-client reads, server-only transitions and fields).
3. Immutability: audit append-only; version snapshots; approval status via `decide()` only.
4. Status machines: every legal and illegal edge for Task, Run, Approval, AgentImport.
5. Atomicity of §8 operations (failure mid-operation leaves no partial state).
6. Secret hygiene: no repository ever stores or returns a raw secret value; `secretRef` only (CI export-grep equivalent for the mock store).
