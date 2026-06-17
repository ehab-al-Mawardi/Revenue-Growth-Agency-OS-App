# BLUEPRINT MAPPING — Revenue Growth Agency OS

**Audit date:** 2026-06-12
**Blueprint version:** v1.1
**Phases reference:** IMPLEMENTATION_PHASES.md (all phases 0–10)

---

## Legend

| Symbol | Meaning |
|---|---|
| MISSING | Blueprint item has no implementation |
| EXISTS | Path exists, matches blueprint |
| DUPLICATED | Two+ implementations of the same concern |
| RENAMED | Same concept, different name |

---

## 1. Folder Structure Mapping (Blueprint §5)

| Blueprint §5 Path | Existing Path | Status | Phase |
|---|---|---|---|
| `project-root/docs/` | `docs/` | EXISTS (has files) | 0 |
| `project-root/docs/blueprint/` | `docs/blueprint/` | EXISTS | 0 |
| `project-root/docs/_audit/` | `docs/_audit/` | EXISTS (writing) | 0 |
| `project-root/docs/_archive/` | — | MISSING | — |
| `project-root/app/` | `app/` | EXISTS (empty) | 1 |
| `project-root/app/[locale]/` | — | MISSING | 1 |
| `project-root/app/[locale]/(auth)/` | — | MISSING | 1 |
| `project-root/app/[locale]/(auth)/login/` | — | MISSING | 1 |
| `project-root/app/[locale]/(auth)/invite/[token]/` | — | MISSING | 1 |
| `project-root/app/[locale]/(admin)/dashboard/` | — | MISSING | 1 |
| `project-root/app/[locale]/(admin)/clients/` | — | MISSING | 2 |
| `project-root/app/[locale]/(admin)/projects/` | — | MISSING | 2 |
| `project-root/app/[locale]/(admin)/tasks/` | — | MISSING | 2 |
| `project-root/app/[locale]/(admin)/team/` | — | MISSING | 1 |
| `project-root/app/[locale]/(admin)/approvals/` | — | MISSING | 4 |
| `project-root/app/[locale]/(admin)/reports/` | — | MISSING | 7 |
| `project-root/app/[locale]/(admin)/vault/` | — | MISSING | 5 |
| `project-root/app/[locale]/(admin)/integrations/` | — | MISSING | 9 |
| `project-root/app/[locale]/(admin)/audit/` | — | MISSING | 7 |
| `project-root/app/[locale]/(admin)/settings/` | — | MISSING | 1 |
| `project-root/app/[locale]/(agent-ops)/agents/` | — | MISSING | 3 |
| `project-root/app/[locale]/(agent-ops)/agents/import/` | — | MISSING | 3.5 |
| `project-root/app/[locale]/(agent-ops)/runs/` | — | MISSING | 6 |
| `project-root/app/[locale]/(agent-ops)/queue/` | — | MISSING | 6 |
| `project-root/app/[locale]/(agent-ops)/qa/` | — | MISSING | 6 |
| `project-root/app/[locale]/(agent-ops)/memory/` | — | MISSING | 8 |
| `project-root/app/[locale]/(portal)/portal/dashboard/` | — | MISSING | 2 |
| `project-root/app/[locale]/(portal)/portal/onboarding/` | — | MISSING | 2 |
| `project-root/app/[locale]/(portal)/portal/projects/` | — | MISSING | 2 |
| `project-root/app/[locale]/(portal)/portal/reports/` | — | MISSING | 7 |
| `project-root/app/[locale]/(portal)/portal/approvals/` | — | MISSING | 4 |
| `project-root/app/[locale]/(portal)/portal/assets/` | — | MISSING | 2 |
| `project-root/app/[locale]/(portal)/portal/access/` | — | MISSING | 5 |
| `project-root/app/api/` | — | MISSING | 1 |
| `project-root/components/ui/` | — | MISSING | 1 |
| `project-root/components/layout/` | — | MISSING | 1 |
| `project-root/components/data/` | — | MISSING | 2 |
| `project-root/components/forms/` | — | MISSING | 2 |
| `project-root/components/agents/` | — | MISSING | 3 |
| `project-root/components/approvals/` | — | MISSING | 4 |
| `project-root/components/reports/` | — | MISSING | 7 |
| `project-root/lib/firebase/` | — | MISSING | 1 |
| `project-root/lib/auth/` | — | MISSING | 1 |
| `project-root/lib/rbac/` | — | MISSING | 1 |
| `project-root/lib/i18n/` | — | MISSING | 1 |
| `project-root/lib/agents/` | — | MISSING | 3 |
| `project-root/lib/agents/import/` | — | MISSING | 3.5 |
| `project-root/lib/approvals/` | — | MISSING | 4 |
| `project-root/lib/vault/` | — | MISSING | 5 |
| `project-root/lib/integrations/` | — | MISSING | 9 |
| `project-root/lib/integrations/core/` | — | MISSING | 9 |
| `project-root/lib/integrations/google-ads/` | — | MISSING | 10 |
| `project-root/lib/integrations/ga4/` | — | MISSING | 10 |
| `project-root/lib/integrations/gtm/` | — | MISSING | 10 |
| `project-root/lib/integrations/gmc/` | — | MISSING | 10 |
| `project-root/lib/integrations/gsc/` | — | MISSING | 10 |
| `project-root/lib/integrations/wordpress/` | — | MISSING | 10 |
| `project-root/lib/integrations/meta/` | — | MISSING | 10 |
| `project-root/lib/integrations/tiktok/` | — | MISSING | 10 |
| `project-root/lib/integrations/linkedin/` | — | MISSING | 10 |
| `project-root/lib/integrations/email/` | — | MISSING | 10 |
| `project-root/lib/integrations/mcp/` | — | MISSING | 9 |
| `project-root/lib/memory/` | — | MISSING | 8 |
| `project-root/lib/reports/` | — | MISSING | 7 |
| `project-root/lib/utils/` | — | MISSING | 1 |
| `project-root/types/` | `types/` | EXISTS (empty) | 1 |
| `project-root/functions/src/triggers/` | — | MISSING | 1 |
| `project-root/functions/src/callable/` | — | MISSING | 3 |
| `project-root/functions/src/scheduled/` | — | MISSING | 4 |
| `project-root/functions/src/hub/` | — | MISSING | 6 |
| `project-root/functions/src/lib/` | — | MISSING | 1 |
| `project-root/tests/unit/` | — | MISSING | 1 |
| `project-root/tests/rules/` | — | MISSING | 1 |
| `project-root/tests/e2e/` | — | MISSING | 1 |
| `project-root/workers/` | `workers/` | EXISTS (empty) | 10 |
| `project-root/public/` | `public/` | EXISTS (empty) | 1 |
| `project-root/scripts/` | `scripts/` | EXISTS (empty) | 1 |

