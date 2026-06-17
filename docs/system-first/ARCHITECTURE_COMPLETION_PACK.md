# ARCHITECTURE_COMPLETION_PACK.md

**Project:** Revenue Growth Agency OS
**Purpose:** The orchestration layer over everything. It explains how the contract documents, the implementation tickets, and the DeepSeek prompt pack work together; defines the **implementation order**, the **dependency graph**, and the **review checkpoints** that gate progress. Use this as the cover sheet when driving the build in Claude Desktop Cowork with DeepSeek V4 Pro.
**Authority chain:** `MASTER_BLUEPRINT.md` v1.1 wins on every conflict. Everything below implements the companion contracts; it amends none of them.

---

## 1. The Document System — What Each File Is For

There are three tiers. Tier 1 defines *what is true*; Tier 2 defines *what to build and in what order*; Tier 3 defines *how to drive the build agent*.

### Tier 1 — Contracts (the source of truth)

| Document | Owns | Consumed by |
|---|---|---|
| `MASTER_BLUEPRINT.md` v1.1 | Final authority; every rule defers to it | All |
| `SYSTEM_FIRST_ARCHITECTURE.md` | Layer model, dependency rule, ports, boundaries B1–B10 | All tickets/prompts |
| `DOMAIN_MODELS.md` | Entities, status machines, validators V1–V9 (`/types` + zod) | P1; every later phase |
| `REPOSITORY_CONTRACTS.md` | Persistence interfaces, tenancy/immutability/server-only, atomicity, conformance suite | P2, P10, P11 |
| `SERVICE_CONTRACTS.md` | Service interfaces, the gate, runtime services, error taxonomy | P3–P9 |
| `RBAC_MATRIX.md` | Single permission matrix + `can()`, Collection × Role plan, enforcement layers L1–L6 | P3, P11 |
| `APPROVAL_AND_RISK_CONTRACTS.md` | Risk classification, approval routing, lifecycle, escalation | P5 |
| `ACCESS_VAULT_CONTRACTS.md` | Vault shape, resolution path, double-binding, lifecycle, leak invariants | P6 |
| `MCP_API_CONTRACTS.md` | The Hub (single door), connector model, per-call sub-sequence | P6, P11 |
| `WORKFLOW_CONTRACTS.md` | Every workflow W1–W18 as a contract; test obligations W20 | P7–P10 |
| `AGENT_MARKDOWN_STANDARD.md` | Uploaded `.md` format, 12-rule validation, mapping, activation | P8 |
| `AGENT_SPECIFICATIONS.md` | 8 departments, 28 agent profiles (the seed roster) | P10 fixtures |
| `MOCK_RUNTIME_PLAN.md` | Mock adapters, scripted LLM, mock connector, fidelity rules | P0–P10 |
| `FIREBASE_ADAPTER_COMPATIBILITY.md` | Firebase family mapping, rules parity, composition-only swap | P11 |

### Tier 2 — Build plan

| Document | Role |
|---|---|
| `IMPLEMENTATION_TICKETS_SYSTEM_FIRST.md` | Phases P0–P11, each ticket with Objective / Files / Acceptance / Tests / Risks; boundary & validator coverage maps; per-phase exit gates |

### Tier 3 — Build agent control

| Document | Role |
|---|---|
| `DEEPSEEK_SYSTEM_FIRST_PROMPTS.md` | System Preamble + six prompt families (Audit, Planning, Coding, QA, Security Review, Drift Review) + per-ticket sequencing loop |

### How they interlock (one sentence)

> Contracts (**Tier 1**) define the invariants → tickets (**Tier 2**) decompose them into ordered, testable units → prompts (**Tier 3**) make DeepSeek implement each unit without ever relaxing a Tier-1 invariant, with this pack gating the whole sequence.

---

## 2. Implementation Order (canonical)

Build **bottom-up along the dependency rule, then governance, then runtime, then untrusted input, then the Firebase swap.** Each phase has a hard exit gate (§4); do not start a phase until the previous gate is green.

```
P0  Foundation & Composition Root        (ports, root, Clock/Id, lint boundary)
P1  Domain Models & Status Machines      (/types + zod + machines + V1–V9)
P2  Repository Contracts + Mock Adapters  (tenancy, immutability, server-only, atomicity, conformance)
P3  RBAC & Identity                       (matrix.ts + can(), AuthService, fixtures, L1–L3)
P4  Audit & Notification Backbone         (single auditWrite path, mandatory notifications)
P5  Governance Core                       (catalog, risk classifier, permission check, approval engine)
P6  Vault + Hub (single door)             (SecretStore, VaultService, ConnectorExecutor, mock connector, sub-sequence)
P7  Runtime Pipeline (W5)                 (orchestration, context, runner, scripted LLM, cost, QA, memory)
P8  Agent Markdown Import (W11/W12)        (parse, 12-rule validate, classify, map, activate, version/rollback)
P9  Reporting, Scheduling, Projections    (allow-list sanitizer, sweeps, vaultStatus)
P10 Conformance & Workflow Suite          (seed 12/8/28, full backend-agnostic suite, leak/forge)
P11 Firebase Adapter Family               (Firestore + rules L4, Secret Manager, Auth, Storage, executeHubAction, parity)
```

