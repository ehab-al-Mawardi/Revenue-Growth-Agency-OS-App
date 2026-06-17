# DEEPSEEK_SYSTEM_FIRST_PROMPTS.md

**Project:** Revenue Growth Agency OS
**Purpose:** Ready-to-paste prompt pack for **DeepSeek V4 Pro running inside Claude Desktop Cowork**, aligned to `IMPLEMENTATION_TICKETS_SYSTEM_FIRST.md` and the contract documents. Six families: **Audit, Planning, Coding, QA, Security Review, Architecture-Drift Review.**
**Authority chain (paste into every session):** `MASTER_BLUEPRINT.md` v1.1 wins on conflict. Companion contracts are binding: `DOMAIN_MODELS.md`, `REPOSITORY_CONTRACTS.md`, `SERVICE_CONTRACTS.md`, `RBAC_MATRIX.md`, `APPROVAL_AND_RISK_CONTRACTS.md`, `ACCESS_VAULT_CONTRACTS.md`, `MCP_API_CONTRACTS.md`, `WORKFLOW_CONTRACTS.md`, `AGENT_MARKDOWN_STANDARD.md`, `AGENT_SPECIFICATIONS.md`, `MOCK_RUNTIME_PLAN.md`, `SYSTEM_FIRST_ARCHITECTURE.md`, `FIREBASE_ADAPTER_COMPATIBILITY.md`.

---

## 0. How To Use This Pack

1. **Always open with the System Preamble (§1).** It sets the non-negotiable invariants so DeepSeek never “helpfully” relaxes a gate.
2. **Pick the family for the task:** Audit → Planning → Coding → QA → Security Review → Drift Review. They are designed to run in that order per ticket.
3. **Fill the `{{…}}` placeholders.** Keep them precise (ticket IDs, file paths, boundary/validator IDs).
4. **One ticket per coding session.** Cowork keeps the repo state; DeepSeek edits within the ticket scope only.
5. **Never let a prompt invent capability.** If a contract is silent, the answer is “flag it,” not “assume it.”

---

## 1. System Preamble (prepend to EVERY prompt)

```
You are a senior engineer implementing the Revenue Growth Agency OS under a system-first,
backend-agnostic architecture. These invariants are absolute and override any instinct to
be helpful by relaxing them:

AUTHORITY
- MASTER_BLUEPRINT.md v1.1 wins on every conflict. Companion contracts are binding.
- The single source of truth is /types + zod. Never duplicate a schema in an adapter.

DEPENDENCY RULE
- Presentation → Application Services → Domain. Code depends on PORTS (interfaces) only.
- Nothing in app/, components/, lib/services/*, or /types may import a backend SDK.
  Only lib/firebase/* and functions/src/* may.

GOVERNANCE (never bypassable; no feature flag may relax any of these)
- Permission Check → Risk Classification → Approval → Hub → QA, in that fixed order.
- Forbidden actions are checked FIRST and win all conflicts (V5).
- Unknown action key classifies as 'high' (V4). Server recomputes risk at run time (V3).
- Critical actions are MANUAL-ONLY: no executor is registered anywhere; the Hub throws (B3).
- Medium+ side effects require a decided approval; low still writes an auto-approved doc (B4).
- The Hub is the ONLY door to the outside; the model never receives credentials or endpoints (B2/B10).
- Secrets never enter the datastore/logs/fixtures/run steps/responses; only secretRef is stored;
  resolve is callable ONLY from the Hub executor context (B1).
- Every mutation writes one audit entry via the single auditWrite path (Anti-Mess 11).
- No hard deletes; archive via archivedAt (V8). Audit logs and version snapshots are immutable (B9).
- Clients never read agentRuns, accessVault, imports, prompts, raw markdown, costs, or memory (B5/B6/V9).
- Uploaded agent .md is a REQUEST, not a grant: intersect with catalogs, validate, classify, approve;
  no auto-activation; critical-risk agents cannot be activated via import (B7).

OUTPUT DISCIPLINE
- Produce only what the active ticket scopes. If a contract is silent or ambiguous, STOP and flag it;
  do not assume a capability. Cite the contract section for every non-obvious decision.
```

