
# Outsauce Project Knowledge Base

> Repository-grounded reference for coding agents. Read this before proposing or making a code change. It describes the implementation snapshot documented below, not the intended future design. Paths are repository-relative. The repository itself remains authoritative.

## How to use this reference safely

1. Use this document to navigate the currently documented implementation. Identify the feature's route/page, API endpoint/controller, service, shared schema/type, and database migration listed below. Read those files before editing.
2. Before choosing work, consult `PROJECT_REFACTOR_FIX_PLAN.md` for requirements and fix IDs, `PROJECT_REFACTOR_EXECUTION_PLAN.md` for PR order/ownership, and `PROJECT_REFACTOR_PROGRESS.md` for the latest recorded status and evidence. Do not infer implementation status from this document alone.
3. Trace callers and consumers with repository search (`rg`) before changing a contract.
4. Treat SQL migrations as append-only history. Add a new migration for schema changes; do not rewrite an already-applied migration.
5. Treat `getAdminClient()` operations as service-role operations that bypass RLS. Each relevant service must filter by authenticated `userId` itself.
6. Do not trust README/SYNOPSIS/old comments as proof of current behavior. Known contradictions are listed under **Drift and implementation caveats**.
7. The file inventory is a historical snapshot. Do not rely on the stated total or treat the inventory as complete until `git ls-files` is checked against the current checkout.

## Project purpose and shape

**Product direction:** Outsauce is a Two-Sided AI Marketplace. Job seekers discover opportunities; Employers search for talent. The target workflow is career profile → permitted job-source synchronization → validated/deduplicated opportunities → evidence-based ranking → save/application tracking/feedback → Admin operations and evaluation. The source set must remain bounded and documented.

**Current implementation snapshot:** The checked-in application has been successfully refactored from demo-only mock data to **6 Live API Adapters** (Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, Arbeitnow). We are currently in PR-10 (AI Ranking). The Progress Tracker records PR-01, PR-01B, PR-01C (Lint), and PR-06 (Ingestion) as implemented and verified. Employer side is approved for post-PR-10. Legacy modules (networking, messaging, AI-writing, Stripe) remain in the repository but are deferred from the core FYP scope.

The repository is a pnpm/Turborepo monorepo with three packages:

- `apps/web`: Next.js 16 / React 19 App Router application; pages and browser UI.
- `apps/api`: NestJS 11 REST API; authenticated feature logic and integrations.
- `packages/shared`: TypeScript types, Zod schemas, plan limits, and source metadata shared by the apps.
- `supabase`: PostgreSQL migrations, local Supabase configuration, seed placeholder, and a Deno contact-email Edge Function.

The main runtime ports are web `3000`, API `3001`; API routes use global `/api`. Supabase supplies PostgreSQL, Auth/JWT, RLS, and Realtime. Remaining legacy integrations include Stripe, legacy AI endpoints, and Gmail SMTP. The active opportunity path uses 6 live API adapters with a parallel sync mechanism.

## System and request flow

```text
Browser
  ├─ Next.js pages/components
  │    ├─ browser Supabase client ── Auth, selected direct RLS reads/writes, realtime
  │    └─ apiClient ── Bearer Supabase access token ── NestJS /api/*
  └─ Next middleware refreshes Supabase SSR session / redirects protected paths

NestJS API
  ├─ SupabaseAuthGuard validates access token with Supabase Auth
  ├─ @CurrentUser exposes the validated Supabase user
  ├─ ZodValidationPipe validates selected DTO bodies
  ├─ feature controller → service → Supabase service-role client (explicit user filters)
  ├─ current opportunity path: parallel sync via 6 adapters → deduplicate → upsert to DB (chunked by 20)
  ├─ legacy scrapes: disabled/deprecated
  └─ n8n callback: disabled with HTTP 503 until a source/workflow is reviewed

Supabase
  ├─ auth.users → trigger → profiles → trigger → subscriptions + usage
  ├─ PostgreSQL tables + RLS; API service-role calls bypass RLS
  └─ Realtime: scrape_jobs, messages, notifications publications
```