**Why this order is forced (not arbitrary):**
- The dependency rule means domain (P1) and ports (P0) precede everything; services depend on interfaces only.
- The service dependency graph (`SERVICE_CONTRACTS.md` §1) has **no cycles**: Auth/Rbac/Audit are leaves → management → governance (Permission/Risk/Approval) → the runner depends on governance, never the reverse. So P3→P4→P5 precede P7.
- The Hub (P6) is the only door and the only secret resolver; the runner (P7) binds tools to it, so P6 precedes P7.
- Agent import (P8) consumes the catalog, risk classifier, approval engine, QA, and versioning — all of P5–P7 — so it comes after.
- Reporting/scheduling (P9) consume runs, approvals, vault, cost — so after P7/P6/P5.
- The full suite (P10) needs the seed roster and every flow, so it’s last before the swap.
- Firebase (P11) is **added** behind the same ports once the mock system is proven; it changes the composition root only.

**Parallelization (safe):** within a phase, independent tickets can run in parallel (e.g. P1 entity files; P2 repository families; P5-T1 catalog while P5-T2 risk drafts). Cross-phase parallelism is discouraged because the exit gates are the safety mechanism.

---

## 3. Dependency Graph

### 3.1 Phase-level DAG

```
P0 ─┬─► P1 ─► P2 ─┬─► P3 ─► P4 ─► P5 ─► P6 ─► P7 ─┬─► P8 ─┐
    │             │                                │       ├─► P10 ─► P11
    └─────────────┘                                └─► P9 ─┘
```

- P0 → P1 → P2 are strictly linear (foundation → truth → persistence).
- P3 and P4 depend on P2; P5 depends on P3+P4; P6 depends on P5; P7 depends on P6.
- P8 and P9 both depend on P7 and can proceed in parallel.
- P10 depends on P8+P9 (needs every flow + the seed roster).
- P11 depends on P10 (the suite must be green to prove the swap).

### 3.2 Component dependency (within the running system)

```
Presentation
   └─► Application Services ──► Domain (/types, machines, validators)
            │
            ├─► Governance:  PermissionCheck ─► RiskClassification ─► Approval ─► QA
            │                       ▲ depends on: ActionCatalogReader, settings
            │
            ├─► Agent Workforce:  RunOrchestration ─► Runner ─► ContextBuilder ─► (Memory, Prompt, SOP)
            │                                   │
            │                                   └─► HubExecution (the only door)
            │                                            ├─► VaultService.resolveForRun (only secret path, B1)
            │                                            ├─► ConnectorExecutors (no executor for critical, B3)
            │                                            └─► Audit + RunStep + Vault usage (every call)
            │
            └─► depends on PORTS only:
                Repositories · SecretStore · HubExecutor · LlmProvider · IdentityProvider ·
                FileStore · NotificationSink · Clock · IdGenerator
                        │
                        ▼ implemented by
                [mock family]  ⇄ (composition-root swap) ⇄  [Firebase/GCP family]
```

**Invariant the graph encodes:** governance services never depend on the runner; the runner depends on them. The Hub is downstream of approval; nothing reaches it without a decided/auto-approved approval.

### 3.3 Boundary → phase ownership

| Boundary | First enforced | Re-asserted at |
|---|---|---|
| B1 Secrets | P6 | P11 (Secret Manager) |
| B2 Execution single-door | P6 | P7, P11 |
| B3 Critical no-executor | P5/P6 | P11 |
| B4 Approval sole-writer | P5 | P11 (rules) |
| B5 Tenant isolation | P2/P3 | P11 (rules) |
| B6 Internal-data | P2 | P8, P9, P11 |
| B7 Untrusted import | P8 | — |
| B8 Cost | P5/P7 | P9 |
| B9 Immutability | P2/P4 | P8, P11 (rules) |
| B10 Prompt-injection | P6 | P7 |

---

## 4. Review Checkpoints (the gates)

Two checkpoint types: **phase-exit gates** (block the next phase) and **per-ticket gates** (block merge). Run the matching DeepSeek prompt family at each.

### 4.1 Per-ticket gate (every ticket)

Run in order (`DEEPSEEK_SYSTEM_FIRST_PROMPTS.md` §8):
1. **Acceptance QA** (§5.1) — every criterion PASS with evidence.
2. **Coverage QA** (§5.3) — every test obligation covered; tests are port-level.
3. **Relevant Security Review** (§6.x) — the boundaries this ticket touches.
4. **Drift Review** (§7.1 dependency + §7.3 governance-bypass).
5. **Pre-merge gate** (§6.5) — B1–B10 table; a single FAIL blocks merge.

A ticket is mergeable only when all five return PASS.

### 4.2 Phase-exit gates (block the next phase)

