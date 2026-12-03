# Outsauce — AI-Powered Two-Sided Marketplace

[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![NestJS 11](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3FCF8E?logo=supabase)](https://supabase.com/)
[![pnpm](https://img.shields.io/badge/pnpm-10-F69220?logo=pnpm)](https://pnpm.io/)

Outsauce is a two-sided marketplace that helps job seekers discover relevant opportunities and helps employers find candidates whose profiles fit their roles. It combines searchable job listings, profile and CV tools, saved jobs, employer job posts, and AI-assisted relevance ranking.

## Overview

Job seekers often spend time sorting through roles that do not fit their skills. Employers face the reverse problem: identifying relevant candidates across a large set of profiles. Outsauce brings both journeys into one marketplace and uses profile, skill, and job information to make search more focused.

The project is designed to run on free-tier services and targets a **$0 infrastructure cost** for development and modest usage. Actual availability and cost depend on the selected Supabase plan, AI provider, model, quotas, and deployment configuration; free-tier terms can change.

## Core Features

### For Job Seekers

- Browse opportunities ranked against profile skills and experience, with match scores and reasons.
- Upload a PDF CV, review AI-extracted profile details, and use them to fill profile fields.
- Save opportunities and return to them later.
- Manage profile visibility and choose whether the profile is discoverable by employers.

### For Employers

- Create and manage direct job posts.
- Search discoverable candidate profiles by keywords, role, skills, and location.
- Review AI-assisted candidate match scores and factual match reasons.

### Job Data Integrity

Outsauce normalizes opportunities from six job sources: **Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, and Arbeitnow**. Listings retain source and source URL provenance in the opportunity record so users can identify the origin of a listing and visit its original page when available.

## Architecture

```text
Job seeker / Employer
          |
          v
Next.js 16 frontend (apps/web)
          |
          | authenticated requests
          v
NestJS 11 API (apps/api)
     |                 |
     |                 +--> Job source adapters
     |                      Himalayas, SkillzDunya, Remotive,
     |                      Jobicy, RemoteOK, Arbeitnow
     |
     +--> Supabase
     |      PostgreSQL, Auth, Storage, row-level security
     |
     +--> AI provider APIs (when configured)
            Groq, Gemini, OpenRouter
            Ranking, candidate matching, CV parsing
```

The frontend uses Supabase Auth for sessions and calls the NestJS API for marketplace features. The API reads and writes marketplace data in Supabase and calls configured AI providers for supported ranking and CV parsing flows.

## AI and Evaluation

Outsauce uses a hybrid ranking approach. A deterministic rule-based ranker supplies a baseline; LLM-assisted ranking can refine relevant results when an AI provider is available. If AI ranking is unavailable or a response cannot be used, baseline ranking keeps the opportunity feed available. Employer candidate search also has a rule-based fallback.

The ranking evaluation uses a manually labeled **500-job dataset** and reports **Precision@10**, **NDCG@10**, and **Spearman rank correlation**. This README does not claim a winning result or guarantee that rankings will generalize beyond the evaluated data.

## Tech Stack

| Area | Technologies |
| --- | --- |
| Monorepo and task runner | pnpm workspaces, Turborepo |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn-style UI components, Framer Motion |
| Backend | NestJS 11, TypeScript, Zod |
| Database and identity | Supabase PostgreSQL, Supabase Auth, Supabase Storage, row-level security |
| AI providers | Groq, Google Gemini, OpenRouter; provider/model availability depends on configuration |
| Job data | Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, Arbeitnow adapters |
| API testing | Jest, ts-jest, Supertest |
| Ranking evaluation | TypeScript evaluation scripts for rule-based and AI ranking metrics |

## Repository Layout

```text
apps/
  web/                 Next.js frontend
  api/                 NestJS API
packages/
  shared/              Shared TypeScript types and utilities
eval/                  Ranking evaluation data and scripts
supabase/
  migrations/          Database migrations
  config.toml          Local Supabase configuration
scripts/               Repository utilities
```

## Getting Started

### Prerequisites

- Node.js **22** (see `.nvmrc`).
- pnpm **10.29.3** (declared in the root `package.json`; Corepack is recommended).
- Supabase CLI and Docker, if running the local Supabase stack.
- API keys for AI features you want to enable. AI provider keys are optional for development; rule-based opportunity ranking remains available without them.

Enable Corepack and install dependencies from the repository root:

```bash
corepack enable
pnpm install
```

### Start Local Supabase

From the repository root:

```bash
supabase start
supabase db reset
```

`supabase db reset` applies the repository migrations and seed data to the local database. The local Supabase API is typically available at `http://127.0.0.1:54321` and PostgreSQL at `127.0.0.1:54322`. Use `supabase status` to view the local anon and service-role keys.

You can instead use a hosted Supabase project. Apply the SQL migrations in `supabase/migrations/` to that project before starting the app.

### Environment Variables

Create `apps/web/.env.local` for the frontend:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Create `apps/api/.env` for the API:

```dotenv
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
API_PORT=3001

# Optional AI provider keys
GROQ_API_KEY=
GEMINI_API_KEY=
OPENROUTER_API_KEY=

# Optional model overrides
GROQ_MODEL=
GEMINI_MODEL=
OPENROUTER_MODEL=
```

Never commit real credentials. Keep service-role and provider keys on the API side; only the Supabase URL and anon key belong in frontend-exposed `NEXT_PUBLIC_` variables.

### Run the Applications

With environment files in place, start the web app and API together from the repository root:

```bash
pnpm dev
```

Or start one app at a time:

```bash
pnpm dev:web
pnpm dev:api
```

The web app runs on `http://localhost:3000`; the API runs on `http://localhost:3001` by default.

## Testing

The API package provides Jest unit tests and Jest/Supertest end-to-end tests. Run these from `apps/api`:

```bash
cd apps/api
pnpm test
pnpm test:e2e
```

Equivalent commands from the repository root are:

```bash
pnpm --filter @outsauce/api test
pnpm --filter @outsauce/api test:e2e
```

## Credits and Attribution

- Job listing integrations normalize data from Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, and Arbeitnow. Original source attribution is retained with opportunity records where provided by the source adapter.
- AI-assisted ranking and CV parsing can use Groq, Google Gemini, and OpenRouter, depending on configured keys and models. Provider data policies, free quotas, and availability vary; consult the applicable provider terms before enabling a model in production.
- The ranking evaluation uses manually labeled relevance data and the Precision@10, NDCG@10, and Spearman metrics described in `eval/`.
