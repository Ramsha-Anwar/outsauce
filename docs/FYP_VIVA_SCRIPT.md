# Outsauce FYP Viva and Demonstration Script

**Project:** Outsauce — Two-Sided AI Marketplace  
**Updated:** 14 December 2026. This guide reflects the current repository features. It does not certify that cloud services or production deployment have been verified; confirm those separately before a live presentation.

## 1. Project pitch

Outsauce brings job seekers and employers into one marketplace, with an Admin panel for platform operations. For job seekers, it aggregates opportunities from six job sources, combines them with direct employer posts, and ranks the resulting feed against profile evidence. A seeker can review match reasons, upload a PDF CV for structured extraction, review the extracted profile details, and save opportunities. Employers can publish and manage jobs, search profiles whose owners have made them discoverable, and shortlist candidates. Admins can manage users and jobs, control source-sync settings, and review ranking quality metrics.

The research contribution is a measured comparison between a transparent rule-based ranking baseline and AI-assisted ranking. In the current evaluation, AI achieved higher label agreement and Spearman rank correlation; the rule-based baseline achieved higher NDCG@10. The results support a hybrid design rather than a claim that AI wins every metric.

## 2. Technical deep dive

### Architecture and user flows

```text
Job seeker → Next.js → authenticated NestJS API → Supabase Postgres/Storage
    ├─ CV upload → PDF text extraction → inference-only AI extraction → validated JSON → user review
    └─ ranked opportunities → rule-based baseline → AI reranking of up to 20 candidates → reasons/score → save

Employer → Next.js employer workspace → role-guarded NestJS API
    ├─ post/edit/soft-close own opportunities
    └─ search discoverable candidates → privacy-checked details

Six source adapters ────────────────────────────────┘
```

The external and employer-posted jobs share the `opportunities` table and ranked feed. The feed filters unavailable listings, maps both job types to the ranking input, and identifies direct posts in the UI. Employer contact email is omitted from public list/ranking responses.

### AI fallback and cost boundary

CV parsing uses the separate `AiService`: Groq → Gemini → OpenRouter. It accepts a prompt and returns generated text; it does not call the legacy AI-tools service or write usage/billing records. CV output is validated against a Zod schema before it is stored or shown for review.

Opportunity ranking uses a deterministic rule-based score first, then sends at most the top 20 candidates to the `AiRankerService`. If AI ranking fails or returns no usable score for an item, the API uses the baseline score. These are separate services and provider paths; the CV provider order should not be presented as the ranking provider order. Provider free-tier availability and usage caps must be confirmed for the actual deployment before the demo; the design target is $0 out-of-pocket.

### Database security and RLS

Supabase Auth identifies users. NestJS guards validate bearer tokens; employer routes also check employer role. The `cv_uploads` and `saved_opportunities` tables enable RLS and user ownership policies. The API uses a service-role client for selected mutations, so each service must independently verify ownership before reading or mutating a user's record. Employer job creation derives the employer ID from the validated user, and update/delete operations are owner-scoped. Candidate search is restricted to discoverable profiles, with detail contact data gated by discoverability.

### Unified ranking and evaluation

Six source adapters normalize listings into opportunities. Employer posts use the same opportunity contract. Ranking applies the deterministic baseline, reranks at most 20 candidates with AI, and returns a 0–100 match score with reasons. If AI is unavailable, baseline scores preserve feed availability. The system does not claim that AI is superior on every ranking metric.

Evaluation used a 500-job dataset with manual labels and a 75-item test split:

| Metric | AI | Rule-based |
|---|---:|---:|
| Label Agreement | 96.0% | 93.3% |
| Spearman Rank | 0.594 | 0.456 |
| NDCG@10 | 0.809 | 0.898 |

Sparse job descriptions are a limitation and help explain why the rule-based method had higher NDCG@10 in this test. These figures describe the current dataset and split; they are not a guarantee of general performance.

## 3. Product differentiation

Present these as Outsauce's design goals and implemented focus, not as a claim that it outperforms every large job platform:

- **Hyper-local and global discovery:** six integrated sources include both regionally relevant and international listings, alongside direct employer opportunities.
- **Transparent matching:** the interface shows a match score and reasons so users can inspect why a result ranked well.
- **Resilient low-cost inference:** a deterministic baseline remains available when a free-tier AI provider is unavailable; calls are bounded for ranking.
- **Two-sided workflow:** job seekers discover/save opportunities while employers post jobs and search discoverable candidates.

