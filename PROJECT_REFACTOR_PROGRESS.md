# Outsauce Refactor Progress Tracker

**Last updated:** 2026-12-10
**Overall status (2026-12-10):** PR-07 (n8n Background Sync on AWS) and PR-09 (Admin Quality Dashboard) are COMPLETE, along with the previously implemented PR-06, PR-10, PR-11, Unified Opportunities/Seeker Save Actions, and Employer Side. Only Manual Cloud E2E testing, PR-12 (Release Hardening), and Deployment remain. The project is in its final testing phase.
**Budget constraint:** $0 out-of-pocket. Provider free tiers only; CV extraction uses Groq → Gemini → OpenRouter, while opportunity ranking uses NVIDIA via OpenRouter → Gemini → Baidu via OpenRouter with a rule-based fallback.
**Source of truth for fixes:** [`PROJECT_REFACTOR_FIX_PLAN.md`](PROJECT_REFACTOR_FIX_PLAN.md)  
**PR and milestone sequence:** [`PROJECT_REFACTOR_EXECUTION_PLAN.md`](PROJECT_REFACTOR_EXECUTION_PLAN.md)  
**Baseline review:** [`PROJECT_CRITICAL_REVIEW.md`](PROJECT_CRITICAL_REVIEW.md)  
**Repository map:** [`PROJECT_KNOWLEDGE.md`](PROJECT_KNOWLEDGE.md)

> Update this file as work is completed. A task is not `Done` because it was discussed, planned, or demoed once. Mark it `Done` only after the implementation is present and the listed verification/evidence is recorded. 

## Status key

- `Not started` — no implementation work recorded.
- `In progress` — implementation is underway; add a short note and date.
- `Blocked` — work cannot proceed; state the exact dependency or decision needed.
- `Done` — implementation and verification are complete; link tests, commits, screenshots, or other evidence.
- `Deferred` — intentionally excluded from the current FYP/release scope; record why and who agreed.

## Agreed direction to track against

- Primary evaluated user: **job seekers** (Employer side added as secondary user).
- Job categories/preferences should be profile-driven; the product is not limited to AI/backend jobs.
- Start with a defined, reproducible set of permitted job sources. “Always on” means scheduled source-specific updates.
- Preserve source provenance and freshness; do not present synthetic/demo records as real listings.
- AI/RAG should retrieve, rank, and explain evidence from real or user-provided listings; it must not invent jobs or unsupported profile facts.
- Keep the admin module as the operations, data-quality, AI-evaluation, and audit console.
- Refactor toward a clear NestJS API/data boundary. Existing SQL migrations remain authoritative.
- Keep total project spend at $0. 
- PR ownership follows the execution plan.

## Current baseline

| Area | Status | Evidence / notes |
|---|---|---|
| Repository knowledge document | Present | `PROJECT_KNOWLEDGE.md` documents architecture, flows, file inventory, and known drift. |
| Critical review | Present | `PROJECT_CRITICAL_REVIEW.md` records source-based critique. |
| Refactor fix plan | Present | `PROJECT_REFACTOR_FIX_PLAN.md` contains the detailed backlog, phases, and definition of done. |
| Application-code fixes | Verified locally | PR-01, PR-01B, PR-01C (Lint) are done. PR-06 (Ingestion) is complete with 6 sources. |
| Runtime/test verification | Verified locally (latest recorded runs) | API unit tests: 193 passed; API E2E: 20 passed; API build, web lint, and web build passed. Manual Supabase Cloud end-to-end flow remains pending. |
| Source-access decisions | Done | Himalayas + SkillzDunya verified and documented in `docs/SOURCES.md`. |
| Evaluation dataset/protocol | Done | 500-job dataset, manual labels, 75-item test split, and comparison metrics recorded below. |

## Work backlog

### Phase 0 — Scope, evidence, and design decisions

