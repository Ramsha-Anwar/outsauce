# Unified Opportunity Model & User Actions

**Project:** Outsauce  
**Status:** Approved design; backend and seeker UI implementation are present. See `PROJECT_KNOWLEDGE.md` and `PROJECT_REFACTOR_PROGRESS.md` for the implementation map and remaining checks. Manual Supabase Cloud E2E is pending.  
**Scope:** Unify external and employer-posted opportunities, employer post lifecycle, and seeker save/unsave actions (PR-08).  
**Cost:** $0; reuse the existing `AiRankerService` and its provider configuration.

## 1. Database Schema Extension

### Current schema facts

`public.opportunities` already contains `apply_url`, `source_key`, `external_id`, `source_url`, `description_excerpt`, `status`, `last_seen_at`, and the normalized job fields. Its uniqueness key is `(source_key, external_id)`. Existing external rows should remain `job_type = 'external'` after the migration.

The current schema does not have a full job description field; `description_excerpt` is intended for short list previews. Add `description` for employer-authored job descriptions. Do not put employer contact details or full descriptions into the internal `raw` payload.

`public.leads` is the existing sales/CRM workflow (scrape results, folders, lead status), not a relation to `opportunities`. `match_scores` is ranking output and does not represent a user's saved state. A dedicated `saved_opportunities` relation is therefore needed for PR-08.

### Proposed opportunity migration

`apply_url` is included defensively with `IF NOT EXISTS`; it already exists in the current migration. Existing records receive the external/default values. The check constraint reconciles the request's conflicting statements that employer email is both required and optional when an apply URL exists: an employer post must provide at least one valid contact channel, either `contact_email` or `apply_url`.

```sql
BEGIN;

DO $$
BEGIN
  CREATE TYPE public.opportunity_job_type AS ENUM ('external', 'employer_posted');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS job_type public.opportunity_job_type
    NOT NULL DEFAULT 'external',
  ADD COLUMN IF NOT EXISTS employer_id uuid
    REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS apply_url text;

ALTER TABLE public.opportunities
  DROP CONSTRAINT IF EXISTS opportunities_job_type_owner_check,
  ADD CONSTRAINT opportunities_job_type_owner_check CHECK (
    (job_type = 'external' AND employer_id IS NULL)
    OR (job_type = 'employer_posted' AND employer_id IS NOT NULL)
  ),
  DROP CONSTRAINT IF EXISTS opportunities_employer_contact_check,
  ADD CONSTRAINT opportunities_employer_contact_check CHECK (
    job_type = 'external'
    OR contact_email IS NOT NULL
    OR apply_url IS NOT NULL
  ),
  DROP CONSTRAINT IF EXISTS opportunities_employer_email_format_check,
  ADD CONSTRAINT opportunities_employer_email_format_check CHECK (
    contact_email IS NULL
    OR contact_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
  ),
  DROP CONSTRAINT IF EXISTS opportunities_employer_apply_url_check,
  ADD CONSTRAINT opportunities_employer_apply_url_check CHECK (
    job_type = 'external'
    OR apply_url IS NULL
    OR apply_url ~* '^https?://'
  ),
  DROP CONSTRAINT IF EXISTS opportunities_description_length_check,
  ADD CONSTRAINT opportunities_description_length_check CHECK (
    description IS NULL OR char_length(description) <= 20000
  ),
  DROP CONSTRAINT IF EXISTS opportunities_source_job_type_check,
  ADD CONSTRAINT opportunities_source_job_type_check CHECK (
    (job_type = 'external' AND source_key <> 'outsauce_direct')
    OR (job_type = 'employer_posted' AND source_key = 'outsauce_direct')
  );

CREATE INDEX IF NOT EXISTS idx_opportunities_active_status_type
  ON public.opportunities (is_active, status, job_type, last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_opportunities_employer_posts
  ON public.opportunities (employer_id, created_at DESC)
  WHERE job_type = 'employer_posted';

ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;

-- Preserve the PR-06 read-only client contract. API routes write through the
-- service role after validating employer role, ownership, fields, and limits.
REVOKE INSERT, UPDATE, DELETE ON public.opportunities FROM anon, authenticated;
COMMIT;
```

The API must still require an authenticated employer, set `employer_id` from the JWT user (never request input), generate the row ID/external ID itself, and whitelist mutable fields. The `ON DELETE CASCADE` foreign key is for account erasure; routine post removal is always soft deletion through `is_active = false`.

### Saved-opportunity migration

