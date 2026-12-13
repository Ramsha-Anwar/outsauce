# Deployment Guide

This guide describes a deployment pattern for the current monorepo. The repository contains Dockerfiles for both apps, but does not include AWS infrastructure-as-code, an Nginx configuration, or concrete production URLs. Replace all example domains and secrets before deployment.

## 1. Supabase database and Auth

1. Create/configure a Supabase project and Auth providers/redirect URLs.
2. Apply migrations from the repository root before deploying app code:

   ```bash
   DATABASE_URL="postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres" pnpm migrate
   ```

   For a local database, use `supabase start` followed by `supabase db reset`. Migration history and descriptions are in [../MIGRATIONS.md](../MIGRATIONS.md).
3. Configure production Auth site URL and allowed redirect URLs for the Vercel domain.
4. Ensure notification Realtime and Storage buckets/policies required by the migrations/features are configured.
5. Keep the Supabase service-role key exclusively in server-side secrets.

## 2. Backend on AWS

### Build and run the API container

The API Dockerfile builds from the repository root because it needs the workspace package and lockfile.

```bash
docker build -f apps/api/Dockerfile -t outsauce-api:latest .
docker run -d --name outsauce-api \
  --restart unless-stopped \
  --env-file /opt/outsauce/api.env \
  -p 127.0.0.1:3001:3001 \
  outsauce-api:latest
```

The runtime env file should be provisioned securely (for example, AWS Secrets Manager/SSM) and include at least:

```dotenv
NODE_ENV=production
API_PORT=3001
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<server-only-secret>
CORS_ORIGIN=https://<your-vercel-domain>
```

Add enabled AI-provider keys, OAuth, SMTP, and n8n secrets as required. The API health endpoint is `/api/health`. Configure the AWS target/load balancer health check to use it. For a managed deployment, ECR plus ECS/Fargate is also suitable; the repository does not provision either option automatically.

### Optional Nginx reverse proxy on EC2

If the API runs on EC2 behind Nginx, terminate TLS at the load balancer or Nginx, restrict the app port to localhost/private networking, and forward the original host/protocol. A minimal site block pattern is:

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

Create a Vercel project connected to the repository. The app is in `apps/web`; retain workspace access to `packages/shared` during install/build. Configure the Vercel root/build settings to build the Next.js app with the repo’s pnpm workspace (the root build command is `pnpm --filter @outsauce/web build`). The web Dockerfile is an alternative container deployment and uses standalone output.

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
2. Deploy the API image with secrets and restrictive CORS configuration.
3. Verify `/api/health`, auth/profile retrieval, and admin/employer API authorization.
4. Deploy the web app with the matching Supabase project and API origin.
5. Smoke-check seeker feed/save, employer post/search/shortlist, notification updates, and admin jobs/settings.
6. Observe API logs, Supabase errors, source adapter health, and provider rate limits.

## Environment reference

See the root [`.env.example`](../.env.example) and [README environment table](../README.md#environment-variables). That template includes local defaults; production URLs, credentials, and CORS origins must be supplied separately.
