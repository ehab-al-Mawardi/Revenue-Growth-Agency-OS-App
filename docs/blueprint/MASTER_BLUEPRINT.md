# Revenue Growth Agency OS — Master Implementation Blueprint

**Version:** 1.1 (adds §37 Agent Upload & Agent Definition System — Phase 3.5)
**Date:** 2026-06-12
**Status:** Authoritative planning document. No production code in this file.
**Intended consumers:** Claude Desktop Cowork / DeepSeek V4 Pro coding agents working inside the existing project folder.

---

## 1. Executive Summary

Revenue Growth Agency OS is an **agentic operating system** for a digital marketing / revenue-growth agency. It is not a dashboard with AI features bolted on — it is a company-shaped system:

| Real-world concept | System equivalent |
|---|---|
| The company | Agency OS (the whole platform) |
| Management office | Owner/Admin Dashboard |
| Employees | AI Agents (registered, profiled, governed) |
| HR permissions & keys | Access Vault + RBAC |
| Tools & machines | API/MCP Hub (only execution path to the outside world) |
| Management sign-off | Approval System (risk-classified) |
| Company knowledge | Memory System (client/campaign/agent/company/market) |
| Performance reviews | QA Reviews, Agent Scores, Reports, Audit Logs |

**How it works end-to-end:**
1. The Owner adds a client; the Onboarding Agent generates an onboarding checklist.
2. The client uses the Client Portal to upload briefs/assets and grant account access; credentials are stored as **references** in the Access Vault (never raw secrets in Firestore).
3. Audit and Strategy Agents analyze and produce a plan; a PM Agent decomposes it into tasks.
4. Each task that requires execution becomes an **Agent Run**. Every run flows through a fixed pipeline:
   `Agent → Permission Check → Risk Classification → Approval System → API/MCP Hub → External Tool → Execution Log → QA Review → Report → Memory Update`
5. Agents **never** touch external tools directly. All side effects go through the Hub, are logged, QA-reviewed, and reflected in reports and memory.
6. Risk classification governs autonomy: Low = auto, Medium = manager approval, High = owner approval, Critical = manual-only (the system will not execute it at all).

**MVP goal:** a working management core (auth, roles, clients, projects, tasks), a governed agent layer (registry, profiles, runs, approvals), a secure Access Vault, an API/MCP Hub *placeholder* architecture, basic reports/audit logs, and a bilingual (AR/EN, RTL/LTR) themed UI. Real external integrations (Google Ads, GA4, WordPress, local creative MCPs) come in Phases 6–7, slotting into pre-built connector interfaces.

---

## 2. Final System Architecture

### 2.1 Layer Diagram (top to bottom)

```
┌─────────────────────────────────────────────────────────────────┐
│ PRESENTATION LAYER (Next.js App Router)                         │
│  • Admin/Owner Dashboard  • Client Portal  • Agent Ops Center   │
│  • i18n (ar/en) + RTL/LTR • Dark/Light theme • Responsive       │
├─────────────────────────────────────────────────────────────────┤
│ APPLICATION LAYER (Next.js API routes + server actions)         │
│  • Auth/session guards  • RBAC middleware  • Input validation   │
│  • Approval endpoints   • Task/run orchestration endpoints      │
├─────────────────────────────────────────────────────────────────┤
│ GOVERNANCE LAYER                                                │
│  • Permission Check → Risk Classifier → Approval Engine         │
│  • Policy rules (allowed/forbidden actions per agent)           │
│  • QA Gate (post-execution review)                              │
├─────────────────────────────────────────────────────────────────┤
│ AGENT WORKFORCE LAYER                                           │
│  • Agent Registry & Profiles (departments, skills, limits)      │
│  • Agent Runtime (run creation, context assembly, tool binding) │
│  • Task Queue / Event Queue  • Run Logs  • Cost meter           │
├─────────────────────────────────────────────────────────────────┤
│ EXECUTION LAYER (API/MCP Hub — the ONLY door to the outside)    │
│  • Connector Registry (apiConnections + mcpServers)             │
│  • Cloud connectors: Google Ads, GA4, GTM, GMC, GSC, WordPress, │
│    Meta, TikTok, LinkedIn, Email                                │
│  • Local MCPs (Phase 7): Photoshop, After Effects, Blender,     │
│    Browser MCP, File System MCP                                 │
├─────────────────────────────────────────────────────────────────┤
│ INTELLIGENCE LAYER                                              │
│  • Memory System (client/campaign/agent/company/market)         │
│  • Prompt Library  • SOP Library  • Learning Loop               │
│  • Strategy Agent  • Revenue Intelligence Agent                 │
├─────────────────────────────────────────────────────────────────┤
│ DATA LAYER (Firebase)                                           │
│  • Firebase Auth (custom claims for roles)                      │
│  • Firestore (system of record, MVP)                            │
│  • Firebase Storage (assets, reports, briefs)                   │
│  • Cloud Functions (triggers, queue workers, schedulers)        │
│  • Secret Manager / external vault (real credentials)           │
│  • Cloud Run (Phase 6+: long-running agent workers)             │
├─────────────────────────────────────────────────────────────────┤
│ OBSERVABILITY LAYER                                             │
│  • auditLogs (immutable)  • agentRuns logs  • QA reports        │
│  • finance/cost tracking  • notifications                       │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Canonical Execution Flow (non-negotiable)

```
Task (status: ready)
  → Agent Runtime creates AgentRun (status: pending)
  → Permission Check  (agent.allowedActions ∩ task.requiredActions, tool access, client scope)
  → Risk Classification (action → low | medium | high | critical)
      critical → run blocked, flagged "manual_only", notification to Owner
      high     → approval request (Owner)
      medium   → approval request (Manager)
      low      → auto-approved
  → Approval System (approvals doc; run paused until approved)
  → API/MCP Hub (connector resolved from integrations registry; credentials
    resolved by Cloud Function from Secret Manager via accessVault reference)
  → External Tool executes
  → Execution Log (agentRuns.steps[], auditLogs)
  → QA Review (QA Agent or human; pass/fail/rework)
  → Report generation/update
  → Memory Update (learnings written to relevant memory scope)