```sql
BEGIN;

CREATE TABLE IF NOT EXISTS public.saved_opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  saved_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  CONSTRAINT saved_opportunities_notes_length_check
    CHECK (notes IS NULL OR char_length(notes) <= 2000),
  CONSTRAINT saved_opportunities_user_opportunity_unique
    UNIQUE (user_id, opportunity_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_opportunities_user_saved
  ON public.saved_opportunities (user_id, saved_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_opportunities_opportunity
  ON public.saved_opportunities (opportunity_id);

ALTER TABLE public.saved_opportunities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.saved_opportunities FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.saved_opportunities FROM authenticated;
GRANT SELECT, DELETE ON public.saved_opportunities TO authenticated;
GRANT UPDATE (notes) ON public.saved_opportunities TO authenticated;
GRANT ALL ON public.saved_opportunities TO service_role;

CREATE POLICY "Users read own saved opportunities"
  ON public.saved_opportunities FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Users update own saved opportunity notes"
  ON public.saved_opportunities FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own saved opportunities"
  ON public.saved_opportunities FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Intentionally no authenticated INSERT policy: save writes go through the
-- authenticated API, which uses service role and supplies the JWT user_id.
COMMIT;
```

Because service-role access bypasses RLS, every service-role list/delete/update must include `user_id = authenticatedUser.id`. The API must not accept `user_id` from the request body. Saved rows use `ON DELETE CASCADE` only if an opportunity is permanently purged; normal close/stale handling retains both the opportunity and save relation.

### Rollback strategy

Rollback only after application code is reverted. Dropping `saved_opportunities` permanently removes saved-job state, so export or back up the table first if that state must be retained.

```sql
BEGIN;

DROP POLICY IF EXISTS "Users read own saved opportunities" ON public.saved_opportunities;
DROP POLICY IF EXISTS "Users update own saved opportunity notes" ON public.saved_opportunities;
DROP POLICY IF EXISTS "Users delete own saved opportunities" ON public.saved_opportunities;
DROP TABLE IF EXISTS public.saved_opportunities;

DROP INDEX IF EXISTS public.idx_opportunities_active_status_type;
DROP INDEX IF EXISTS public.idx_opportunities_employer_posts;
ALTER TABLE public.opportunities
  DROP CONSTRAINT IF EXISTS opportunities_job_type_owner_check,
  DROP CONSTRAINT IF EXISTS opportunities_employer_contact_check,
  DROP CONSTRAINT IF EXISTS opportunities_employer_email_format_check,
  DROP CONSTRAINT IF EXISTS opportunities_employer_apply_url_check,
  DROP CONSTRAINT IF EXISTS opportunities_description_length_check,
  DROP CONSTRAINT IF EXISTS opportunities_source_job_type_check,
  DROP COLUMN IF EXISTS job_type,
  DROP COLUMN IF EXISTS employer_id,
  DROP COLUMN IF EXISTS contact_email,
  DROP COLUMN IF EXISTS description,
  DROP COLUMN IF EXISTS is_active;
DROP TYPE IF EXISTS public.opportunity_job_type;

-- Do not drop apply_url: it predates this design/migration.
COMMIT;
```

## 2. Employer Job Posting Contract

### `POST /api/employers/jobs`

**Authentication:** `SupabaseAuthGuard`; the authenticated user's `profiles.user_type` must equal `employer`. Apply a per-employer limit of **5 new posts per UTC day**. Enforce the limit atomically (for example, in a Postgres function using a per-user transaction advisory lock plus a same-day count) so concurrent requests cannot exceed it. This needs no paid rate-limiting service or new table.

**Input:** accept either a raw `description` (job-description text) or structured normalized fields. Both forms must supply `title`, `company_name`, and the normalized description or structured job details. The raw text is stored in `description`; no AI extraction or new AI service is required to create a post.

Example:

```json
{
  "title": "Senior React Engineer",
  "company_name": "Example Labs",
  "description": "Role responsibilities, requirements, and benefits...",
  "location": "Lahore, Pakistan",
  "work_mode": "hybrid",
  "employment_type": "full_time",
  "categories": ["Engineering", "React"],
  "contact_email": "hiring@example.com",
  "apply_url": "https://example.com/jobs/react-engineer"
}
```

**Validation:**

