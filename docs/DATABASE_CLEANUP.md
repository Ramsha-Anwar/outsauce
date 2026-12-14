# Database Cleanup Plan

This plan aligns the database with the current OutSauce marketplace. It is based on repository migrations and application references. The production database was not queried as part of this audit, so review live row counts and take a restorable backup before applying destructive changes.

## Prepared cleanup migration

[`20261214000002_drop_out_of_scope_legacy_tables.sql`](../supabase/migrations/20261214000002_drop_out_of_scope_legacy_tables.sql) is a forward-only migration that drops these 13 legacy tables:

- CRM and legacy scraping: `lead_tags`, `leads`, `scrape_results`, `scrape_jobs`, `lead_folders`, `tags`.
- Social graph and messaging: `messages`, `conversation_participants`, `conversations`, `connections`.
- Legacy tracking/catalog: `ai_generations`, `usage_events`, `plans`.

The migration drops child tables before their parents and does not use `CASCADE`. An unexpected database dependency will stop the migration rather than silently remove dependent objects. Existing rows in the listed tables will be permanently deleted when the migration is applied; export any records that need retention first.

## Tables intentionally retained

These tables may look legacy, but current application code or profile-creation logic still uses them:

| Table(s) | Current dependency |
| --- | --- |
| `user_profiles` | Read and written by the `/api/profile` service. Consolidate that service into `profiles` before dropping this duplicate store. |
| `subscriptions` | Read and written by admin user/plan management; initialized for new profiles by a database trigger. |
| `usage` | Written by the profile-creation trigger and read/written by the legacy `check_and_increment_lead_usage` function. Remove or replace those database routines before dropping this table. |
| `applications` | Read by admin and employer dashboard application-count queries. |
| `employer_profile_views` | Read by employer dashboard statistics. |

`applications` and `employer_profile_views` are referenced in runtime code but do not have create-table migrations in this repository. Confirm their actual production schema and decide whether to add migrations or remove the related metrics before any cleanup of those tables.

`contact_submissions` has no current application code references, but may contain submitted messages. It is intentionally excluded until its live row count and retention requirements are reviewed.

## Applying the migration safely

1. Review live table counts and dependencies in Supabase before dropping anything.
2. Create and verify a Supabase backup or export the tables listed above.
3. Apply migrations from the repository root with the production `DATABASE_URL` only after reviewing the drop list:

   ```bash
   DATABASE_URL="postgresql://postgres.<project-ref>:<password>@<pooler-host>:5432/postgres" pnpm migrate
   ```

4. Verify authentication/profile creation, job sync, admin user management, dashboard statistics, and notifications after the migration.

This migration is prepared but has not been applied to the live database.
