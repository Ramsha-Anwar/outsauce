# OutSauce Project Knowledge

Repository-grounded architecture and feature notes for contributors. This describes the current implementation snapshot; source code, migrations, and tests are authoritative when details change.

## Product summary

OutSauce is a two-sided AI-assisted job marketplace. Job seekers maintain profiles, upload and parse PDF CVs, discover and save matched opportunities, and receive notifications. Employers maintain company profiles, post and manage roles, search discoverable candidate profiles, and shortlist candidates. Admins manage users and listings, configure source sync, and inspect ranking quality.

## Monorepo map

| Path | Responsibility |
| --- | --- |
| `apps/web` | Next.js App Router UI, Supabase SSR/browser auth, dashboard and admin routes. |
| `apps/api` | NestJS REST API, validation, feature services, external source adapters, and privileged Supabase access. |
| `packages/shared` | Shared types, schemas, source metadata, ranking contracts. |
| `supabase/migrations` | Append-only SQL schema, policies, indexes, and functions. |
| `docs` | Architecture, deployment, and feature/design notes. |
| `eval` | Ranking evaluation fixtures and scripts. |

The workspace is managed by pnpm and Turborepo. Web defaults to port 3000; API defaults to 3001 with global `/api` prefix.

## Current feature modules

### Roles and onboarding

`profiles.user_type` distinguishes `job_seeker` and `employer`; `profiles.is_admin` is an independent boolean authorization flag. Onboarding renders seeker expertise/CV steps or employer company details. Employer profile settings use company name, website, industry, size, description, and location. Do not use an `admin` enum value for administrators.

### Job seeker marketplace

- Six external adapters: `himalayas`, `skillzdunya`, `remotive`, `jobicy`, `remoteok`, `arbeitnow`.
- `opportunities` is the unified external and employer-posted listing store.
- `/opportunities` uses the ranked opportunities endpoint and presents match scores/reasons and saved state.
- Users can save and unsave jobs through the opportunities API.
- CV upload is PDF-only, stored in Supabase Storage, and parsed through the CV API; users review results before profile edits are saved.

### Employer workflows

- Employer dashboard stats are role-specific.
- Employers post jobs with a manual description or PDF text extraction; current posting persists extracted text in the job description.
- `/employer/my-jobs` lists and manages the signed-in employer’s postings. `/employer/search` searches discoverable job seekers by text, skill, and location.
- Candidate search uses database results and deterministic scoring, not an AI call per search. Candidate experience and education fall back to parsing matching sections in `resume_text` if structured extraction arrays are empty.
- `employer_shortlists` stores employer/candidate pairs with a uniqueness constraint; a successful new shortlist sends the candidate a notification.

### Admin marketplace tools

- `/admin` overview reports users, jobs, and applications.
- `/admin/users` supports account and role/admin management.
- `/admin/jobs` lists external and employer-posted jobs and provides admin deletion.
- `/admin/quality` shows AI-versus-rule ranking evaluation information.
- `/admin/settings` stores external source flags and `maxJobsPerSync` in `admin_platform_settings`. Disabled sources are skipped before adapter requests. The migration seeds all six sources enabled and the limit at 20.
- Admin UI and API access use `profiles.is_admin === true` / `AdminGuard`; admin identity is separate from `user_type`.

### Dashboard and notifications

The dashboard stats API returns job seeker, employer, or admin shapes based on profile role/admin status. Notifications are stored in `notifications`, queried via the API, and observed by the web app through Supabase Realtime postgres-change subscriptions. Current triggers include welcome notification creation, candidate profile views, employer shortlist events, and admin alerts for new employer job posts. Allowed notification kinds are constrained by `NotificationsService`.

## Request and data flow

```mermaid
flowchart LR
  U[Job seeker / Employer / Admin] --> W[Next.js on Vercel or local]
  W -->|Supabase Auth session / Bearer token| A[NestJS API on AWS or local]
  W <-->|SSR auth / Realtime| S[Supabase Auth + PostgreSQL + Storage]
  A -->|service-role client with explicit ownership checks| S
  A --> X[Six job-source adapters]
  A --> R[Rule-based ranking]
  R -->|top 20 candidates when configured| AI[Gemini / OpenRouter]
```

Web API requests attach a Supabase access token. `SupabaseAuthGuard` validates it; admin and employer services add resource-specific authorization. API services frequently use a service-role Supabase client, which bypasses RLS, so every user-scoped operation must maintain explicit owner/user filters.

## Live deployment