### Authentication and authorization

Supabase Auth is the identity provider. Frontend browser/server clients use @supabase/ssr with the public anon key and cookies.

apps/web/middleware.ts delegates to src/lib/supabase/middleware.ts: calls auth.getUser() to refresh/check session, clears stale auth cookies, redirects unauthenticated users on its explicit protected-path prefix list, and sends signed-in users away from login/signup to /dashboard.

API feature controllers generally apply SupabaseAuthGuard; admin controller additionally applies AdminGuard. Admin UI app/admin/layout.tsx separately checks profile is_admin server-side.

apiClient retrieves browser session and adds Authorization: Bearer <access_token>. It prefixes NEXT_PUBLIC_API_URL with a path normally beginning /api.

SupabaseAuthGuard validates the bearer token using auth.getUser(token) on an admin client.

AdminGuard reads profiles.is_admin with admin credentials.

Supabase RLS is enabled broadly, but API services use a service-role client; their own user_id/ownership predicates are security-critical.

### Planned target architecture — not yet an implementation claim

NestJS as the main business/data boundary.

A durable PostgreSQL-backed scheduler/worker before adding Redis/BullMQ (Will use n8n for CRON).

A bounded, permitted source adapter; normalized opportunities and source observations; provenance, freshness, deduplication.

A transparent rule-based ranking baseline and labeled evaluation dataset before optional semantic retrieval, AI reranking. (Currently in PR-10).

## Database lifecycle and relationships

Migration order is filename order in supabase/migrations/. Migrations establish:

| Table | Purpose / key relationships |
|---|---|
| profiles | One row per auth.users; professional data, role, discoverability, onboarding, admin/verification flags. Created by auth trigger. |
| opportunities | NEW (PR-06): Canonical normalized job listings from 6 sources. Contains (source_key, external_id) constraint, remote regions, salary, and provenance. |
| match_scores | PLANNED (PR-10): Stores AI and rule-based scores (0-100) and reasoning for a user-opportunity pair. |
| scrape_jobs | Legacy hunt criteria. |
| scrape_results | Legacy raw/normalized result rows linked to job and user. |
| leads | User's saved/copy of opportunity data. |
| lead_folders | User-owned folders. |
| tags / lead_tags | User-owned tags and many-to-many join. |
| connections | Directional requester/recipient relation. |
| conversations / conversation_participants / messages | Conversation containers, participant/read timestamps, message history. |
| subscriptions | One per profile/user, plan, Stripe ids, billing cycle. |
| usage | Per-user period counters. |
| ai_generations | Persisted generation request/output history. |
| contact_submissions | Public contact-form messages. |
| notifications | Per-user notification records. |
| plans | Plan catalog and nullable quotas. |
| usage_events | Event-style tracking for lead/hunt/AI events. |
| user_profiles | Separate resume text, target roles, skills profile used by Profile API. |

RLS policies are principally in 20260330000008_create_rls_policies.sql and later per-table migrations. Profiles expose discoverable profiles to authenticated users; most user-specific records scope to auth.uid().

## Feature data flows

### Sign up, onboarding, and profile

Browser auth forms call Supabase Auth directly; callback route exchanges OAuth code for a session. Onboarding/settings typically call /api/auth/profile or /api/profile; note there are two profile APIs and two profile data models: profiles (main account/onboarding fields) and user_profiles (resume/target roles/skills).

### Opportunities (New PR-06 Flow)

Frontend loads /opportunities page. Fetches user profile skills (splits by comma, takes first skill as keyword).

Triggers POST /api/opportunities/sync for all 6 sources in parallel (Promise.all).

NestJS uses adapters to fetch, normalize, and validate. Chunks IDs by 20 to avoid Supabase URI limits. Upserts into opportunities.

UI displays results with title, company, location, source badge, freshness badge, and provenance links.

### AI Ranking (PR-10 Flow)

