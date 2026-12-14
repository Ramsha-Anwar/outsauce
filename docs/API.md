# OutSauce API

NestJS 11 REST API for authentication/profile flows, job ingestion and ranking, employer workflows, notifications, CV parsing, and admin tools. API routes use the global `/api` prefix.

## Live deployment

The production API is hosted on AWS EC2 behind Nginx at [https://3.106.201.185.nip.io](https://3.106.201.185.nip.io). Its health check is [https://3.106.201.185.nip.io/api/health](https://3.106.201.185.nip.io/api/health). The active n8n workflow uses the protected `POST /api/opportunities/sync-all` route for automatic job synchronization.

## Run locally

From the repository root:

```bash
pnpm install
pnpm dev:api
```

Or from this directory:

```bash
pnpm dev
```

Default base URL: `http://localhost:3001`; health check: `GET /api/health`.

## Environment

Configure `apps/api/.env` (the root `.env.example` lists the monorepo variables):

```dotenv
NODE_ENV=development
API_PORT=3001
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SERVICE_ROLE_KEY=<local-service-role-key>
CORS_ORIGIN=http://localhost:3000
GEMINI_API_KEY=
OPENROUTER_API_KEY=
```

AI provider keys are optional; rule-based scoring remains the baseline/fallback. Keep service-role and provider keys on the server only. Other optional integrations include OAuth, SMTP, and n8n sync secrets. See root `.env.example` and [DEPLOYMENT.md](DEPLOYMENT.md).

## Module structure

```text
src/modules/auth/             Authenticated profile and account operations
src/modules/opportunities/    Six source adapters, unified feed, ranking, saves
src/modules/employer/         Candidate search/detail and shortlisting
src/modules/employer-jobs/    Employer job create/list/update/close and JD parsing
src/modules/cv/               PDF upload, parsing, and extraction persistence
src/modules/notifications/    User notification operations and triggers
src/modules/admin/            Admin users/jobs/settings/quality endpoints
src/modules/dashboard/        Role-specific dashboard statistics
src/supabase/                 Supabase service-role client setup
src/common/                   Guards, decorators, filters, and validation pipes
```

The service-role client bypasses RLS. Services must use explicit user/resource ownership filters and controllers must apply the appropriate authentication/role guards.

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` / `pnpm start:dev` | Run Nest in watch mode. |
| `pnpm build` | Compile the API. |
| `pnpm start:prod` | Run `dist/main`. |
| `pnpm lint` | ESLint API TypeScript sources (script includes `--fix`). |
| `pnpm test` | Jest unit tests. |
| `pnpm test:e2e` | Jest/Supertest end-to-end tests. |

From the monorepo root, use `pnpm --filter @outsauce/api <script>` or `pnpm build:api`.

## Database and deployment

Apply migrations from the repository root before deploying: `DATABASE_URL=... pnpm migrate`. The API Dockerfile is `apps/api/Dockerfile`; build it from the monorepo root. Full AWS, CORS, and migration guidance is in [DEPLOYMENT.md](DEPLOYMENT.md).