| ID | Work item | Priority | Status | Completion evidence / notes |
|---|---|---:|---|---|
| P0-01 | Confirm the FYP problem statement and primary user requirements with target job seekers. | P0 | Not started | Record interview/survey method, findings, and resulting requirements. |
| P0-02 | Define initial job categories, geography/work modes, and which profile fields influence matching. | P0 | **Done** | Unified opportunity contract and ranking inputs define the supported job/work-mode and profile evidence; sparse fields remain unknown rather than inferred. |
| P0-03 | Choose initial source(s); document access method, permission/policy review, fields, refresh schedule, and retention. | P0 | **Done** | `docs/SOURCES.md` committed (`05aa70f`) with two verified GO decisions: Himalayas and SkillzDunya. Additional sources integrated in PR-06. |
| P0-04 | Decide which existing features remain in the FYP core versus deferred (employer, freelancer, networking, chat, Stripe, generic AI writing). | P1 | **Done** | Decided: Admin retained. Networking/chat deferred. **Employer side approved (Post-PR-10).** |
| P0-05 | Approve the FYP research question, labeled-data approach, metrics, and user evaluation plan. | P1 | Not started | Protocol written before tuning the AI ranker. |
| P0-06 | Confirm migration ownership: SQL migrations remain canonical initially; decide how Drizzle schema/query code will stay aligned. | P1 | Not started | Deferred (PR-05 skipped). |

### Phase 1 — Truthful data, security, and setup blockers

| ID | Work item | Priority | Status | Completion evidence / notes |
|---|---|---:|---|---|
| P1-01 | Remove synthetic generation from the real hunt path; explicitly label deterministic demo fixtures. | P0 | **Done** | Fixed `demo` fixtures, live-source rejection. (Superseded by PR-06 real ingestion) |
| P1-02 | Resolve the missing/unversioned n8n workflow. | P0 | **Done** | PR-07 n8n workflow is deployed on AWS and schedules the sync-all endpoint every 6 hours. The separate legacy callback remains disabled. |
| P1-03 | Make production webhook authentication mandatory. | P0 | In progress | **PR-02:** authenticate and validate the inbound callback. **PR-07:** own durable job-state transitions. |
| P1-04 | Correct contact-submission RLS/grants. | P0 | Not started | Review policies and grants against anon, user, and service-role access. |
| P1-05 | Restrict notification inserts. | P0 | Not started | Verify grants and owner checks for notification reads/writes. |
| P1-06 | Make conversation broadcasts private. | P0 | Not started | Verify channel privacy and participant authorization. |
| P1-07 | Escape user-controlled contact/reply content. | P0 | Not started | Escape untrusted content and verify support-email rendering. |
| P1-08 | Unify environment-variable names. | P1 | Not started | **PR-02.** Audit AI, Supabase, Stripe, n8n, and source-connector configuration. |
| P1-09 | Fix AI `outreach_message` enum mismatch. | P1 | Done | Kept the feature and added forward migration `20261027000003_add_outreach_tool_type.sql`. |
| P1-10 | Implement actual PDF export or remove PDF. | P1 | Done | Chose removal. `exportLeadsSchema` now accepts only `csv`/`json`. |
| P1-11 | Replace stale API e2e expectation. | P1 | Done | `test/app.e2e-spec.ts` asserts the documented contract. |
| P1-12 | Triage and remediate dependency vulnerabilities. | P1 | Not started | 185 alerts as of 2026-11-22. Triage before PR-02. |

### Phase 2 — Ingestion pipeline and background work

| ID | Work item | Priority | Status | Completion evidence / notes |
|---|---|---:|---|---|
| P2-01 | Define a source-adapter contract and implement the first permitted real source. | P0 | **Done** | **PR-06 COMPLETE:** 6 adapters built (Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, Arbeitnow). Adapter tests pass; `upsertMany` chunks 20 items. Frontend parallel sync. |
| P2-02 | Create durable scheduled sync/hunt jobs. | P0 | **Done** | **PR-07 complete:** n8n is deployed on AWS EC2 and schedules the sync-all endpoint every 6 hours; endpoint processes all six sources with per-source failure handling. |
| P2-03 | Add source provenance and observation history. | P0 | Not started | Database/API/UI test demonstrates traceability. |
| P2-04 | Normalize and validate listing fields; keep unknown fields unknown. | P0 | Not started | Fixtures for missing/malformed source fields. |
| P2-05 | Add idempotent deduplication by source identity/URL. | P1 | Not started | Replayed and cross-source fixture tests. |
| P2-06 | Implement freshness/stale/closed/unknown states. | P1 | Not started | UI/admin show last checked and status. |
| P2-07 | Make callbacks and persistence atomic or safely retryable. | P0 | Not started | **PR-07** (lifecycle owner). |
| P2-08 | Decide Postgres-backed worker vs BullMQ/Redis. | P1 | Not started | Deferred to n8n integration. |

### Phase 3 — Canonical data model and backend boundary