- Require a non-empty title and company name; cap title/company at 255 characters.
- Require a description or structured job details; full description maximum is 20,000 characters.
- Require at least one valid contact method: a syntactically valid `contact_email` or an absolute HTTP(S) `apply_url`. Either can be omitted if the other is valid. If both are supplied, validate both.
- Validate work mode, employment type, status inputs, salary bounds, and category lengths against the existing normalized model. Do not accept client values for `id`, `source_key`, `external_id`, `job_type`, `employer_id`, timestamps, `status`, or `is_active`.

**Persistence:** create the UUID `id`; set `external_id` to a generated stable UUID; set `source_key = 'outsauce_direct'`, `job_type = 'employer_posted'`, `employer_id = authenticated user ID`, `status = 'open'`, `is_active = true`, and `last_seen_at = now()`. Set `raw` to a minimal non-PII provenance object such as `{ "submitted_by": "employer", "schema_version": 1 }`. `source_url` should be the canonical Outsauce detail URL built from the configured public web origin; `apply_url` remains the external application destination.

**Response:** return the created public-safe opportunity representation; do not include `contact_email` in the create response unless the owner-only management route is being used.

### Post management and lifecycle

- `GET /api/employers/jobs`: list only the authenticated employer's posts, including inactive/stale state for management.
- `PATCH /api/employers/jobs/:id`: update only an owned employer post. On a valid edit/renewal, set `last_seen_at = now()` and status back to `open`; ownership cannot be reassigned by request fields.
- `DELETE /api/employers/jobs/:id`: **soft delete** only: set `is_active = false`, `status = 'closed'`, and `updated_at = now()`. Return 204. Do not delete the database row or its saved-opportunity relationships.
- A daily maintenance task marks active employer posts stale when `last_seen_at < now() - interval '30 days'` and status is not already `closed`. Stale posts remain stored and visible with a stale badge; they are not represented as current/open in the UI. Use the existing durable worker when available, otherwise a no-cost scheduled database/API task. Renewal resets the freshness timestamp.
- External ingestion upserts remain scoped to external `source_key` values. They must never overwrite `job_type`, `employer_id`, employer contact fields, or direct-post lifecycle fields.

## 3. Job Seeker Actions (PR-08)

### API contracts

All routes require `SupabaseAuthGuard`; user identity comes from `@CurrentUser()`. Enforce seeker access if the product role model requires saves only for `job_seeker` accounts.

| Endpoint | Behavior |
|---|---|
| `POST /api/opportunities/:id/save` | Insert `(user_id, opportunity_id)` using authenticated user ID. Idempotent on the unique key; return 201 on new save and 200 (or 204) if already saved. Reject unknown or permanently unavailable opportunity IDs. |
| `DELETE /api/opportunities/:id/save` | Delete only the authenticated user's relation. Return 204; repeating the request remains harmless. This never deletes/closes the opportunity. |
| `GET /api/opportunities/saved?page=1&page_size=20` | Return the user's saved opportunities, ordered by `saved_at DESC`, with pagination/count. Include inactive/closed state so saved items are not silently lost; label those records in the UI. |

Register the static `GET /saved` route before the dynamic `GET /:id` route so `saved` is not treated as an opportunity UUID.

List response:

```json
{
  "items": [{ "saved_at": "2026-12-02T12:00:00Z", "notes": null, "opportunity": { "id": "...", "title": "...", "job_type": "external", "status": "open", "is_active": true } }],
  "totalCount": 1,
  "page": 1,
  "pageSize": 20
}
```

Use `INSERT ... ON CONFLICT (user_id, opportunity_id) DO NOTHING` for idempotency. The API service-role insert must use the authenticated ID, never a body-provided owner. Service-role list/delete queries must explicitly filter by that same ID. The API may optionally validate that an opportunity is active before saving; if so, keep the save relation when it later becomes stale or closed.

### Row-level security

RLS is enabled on `saved_opportunities`. Authenticated users can select, update notes on, and delete only rows where `user_id = auth.uid()`. Authenticated direct inserts are revoked; only the service-role-backed API inserts. As service role bypasses RLS, explicit owner predicates in every handler are mandatory. Anonymous access is revoked.

## 4. Unified Search & Ranking Logic