---

## 2. Configuration Files (Blueprint §5, §23)

| File | Status |
|---|---|
| `package.json` | MISSING |
| `tsconfig.json` | MISSING |
| `next.config.*` | MISSING |
| `firebase.json` | MISSING |
| `firestore.rules` | MISSING |
| `firestore.indexes.json` | MISSING |
| `storage.rules` | MISSING |
| `.env.example` | MISSING |
| ESLint config | MISSING |
| Prettier config | MISSING |

---

## 3. Firestore Collections (Blueprint §6)

| Collection | Status |
|---|---|
| `users` | MISSING |
| `roles` | MISSING |
| `departments` | MISSING |
| `clients` | MISSING |
| `projects` | MISSING |
| `tasks` | MISSING |
| `agents` | MISSING |
| `agentImports` | MISSING |
| `agentValidationReports` | MISSING |
| `agentRiskReports` | MISSING |
| `agentActivationApprovals` | MISSING |
| `agentProfileVersions` | MISSING |
| `agentPromptVersions` | MISSING |
| `agentDefinitionDiffs` | MISSING |
| `agentRuns` (+ subcollection `steps`) | MISSING |
| `approvals` | MISSING |
| `accessVault` (+ subcollection `usage`) | MISSING |
| `integrations` | MISSING |
| `mcpServers` | MISSING |
| `apiConnections` | MISSING |
| `reports` | MISSING |
| `memories` | MISSING |
| `prompts` | MISSING |
| `sops` | MISSING |
| `notifications` | MISSING |
| `auditLogs` | MISSING |
| `billing` | MISSING |
| `settings` | MISSING |
| `qaReviews` | MISSING |

**Total collections:** 29
**Existing:** 0
**Missing:** 29

---

## 4. TypeScript Types (Blueprint §7, §37.2)

