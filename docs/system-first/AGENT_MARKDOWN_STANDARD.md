# AGENT_MARKDOWN_STANDARD.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 (authoritative — §37.1–§37.7), `SERVICE_CONTRACTS.md` §6 (`AgentImportService`), `DOMAIN_MODELS.md` §7, `REPOSITORY_CONTRACTS.md` §6, `RBAC_MATRIX.md` §5.
**Status:** Agent & Workflow layer companion document. Defines the uploaded `.md` agent definition format, the parser conventions, the extracted draft shape, the 12-rule validation engine, the draft→profile mapping, the activation flow, and the audit trail. Does not replace or amend the Blueprint; the Blueprint wins on conflict.
**Core principle:** an uploaded agent definition is a **request, not a grant** (Anti-Mess Rule 13; Boundary B7). Its action/tool/memory lists are intersected with the system's catalogs, validated, risk-classified, QA-reviewed, and Owner/Admin-approved before any activation. There is **no auto-activation path**.

---

## 1. Where Definitions Live

- Canonical template: `docs/blueprint/AGENT_DEFINITION_TEMPLATE.md`.
- Uploaded file: `agent-imports/{importId}/source.md` in Storage. Write Owner/Admin only; content type `.md`; **≤ 1 MB**; read Owner/Admin + Functions; clients ❌, agents ❌.
- One uploaded file = one `agentImports` lifecycle document.

---

## 2. Canonical Section Set

Recognized H1/H2 sections (order-independent, **heading-keyed**):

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

### 2.1 Required sections (activation blockers if missing)

Agent Name, Job Title, Department, Purpose, Responsibilities, Allowed Actions, Forbidden Actions, Approval Required Actions, Tools Required, Memory Access, Output Format, Quality Rules, Risk Rules, KPIs, System Prompt.

(Skills, MCP/API Access Required, Input Requirements, SOPs, Error Handling, Escalation Rules, Example Tasks, Developer Instructions, Notes are optional — **except** Escalation Rules becomes required when high-risk allowed actions are present, validation rule 12.)

---

## 3. Parsing Conventions (`parseAgentMarkdown` → `extractAgentProfile`)

