
# Outsauce: Complete Refactor and Fix Plan

**Plan status (2026-12-10):** PR-07 (n8n AWS Sync) and PR-09 (Admin Quality Dashboard) are complete. The project is in its final testing phase; only PR-12 (Release Hardening) remains in the implementation plan, with Manual Cloud E2E and Deployment outstanding.
**Basis:** `PROJECT_CRITICAL_REVIEW.md` and `PROJECT_KNOWLEDGE.md`.
**Evidence caveat:** The existing review is source/configuration inspection. Recheck each item against the current branch and deployed environment before changing it.

## 1. Purpose of this plan

Turn the review findings and the agreed product direction into an actionable refactor plan for Outsauce. The goal is not to add every possible feature. It is to make the central product promise clear, truthful, reproducible, secure, measurable, and technically defensible as both an FYP and an AI/backend engineering portfolio project.

This is a plan, not proof that any fix has been completed. Do not tell an examiner or user that an item is implemented until it has been changed and verified.

### Non-negotiable cost constraint

The user requires **zero out-of-pocket spend** for this project. Do not add paid API/model calls, paid Apify runs, paid proxies, paid subscriptions, database/storage overages, paid workflow/monitoring tools, domains, or hosting upgrades. A provider's free allowance may be used only if the exact workload is within the currently verified allowance, usage hard limits prevent chargeable overage, auto-upgrade is off, and no paid account action is required. If a feature cannot be delivered at zero cost, offer a genuinely no-cost alternative or ask the user to reduce/defer scope; do not spend to preserve a planned feature. Record any free-tier limits and recheck them before implementation/deployment because they can change. Target spend is $0.

## 2. Recommended product definition

### Problem statement

Job seekers spend time searching multiple job sources and manually deciding which opportunities fit their skills, experience, location, and preferences. Outsauce should collect opportunities from a defined set of permitted sources, preserve their provenance and freshness, remove duplicates, and help each user prioritize relevant results with evidence-based explanations.

### Product boundary

- The product supports two user flows: job seekers discover/save opportunities and employers post/manage jobs and search discoverable candidates. The Employer Side is implemented as a priority slice following PR-10; remaining operations/release work is tracked separately.
- The initial project must support a bounded, documented set of job sources and job categories.
- “Always on” means scheduled, source-specific synchronization at an appropriate frequency.
- Use official APIs, feeds, approved datasets, employer-provided data, or other sources for which the project has a defensible right to collect and display the data.
- The collector records what it found. AI interprets, retrieves, ranks, and explains those records. AI must not fabricate a job listing.
- Keep the admin module as an operations, quality, and audit console for this pipeline.
- Do not try to clone Indeed. The product's value should be trustworthy, profile-aware discovery and transparent matches across the specific sources it supports.

### Proposed FYP contribution

Evaluate whether a profile-aware, evidence-grounded hybrid ranking approach improves the relevance of job opportunities compared with a transparent rule-based baseline. The FYP must report the dataset, labeling method, metrics, results, and limitations. Do not claim the AI is better until measured results support that conclusion.

## 3. Target architecture

