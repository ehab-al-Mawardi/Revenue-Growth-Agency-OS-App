# PHASE 1 LOCAL FOUNDATION PLAN

**Phase:** 1 — Local Foundation + UI Shell + Local Development Setup
**Date:** 2026-06-14
**Status:** Implementation Plan
**Blueprint refs:** §5 (folder structure), §7 (types), §25 (Phase 1 scope)
**Key deviation:** This phase replaces Firebase with a fully local, backend-agnostic foundation. No Firebase, no real auth, no real DB queries. SQLite prep only.

---

## Architecture Decision: Backend-Agnostic Local Foundation

Per the user's Phase 1 specification, this implementation diverges from the Blueprint's Firebase-based Phase 1. Instead:

- **No Firebase** — no client SDK, no admin SDK, no emulators, no Firestore rules
- **No real authentication** — no login page, no session cookies, no middleware guards
- **No real database** — SQLite folders prepared but no Prisma/SQLite installed
- **UI shell only** — layout components with dark/light mode, RTL/LTR, language switching
- **Mock data** — placeholder pages with static content, no API routes

This aligns with SYSTEM_FIRST_ARCHITECTURE.md's principle: build the UI shell against ports first, plug in backends (Firebase or local) later.

---

## Files To Create

### Config files (root)
| # | File | Purpose |
|---|---|---|
| 1 | `package.json` | Next.js + React + Tailwind + TypeScript dependencies |
| 2 | `tsconfig.json` | TypeScript strict with path aliases |
| 3 | `next.config.ts` | Next.js config with i18n-aware routing |
| 4 | `tailwind.config.ts` | Tailwind with RTL-aware config, dark mode class strategy |
| 5 | `postcss.config.mjs` | PostCSS with Tailwind plugin |
| 6 | `.eslintrc.json` | ESLint config extending next/core-web-vitals |
| 7 | `.gitignore` | Standard Next.js + local env gitignore |
| 8 | `.env.example` | Template env vars (local-only, no Firebase) |

### Components (layout)
| # | File | Purpose |
|---|---|---|
| 9 | `components/layout/AppShell.tsx` | Main layout wrapper with sidebar + topbar + content |
| 10 | `components/layout/Sidebar.tsx` | Navigation sidebar with all menu items, responsive collapse |
| 11 | `components/layout/Topbar.tsx` | Top bar with breadcrumbs, theme toggle, language switcher |
| 12 | `components/layout/ThemeToggle.tsx` | Dark/light mode toggle button |
| 13 | `components/layout/LanguageSwitcher.tsx` | AR/EN language switcher |

### App Router (pages)
| # | File | Purpose |
|---|---|---|
| 14 | `app/globals.css` | Global styles with Tailwind directives, RTL support, theme vars |
| 15 | `app/layout.tsx` | Root layout — renders children only (no `<html>` body) |
| 16 | `app/page.tsx` | Root route — redirects to /en/dashboard |
| 17 | `app/[locale]/layout.tsx` | Locale layout — `<html>` with dir/lang, theme class, body |
| 18 | `app/[locale]/page.tsx` | Locale root — redirects to dashboard |
| 19 | `app/[locale]/dashboard/page.tsx` | Dashboard home page |
| 20 | `app/[locale]/users/page.tsx` | Users placeholder |
| 21 | `app/[locale]/clients/page.tsx` | Clients placeholder |
| 22 | `app/[locale]/projects/page.tsx` | Projects placeholder |
| 23 | `app/[locale]/tasks/page.tsx` | Tasks placeholder |
| 24 | `app/[locale]/agents/page.tsx` | Agents placeholder |
| 25 | `app/[locale]/approvals/page.tsx` | Approvals placeholder |
| 26 | `app/[locale]/vault/page.tsx` | Access Vault placeholder |
| 27 | `app/[locale]/reports/page.tsx` | Reports placeholder |
| 28 | `app/[locale]/memory/page.tsx` | Memory placeholder |
| 29 | `app/[locale]/integrations/page.tsx` | MCP/API Hub placeholder |
| 30 | `app/[locale]/settings/page.tsx` | Settings placeholder |

### Library
| # | File | Purpose |
|---|---|---|
| 31 | `lib/i18n/dictionaries.ts` | Type-safe dictionary loader for ar/en |
| 32 | `lib/i18n/ar.json` | Arabic translations — all UI strings |
| 33 | `lib/i18n/en.json` | English translations — all UI strings |
| 34 | `lib/utils/cn.ts` | Tailwind class merge utility (clsx + tailwind-merge) |
| 35 | `lib/db/README.md` | SQLite prep notes for Phase 2/3 |

### Data & misc
| # | File | Purpose |
|---|---|---|
| 36 | `data/local/.gitkeep` | Local database directory placeholder |

---

## Files To Modify

**None.** All existing files are documentation under `docs/`. No architecture documents will be overwritten. The empty top-level directories (`app/`, `components/`, `lib/`, etc.) will be populated for the first time.

---

## Architecture Documents Preserved

The following files are explicitly **untouched** and protected:

- `docs/blueprint/MASTER_BLUEPRINT.md`
- `docs/IMPLEMENTATION_PHASES.md`
- `docs/DEEPSEEK_COWORK_PROMPTS.md`
- `docs/system-first/SYSTEM_FIRST_ARCHITECTURE.md`
- `docs/system-first/DOMAIN_MODELS.md`
- `docs/system-first/REPOSITORY_CONTRACTS.md`
- `docs/system-first/SERVICE_CONTRACTS.md`
- `docs/system-first/RBAC_MATRIX.md`
- `docs/system-first/WORKFLOW_CONTRACTS.md`
- `docs/system-first/AGENT_SPECIFICATIONS.md`
- `docs/system-first/AGENT_MARKDOWN_STANDARD.md`
- `docs/system-first/APPROVAL_AND_RISK_CONTRACTS.md`
- `docs/system-first/ACCESS_VAULT_CONTRACTS.md`
- `docs/system-first/MCP_API_CONTRACTS.md`
- `docs/system-first/MOCK_RUNTIME_PLAN.md`
- `docs/system-first/FIREBASE_ADAPTER_COMPATIBILITY.md`
- `docs/system-first/IMPLEMENTATION_TICKETS_SYSTEM_FIRST.md`
- `docs/system-first/DEEPSEEK_SYSTEM_FIRST_PROMPTS.md`
- `docs/system-first/ARCHITECTURE_COMPLETION_PACK.md`
- All `docs/_audit/*` files

---

## Out of Scope (Phase 1)

- Firebase (client/admin SDK, emulators, Firestore, Auth, Storage, Functions)
- Real authentication (login, session, middleware guards)
- Real database queries (SQLite, Prisma)
- Agent registry or runtime
- MCP/API Hub execution
- Business modules (clients, projects, tasks logic)
- API routes
- Cloud Functions
- Playwright MCP
- Any Phase 2+ features

---

## Verification Steps

1. `npm run dev` — server starts without errors
2. `npm run build` — production build succeeds
3. `npm run lint` — ESLint passes
4. `npm run typecheck` — TypeScript type-checking passes
5. Manual: navigate to `/` → redirects to `/en/dashboard`
6. Manual: toggle dark/light mode
7. Manual: toggle Arabic/English
8. Manual: verify RTL layout in Arabic
9. Manual: navigate to all placeholder routes
10. Manual: responsive sidebar collapse on mobile

---

## Plan Status: READY FOR IMPLEMENTATION

No BLOCKER conflicts exist. All preconditions met. Phase 0 audit complete.