```

**Hard rules enforced architecturally:**
- Client SDK code has **no** credentials and **no** direct external API calls. Only Cloud Functions / Cloud Run workers (server-side) call external APIs.
- Firestore stores only **references** to secrets; secrets live in Google Secret Manager (or an encrypted vault).
- Every external side effect produces an `auditLogs` entry; audit logs are write-once.

---

## 3. Recommended Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Frontend | **Next.js 14+ (App Router, TypeScript)** | File-based routing for the three areas (admin/portal/agent-ops), server components for secure data fetching, built-in API routes for the application layer. |
| UI kit | **Tailwind CSS + shadcn/ui** | Fast, consistent SaaS UI; full control over RTL via logical properties; dark mode via class strategy. |
| i18n | **next-intl** (or next-i18next) | First-class App Router support, locale-prefixed routes `/ar`, `/en`, message catalogs, direction switching. |
| State/data | **TanStack Query + Firestore SDK listeners** | Real-time dashboards (task queues, approvals) with cache discipline. |
| Validation | **Zod** | Shared schemas between API routes, Cloud Functions, and forms; one source of truth with TypeScript types. |
| Auth | **Firebase Auth** + custom claims | Roles embedded in tokens → enforceable in Firestore Security Rules and middleware. |
| Database | **Firestore** | MVP speed, real-time listeners, security rules per role/client; document model fits agents/runs/approvals. |
| Storage | **Firebase Storage** | Brand assets, briefs, generated report files; rules mirror Firestore ownership. |
| Server compute | **Cloud Functions (v2)** | Triggers (onCreate run → orchestrate), scheduled jobs (reports), callable functions (approve/execute). |
| Workers (later) | **Cloud Run** | Long-running agent runs, headless browser MCP, heavy integrations; Functions stay thin. |
| Queue | **Cloud Tasks** (MVP: Firestore `taskQueue` + Function trigger) | Retry semantics, rate limiting per connector; MVP can simulate with Firestore status fields. |
| Secrets | **Google Secret Manager** | Real OAuth tokens/API keys never in Firestore; vault docs hold `secretRef` only. |
| AI runtime | **Anthropic API (and pluggable providers)** | Agent reasoning; provider abstracted behind `lib/agents/llm.ts` so models can be swapped per agent profile. |
| Testing | **Vitest + Playwright + Firebase Emulator Suite** | Unit, E2E, and security-rules tests against emulators. |
| Lint/format | **ESLint + Prettier + TypeScript strict** | Anti-mess enforcement. |

**Explicit non-choices (for now):** no Postgres/Prisma in MVP (Firestore is enough and faster to govern with rules); no self-hosted vault (Secret Manager is managed and cheap); no microservices (monorepo Next.js + Functions until Phase 6).

---

## 4. Existing Project Integration Strategy

The project folder already contains planning/architecture documents and possibly partial code. The coding agent must treat the existing folder as **the source of truth for what exists** and this blueprint as **the source of truth for what should exist**.

### 4.1 Mandatory audit-before-touch procedure

1. **Inventory pass (read-only).** Recursively list the project tree (excluding `node_modules`, `.next`, `.git`). Produce `docs/_audit/EXISTING_INVENTORY.md` containing: full tree, detected framework/config files (`package.json`, `next.config.*`, `firebase.json`, `firestore.rules`, `tsconfig.json`), and a one-line purpose note per top-level folder/file.
2. **Classification pass.** Tag every existing item as one of:
   - `KEEP` — matches blueprint, untouched.
   - `EXTEND` — exists, needs additions (append/merge only).
   - `CONFLICT` — exists but contradicts blueprint (different folder layout, different schema). **Never auto-resolve.** Record in `docs/_audit/CONFLICTS.md` with a proposed resolution and wait for human decision.
   - `MISSING` — in blueprint, not in folder → create.
3. **Mapping pass.** Produce `docs/_audit/BLUEPRINT_MAPPING.md`: a table mapping each blueprint folder/collection/page to an existing path or `MISSING`.
4. **Plan pass.** Before any write, output a **File Change Plan**: files to create, files to modify (with the exact sections to change), files explicitly untouched. Get confirmation (or, if running autonomously, write the plan to `docs/_audit/CHANGE_PLAN_PHASE_N.md` first).
5. **Implementation pass.** One phase at a time. New files freely; existing files only via minimal diffs. Never delete; deprecate by moving to `docs/_archive/` only with explicit human approval.
6. **Verification pass.** Run `typecheck`, `lint`, `build`, and tests after every phase. Summarize changes in `docs/_audit/CHANGELOG_PHASE_N.md`.

### 4.2 Merge rules for specific file types

| File type | Rule |
|---|---|
| Planning docs (`*.md`) | Never overwrite. Add new docs under `docs/blueprint/`; cross-link old ones. |
| `package.json` | Add dependencies/scripts only; never remove existing ones without flagging. |
| `firestore.rules` | If exists, extend match blocks; keep existing rules unless they conflict with security plan (then → CONFLICTS.md). |
| Env files | Never commit; only update `.env.example`. |
| Existing components/pages | Reuse and wrap; do not rewrite styles wholesale. |
| Type definitions | If types exist with different shapes, create adapters in `lib/compat/` rather than mutating existing types mid-phase. |

---

## 5. Recommended Folder Structure

```
project-root/
├── docs/
│   ├── blueprint/                 # this document + per-phase specs
│   ├── _audit/                    # inventory, mapping, change plans, changelogs
│   └── _archive/                  # deprecated files (moved, never deleted)
├── app/                           # Next.js App Router
│   ├── [locale]/                  # ar | en (next-intl)
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── invite/[token]/page.tsx
│   │   ├── (admin)/               # Owner/Admin/Staff area
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── clients/ [+ [clientId]/]
│   │   │   ├── projects/ [+ [projectId]/]
│   │   │   ├── tasks/ [+ [taskId]/]
│   │   │   ├── team/              # users, roles, departments
│   │   │   ├── approvals/
│   │   │   ├── reports/
│   │   │   ├── vault/
│   │   │   ├── integrations/      # API/MCP Center
│   │   │   ├── audit/
│   │   │   └── settings/
│   │   ├── (agent-ops)/           # Agent Operations Center
│   │   │   ├── agents/ [+ [agentId]/]
│   │   │   ├── agents/import/     # §37: upload page + [importId]/ (review), [importId]/validation, [importId]/approve
│   │   │   ├── runs/ [+ [runId]/]
│   │   │   ├── queue/
│   │   │   ├── qa/
│   │   │   └── memory/
│   │   └── (portal)/              # Client Portal
│   │       ├── portal/dashboard/page.tsx
│   │       ├── portal/onboarding/
│   │       ├── portal/projects/
│   │       ├── portal/reports/
│   │       ├── portal/approvals/   # client-visible approvals only
│   │       ├── portal/assets/
│   │       └── portal/access/      # grant/submit account access
│   └── api/                       # Next.js route handlers (see §20)
├── components/
│   ├── ui/                        # shadcn primitives
│   ├── layout/                    # AppShell, Sidebar, Topbar, LocaleSwitcher, ThemeToggle
│   ├── data/                      # DataTable, StatCard, EmptyState, FilterBar
│   ├── forms/                     # ClientForm, TaskForm, AgentProfileForm...
│   ├── agents/                    # AgentCard, RunTimeline, RiskBadge, CostMeter
│   ├── approvals/                 # ApprovalCard, DecisionDialog, RiskMatrix
│   └── reports/                   # ReportViewer, ChartBlocks
├── lib/
│   ├── firebase/                  # client.ts, admin.ts, converters/
│   ├── auth/                      # session, claims, role guards
│   ├── rbac/                      # permissions matrix, can(role, action, resource)
│   ├── i18n/                      # next-intl config, messages/ar.json, messages/en.json
│   ├── agents/                    # runtime: context.ts, llm.ts, runner.ts, risk.ts
│   │   └── import/                # §37: parser.ts, extractor.ts, validator.ts, riskClassifier.ts,
│   │                              #      permissionMapper.ts, toolMapper.ts, memoryMapper.ts, differ.ts
│   ├── approvals/                 # risk classifier, approval engine client helpers
│   ├── vault/                     # vault reference helpers (NO secret values)
│   ├── integrations/              # connector interfaces + registry (placeholders in MVP)
│   │   ├── core/                  # Connector, ConnectorAction, HubRouter types
│   │   ├── google-ads/ ga4/ gtm/ gmc/ gsc/ wordpress/
│   │   ├── meta/ tiktok/ linkedin/ email/
│   │   └── mcp/                   # browser/ filesystem/ photoshop/ ae/ blender/
│   ├── memory/                    # memory read/write scoped helpers
│   ├── reports/                   # report builders
│   └── utils/
├── types/                         # shared TS interfaces (see §7) — single source of truth
├── functions/                     # Firebase Cloud Functions (TypeScript)
│   └── src/
│       ├── triggers/              # onRunCreated, onApprovalDecided, onTaskStatusChange
│       ├── callable/              # createAgentRun, decideApproval, executeHubAction
│       ├── scheduled/             # dailyReports, costRollup, queueSweeper
│       ├── hub/                   # server-side connector executors (only place secrets are read)
│       └── lib/                   # shared with /types via build step or path alias
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── firebase.json
├── messages/ → (lives in lib/i18n/messages)
├── tests/
│   ├── unit/  ├── rules/  └── e2e/
├── .env.example
└── package.json
```

---

## 6. Database Design (Firestore)

Conventions: all docs have `id`, `createdAt`, `updatedAt`, `createdBy`. Timestamps are Firestore `Timestamp`. Soft delete via `archivedAt` (never hard delete in MVP). Client-owned data always carries `clientId` for rules scoping.

| Collection | Purpose | Key fields (document shape) |
|---|---|---|
| `users` | Human + system users | `email, displayName, photoURL, roleId, roleKey, departmentId, clientId? (for client users), locale ('ar'\|'en'), theme, status ('active'\|'invited'\|'disabled'), lastLoginAt` |
| `roles` | Role definitions | `key ('owner'\|'admin'\|'manager'\|'account_manager'\|'media_buyer'\|'seo'\|'tracking'\|'designer'\|'developer'\|'finance'\|'client'\|'ai_agent'), name {ar,en}, permissions: string[] (perm keys), isSystem` |
| `departments` | Human + agent departments | `key, name {ar,en}, type ('human'\|'agent'\|'mixed'), managerUserId?, managerAgentId?` |
| `clients` | Agency clients | `name, companyName, industry, country, status ('onboarding'\|'active'\|'paused'\|'churned'), accountManagerId, onboarding: {checklist: [{key, label{ar,en}, done, doneAt}], progress}, billingRef?, websiteUrl, brandAssetsPath (Storage), notes` |
| `projects` | Client projects | `clientId, name, type ('ads'\|'seo'\|'web'\|'creative'\|'full_funnel'), status ('draft'\|'active'\|'on_hold'\|'done'), startDate, endDate?, budget {amount, currency}, ownerUserId, teamUserIds[], teamAgentIds[], kpis: [{key, target, current}]` |
| `tasks` | Work items | See §10. `projectId, clientId, title, description, status, priority, riskLevel, requiresApproval, approvalId?, assignedAgentId?, assignedUserId?, reviewerUserId?, dueDate, dependencies[], requiredActions[], requiredTools[], output {type, refPath?, summary?}, qa {status, reviewId?}` |
| `agents` | Agent registry/profiles | See §9. |
| `agentImports` | One uploaded `.md` definition lifecycle (§37) | `uploadedBy, fileName, filePath ('agent-imports/{importId}/source.md'), rawMarkdown, extractedJson (AgentProfileDraft), validationReport: ValidationIssue[], riskReport, status ('uploaded'\|'parsed'\|'validation_failed'\|'pending_review'\|'approved'\|'rejected'\|'active'\|'archived'), targetAgentId? (re-upload → new version), qaReviewId?, approvalId?` |
| `agentValidationReports` | Standalone validation reports (also embedded summary on import) | `importId, issues: [{code, severity ('error'\|'warning'), field, message{ar,en}, suggestion?}], pass, ranAt, engineVersion` |
| `agentRiskReports` | Agent-level risk classification (§37.4) | `importId, agentRiskLevel ('low'\|'medium'\|'high'\|'critical'), perActionRisks: [{actionKey, riskLevel}], reasons[], classifierVersion` |
| `agentActivationApprovals` | Activation approvals (specialization of `approvals`, requiredRole always 'owner'/'admin') | `importId, agentDraftSummary, status, decision {deciderUserId, decidedAt, reason?}, history[]` |
| `agentProfileVersions` | Immutable snapshots of activated profiles | `agentId, version (int), importId, profileSnapshot (AgentProfile), activatedAt, activatedBy, supersededAt?` |
| `agentPromptVersions` | Versioned system prompts extracted from definitions | `agentId, version, importId, systemPrompt, developerInstructions?, status ('active'\|'superseded')` |
| `agentDefinitionDiffs` | Diff between an active version and a newly uploaded one | `agentId, fromVersion, toVersion, importId, fieldDiffs: [{field, before, after, changeType}], permissionDelta {addedActions[], removedActions[], addedTools[], memoryChanges[]}, riskDelta` |
| `agentRuns` | One execution of a task by an agent | `taskId, agentId, clientId, projectId, status ('pending'\|'awaiting_approval'\|'approved'\|'running'\|'qa_review'\|'completed'\|'failed'\|'rejected'\|'blocked_manual_only'), riskLevel, approvalId?, context {memoryRefs[], promptId?, sopIds[], inputSummary}, toolBindings: [{connectorKey, actions[]}], steps: [{ts, type ('thought'\|'tool_call'\|'tool_result'\|'error'), summary, connectorKey?, action?, costUsd?}], result {summary, outputRefs[], success}, cost {tokensIn, tokensOut, usd}, qaReviewId?, error?, startedAt?, finishedAt?` |
| `approvals` | Approval requests | See §11. `runId?, taskId, clientId, actionKey, riskLevel ('low'\|'medium'\|'high'\|'critical'), requiredRole ('manager'\|'owner'), status ('pending'\|'approved'\|'rejected'\|'expired'\|'reworked'), requestedByAgentId, payloadSummary, payloadRef?, decision {deciderUserId, decidedAt, reason?, conditions?}, history: [{ts, event, byId}], expiresAt` |
| `accessVault` | Credential **references** | See §12. `clientId, provider ('google_ads'\|'ga4'\|'gtm'\|'gmc'\|'gsc'\|'wordpress'\|'meta'\|'tiktok'\|'linkedin'\|'email'\|'other'), label, accessType ('oauth'\|'api_key'\|'login_delegated'\|'partner_access'), secretRef (Secret Manager name — NEVER the value), scopes[], status ('requested'\|'active'\|'expired'\|'revoked'), grantedBy, expiresAt?, allowedAgentIds[], allowedActions[], lastUsedAt, usageLog: subcollection` |
| `integrations` | High-level integration toggles per client | `clientId, provider, apiConnectionId?, mcpServerId?, enabled, healthStatus ('unknown'\|'ok'\|'error'), lastTestedAt, config {accountId?, propertyId?, containerId?, siteUrl?...}` |
| `mcpServers` | MCP server registry | `key ('browser'\|'filesystem'\|'photoshop'\|'after_effects'\|'blender'\|custom), name, transport ('stdio'\|'sse'\|'http'), endpointRef?, scope ('global'\|'client'), status ('placeholder'\|'enabled'\|'disabled'), capabilities[], riskDefaults {actionKey: riskLevel}, lastHealthCheckAt` |
| `apiConnections` | Cloud API connector registry | `key ('google_ads'...), name, authMode ('oauth2'\|'api_key'\|'service_account'), status ('placeholder'\|'enabled'\|'disabled'), rateLimits {rpm?, daily?}, actionCatalog: [{actionKey, riskLevel, description}], healthStatus, lastTestedAt` |
| `reports` | Generated reports | `type ('executive'\|'client'\|'campaign'\|'agent'\|'qa'\|'finance'\|'revenue'), clientId?, projectId?, period {from, to}, audience ('internal'\|'client'), status ('generating'\|'ready'\|'failed'), data (summary JSON), filePath? (Storage PDF), generatedByAgentId?, publishedToPortal: bool` |
| `memories` | Memory entries | `scope ('client'\|'campaign'\|'agent'\|'company'\|'market'), scopeId (clientId/projectId/agentId/'global'/marketKey), kind ('fact'\|'preference'\|'learning'\|'constraint'\|'result'), content, sourceRunId?, confidence (0–1), tags[], embeddingRef? (later), expiresAt?` |
| `prompts` | Prompt Library | `key, name, version, agentRoleKeys[], locale, template, variables[], status ('draft'\|'active'\|'deprecated'), changelog[]` |
| `sops` | SOP Library | `key, name {ar,en}, departmentKey, steps: [{order, instruction, requiredToolKeys[]}], appliesToAgentIds[], version, status` |
| `notifications` | In-app notifications | `userId, type ('approval_pending'\|'run_failed'\|'qa_failed'\|'report_ready'\|'access_expiring'...), title {ar,en}, body, link, read, readAt` |
| `auditLogs` | Immutable audit trail | `actorType ('user'\|'agent'\|'system'), actorId, action (verb.noun e.g. 'approval.decide'), resourceType, resourceId, clientId?, riskLevel?, before? (summary), after? (summary), ip?, ts` — **create-only** via rules |
| `billing` | Cost & invoicing (basic in MVP) | `clientId?, period, agentCostsUsd, apiCostsUsd, items[], invoiceStatus?` |
| `settings` | System settings | Doc `global`: `defaultLocale, themes, approvalDefaults {riskMatrix overrides}, costCaps {dailyUsd, perRunUsd}, featureFlags {phase6Integrations:false, creativeMcp:false}` |
| `qaReviews` | QA results (referenced by runs/tasks) | `runId, taskId, reviewerType ('agent'\|'human'), reviewerId, checks: [{key ('policy'\|'brand'\|'data'\|'quality'), pass, notes}], verdict ('pass'\|'fail'\|'rework'), reworkInstructions?` |

**Recommended composite indexes (initial):** `tasks(clientId,status,priority)`, `agentRuns(status,createdAt)`, `approvals(status,requiredRole,createdAt)`, `notifications(userId,read,createdAt)`, `memories(scope,scopeId,createdAt)`, `auditLogs(clientId,ts)`.

---

## 7. TypeScript Types (in `/types`, mirrored to `functions/src/lib`)

```ts
// types/core.ts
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
  createdBy: string;            // userId | agentId | 'system'
  archivedAt?: number | null;
}