```text
Next.js web app
  ├─ Supabase Auth / session handling
  ├─ Calls NestJS API for product and business operations
  └─ Uses Supabase Realtime only where explicitly required

NestJS API (main business/data boundary)
  ├─ Authenticated controllers and domain services
  ├─ Source adapter interface (6 permitted sources)
  ├─ AI provider adapter, retrieval, ranking, and evaluation support
  ├─ Admin operations and audit APIs
  └─ n8n integration for CRON/AI orchestration

Supabase PostgreSQL
  ├─ Canonical user profile and preferences
  ├─ Source records, sync runs, observations, and normalized opportunities
  ├─ User-specific matches, saved state, and feedback
  ├─ RLS, constraints, indexes, functions, and migrations
  └─ pgvector for embeddings only if semantic search is used

External services
  ├─ Permitted job APIs/feeds (Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, Arbeitnow)
  └─ Verified no-cost AI allowance (OpenRouter NVIDIA Nemotron → Gemini → OpenRouter Baidu ERNIE)
Cost constraint: All external-service choices in this architecture must meet the user's zero-out-of-pocket requirement.

Data access recommendation: Make the NestJS API the main boundary for business logic and ordinary database operations. Keep Supabase client usage in the browser for Auth/session behavior and deliberate Realtime use.

ORM/migrations recommendation: Existing Supabase SQL migration directory as the authoritative migration history. (Drizzle adoption is deferred).

Worker recommendation: Start with n8n to handle scheduled CRON jobs and AI processing, avoiding adding Redis before it is needed. The core ingestion logic remains in NestJS.

4. Priority definitions
P0 — Trust/safety blocker: Do before presenting the system as a real job-discovery product or exposing the relevant flow to users.

P1 — Core correctness: Required for a reliable end-to-end workflow and a credible demo.

P2 — Refactor/quality: Needed to simplify the codebase, document it, and support measured development.

P3 — Optional/deferred: Keep only if it serves the chosen problem.

5. Prioritized fix backlog
A. Product scope and truthful data — P0
A1. Remove synthetic jobs from the real hunt path
Implementation status (2026-11-30): DONE. Synthetic AI/Apify jobs are removed. 6 real API adapters (Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, Arbeitnow) are implemented. Data is ingested, normalized, and validated before storage.

A2. Bound the first release's source coverage
Fix: Publish a source register listing each source, access method, what fields are collected, sync frequency, data-retention approach, and operational limitations.
Implementation status (2026-11-26): DONE. docs/SOURCES.md created and verified.

A3. Choose one product workflow and defer scope that dilutes it
Keep in core: profile/preferences, job ingestion, freshness/provenance, deduplication, matching/ranking, evidence-based explanations, saving/feedback, and operations/admin visibility.
Defer or explicitly mark optional: generic networking, chat, generic profile/bio/resume writing, multi-tier billing.
New Addition: Employer candidate sourcing (CV Parsing + Search) approved as a Two-Sided Marketplace extension post-PR-10.

B. Continuous ingestion and job reliability — P0/P1
B1. Implement source adapters and normalized ingestion
Implementation status (2026-11-30): DONE. 6 adapters built following a strict OpportunitySourceAdapter interface. Data normalized into the opportunities table with provenance. upsertMany chunks IDs to 20 to prevent Supabase URI length errors. Frontend uses parallel sync via Promise.all.

B2. Record provenance and observations
Implementation status (2026-11-30): DONE. Data stored in opportunities table with source_key, external_id, and source_url.

B3. Normalize, validate, and deduplicate
Implementation status (2026-11-30): DONE. Unique constraint on (source_key, external_id) prevents duplicates. Fields are normalized with nulls for missing data.

B4. Make scheduled work durable, cancellable, and idempotent
Implementation status (2026-12-10): DONE for the n8n orchestration part (PR-07). n8n is deployed on AWS EC2 and schedules the backend `/api/opportunities/sync-all` endpoint every 6 hours; NestJS handles the core data processing and API logic.

B5. Schedule syncs without pretending to cover the whole web
Implementation status (2026-12-10): DONE for PR-07 scheduled synchronization. External-source freshness uses `last_seen_at`; employer posts can be soft-closed and marked stale after 30 days by the database function. No 14-day auto-delete is part of the unified opportunity lifecycle.

C. Canonical data model and ORM — P1
C1. Establish one canonical user professional profile
Review finding: profiles and user_profiles have overlapping responsibilities.
Implementation status (2026-11-30): DEFERRED. Kept both for now. User profile in profiles is used for matching.

C2. Clarify opportunity/listing lifecycle
Implementation status (2026-12-02): DONE for the unified opportunity and save lifecycle. External and employer-posted rows share `opportunities`; employer posts support soft close/stale status, and seekers can save/unsave and view unavailable saved jobs. Application tracking and feedback remain outside the implemented save slice.

C3. Choose one usage and plan source of truth
Implementation status (2026-11-30): DEFERRED. Billing/Stripe is out of core scope.

C4. Adopt Drizzle in the NestJS API deliberately
Implementation status (2026-11-30): DEFERRED. User decided to skip PR-05 (Drizzle) to focus on core AI features. Using Supabase client with explicit type casting.

D. AI, retrieval, and RAG — P1
D1. Define AI's responsibility
Implementation status (2026-12-02): **DONE**. AI operates on stored opportunity/profile evidence; it does not create job listings.

D2. Make profile extraction reviewable
Implementation status (2026-12-02): **DONE**. CV extraction is schema-validated and parsed profile data is presented for seeker review; ranked opportunity explanations are displayed to users.

D3. Build a hybrid matching pipeline with a baseline
Implementation status (2026-12-02): **DONE**. Ranked opportunities use a deterministic rule baseline and bounded AI reranking/fallback. CV extraction separately uses the inference-only Groq → Gemini → OpenRouter AiService chain.

D4. Implement the RAG feature as a product feature
Implementation status (2026-11-30): DEFERRED. User-facing RAG remains outside the implemented ranking and explanation feature.

D5. Add AI evaluation, versioning, and operational safeguards
Implementation status (2026-12-02): **DONE for evaluation and hybrid fallback.** Evaluated on 75 test pairs from a 500-job manually labeled dataset. Label Agreement: AI 96.0% vs Rule-Based 93.3%; Spearman Rank: AI 0.594 vs Rule-Based 0.456; NDCG@10: Rule-Based 0.898 vs AI 0.809. AI performed better on label agreement/ranking order; rule-based performed better on NDCG@10 amid sparse descriptions. Hybrid fallback is retained. Full operational model/version dashboarding remains deferred with PR-09.

E. Security, privacy, and authorization — P0
E1. Fix and test contact submission access
Implementation status: NOT STARTED.

E2. Restrict notification writes and reads
Implementation status: NOT STARTED.

E3. Protect private conversations and messages
Implementation status: NOT STARTED.

E4. Require webhook authentication and safe replay handling
Implementation status: PARTIAL. The legacy n8n callback is disabled (503) and its authentication work remains tracked in PR-02; PR-07's scheduled AWS sync uses the `/api/opportunities/sync-all` endpoint.

E5. Escape user-controlled email content
Implementation status: NOT STARTED.

E6. Apply server-side authorization consistently
Implementation status: PARTIAL. Feature controllers use SupabaseAuthGuard.

E7. Protect secrets, profile data, and account deletion
Implementation status: IN PROGRESS. Secrets are server-side in .env.local. AI keys are handled safely.

E8. Triage dependency vulnerabilities (P1-12)
Review finding (2026-11-22): GitHub reports 185 vulnerabilities.
Fix: Still pending. Will be triaged in a dedicated PR (P1-12) before final release.

F. Admin module — P1
F1. Admin capabilities
Implementation status: DONE (PR-09). `AdminQualityService` and `AdminQualityController` provide live system counts and historical AI evaluation metrics through the admin dashboard.

F2. Admin data boundaries
Implementation status: DONE (PR-09). The quality stats endpoint uses the Supabase Admin Client for live counts and is protected by `SupabaseAuthGuard` and `AdminGuard`.

G. Feature contracts and product correctness — P1/P2
G1. Fix AI generation enum mismatch
Implementation status (2026-10-27): DONE. Added forward migration for outreach_message.

G2. Make export format contracts truthful
Implementation status (2026-10-27): DONE. Removed fake PDF. Only CSV/JSON.

G3. Repair notification event coverage
Implementation status: DEFERRED.

G4. Rework network discovery if retained
Implementation status: DEFERRED.

G5. Align messaging status claims
Implementation status: DEFERRED.

H. Configuration, deployment, and documentation — P1
H1. Create one environment-variable contract
Implementation status (2026-12-01): **DONE**. AI provider configuration supports the OpenRouter NVIDIA Nemotron → Gemini → OpenRouter Baidu ERNIE fallback chain.

H2. Make the main workflow reproducible
Implementation status: PARTIAL. Local Supabase and API are reproducible.

H3. Correct docs to match implementation
Implementation status: IN PROGRESS. Updating docs for PR-06 and PR-10.

H4. Repair stale tests and test scripts
Implementation status (2026-10-27): DONE. Health/404 contract fixed.

I. Verification and quality strategy — P0/P1
I1-I5. Tests and CI
Implementation status: PARTIAL. 130 unit tests passing for API. Web lint 0/0. E2E tests working.

J. FYP research, evaluation, and portfolio evidence — P1
J1. Validate the problem
Implementation status: NOT STARTED. (Need user interviews).

J2. Define evaluation before optimizing AI
Implementation status (2026-11-30): IN PROGRESS. Created rule-based baseline and 100 labeled human pairs. Will compare AI vs Baseline.

J3. Produce examiner/interviewer evidence
Plan: Will include Two-Sided AI Marketplace architecture diagram, 6-source ingestion pipeline, and AI evaluation report.

K. Observability and production behavior — P2
Implementation status: NOT STARTED.

6. Suggested implementation sequence
This is an order of work; it is not a statement that the work is complete.

Phase 0 — Freeze scope and audit current branch
Confirm primary user. (Done)

Inventory current routes. (Done)

Decide which features are retained. (Done)

Confirm source access. (Done)

Phase 1 — Restore truth and safety
Stop synthetic data. (Done)

Resolve webhook. (Partial)

Fix access. (Pending)

Env contract. (In Progress)

Phase 2 — Implement one durable real-source pipeline
Add source adapter interface. (Done - 6 sources)

Create durable sync. (In Progress - PR-07 n8n)

Record provenance. (Done)

Uniqueness/idempotency. (Done)

Phase 3 — Consolidate domain/data access
Canonical profile. (Deferred)

Migrations. (Done)

Drizzle. (Deferred)

Phase 4 — Add evaluated AI/RAG
Build baseline matcher. (Done - PR-10)

Label dataset. (Done - scaffolding, labeling guide, and sample dataset)

Add evidence-grounded reranking/explanations. (Done - PR-10)

Compare. (Done - evaluation scripts and sample metrics generated)

Phase 5 — Finish admin, testing, docs, and FYP package
Complete operational/admin functions. (Done — PR-09 Admin Quality Dashboard)

Add integration tests. (Pending)

Reconcile docs. (In Progress)

Employer Side (CV Parsing + Candidate Search) (Implemented as a priority slice post-PR-10; manual Cloud E2E remains pending)

Unified opportunities and seeker save/unsave (implemented alongside the Employer Side slice; application tracking/feedback remain outside this slice)

7. Definition of done for the refactor
□ Product/data truth: 6 live sources implemented and traceable.
□ Workflow/backend: Core ingestion via NestJS working.
☑ AI/evaluation: Baseline and sample labeled evaluation are reproducible. AI integration and evaluation pipeline are complete and working with free tiers.
□ Employer Side: CV Parsing and Candidate search working.
□ Unified opportunity feed includes employer posts and seeker save state.
□ Security/quality: Web lint clean (0/0). Secrets server-side.
□ Clean migration, typecheck, lint, build, and relevant tests pass.
□ Stale feature claims and tests are removed or corrected.
8. Explicit non-goals for the first refactor
Do not scrape every job on every website.

Do not scrape a source merely because its public page is visible.

Do not keep fabricated listings hidden inside real-looking results.

Do not add LangChain, agents, fine-tuning, a second vector database, Redis, or microservices purely as résumé keywords.

Do not treat a large feature count, Stripe integration, or animation as evidence of FYP quality.

Do not claim AI ranking is better until the baseline comparison is complete.

9. Interview and FYP narrative after verified completion
Problem: Job seekers spend too much effort searching multiple sources and manually assessing fit.

Architecture: The project uses a Hybrid Architecture where n8n (hosted on AWS) acts as the orchestrator for scheduled syncs, while NestJS handles the core data processing and API logic.
Solution: Outsauce is a Two-Sided AI Marketplace. It collects from 6 permitted sources, records provenance, removes duplicates, and ranks opportunities against each user's profile with evidence-based explanations. It also parses CVs to auto-fill profiles and allows employers to search for top talent.
AI contribution: Compare a transparent baseline with AI ranking. Report measured quality and failure cases.
Backend contribution: Build durable ingestion, source adapters, idempotency, normalized Postgres data, secure ownership boundaries.

10. References and repository documents
PROJECT_CRITICAL_REVIEW.md — detailed source-based critique.

PROJECT_KNOWLEDGE.md — repository inventory.

docs/SOURCES.md — source register.

docs/HYBRID_AUTOMATION_ARCHITECTURE.md — n8n + NestJS architecture.

docs/EMPLOYER_SIDE_ROADMAP.md — Employer Side plan.

text

---

