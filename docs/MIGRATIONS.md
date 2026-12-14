# Supabase Migrations

Apply SQL files in `supabase/migrations/` in filename order. The repository migrator records applied filenames and checksums in `_outsauce_migrations`; use `supabase db reset` for a fresh local Supabase instance.

## Apply migrations

### Local Supabase

```bash
supabase start
supabase db reset
```

### Hosted Supabase/Postgres

Set `DATABASE_URL` to the Supabase Postgres connection URI (Session Pooler is suitable in many environments) and run from the repository root:

```bash
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@<pooler-host>:5432/postgres" pnpm migrate
```

Alternatively, pass the URL through the script’s CLI option:

```bash
pnpm migrate -- --url "postgresql://postgres.<project-ref>:<password>@<host>:5432/postgres"
```

The runner applies unapplied `*.sql` files transactionally, records successful files/checksums, skips already-applied files, and warns if an applied migration’s checksum has changed. Do not edit migrations already applied to a shared/hosted database; add a new forward-only migration instead. Run migrations as a deliberate deployment step, not during API startup.

## Migration history

| Migration | Summary |
| --- | --- |
| `20260330000001_create_enums.sql` | Creates initial role, scrape, lead, AI tool, plan, message, and export enums. |
| `20260330000002_create_profiles.sql` | Creates profiles linked to Supabase Auth and initial profile fields/indexes/triggers. |
| `20260330000003_create_scrapes.sql` | Creates legacy scrape jobs and scrape results. |
| `20260330000004_create_leads.sql` | Creates legacy lead folders, tags, leads, and their relationships. |
| `20260330000005_create_network.sql` | Creates user connections and network relationships. |
| `20260330000006_create_messages.sql` | Creates conversations, participants, and messages. |
| `20260330000007_create_billing.sql` | Creates subscriptions, usage, and plan-related billing schema. |
| `20260330000008_create_rls_policies.sql` | Enables RLS and defines initial ownership/access policies. |
| `20260425000001_add_verification_flag.sql` | Adds/backfills email verification state and synchronization logic. |
| `20260426000001_create_contact_submissions.sql` | Adds public contact form submissions with restricted access. |
| `20260426000002_create_notifications.sql` | Creates the initial notification table, enum, indexes, and policies. |
| `20260427000001_add_admin_flag.sql` | Adds `profiles.is_admin`, index, and protection against self-promotion. |
| `20260427000002_add_contact_fields.sql` | Adds contact subject, read state, and reply timestamp fields. |
| `20260726000001_add_ai_lead_scoring.sql` | Adds legacy lead/scrape AI scoring and outreach fields plus `user_profiles`. |
| `20260726000003_create_usage_events.sql` | Adds plan catalog and usage event tracking. |
| `20260729000001_check_and_increment_lead_usage.sql` | Adds an atomic usage-limit check/increment database function. |
| `20261027000001_add_demo_scrape_source.sql` | Adds the explicit legacy demo scrape source enum value. |
| `20261027000002_constrain_demo_scrape_rows.sql` | Constrains demo scrape jobs/results to retain clear provenance. |
| `20261027000003_add_outreach_tool_type.sql` | Adds the outreach message value to the AI tool enum. |
| `20261126000001_create_opportunities.sql` | Creates normalized multi-source `opportunities` and source identity/index/policy foundation. |
| `20261130000001_add_match_scores.sql` | Creates per-user opportunity `match_scores` with reasons and method metadata. |
| `20261202000001_secure_notifications.sql` | Restricts notifications to system-generated types and tightens user access policies. |
| `20261202000002_create_cv_uploads.sql` | Adds CV upload metadata, parsed JSON fields, and extracted profile fields. |
| `20261202000003_add_extracted_skills_index.sql` | Adds a GIN index for `profiles.extracted_skills`. |
| `20261202000004_unified_opportunities_and_saves.sql` | Adds direct employer jobs, ownership/contact fields, secure saves, indexes, and job lifecycle functions. |
| `20261210000001_add_role_specific_profile_fields.sql` | Adds resume text and initial employer company profile fields. |
| `20261211000001_add_target_roles_to_profiles.sql` | Adds `profiles.target_roles`. |
| `20261212000001_add_opportunity_filter_indexes.sql` | Adds job filter and match-score lookup indexes. |
| `20261212000002_grant_notification_delete.sql` | Grants service-role notification deletion permission. |
| `20261212000003_add_onboarding_role_fields.sql` | Adds experience level, company size, and company description fields. |
| `20261213000001_create_employer_shortlists.sql` | Creates unique employer/candidate shortlist records with service-role-only access. |
| `20261214000001_add_admin_platform_settings.sql` | Creates the singleton admin source-toggle and maximum-jobs-per-sync settings record. |
| `20261214000002_drop_out_of_scope_legacy_tables.sql` | Prepared removal of unused legacy CRM, scraping, networking, messaging, AI-generation, usage-event, and plan-catalog tables. This destructive migration is pending review and has not been applied to production. |

The repository currently contains 33 SQL migrations. Before applying the cleanup migration, back up/export affected data and review [`DATABASE_CLEANUP.md`](DATABASE_CLEANUP.md), which lists retained tables with active code dependencies and `contact_submissions`, which is held pending data-retention review.