// types/user.ts
export interface User extends BaseDoc {
  email: string; displayName: string; photoURL?: string;
  roleKey: RoleKey; roleId: string;
  departmentId?: string;
  clientId?: string;            // only for role 'client'
  locale: Locale; theme: 'dark' | 'light' | 'system';
  status: 'active' | 'invited' | 'disabled';
  lastLoginAt?: number;
}

// types/client.ts
export interface Client extends BaseDoc {
  name: string; companyName: string; industry?: string; country?: string;
  status: 'onboarding' | 'active' | 'paused' | 'churned';
  accountManagerId?: string;
  websiteUrl?: string; brandAssetsPath?: string;
  onboarding: { checklist: ChecklistItem[]; progress: number };
}
export interface ChecklistItem { key: string; label: LocalizedText; done: boolean; doneAt?: number; }

// types/project.ts
export interface Project extends BaseDoc {
  clientId: string; name: string;
  type: 'ads' | 'seo' | 'web' | 'creative' | 'full_funnel';
  status: 'draft' | 'active' | 'on_hold' | 'done';
  budget?: { amount: number; currency: string };
  ownerUserId: string; teamUserIds: string[]; teamAgentIds: string[];
  kpis: { key: string; target: number; current?: number }[];
}

// types/task.ts
export type TaskStatus =
  | 'backlog' | 'ready' | 'assigned' | 'awaiting_approval'
  | 'in_progress' | 'qa_review' | 'rework' | 'done' | 'cancelled' | 'blocked';
export interface Task extends BaseDoc {
  clientId: string; projectId: string;
  title: string; description?: string;
  status: TaskStatus;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  riskLevel: RiskLevel; requiresApproval: boolean; approvalId?: string;
  assignedAgentId?: string; assignedUserId?: string; reviewerUserId?: string;
  requiredActions: string[];    // action keys, e.g. 'google_ads.pause_keyword'
  requiredTools: string[];      // connector keys
  dependencies: string[];       // task ids
  dueDate?: number;
  output?: { type: 'draft' | 'execution' | 'report' | 'asset'; refPath?: string; summary?: string };
  qa?: { status: 'pending' | 'pass' | 'fail' | 'rework'; reviewId?: string };
}

// types/agent.ts  (full schema in §9)
export interface AgentProfile extends BaseDoc {
  key: string; name: LocalizedText; avatarUrl?: string;
  departmentKey: string; jobTitle: LocalizedText;
  description: LocalizedText;
  skills: string[];
  allowedActions: string[]; forbiddenActions: string[];
  toolAccess: string[];                    // connector keys
  memoryAccess: { scopes: ('client'|'campaign'|'agent'|'company'|'market')[]; clientScoped: boolean };
  costLimits: { perRunUsd: number; dailyUsd: number; monthlyUsd: number };
  model: { provider: 'anthropic' | 'other'; modelId: string; temperature?: number };
  promptId?: string; sopIds: string[];
  managerUserId: string;                   // human owner of this agent
  status: 'active' | 'paused' | 'retired';
  performance: { score: number; runs: number; qaPassRate: number; errorRate: number };
}

// types/run.ts
export type RunStatus =
  | 'pending' | 'awaiting_approval' | 'approved' | 'running'
  | 'qa_review' | 'completed' | 'failed' | 'rejected' | 'blocked_manual_only';
export interface AgentRun extends BaseDoc {
  taskId: string; agentId: string; clientId: string; projectId?: string;
  status: RunStatus; riskLevel: RiskLevel; approvalId?: string;
  context: { memoryRefs: string[]; promptId?: string; sopIds: string[]; inputSummary: string };
  toolBindings: { connectorKey: string; actions: string[] }[];
  steps: RunStep[];
  result?: { summary: string; outputRefs: string[]; success: boolean };
  cost: { tokensIn: number; tokensOut: number; usd: number };
  qaReviewId?: string; error?: string;
  startedAt?: number; finishedAt?: number;
}
export interface RunStep {
  ts: number; type: 'thought' | 'tool_call' | 'tool_result' | 'error';
  summary: string; connectorKey?: string; action?: string; costUsd?: number;
}

// types/approval.ts
export interface Approval extends BaseDoc {
  runId?: string; taskId: string; clientId: string;
  actionKey: string; riskLevel: RiskLevel;
  requiredRole: 'manager' | 'owner';
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'reworked';
  requestedByAgentId: string;
  payloadSummary: string; payloadRef?: string;
  decision?: { deciderUserId: string; decidedAt: number; reason?: string; conditions?: string };
  history: { ts: number; event: string; byId: string }[];
  expiresAt?: number;
}

// types/vault.ts
export interface VaultEntry extends BaseDoc {
  clientId: string; provider: string; label: string;
  accessType: 'oauth' | 'api_key' | 'login_delegated' | 'partner_access';
  secretRef: string;               // Secret Manager resource name only
  scopes: string[];
  status: 'requested' | 'active' | 'expired' | 'revoked';
  grantedBy: string; expiresAt?: number;
  allowedAgentIds: string[]; allowedActions: string[];
  lastUsedAt?: number;
}

// types/integration.ts
export interface Connector {
  key: string; name: string;
  kind: 'api' | 'mcp';
  status: 'placeholder' | 'enabled' | 'disabled';
  actionCatalog: { actionKey: string; riskLevel: RiskLevel; description: string }[];
}
export interface HubExecuteRequest {
  runId: string; agentId: string; clientId: string;
  connectorKey: string; actionKey: string; params: Record<string, unknown>;
}
export interface HubExecuteResult {
  ok: boolean; data?: unknown; error?: string; loggedAuditId: string;
}

// types/memory.ts, report.ts, qa.ts — mirror §6 shapes.
```

---

## 8. Permissions Matrix

Permission keys follow `resource.action`. ✅ full, 👁 read-only, 🔒 own/assigned scope only, ❌ none.

| Permission | Owner | Admin | Manager | Acct Mgr | Media Buyer | SEO | Tracking | Designer | Developer | Finance | Client | AI Agent |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| users.manage | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| roles.manage | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| clients.create/edit | ✅ | ✅ | 👁 | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | 👁 | ❌ | ❌ |
| clients.view | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ✅ | 🔒 (self) | 🔒 (scoped) |
| projects.manage | ✅ | ✅ | ✅ | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 👁 (own) | ❌ |
| tasks.create | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ❌ | ❌ | 🔒 (via runtime) |
| tasks.execute | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ❌ | ❌ | 🔒 (assigned) |
| agents.manage | ✅ | ✅ | 👁 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| agents.view | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 👁 | ❌ | 🔒 (self) |
| runs.view | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ❌ | ❌ | 🔒 (own) |
| approvals.decide.medium | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| approvals.decide.high | ✅ | ❌* | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| vault.manage | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🔒 (submit own) | ❌ |
| vault.use (resolve secret) | ❌ (server-only) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🔒 (via Hub Fn only) |
| integrations.manage | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| reports.internal.view | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ✅ | ❌ | 🔒 |
| reports.client.view | ✅ | ✅ | ✅ | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | 👁 | 🔒 (own, published) | ❌ |
| audit.view | ✅ | ✅ | 👁 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 👁 | ❌ | ❌ |
| billing.manage | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| settings.manage | ✅ | ✅ (non-security) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| memory.write | ✅ | ✅ | ✅ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | ❌ | ❌ | 🔒 (scoped) |

\* Admin may be granted `approvals.decide.high` per-tenant via settings flag; default is Owner-only. **Critical risk is never decidable in-app — manual only.** Specialist roles (Media Buyer…Developer) act only on clients/projects where they are team members (`🔒`). AI Agent "permissions" are enforced server-side by the runtime against the agent profile, not by Firebase Auth claims alone.

Implementation: `lib/rbac/matrix.ts` exports `PERMISSIONS: Record<RoleKey, string[]>` + `can(user, perm, resource?)`; mirrored in Firestore rules via custom claims (`roleKey`, `clientId`).

---

## 9. Agent Profile Schema (field-by-field)

| Field | Type | Purpose |
|---|---|---|
| `key` | string | Stable identifier, e.g. `google_ads_agent`. |
| `name`, `jobTitle`, `description` | LocalizedText | UI display (ar/en). |
| `departmentKey` | string | One of the 8 agent departments (§ project spec). |
| `skills` | string[] | Capability tags, e.g. `['ppc','keyword_research','budget_pacing']`. Used for task→agent matching. |
| `allowedActions` | string[] | Whitelist of action keys the runtime may even attempt (e.g. `google_ads.create_campaign_draft`). Empty = analysis-only agent. |
| `forbiddenActions` | string[] | Hard blacklist evaluated **before** allowedActions; wins on conflict. Always includes critical actions (`*.delete_account`, `billing.*`). |
| `toolAccess` | string[] | Connector keys the runtime may bind (`google_ads`, `mcp.browser`...). Must be a subset of enabled connectors for the client. |
| `memoryAccess` | object | Which memory scopes the context builder may read/write; `clientScoped: true` restricts to the run's clientId. |
| `costLimits` | object | `perRunUsd`, `dailyUsd`, `monthlyUsd`. Runtime aborts run when exceeded; status → `failed`, reason `cost_cap`. |
| `model` | object | Provider + model id + temperature. Allows cheap models for low-risk agents. |
| `promptId`, `sopIds` | refs | System prompt from Prompt Library; SOPs injected into context. |
| `managerUserId` | string | The human accountable for this agent (receives its failures/QA fails). |
| `status` | enum | `active` / `paused` (no new runs) / `retired`. |
| `performance` | object | Rolled up by scheduled function: composite `score` (0–100), `runs`, `qaPassRate`, `errorRate`. |
| `errorHistory` | subcollection | `agents/{id}/errors`: `{runId, ts, errorClass, message}` — feeds the Learning Loop. |
| `taskQueue` | derived | Not stored on profile; query `tasks where assignedAgentId == id and status in ['assigned','in_progress']`. |

---

## 10. Task Workflow Schema

**Statuses & transitions:**

```
backlog → ready → assigned → (awaiting_approval) → in_progress → qa_review → done
                                   │                    │            │
                                   └→ rejected/blocked  └→ failed    └→ rework → in_progress