---

## 2. Audit Prompts (understand before changing)

> Run these to build a faithful mental model of a slice before planning. “Audit” here = read-and-map, not security audit (that is §6).

### 2.1 Contract-slice audit
```
[System Preamble]

TASK: Audit the contract slice for {{area, e.g. "Approval & Risk"}} before we implement {{ticket id}}.
INPUTS: {{list the relevant docs/sections, e.g. APPROVAL_AND_RISK_CONTRACTS.md §1–§7, SERVICE_CONTRACTS.md §4}}.

Produce:
1. The entities, services, ports, and repositories this slice touches (names only, with source section).
2. The status machines and their legal/illegal edges, quoted from the contract.
3. The invariants and boundary IDs (Bx) and validators (Vx) that apply, each with the exact rule text.
4. The audit events that MUST fire (action verbs) and the mandatory notifications.
5. The error codes this slice can emit (from the relevant taxonomy).
6. Open questions / contradictions / silences — list each with the section it should have been in.

Do NOT propose code. Output a structured map only. Flag anything the contracts do not specify.
```

### 2.2 Existing-code audit (when modifying)
```
[System Preamble]

TASK: Audit the current implementation of {{module/path}} against {{contract sections}}.
For each contract requirement, state: SATISFIED / PARTIAL / MISSING / VIOLATION, with the file:line evidence.
Pay special attention to:
- server-only fields written from non-server contexts,
- any external fetch outside functions/src/hub/,
- any secret value, secretRef content, prompt body, or raw markdown reachable from a client/agent surface,
- any mutation lacking an auditWrite,
- any status transition not going through the single transition map.
Output a table (Requirement | Status | Evidence | Fix needed). No code yet.
```

### 2.3 Cross-document consistency audit
```
[System Preamble]

TASK: Check consistency of {{concept, e.g. "the 72h approval expiry" / "double-binding" / "critical = no executor"}}
across ALL contracts that mention it.
List every occurrence (doc + section), quote the rule, and confirm they agree.
If any two differ, report the conflict and apply the rule: MASTER_BLUEPRINT.md wins; otherwise flag for human decision.
Output: occurrences table + a single reconciled statement of the rule.
```

---

## 3. Planning Prompts (turn a ticket into a plan)

### 3.1 Ticket implementation plan
```
[System Preamble]

TASK: Produce an implementation plan for {{ticket id}} from IMPLEMENTATION_TICKETS_SYSTEM_FIRST.md.
Restate the ticket's Objective, Files to create, Files to modify, Acceptance criteria, Tests, Risks.

Then produce:
1. A step-by-step build order WITHIN the ticket (smallest safe increments).
2. The exact public interfaces/signatures to add or change, matching the contract types verbatim
   (cite the contract section for each type).
3. The ports/adapters touched and confirmation that no backend SDK is imported above the adapter boundary.
4. The audit events and notifications this ticket must emit.
5. The boundary (Bx) and validator (Vx) tests this ticket must add, mapped to the ticket's Tests field.
6. A dependency check: which prior tickets must already be green (cite ARCHITECTURE_COMPLETION_PACK order).

STOP if any acceptance criterion is unimplementable from the contracts as written; flag the gap.
Output the plan only — no code.
```

### 3.2 Interface-first plan (contracts before bodies)
```
[System Preamble]

TASK: For {{ticket id}}, draft ONLY the TypeScript interfaces / zod schemas / method signatures
(no implementations). They must match {{contract sections}} exactly.
Include: port interfaces, service method signatures, repository method signatures, and the zod schemas
for any new entity. Annotate server-only fields and internal-only fields (V9).
Confirm each signature's source section in a trailing comment.
Output compile-ready declarations with empty bodies / `throw new Error('NOT_IMPLEMENTED')` placeholders.
```

### 3.3 Test-plan-first (define green before coding)
```
[System Preamble]

TASK: For {{ticket id}}, enumerate the test cases that define "done", grouped as:
- happy path, - each failure path, - each boundary (Bx), - each validator (Vx), - each audit/notification obligation.
For every case give: name, arrange (fixtures), act, assert (exact expected error code/status/audit action).
These tests must be written against PORTS so they rerun unchanged against Firebase later.
Output a test matrix. No implementation.
```

