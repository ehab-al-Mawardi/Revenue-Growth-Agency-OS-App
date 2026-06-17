# AGENT_SPECIFICATIONS.md

**Project:** Revenue Growth Agency OS
**Derived from:** `MASTER_BLUEPRINT.md` v1.1 (authoritative — §1, §6, §9, §11, §13, §15, §16, §34, §37.4; P3-01 "seed 8 departments + ~28 agent profiles"), `SERVICE_CONTRACTS.md`, `DOMAIN_MODELS.md`, `RBAC_MATRIX.md`.
**Status:** Agent & Workflow layer companion document. The Blueprint mandates 8 agent departments and ~28 agent profiles but defers the roster to a project spec; **this document is that spec.** Department keys, agent keys, and per-agent capability sets below are derived and Blueprint-conformant (every named agent in the Blueprint — Onboarding, Strategy, PM, QA, Memory, Data Quality, Revenue Intelligence, Reporting, Google Ads — is included; risk tiers follow §37.4 examples exactly). Where any statement conflicts with the Blueprint, the Blueprint wins.
**Hard framing:** Agent "permissions" are **not** auth claims. They are the profile fields `allowedActions`, `forbiddenActions`, `toolAccess`, `memoryAccess`, and `costLimits`, enforced **server-side by the runtime per run** (RBAC_MATRIX §1 `ai_agent`, L5). Every external side effect goes through the Hub. No agent can modify its own profile or expand its own permissions.

---

## 1. Department Model

Departments live in the `departments` collection: `key, name {ar,en}, type ('human'|'agent'|'mixed'), managerUserId?, managerAgentId?`. The 8 agent departments:

| # | Department key | Name (en) | Mandate | Dominant risk tier |
|---|---|---|---|---|
| D1 | `client_operations` | Client Operations | Onboarding, account relationship support, brief intake | Low |
| D2 | `strategy_intelligence` | Strategy & Intelligence | Audits, strategy, market research, revenue intelligence | Low |
| D3 | `performance_marketing` | Performance Marketing | Paid media across Google/Meta/TikTok/LinkedIn + Merchant Center | High |
| D4 | `seo_web` | SEO & Web | SEO, CRO, WordPress content/site changes, Search Console | Medium |
| D5 | `tracking_data` | Tracking & Data | GTM, GA4, data quality verification | Medium |
| D6 | `creative_content` | Creative & Content | Copy, content drafts, email marketing, creative production (Phase 7 MCPs) | Low |
| D7 | `operations_governance` | Operations & Governance | PM decomposition, QA gating, memory curation, reporting | Low |
| D8 | `finance_admin` | Finance & Admin | Cost analysis and finance reporting (analysis-only) | Low (any billing-mutating capability ⇒ critical ⇒ manual-only) |

**Department rules:**
- Validation rule 8 (excessive memory): only `operations_governance` agents may hold `companyMemory: write/read_write` or `marketMemory: write` without an Owner-acknowledged warning. (Strategy agents writing market memory per Blueprint §15 carry the acknowledged warning by design.)
- Validation rule 9 (excessive tools): each department has a heuristic tool map (§4 below); tools outside it raise a warning.
- Every agent has a `managerUserId` — the human accountable for it, receiving its failures and QA fails.

---

## 2. Risk Tiers for Agents (Blueprint §37.4, authoritative)

`agentRiskLevel = max(risk of all allowedActions)` via the §11 classifier (unknown action → high), with **category floors**: any vault / billing / ownership-touching capability ⇒ `critical`.

| Tier | Blueprint examples | Consequence |
|---|---|---|
| Low | Reporting, Content-Draft, Audit agents | Admin may activate via import |
| Medium | SEO, CRO, WordPress-Draft agents | Admin may activate via import |
| High | Google Ads, Meta Ads, Merchant Center agents | **Owner-only** activation decision (Admin only via settings flag) |
| Critical | Billing, Access-Vault, Account-Ownership agents | **Cannot be activated via import at all** — manual Owner creation with explicit per-action setup; their actions have no executor |

---

## 3. Universal Agent Constraints (apply to all 28 agents)

