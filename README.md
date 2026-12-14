# OutSauce — AI-Powered Job Marketplace

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11-ea2845?logo=nestjs)](https://nestjs.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ecf8e?logo=supabase)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![AWS](https://img.shields.io/badge/AWS-EC2-orange?logo=amazon-aws)](https://aws.amazon.com/ec2/)
[![Vercel](https://img.shields.io/badge/Vercel-Deployed-black?logo=vercel)](https://vercel.com/)

OutSauce is a live, two-sided job marketplace that helps job seekers discover opportunities and helps employers find candidates. The platform brings together job aggregation, profile-aware job ranking, employer job posting, candidate search, notifications, and administrator tools.

## Live Demo & Links

| Service | Link |
| --- | --- |
| Frontend | [https://outsauce.vercel.app](https://outsauce.vercel.app) |
| Backend API | [https://3.106.201.185.nip.io](https://3.106.201.185.nip.io) |
| API health check | [https://3.106.201.185.nip.io/api/health](https://3.106.201.185.nip.io/api/health) |
| Source repository | [github.com/Ramsha-Anwar/outsauce](https://github.com/Ramsha-Anwar/outsauce) |

The frontend is deployed on Vercel. The NestJS API runs in Docker on AWS EC2 behind Nginx, using HTTPS on a nip.io hostname. Supabase Cloud provides PostgreSQL, authentication, storage, and Realtime. Google OAuth is configured through Supabase Auth, and an active n8n workflow on AWS EC2 automatically syncs jobs from the six configured sources.

## Project Overview

OutSauce serves three roles in one marketplace:

- **Job seekers** create profiles, set target roles, explore job listings, review match scores, save opportunities, and manage notifications.
- **Employers** create company profiles, post jobs, search candidates who have made their profiles discoverable, and shortlist candidates.
- **Admins** oversee users and listings, review ranking quality, and control external source availability and sync limits.

The system combines external job feeds and employer-created listings in a normalized opportunities store. Rule-based scores provide a deterministic matching baseline. Optional AI reranking provides additional relevance signals when configured and available. Scores help users navigate listings; they do not make hiring decisions.

## Features

### Job seekers

- Role-based onboarding and editable profiles, including skills, experience, location, and target roles.
- PDF CV upload and parsing into reviewable profile fields.
- Job aggregation from Himalayas, RemoteOK, Arbeitnow, Jobicy, Remotive, and Skillzdunya.
- Opportunity feed with persisted per-user match scores, reasons, and saved state.
- Rule-based matching with optional AI reranking of up to 20 opportunities on the profile-specific sync path.
- Saved jobs, role-specific dashboard statistics, and notifications.
- Notification actions to mark an item read or unread, mark all as read, and delete an item.

### Employers

- Company profile with company details, website, industry, size, description, and location.
- Create and manage employer job listings using a manual description or PDF text extraction.
- Search discoverable job seeker profiles by keywords, skills, and location.
- Case-insensitive skill matching and deterministic candidate relevance scores/reasons; candidate search does not make an AI request per search.
- Candidate detail view and shortlists. A new shortlist can notify the candidate.
- Employer-specific dashboard statistics and job management.

### Admins

- Marketplace overview statistics and user management.
- Filter and review external and employer-posted listings; remove listings when needed.
- Ranking quality view for AI-versus-rule-based evaluation information.
- Platform settings to enable or disable each job source and set the maximum number of jobs retained per source per sync (default: 20).
- Admin authorization is controlled by `profiles.is_admin`, independently of the user's seeker/employer role.

## Tech Stack

| Area | Technologies |
| --- | --- |
| Frontend | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, reusable shadcn/ui-style components, Lucide, Framer Motion |
| Backend | NestJS 11, TypeScript, REST APIs, Zod validation |
| Database and identity | Supabase Cloud PostgreSQL, Supabase Auth, Storage, Row-Level Security, Realtime |
| AI ranking | Rule-based baseline; OpenRouter Gemma 4 31B IT, Gemini 3.8 Flash, and OpenRouter Llama 3.3 70B Instruct provider chain when configured |
| Job sources | Himalayas, RemoteOK, Arbeitnow, Jobicy, Remotive, Skillzdunya |
| Automation and deployment | n8n, Docker, AWS EC2, Nginx, Let's Encrypt TLS for the nip.io API hostname, Vercel |
| Monorepo tooling | pnpm workspaces, Turborepo |

## Architecture & Data Flow

```mermaid
flowchart LR
  U[Job seeker / Employer / Admin] --> V[Next.js frontend on Vercel]
  V -->|Supabase session / bearer token| A[NestJS API on AWS EC2]
  V <-->|Auth, Storage, Realtime| S[Supabase Cloud: Auth, PostgreSQL, Storage]
  A -->|Scoped service-role operations| S
  N[n8n scheduled workflow on AWS EC2] -->|POST sync-all + x-api-key| A
  A --> J[Six external job sources]
  A --> R[Rule-based ranking]
  R -->|Top 20 on profile-specific sync| AI[OpenRouter / Gemini]
```

The browser uses Supabase Auth sessions. The shared API client sends the access token to the NestJS API, whose `SupabaseAuthGuard` verifies it. Employer and admin routes add role and resource checks. API database operations use a Supabase service-role client that bypasses Row-Level Security, so backend services must apply explicit user and ownership filters.

### AI ranking flow

1. A deterministic rule-based score is calculated from profile and opportunity attributes.
2. On the profile-specific sync path, jobs with a baseline score of zero are filtered out, and up to 20 of the remaining candidates are sent for AI reranking.
3. AI provider requests are batched in groups of five, with a one-second delay between batches. Results are cached in memory for ten minutes.
4. The provider chain tries OpenRouter Gemma 4 31B IT, Gemini 3.8 Flash, then OpenRouter Llama 3.3 70B Instruct.
5. When all providers fail, an in-memory five-minute cooldown is applied and the rule-based scores remain the fallback. Unmatched AI results also retain their baseline scores.

The cooldown and score cache are process-local and reset when the API process restarts. Candidate search uses its own deterministic scoring and does not call this AI ranker.

### Measured ranking evaluation

The documented evaluation used a 500-job dataset and a manually labeled test split of 75 profile–job pairs across two profiles. The committed metric output is [`eval/results/metrics.json`](eval/results/metrics.json).

| Test metric | AI reranker | Rule-based baseline | Higher result |
| --- | ---: | ---: | --- |
| Label agreement | 96.0% | 93.3% | AI |
| Spearman rank correlation | 0.594 | 0.456 | AI |
| Precision@10 | 0.20 | 0.25 | Rule-based |
| NDCG@10 | 0.809 | 0.898 | Rule-based |

These results are mixed: AI has higher label agreement and rank correlation, while the baseline has higher top-10 precision and NDCG. The test set is small and descriptions are often sparse, so these measurements should not be treated as a general performance guarantee or a claim that AI is better on every ranking metric. In the evaluation, label agreement maps system scores to the 0–3 relevance scale and counts predictions within one grade of the human label.

### Job sync flow

The active n8n workflow calls `POST /api/opportunities/sync-all` with the `x-api-key` header. The API then contacts the six adapters in sequence, honors the admin source toggles, applies the configured maximum (20 by default) per source, normalizes provenance, and upserts records using source identity. This scheduled global sync does not have a job seeker profile and does not calculate user-specific match scores.

The authenticated `POST /api/opportunities/sync` endpoint syncs one source for a user. That profile-specific path can filter zero-score jobs, store per-user match scores, and send up to 20 jobs through the AI ranker. The separate legacy `/api/webhooks/n8n/results` endpoint is disabled.

## Database Schema Summary

The current marketplace primarily uses these tables:

| Table | Purpose |
| --- | --- |
| `profiles` | Auth-linked user profile, role, discoverability, target roles, CV-derived fields, employer details, and admin flag. |
| `opportunities` | Normalized external opportunities and employer-posted listings, including source provenance and lifecycle state. |
| `match_scores` | User-specific opportunity score, reasons, scoring method/model, and timestamp. |
| `saved_opportunities` | User-owned saved opportunity relationships. |
| `notifications` | User notifications and read state. |
| `employer_shortlists` | Employer/candidate shortlist relationships with a uniqueness constraint. |
| `admin_platform_settings` | Singleton settings for source enablement and per-source sync limit. |
| `cv_uploads` | CV upload metadata, storage path, parse state, and parsed payload. |
| `applications` | Application records used by dashboard counts. |

There are **33 SQL migration files** in [`supabase/migrations/`](supabase/migrations/), including a prepared cleanup migration for out-of-scope legacy tables. They include both the current marketplace schema and legacy schema for scrapes, leads, messaging, billing, and usage. The cleanup migration has not been applied to the live database; see the database cleanup plan below before applying it.

### Migration commands

For a fresh local Supabase instance:

```bash
supabase start
supabase db reset
```

For a hosted Supabase/Postgres database, set `DATABASE_URL` to the project database connection URI and run from the repository root:

```bash
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@<pooler-host>:5432/postgres" pnpm migrate
```

The repository migrator applies unapplied SQL files in filename order, records filenames and checksums in `_outsauce_migrations`, skips applied files, and warns if an applied migration's checksum changes. Migrations are append-only after application to a shared database; create a new forward-only migration for subsequent schema changes.

### Migration history (33 files; latest cleanup migration pending)

| Migration | Summary |
| --- | --- |
| `20260330000001_create_enums.sql` | Initial role, scrape, lead, AI tool, plan, message, and export enums. |
| `20260330000002_create_profiles.sql` | Auth-linked profiles, initial fields, indexes, and triggers. |
| `20260330000003_create_scrapes.sql` | Legacy scrape jobs and results. |
| `20260330000004_create_leads.sql` | Legacy lead folders, tags, leads, and relationships. |
| `20260330000005_create_network.sql` | User connections and network relationships. |
| `20260330000006_create_messages.sql` | Conversations, participants, and messages. |
| `20260330000007_create_billing.sql` | Subscriptions, usage, and plan schema. |
| `20260330000008_create_rls_policies.sql` | Initial Row-Level Security and ownership policies. |
| `20260425000001_add_verification_flag.sql` | Email verification state and synchronization logic. |
| `20260426000001_create_contact_submissions.sql` | Public contact form submissions with restricted access. |
| `20260426000002_create_notifications.sql` | Notification table, enum, indexes, and policies. |
| `20260427000001_add_admin_flag.sql` | Admin profile flag and self-promotion protection. |
| `20260427000002_add_contact_fields.sql` | Contact subject, read state, and reply timestamp fields. |
| `20260726000001_add_ai_lead_scoring.sql` | Legacy lead/scrape AI scoring, outreach fields, and `user_profiles`. |
| `20260726000003_create_usage_events.sql` | Plan catalog and usage event tracking. |
| `20260729000001_check_and_increment_lead_usage.sql` | Atomic usage-limit check/increment function. |
| `20261027000001_add_demo_scrape_source.sql` | Explicit legacy demo scrape source enum value. |
| `20261027000002_constrain_demo_scrape_rows.sql` | Provenance constraints for demo scrape jobs/results. |
| `20261027000003_add_outreach_tool_type.sql` | Outreach message value for the AI tool enum. |
| `20261126000001_create_opportunities.sql` | Normalized multi-source opportunity table and identity/index/policy foundation. |
| `20261130000001_add_match_scores.sql` | Per-user opportunity scores, reasons, and method metadata. |
| `20261202000001_secure_notifications.sql` | Restricts notification types and tightens user policies. |
| `20261202000002_create_cv_uploads.sql` | CV upload metadata, parsed fields, and extracted profile data. |
| `20261202000003_add_extracted_skills_index.sql` | GIN index for extracted profile skills. |
| `20261202000004_unified_opportunities_and_saves.sql` | Employer postings, ownership/contact fields, saved jobs, indexes, and lifecycle functions. |
| `20261210000001_add_role_specific_profile_fields.sql` | Resume text and employer company fields. |
| `20261211000001_add_target_roles_to_profiles.sql` | Target roles on seeker profiles. |
| `20261212000001_add_opportunity_filter_indexes.sql` | Opportunity filter and match-score lookup indexes. |
| `20261212000002_grant_notification_delete.sql` | Service-role permission to delete notifications. |
| `20261212000003_add_onboarding_role_fields.sql` | Experience level, company size, and company description. |
| `20261213000001_create_employer_shortlists.sql` | Unique employer/candidate shortlist records. |
| `20261214000001_add_admin_platform_settings.sql` | Admin source toggles and per-source sync limit settings. |
| `20261214000002_drop_out_of_scope_legacy_tables.sql` | Prepared removal of unused legacy CRM, scraping, messaging, AI-generation, usage-event, and plan-catalog tables; not yet applied to production. |

The cleanup migration intentionally preserves tables still referenced by runtime code, including `user_profiles`, `subscriptions`, `usage`, `applications`, and `employer_profile_views`. It also leaves `contact_submissions` in place pending a data-retention review. Back up and review production data before applying table drops. See [`docs/DATABASE_CLEANUP.md`](docs/DATABASE_CLEANUP.md) for the scope and checklist.

## API Endpoints

All API routes use the `/api` prefix. Unless otherwise noted, routes require a valid Supabase access token. Employer and admin routes also enforce their respective authorization checks.

| Group | Routes | Purpose |
| --- | --- | --- |
| Health | `GET /api/health` | Health status and timestamp. |
| Auth and profile | `GET/POST/PATCH /api/auth/profile`, `POST /api/auth/update-password`, `POST /api/auth/delete-account`, `GET/POST /api/profile` | Profile and account operations. Google OAuth itself is handled by Supabase Auth in the frontend. |
| Opportunities | `GET /api/opportunities`, `GET /api/opportunities/:id`, `GET /api/opportunities/ranked` | Browse, inspect, and view the signed-in user's scored opportunities. |
| Sync | `POST /api/opportunities/sync` | Authenticated single-source sync with profile-specific scoring. |
| Scheduled sync | `POST /api/opportunities/sync-all` | Sync all enabled sources; requires the `x-api-key` header matching `N8N_SYNC_SECRET`. |
| Saved jobs | `GET /api/opportunities/saved`, `POST /api/opportunities/:id/save`, `DELETE /api/opportunities/:id/save` | List, save, or unsave opportunities. |
| CV | `POST /api/cv/upload`, `POST /api/cv/parse`, `GET /api/cv/uploads` | Upload and parse PDFs and list upload records. |
| Dashboard | `GET /api/dashboard/stats` | Role-specific dashboard statistics. |
| Notifications | `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/mark-all-read`, `PATCH /api/notifications/:id/mark-read`, `PATCH /api/notifications/:id/mark-unread`, `DELETE /api/notifications/:id` | List and manage notification state. |
| Employer candidates | `GET /api/employers/search-candidates`, `GET /api/employers/candidates/:id`, `POST /api/employers/candidates/:id/shortlist` | Candidate discovery, details, and shortlisting. |
| Employer jobs | `POST /api/employers/jobs/parse-description`, `POST/GET /api/employers/jobs`, `PATCH/DELETE /api/employers/jobs/:id` | Extract job description text and manage employer listings. |
| Admin | `GET /api/admin/analytics`, `GET/DELETE /api/admin/jobs`, `GET/POST /api/admin/settings`, `GET /api/admin/quality-stats`, `GET/POST /api/admin/users`, `PATCH/DELETE /api/admin/users/:id`, `PATCH /api/admin/users/:id/plan` | Marketplace oversight, settings, evaluation data, user and listing administration. |

## Environment Variables

Use `.env.example` as a starting reference. Never commit real secrets. Frontend variables are public at build/runtime in browser bundles when prefixed with `NEXT_PUBLIC_`; keep service-role and provider credentials server-side.

### Frontend (`apps/web/.env.local` locally, Vercel project settings in production)

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon/publishable key. |
| `NEXT_PUBLIC_API_URL` | Yes | API origin, without `/api`; production value is `https://3.106.201.185.nip.io`. |

### Backend (`apps/api/.env` locally, protected environment/secrets on AWS)

| Variable | Required | Description |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only privileged key. Never expose it to the frontend. |
| `PORT` or `API_PORT` | No | API listen port; defaults to `3001`. |
| `CORS_ORIGIN` | Production | Comma-separated allowed frontend origins; set to `https://outsauce.vercel.app` for production. |
| `N8N_SYNC_SECRET` | For scheduled sync | Shared secret required by the protected `sync-all` endpoint. Store it securely in AWS and n8n. |
| `OPENROUTER_API_KEY` | Optional | Enables OpenRouter ranking providers. |
| `GEMINI_API_KEY` | Optional | Enables Gemini ranking fallback. |
| `GEMINI_MODEL`, `OPENROUTER_MODEL` | Optional | Provider model configuration where supported. The ranker currently has model IDs defined in code. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL` | Optional | Email transport configuration when email integrations are enabled. |
| `NODE_ENV` | No | Runtime mode; use `production` for deployment. |

Google OAuth is configured in the Supabase Dashboard under **Authentication → Sign In / Providers → Google**. Put the Google Client ID and secret there, not in browser-visible Vercel variables. The frontend's Supabase callback route is `/callback`; the Google OAuth client's authorized redirect URI must be the Supabase Auth callback shown in Supabase settings.

The legacy `N8N_WEBHOOK_URL` and `N8N_WEBHOOK_SECRET` variables are not used by the current scheduled `sync-all` flow. Configure `N8N_SYNC_SECRET` instead.

## Local Development

### Prerequisites

- Node.js 22, as specified by `.nvmrc`.
- pnpm 10.29.3 through Corepack.
- Docker and Supabase CLI for the local database, Auth, and Storage stack.

### Install and start services

```bash
corepack enable
pnpm install
supabase start
supabase db reset
```

Create `apps/web/.env.local` and `apps/api/.env` using the local values in `.env.example`. Start both applications from the repository root:

```bash
pnpm dev
```

Or start them individually:

```bash
pnpm dev:web  # http://localhost:3000
pnpm dev:api  # http://localhost:3001; API prefix: /api
```

Build commands:

```bash
pnpm build:web
pnpm build:api
```

To run API unit tests:

```bash
pnpm --filter @outsauce/api test
```

## Deployment Guide

### Backend: Docker on AWS EC2

The API Dockerfile uses a multi-stage Node 20 Alpine build. From the repository root (locally or on the EC2 build host):

```bash
docker build -f apps/api/Dockerfile -t outsauce-api:latest .
```

On the EC2 instance, create a protected runtime `.env` with the production Supabase settings, `CORS_ORIGIN=https://outsauce.vercel.app`, `PORT=3001`, and `N8N_SYNC_SECRET`. Then start the container:

```bash
docker run -d \
  --name outsauce-api \
  --restart unless-stopped \
  --env-file .env \
  -p 127.0.0.1:3001:3001 \
  outsauce-api:latest
```

Nginx reverse-proxies the public nip.io hostname to `127.0.0.1:3001` and terminates TLS. The live API uses [Let's Encrypt](https://letsencrypt.org/) TLS with the nip.io hostname; Certbot can provision and renew the certificate for Nginx. Restrict inbound EC2 traffic to SSH from a trusted address and web traffic on ports 80/443. Do not expose port 3001 publicly. Check `https://3.106.201.185.nip.io/api/health` after deployment.

For local Docker Compose orchestration, copy `.env.example` to `.env`, fill local values, then run:

```bash
docker compose build api
docker compose up -d api
docker compose logs -f api
```

### Frontend: Vercel

1. Import the GitHub repository into Vercel.
2. Set the Root Directory to `apps/web` and enable access to files outside that directory so the build can use `packages/shared` and the root pnpm workspace.
3. Use the pnpm workspace install command `cd ../.. && corepack pnpm install --frozen-lockfile` and build command `cd ../.. && corepack pnpm --filter @outsauce/web build`; leave Next.js output detection at its default.
4. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_URL=https://3.106.201.185.nip.io` in Vercel's Production environment.
5. Deploy and verify [https://outsauce.vercel.app](https://outsauce.vercel.app). Keep `SUPABASE_SERVICE_ROLE_KEY`, AI provider keys, OAuth client secrets, and SMTP credentials out of Vercel's `NEXT_PUBLIC_` variables.

### n8n scheduled job sync

The active n8n workflow is hosted on AWS EC2. Configure its HTTP Request node as follows:

| Setting | Value |
| --- | --- |
| Method | `POST` |
| URL | `https://3.106.201.185.nip.io/api/opportunities/sync-all` |
| Header | `x-api-key: <N8N_SYNC_SECRET>` |
| Body | None required |

The `N8N_SYNC_SECRET` value must match the protected API environment secret. The endpoint syncs all enabled sources; per-source limits and source toggles come from `admin_platform_settings`.

### Google OAuth

1. Create a Web application OAuth client in Google Cloud and configure its consent screen.
2. In Supabase Dashboard, enable Google under **Authentication → Sign In / Providers** and enter the OAuth Client ID and secret.
3. Copy the Supabase Auth callback URL shown in the provider settings to the Google client's **Authorized redirect URIs**.
4. In Supabase Auth URL Configuration, use `https://outsauce.vercel.app` as the production Site URL and allow `https://outsauce.vercel.app/callback` as a redirect URL. Add `http://localhost:3000/callback` for local development if needed.
5. Test login and first-time signup; new users without a completed profile proceed through onboarding.

## Testing & Known Behaviors

- API unit tests use Jest; run them with `pnpm --filter @outsauce/api test`. Web test scripts are not currently defined.
- Opportunity AI reranking accepts at most 20 candidates and batches requests in groups of five.
- AI results are cached in process memory for ten minutes. If all providers fail, the API enters a five-minute in-memory cooldown and uses the rule-based baseline. Restarting the API clears this in-memory state.
- Automated n8n sync is global ingestion and does not calculate user-specific match scores. Scores are persisted per user through the profile-specific sync path.
- Candidate search uses Supabase queries for discoverable job seekers, location/keyword filters, then case-insensitive in-memory skill filtering and deterministic matching scores. It does not use AI per search.
- Shortlisting a candidate creates an employer/candidate record and sends a notification for a new shortlist. Repeating an existing shortlist is constrained by the unique relationship.
- Notifications support marking one read or unread, marking all read, and deletion. Realtime subscriptions update the web notification UI.
- The backend uses a service-role database client. Authorization correctness depends on the API's explicit owner, role, and resource checks in addition to database RLS.

## Resume / Portfolio Highlights

- Built a live two-sided job marketplace using Next.js, NestJS, Supabase, and TypeScript, deployed on Vercel and AWS EC2.
- Integrated six external job sources with normalized opportunity storage, per-source controls, and scheduled n8n sync.
- Implemented profile-aware rule-based job ranking with bounded AI reranking, cached results, cooldown, and deterministic fallback behavior.
- Delivered employer workflows for job posting, candidate discovery, and shortlisting, plus role-based dashboards, notifications, and admin controls.

Live portfolio links: [OutSauce frontend](https://outsauce.vercel.app) · [API health check](https://3.106.201.185.nip.io/api/health) · [GitHub repository](https://github.com/Ramsha-Anwar/outsauce).