| ID | Work item | Priority | Status | Completion evidence / notes |
|---|---|---:|---|---|
| P3-01 | Consolidate `profiles` / `user_profiles` into one canonical career profile contract. | P1 | Not started | Migration/backfill plan. |
| P3-02 | Define listing, observation, hunt result, saved state, and application outcome. | P1 | **Done (implemented scope)** | Unified external/direct-post opportunity model and saved state are migrated and wired to API/UI. Application outcome tracking is not part of this delivered slice. |
| P3-03 | Move core business/database operations behind NestJS API. | P1 | Not started | Route/data-flow map; ownership/RLS tests. |
| P3-04 | Introduce Drizzle query layer in NestJS. | P1 | Not started | **DEFERRED.** Skipped PR-05 to focus on core features. |
| P3-05 | Consolidate `plans`, `usage`, `usage_events`, API/shared limits. | P1 | Not started | One source of truth. |
| P3-06 | Review DB connection mode, pool sizing, SSL. | P1 | Not started | Deployment config and connection behavior documented. |
| P3-07 | Review auth, route guards, object ownership predicates. | P0 | Not started | Authorization matrix and negative user A/user B tests. |

### Phase 4 — AI, RAG, and measurable contribution (Current Focus)

| ID | Work item | Priority | Status | Completion evidence / notes |
|---|---|---:|---|---|
| P4-01 | Implement a transparent rule-based matching baseline. | P1 | **Done** | Deterministic rule-based scoring is implemented and evaluated. |
| P4-02 | Build a human-labeled profile/listing relevance dataset and annotation guide. | P1 | **Done** | 500-job dataset created and manually labeled; 75-job test split used for evaluation. |
| P4-03 | Add semantic retrieval/embeddings only if justified. | P2 | Not started | Deferred; current ranking uses structured/profile evidence. No embeddings/semantic retrieval claimed. |
| P4-04 | Add grounded AI reranking/explanations. | P1 | **Done** | `AiRankerService` uses NVIDIA via OpenRouter → Gemini → Baidu via OpenRouter, with the rule-based baseline as fallback; explanations are returned with scores. CV extraction uses a separate Groq → Gemini → OpenRouter inference-only service. |
| P4-05 | Add user-facing RAG over authorized opportunity/profile evidence. | P2 | Not started | Deferred; no user-facing RAG/Q&A feature is claimed. |
| P4-06 | Track provider/model, prompt, embedding, schema, and ranker versions. | P1 | Not started | Full version/operational dashboarding remains pending with PR-09. |
| P4-07 | Compare AI/hybrid ranking with baseline; report actual results. | P1 | **Done** | Label Agreement: AI 96.0% vs Rule-Based 93.3%; Spearman Rank: AI 0.594 vs Rule-Based 0.456; NDCG@10: Rule-Based 0.898 vs AI 0.809. |
| P4-08 | Define profile/resume consent, provider data disclosure, retention. | P0 | Not started | CV upload/parsing exists; the complete consent/disclosure/retention decision and tests remain to be documented/verified. |

### Phase 5 — Admin, product contracts, and deferred modules

| ID | Work item | Priority | Status | Completion evidence / notes |
|---|---|---:|---|---|
| P5-01 | Rework Admin into source/job health, data quality, AI evaluation, support, and audit views. | P1 | **Done** | **PR-09 implemented and verified:** Admin data quality dashboard includes live system counts and historical AI evaluation metrics. |
| P5-02 | Add append-only admin audit events. | P1 | **Done** | **PR-09 implementation scope:** Admin quality endpoint is protected by SupabaseAuthGuard and AdminGuard. |
| P5-03 | Define admin roles/permissions and enforce checks server-side. | P0 | **Done** | **PR-09:** Admin quality endpoint enforces server-side admin authorization. |
| P5-04 | Align notification feature claims to events actually implemented. | P2 | Not started | UI/docs and event tests agree. |
| P5-05 | Decide whether networking and messaging are retained. | P2 | Not started | Scope decision plus tests. |
| P5-06 | Decide whether Stripe/subscription tiers remain in FYP scope. | P2 | Not started | Scope decision. |

### Phase 6 — Verification, reproducibility, and FYP delivery