| Type Definition | File (expected) | Status |
|---|---|---|
| `Locale`, `LocalizedText`, `RiskLevel`, `RoleKey`, `BaseDoc` | `types/core.ts` | MISSING |
| `User` | `types/user.ts` | MISSING |
| `Client`, `ChecklistItem` | `types/client.ts` | MISSING |
| `Project` | `types/project.ts` | MISSING |
| `TaskStatus`, `Task` | `types/task.ts` | MISSING |
| `AgentProfile` | `types/agent.ts` | MISSING |
| `RunStatus`, `AgentRun`, `RunStep` | `types/run.ts` | MISSING |
| `Approval` | `types/approval.ts` | MISSING |
| `VaultEntry` | `types/vault.ts` | MISSING |
| `Connector`, `HubExecuteRequest`, `HubExecuteResult` | `types/integration.ts` | MISSING |
| Memory, Report, QA types | `types/memory.ts`, `types/report.ts`, `types/qa.ts` | MISSING |
| `AgentImportStatus`, `MemoryAccessLevel`, `AgentProfileDraft`, `ValidationIssue`, `AgentRiskReport`, `AgentImport` | `types/agent-import.ts` | MISSING |

**Total type modules:** 12+ (7 listed in §7 + §37.2 additions)
**Existing:** 0
**Missing:** 12+

---

## 5. UI Pages (Blueprint §18)

| Page | Route | Status | Phase |
|---|---|---|---|
| Admin Dashboard | `/(admin)/dashboard` | MISSING | 1 |
| Clients list/detail | `/(admin)/clients/` | MISSING | 2 |
| Projects list/detail | `/(admin)/projects/` | MISSING | 2 |
| Tasks board/detail | `/(admin)/tasks/` | MISSING | 2 |
| Team (users, roles, depts) | `/(admin)/team/` | MISSING | 1 |
| Approvals center | `/(admin)/approvals/` | MISSING | 4 |
| Reports center | `/(admin)/reports/` | MISSING | 7 |
| Access Vault | `/(admin)/vault/` | MISSING | 5 |
| Integrations center | `/(admin)/integrations/` | MISSING | 9 |
| Audit explorer | `/(admin)/audit/` | MISSING | 7 |
| Settings | `/(admin)/settings/` | MISSING | 1 |
| Login | `/(auth)/login` | MISSING | 1 |
| Invite acceptance | `/(auth)/invite/[token]` | MISSING | 1 |
| Agents directory | `/(agent-ops)/agents/` | MISSING | 3 |
| Agent profile detail | `/(agent-ops)/agents/[agentId]` | MISSING | 3 |
| Agent Import — Upload | `/(agent-ops)/agents/import/` | MISSING | 3.5 |
| Agent Import — Review | `/(agent-ops)/agents/import/[importId]` | MISSING | 3.5 |
| Agent Import — Validation | `/(agent-ops)/agents/import/[importId]/validation` | MISSING | 3.5 |
| Agent Import — Approve | `/(agent-ops)/agents/import/[importId]/approve` | MISSING | 3.5 |
| Run queue | `/(agent-ops)/queue/` | MISSING | 6 |
| Run detail | `/(agent-ops)/runs/[runId]` | MISSING | 6 |
| QA review queue | `/(agent-ops)/qa/` | MISSING | 6 |
| Memory browser | `/(agent-ops)/memory/` | MISSING | 8 |
| Prompt & SOP libraries | `/(agent-ops)/library/` | MISSING | 3 |
| Portal dashboard | `/(portal)/portal/dashboard` | MISSING | 2 |
| Portal onboarding wizard | `/(portal)/portal/onboarding` | MISSING | 2 |
| Portal projects | `/(portal)/portal/projects` | MISSING | 2 |
| Portal reports | `/(portal)/portal/reports` | MISSING | 7 |
| Portal approvals | `/(portal)/portal/approvals` | MISSING | 4 |
| Portal assets | `/(portal)/portal/assets` | MISSING | 2 |
| Portal access grant | `/(portal)/portal/access` | MISSING | 5 |

**Total pages:** 31
**Existing:** 0
**Missing:** 31

---

## 6. UI Components (Blueprint §19)