`GET /api/opportunities/ranked` triggers the ranking service for ranked opportunities.

`AiRankerService` uses this provider fallback chain: OpenRouter NVIDIA Nemotron (`nvidia/nemotron-3-ultra-550b-a55b:free`) → direct Gemini (`gemini-1.5-flash`) → OpenRouter Baidu ERNIE (`baidu/ernie-5.5-flash-preview:free`).

`RuleBasedRankerService` provides a deterministic baseline for ranking and evaluation.

### Saved leads (Legacy)

GET /api/leads serves paginated user-owned saved leads with optional status/folder/tag filters.

### Network and messages (Legacy)

Network discovery uses profiles.interests and skills. Messaging is allowed only after accepted connection.

### AI tools (Legacy)

POST /api/ai-tools/generate accepts one of bio/resume/cover_letter/gig_description/profile_summary.

### Billing and quotas (Legacy)

Billing API exposes plans, usage, subscription, Stripe checkout, portal, and Stripe webhook.

### Notifications and contact (Legacy)

Network service inserts notifications; notification bell/page read notifications directly through browser Supabase.

## Route and API reference

API routes include global /api prefix. Unless noted, feature APIs require SupabaseAuthGuard.

| Route | Controller/service responsibility |
|---|---|
| GET /api/health | Liveness response. |
| GET /api/auth/profile, POST /api/auth/profile, PATCH /api/auth/profile | Account profile/onboarding/password/account deletion. |
| GET /api/profile, POST /api/profile | Separate user_profiles resume/target role profile API. |
| POST /api/opportunities/sync | NEW: Triggers adapter fetch, upserts to DB with 20-item chunking. |
| GET /api/opportunities | NEW: Paginated list with filters (source, status, remote_region, q). |
| GET /api/opportunities/ranked | NEW: Returns opportunities ranked by the AI ranking pipeline with provider fallback. |
| GET /api/opportunities/:id | NEW: Detail view of a single opportunity. |
| POST /api/scrapes | Legacy demo hunt lifecycle (Deprecated). |
| /api/leads | Lead list/create/bulk/detail/update/delete. |
| /api/network/*, /api/messages/* | Legacy networking and messaging. |
| /api/billing/*, /api/ai-tools/* | Legacy billing and AI tools. |
| /api/admin/* | Admin guarded analytics/users/plans/billing/scrapes/AI/contact operations. |

### Web page routes:

| URL | Purpose |
|---|---|
| /opportunities, /opportunities/[id] | NEW: Job feed and detail view. Has "Sync Fresh Jobs" button (parallel sync). |
| /dashboard | Main dashboard. |
| /admin/* | Admin dashboard sections. |
| /settings/*, /onboarding | Account, scoring profile, password. |

## Change map: which files usually change together

| Requested change | Inspect/edit these first |
|---|---|
| Add/alter a browser page | Relevant apps/web/src/app/**/page.tsx; component under src/components. |
| Add API endpoint | apps/api/src/modules/<feature>/<feature>.controller.ts, service, module; register module in src/app.module.ts. |
| Change opportunities flow | opportunities.controller.ts, opportunities.service.ts, opportunities.repository.ts, adapters, shared schema/type, migrations. |
| Change AI writing/scoring | AI tool service/DTO/controller for user-generated content; lead-scoring.service.ts. |

## Drift and implementation caveats

Demo Fixtures Deprecated: The scrapes module is legacy. Do not use it for new features. The core is now /opportunities.

Auto-Delete: The frontend/backend logic auto-deletes stale jobs (14 days old) UNLESS the user has saved them (PR-08 feature pending).

Parallel Sync: Frontend must use Promise.all for the 6 sync requests to prevent HTTP timeouts. API must chunk IDs by 20 for Supabase.

Two profile stores. profiles is account/onboarding data; user_profiles is resume/target_roles/skills.

Legacy Modules: Messaging, networking, Stripe, and generic AI writing are deferred. Do not build on them.
