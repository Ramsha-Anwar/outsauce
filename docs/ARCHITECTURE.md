# OutSauce Architecture

## System overview

```mermaid
flowchart LR
  U[Job seeker / Employer / Admin] --> V[Vercel: Next.js web app]
  V -->|Bearer Supabase access token| A[AWS: NestJS API]
  V <-->|SSR Auth, browser Auth, Realtime| S[Supabase Auth / PostgreSQL / Storage]
  A -->|service-role client; explicit ownership checks| S
  A --> J[Six external job APIs]
  A --> R[Rule-based ranker]
  R -->|bounded reranking: max 20| M[Gemini / OpenRouter]
```

The diagram shows the intended production topology. Local development runs the same web/API/database roles on a workstation with the Supabase CLI. Production hosts/domains are deployment-specific; see [DEPLOYMENT.md](DEPLOYMENT.md).

## Request and identity flow

1. The Next.js app establishes/refreshes Supabase Auth sessions with the Supabase SSR client.
2. Browser API requests use the shared `apiClient`, which attaches `Authorization: Bearer <access_token>` and prefixes API paths with the configured API origin.
3. NestJS applies its global `/api` prefix. `SupabaseAuthGuard` validates the JWT, and `@CurrentUser()` supplies the verified Auth user.
4. Feature controllers validate input and call services. Admin routes use `AdminGuard`, which checks `profiles.is_admin === true`; employer-only operations also verify employer role and resource ownership.
5. Services access PostgreSQL/storage through `SupabaseService`. The service-role client bypasses RLS, so each service must scope reads/writes to the authenticated user or explicitly authorized resource.

Supabase Realtime updates the notification bell/list. Notification records are written by backend triggers such as welcome setup, profile views, shortlists, and new employer job posts.

## Main product flows

### Job discovery and ranking

1. Six adapters fetch external jobs: Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, and Arbeitnow.
2. Adapter results are normalized into `opportunities`, retaining source identity/provenance. Admin platform settings can disable an adapter and set the per-source maximum number of jobs retained.
3. Employer-created listings share the opportunities feed with `job_type = employer_posted` and an owning `employer_id`.
4. The seeker feed uses persisted scores where available and a rule-based score/reason baseline.
5. AI reranking is bounded to at most 20 candidates. `AiRankerService` sends batches of five with a one-second delay. It tries OpenRouter primary, Gemini, then OpenRouter secondary; the in-memory score cache lasts ten minutes.
6. If all providers fail, a five-minute in-memory cooldown prevents repeated failing calls. The service returns no AI scores and callers keep the rule-based baseline. Missing/malformed/partial AI results also fall back to the baseline for unmatched jobs.

Candidate search is separate: it queries discoverable candidate profiles and calculates match scores/reasons deterministically. It does not make a per-search AI call.

### Role-specific areas

- **Job seeker:** role onboarding/profile, CV upload and parse, ranked feed, saved jobs, notifications.
- **Employer:** company profile, manual or PDF-text-assisted job descriptions, job lifecycle, candidate search/details, shortlist actions and notifications.
- **Admin:** marketplace metrics, user controls, job moderation, ranking quality and persistent source/sync settings.

## Database map

| Table | Purpose |
| --- | --- |
| `profiles` | Auth-linked user profile, role, discoverability, employer company data, extracted CV data, and `is_admin`. |
| `opportunities` | Normalized external opportunities and employer posts. |
| `match_scores` | Per-user/opportunity score, reasons, method/model, timestamp. |
| `saved_opportunities` | User-owned saved opportunity links. |
| `cv_uploads` | PDF upload metadata, storage path, parse state, and parsed payload. |
| `applications` | Candidate application records used by employer and admin counts. |
| `employer_shortlists` | Unique `(employer_id, candidate_id)` shortlist relationship. |
| `notifications` | User-facing system notifications and read state. |
| `admin_platform_settings` | Singleton JSONB settings for external source toggles and `maxJobsPerSync`. |

Legacy schema for scrapes, leads, networking/messaging, billing, and usage remains in migration history. It is not the primary marketplace opportunity data path.

## Key modules and routes

| Area | Web route | API surface |
| --- | --- | --- |
| Opportunity feed | `/opportunities` | `/api/opportunities/*` |
| Seeker dashboard/saved | `/dashboard`, `/dashboard/saved` | `/api/dashboard/stats`, saved opportunity routes |
| Employer dashboard/jobs | `/employer`, `/employer/my-jobs`, `/employer/post-job` | `/api/employers/jobs/*`, dashboard stats |
| Candidate discovery | `/employer/search` | `/api/employers/search-candidates`, `/api/employers/candidates/:id`, shortlist POST |
| CV | Profile/onboarding UI | `/api/cv/upload`, `/api/cv/parse`, `/api/cv/uploads` |
| Notifications | Notification bell/list | `/api/notifications/*` plus Supabase Realtime |
| Admin | `/admin/*` | `/api/admin/analytics`, `/jobs`, `/settings`, `/quality-stats`, `/users` |

## Source references

- `apps/web/src/lib/api-client.ts`
- `apps/api/src/main.ts`
- `apps/api/src/common/guards/supabase-auth.guard.ts`
- `apps/api/src/common/guards/admin.guard.ts`
- `apps/api/src/modules/opportunities/opportunities.service.ts`
- `apps/api/src/modules/opportunities/ranking/ai-ranker.service.ts`
- `supabase/migrations/`
