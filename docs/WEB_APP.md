# OutSauce Web App

Next.js 16 / React 19 frontend for job seekers, employers, and admins. The app uses the Supabase SSR/browser clients for Auth and Realtime and calls the NestJS API through `src/lib/api-client.ts`.

## Live deployment

The production frontend is hosted at [https://outsauce.vercel.app](https://outsauce.vercel.app). It connects to the production Supabase project and the API at `https://3.106.201.185.nip.io`.

## Run locally

From the repository root:

```bash
pnpm install
pnpm dev:web
```

Or from this directory:

```bash
pnpm dev
```

The default local URL is `http://localhost:3000`. Start the API separately with `pnpm dev:api` from the root.

## Environment

Create `.env.local` in this app (or use the root `.env.example` as a reference):

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<local-anon-key>
NEXT_PUBLIC_API_URL=http://localhost:3001
```

The web client adds `/api/...` to `NEXT_PUBLIC_API_URL`. Only public Supabase URL/anon key and public browser config belong in `NEXT_PUBLIC_` variables; never add the service-role key here.

## Main structure

```text
src/app/                  App Router routes
  (dashboard)/            Authenticated seeker/employer app routes
  admin/                  Admin-only routes and layout
  onboarding/             Role-specific onboarding
src/components/           Dashboard, profile, CV, employer, and shared UI
src/lib/api-client.ts     Authenticated NestJS API client
src/lib/supabase/         Browser/server clients and middleware helpers
```

Key routes include `/opportunities`, `/dashboard`, `/employer/my-jobs`, `/employer/search`, `/employer/post-job`, `/profile`, `/notifications`, and `/admin`.

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Next.js development server. |
| `pnpm build` | Production build. |
| `pnpm start` | Serve the production build. |
| `pnpm lint` | Run ESLint. |

From the monorepo root, use `pnpm --filter @outsauce/web <script>` or `pnpm build:web`.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for Vercel configuration and the web Docker alternative.
