# OutSauce — AI-Powered Job Marketplace

OutSauce is a two-sided job marketplace for candidates and employers. It combines six external job feeds, employer-posted listings, discoverable candidate profiles, notifications, and profile-aware ranking in one application.

## Features

| Audience | Capabilities |
| --- | --- |
| **Job seekers** | Role-based onboarding and profile management, PDF CV parsing, ranked job discovery, sync from six external sources, saved jobs, and notifications. |
| **Employers** | Company profiles, job posting by manual description or PDF text extraction, job management, candidate search by skills/keywords/location, candidate details, and shortlists with notifications. |
| **Admins** | User management, moderation of external and employer-posted jobs, source and sync-limit settings, marketplace overview, and AI quality checks. |

The external job sources are Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, and Arbeitnow. Source toggles and maximum items per sync are stored in Supabase and enforced by the API.

## Tech stack

| Area | Technology |
| --- | --- |
| Monorepo | pnpm workspaces, Turborepo, TypeScript |
| Web | Next.js 16, React 19, Tailwind CSS 4, Lucide, Framer Motion |
| API | NestJS 11, REST, Zod validation |
| Database and identity | Supabase PostgreSQL, Auth, Storage, RLS, Realtime |
| AI | Google Gemini and OpenRouter provider fallback; deterministic rules remain available |
| Runtime/deployment | Vercel (frontend), AWS EC2 with Docker and Nginx (API), nip.io HTTPS |

## Live Demo

| Service | URL |
| --- | --- |
| Frontend | [https://outsauce.vercel.app](https://outsauce.vercel.app) |
| Backend API | [https://3.106.201.185.nip.io](https://3.106.201.185.nip.io) |
| Backend health check | [https://3.106.201.185.nip.io/api/health](https://3.106.201.185.nip.io/api/health) |

Google OAuth is configured through Supabase Auth. An n8n workflow is connected and active for automatic job synchronization.

## Repository layout

```text
apps/web/                 Next.js app and UI
apps/api/                 NestJS API and integrations
packages/shared/          Shared types and schemas
supabase/migrations/      Ordered database migrations
docs/                     Architecture, deployment, and product notes
eval/                     Ranking evaluation fixtures and scripts
scripts/                  Migration and repository utilities
```

## Local development

### Prerequisites

- Node.js 22 (`.nvmrc`)
- pnpm 10.29.3 (Corepack is recommended)
- Docker and Supabase CLI for the local database/auth stack

```bash
corepack enable
pnpm install
supabase start
supabase db reset
```

Create `apps/web/.env.local` and `apps/api/.env` (or use the root `.env.example` as a reference). At minimum, configure the Supabase URL and keys for both apps, plus `NEXT_PUBLIC_API_URL` for the web app. Keep service-role and AI provider keys on the API side only.

Run both apps from the repository root:

```bash
pnpm dev
```

Or run them separately:

```bash
pnpm dev:web   # http://localhost:3000
pnpm dev:api   # http://localhost:3001; API prefix: /api
```

To apply migrations to a hosted Supabase database, set `DATABASE_URL` and run `pnpm migrate`. See [docs/MIGRATIONS.md](docs/MIGRATIONS.md).

## Environment variables

The repository’s [`.env.example`](.env.example) is the complete variable-name reference. Values are intentionally blank or local placeholders.

| Variable | Used by | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Web | Supabase project URL (browser-visible). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Web | Supabase anon/publishable key (browser-visible). |
| `NEXT_PUBLIC_API_URL` | Web | API origin, without the `/api` suffix (for example, `http://localhost:3001`). |
| `SUPABASE_URL` | API | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | API | Server-only privileged database operations; never expose to the browser. |
| `PORT`, `API_PORT`, `CORS_ORIGIN`, `NODE_ENV` | API | Listen port, allowed web origins, and runtime mode. Set `CORS_ORIGIN` to `https://outsauce.vercel.app` in production. |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | API | Optional AI ranking/CV provider configuration. `GROQ_API_KEY` is also recognized by the AI service but is not in the current template. |
| `N8N_SYNC_SECRET` | API / n8n | Shared secret required by the active n8n workflow when calling the protected job sync endpoint. |
| Google OAuth Client ID and secret | Supabase Auth | Configured in the Supabase Google provider settings; do not put these in Vercel browser-visible variables. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL` | API | Email transport configuration for email-related integrations. |

Optional AI provider, SMTP, and n8n values are only needed when those integrations are enabled. Google OAuth is configured through Supabase Auth. See [docs/WEB_APP.md](docs/WEB_APP.md) and [docs/API.md](docs/API.md) for app-specific setup.

## Ranking and evaluation

Opportunity scores use a deterministic rule-based baseline. The API can rerank a bounded set of up to 20 jobs with Gemini/OpenRouter; provider failures, cooldown, or unavailable credentials leave the baseline scores in place. The evaluation assets and metric code live under `eval/`; see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the flow.

## Documentation

- [Project knowledge and module map](docs/PROJECT_KNOWLEDGE.md)
- [Migration history and commands](docs/MIGRATIONS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Frontend guide](docs/WEB_APP.md)
- [Backend guide](docs/API.md)
- [Evaluation overview](docs/evaluation/README.md)
- [Evaluation labeling guide](docs/evaluation/labeling-guide.md)
- [Evaluation run guide](docs/evaluation/run-eval.md)
- Source notes: `docs/SOURCES.md`