| Gate | Must be green (from `IMPLEMENTATION_TICKETS_SYSTEM_FIRST.md` Appendix C) | Driving prompts |
|---|---|---|
| **G0 → P1** | Ports compile; composition root wires without backend imports; boundary lint active | §7.1 |
| **G1 → P2** | Every entity validates; every status machine rejects illegal edges; V1–V9 helpers exist | §5.1, §7.2 |
| **G2 → P3** | Conformance suite green on mock: CRUD, every hard denial, immutability, atomicity | §5.3, §6.2 |
| **G3 → P4** | Full role×permission table green; cross-client fail-closed; role changes service-only | §6.2 |
| **G4 → P5** | Audit create-only + scrubbing; mandatory notifications asserted | §6.5 (B9), §5.3 |
| **G5 → P6** | Risk matrix + unknown→high + floors; forbidden-first; approval lifecycle + expiry + rework | §6.1(B3), §6.3(B4) |
| **G6 → P7** | Single-door; critical forge throws; double-binding; secret-leak; enablement dependency | §6.1 (B1/B2/B3/B10) |
| **G7 → P8** | W5 happy path + all failure paths end-to-end on mock; no Hub call without approval | §5.2, §6.1, §6.3 |
| **G8 → P9** | No shortcut path; critical import refused; high-risk Owner-only; internal bodies projected out | §6.4 (B7), §6.2 (V9) |
| **G9 → P10** | Sanitizer zero-internal-fields; sweeps fire on deterministic clock; vaultStatus has no secretRef | §6.5, §7.2 |
| **G10 → P11** | Entire backend-agnostic suite green; seed roster matches `AGENT_SPECIFICATIONS.md` | §5.3, §7.4 |
| **G11 (release)** | Composition-only diff; suite reruns unchanged on Firebase; L4=L2=L3 parity; default-deny | §4.4, §7.4, §7.5, §6.5 |

**Hard rule for every gate:** a failing boundary test or a governance-bypass finding is **blocking**, regardless of feature pressure. No feature flag may relax a gate during or after migration (Anti-Mess 5).

### 4.3 Standing checkpoints (run continuously, not just at phase ends)

- **Audit-coverage check** — every mutation has an `auditWrite`. Run §5.3 against each merged ticket.
- **Dependency-rule scan** — §7.1 on every PR; a backend import above the adapter boundary blocks merge.
- **Single-source scan** — §7.2 whenever the matrix, a transition map, the catalog, or the risk map is touched.
- **Governance-bypass hunt** — §7.3 against the last green tag before each phase-exit gate.

---

## 5. The “Mock Now, Firebase Later” Contract (why P11 is safe)

The whole plan rests on one guarantee made concrete by `FIREBASE_ADAPTER_COMPATIBILITY.md` and `MOCK_RUNTIME_PLAN.md`:

1. **Tests are written against ports**, so every test that passes on mock reruns unchanged on Firebase (no rewrite).
2. **The mock family was built to Firestore-rule fidelity** from day one — immutability, server-only fields, client-scoped fail-closed, secret hygiene — so the later rules *formalize* behavior that already holds.
3. **The RBAC matrix is one source** mirrored into Firestore rules via claims; the parity test (§7.4 / G11) makes divergence impossible to merge.
4. **The run pipeline executes through one seam** (`executeAction`); the Firebase Hub is a new implementation of that seam, not a new pipeline.
5. **The migration is a composition-root change only** — proven by the composition-only diff check (§7.5 / G11), which fails the PR if any domain, service, or governance file changed.

This is why P0–P10 deliver a *real governed system* on mock, and P11 *adds* Firebase rather than *retrofitting* it.

---

## 6. Roles, Artifacts, and the Cowork Loop

**Operator (you, in Claude Desktop Cowork):** owns sequencing, keeps one ticket per session, runs the gate prompts, rejects out-of-scope diffs.
**DeepSeek V4 Pro:** audits the slice, plans, lands interfaces, implements within scope, self-checks against acceptance criteria.
**This pack:** the gate authority — nothing merges or advances a phase without the matching checkpoint green.

**Per-ticket loop (condensed):**
```
open ticket → §2 audit → §3 plan + test-plan → §3.2 interfaces → §4 code + tests
→ §5 QA → §6 security → §7 drift → §6.5 pre-merge gate → merge → update phase gate status
```

**Phase loop:**
```
all tickets in phase merged → run the phase-exit gate (§4.2) → green? advance : fix and re-gate
```

---

## 7. Definition of “Architecture Complete”

The architecture is complete and release-ready when **all** of the following hold:

1. P0–P11 phase-exit gates (G0–G11) are green.
2. The full backend-agnostic suite passes on **both** adapter families.
3. Every boundary B1–B10 has a passing test on both families; the critical-forge and secret-leak tests pass against a real Firestore export.
4. L4 Firestore/Storage rules match `can()` (L2) and repository denials (L3) for every matrix cell and every Collection × Role rule (no divergence).
5. The Firebase migration commit is **composition-only** — it touched no domain, service, or governance file.
6. The seeded world matches `AGENT_SPECIFICATIONS.md` (12 roles, 8 departments, 28 agents) and `MOCK_RUNTIME_PLAN.md` §6.
7. No feature flag anywhere relaxes a gate, auto-approves, or downgrades risk.

At that point the system is the company-shaped, governance-first platform the Blueprint specifies — running on mock for development and tests, and on Firebase/GCP in production, with the same invariants enforced identically by both.