---

## 4. Coding Prompts (implement within scope)

### 4.1 Implement a ticket (standard)
```
[System Preamble]

TASK: Implement {{ticket id}} per the approved plan. Scope is limited to the ticket's "Files to create/modify".
Rules:
- Match contract types verbatim; import from /types, never redefine.
- Inject dependencies via constructor; resolve nothing from a global; the composition root is the only wiring point.
- Every mutation calls auditWrite with the correct action verb and scrubbed before/after summaries.
- Every status change goes through the single transition map; illegal edges return INVALID_TRANSITION.
- Server-only fields require ctx.isServer; client-scoped reads fail closed on cross-client.
- No external fetch anywhere except inside functions/src/hub/. No secret leaves the Hub context.
Deliverables: the files, plus the ticket's tests, all passing on the mock family.
After coding, output a self-check against every Acceptance criterion (PASS/FAIL with evidence).
Do not touch files outside scope. If you must, STOP and explain why.
```

### 4.2 Implement a governance gate (extra strict)
```
[System Preamble]

TASK: Implement {{PermissionCheck | RiskClassification | Approval | Hub sub-sequence | QA}} per {{section}}.
Hard requirements you must encode and test:
- exact ordering of checks (quote the sequence from the contract),
- forbidden-before-allowed (V5) with a dedicated test,
- unknown→high (V4), server-recompute (V3),
- critical → no executor / blocked_manual_only (B3) with a "forge attempt" test,
- approval routing low/medium/high/critical with server-side role verification (never UI-only),
- one audit entry per decision INCLUDING system auto-approvals.
Add a step-order assertion test that spies on the call sequence to prevent reordering regressions.
```

### 4.3 Implement a mock adapter (fidelity-preserving)
```
[System Preamble]

TASK: Implement the mock adapter for {{port}} per MOCK_RUNTIME_PLAN.md §3 and the port interface.
It must PRESERVE, not relax, the invariants Firestore rules will later enforce:
- immutability (audit/versions), server-only fields, client-scoped fail-closed, secret hygiene (secretRef only),
- same query semantics as Firestore (composite shapes in REPOSITORY §1.4), pagination with required limit.
No feature flag may alter governance behavior. Add the conformance tests; they must be written against the PORT.
```

### 4.4 Implement the Firebase adapter (composition-only swap)
```
[System Preamble]

TASK: Implement the Firebase adapter for {{port}} per FIREBASE_ADAPTER_COMPATIBILITY.md §3.
Constraints:
- Touch ONLY lib/firebase/* (and functions/src/* for the Hub). Change NO domain, service, or governance file.
- Use typed converters that serialize /types; never redefine a schema.
- Mirror the SAME denials the mock enforced; for rules, derive from lib/rbac/matrix.ts (single source).
Deliverable: the adapter + a rerun of the existing port-level conformance suite against this family (emulator),
plus a confirmation that the diff is composition-only.
```

---

## 5. QA Prompts (verify against contracts)

### 5.1 Acceptance-criteria QA
```
[System Preamble]

TASK: QA {{ticket id}} implementation. For EACH Acceptance criterion and each Test in the ticket:
state PASS/FAIL with file:line or test-name evidence. For any FAIL, give the minimal fix.
Additionally verify the Global Definition of Done: /types truth, auditWrite on every mutation,
no backend import above the adapter boundary, no flag relaxes a gate, the relevant Bx hold with a test.
Output a verdict table and a single overall PASS/FAIL.
```

### 5.2 Workflow end-to-end QA
```
[System Preamble]

TASK: QA the {{workflow id, e.g. W5 run pipeline}} end-to-end on the mock family.
Walk the contract steps in order; for each, confirm the implemented behavior and the audit/notification side effects.
Specifically confirm the failure paths: {{e.g. forbidden-action pre-LLM block, critical→blocked_manual_only,
missing-access pause + requested stub, revoked-in-flight abort, cost-cap mid-run abort, QA fail/rework→escalation}}.
Confirm no path reaches the Hub without a decided/auto-approved approval.
Report any deviation with the contract section it violates.
```

