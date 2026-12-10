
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

**Product direction:** Outsauce is a Two-Sided AI Marketplace. Job seekers discover and save opportunities, including direct employer posts; employers post and manage jobs and search discoverable candidate profiles. The product also supports CV upload, parsing, and profile review. Scheduled n8n sync on AWS and the Admin Quality Dashboard are complete; the project is in its final testing phase, with Manual Cloud E2E, PR-12 release hardening, and deployment remaining.

**Current implementation snapshot (2026-12-10):** Six live API adapters (Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, Arbeitnow) feed a unified opportunities model. `/opportunities` displays ranked external and employer-posted jobs with match scores/reasons and save state. Employers can post/manage jobs and search discoverable candidate profiles. Seekers can upload and parse a PDF CV, review extracted profile details, and save opportunities. n8n is deployed on AWS to handle background scheduling, with a Schedule Trigger running every 6 hours and an HTTP Request to the backend `/api/opportunities/sync-all` endpoint. The Admin Quality Dashboard is complete with live system counts and historical AI evaluation metrics. PR-06, PR-07 (n8n AWS Sync), PR-09 (Admin Quality Dashboard), PR-10, PR-11, unified opportunities/save actions, and the implemented Employer/CV feature slices are complete. The project is in its final testing phase: Manual Cloud E2E, PR-12 (Release Hardening), and Deployment remain. Legacy networking, messaging, AI-writing, and Stripe modules remain deferred from the core FYP scope.

The repository is a pnpm/Turborepo monorepo with three packages:

- `apps/web`: Next.js 16 / React 19 App Router application; pages and browser UI.
- `apps/api`: NestJS 11 REST API; authenticated feature logic and integrations.
- `packages/shared`: TypeScript types, Zod schemas, plan limits, and source metadata shared by the apps.
- `supabase`: PostgreSQL migrations, local Supabase configuration, seed placeholder, and a Deno contact-email Edge Function.

The main runtime ports are web `3000`, API `3001`; API routes use global `/api`. Supabase supplies PostgreSQL, Auth/JWT, RLS, and Realtime. Remaining legacy integrations include Stripe, legacy AI endpoints, and Gmail SMTP. The active opportunity path uses 6 live API adapters with a parallel sync mechanism.

## System and request flow