any → cancelled (Owner/Admin/Manager only)
```

| Field | Rules |
|---|---|
| `priority` | low / normal / high / urgent — agent queue is ordered `priority desc, dueDate asc`. |
| `assignedAgentId` vs `assignedUserId` | Exactly one primary executor; both may be set when a human supervises an agent. `reviewerUserId` defaults to the agent's `managerUserId`. |
| `clientId`, `projectId` | Mandatory; drive security rules and memory scoping. |
| `riskLevel` | Computed = max(risk of all `requiredActions`) via the Risk Classifier; stored for display, recomputed at run time (server is authoritative). |
| `requiresApproval` | True when riskLevel ≥ medium; links to `approvalId` once requested. |
| `requiredActions` / `requiredTools` | Declared up front so the permission check can reject before any LLM spend. |
| `dependencies` | Task ids; task cannot move to `ready` until all dependencies are `done`. |
| `output` | Draft artifacts (Storage refs) vs executed changes (audit/run refs). |
| `qa` | Every task whose run executed an external action must pass QA before `done`. |

---

## 11. Approval System Design

**Risk classification (server-side, `functions/src/lib/risk.ts`):** a static map `ACTION_RISK: Record<actionKey, RiskLevel>` seeded from the Approval Matrix, overridable per-tenant in `settings.approvalDefaults`. Unknown action keys default to **high** (fail-safe).

| Risk | Examples | Route | Behavior |
|---|---|---|---|
| Low | generate report, audit website, analyze campaign, content/strategy draft | Auto | Approval doc auto-created with `status:'approved'`, `decision.deciderUserId:'system'` (full audit trail even for auto). |
| Medium | edit landing page draft, pause weak keyword, create campaign draft, update non-critical content | Manager | Notification → Manager+ decides. |
| High | launch campaign, increase budget, change bidding, publish major site changes, create GMC account, submit feed | Owner | Owner-only decision. |
| Critical | connect payment method, delete conversions/accounts, change ownership, remove admin, change billing | **Manual only** | Run status → `blocked_manual_only`. The Hub has **no executor** registered for critical actions — impossible to execute even if a doc is forged. |

**Approval lifecycle:** `pending → approved | rejected | expired` ; `rejected` may → `reworked` (agent revises payload, new approval doc, old one keeps `history`). Every transition appends to `history[]` and writes an `auditLogs` entry.

**Decision record:** decider, timestamp, optional `reason` (mandatory on rejection), optional `conditions` (e.g. "budget cap $50/day") that are injected into the run context on resume. `expiresAt` default 72h → scheduled sweeper sets `expired`, run → `failed (approval_expired)`.

**Rework flow:** rejection with reason → task status `rework` → runtime spawns a revision run with the rejection reason in context → new draft → new approval request referencing the original (`history` link).

---

## 12. Access Vault Design

**Principle: Firestore never contains a secret value.** A vault entry stores a `secretRef` — the Secret Manager resource name. Only the Hub Cloud Function service account has `secretAccessor` IAM.

**Flows:**
1. **Client grants access** (portal `/portal/access`): OAuth flow (server-initiated, tokens written straight to Secret Manager by a Function, vault doc created with the ref) or manual submission (API key posted to a callable Function over HTTPS, stored in Secret Manager, value never echoed back, never written to Firestore).
2. **Owner/Admin grants agency-level access** the same way from `/vault`.
3. **Agent requests access:** if a run needs a provider with no active vault entry, the run pauses (`failed: missing_access`) and a notification + vault `requested` stub is created for the Owner/AM.

| Control | Implementation |
|---|---|
| Who can read vault docs (metadata) | Owner/Admin; client reads only own entries' status (never `secretRef`, projected out by rules/field-level mediation through API route). |
| Who can resolve a secret | Only `executeHubAction` Cloud Function; it verifies `runId → agentId ∈ entry.allowedAgentIds` and `actionKey ∈ entry.allowedActions` before resolving. |
| Expiry | `expiresAt` + scheduled sweeper → `expired` + notification 7 days prior (`access_expiring`). |
| Usage log | Subcollection `accessVault/{id}/usage`: `{ts, runId, agentId, actionKey, ok}` — written by Hub on every resolve. |
| Revocation | Status `revoked` → Hub refuses resolution immediately; secret destroyed in Secret Manager by admin action. |
| Which agents can request which access | Agent profile `toolAccess` ∩ vault `allowedAgentIds`; both must pass. |

---

## 13. API/MCP Hub Design

The Hub is a **single server-side router** (`functions/src/hub/`) plus a registry UI (`/integrations`).

**Connector contract (`lib/integrations/core/Connector.ts`):**
```ts
interface ConnectorExecutor {
  key: string;
  testConnection(creds): Promise<HealthResult>;
  execute(actionKey, params, creds, ctx): Promise<unknown>;  // ctx = {runId, clientId, log()}
  actionCatalog: { actionKey; riskLevel; paramsSchema (zod); description }[];
}
```

**Lifecycle:** register (code module + `apiConnections`/`mcpServers` doc, status `placeholder`) → enable (Owner toggles after vault entry exists + `testConnection` passes) → use (only via `executeHubAction`) → disable (immediate refusal) → every call logged to `agentRuns.steps` + `auditLogs` + vault usage.

**MVP:** all connectors registered as `placeholder` with full `actionCatalog` (so risk classification and UI work end-to-end) and an executor that returns `{ok:false, error:'NOT_IMPLEMENTED'}` — plus one `mock` connector that "executes" no-ops for demos and tests.

**Rate limiting & retries:** per-connector `rateLimits`; Hub wraps executors with retry (exponential, max 3) for idempotent reads only; writes never auto-retried without idempotency keys.

---

## 14. Agent Runtime Design

**Trigger:** task moves to `assigned` with an `assignedAgentId` → Firestore trigger `onTaskAssigned` creates an `agentRuns` doc (`pending`).

**Pipeline (Cloud Function / later Cloud Run worker):**
1. **Permission check:** task.requiredActions ⊆ agent.allowedActions, ∅ ∩ forbiddenActions; requiredTools ⊆ agent.toolAccess ∩ client-enabled integrations; cost caps not exhausted. Fail → run `failed`, reason coded, manager notified.
2. **Risk classification:** server recomputes risk; routes per §11. `awaiting_approval` runs are parked; `onApprovalDecided` trigger resumes or rejects them.
3. **Context assembly (`lib/agents/context.ts`):** system prompt (Prompt Library) + SOPs + scoped memory query (top-N by scope/tags/recency; MVP keyword/tag matching, embeddings later) + task brief + approval `conditions` if any. Context manifest stored in `run.context` for reproducibility.
4. **Tool binding:** the LLM receives tool definitions only for `toolBindings`; every tool call from the model is routed to `executeHubAction` — the model never gets credentials or raw endpoints.
5. **Execution loop:** stream steps into `run.steps[]` (thought summaries, tool calls/results, costs). Token/cost meter updates `run.cost`; cap breach → abort.
6. **Result:** outputs (drafts → Storage; executions → audit refs) → `run.result`; status `qa_review`.
7. **QA trigger:** creates `qaReviews` doc; QA Agent (or human for high-risk) runs checks (§16). Pass → task `done`, report hook, memory write. Fail/rework → task `rework` with instructions.
8. **Memory update:** Memory Agent (or inline step) writes `learning`/`result` entries to the scopes the agent may write.

---

## 15. Memory System Design

| Scope | scopeId | Contents | Written by | Read by |
|---|---|---|---|---|
| Client | clientId | Brand voice, constraints, preferences, history, do-not-do list | Onboarding, AM, Memory Agent | Any agent on that client's tasks (if profile allows) |
| Campaign | projectId | What worked/failed per channel, audiences, creatives, budgets | Performance + Analytics agents | Performance, Strategy, Revenue Intelligence |
| Agent | agentId | Self-learnings, recurring error fixes, technique notes | The agent itself + Learning Loop | That agent only |
| Company | 'global' | Agency SO,P norms, pricing logic, positioning, internal benchmarks | Owner/Admin, Memory Agent | All internal agents; **never** surfaced in client-facing output verbatim |
| Market | marketKey (e.g. 'eg_ecom_fashion') | Industry/region benchmarks, seasonality, platform changes | Strategy, Market research runs | Strategy, Revenue Intelligence, Performance |

Entries carry `confidence`, `tags`, optional `expiresAt` (market facts decay). Conflicting entries resolved by recency × confidence; Learning Loop (scheduled) compacts duplicates and promotes repeated campaign learnings to market memory. Cross-client leakage is structurally prevented: the context builder filters by `clientId`; rules deny client-scoped memory reads across clients.

---

## 16. QA & Governance Design

Every run that produced output passes a QA gate before `done`:

| Check | What it verifies | Performed by |
|---|---|---|
| Policy check | Output violates no forbidden actions, no critical-risk side effects, platform policies (ad policies) | QA Agent (rules + LLM) |
| Brand check | Tone, terminology, visual identity vs client memory brand profile | QA Agent + Designer for creative |
| Data check | Numbers in reports match source data; tracking changes verified against GA4/GTM state | Data Quality Agent |
| Quality check | Meets the task brief and SOP acceptance criteria | QA Agent |
| Final approval | High-risk outputs additionally re-confirmed by a human before client publication | Owner/Manager |

Verdicts: `pass` / `fail` (run failed, manager notified, error logged to agent errorHistory) / `rework` (instructions fed back, bounded to **3 rework cycles** then escalation to human). QA outcomes feed `agents.performance` rollups.

---

## 17. Reporting System Design

| Type | Audience | Source | Cadence |
|---|---|---|---|
| Executive | Internal (Owner) | All clients rollup: revenue, costs, agent throughput, approval load | Weekly + on-demand |
| Client | Client (published) | Campaign KPIs, deliverables, next steps — sanitized, no internal logs | Monthly/weekly per contract |
| Campaign | Internal + optional client | Channel performance vs KPIs | Weekly |
| Agent | Internal | Runs, pass rate, cost, errors per agent | Weekly |
| QA | Internal | QA verdict trends, rework loops | Weekly |
| Finance | Owner + Finance | Agent LLM costs, API costs, per-client cost vs fee | Monthly |
| Revenue | Owner | Revenue Intelligence Agent suggestions + attribution | Monthly |

**Flow:** scheduled function (or Reporting Agent run) → aggregates Firestore + (later) live API data → `reports` doc (`generating → ready`) → optional PDF to Storage → if `audience:'client'` and `publishedToPortal:true`, appears in portal. Internal fields (costs, run logs, agent names if desired) are **never** included in client-audience report payloads — enforced by a sanitizer in the report builder, not by trust.

---

## 18. UI Pages

**Admin/Owner Dashboard (`(admin)`):** Dashboard home (KPIs, pending approvals, active runs, alerts) • Clients list / client detail (overview, projects, access, memory, reports tabs) • Projects list/detail • Tasks board (kanban) + task detail • Team: users, invitations, roles, departments • Approvals center (pending queue, history, decision dialog) • Reports center • Access Vault (entries, request access, expiry alerts) • Integrations / API-MCP Center (connector cards, enable/test, action catalogs) • Audit log explorer • Settings (general, approval matrix overrides, cost caps, locales, feature flags).

**Client Portal (`(portal)`):** Portal dashboard (status, KPIs, next actions) • Onboarding checklist wizard • Brief & brand asset upload • Access granting (connect accounts / submit access) • Projects view • Published reports • Client-visible approvals (e.g. "approve this creative") • Profile/settings.

**Agent Operations Center (`(agent-ops)`):** Agents directory (cards by department) • Agent profile detail (skills, actions, tools, limits, performance, error history, version history) • **Agent Import (§37):** Upload page (`/agents/import`) • Import review (`/agents/import/[importId]`) • Validation report (`/agents/import/[importId]/validation`) • Activation review (`/agents/import/[importId]/approve`) • Run queue (live) • Run detail (timeline of steps, cost, QA result) • QA review queue • Memory browser (scoped) • Prompt & SOP libraries.

**Auth:** Login • Invite acceptance • Locale/theme onboarding.

---

## 19. UI Components (reusable)

Layout: `AppShell`, `Sidebar` (role-aware nav), `Topbar`, `LocaleSwitcher`, `ThemeToggle`, `Breadcrumbs`, `PageHeader`.
Data: `DataTable` (sortable, RTL-aware), `StatCard`, `KpiGrid`, `FilterBar`, `EmptyState`, `Pagination`, `SearchInput`, `DateRangePicker`.
Domain: `ClientCard`, `ProjectCard`, `TaskCard` + `TaskBoard`, `StatusBadge`, `PriorityBadge`, `RiskBadge`, `AgentCard`, `AgentAvatar`, `RunTimeline`, `RunStepItem`, `CostMeter`, `ApprovalCard`, `DecisionDialog`, `VaultEntryCard`, `ConnectorCard`, `HealthDot`, `ReportViewer`, `ChecklistWizard`, `AuditRow`, `NotificationBell`, `MemoryCard`.
Agent Import (§37): `AgentMarkdownUploader`, `AgentImportStepper`, `AgentParsedProfilePreview`, `AgentValidationReport`, `AgentRiskBadge`, `AgentPermissionMapper`, `AgentToolMapper`, `AgentMemoryAccessMatrix`, `AgentApprovalActions`, `AgentActivationChecklist`, `AgentPromptPreview`, `AgentSOPPreview`, `AgentVersionDiffViewer`.
Forms: `FormField` wrappers (zod-integrated), `ClientForm`, `ProjectForm`, `TaskForm`, `AgentProfileForm`, `VaultRequestForm`, `InviteUserForm`.
Feedback: `ConfirmDialog`, `Toast`, `LoadingSkeletons`, `ErrorBoundary`.

---

## 20. API Routes (Next.js `app/api`)

```
POST /api/auth/session            # mint/refresh session cookie from ID token
POST /api/users/invite            # Owner/Admin
PATCH /api/users/[id]/role
POST /api/clients | PATCH /api/clients/[id]
POST /api/clients/[id]/onboarding/complete-item
POST /api/projects | PATCH /api/projects/[id]
POST /api/tasks | PATCH /api/tasks/[id] | POST /api/tasks/[id]/assign
POST /api/runs                    # manual run trigger (Owner/Manager)
GET  /api/runs/[id]               # mediated read (strips internals for non-admin)
POST /api/approvals/[id]/decide   # verifies role vs riskLevel server-side
POST /api/vault/submit            # client/owner submits credential → Function → Secret Manager
POST /api/vault/[id]/revoke
POST /api/integrations/[key]/test
POST /api/integrations/[key]/toggle
GET  /api/reports/[id]/download
POST /api/reports/generate        # enqueue report job
POST /api/notifications/read
GET  /api/audit                   # filtered, Owner/Admin