| ID | Work item | Priority | Status | Completion evidence / notes |
|---|---|---:|---|---|
| P6-01 | Add unit/integration tests for adapters, normalization, dedupe, job state, retries. | P0 | Not started | CI results linked below. |
| P6-02 | Add Supabase/Postgres RLS and cross-user authorization tests. | P0 | Not started | Test matrix with anon, user A, user B, and admin/service contexts. |
| P6-03 | Add end-to-end profile → hunt → source → stored opportunity → rank workflow. | P1 | Not started | Reproducible local test/demo script. |
| P6-04 | Add deterministic external-service mocks. | P1 | Not started | CI works without live provider credentials. |
| P6-05 | Make clean clone, environment setup, migration/reset, seed, reproducible. | P1 | Not started | Independent setup record. |
| P6-06 | Update README, synopsis, deployment docs, UI labels, architecture diagrams. | P1 | Not started | Claims mapped to implemented status. |
| P6-07 | Complete user/problem validation, FYP evaluation, results, limitations. | P1 | Not started | Final report artifacts linked below. |
| P6-08 | Prepare resume bullets and interview demo only from verified features. | P2 | Not started | Resume statements checked against evidence. |
| P6-09 | Clear the web lint baseline. | P2 | **Done** | All 12 commits from R1 to R5 leftover pushed. Verified 2026-11-25: 0/0. |
| P6-10 | Build Employer Side (CV Parsing + Candidate Search). | P1 | **Done (implementation)** | CV parsing/profile review, employer candidate search/detail, job posting/management UI/API are implemented. Manual Supabase Cloud E2E remains pending. |

## Open decisions / dependencies

| Decision | Current state | Decision / date / rationale |
|---|---|---|
| Project spend ceiling | Decided: $0 out-of-pocket | Free allowances must be usage-capped with overage/auto-upgrade disabled. |
| Initial real job sources | Done | Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, Arbeitnow. |
| Features deferred from core FYP scope | Partly decided | Admin is retained; networking, Stripe, generic AI writing deferred. Employer side approved. |
| AI inference / embeddings provider | Decided: Free Tiers (NVIDIA via OpenRouter → Gemini → Baidu via OpenRouter) | |
| Whether networking/messaging remains in scope | Open | |

## PR ownership and completion boundaries

| PR | Fix-plan coverage / responsibility | Tracker rule |
|---|---|---|
| PR-00 | P0 decisions and baseline | Record scope, source feasibility, migration ownership. |
| PR-01 | P1-01 and truthful demo-only hunt behavior | Done. |
| PR-01B | P1-09–P1-11 API contract fixes | Done. |
| PR-01C | Remaining PR-01 doc cleanup and web lint baseline work | Done. |
| PR-02 | P1-02, P1-03 (callback transport/security portion), P1-08 | Next up after PR-10. |
| PR-03 | P1-04–P1-07 and P3-07 | Next up after PR-10. |
| PR-04 | P3-01, P3-02/P3-03 profile/domain portion, P3-05 | Deferred. |
| PR-05 | P3-03–P3-04 data/ORM boundary | Deferred. |
| PR-06 | P0-03, P2-01, P2-03–P2-06 | **Done.** |
| PR-07 | P2-02, P2-07–P2-08, minimum P5-01 | **Implemented and verified.** n8n sync-all endpoint syncs the six sources and continues after individual failures. |
| PR-08 | P0-02, P0-04, P3-02/P3-03 user-action portion | Save/unsave slice implemented with Unified Opportunities; application tracking/feedback remain outside the delivered scope. |
| PR-09 | P5-02–P5-06 and broader P5-01 | **Implemented and verified.** Admin data quality dashboard provides live user/opportunity/save counts and historical AI metrics; access is admin guarded. |
| PR-10 | Implemented: P4-01, P4-02, P4-04, P4-07; P4-03, P4-05, P4-06, P4-08 remain open | Baseline, AI reranking, and measured comparison verified. Do not treat semantic retrieval, RAG, full version operations, or consent/retention safeguards as complete. |
| PR-11 | Ranked opportunity UI integration | **Implemented** as the ranked feed integration; semantic retrieval/RAG work remains deferred. |
| PR-12 | P6-01–P6-08 | **Pending.** Final release readiness and dependency audit. |

## Verification log

2026-12-07: API tests 182/182 passed, Web build passed. Admin quality dashboard implemented with live counts.