- Frontend: [https://outsauce.vercel.app](https://outsauce.vercel.app), hosted on Vercel.
- Backend API: [https://3.106.201.185.nip.io](https://3.106.201.185.nip.io), running as a Dockerized NestJS service on AWS EC2 behind Nginx with HTTPS via nip.io.
- Health check: [https://3.106.201.185.nip.io/api/health](https://3.106.201.185.nip.io/api/health).
- Authentication: Google OAuth is configured through Supabase Auth.
- Scheduled ingestion: an n8n workflow is connected and active for automatic job synchronization. It calls the protected `POST /api/opportunities/sync-all` endpoint using the `x-api-key` header and the API's `N8N_SYNC_SECRET`.

See [Deployment](DEPLOYMENT.md) for configuration and operational notes. Never store deployment secrets in this document or in source control.

## Ranking and AI fallback

1. The rule-based ranker scores profile/job attributes and supplies a deterministic baseline.
2. The opportunity flow bounds AI reranking to at most 20 candidates. `AiRankerService` processes provider requests in batches of five, with a one-second inter-batch delay and ten-minute result cache.
3. Providers are attempted in the configured fallback chain (OpenRouter primary, Gemini, then OpenRouter secondary in the ranker implementation).
4. If all providers fail, a five-minute in-memory cooldown is set and the baseline remains usable. Missing, malformed, incomplete, or unusable AI output falls back to baseline scores for unmatched results.
5. Candidate search is database-backed with rule-based match scores and reasons; it does not call the AI ranker.

CV parsing is a separate flow through `AiService`; it uses schema validation and provider fallbacks. Do not conflate CV parsing with opportunity ranking.

## Main database tables

| Table | Purpose |
| --- | --- |
| `profiles` | Account/profile fields, role, visibility, onboarding, company fields, and admin flag. |
| `opportunities` | Normalized external jobs and employer posts (`job_type`, `employer_id`, status, provenance). |
| `match_scores` | Per-user/opportunity score, reasons, method, model, and timestamp. |
| `saved_opportunities` | User-owned saved jobs. |
| `cv_uploads` | CV storage metadata and parsed JSON. |
| `notifications` | System notifications and read state. |
| `employer_shortlists` | Unique employer/candidate shortlist relationships. |
| `admin_platform_settings` | Singleton JSON settings for source enablement and sync limits. |
| `applications` | Application records counted by dashboard stats (confirm schema through current database/migrations when changing it). |

Legacy tables for scrapes, leads, network/messaging, subscriptions, usage, and generic AI history remain in migration history. They are not the primary marketplace job feed. The disconnected scrape/lead UI and lead export API have been retired from the application; migration history remains intact for existing databases. Billing/plan schema and the duplicate `user_profiles` store remain pending separate dependency and data-migration review.

## Key API surfaces

All routes are prefixed with `/api`.

| Route | Function |
| --- | --- |
| `GET /api/dashboard/stats` | Role-aware dashboard statistics. |
| `GET /api/opportunities/ranked` | Ranked, paginated opportunity feed. |
| `POST /api/opportunities/sync` | Sync one source. |
| `GET /api/opportunities/saved`, `POST/DELETE /api/opportunities/:id/save` | User saved jobs. |
| `GET/POST /api/employers/jobs`, `PATCH/DELETE /api/employers/jobs/:id` | Employer job CRUD/lifecycle. |
| `GET /api/employers/search-candidates`, `GET /api/employers/candidates/:id` | Candidate discovery and detail. |
| `POST /api/employers/candidates/:id/shortlist` | Shortlist a discoverable candidate. |
| `POST /api/cv/upload`, `POST /api/cv/parse`, `GET /api/cv/uploads` | CV processing. |
| `GET /api/admin/analytics`, `GET/DELETE /api/admin/jobs` | Admin marketplace overview and job moderation. |
| `GET/POST /api/admin/settings`, `GET /api/admin/quality-stats` | Admin platform settings and ranking quality. |
| `GET/PATCH/DELETE /api/notifications/*` | Notification listing and read/delete actions. |

## Migrations and operating commands

Migrations are chronological and append-only in `supabase/migrations`. Use `supabase db reset` for local setup or the repository migrator (`DATABASE_URL=... pnpm migrate`) for a hosted database. See [MIGRATIONS.md](MIGRATIONS.md).

```bash
corepack enable
pnpm install
supabase start
supabase db reset
pnpm dev
```

For feature-specific scripts and deployment notes, see [Web app guide](WEB_APP.md), [API guide](API.md), and [Deployment](DEPLOYMENT.md).

## Documentation caveats

- `.env.example` is a template, not proof every code-consumed variable is listed. Compare it with deployment secrets and `process.env` reads.
- The live deployment URLs above are the current project deployment details; credentials and provider-side settings remain outside the repository.
- Profile data still has a separate legacy `user_profiles` store used by `/api/profile`; migration to `profiles` needs a compatibility/backfill plan before any schema cleanup.
- The API's service-role Supabase client bypasses RLS. Verify owner/role predicates for user-scoped operations and test cross-account denial before release.
- The legacy n8n results callback is intentionally disabled; scheduled job sync uses the protected opportunities sync endpoint.
- Complete cloud end-to-end, dependency, secret/configuration, and data-access reviews before describing the deployment as release-ready.