# Agent Import (§37) — Owner/Admin only (Manager: GET + comment)
POST /api/agents/import                      # register upload (file → Storage), create agentImports doc
GET  /api/agents/import                      # list imports + statuses
GET  /api/agents/import/[importId]           # import detail (raw md + extracted draft)
POST /api/agents/import/[importId]/validate  # re-run validation engine
POST /api/agents/import/[importId]/comment   # Manager comments on validation report
POST /api/agents/import/[importId]/approve   # Owner/Admin → creates/decides activation approval
POST /api/agents/import/[importId]/reject    # with mandatory reason
POST /api/agents/import/[importId]/activate  # only after approved; calls activateImportedAgent
```
All routes: session check → RBAC `can()` → zod validation → action → audit log. Heavy/secret work is delegated to callable Functions; routes never hold credentials.

---

## 21. Cloud Functions

| Function | Type | Purpose |
|---|---|---|
| `onUserCreated` | Auth trigger | Create `users` doc, set custom claims from invitation. |
| `onTaskAssigned` | Firestore trigger | Create `agentRuns` doc, start pipeline. |
| `onRunCreated` | Firestore trigger | Permission check → risk classify → approval or execute. |
| `onApprovalDecided` | Firestore trigger | Resume/reject parked run; notify requester's manager. |
| `executeHubAction` | Callable (internal) | The ONLY secret-resolving executor; routes to connector. |
| `runAgentLoop` | Callable/Cloud Run (Phase 3) | LLM loop with tool mediation. |
| `onRunCompleted` | Firestore trigger | Create QA review, update agent performance counters, cost rollup. |
| `onQaDecided` | Firestore trigger | Task → done/rework; memory write hook; report hook. |
| `submitVaultSecret` | Callable | Store secret in Secret Manager, create vault doc with ref. |
| `sweepExpirations` | Scheduled (hourly) | Expire approvals + vault entries; notifications. |
| `generateScheduledReports` | Scheduled (daily) | Build due reports. |
| `rollupAgentPerformance` | Scheduled (daily) | qaPassRate, errorRate, score. |
| `rollupCosts` | Scheduled (daily) | billing docs per client + global; enforce daily caps for next day. |
| `auditWrite` | Shared lib | Helper ensuring uniform immutable audit entries. |
| `onAgentMarkdownUploaded` | Storage trigger (`agent-imports/{importId}/source.md`) | Verify uploader role + file type/size; set import status `uploaded`; enqueue parse. |
| `parseAgentMarkdown` | Internal/callable | Markdown → section map (heading-keyed); status `parsed` or `validation_failed (unparseable)`. |
| `extractAgentProfile` | Internal | Section map → `AgentProfileDraft`; stores `extractedJson`. |
| `validateAgentProfile` | Callable + auto | Runs §37.3 validation rules → `agentValidationReports`; status `validation_failed` or continue. |
| `classifyAgentRisk` | Internal | Per-action + agent-level risk via `ACTION_RISK` → `agentRiskReports`. |
| `createAgentActivationApproval` | Internal | After QA review: create `agentActivationApprovals` (Owner/Admin), status `pending_review`. |
| `activateImportedAgent` | Callable (Owner/Admin) | Post-approval only: create/update `agents` doc + `agentProfileVersions` + `agentPromptVersions` snapshot (and `agentDefinitionDiffs` on re-upload); status `active`. |

---

## 22. Security Rules Plan

**Custom claims:** `roleKey`, `clientId?` set at invite/role-change via Admin SDK.

| Collection | Read | Write |
|---|---|---|
| users | self; Owner/Admin all; Manager team | self (profile fields only); Owner/Admin (role via Function only) |
| roles, settings | authed internal | Owner (Admin: settings non-security keys) |
| clients | Owner/Admin/Manager/Finance all; staff if member of any project of the client; client role: only `clientId == token.clientId` (projected safe fields) | Owner/Admin; AM limited fields |
| projects/tasks | internal: team members + Manager+; client: own clientId, safe fields | Manager+ create; assignee status updates (whitelisted transitions); **server-only** fields (riskLevel, approvalId, qa) writable only by Functions (admin SDK bypasses rules — block client writes to these fields via rule field checks) |
| agents | internal read; Owner/Admin write | — |
| agentImports + agentValidationReports + agentRiskReports + agentDefinitionDiffs | Owner/Admin full; Manager read + comment subcollection only; clients ❌; agents ❌ (rawMarkdown, systemPrompt, developerInstructions never leave internal surfaces) | uploads via API/Function only; status transitions Functions-only |
| agentActivationApprovals | Owner/Admin | decide via API/Function only; never auto-approved |
| agentProfileVersions + agentPromptVersions | Owner/Admin read; Manager read (prompt bodies Owner/Admin only) | **Functions only; immutable once written (update/delete: false)** |
| agentRuns | internal scoped read; client: ❌ never | Functions only (`request.auth == null` admin / deny all client writes) |
| approvals | Manager+ (and requesting context); client only approvals flagged `clientVisible` | decision via API/Function only; deny direct status writes |
| accessVault | Owner/Admin metadata; client own entries minus `secretRef` (use mediated API; rules deny client read of vault docs entirely, portal reads a projection collection `vaultStatus`) | Functions only |
| integrations/mcpServers/apiConnections | internal read | Owner/Admin toggle via API; executors config Functions only |
| reports | internal per matrix; client: `clientId == token.clientId && audience=='client' && publishedToPortal` | Functions + Owner/Admin |
| memories | internal scoped (client-scoped entries require project membership); client ❌ | Functions + Manager+ |
| notifications | `userId == uid` | mark-read only by owner; create by Functions |
| auditLogs | Owner/Admin (Manager/Finance read-only) | **create: Functions only; update/delete: false (immutable)** |
| billing | Owner/Finance | Functions + Finance |

**Storage rules:** `clients/{clientId}/**` readable by internal team members of that client + the client's own users; writable by client (uploads area) and Functions; `reports/{clientId}/**` mirror report visibility; `internal/**` staff only; `agent-imports/{importId}/**` write Owner/Admin only (`.md` content type, ≤1MB), read Owner/Admin + Functions, clients ❌. **Rules tests are mandatory in CI (emulator).**

---

## 23. Environment Variables (`.env.example`)

```
# Firebase client (public)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_DEFAULT_LOCALE=ar

# Server (never NEXT_PUBLIC)
FIREBASE_ADMIN_PROJECT_ID=
FIREBASE_ADMIN_CLIENT_EMAIL=
FIREBASE_ADMIN_PRIVATE_KEY=
SESSION_COOKIE_SECRET=
GCP_SECRET_MANAGER_PROJECT=

# AI providers (used by Functions/Cloud Run only)
ANTHROPIC_API_KEY=
AI_DEFAULT_MODEL=
AI_DAILY_COST_CAP_USD=

# Phase 6+ (placeholders; values live in Secret Manager per client, these are app-level OAuth client ids only)
GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=        # app credential, still server-only
META_APP_ID= / META_APP_SECRET=
TIKTOK_APP_ID= / TIKTOK_APP_SECRET=
LINKEDIN_CLIENT_ID= / LINKEDIN_CLIENT_SECRET=
EMAIL_PROVIDER_KEY_REF=

# Emulators / env
FIREBASE_EMULATORS=false
APP_ENV=development|staging|production
```
Rule: per-client tokens/keys are **never** env vars — Secret Manager via vault only. App-level OAuth client secrets live in Functions secret config, not in `.env` committed anywhere.

---

## 24. MVP Implementation Plan — Ticket Breakdown

Ticket id format `P{phase}-{nn}`. Each ticket = one PR-sized change with its own file change plan, build pass, and changelog entry.

### Phase 1 — Foundation (tickets P1-01 … P1-10)
| # | Ticket | Done when |
|---|---|---|
| P1-01 | Project audit & blueprint mapping (run Audit Prompt §36.1) | `docs/_audit/*` produced, conflicts listed |
| P1-02 | Tooling baseline: TS strict, ESLint, Prettier, path aliases, scripts (`dev/build/lint/typecheck/test`) | `npm run build` green |
| P1-03 | Firebase setup: client + admin SDK wrappers, emulator config | Emulators run; admin only server-side |
| P1-04 | `types/` package with all §7 interfaces + zod schemas | Imported by app & functions |
| P1-05 | i18n: next-intl, `/ar` `/en` routes, `messages/ar.json` `en.json`, `dir` switching | Locale switcher toggles RTL/LTR correctly |
| P1-06 | Theme: dark/light/system with persistence | No FOUC; both themes on all base components |
| P1-07 | AppShell layout: sidebar/topbar/responsive, role-aware nav skeleton | All three areas routable behind placeholders |
| P1-08 | Auth: login, session cookies, middleware guards per area | Unauthed redirect; client role cannot open admin |
| P1-09 | Users & roles: seed roles, invite flow, custom claims Function, team page | Invite→accept→role enforced |
| P1-10 | RBAC lib + first `firestore.rules` (users/roles/settings) + rules tests | Rules tests green in emulator |

### Phase 2 — Core Management (P2-01 … P2-08)
| # | Ticket | Done when |
|---|---|---|
| P2-01 | Clients CRUD + list/detail + onboarding checklist model | Owner creates client; checklist renders |
| P2-02 | Client Portal shell + client auth scoping | Client sees only own data |
| P2-03 | Portal onboarding wizard + brief/asset upload (Storage rules) | Files land in `clients/{id}/uploads` |
| P2-04 | Projects CRUD + team membership | Membership drives staff visibility |
| P2-05 | Tasks model + kanban board + task detail | Status transitions validated |
| P2-06 | Task assignment (human/agent stub) + reviewer defaults | Assignment writes audit log |
| P2-07 | Notifications collection + bell + mark-read | Approval/QA stubs notify |
| P2-08 | Rules for clients/projects/tasks/storage + tests | Cross-client read denied in tests |

### Phase 3 — Agent Workforce (P3-01 … P3-09)
| # | Ticket | Done when |
|---|---|---|
| P3-01 | Agent registry: seed 8 departments + ~28 agent profiles from spec (status `active`, tools empty/mock) | Directory renders by department |
| P3-02 | Agent profile detail page + edit form (Owner/Admin) | allowed/forbidden actions editable |
| P3-03 | Risk classifier lib + `ACTION_RISK` seed from Approval Matrix | Unit-tested incl. unknown→high |
| P3-04 | `agentRuns` model + `onTaskAssigned`/`onRunCreated` Functions (permission check + classify) | Forbidden action → failed run with reason |
| P3-05 | Approval Center UI + `decideApproval` API + `onApprovalDecided` | Medium→Manager, High→Owner enforced server-side |
| P3-06 | Mock connector + Hub router skeleton + `executeHubAction` | Mock run executes end-to-end with logs |
| P3-07 | Minimal LLM run loop (one Anthropic call, tool-mediated, cost meter, caps) | Run produces draft output; cap abort works |
| P3-08 | QA review model + queue UI + pass/fail/rework (human QA in MVP; QA Agent stub) | Rework loop bounded at 3 |
| P3-09 | Run detail timeline UI + agent performance rollup function | Steps/cost/QA visible; client role blocked |

### Phase 3.5 — Agent Upload & Definition System (P3.5-01 … P3.5-08) — see §37
*Optional for first MVP tag: if it threatens the MVP timeline, ship `v0.1-mvp` after Phase 5 and run Phase 3.5 immediately after. Dependencies: Auth (P1), Roles (P1), Agent Registry (P3-01/02), Approval engine (P3-05), Storage rules (P2-03), Audit logs (pull the `auditWrite` lib forward from P5-01 if 3.5 runs before Phase 5).*

| # | Ticket | Done when |
|---|---|---|
| P3.5-01 | Agent Markdown Standard: template file `docs/blueprint/AGENT_DEFINITION_TEMPLATE.md` + zod schema for `AgentProfileDraft` + section-key map | Template parses to a 100%-valid draft in unit tests |
| P3.5-02 | Upload pipeline: Storage path + `/api/agents/import` + `onAgentMarkdownUploaded` + `agentImports` doc lifecycle | Non-admin upload rejected (rules test); >1MB / non-md rejected |
| P3.5-03 | Parser + extractor (`lib/agents/import/parser.ts`, `extractor.ts`) — heading-keyed, list-aware, fenced-block-aware (System Prompt section) | Round-trip test: template → draft → all required fields populated |
| P3.5-04 | Validation engine (12 rules of §37.3) + `agentValidationReports` + report UI page | Each rule has a failing fixture test; missing required field blocks progression |
| P3.5-05 | Risk classifier integration + permission/tool/memory mappers (unknown tool → error; unknown action → high + warning) | Risk report rendered; mapper output editable in review UI by Owner only |
| P3.5-06 | Review + activation flow: import stepper UI, QA review hook, `agentActivationApprovals`, `activateImportedAgent` | Agent provably cannot receive tasks before status `active` (test); no auto-activation path exists |
| P3.5-07 | Versioning: re-upload for existing agent → `agentProfileVersions`, `agentPromptVersions`, `agentDefinitionDiffs` + diff viewer | Active version untouched until new version approved (test) |
| P3.5-08 | Audit events for all §37.6 actions + rules tests for all new collections + E2E import happy path | Full event trail visible in audit explorer |

### Phase 4 — Access & Integrations (P4-01 … P4-06)
| # | Ticket | Done when |
|---|---|---|
| P4-01 | Secret Manager setup + `submitVaultSecret` Function | Secret never appears in Firestore (test asserts) |
| P4-02 | Vault UI (admin) + entry lifecycle + usage subcollection | Revoke blocks resolution immediately |
| P4-03 | Portal access-granting page (`vaultStatus` projection) | Client sees status only, no refs |
| P4-04 | Connector registry: seed all §3 connectors as `placeholder` with action catalogs | Integration Center renders catalogs |
| P4-05 | Enable/disable/test endpoints + health dots (mock tests pass, real ones NOT_IMPLEMENTED) | Toggle audit-logged |
| P4-06 | Expiry sweeper + access-expiring notifications | Hourly job in emulator test |

### Phase 5 — Reports, Memory, Audit (P5-01 … P5-06)
| # | Ticket | Done when |
|---|---|---|
| P5-01 | Audit log writer lib used by all mutating paths + explorer UI | Immutability rule tested |
| P5-02 | Memory model + scoped read/write helpers + memory browser | Cross-client leak test fails closed |
| P5-03 | Prompt + SOP libraries (CRUD, versioning) | Agent context pulls from them |
| P5-04 | Report builder (internal: executive/agent; client: campaign basic) + sanitizer | Client payload contains zero internal fields (test) |
| P5-05 | Portal published reports + report center | Publish toggle works |
| P5-06 | MVP QA pass (run Final QA Prompt §36.9), fix list, tag `v0.1-mvp` | All checks green |

### Phases 6–7 are post-MVP (see §30–31).

---

## 25. Phase 1 — Foundation
**Scope:** audit, tooling, Firebase wiring, types, i18n (ar/en + RTL/LTR), theming, AppShell, auth + sessions, users/roles/invites, RBAC + first rules.
**Out of scope:** any client/project/task/agent logic.
**Exit criteria:** bilingual themed shell with three guarded areas; invited user logs in with correct role; rules tests green; build/typecheck/lint green.
**Key risks:** RTL regressions (mitigate: Tailwind logical properties `ms-/me-/ps-/pe-`, no `left/right` utilities); claims propagation delay (force token refresh after role change).

## 26. Phase 2 — Core Management
**Scope:** clients (+onboarding checklist), client portal shell + uploads, projects (+team membership), tasks (kanban, transitions, assignment), notifications, rules for all of it.
**Exit criteria:** Owner creates client → client completes onboarding in portal → project + tasks flow with audit entries; cross-client isolation proven by rules tests.

## 27. Phase 3 — Agent Workforce
**Scope:** agent registry/profiles (all departments seeded), risk classifier, run pipeline (permission check → classification → approval → mock execution), Approval Center, minimal LLM loop with cost caps, QA queue, run timelines, performance rollups.
**Exit criteria:** demo flow — task assigned to Google Ads Agent with action `google_ads.create_campaign_draft` (medium) → approval appears for Manager → approve → mock Hub executes → QA pass → task done → audit + cost recorded. A `critical` action is provably unexecutable.

## 27½. Phase 3.5 — Agent Upload & Agent Definition System
**Scope (full spec in §37):** the "hire an agent from a job file" pipeline — markdown standard + template, upload to Storage, parser/extractor, 12-rule validation engine, risk classification, permission/tool/memory mappers, QA review hook, Owner activation approval, versioning with diffs, full audit trail, and the four import UI pages.
**Out of scope:** any change to the run pipeline itself; uploaded definitions only ever produce standard `agents` docs that the existing Phase 3 runtime consumes.
**Exit criteria:** Owner uploads the template `.md` → reviews extracted profile, validation report, and risk report → approves → agent appears in registry and can be assigned a task; an unapproved import provably cannot receive tasks; a re-upload produces a diff and leaves the active version running until approved; every step appears in the audit explorer.
**Sequencing:** runs after Phase 3 (registry + approvals exist) and may run in parallel with Phase 4. If MVP timeline is tight, defer past the `v0.1-mvp` tag.

## 28. Phase 4 — Access & Integrations
**Scope:** Secret Manager vault, vault UI + portal access granting, connector registry with placeholders + action catalogs, enable/test/toggle, expiry sweeps.
**Exit criteria:** secret round-trip without ever touching Firestore; revoked entry blocks a run mid-pipeline; Integration Center shows all connectors with health state.

## 29. Phase 5 — Reports & Memory
**Scope:** audit explorer, memory system + browser, prompt/SOP libraries, report builders + sanitizer, portal reports, MVP QA.
**Exit criteria:** client-facing report verifiably free of internal data; agent context includes scoped memory; `v0.1-mvp` tagged.

## 30. Phase 6 — Real Integrations (post-MVP)
Order: **GA4 (read-only) → Google Search Console (read) → Google Ads (read → drafts → mutations behind approvals) → GTM → WordPress → Merchant Center → Meta/TikTok/LinkedIn/Email.** Each connector: OAuth flow → vault entries → `testConnection` → read actions → low-risk writes → high-risk writes; per-connector integration tests with sandbox accounts; rate limits configured; replace `placeholder` status only after tests. Long-running work moves to Cloud Run workers + Cloud Tasks queue here.

## 31. Phase 7 — Creative Local MCP (post-MVP)
Photoshop, After Effects, Blender, Browser MCP, File System MCP. Architecture: a local **MCP bridge agent** (desktop machine) connects outbound to the Hub (job polling or authenticated socket — never inbound ports), executes local MCP calls, streams logs back. File System MCP locked to a whitelisted workspace root; outputs uploaded to Storage under the client folder. All creative actions are at least `medium` risk (drafts) and outputs always pass brand QA. **Do not start before MVP tag exists.**

---

## 32. Testing Plan

| Layer | Tooling | Coverage targets |
|---|---|---|
| Unit | Vitest | risk classifier (every matrix row + unknown→high), RBAC `can()` (full role×perm table), task transition validator, cost cap math, report sanitizer, context builder scoping |
| Rules | Firebase emulator + `@firebase/rules-unit-testing` | every collection × every role; cross-client denial; auditLogs immutability; vault read denial; server-only field writes |
| Integration | Emulator suite + Functions | task→run→approval→mock-execute→QA→done happy path; rejection/rework; approval expiry; cap abort; revoked vault blocks run |
| E2E | Playwright | login per role; AR-RTL and EN-LTR smoke on all key pages; approval decision UI; client portal isolation; dark/light snapshots |
| Security | Manual + scripted | no secrets in Firestore export; no NEXT_PUBLIC leakage of server vars; critical actions have no executor (grep + runtime test) |
| CI gate | GitHub Actions (or equivalent) | typecheck + lint + unit + rules tests on every PR; e2e nightly |

---

## 33. Deployment Plan

**Environments:** `dev` (emulators, local), `staging` (separate Firebase project, seeded fake data), `production`. One Firebase project per env; never share.
**Hosting:** Next.js via Firebase App Hosting (or Vercel + Firebase backend — pick once in P1-03 based on existing config; record decision in `docs/_audit`).
**Functions:** deploy per-codebase; secrets via `firebase functions:secrets` / Secret Manager bindings.
**Pipeline:** PR → CI gates → merge to `main` → auto-deploy staging → manual promote to production (Owner approval, fittingly). Firestore indexes and rules deployed from repo files only (no console editing). Backups: scheduled Firestore export to GCS (daily, 30-day retention) before any phase deployment.

---

## 34. Risks

| Category | Risk | Mitigation |
|---|---|---|
| Architecture | Firestore document/query limits as runs/steps grow (1MB doc cap) | Cap `steps[]` at N entries then spill to subcollection `agentRuns/{id}/steps`; design converters for both from day one |
| Architecture | Functions cold starts / 9-min limits for agent loops | Keep MVP loops short; Cloud Run in Phase 6 |
| Security | Secret leakage into Firestore/logs | secretRef-only design; log scrubber; CI grep test; Secret Manager IAM limited to Hub SA |
| Security | Prompt injection via client uploads/web content steering agents to risky actions | Hub mediation + risk classifier are outside the LLM; forbidden lists hard-enforced; critical actions executor-less |
| Security | Forged approval docs | Decisions only via API/Function verifying role; rules deny direct status writes |
| Cost | Runaway LLM/API spend | per-run/daily/monthly caps per agent + global daily cap; cost rollups + alerts |
| Complexity | Building all 28 agents' real logic at once | MVP: profiles + mock execution only; real capability added per connector in Phase 6 |
| API | Google/Meta API approval lead times, quota tiers, breaking changes | Apply for developer tokens early (during Phase 4); version-pin SDKs; connector contract isolates changes |
| Data | Cross-client contamination in memory/reports | Structural scoping + sanitizer + leak tests in CI |
| Scaling | Multi-tenant growth beyond Firestore comfort | Connector/runtime contracts are storage-agnostic; revisit Postgres for analytics at scale |
| Ops | Local creative MCP machines offline | Job queue with timeouts + human fallback notification (Phase 7) |

---

## 35. Anti-Mess Rules (binding for all coding agents)

1. **Never overwrite an existing file without an approved File Change Plan.** Unknown files → CONFLICTS.md, stop, ask.
2. **One phase at a time.** No "while I'm here" work from later phases. Feature flags keep later-phase UI hidden, not half-built.
3. **No hardcoded credentials, ever.** No keys in code, Firestore, fixtures, or tests; `.env.example` only lists names.
4. **No direct external tool access from agents.** Every external call goes through `executeHubAction`. Any PR adding a `fetch` to an external API outside `functions/src/hub/` is rejected.
5. **No skipping approval logic.** No "temporary" auto-approve flags for medium+; tests assert the gates.
6. **No mixing client data.** Every client-owned doc carries `clientId`; every query filters by it; rules tests prove isolation.
7. **No internal logs/costs/run details in client-facing surfaces.** Portal reads projections and sanitized reports only.
8. **No Photoshop/AE/Blender work before the MVP tag.** Placeholders only until `v0.1-mvp` exists.
9. **No schema drift.** `/types` + zod is the single source of truth; Firestore writes go through typed converters.
10. **No deletes.** Archive (`archivedAt`) or move to `docs/_archive/` with approval.
11. **Every mutation writes an audit entry.** A mutating code path without `auditWrite()` fails review.
12. **Build/typecheck/lint/tests must pass after every ticket** — never merge red.
13. **No auto-activation of uploaded agents.** There must be no code path from `agentImports` to an active `agents` doc that skips validation → QA review → Owner/Admin approval. Uploaded markdown is untrusted input: its action/tool lists are *requests*, mapped and capped by the validation engine — never granted as written, and never able to exceed the connector catalog or bypass the Hub.
14. **System prompts and developer instructions are internal-only.** They never appear in client-readable collections, portal projections, client reports, or run outputs.

---

## 36. Exact Prompts for Claude Desktop Cowork / DeepSeek V4 Pro

> Usage: paste one prompt per session, with the project folder open. Replace `{{...}}` placeholders. Every prompt assumes `docs/blueprint/MASTER_BLUEPRINT.md` (this file) is present in the repo.

### 36.1 Project Folder Audit Prompt
```
ROLE: Senior architect performing a read-only audit. You must not create, modify, or delete any project file except new files under docs/_audit/.

CONTEXT: The repo contains an existing project plus docs/blueprint/MASTER_BLUEPRINT.md (the authoritative plan).

TASKS:
1. Recursively inventory the project (exclude node_modules, .next, .git, dist). 
2. Read package.json, next.config.*, firebase.json, firestore.rules, storage.rules, tsconfig.json and all docs/planning files.
3. Produce docs/_audit/EXISTING_INVENTORY.md: full tree + one-line purpose per top-level item + detected stack versions.
4. Produce docs/_audit/BLUEPRINT_MAPPING.md: a table mapping every Blueprint §5 folder, §6 collection, §18 page, §20 route, §21 function to {existing path | MISSING}.
5. Produce docs/_audit/CONFLICTS.md: every contradiction between existing code/docs and the Blueprint, each with: location, nature of conflict, proposed resolution, decision=PENDING.
6. Produce docs/_audit/READINESS.md: which Phase 1 tickets (Blueprint §24) are already partially done, and the recommended starting ticket.

RULES: Read-only outside docs/_audit/. Do not resolve conflicts. Do not refactor. End with a summary: counts of KEEP/EXTEND/CONFLICT/MISSING and your top 5 observations.
```

### 36.2 Phase 1 Implementation Prompt
```
ROLE: Senior full-stack engineer implementing Phase 1 (Foundation) ONLY, per docs/blueprint/MASTER_BLUEPRINT.md §24 (tickets P1-01..P1-10) and §25.

PRECONDITIONS: docs/_audit/ exists from the audit. If not, stop and request the audit first. If CONFLICTS.md has PENDING items touching Phase 1 scope, stop and list them.

PROCESS — for EACH ticket in order P1-02..P1-10:
1. Re-read the relevant Blueprint sections (§5 structure, §7 types, §22 rules, §23 env).
2. Write a File Change Plan to docs/_audit/CHANGE_PLAN_PHASE_1.md (append per ticket): files to CREATE, files to MODIFY with exact intended diff summary, files explicitly UNTOUCHED.
3. Implement. Preserve all existing code; extend, never rewrite. New deps: add, never remove.
4. Run: npm run typecheck && npm run lint && npm run build && npm test. Fix until green before the next ticket.
5. Append to docs/_audit/CHANGELOG_PHASE_1.md: ticket id, files touched, decisions made.

SCOPE GUARDS: No clients/projects/tasks/agents code. i18n must cover ar+en with correct RTL/LTR using Tailwind logical properties. Auth uses Firebase session cookies; admin SDK server-side only. Seed the 12 roles from §6. Rules + emulator tests for users/roles/settings.

FINISH: Summary of all changes, test results, and any deferred items.
```

### 36.3 Phase 2 Implementation Prompt
```
ROLE: Senior full-stack engineer implementing Phase 2 (Core Management) ONLY — Blueprint §24 tickets P2-01..P2-08 and §26.

PRECONDITIONS: Phase 1 complete (verify: locales work, auth guards work, rules tests green). Otherwise stop and report.

PROCESS: Same 5-step loop as Phase 2 prompt (plan → implement → verify → changelog), writing CHANGE_PLAN_PHASE_2.md / CHANGELOG_PHASE_2.md.

SCOPE: clients (+ onboarding checklist per §6), portal shell with strict clientId scoping, portal uploads to clients/{id}/uploads with storage rules, projects with team membership, tasks with the §10 status machine (validate transitions in code AND deny illegal writes in rules), assignment + reviewer defaults, notifications. Every mutation calls the audit writer.

HARD RULES: A client-role session must be provably unable to read another client's docs — add rules tests for this. No agent execution logic yet (assignment to an agent only sets fields). 

FINISH: Demo script in docs/_audit/DEMO_PHASE_2.md (manual steps to verify the flow) + summary.
```

### 36.4 Phase 3 Implementation Prompt
```
ROLE: Senior engineer + AI systems engineer implementing Phase 3 (Agent Workforce) ONLY — Blueprint §24 tickets P3-01..P3-09, §9, §10, §11, §13 (mock only), §14, §27.

PRECONDITIONS: Phases 1–2 green.

SCOPE: Seed all agent departments and profiles from the Blueprint (mock toolAccess only). Implement risk classifier (unknown action → high; critical actions have NO executor anywhere — add a test that proves executeHubAction throws for them). Implement run pipeline Functions (onTaskAssigned, onRunCreated, onApprovalDecided), Approval Center with server-side role checks (medium=manager+, high=owner), the mock connector + Hub router, a minimal Anthropic-based run loop with per-run/daily cost caps and step logging, QA queue with pass/fail/rework (max 3 rework cycles), run timeline UI, performance rollup.

HARD RULES: The LLM never receives credentials or raw endpoints; tool calls route through executeHubAction only. agentRuns are never readable by client role (rules test). No real external connector code.

FINISH: End-to-end demo per §27 exit criteria documented in docs/_audit/DEMO_PHASE_3.md + summary + test results.
```

### 36.5 Phase 4 Implementation Prompt
```
ROLE: Senior engineer with security focus implementing Phase 4 (Access & Integrations) ONLY — Blueprint §24 P4-01..P4-06, §12, §13, §28.

PRECONDITIONS: Phases 1–3 green.

SCOPE: Secret Manager integration via submitVaultSecret (secret value must never be written to Firestore, logs, or returned to the caller — add an automated test asserting the Firestore emulator export contains no submitted test secret). Vault admin UI + lifecycle + usage subcollection. Portal access page reading the vaultStatus projection only. Seed ALL connectors from Blueprint §3/§13 as status 'placeholder' with full action catalogs and risk levels. Enable/disable/test endpoints with audit logging. Hourly expiration sweeper + notifications.

HARD RULES: Only the Hub function service account may access secrets. Revoking an entry must block an in-flight resolution (test). No real provider API calls — testConnection for placeholders returns NOT_IMPLEMENTED cleanly.

FINISH: Security checklist results + summary in docs/_audit/CHANGELOG_PHASE_4.md.
```

### 36.5b Phase 3.5 Implementation Prompt (Agent Upload & Definition System)
```
ROLE: Senior engineer implementing Phase 3.5 (Agent Upload & Agent Definition System) ONLY — Blueprint §24 tickets P3.5-01..P3.5-08 and §37 in full.

PRECONDITIONS: Phases 1–3 green (agent registry, approval engine, storage rules exist). If the auditWrite lib (P5-01) does not exist yet, implement it first as a sub-ticket and note it in the changelog.

PROCESS: Same loop as other phases — per ticket: re-read §37 + relevant sections, append File Change Plan to docs/_audit/CHANGE_PLAN_PHASE_3_5.md, implement preserving existing code, run typecheck/lint/build/tests until green, append to CHANGELOG_PHASE_3_5.md.

SCOPE: Markdown standard + AGENT_DEFINITION_TEMPLATE.md; upload via API to agent-imports/{importId}/source.md (Owner/Admin only, .md only, ≤1MB); parser + extractor into AgentProfileDraft (zod-validated); the 12 validation rules of §37.3 each with a failing-fixture unit test; risk classification + permission/tool/memory mappers (unknown tool = error, unknown action = high risk + warning); import stepper UI with the 4 pages of §37.5; QA review hook; agentActivationApprovals decided only by Owner/Admin via API; activateImportedAgent creating agents + agentProfileVersions + agentPromptVersions (and agentDefinitionDiffs on re-upload); audit events for every §37.6 action; rules + rules tests for all new collections.

HARD RULES:
- No code path may activate an imported agent without an approved agentActivationApprovals doc — add a test that attempts every shortcut and asserts failure.
- Imported allowedActions/toolsRequired are REQUESTS: they must be intersected with the connector action catalog; anything unknown is rejected or flagged, never granted.
- An agent whose import is not 'active' must be unassignable (task assignment validator + rules test).
- rawMarkdown, systemPrompt, developerInstructions must be unreadable by client and ai_agent roles (rules tests).
- Re-upload never mutates the active agents doc until the new version is approved.

FINISH: Demo script docs/_audit/DEMO_PHASE_3_5.md (upload template → review → approve → assign task; plus a failing upload showing the validation report) + summary + test results.
```

### 36.6 Code Review Prompt
```
ROLE: Principal engineer performing a read-only review of {{PHASE_OR_PR}} against docs/blueprint/MASTER_BLUEPRINT.md.

CHECK, with file:line references:
1. Anti-Mess Rules §35 — list every violation.
2. Architecture conformance — folder structure §5, types §7 single-source, status machines §10/§11/§14.
3. Security — credentials handling, client data isolation, server-only fields, approval gates, audit coverage of mutations.
4. i18n/RTL — hardcoded strings, physical direction utilities (left/right margins), missing ar keys.
5. Tests — what changed without a covering test.
6. Quality — dead code, duplicated logic, missing error handling, unbounded queries.

OUTPUT: docs/_audit/REVIEW_{{PHASE}}.md with findings grouped BLOCKER / MAJOR / MINOR, each with a concrete fix suggestion. Modify no source files.
```

### 36.7 Bug Fixing Prompt
```
ROLE: Senior engineer fixing exactly one reported bug.

BUG: {{description, reproduction steps, expected vs actual}}

PROCESS:
1. Reproduce (or trace) and write the root-cause hypothesis BEFORE editing.
2. Write/extend a failing test that captures the bug.
3. Plan the minimal fix (files + reasoning) and record it in docs/_audit/BUGFIXES.md.
4. Implement the minimal fix only — no refactors, no drive-by changes, no dependency bumps.
5. Run typecheck/lint/build/tests; confirm the new test passes and nothing else broke.
6. Append outcome to docs/_audit/BUGFIXES.md.

RULES: Respect Anti-Mess Rules §35. If the root cause is an architectural conflict with the Blueprint, stop and write it to CONFLICTS.md instead of patching around it.
```

### 36.8 Firebase Rules Review Prompt
```
ROLE: Security reviewer for firestore.rules, storage.rules, and rules tests, against Blueprint §22 and §12.

CHECK:
1. Every collection in §6 has explicit rules (no default-allow paths; confirm a top-level deny).
2. Role matrix conformance per §8/§22 — table of collection × role × allowed ops, flag mismatches.
3. Client isolation: client role limited to token.clientId everywhere; vault docs unreadable by clients; agentRuns unreadable by clients.
4. Immutability: auditLogs update/delete denied; server-only fields (riskLevel, approvalId, qa, status on approvals) not writable by clients.
5. Storage rules mirror Firestore ownership.
6. Tests: every rule branch above has an emulator test; list missing tests.

OUTPUT: docs/_audit/RULES_REVIEW.md with PASS/FAIL per check + exact rule snippets to fix (proposed, not applied). Modify nothing.
```

### 36.9 Final MVP QA Prompt
```
ROLE: QA lead executing the MVP acceptance pass for tag v0.1-mvp, per Blueprint §24 (all phases 1–5) and §32.

PROCESS:
1. Run full test suite + build for both locales; record results.
2. Execute manual scripts docs/_audit/DEMO_PHASE_2.md and DEMO_PHASE_3.md.
3. Walk the MVP checklist (Blueprint MVP scope items 1–16) and mark each PASS/FAIL with evidence (screenshot path or test name).
4. Security spot-checks: secret-leak grep on emulator export, client cross-tenant attempt, critical-action execution attempt, direct approval status write attempt.
5. RTL/LTR + dark/light visual pass on: dashboard, tasks board, approval center, run detail, portal dashboard, reports.
6. File every failure as a bug entry in docs/_audit/MVP_QA_REPORT.md (severity, repro, suspected area). Fix NOTHING in this session.

OUTPUT: docs/_audit/MVP_QA_REPORT.md with a final verdict: RELEASE / BLOCKED (with blocker list).
```

---

## 37. Agent Upload & Agent Definition System (Phase 3.5)

Adding an agent = hiring an employee from a structured job file. The Owner/Admin uploads a `.md` agent definition; the system parses, validates, risk-classifies, maps permissions/tools/memory, routes it through QA and Owner approval, versions it, and only then activates it in the Agent Registry. **There is no auto-activation path** (Anti-Mess Rule 13).

### 37.1 Pipeline (canonical, enforced by status machine)

```
Owner/Admin → Agent Ops Center → Add New Agent → upload .md
  → Storage: agent-imports/{importId}/source.md            (status: uploaded)
  → parseAgentMarkdown: heading-keyed section map           (parsed | validation_failed)
  → extractAgentProfile: sections → AgentProfileDraft
  → validateAgentProfile: 12 rules (§37.3)                  (validation_failed → report, STOP)
  → classifyAgentRisk: per-action + agent-level risk
  → Permission Mapper: requested actions ∩ system action catalog
  → Tool Mapper: requested tools ∩ registered connectors (Hub only)
  → Memory Mapper: requested scopes → memoryAccess matrix (least privilege)
  → QA Agent review of the definition (brand/policy/coherence)
  → Owner/Admin review UI (editable mapper output)          (pending_review)
  → agentActivationApprovals decision                       (approved | rejected)
  → activateImportedAgent: agents doc + version snapshots   (active)
  → Agent appears in registry and may receive tasks
```

State machine: `uploaded → parsed → (validation_failed) | pending_review → approved | rejected → active → archived`. Transitions are written **only** by Cloud Functions; any direct client write to `status` is denied by rules. A task assignment validator refuses any `assignedAgentId` whose backing import/profile is not `active`.

### 37.2 Agent Markdown Standard

Canonical template lives at `docs/blueprint/AGENT_DEFINITION_TEMPLATE.md`. Recognized H1/H2 sections (order-independent, heading-keyed):

```md
# Agent Name
## Job Title
## Department
## Purpose
## Responsibilities
## Skills
## Allowed Actions
## Forbidden Actions
## Approval Required Actions
## Tools Required
## MCP/API Access Required
## Memory Access
## Input Requirements
## Output Format
## SOPs
## Quality Rules
## Risk Rules
## KPIs
## Error Handling
## Escalation Rules
## Example Tasks
## System Prompt
## Developer Instructions
## Notes
```

Parsing conventions: list sections are `- item` bullets; `Allowed/Forbidden/Approval Required Actions` items must be action keys (`provider.verb_noun`) or are flagged; `Tools Required` / `MCP/API Access Required` items must be connector keys; `Memory Access` is a bullet list `client: read_write` etc.; `System Prompt` and `Developer Instructions` bodies are taken verbatim (fenced blocks supported); unknown headings land in `notes` with a warning.

**Required fields (activation blockers if missing):** Agent Name, Job Title, Department, Purpose, Responsibilities, Allowed Actions, Forbidden Actions, Approval Required Actions, Tools Required, Memory Access, Output Format, Quality Rules, Risk Rules, KPIs, System Prompt.

**Types (added to `/types/agent-import.ts`):**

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
  code: string;                       // e.g. 'MISSING_FIELD', 'UNKNOWN_TOOL'
  severity: 'error' | 'warning';     // any error ⇒ validation_failed
  field?: string; message: LocalizedText; suggestion?: string;
}

export interface AgentRiskReport {
  agentRiskLevel: RiskLevel;
  perActionRisks: { actionKey: string; riskLevel: RiskLevel }[];
  reasons: string[]; classifierVersion: string;
}

export interface AgentImport extends BaseDoc {
  uploadedBy: string; fileName: string;
  filePath: string;                   // agent-imports/{importId}/source.md
  rawMarkdown: string;                // internal-only (rules)
  extractedJson?: AgentProfileDraft;
  validationReport: ValidationIssue[];
  riskReport?: AgentRiskReport;
  status: AgentImportStatus;
  targetAgentId?: string;             // set on re-upload → versioning path
  qaReviewId?: string; approvalId?: string;
}
```

Mapping draft → `AgentProfile` (§9): `department` → `departmentKey` (must exist); `toolsRequired ∪ mcpApiAccessRequired` → `toolAccess` (validated connector keys); `memoryAccess` matrix → §9 `memoryAccess` (scopes with level ≠ none; clientScoped=true unless Owner overrides); `systemPrompt` → new `prompts` doc + `promptId`; `sops` matched to `sops` library by key or created as drafts; `approvalRequiredActions` feed per-agent risk overrides (an action listed here is treated as ≥ medium for this agent even if globally low); cost limits default from `settings.costCaps` (Owner edits in review).

### 37.3 Validation Engine (12 rules — every one has a fixture test)

| # | Rule | Severity |
|---|---|---|
| 1 | Missing required field (list in §37.2) | error |
| 2 | Invalid department (not in `departments`) | error |
| 3 | Invalid tool (not in connector registry — Hub is the only universe of tools) | error |
| 4 | Unsafe allowed action: any critical-risk action key in `allowedActions` | error (auto-moved to forbidden in suggestion) |
| 5 | Conflict: action in both `allowedActions` and `forbiddenActions` | error (forbidden wins) |
| 6 | Action with global risk ≥ medium listed as auto-executable without appearing in `approvalRequiredActions` | error (suggestion: add to approval list) |
| 7 | Duplicate agent name/key vs registry (unless `targetAgentId` set → versioning path) | error |
| 8 | Excessive memory permissions: `companyMemory: write/read_write` or `marketMemory: write` for non-Operations departments | warning → Owner must explicitly confirm in review |
| 9 | Excessive tool permissions: tools unrelated to declared department/skills (heuristic map) | warning |
| 10 | Missing/empty Output Format | error |
| 11 | Missing Quality Rules (QA cannot gate without them) | error |
| 12 | High-risk allowed actions present but Escalation Rules missing | error |

Any `error` ⇒ status `validation_failed`, full report saved to `agentValidationReports` + rendered on the validation page; activation impossible until a corrected file is re-uploaded (new import doc, original archived). Warnings allow progression but each must be acknowledged in the Activation Checklist.

### 37.4 Risk Classification of Imported Agents

`agentRiskLevel = max(risk of all allowedActions)` via the §11 classifier (unknown action → high), with category floors: any vault/billing/ownership-touching capability ⇒ critical. Examples — Low: Reporting/Content-Draft/Audit agents · Medium: SEO/CRO/WordPress-Draft agents · High: Google Ads/Meta Ads/Merchant Center agents · Critical: Billing/Access-Vault/Account-Ownership agents. Consequences: high-risk agents require Owner (not Admin) activation decision; **critical-risk agents cannot be activated via import at all** — the activation function refuses and directs to manual creation by the Owner with explicit per-action setup (consistent with §11: critical = manual only).

### 37.5 UI

Pages (under `(agent-ops)`, locale-prefixed): `/agents/import` (upload + drag-drop + template download + imports list) · `/agents/import/[importId]` (stepper: Uploaded → Parsed → Validated → QA → Review → Approval → Active; parsed profile preview side-by-side with raw md) · `/agents/import/[importId]/validation` (full report, Manager comments) · `/agents/import/[importId]/approve` (activation checklist: warnings acknowledged, mapper outputs confirmed, cost limits set, manager assigned; Approve/Reject with reason) · `/agents/[agentId]` (existing profile page + Versions tab with `AgentVersionDiffViewer`).
Components: as listed in §19 (Agent Import group).

### 37.6 Versioning & Audit

**Versioning:** re-upload with `targetAgentId` → new import → on approval, `activateImportedAgent` writes `agentProfileVersions` (n+1) + `agentPromptVersions` (n+1), computes `agentDefinitionDiffs` (field diffs + permission delta + risk delta — permission *expansions* highlighted red in the diff viewer and require explicit Owner confirmation), then atomically swaps the live `agents` doc. The previous version is marked `supersededAt`, never deleted; rollback = re-activating a prior snapshot through the same approval flow. **The active version is never mutated before the new version is approved.**

**Audit events (all via `auditWrite`, actorType per actor):** `agentImport.uploaded`, `.parsed`, `.validation_passed`, `.validation_failed`, `.risk_classified`, `.permissions_mapped`, `.tools_mapped`, `.qa_reviewed`, `.approved`, `.rejected`, `.activated`, `.archived`, `.version_updated`. Each carries `importId`, `agentId?`, and a before/after summary.

### 37.7 Security Summary

| Actor | Can |
|---|---|
| Owner | Everything: upload, review, edit mappings, approve/reject, activate, change permissions/tools/memory, archive, rollback |
| Admin | Same as Owner except activating high-risk agents (Owner-only) unless settings flag grants it |
| Manager | View profiles + import list/reports; request a new agent import (creates a request notification); comment on validation reports |
| Other staff | View activated agent profiles only |
| Client | ❌ Nothing: no import files, no validation reports, no system prompts, no developer instructions, no raw markdown — enforced by rules and by API projection |
| AI Agent | ❌ Cannot upload agents, modify its own profile, expand its own permissions, or activate anything; the runtime never exposes import endpoints as tools |

---

*End of Master Implementation Blueprint v1.1. Implementation begins with the Audit Prompt (§36.1), then Phase 1. The Agent Upload module (§37) is implemented as Phase 3.5 via the §36.5b prompt.*