| Component | Status | Phase |
|---|---|---|
| AppShell | MISSING | 1 |
| Sidebar (role-aware) | MISSING | 1 |
| Topbar | MISSING | 1 |
| LocaleSwitcher | MISSING | 1 |
| ThemeToggle | MISSING | 1 |
| Breadcrumbs | MISSING | 1 |
| PageHeader | MISSING | 1 |
| DataTable (sortable, RTL-aware) | MISSING | 1 |
| StatCard | MISSING | 1 |
| KpiGrid | MISSING | 7 |
| FilterBar | MISSING | 2 |
| EmptyState | MISSING | 2 |
| Pagination | MISSING | 2 |
| SearchInput | MISSING | 1 |
| DateRangePicker | MISSING | 2 |
| ClientCard | MISSING | 2 |
| ProjectCard | MISSING | 2 |
| TaskCard + TaskBoard | MISSING | 2 |
| StatusBadge | MISSING | 2 |
| PriorityBadge | MISSING | 2 |
| RiskBadge | MISSING | 2 |
| AgentCard | MISSING | 3 |
| AgentAvatar | MISSING | 3 |
| RunTimeline | MISSING | 6 |
| RunStepItem | MISSING | 6 |
| CostMeter | MISSING | 3 |
| ApprovalCard | MISSING | 4 |
| DecisionDialog | MISSING | 4 |
| VaultEntryCard | MISSING | 5 |
| ConnectorCard | MISSING | 9 |
| HealthDot | MISSING | 9 |
| ReportViewer | MISSING | 7 |
| ChecklistWizard | MISSING | 2 |
| AuditRow | MISSING | 7 |
| NotificationBell | MISSING | 2 |
| MemoryCard | MISSING | 8 |
| Agent Import group (13 components) | MISSING | 3.5 |
| Form wrappers + specific forms (8+) | MISSING | 1–3.5 |
| ConfirmDialog, Toast, LoadingSkeletons, ErrorBoundary | MISSING | 1 |

**Total components:** ~50+
**Existing:** 0
**Missing:** ~50+

---

## 7. API Routes (Blueprint §20)

| Route | Status | Phase |
|---|---|---|
| `POST /api/auth/session` | MISSING | 1 |
| `POST /api/users/invite` | MISSING | 1 |
| `PATCH /api/users/[id]/role` | MISSING | 1 |
| `POST /api/clients` | MISSING | 2 |
| `PATCH /api/clients/[id]` | MISSING | 2 |
| `POST /api/clients/[id]/onboarding/complete-item` | MISSING | 2 |
| `POST /api/projects` | MISSING | 2 |
| `PATCH /api/projects/[id]` | MISSING | 2 |
| `POST /api/tasks` | MISSING | 2 |
| `PATCH /api/tasks/[id]` | MISSING | 2 |
| `POST /api/tasks/[id]/assign` | MISSING | 2 |
| `POST /api/runs` | MISSING | 6 |
| `GET /api/runs/[id]` | MISSING | 6 |
| `POST /api/approvals/[id]/decide` | MISSING | 4 |
| `POST /api/vault/submit` | MISSING | 5 |
| `POST /api/vault/[id]/revoke` | MISSING | 5 |
| `POST /api/integrations/[key]/test` | MISSING | 9 |
| `POST /api/integrations/[key]/toggle` | MISSING | 9 |
| `GET /api/reports/[id]/download` | MISSING | 7 |
| `POST /api/reports/generate` | MISSING | 7 |
| `POST /api/notifications/read` | MISSING | 2 |
| `GET /api/audit` | MISSING | 7 |
| Agent Import routes (7 routes) | MISSING | 3.5 |
| Agent routes | MISSING | 3 |
| Prompt/SOP routes | MISSING | 3 |

**Total route endpoints:** ~29
**Existing:** 0
**Missing:** ~29

---

## 8. Cloud Functions (Blueprint §21, §37)

| Function | Type | Status | Phase |
|---|---|---|---|
| `onUserCreated` | Auth trigger | MISSING | 1 |
| `onTaskAssigned` | Firestore trigger | MISSING | 6 |
| `onRunCreated` | Firestore trigger | MISSING | 6 |
| `onApprovalDecided` | Firestore trigger | MISSING | 4 |
| `executeHubAction` | Callable | MISSING | 6/9 |
| `runAgentLoop` | Callable / Cloud Run | MISSING | 6 |
| `onRunCompleted` | Firestore trigger | MISSING | 6 |
| `onQaDecided` | Firestore trigger | MISSING | 6 |
| `submitVaultSecret` | Callable | MISSING | 5 |
| `sweepExpirations` | Scheduled (hourly) | MISSING | 4 |
| `generateScheduledReports` | Scheduled (daily) | MISSING | 7 |
| `rollupAgentPerformance` | Scheduled (daily) | MISSING | 6 |
| `rollupCosts` | Scheduled (daily) | MISSING | 6 |
| `auditWrite` | Shared lib | MISSING | 2 |
| `onAgentMarkdownUploaded` | Storage trigger | MISSING | 3.5 |
| `parseAgentMarkdown` | Internal/callable | MISSING | 3.5 |
| `extractAgentProfile` | Internal | MISSING | 3.5 |
| `validateAgentProfile` | Callable + auto | MISSING | 3.5 |
| `classifyAgentRisk` | Internal | MISSING | 3.5 |
| `createAgentActivationApproval` | Internal | MISSING | 3.5 |
| `activateImportedAgent` | Callable | MISSING | 3.5 |
| `learningLoop` | Scheduled (daily) | MISSING | 8 |

