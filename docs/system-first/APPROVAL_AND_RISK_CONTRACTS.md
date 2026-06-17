# APPROVAL_AND_RISK_CONTRACTS.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 (authoritative — §2.2, §10, §11, §16, §34, §37.4), `SERVICE_CONTRACTS.md` §4 (`RiskClassificationService`, `PermissionCheckService`, `ApprovalService`), `DOMAIN_MODELS.md` §5.3, §9, `RBAC_MATRIX.md` §4, §8, `SYSTEM_FIRST_ARCHITECTURE.md` B3/B4.
**Status:** Agent & Workflow layer companion document. Defines risk classification, approval routing, decision rights, escalation rules, expiry/rework, and the approval/risk audit trail. Does not replace or amend the Blueprint; the Blueprint wins on conflict.

---

## 1. Risk Classification (server-authoritative)

Risk is a static map `ACTION_RISK: Record<actionKey, RiskLevel>` (`functions/src/lib/risk.ts`) seeded from the Approval Matrix, overridable per-tenant in `settings.approvalDefaults`. **The server recomputes risk at run time; the stored/display value is never trusted** (Domain rule V3).

| Function | Behavior |
|---|---|
| `classifyAction(actionKey)` | Returns the action's risk. **Unknown action ⇒ `high`** (fail-safe, V4). |
| `classifyTask(requiredActions)` | `= max(per-action risk)`. Becomes `task.riskLevel`; `requiresApproval = riskLevel ≥ medium`. |
| `classifyAgent(allowedActions)` | `agentRiskLevel = max(allowed)` + **category floors** (vault/billing/ownership ⇒ critical); produces `AgentRiskReport` (`perActionRisks`, `reasons`, `classifierVersion`). |

### 1.1 Risk levels and canonical examples (Blueprint §11)

| Risk | Examples | Route |
|---|---|---|
| **Low** | generate report, audit website, analyze campaign, content/strategy draft | Auto |
| **Medium** | edit landing page draft, pause weak keyword, create campaign draft, update non-critical content | Manager+ |
| **High** | launch campaign, increase budget, change bidding, publish major site changes, create GMC account, submit feed | Owner |
| **Critical** | connect payment method, delete conversions/accounts, change ownership, remove admin, change billing | **Manual only** |

### 1.2 Per-agent risk floors

Any action in an agent's `approvalRequiredActions` (from its definition) is treated as **≥ medium for that agent** even if globally low (§37.2). The effective risk for routing is `max(global action risk, per-agent floor)`.

---

## 2. The Permission Check (precedes risk routing; before any LLM spend)

`PermissionCheckService.checkRun` runs first, server-side (§14.1). Order matters: **forbidden is checked first and wins all conflicts** (V5).

1. `requiredActions ∩ agent.forbiddenActions = ∅` → else `forbidden_action`.
2. `requiredActions ⊆ agent.allowedActions` → else `action_not_allowed`.
3. `requiredTools ⊆ agent.toolAccess` → else `tool_not_granted`.
4. `requiredTools ⊆ client-enabled integrations` → else `tool_not_enabled`.
5. cost caps not exhausted → else `cost_cap`.
6. agent status `active` → else `agent_not_active`.
7. required provider has an active vault entry → else `missing_access` (run paused, request stub).

A failed permission check terminates the run (`failed`, coded reason), notifies the agent's manager, and writes an audit entry (denied governed attempt, RBAC_MATRIX §8.3). No approval is created for a run that fails the permission check.

---

## 3. Approval Routing & Decision Rights (Blueprint §11; RBAC_MATRIX §4)

| Risk | Required decider | `requiredRole` | Behavior |
|---|---|---|---|
| Low | system (auto) | — | Approval doc auto-created `status: 'approved'`, `decision.deciderUserId: 'system'` — **full audit trail even for auto-approvals**. |
| Medium | Manager / Admin / Owner | `'manager'` | `approval_pending` notification to the role queue; **server verifies role at decision time**, never UI-only. |
| High | Owner (Admin only via per-tenant settings flag) | `'owner'` | Owner-only by default. |
| Critical | **No one** | — | **Never creates a decidable approval.** Run → `blocked_manual_only`; the Hub has **no executor** for critical actions; Owner notified. Forging an approval doc cannot cause execution (B3). |

**Decision rights, restated as hard rules:**
- `approvals.decide.medium`: Owner, Admin, Manager only.
- `approvals.decide.high`: Owner only (Admin only if the `settings` flag grants it).
- **No role — including Owner — can resolve a secret in-app** (`vault.use` is server-only, Hub executor); that is orthogonal to approval rights.
- Account Manager and below **cannot decide** any approval.

---

## 4. Approval Lifecycle (status machine)

```
pending → approved
pending → rejected → (reworked: new approval doc references original)
pending → expired   (72h default; parked run → failed: approval_expired)
```

- **Sole writer of `approval.status`:** the Approval Engine (`ApprovalService.decide`). Direct status writes are denied at the repository/rules layer (B4). Decisions only via API/Function with server-side role verification.
- Every transition appends to `history[] ({ ts, event, byId })` and writes an `auditLogs` entry.
- **Rejection requires a `reason`** (mandatory).
- Optional `conditions` (e.g., "budget cap $50/day") are injected into the resumed run context on approve.
- `expiresAt` default **72h**; the hourly sweeper sets `expired` and fails the parked run with `approval_expired`.

### 4.1 Approval document shape (Blueprint §7)

```ts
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
```

Client visibility: clients see only approvals flagged `clientVisible` (e.g., "approve this creative"); all other approvals are internal.

---

## 5. Rework Flow (bounded)

