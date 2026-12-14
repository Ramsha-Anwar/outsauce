-- Remove legacy CRM, scraping, networking, and billing support tables that
-- are outside the current job marketplace and have no current API references.
-- This permanently deletes rows in these tables. Back up/export first.
-- Intentionally omit CASCADE so unexpected database dependencies stop the migration.

-- Remove policies on the tables being retired before dropping relations they
-- reference. This also handles databases where an earlier manual attempt
-- partially removed some of the legacy tables.
DO $$
DECLARE
  policy_row RECORD;
BEGIN
  FOR policy_row IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = ANY (ARRAY[
        'lead_tags', 'leads', 'scrape_results', 'scrape_jobs',
        'lead_folders', 'tags', 'messages', 'conversation_participants',
        'conversations', 'connections', 'ai_generations', 'usage_events', 'plans'
      ])
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );
  END LOOP;
END $$;

-- CRM lead-tag relationships and leads depend on the legacy sources below.
DROP TABLE IF EXISTS public.lead_tags;
DROP TABLE IF EXISTS public.leads;
DROP TABLE IF EXISTS public.scrape_results;
DROP TABLE IF EXISTS public.scrape_jobs;
DROP TABLE IF EXISTS public.lead_folders;
DROP TABLE IF EXISTS public.tags;

-- Legacy social graph and direct messaging.
DROP TABLE IF EXISTS public.messages;
DROP TABLE IF EXISTS public.conversation_participants;
DROP TABLE IF EXISTS public.conversations;
DROP TABLE IF EXISTS public.connections;

-- Legacy AI-generation and usage history; the current marketplace does not read or write these.
DROP TABLE IF EXISTS public.ai_generations;
DROP TABLE IF EXISTS public.usage_events;

-- Legacy plan catalog; active subscription records and plan administration remain untouched.
DROP TABLE IF EXISTS public.plans;