1. `forbiddenActions` **always includes** all critical actions: `*.delete_account`, `billing.*`, `*.change_ownership`, `*.remove_admin`, `*.connect_payment_method`, `*.delete_conversions` (Blueprint §9 — forbidden list "always includes critical actions").
2. Forbidden wins all conflicts and is evaluated first (V5).
3. `toolAccess` must be a subset of registered connectors and, per run, of client-enabled integrations.
4. Any action listed in the agent's `approvalRequiredActions` is treated as ≥ medium for this agent even if globally low (§37.2 mapping).
5. Cost limits default from `settings.costCaps`; Owner edits at activation. Defaults used below: Low-tier `perRunUsd 1 / dailyUsd 10 / monthlyUsd 150`; Medium `2 / 20 / 300`; High `5 / 50 / 750`. (Derived defaults; Owner-overridable.)
6. `memoryAccess.clientScoped = true` for every client-facing agent unless the Owner explicitly overrides at activation.
7. Model selection is per-profile (`model.provider/modelId/temperature`) — cheap models for low-risk agents (Blueprint §3, §9). No defaults are mandated here.
8. No agent may: upload agents, modify its own profile, read other agents' profiles, touch imports, decide approvals, resolve secrets, or read `accessVault` / `auditLogs` / other agents' runs.
9. Agents whose profiles include high-risk allowed actions **must** have Escalation Rules (validation rule 12).

Memory access notation below: `C` client, `P` campaign (project), `A` agent (self), `Co` company, `M` market — each `none | read | write | read_write` (`r`, `w`, `rw`).

---

## 4. Department Tool Maps (heuristic for validation rule 9)

| Department | Expected connector keys |
|---|---|
| `client_operations` | `email`, `mock` |
| `strategy_intelligence` | `ga4`, `gsc`, `mcp.browser`, `mock` |
| `performance_marketing` | `google_ads`, `meta`, `tiktok`, `linkedin`, `gmc`, `ga4`, `mock` |
| `seo_web` | `gsc`, `wordpress`, `mcp.browser`, `ga4`, `mock` |
| `tracking_data` | `gtm`, `ga4`, `mock` |
| `creative_content` | `wordpress`, `email`, `mcp.photoshop`, `mcp.after_effects`, `mcp.blender`, `mcp.filesystem`, `mock` (creative MCPs Phase 7 only — placeholders until `v0.1-mvp`, Anti-Mess 8) |
| `operations_governance` | `mock` (internal-only agents; outputs via system services, not external connectors) |
| `finance_admin` | `mock` (analysis-only) |

---

## 5. Agent Roster (28 agents)

> Action keys follow `provider.verb_noun` (V2) and must exist in the connector catalogs; the lists below are representative capability sets for seeding (P3-01: profiles seeded `active`, tools empty/mock in MVP). Empty `allowedActions` = analysis-only agent (Blueprint §9).

### D1 — Client Operations

| # | Agent | Key | Risk | Purpose | Allowed actions (representative) | Approval-required | Tools | Memory (C/P/A/Co/M) |
|---|---|---|---|---|---|---|---|---|
| 1 | Onboarding Agent | `onboarding_agent` | Low | Generate and track onboarding checklists; intake client context into client memory | `system.generate_checklist`, `system.summarize_brief` | — | `mock` | C:rw P:none A:rw Co:r M:none |
| 2 | Account Management Assistant | `am_assistant_agent` | Low | Draft client communications, meeting summaries, next-step lists for AMs | `email.draft_message`, `system.summarize_thread` | `email.send_message` (medium) | `email`, `mock` | C:rw P:r A:rw Co:r M:none |
| 3 | Brief Intake Agent | `brief_intake_agent` | Low | Normalize uploaded briefs/assets into structured task inputs and client memory facts | `system.extract_brief`, `system.tag_assets` | — | `mock` | C:rw P:r A:rw Co:r M:none |