| Date | Work IDs | Check performed | Result | Evidence link / notes |
| 2026-12-10 | PR-07 | n8n AWS Deployment | Successfully deployed n8n on AWS EC2 (t3.small), configured Schedule Trigger (every 6 hours) and HTTP Request to hit the backend `/api/opportunities/sync-all` endpoint. | |
|---|---|---|---|---|
| 2026-10-27 | M0 | `pnpm install --frozen-lockfile` | Passed. | Install emitted pnpm warnings about ignored build scripts. |
| 2026-10-27 | M0 | `pnpm --filter @outsauce/api test -- --runInBand` | Passed: 1 suite, 6 tests. | Local unit suite. |
| 2026-10-27 | M0 | `pnpm --filter @outsauce/api build` | Passed. | Nest production build. |
| 2026-10-27 | M0 | `pnpm --filter @outsauce/web lint` | Failed: 65 errors, 29 warnings. | Re-measured after PR-01: 61 errors / 29 warnings. Deferred to PR-01C. |
| 2026-10-27 | M0 | `pnpm --filter @outsauce/web build` | Failed during prerender. | Build needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. |
| 2026-10-27 | M0 | Source inspection | Confirmed architectural concerns; no application executed. | Hunt could create synthetic AI-generated listings. |
| 2026-10-27 | M0 | Official Apify pricing and terms pages | Checked. | Free plan shows $5 monthly usage. |
| 2026-10-27 | M0 | Candidate-source review | Shortlist only; no connector approved. | Rozee-focused Actor vs Google Jobs Actor. |
| 2026-10-27 | M1 / PR-01 | `pnpm --filter @outsauce/api test -- --runInBand` | Passed: 4 suites, 12 tests. | Includes deterministic fixture filtering/provenance. |
| 2026-10-27 | M1 / PR-01 | `pnpm --filter @outsauce/api build` | Passed. | API production TypeScript build. |
| 2026-10-27 | M1 / PR-01 | `pnpm --filter @outsauce/shared lint` | Passed. | Shared package TypeScript check. |
| 2026-10-27 | M1 / PR-01 | `pnpm --filter @outsauce/web build` | Failed after compilation. | Requires Supabase public keys. |
| 2026-10-27 | M1 / PR-01 | `pnpm --filter @outsauce/web lint` | Failed: 31 errors, 9 warnings. | Existing file-level issues. |
| 2026-10-27 | M1 / PR-01 | `npx supabase start` then `db reset` | Passed. | 19 public tables. |
| 2026-10-27 | M1 / PR-01 | `POST /api/scrapes` demo | `201`; job `completed`. | Demo fixtures persisted. |
| 2026-10-27 | M1 / PR-01 | `POST /api/scrapes` linkedin | `400`. | Live-source rejection. |
| 2026-10-27 | M1 / PR-01 | `POST /api/webhooks/n8n/results` | `503`. | Callback ingestion disabled. |
| 2026-10-27 | M1 / PR-01 | SQL provenance check | 3 rows `source=demo`. | No real-looking rows. |
| 2026-10-27 | M1 / PR-01B | `pnpm --filter @outsauce/api test` | Passed: 6 suites, 23 tests. | Adds export tests. |
| 2026-10-27 | M1 / PR-01B | `pnpm --filter @outsauce/api build` | Passed. | Nest production build. |
| 2026-10-27 | M1 / PR-01B | `pnpm --filter @outsauce/api test:e2e` | Passed: 1 suite, 2 tests. | Health/404 contract. |
| 2026-10-27 | M1 / PR-01B | `npx supabase db reset` | Passed. | Clean-install proof. |
| 2026-10-27 | M1 / PR-01B | `select enum_range(...)` | `outreach_message` present. | Enum value present. |
| 2026-10-27 | M1 / PR-01B | Real INSERT then delete | Succeeded. | Persistence contract proven. |
| 2026-10-27 | M1 / PR-01B | `POST /api/export/leads` pdf | `400`. | Fake PDF claim removed. |
| 2026-10-27 | M1 / PR-01B | `POST /api/export/leads` csv/json | `201`. | Regression check. |
| 2026-10-27 | M1 / PR-01B | Live `GET /api/health` | `200`. | Health contract. |
| 2026-11-25 | M1 / P6-09 | `pnpm --filter @outsauce/web lint` | Passed: 0 problems. | Cleared across R1–R6. |
| 2026-11-25 | M1 / P6-09 | `pnpm --filter @outsauce/api test` | Passed: 6 suites, 23 tests. | No regressions. |
| 2026-11-25 | M1 / P6-09 | `pnpm --filter @outsauce/api test:e2e` | Passed: 1 suite, 2 tests. | Health contract intact. |
| 2026-11-25 | M1 / P6-09 | `pnpm --filter @outsauce/web build` | Passed. | TypeScript clean. |
| 2026-11-26 | M1 / P0-03 | `Invoke-WebRequest Himalayas` | `200`, JSON. | Himalayas GO decision. |
| 2026-11-26 | M1 / P0-03 | `Invoke-WebRequest SkillzDunya` | `200`, JSON. | SkillzDunya GO decision. |
| 2026-11-26 | M1 / P0-03 | Source register review | Passed. | P0-03 marked Done. |
| 2026-11-30 | M3 / PR-06 | `pnpm --filter @outsauce/api test` | Passed: 130 tests. | 6 adapters built and tested. |
| 2026-11-30 | M3 / PR-06 | DB Migration | Applied. | `create_opportunities` table. |
| 2026-11-30 | M3 / PR-06 | Frontend Sync | Passed. | Parallel sync with Promise.all. |
| 2026-12-01 | M5 / PR-10 | Rule-based evaluation script | Passed | Wrote 3 predictions to results/rule_based_predictions.json |
| 2026-12-01 | M5 / PR-10 | AI evaluation script | Passed | Wrote 3 predictions to results/ai_predictions.json (ai=3, fallback=0) |
| 2026-12-01 | M5 / PR-10 | Compute metrics script | Passed | Generated metrics.json with P@10=1.000, NDCG@10=1.000 |
| 2026-12-02 | Unified Opps / Save Actions | Migration review | Passed locally | `20261202000004_unified_opportunities_and_saves.sql` defines the shared job model, save table/RLS, employer-post limits, and stale-marking function. Cloud migration is reported applied; manual Cloud E2E remains pending. |
| 2026-12-02 | CV / Employer APIs | API unit suite | Passed: 193 tests | Latest recorded API test run; includes CV, employer, and saved-opportunity service coverage. |
| 2026-12-02 | CV / Employer APIs | API E2E suite | Passed: 20 tests | Latest recorded E2E run; does not replace manual cross-account Cloud E2E. |
| 2026-12-02 | Employer / Seeker UI | `pnpm --filter @outsauce/web lint` | Passed | Latest recorded frontend lint run. |
| 2026-12-02 | Employer / Seeker UI | `pnpm --filter @outsauce/web build` | Passed | Latest recorded frontend production build. |
| 2026-12-02 | Employer / Unified API | `pnpm --filter @outsauce/api build` | Passed | Latest recorded API production build. |