## 4. Suggested demonstration sequence

Use seeded/demo accounts and data approved for the presentation. Do not expose real CVs, private contact details, provider keys, or other users' profiles.

1. **Seeker CV upload:** Sign in as a job seeker, open the dashboard CV upload flow, choose a PDF within the size limit, and start parsing.
2. **Profile review:** Show extracted skills, experience, and education; edit a field and save only after reviewing the values.
3. **Employer job post:** Sign in as an employer, open **Post a Job**, provide the required title, company, description, and contact email or apply URL, then publish. Open **My Jobs** to show the post and lifecycle actions.
4. **Unified feed:** Return to the seeker account and open `/opportunities`. Point out external source labels and the **Direct Post** badge, match score/reasons, and availability state.
5. **Save a job:** Save an opportunity, open `/dashboard/saved`, and show that it remains in the saved list. If the item is inactive/closed, the UI labels it unavailable instead of hiding it.
6. **Employer candidate search (optional):** Show search results and a candidate detail only with a discoverable test profile; confirm contact fields are hidden when the profile is not discoverable.
7. **Admin tools:** Sign in with an admin test account. Show `/admin` overview, filter employer and external jobs in `/admin/jobs`, inspect `/admin/quality`, and review source toggles and sync limits in `/admin/settings`. Use a non-production environment for any settings changes or job deletion.

Before presenting, verify the target environment and run the seeker, employer, and admin flows with test accounts. Include cross-account access checks for private profile details and employer-owned jobs. If cloud checks are incomplete, say clearly that the walkthrough uses local or seeded data.

## 5. Questions and suggested answers

### What happens if the AI provider is down?

Opportunity ranking falls back to the rule-based score, so the feed can still return ranked results. CV parsing is a separate AI task; if all configured providers fail, the parse request returns an unavailable error and the user can retry. AI fallback does not mean the external providers are guaranteed to be continuously available.

### How do you prevent spam or unauthorized employer jobs?

Job creation requires an authenticated employer role, requires a contact email or apply URL, validates content fields, and enforces a database-serialized limit of five posts per employer per UTC day. Employers can edit or soft-close only their own posts. Admin job management exists in the repository; moderation and audit guarantees should be described only after checking the current API and deployed environment.

### How do you protect candidate and seeker data?

The API authenticates users and applies role and ownership checks. Candidate search is limited to discoverable profiles; detail contact information is returned only when discoverability permits it. Public opportunity-list responses omit employer contact email. Verify cross-account access behavior in the target environment before presenting it as tested.

### Why use AI if the rule-based system has higher NDCG@10?

The comparison is mixed: AI has better label agreement and Spearman rank correlation, while the rule-based baseline has better NDCG@10 on this sparse-description test set. Keeping both allows us to retain the stronger baseline behavior when AI adds no reliable value and to use AI where the evaluation shows a benefit.

### Does the project use paid AI services?

The implementation is designed around configured provider free tiers and the project's $0 spend constraint. The CV service tries Groq, Gemini, then OpenRouter; ranking has its own bounded ranker and rule fallback. Free-tier limits can change, so the exact accounts, caps, and no-overage settings must be checked before deployment or a live demonstration.

### Is the system continuously synchronized with job sources?

The repository contains six adapters and a `/api/opportunities/sync-all` endpoint protected by `N8N_SYNC_SECRET`. The actual live schedule and cloud deployment are unverified by this guide. Describe source coverage as bounded to those adapters, not as covering all listings.

### What remains before release?

Before release, verify the seeker, employer, and admin journeys against the intended Supabase environment; confirm the scheduled sync is running; review dependency and secret configuration; and test role, ownership, and privacy boundaries. This guide does not record those checks as complete.

## 6. Limitations to state clearly

- The source set is bounded to six adapters; it does not cover every job board.
- The ranking evaluation uses one manually labeled dataset/test split and has sparse-description limitations.
- The actual n8n deployment/schedule and cloud end-to-end flows require current environment verification.
- Cross-account authorization and privacy checks should be demonstrated before making security claims.
- Semantic retrieval, user-facing RAG, and application tracking/feedback are not part of the currently documented completed scope.