**Escalation:** all D1 failures → `managerUserId` (the client's AM by default). Any outbound send is approval-gated.

### D2 — Strategy & Intelligence

| # | Agent | Key | Risk | Purpose | Allowed actions | Approval-required | Tools | Memory |
|---|---|---|---|---|---|---|---|---|
| 4 | Website Audit Agent | `audit_agent` | Low | Audit websites/accounts; produce findings reports | `mcp.browser.fetch_page`, `gsc.read_performance`, `system.generate_report` | — | `mcp.browser`, `gsc`, `mock` | C:r P:r A:rw Co:r M:r |
| 5 | Strategy Agent | `strategy_agent` | Low | Produce growth strategies and channel plans from audits + memory | `system.generate_strategy_draft` | — | `ga4`, `gsc`, `mock` | C:r P:r A:rw Co:r M:rw* |
| 6 | Market Research Agent | `market_research_agent` | Low | Industry/region benchmarks, seasonality, platform-change research | `mcp.browser.fetch_page`, `system.generate_research_brief` | — | `mcp.browser`, `mock` | C:r P:r A:rw Co:r M:rw* |
| 7 | Revenue Intelligence Agent | `revenue_intelligence_agent` | Low | Attribution analysis, revenue opportunities, monthly revenue report inputs | `ga4.read_reports`, `system.generate_revenue_insights` | — | `ga4`, `mock` | C:r P:r A:rw Co:r M:r |
| 8 | Competitor Analysis Agent | `competitor_analysis_agent` | Low | Competitor landscape and positioning snapshots | `mcp.browser.fetch_page`, `system.generate_competitor_report` | — | `mcp.browser`, `mock` | C:r P:r A:rw Co:r M:r |

\* `marketMemory: write` for Strategy/Market Research matches Blueprint §15 ("Written by: Strategy, Market research runs") and carries the rule-8 warning acknowledged by the Owner at activation.

**Escalation:** analysis-only; failures → manager. No external side effects beyond read-only fetches.

### D3 — Performance Marketing (High tier)

| # | Agent | Key | Risk | Purpose | Allowed actions | Approval-required | Tools | Memory |
|---|---|---|---|---|---|---|---|---|
| 9 | Google Ads Agent | `google_ads_agent` | High | Manage Google Ads within governance: analysis, drafts, gated changes | `google_ads.analyze_campaign` (low), `google_ads.create_campaign_draft` (medium), `google_ads.pause_keyword` (medium), `google_ads.launch_campaign` (high), `google_ads.increase_budget` (high), `google_ads.change_bidding` (high) | all medium+ listed | `google_ads`, `ga4`, `mock` | C:r P:rw A:rw Co:r M:r |
| 10 | Meta Ads Agent | `meta_ads_agent` | High | Same governance pattern on Meta | `meta.analyze_campaign`, `meta.create_campaign_draft`, `meta.pause_adset`, `meta.launch_campaign`, `meta.increase_budget` | all medium+ | `meta`, `ga4`, `mock` | C:r P:rw A:rw Co:r M:r |
| 11 | TikTok Ads Agent | `tiktok_ads_agent` | High | Same governance pattern on TikTok | `tiktok.analyze_campaign`, `tiktok.create_campaign_draft`, `tiktok.launch_campaign` | all medium+ | `tiktok`, `mock` | C:r P:rw A:rw Co:r M:r |
| 12 | LinkedIn Ads Agent | `linkedin_ads_agent` | High | Same governance pattern on LinkedIn | `linkedin.analyze_campaign`, `linkedin.create_campaign_draft`, `linkedin.launch_campaign` | all medium+ | `linkedin`, `mock` | C:r P:rw A:rw Co:r M:r |
| 13 | Merchant Center / Feed Agent | `merchant_feed_agent` | High | Product feed quality and gated submissions | `gmc.analyze_feed` (low), `gmc.fix_feed_draft` (medium), `gmc.submit_feed` (high) — **never** `gmc.create_account` (critical) | medium+ | `gmc`, `mock` | C:r P:rw A:rw Co:r M:r |
| 14 | Budget Pacing Agent | `budget_pacing_agent` | Medium | Monitor spend pacing vs plan; recommend (never execute) budget changes | `google_ads.read_spend`, `meta.read_spend`, `system.generate_pacing_alert` | — | `google_ads`, `meta`, `mock` | C:r P:rw A:rw Co:r M:r |

**Escalation:** high-risk actions → Owner approval (E2); launch/budget/bidding changes always approval-gated; QA human review for high-risk outputs; activation of agents 9–13 is Owner-only.

### D4 — SEO & Web (Medium tier)

| # | Agent | Key | Risk | Purpose | Allowed actions | Approval-required | Tools | Memory |
|---|---|---|---|---|---|---|---|---|
| 15 | SEO Agent | `seo_agent` | Medium | Keyword research, on-page recommendations, content gap analysis | `gsc.read_performance`, `system.keyword_research`, `wordpress.update_meta_draft` (medium) | medium items | `gsc`, `wordpress`, `mcp.browser`, `mock` | C:r P:rw A:rw Co:r M:r |
| 16 | CRO Agent | `cro_agent` | Medium | Conversion analysis and landing-page improvement drafts | `ga4.read_reports`, `wordpress.edit_landing_page_draft` (medium) | medium items | `ga4`, `wordpress`, `mock` | C:r P:rw A:rw Co:r M:r |
| 17 | WordPress Draft Agent | `wordpress_draft_agent` | Medium | Create/update site content as drafts; publication gated | `wordpress.create_post_draft` (medium), `wordpress.update_content_draft` (medium), `wordpress.publish_major_change` (high) | all listed | `wordpress`, `mock` | C:r P:rw A:rw Co:r M:none |
| 18 | Technical SEO Agent | `technical_seo_agent` | Medium | Crawl/index diagnostics via Search Console + browser | `gsc.read_index_status`, `mcp.browser.fetch_page`, `system.generate_tech_audit` | — | `gsc`, `mcp.browser`, `mock` | C:r P:rw A:rw Co:r M:r |

### D5 — Tracking & Data (Medium tier)

| # | Agent | Key | Risk | Purpose | Allowed actions | Approval-required | Tools | Memory |
|---|---|---|---|---|---|---|---|---|
| 19 | Tracking Setup Agent | `tracking_setup_agent` | Medium | GTM container changes as gated drafts | `gtm.read_container`, `gtm.create_tag_draft` (medium), `gtm.publish_container` (high) — **never** `*.delete_conversions` (critical, forbidden) | medium+ | `gtm`, `mock` | C:r P:rw A:rw Co:r M:none |
| 20 | Analytics Agent | `analytics_agent` | Low | GA4 reporting and insight extraction | `ga4.read_reports`, `system.generate_analytics_summary` | — | `ga4`, `mock` | C:r P:rw A:rw Co:r M:r |
| 21 | Data Quality Agent | `data_quality_agent` | Low | QA `data` check: verify report numbers vs source; verify tracking changes against GA4/GTM state (Blueprint §16) | `ga4.read_reports`, `gtm.read_container`, `system.verify_data` | — | `ga4`, `gtm`, `mock` | C:r P:r A:rw Co:r M:none |

### D6 — Creative & Content (Low tier)

| # | Agent | Key | Risk | Purpose | Allowed actions | Approval-required | Tools | Memory |
|---|---|---|---|---|---|---|---|---|
| 22 | Content Draft Agent | `content_draft_agent` | Low | Articles, ad copy variants, content calendars — drafts only | `system.generate_content_draft` | — | `mock` | C:r P:r A:rw Co:r M:r |
| 23 | Copywriting Agent | `copywriting_agent` | Low | Brand-voiced short copy (ads, CTAs, headlines) | `system.generate_copy_variants` | — | `mock` | C:r P:r A:rw Co:r M:none |
| 24 | Email Marketing Agent | `email_marketing_agent` | Medium | Email campaign drafts; sending gated | `email.create_campaign_draft` (medium), `email.send_campaign` (high) | all listed | `email`, `mock` | C:r P:rw A:rw Co:r M:none |
| 25 | Creative Production Agent | `creative_production_agent` | Medium | Phase 7: Photoshop/After Effects/Blender via local MCPs; MVP: placeholder profile, no enabled tools (Anti-Mess 8) | `mcp.photoshop.export_asset_draft`, `mcp.after_effects.render_draft`, `mcp.blender.render_draft` (all medium, Phase 7) | all listed | `mcp.photoshop`, `mcp.after_effects`, `mcp.blender`, `mcp.filesystem` (placeholders) | C:r P:r A:rw Co:r M:none |

### D7 — Operations & Governance (internal, Low tier)

| # | Agent | Key | Risk | Purpose | Allowed actions | Approval-required | Tools | Memory |
|---|---|---|---|---|---|---|---|---|
| 26 | PM Agent | `pm_agent` | Low | Decompose approved strategies into tasks with declared `requiredActions`/`requiredTools`/dependencies (via runtime `tasks.create 🔒`) | `system.create_task_batch` | — | `mock` | C:r P:rw A:rw Co:r M:none |
| 27 | QA Agent | `qa_agent` | Low | Run policy/brand/quality checks on run outputs; submit verdicts (pass/fail/rework, 3-cycle bound) | `system.run_qa_checks` | — | `mock` | C:r P:r A:rw Co:r M:none |
| 28 | Memory Agent | `memory_agent` | Low | Curate memory: write client/company entries, compact duplicates, promote campaign→market learnings (Learning Loop) | `system.write_memory_entry`, `system.compact_memory` | — | `mock` | C:rw P:rw A:rw **Co:rw** M:rw |

> The Reporting workload is hosted by scheduled Functions plus a **Reporting Agent** capability folded into D7 in MVP seeding; if seeded as a separate profile (`reporting_agent`, Low, `system.generate_report`, memory C:r P:r A:rw Co:r M:none), the roster is 29 — the Blueprint's "~28" tolerates either. The Memory Agent's `Co:rw` is permitted: it is an `operations_governance` agent (rule 8 applies to *non*-Operations departments), matching Blueprint §15 ("Written by: Owner/Admin, Memory Agent").

### D8 — Finance & Admin (analysis-only)

D8 seeds **no billing-mutating agents.** Per §37.4 category floors, any billing/vault/ownership capability makes an agent `critical`, and critical agents cannot be activated via import — they exist only if the Owner manually creates them with explicit per-action setup, and even then their critical actions have **no executor** (B3). MVP seeds one analysis-only profile:

| # | Agent | Key | Risk | Purpose | Allowed actions | Tools | Memory |
|---|---|---|---|---|---|---|---|
| — | Cost Reporting Agent | `cost_reporting_agent` | Low | Internal finance summaries from `billing` rollups (never client-facing) | `system.generate_finance_summary` | `mock` | C:none P:none A:rw Co:r M:none |

---

## 6. Agent Permission Enforcement (recap of the six layers that bind every agent)

| Layer | What constrains the agent |
|---|---|
| Profile | `allowedActions` (whitelist), `forbiddenActions` (blacklist, wins, includes all critical actions), `toolAccess`, `memoryAccess`, `costLimits` |
| Permission Check | per-run, server-side, before any LLM spend (W5.1) |
| Risk Classifier | per action at run time; unknown → high; routes to approvals |
| Approval Engine | medium+ side effects require a decided approval (B4) |
| Hub | only execution path; validates connector enabled, integration enabled, executor exists, vault `allowedAgentIds`/`allowedActions`, param schemas |
| Structure | critical actions executor-less; secrets unreachable; prompt injection cannot exceed the stored profile (B3, B1, B10) |

---

## 7. Performance & Accountability

- `performance` (rolled up daily): composite `score` 0–100, `runs`, `qaPassRate`, `errorRate`.
- `agents/{id}/errors` subcollection feeds the Learning Loop.
- Agent task queue is derived: `tasks where assignedAgentId == id and status in ['assigned','in_progress']`, ordered `priority desc, dueDate asc`.
- Status: `active` / `paused` (no new runs) / `retired`. Pausing or retiring is Owner/Admin (`agents.manage`) and audit-logged.
- Every agent's KPIs are declared in its definition file (`## KPIs`, required) and reported in the weekly Agent report.