| Section type | Convention |
|---|---|
| List sections (Responsibilities, Skills, all action lists, Tools, MCP/API, Input Requirements, SOPs, Quality Rules, Risk Rules, KPIs, Error Handling, Escalation Rules, Example Tasks) | `- item` bullets; one item per bullet. |
| Action lists (Allowed / Forbidden / Approval Required Actions) | Items **must** be action keys in `provider.verb_noun` form; non-conforming items are flagged. |
| Tools Required / MCP/API Access Required | Items **must** be connector keys registered in the Hub (`apiConnections` ∪ `mcpServers`); unknown items are errors. |
| Memory Access | Bullet list of `scope: level` pairs, e.g. `client: read_write`, `company: read`. Levels: `none`, `read`, `write`, `read_write`. |
| System Prompt / Developer Instructions | Bodies taken **verbatim** (fenced ```` ``` ```` blocks supported). Internal-only fields. |
| Unknown headings | Land in `notes` with a parser warning; never silently dropped. |
| Unparseable file | Status → `validation_failed (unparseable)`; STOP. |

---

## 4. Extracted Draft Shape (`AgentProfileDraft`, `/types/agent-import.ts`)

```ts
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
```

The draft is **zod-validated** on extraction. `rawMarkdown`, `systemPrompt`, `developerInstructions` are internal-only and projected out of every client/agent/Manager-restricted surface (V9; Anti-Mess 14).

---

## 5. Memory Access Matrix

| Markdown key | Draft field | Maps to §9 `memoryAccess.scopes` entry |
|---|---|---|
| `client` | `clientMemory` | `client` |
| `campaign` | `campaignMemory` | `campaign` |
| `agent` | `agentMemory` | `agent` |
| `company` | `companyMemory` | `company` |
| `market` | `marketMemory` | `market` |

Mapping to the profile keeps only scopes with level ≠ `none`. `clientScoped` is set `true` (least privilege) unless the Owner explicitly overrides at activation.

---

## 6. Validation Engine — 12 Rules (every rule has a fixture test)

`validateAgentProfile` runs exactly these rules (§37.3). **Any `error` ⇒ status `validation_failed`**, a full `agentValidationReports` doc is written and rendered on the validation page, and activation is impossible until a corrected file is re-uploaded (new import doc; original archived). **Warnings** allow progression but must each be acknowledged in the Activation Checklist.

| # | Rule | Severity | Engine behavior |
|---|---|---|---|
| 1 | Missing required field (§2.1 list) | error | Reports the missing section by key. |
| 2 | Invalid department (not in `departments`) | error | Department must resolve to a `departmentKey`. |
| 3 | Invalid tool (not in connector registry — the Hub is the only universe of tools) | error | Each tool ∈ `apiConnections` ∪ `mcpServers`. |
| 4 | Unsafe allowed action: any **critical**-risk action key in `allowedActions` | error | Suggestion auto-moves it to `forbidden`. |
| 5 | Conflict: action in both `allowedActions` and `forbiddenActions` | error | Forbidden wins (V5). |
| 6 | Action with global risk ≥ medium listed as auto-executable but **not** in `approvalRequiredActions` | error | Suggestion: add to approval list. |
| 7 | Duplicate agent name/key vs registry (unless `targetAgentId` set → versioning path) | error | Re-upload with `targetAgentId` bypasses as the versioning case. |
| 8 | Excessive memory: `companyMemory: write/read_write` or `marketMemory: write` for **non-Operations** departments | warning | Owner must explicitly confirm in review. |
| 9 | Excessive tools: tools unrelated to declared department/skills (heuristic map) | warning | Owner acknowledges in checklist. |
| 10 | Missing/empty Output Format | error | QA needs a defined output contract. |
| 11 | Missing Quality Rules | error | QA cannot gate without them. |
| 12 | High-risk allowed actions present but Escalation Rules missing | error | Escalation becomes mandatory for high-risk agents. |

**Engine outputs `ValidationIssue[]`:**
```ts
export interface ValidationIssue {
  code: string;                    // 'MISSING_FIELD', 'INVALID_DEPARTMENT', 'UNKNOWN_TOOL',
                                   // 'UNSAFE_ALLOWED_ACTION', 'ACTION_CONFLICT', 'MISSING_APPROVAL_LISTING',
                                   // 'DUP_AGENT', 'EXCESSIVE_MEMORY', 'EXCESSIVE_TOOLS',
                                   // 'MISSING_OUTPUT_FORMAT', 'MISSING_QUALITY_RULES', 'MISSING_ESCALATION'
  severity: 'error' | 'warning';   // any error ⇒ validation_failed
  field?: string; message: LocalizedText; suggestion?: string;
}
```

---

## 7. Risk Classification of the Imported Agent (§37.4)

After validation passes, `classifyAgentRisk`:
- `agentRiskLevel = max(risk of all allowedActions)` via the §11 classifier (unknown action → high);
- **category floors:** any vault / billing / ownership-touching capability ⇒ `critical`;
- records `perActionRisks[]`, `reasons[]`, `classifierVersion`.

**Consequences:**
- Low/Medium → Admin may decide activation.
- High → **Owner-only** activation decision (Admin only via settings flag).
- **Critical → activation refused entirely** (cannot be activated via import). The activation function directs to manual Owner creation with explicit per-action setup, consistent with §11 (critical = manual only).

---

## 8. Mapping Draft → `AgentProfile` (`mapToProfile`)

Mapping produces an **editable** draft profile shown in the Owner/Admin review UI. All three mappers treat uploaded lists as **requests**:

| Mapper | Rule |
|---|---|
| Permission Mapper | requested `allowedActions` ∩ system action catalog; never grants what isn't in the catalog; critical actions are stripped to `forbidden`. |
| Tool Mapper | `toolsRequired ∪ mcpApiAccessRequired` ∩ registered connectors → `toolAccess`; unknown tool = error (rule 3). |
| Memory Mapper | 5-level matrix → §9 `memoryAccess` (scopes with level ≠ none), least privilege, `clientScoped: true` unless Owner overrides. |
| Approval floor | every `approvalRequiredActions` item becomes a per-agent risk floor ≥ medium even if globally low. |
| Prompt | `systemPrompt` → new `prompts` doc + `promptId` (internal-only body). |
| SOPs | `sops` matched to the SOP library by key, or created as drafts. |
| Cost | `costLimits` default from `settings.costCaps`; Owner edits in review. |
| Department | `department` → `departmentKey` (must exist). |

The Owner/Admin may edit mapper outputs in review; **edits can only narrow or re-map within the catalogs — they cannot grant actions/tools outside the registered universe** (the mapper is the cap).

---

## 9. Activation Flow

```
pending_review (mapper output editable)
  → Activation Checklist:
      • all warnings acknowledged (rules 8, 9, and any parser warnings)
      • mapper outputs confirmed (actions, tools, memory)
      • cost limits set
      • managerUserId assigned
  → agentActivationApprovals decision (Owner/Admin; high-risk = Owner only; critical = refused)
      ├─ rejected (reason mandatory) → status 'rejected' (terminal for this import)
      └─ approved → activateImportedAgent:
           • writes agents doc (+ agentProfileVersions n, agentPromptVersions n)
           • re-upload path: computes agentDefinitionDiffs, permission expansions flagged red
             and require explicit Owner confirmation; atomically swaps live agents doc;
             previous version marked supersededAt (never deleted)
           • status → 'active'  → agent appears in registry, may receive tasks
```

**Invariants:**
- No code path from `agentImports` to an active `agents` doc skips validation → QA → approval (Anti-Mess 13; tested by a shortcut-attempt test).
- Activation is impossible without an **approved** `agentActivationApprovals` doc — never auto-approved.
- The active version is never mutated before the new version is approved (§37.6; B9).
- A task assignment validator refuses any `assignedAgentId` whose backing import/profile is not `active`.
- Status transitions are written **only** by Functions; direct client writes to `status` are denied by rules.

**Status machine:** `uploaded → parsed → (validation_failed) | pending_review → approved | rejected → active → archived`.

---

## 10. Permissions on the Import Pipeline (§37.7)

| Actor | Can |
|---|---|
| Owner | Everything: upload, review, edit mappings, approve/reject, activate (incl. high-risk), change permissions/tools/memory, archive, rollback |
| Admin | Same as Owner **except** activating high-risk agents (Owner-only unless settings flag) |
| Manager | View profiles + import list/reports; request a new agent import (request notification); comment on validation reports. Reads have `rawMarkdown`/`systemPrompt`/`developerInstructions` projected OUT (prompt bodies Owner/Admin only). |
| Other staff | View activated agent profiles only |
| Client | ❌ Nothing (no import files, validation reports, system prompts, developer instructions, or raw markdown) — enforced by rules **and** API projection |
| AI Agent | ❌ Cannot upload, modify its own profile, expand its own permissions, or activate anything; the runtime never exposes import endpoints as tools |

---

## 11. Audit Trail (every step, via `auditWrite`)

`agentImport.uploaded`, `.parsed`, `.validation_passed`, `.validation_failed`, `.risk_classified`, `.permissions_mapped`, `.tools_mapped`, `.qa_reviewed`, `.approved`, `.rejected`, `.activated`, `.archived`, `.version_updated` — each carries `importId`, `agentId?`, and a before/after summary. `actorType` reflects the acting context.

---

## 12. Minimal Conforming Example

```md
# SEO Optimization Agent
## Job Title
SEO Specialist
## Department
seo_web
## Purpose
Improve organic visibility through keyword research and on-page recommendation drafts.
## Responsibilities
- Run keyword research from Search Console data
- Draft on-page meta improvements
## Allowed Actions
- gsc.read_performance
- wordpress.update_meta_draft
## Forbidden Actions
- wordpress.delete_account
- billing.change_method
## Approval Required Actions
- wordpress.update_meta_draft
## Tools Required
- gsc
- wordpress
## Memory Access
- client: read
- campaign: read_write
- agent: read_write
- company: read
- market: read
## Output Format
Markdown report with prioritized recommendations and source metrics.
## Quality Rules
- Every recommendation cites a Search Console metric
- No claims without source data
## Risk Rules
- Never publish; drafts only
## KPIs
- Organic clicks lift
- Indexed pages
## Escalation Rules
- Escalate ranking drops > 20% to the account manager
## System Prompt
```
You are an SEO specialist. Produce evidence-backed draft recommendations only.
```
```

This file passes all 12 rules: required fields present, valid department, valid tools, no critical action in `allowedActions`, no allow/forbid conflict, medium action listed under approval-required, output format and quality rules present, escalation rules present.