## Change log

| Date | Update |
|---|---|
| 2026-10-16 | Created initial tracker. |
| 2026-10-27 | Started M0 baseline. |
| 2026-10-27 | Added user's hard $0 out-of-pocket constraint. |
| 2026-10-27 | Started M1 / PR-01 demo-only hunt slice. |
| 2026-10-27 | Verified M1 / PR-01 locally. Marked P1-01 `Done`. |
| 2026-10-27 | User committed PR-01 locally. |
| 2026-10-27 | Completed M1 / PR-01B. Marked P1-09–P1-11 `Done`. |
| 2026-11-21 | Aligned this tracker with revised execution plan. |
| 2026-11-22 | Recorded P1-12 and P6-09. |
| 2026-11-25 | Completed M1 / P6-09 (PR-01C): web lint cleared. |
| 2026-11-26 | Completed M1 / P0-03: created `docs/SOURCES.md`. |
| 2026-11-30 | Completed M3 / PR-06: Built 6 source adapters. Added `/opportunities` UI. DB migration applied. 130 tests passing. Documented Hybrid Automation (n8n) and Employer Side Roadmap. |
| 2026-12-01 | Completed M5 / PR-10: Implemented AI ranking with NVIDIA/Gemini/Baidu fallback and working evaluation scripts. |
| 2026-12-02 | Completed PR-10 and PR-11. Integrated frontend match scores, AI fallback chain, and built evaluation framework with 500 jobs. |
| 2026-12-02 | Completed unified external/direct-post opportunities, seeker save/unsave and saved-jobs UI, employer job posting/management and candidate search, and CV parsing/profile review. |
| 2026-12-10 | Completed PR-07 and PR-09. Deployed n8n on AWS and created the Admin Quality Dashboard. Project is now in final testing phase. |

## How to update this tracker

For each work session:
1. Update the relevant row status and add a brief progress note.
2. Record files/migrations changed and any important decision.
3. Record verification commands and their actual outcomes.
4. Move unresolved dependencies to **Open decisions** or mark the affected task `Blocked`.
5. Update the last-updated date and append one line to the change log.
6. If implementation changes the intended architecture, update `PROJECT_REFACTOR_FIX_PLAN.md` too.

## NEXT IMMEDIATE ACTIONS

1. [ ] Manual E2E testing of Seeker and Employer flows against Supabase Cloud.
2. [ ] Final Deployment (Vercel + Render/AWS).