```text
Job Seeker (Next.js)
  ├─ Upload PDF CV → NestJS CV API → private Supabase Storage/cv_uploads
  ├─ Review extracted skills/experience/education → profile update
  └─ Unified opportunities feed → rule baseline + bounded AI ranking → save/unsave → saved list

Employer (Next.js)
  ├─ Employer-role protected dashboard → post/edit/soft-close direct jobs
  └─ Search discoverable candidate profiles → candidate detail (privacy checked)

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
  ├─ unified ranked feed: active external + employer-posted rows → rule baseline / bounded AI reranker → match score and reasons
  ├─ CV parsing: authenticated PDF upload → text extraction → inference-only AI provider fallback → schema validation
  ├─ employer jobs and candidate search; seeker saves use service-role mutations plus explicit ownership checks
  ├─ legacy scrapes: disabled/deprecated
  └─ legacy n8n callback: disabled with HTTP 503; scheduled sync is handled by AWS-hosted n8n calling `/api/opportunities/sync-all` every 6 hours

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

A transparent rule-based ranking baseline, manually labeled evaluation dataset, AI reranking, and evaluation are implemented. Semantic retrieval remains optional and is not implemented.

## Database lifecycle and relationships

Migration order is filename order in supabase/migrations/. Migrations establish:

| Table | Purpose / key relationships |
|---|---|
| profiles | One row per auth.users; professional data, role, discoverability, onboarding, admin/verification flags. Created by auth trigger. |
| opportunities | Canonical normalized external listings plus direct employer posts. Includes `job_type`, nullable `employer_id`, private `contact_email`, `description`, `is_active`, and `apply_url`, alongside source identity, status, freshness, salary, and provenance. Unique source identity supports external ingestion upserts. |
| saved_opportunities | User-owned opportunity saves, unique by `(user_id, opportunity_id)`, with `saved_at` and optional notes. |
| cv_uploads | User-owned CV upload metadata, storage path, parsing status, parsed JSON, and timestamps; rows are protected by RLS. |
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

Frontend loads `/opportunities` and requests ranked results from `/api/opportunities/ranked`. It displays match scores and available match reasons. The page also fetches user profile skills (splits by comma, takes first skill as keyword) for synchronization.

Triggers POST /api/opportunities/sync for all 6 sources in parallel (Promise.all).

NestJS uses adapters to fetch, normalize, and validate. Chunks IDs by 20 to avoid Supabase URI limits. Upserts into opportunities.

UI displays results with title, company, location, match score, expandable match reasons, source badge, status, and published date.

### AI Ranking (PR-10 Flow)

`GET /api/opportunities/ranked` applies pagination and supported opportunity filters, then returns ranked opportunities with a `matchScore` object containing the score and available reasons.

`AiRankerService` uses its configured provider sequence; the deterministic rule-based ranker remains available as the baseline/fallback for sparse data or AI failure. CV extraction uses the separate inference-only `AiService` fallback chain (Groq → Gemini → OpenRouter); it has no legacy AI-tools usage/billing hooks.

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

### Employer and CV workflows

Employer job management is handled by `/api/employers/jobs` and the employer role guard. Candidate search/detail are served by `/api/employers/search-candidates` and `/api/employers/candidates/:id`; detail/search only expose contact data when the candidate is discoverable. CV upload/parse/list routes are `/api/cv/upload`, `/api/cv/parse`, and `/api/cv/uploads`. The dashboard upload flow returns parsed data for user review; profile writes remain subject to the authenticated profile API and ownership checks.

Seeker save actions use `POST`/`DELETE /api/opportunities/:id/save`; `GET /api/opportunities/saved` returns the current user's paginated saved items, including unavailable opportunities.

## Route and API reference

API routes include global /api prefix. Unless noted, feature APIs require SupabaseAuthGuard.

| Route | Controller/service responsibility |
|---|---|
| GET /api/health | Liveness response. |
| GET /api/auth/profile, POST /api/auth/profile, PATCH /api/auth/profile | Account profile/onboarding/password/account deletion. |
| GET /api/profile, POST /api/profile | Separate user_profiles resume/target role profile API. |
| POST /api/opportunities/sync | NEW: Triggers adapter fetch, upserts to DB with 20-item chunking. |
| GET /api/opportunities | NEW: Paginated list with filters (source, status, remote_region, q). |
| GET /api/opportunities/ranked | Returns paginated and filtered ranked opportunities, including `matchScore` and its `reasons`, using the hybrid ranking pipeline and provider fallback. |
| GET /api/opportunities/:id | NEW: Detail view of a single opportunity. |
| GET /api/admin/quality-stats | Fetches live user/job counts and historical evaluation metrics. |
| POST /api/opportunities/:id/save, DELETE /api/opportunities/:id/save, GET /api/opportunities/saved | Save/unsave and list the authenticated seeker's saved opportunities. |
| POST/GET /api/employers/jobs, PATCH/DELETE /api/employers/jobs/:id | Employer-role guarded create, list, update, and soft-close of the employer's own jobs. |
| GET /api/employers/search-candidates, GET /api/employers/candidates/:id | Authenticated candidate search and privacy-checked candidate detail. |
| POST /api/cv/upload, POST /api/cv/parse, GET /api/cv/uploads | Authenticated CV upload, parse, and upload history. |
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
| /dashboard/saved | Paginated seeker saved-opportunity list. |
| /employer/dashboard | Employer dashboard and candidate search. |
| /employer/post-job, /employer/my-jobs | Employer job creation and own-post management. |
| /admin/quality | Admin dashboard for data quality and AI metrics. |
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

Lifecycle: Employer posts are soft-closed (`is_active=false`, status `closed`); the database also provides a stale-marking function for employer posts unseen for 30 days. Saved rows remain distinct from opportunity availability, and the saved page surfaces unavailable items. No 14-day auto-delete behavior is part of the unified opportunity flow.

Parallel Sync: Frontend must use Promise.all for the 6 sync requests to prevent HTTP timeouts. API must chunk IDs by 20 for Supabase.

Two profile stores. profiles is account/onboarding data; user_profiles is resume/target_roles/skills.

Legacy Modules: Messaging, networking, Stripe, and generic AI writing are deferred. Do not build on them.

Cloud migrations are represented by the versioned SQL files in `supabase/migrations/`; manual end-to-end verification against Supabase Cloud is still pending.