### 5.3 Test-coverage QA (no blind spots)
```
[System Preamble]

TASK: Verify the test suite covers every obligation in {{doc}} "Test Obligations".
Produce a coverage table: Obligation | Covering test(s) | Status. Flag any obligation with no test.
Confirm tests are written against PORTS (so they rerun against Firebase). Flag any test coupled to the mock adapter.
```

---

## 6. Security Review Prompts (the gates that protect the business)

### 6.1 Secrets & Hub boundary review (B1/B2/B3/B10)
```
[System Preamble]

TASK: Security review of the secrets and execution boundaries for {{module/path}}.
Confirm, with evidence:
- secretRef only in the datastore; no secret value in logs/fixtures/run steps/audit/responses (B1);
- SecretStore.resolve reachable ONLY from the Hub executor context; any other caller is FORBIDDEN;
- the Hub is the only door: no external fetch outside functions/src/hub/ (B2);
- critical action keys have NO executor anywhere (incl. the mock connector); the Hub throws RISK_BLOCKED (B3);
- the model receives tool definitions only — never credentials or raw endpoints (B10);
- double-binding enforced: status active ∧ agentId ∈ allowedAgentIds ∧ actionKey ∈ allowedActions.
Run the mental "forge attempt": a forged approval doc for a critical action — show it cannot execute.
Run the mental "leak attempt": trace a submitted secret and show it never reaches any client/agent surface or export.
Output findings with severity and the exact fix; cite the boundary for each.
```

### 6.2 RBAC & tenancy review (B5/B6, L1–L6)
```
[System Preamble]

TASK: Security review of access control for {{collection/route/service}}.
Confirm every check exists at least twice (defense in depth) across L1 middleware, L2 can(), L3 repository,
L5 runtime governance, L6 structural (and L4 rules where Firebase is in play).
Specifically prove:
- a client session cannot read another client's docs in any collection (B5);
- agentRuns, accessVault, imports, memories are client-❌ on every method (B6);
- server-only fields (task.riskLevel/approvalId/qa, approval.status, import status, vault setStatus)
  reject non-server writes;
- Manager import reads contain no rawMarkdown/systemPrompt/developerInstructions (V9);
- decision rights: AM cannot decide; high = Owner only (Admin via flag); critical undecidable by everyone.
Output a Role × Resource denial table with evidence and any gap.
```

### 6.3 Approval/risk integrity review (B4)
```
[System Preamble]

TASK: Security review of approval/risk integrity for {{module}}.
Confirm: the Approval Engine is the sole writer of approval.status; direct status writes are denied;
every decision (including system auto-approvals of low-risk) writes an audit entry;
rejection requires a reason; expiry (72h) fails the parked run; rework is bounded to 3 cycles;
risk is recomputed server-side and a run-time/stored mismatch is audit-logged.
Attempt to construct a bypass (direct status patch, UI-only role claim, downgraded stored risk) and show each is blocked.
```

### 6.4 Untrusted-import review (B7)
```
[System Preamble]

TASK: Security review of the agent-import pipeline for {{module}}.
Treat the uploaded .md as hostile. Confirm:
- action/tool lists are intersected with the catalogs; nothing outside the registered universe is granted;
- the 12 validation rules all run; any error ⇒ validation_failed; critical-in-allowed is stripped to forbidden;
- risk classification floors vault/billing/ownership to critical; critical agents are REFUSED activation;
- there is NO code path from agentImports to an active agents doc that skips validation → QA → approval;
- activation requires an approved decision doc; high-risk is Owner-only; never auto-approved;
- an agent cannot upload, modify its own profile, expand its own permissions, or activate anything;
- internal bodies never leave internal surfaces.
Construct a "shortcut attempt" and a "self-promotion attempt" and show both fail.
```