1. Rejection with reason → task status `rework`; the reason is recorded.
2. Runtime spawns a **revision run** with the rejection reason in context.
3. New draft → **new** approval doc referencing the original via `history[]`; the original is never reopened.
4. **Bound: max 3 rework cycles**, then human escalation (`REWORK_LIMIT`) to the agent's `managerUserId`. (The QA gate enforces the same 3-cycle ceiling, §16.)

Audit: `approval.rework`.

---

## 6. Agent-Import Approvals (specialization, §37)

`agentActivationApprovals` are a specialization of `approvals` with `requiredRole` always `'owner'`/`'admin'`:
- **Never auto-approved** (unlike low-risk action approvals).
- High-risk agents: **Owner-only** decision (Admin only via settings flag).
- **Critical-risk agents: refused entirely** — no decidable activation approval is created; directed to manual Owner creation.
- Decide only via API/Function; direct status writes denied.
- Rollback = re-activating a prior snapshot **through this same approval flow**, never a direct write.

See `AGENT_MARKDOWN_STANDARD.md` §9 for the full activation flow.

---

## 7. Escalation Rules (consolidated)

| Trigger | Escalates to | Mechanism / terminal state |
|---|---|---|
| Critical-risk action requested | Owner | Run → `blocked_manual_only` (terminal); notification; audit. Undecidable in-app, unexecutable in code. |
| High-risk action | Owner | Approval `requiredRole: 'owner'` (Admin only via flag). |
| Medium-risk action | Manager+ | Approval `requiredRole: 'manager'`. |
| Approval expiry (72h) | Requesting agent's manager | Run → `failed: approval_expired`; notification. |
| QA `fail` | Agent's `managerUserId` | Notification + error append. |
| 3rd rework cycle exhausted | Human (manager/reviewer) | `REWORK_LIMIT`; held for human handling. |
| Permission-check failure | Agent's manager | Run `failed` with coded reason; audit. |
| Cost cap breach | Agent's manager (+ Owner via rollup alerts) | Run `failed: cost_cap`. |
| Missing/revoked access | Owner / Account Manager | Run paused/failed (`missing_access`/`ACCESS_REVOKED`); vault `requested` stub. |
| High-risk output for client publication | Owner/Manager | Human re-confirmation required before publication (§16 "Final approval"). |
| Imported agent high risk | Owner | Activation decision restricted to Owner. |
| Imported agent critical risk | Owner (manual path) | Activation refused; directed to manual creation. |
| Agent's own `## Escalation Rules` | Per-agent target | Runtime surfaces declared rules in context; required for high-risk agents (validation rule 12). |

---

## 8. Error Taxonomy (approval/risk-relevant subset)

| Code | Meaning | Emitter |
|---|---|---|
| `RISK_BLOCKED` | Critical action — manual only | RunOrchestration, ApprovalService, HubExecution, AgentImport.activate |
| `APPROVAL_REQUIRED` | Medium+ action awaiting decision | RunOrchestration |
| `APPROVAL_EXPIRED` | 72h sweep terminated the request | ApprovalService → run `failed` |
| `FORBIDDEN` | RBAC/scoping/role denial (incl. wrong decider role) | every service via `can()` |
| `INVALID_TRANSITION` | Illegal approval status edge | ApprovalService |
| `COST_CAP` | Cap breach | CostService → run `failed` |
| `REWORK_LIMIT` | 3 rework cycles exhausted | QaService |

Errors are coded, localized where user-facing, audit-logged where they terminate a governed flow, and never include secret values or internal prompt bodies.

---

## 9. Audit Logging Requirements (approval & risk)

Permission/approval/risk events that **must** produce `auditLogs` entries (RBAC_MATRIX §8; Blueprint §11):

1. `approval.request` (the doc creation).
2. `approval.decide` for **every** decision, **including system auto-approvals** of low-risk actions.
3. `approval.expire` (sweeper).
4. `approval.rework`.
5. Every **denied governed attempt** that terminates a flow: permission-check failures (coded reason), critical-action block (`run.blocked_manual_only`), activation attempts without an approved doc.
6. Risk reclassification at run time when it differs from the stored task value (the recompute is authoritative).
7. `settings.manage` changes to `approvalDefaults` and `costCaps` (security keys — Owner only).
8. All §37.6 agent-import lifecycle events (mirrored in `AGENT_MARKDOWN_STANDARD.md` §11).

**Entry shape:** `actorType, actorId, action ('verb.noun'), resourceType, resourceId, clientId?, riskLevel?, before?, after?, ip?, ts`. Create-only; immutable (B9).

**Read access:** Owner/Admin full; Manager/Finance read-only; clients and agents never (`audit.view`).

---

## 10. Test Obligations (backend-agnostic; rerun against Firestore rules later)

1. Risk classifier: every matrix row + `unknown → high` + category floors (vault/billing/ownership ⇒ critical).
2. Forbidden-before-allowed: a required action in both lists is blocked.
3. Routing: low auto-approved (doc + system decider + audit); medium → Manager; high → Owner; Admin-high only with the settings flag; critical → `blocked_manual_only` + executor throws ("forge attempt").
4. Decision rights: Account Manager cannot decide medium; Manager can; Owner-only for high.
5. Direct write to `approval.status` rejected for non-server contexts.
6. Rejection without reason rejected; rework spawns a new doc linked to the original; 3-cycle bound → escalation.
7. Expiry: 72h sweep → `expired` → run `failed: approval_expired`.
8. Auto-approval of low-risk still writes an audit entry (audit-coverage).
9. Agent-import activation never auto-approved; critical import refused; high-risk import Owner-only.