1. **Filter in SQL first:** `is_active = true AND status <> 'closed'`; optional source, job type, location, remote-region, category, and text filters. No source-specific branch is needed for the base feed. Employer posts with `status = 'stale'` may be returned only as clearly labeled stale results; application UI must not imply they are open.
2. **Normalize both kinds:** map external rows and employer rows to the existing `NormalizedOpportunity` shape. External rows keep adapter provenance. Direct posts use `sourceKey = 'outsauce_direct'`, their generated external ID, employer company/title/description, and existing normalized fields. `description` supplies detail content; `description_excerpt` supplies a bounded list preview.
3. **Keep ranking identity collision-free:** `(source_key, external_id)` is the persisted unique identity, while the current `AiRankerService` correlates scores by `externalId` alone. The integration must pass a stable rank key derived from the opportunity UUID (or extend the ranking input to use the UUID) and map scores back to the database row. Do not use an unqualified external ID across sources.
4. **Reuse ranking:** use the existing `RuleBasedRankerService` baseline and `AiRankerService` AI reranker for the mixed normalized list. Compute baseline scores for candidates, send only the top 20 baseline candidates to AI per request, keep baseline scores when AI returns no score/fails, then sort by final score. No provider/service or API key is added.
5. **Bound retrieval and pagination:** apply database filters and count before ranking. For the initial dataset, rank a bounded candidate window, with a stable database order and a documented `rankedCandidateCount`; paginate the ranked window after scoring. If filtered result volumes exceed the bound, fetch the next stable window on later pages and rank that window rather than returning an unbounded AI prompt. Preserve an accurate filtered `totalCount` and indicate when more results remain.
6. **Public response shaping:** list/search responses omit `contact_email` and internal `raw`. Detail can expose `contact_email` only after authentication and only for an active/discoverable posting according to the product's access rule. The employer owner management response may include their own contact email.
7. **UI differentiation:** use a `job_type` badge: **Direct Post** for `employer_posted`; for `external`, display the source (`Himalayas`, `RemoteOK`, etc.). Retain status/freshness badges and apply links. Save/unsave works for either type; the save relationship has no source condition.

The current `AiRankerService` expects normalized jobs and produces a `matchScore` with score/reasons; this design feeds it a mixed list rather than building a second ranking pipeline. Existing free-tier provider batching remains authoritative. The top-20 cap bounds new ranking calls; rule-based scores cover remaining results and all provider-failure cases.

## 5. Security & Privacy

- **Contact email:** never include `contact_email` in feed/search projections, ranking prompts, or logs. Detail responses reveal it only to authenticated users under the selected detail/application policy; employer management routes can return the owner's own value. Prefer an application handoff that does not reveal the email if one is added later.
- **Employer ownership:** derive `employer_id` from the JWT. Every owner read/update/soft-delete filters by `id` and `employer_id`; do not trust an owner ID in the body. No hard-delete route exists.
- **Discoverability:** employer-posted opportunities are publicly searchable according to opportunity visibility; seeker profile discoverability is separate. Saved-opportunity RLS and API owner filters use `auth.uid()`/authenticated ID.
- **RLS and service role:** retain authenticated read-only access for opportunities and revoke direct client writes; all employer mutations go through authenticated API handlers with ownership checks. Saved-opportunity RLS scopes user access to `auth.uid()`, and save insertion remains service-role-only. NestJS service-role code must independently enforce employer ownership and saved-row ownership because RLS is bypassed.
- **Spam/rate abuse:** cap employers at five new posts per UTC day with an atomic per-user check. Validate request body size/description limits and normalize email/URL before insert.
- **AI minimization:** send only job-relevant, public job fields to ranking; never send `contact_email`, raw payloads, auth identifiers, or user-private saved notes.
- **Lifecycle integrity:** external upserts cannot reactivate or mutate employer posts; ordinary removal sets `is_active = false`, preserving saved references and audit history.

## 6. FYP Viva Story Update

> “Outsauce unifies external aggregations with direct employer postings in a single AI-ranked feed. Job seekers can save or unsave any opportunity regardless of source. Employers control the lifecycle of their posts, while contact validation, ownership checks, discoverability rules, and soft deletion help maintain platform integrity.”

## Implementation decisions to carry into PRs

- `apply_url` already exists; retain it rather than creating a duplicate.
- Add `description` because an excerpt cannot hold the employer's full job description.
- Resolve the conflicting email requirement in favor of the explicit API contract: valid `contact_email` **or** valid `apply_url` is required for employer posts. If product policy requires email specifically, tighten the database check and request contract together before implementation.
- Use a new `saved_opportunities` relation; `leads` and `match_scores` have different existing responsibilities.
- Keep stale employer posts in storage and show their status; soft deletion is reserved for explicit employer close/delete.
- Work through migrations in order, and roll back code before schema. The rollback SQL above is destructive to saved-job state and must be preceded by a backup when needed.
