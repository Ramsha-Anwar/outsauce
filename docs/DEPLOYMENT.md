# Deployment Guide

This guide describes a deployment pattern for the current monorepo. The repository contains Dockerfiles for both apps, but does not include AWS infrastructure-as-code, an Nginx configuration, or concrete production URLs. Replace all example domains and secrets before deployment.

## 1. Supabase database and Auth

1. Create/configure a Supabase project and Auth providers/redirect URLs.
2. Apply migrations from the repository root before deploying app code:

   ```bash
   DATABASE_URL="postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres" pnpm migrate
   ```

   For a local database, use `supabase start` followed by `supabase db reset`. Migration history and descriptions are in [MIGRATIONS.md](MIGRATIONS.md).
3. Configure production Auth site URL and allowed redirect URLs for the Vercel domain.
4. Ensure notification Realtime and Storage buckets/policies required by the migrations/features are configured.
5. Keep the Supabase service-role key exclusively in server-side secrets.

### Google sign-in

Google sign-in is initiated by the web app through Supabase Auth and returns to the app's `/callback` route. To enable it:

1. In Supabase Dashboard, open **Authentication → Sign In / Providers → Google** and enable the provider with the OAuth client ID and secret from your Google Cloud OAuth client.
2. Copy the Supabase callback URL shown in that provider settings panel into the Google OAuth client's authorized redirect URIs. This is the Supabase Auth callback, not the app's `/callback` URL.
3. In Supabase Auth URL configuration, set the production Site URL and allow the app callback URL (for example, `https://<your-vercel-domain>/callback`). Add `http://localhost:3000/callback` for local development.
4. Save the provider settings and test sign-in and first-time signup. New users without a completed profile are sent through onboarding after authentication.

The OAuth client ID and secret belong in Supabase provider settings; do not expose them as `NEXT_PUBLIC_` variables or add them to the web app's `.env` file.

## 2. Backend on AWS EC2

The API image is built from the monorepo root so pnpm can install the workspace dependencies. The Docker build uses Node 20 as requested; local development follows `.nvmrc`.

On the EC2 instance, install Docker Engine and the Docker Compose plugin, clone the repository, then from its root:

```bash
cp .env.example .env
# Edit .env and supply the production values below before starting the service.
docker compose build api
docker compose up -d api
docker compose ps
docker compose logs -f api
```

The root `docker-compose.yml` builds `apps/api/Dockerfile`, loads the root `.env` at runtime, and maps port 3001. The root `.dockerignore` is applied because the build context is the repository root; `apps/api/.dockerignore` is included for app-local build contexts.

The runtime env file should be provisioned securely (for example, AWS Secrets Manager/SSM) and include at least:

```dotenv
NODE_ENV=production
PORT=3001
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<server-only-secret>
CORS_ORIGIN=https://<your-vercel-domain>
N8N_SYNC_SECRET=<long-random-secret>
```

Add enabled AI-provider keys, OAuth, SMTP, and n8n secrets as required. The API health endpoint is `/api/health`. Configure the AWS target/load balancer health check to use it. For a managed deployment, ECR plus ECS/Fargate is also suitable; the repository does not provision either option automatically.

### Optional Nginx reverse proxy on EC2

For production, put the API behind an HTTPS load balancer or Nginx reverse proxy. Restrict inbound EC2 traffic to SSH from your admin IP and HTTPS/HTTP from the proxy/load balancer; do not expose port 3001 publicly. If using Nginx, terminate TLS there, restrict the app port to localhost/private networking, and forward the original host/protocol. A minimal site block pattern is:

```nginx
server {
    listen 443 ssl http2;
    server_name <your-api-domain>;

    # Configure certificate/key paths from your certificate manager.
    ssl_certificate     /etc/letsencrypt/live/<your-api-domain>/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/<your-api-domain>/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 90s;
    }
}
```

This is a starting example, not a committed production config. Use managed TLS, security groups, log rotation, container restart/health monitoring, and a controlled image rollout. Do not expose port 3001 publicly if Nginx/load balancer is the intended ingress.

### CORS and scheduled source sync

Set `CORS_ORIGIN` to the exact allowed frontend origin(s), comma-separated if multiple. The API permits all origins when unset, which is useful locally but should not be the production setting. Configure the scheduled n8n caller/secret (`N8N_SYNC_SECRET` as required by the endpoint) using secret storage; admin source toggles are enforced by the API before adapters contact external sources.

## 3. Frontend on Vercel

Create a Vercel project connected to the repository. Set the Root Directory to `apps/web`, enable access to source files outside that directory, and use the repository's pnpm workspace for install/build (`cd ../.. && pnpm install --frozen-lockfile` and `cd ../.. && pnpm --filter @outsauce/web build`). Leave the Next.js output directory at its detected default. The app's `next.config.ts` uses standalone output for the optional Docker image; Vercel handles the production build. Vercel documents monorepo Root Directory and workspace settings in its [monorepo guide](https://vercel.com/docs/monorepos).

Required production environment variables:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-or-publishable-key>
NEXT_PUBLIC_API_URL=https://<your-api-domain>
```

`NEXT_PUBLIC_API_URL` is the API origin only; the shared client appends `/api/...`. Do not put `SUPABASE_SERVICE_ROLE_KEY`, AI provider keys, OAuth secrets, or SMTP credentials in Vercel browser-exposed `NEXT_PUBLIC_` variables.

Add the Vercel site URL and auth callback URLs to Supabase Auth configuration. Do not add server secrets to browser-visible variables.

## 4. Release sequence

1. Review and apply pending database migrations.
2. Deploy the API image with secrets and restrictive CORS configuration; verify `/api/health`.
3. Deploy the Vercel web app with the matching Supabase project and API origin; set the exact Vercel domain in API `CORS_ORIGIN`.
4. Configure Google OAuth redirect URLs for the final Vercel domain.
5. Set the same `N8N_SYNC_SECRET` in the API environment and n8n credential; call `POST https://<api-domain>/api/opportunities/sync-all` with the `x-api-key` header. The separate `/api/webhooks/n8n/results` endpoint is disabled.
6. Verify auth/profile retrieval, seeker feed/save, employer post/search/shortlist, notification updates, and admin jobs/settings; observe API logs and Supabase errors.

## Environment reference

See the root [`.env.example`](../.env.example) and [README environment table](../README.md#environment-variables). That template includes local defaults; production URLs, credentials, and CORS origins must be supplied separately.