**Total functions:** 22
**Existing:** 0
**Missing:** 22

---

## 9. Security Rules (Blueprint §22)

| Target | Status |
|---|---|
| `firestore.rules` — users | MISSING |
| `firestore.rules` — roles | MISSING |
| `firestore.rules` — settings | MISSING |
| `firestore.rules` — departments | MISSING |
| `firestore.rules` — clients | MISSING |
| `firestore.rules` — projects | MISSING |
| `firestore.rules` — tasks | MISSING |
| `firestore.rules` — agents | MISSING |
| `firestore.rules` — agentImports + sub-collections | MISSING |
| `firestore.rules` — agentActivationApprovals | MISSING |
| `firestore.rules` — agentProfileVersions / agentPromptVersions | MISSING |
| `firestore.rules` — agentRuns | MISSING |
| `firestore.rules` — approvals | MISSING |
| `firestore.rules` — accessVault / vaultStatus | MISSING |
| `firestore.rules` — integrations / mcpServers / apiConnections | MISSING |
| `firestore.rules` — reports | MISSING |
| `firestore.rules` — memories | MISSING |
| `firestore.rules` — notifications | MISSING |
| `firestore.rules` — auditLogs (immutable) | MISSING |
| `firestore.rules` — billing | MISSING |
| `firestore.rules` — qaReviews | MISSING |
| `firestore.rules` — prompts / sops | MISSING |
| `storage.rules` — clients/{id}/** | MISSING |
| `storage.rules` — reports/{id}/** | MISSING |
| `storage.rules` — internal/** | MISSING |
| `storage.rules` — agent-imports/{id}/** | MISSING |

**Total rule blocks:** 26
**Existing:** 0
**Missing:** 26

---

## 10. Phase-by-Phase Status (IMPLEMENTATION_PHASES.md)

| Phase | Blueprint Tickets | Mapped Files | Overall Status |
|---|---|---|---|
| Phase 0 — Audit | P1-01 | `docs/_audit/*` (writing) | **IN PROGRESS** |
| Phase 1 — Foundation | P1-02..P1-10 | All MISSING | **NOT_STARTED** |
| Phase 2 — Core Management | P2-01..P2-08 | All MISSING | **NOT_STARTED** |
| Phase 3 — Agent Registry | P3-01..P3-02 | All MISSING | **NOT_STARTED** |
| Phase 3.5 — Agent Upload | P3.5-01..P3.5-08 | All MISSING | **NOT_STARTED** |
| Phase 4 — Approval Center | (P3-05 generalized) | All MISSING | **NOT_STARTED** |
| Phase 5 — Access Vault | P4-01..P4-03, P4-06 | All MISSING | **NOT_STARTED** |
| Phase 6 — Agent Runtime | P3-03..P3-09 | All MISSING | **NOT_STARTED** |
| Phase 7 — Reports & Analytics | P5-01, P5-04, P5-05 | All MISSING | **NOT_STARTED** |
| Phase 8 — Memory System | P5-02, P5-03 | All MISSING | **NOT_STARTED** |
| Phase 9 — MCP/API Hub | (P3-06, P4-04, P4-05) | All MISSING | **NOT_STARTED** |
| Phase 10 — External Integrations | — | All MISSING | **NOT_STARTED** |

---

## 11. Documentation Files

| File | Blueprint Reference | Status |
|---|---|---|
| `docs/blueprint/MASTER_BLUEPRINT.md` | §36 (prompts reference) | EXISTS — v1.1, complete |
| `docs/IMPLEMENTATION_PHASES.md` | Phase 0 spec | EXISTS — complete |
| `docs/DEEPSEEK_COWORK_PROMPTS.md` | Prompt template source | EXISTS — complete |
| `docs/blueprint/AGENT_DEFINITION_TEMPLATE.md` | §37.2 | MISSING (needed for P3.5-01) |

---

## Summary Counts

| Category | Total | Existing | Missing |
|---|---|---|---|
| Folder paths (subdirs) | 70+ | 11 (all empty) | 60+ |
| Config files | 10 | 0 | 10 |
| Firestore collections | 29 | 0 | 29 |
| Type modules | 12+ | 0 | 12+ |
| UI Pages | 31 | 0 | 31 |
| UI Components | 50+ | 0 | 50+ |
| API Routes | 29 | 0 | 29 |
| Cloud Functions | 22 | 0 | 22 |
| Security rule blocks | 26 | 0 | 26 |
| Documentation | 4 | 3 | 1 |
| **TOTAL** | **~283** | **14** (3 files + 11 empty dirs) | **~269** |