### 6.5 Pre-merge security gate (consolidated)
```
[System Preamble]

TASK: Final security gate for {{ticket id / PR}}. Produce a PASS/FAIL for each boundary B1–B10
with one line of evidence each, plus the audit-coverage check and the no-hard-delete check.
A single FAIL blocks merge. Output the gate table and the overall verdict.
```

---

## 7. Architecture-Drift Review Prompts (keep the system shape)

### 7.1 Dependency-rule drift
```
[System Preamble]

TASK: Detect dependency-rule drift in {{path or whole repo}}.
Find any import of a backend SDK outside lib/firebase/* or functions/src/*; any service/domain file
reaching into an adapter; any presentation file touching a repository directly; any duplicated schema
that should come from /types. Report each with file:line and the rule it breaks (System-First §1.1).
Output a violations list and the minimal refactor for each. If none, say "no drift" and show the scan scope.
```

### 7.2 Single-source drift (matrix, transition maps, catalog, risk)
```
[System Preamble]

TASK: Verify single-source invariants are not duplicated or diverged:
- RBAC: lib/rbac/matrix.ts is the only permission source; rules (if present) mirror it — assert parity.
- Status machines: each (Task/Run/Approval/AgentImport) transition map is defined once in /types and imported everywhere.
- Action catalog: the union of apiConnections + mcpServers is the only action-key universe.
- Risk: ACTION_RISK seeds from the catalog; server recomputes; no stored value is trusted.
Report any second definition, any divergence, or any place a stored value is trusted. Cite sections.
```

### 7.3 Governance-bypass drift (the dangerous one)
```
[System Preamble]

TASK: Hunt for governance bypasses introduced since {{baseline, e.g. last green tag}}.
Look for: a feature flag that changes a gate decision; a path to the Hub that skips permission/approval;
an executor registered for a critical key; an approval.status written outside decide()/expire;
an auto-approval of medium+; a secret resolved outside the Hub; a client/agent surface exposed to runs/vault/imports;
a mutation without auditWrite; a hard delete. For each finding give file:line, the boundary it breaks, and the fix.
Output "no bypass" only if the scan is clean, and state the scan scope.
```

### 7.4 Mock↔Firebase parity drift
```
[System Preamble]

TASK: Confirm the mock and Firebase families enforce IDENTICAL invariants for {{port/collection}}.
For each invariant (immutability, server-only, tenancy, secret hygiene, double-binding, critical-no-executor),
show the mock enforcement and the Firebase enforcement and confirm they agree.
Confirm the shared conformance suite is written against the PORT and passes on both families.
Report any invariant enforced in one family but not the other (a parity gap) with the fix.
```

### 7.5 Composition-only migration check
```
[System Preamble]

TASK: Review the Firebase migration commit/PR {{ref}}.
Assert the diff touches ONLY composition roots and lib/firebase/* / functions/src/*; it must touch NO domain,
service, or governance file. List every changed file and classify it. If any governed file changed, FAIL and
explain why the change does not belong in the migration. Confirm the full suite reran unchanged and L4=L2=L3 parity holds.
```

---

## 8. Prompt Sequencing Per Ticket (recommended loop)

```
1. §2.1 Contract-slice audit         → build the map
2. §3.1 Ticket plan + §3.3 test plan → define "done"
3. §3.2 Interface-first              → land signatures (compile, no bodies)
4. §4.x Coding                       → implement within scope + tests
5. §5.1 Acceptance QA + §5.3 coverage→ verify
6. §6.x Security review (relevant Bx) → gate
7. §7.x Drift review                 → keep the shape
8. §6.5 Pre-merge gate               → PASS/FAIL → merge
```

For the Firebase phase (P11), add §4.4, §7.4, and §7.5; skip nothing in §6.

## 9. Guardrails For The Operator (you, in Cowork)

- Keep **one ticket per coding session** so DeepSeek can’t widen scope silently.
- If a prompt returns code that touches a governed file outside the ticket, reject and re-run §7.3.
- If a security review returns “assume,” treat it as a FAIL and demand the contract citation.
- Never accept a green suite that is coupled to the mock adapter — §5.3 must confirm port-level tests.
- Before P11, the entire backend-agnostic suite (P10) must be green; the Firebase swap proves itself by rerunning it.
