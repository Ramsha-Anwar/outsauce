BEGIN;

DO $$ BEGIN
  CREATE TYPE public.opportunity_job_type AS ENUM ('external', 'employer_posted');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
GRANT USAGE ON TYPE public.opportunity_job_type TO authenticated, service_role;

ALTER TABLE public.opportunities
  ADD COLUMN IF NOT EXISTS job_type public.opportunity_job_type NOT NULL DEFAULT 'external',
  ADD COLUMN IF NOT EXISTS employer_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS apply_url text;

ALTER TABLE public.opportunities
  DROP CONSTRAINT IF EXISTS opportunities_job_type_owner_check,
  ADD CONSTRAINT opportunities_job_type_owner_check CHECK (
    (job_type = 'external' AND employer_id IS NULL) OR
    (job_type = 'employer_posted' AND employer_id IS NOT NULL)
  ),
  DROP CONSTRAINT IF EXISTS opportunities_employer_contact_check,
  ADD CONSTRAINT opportunities_employer_contact_check CHECK (
    job_type = 'external' OR contact_email IS NOT NULL OR apply_url IS NOT NULL
  ),
  DROP CONSTRAINT IF EXISTS opportunities_employer_email_format_check,
  ADD CONSTRAINT opportunities_employer_email_format_check CHECK (
    contact_email IS NULL OR contact_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
  ),
  DROP CONSTRAINT IF EXISTS opportunities_employer_apply_url_check,
  ADD CONSTRAINT opportunities_employer_apply_url_check CHECK (
    job_type = 'external' OR apply_url IS NULL OR apply_url ~* '^https?://'
  ),
  DROP CONSTRAINT IF EXISTS opportunities_description_length_check,
  ADD CONSTRAINT opportunities_description_length_check CHECK (
    description IS NULL OR char_length(description) <= 20000
  ),
  DROP CONSTRAINT IF EXISTS opportunities_source_job_type_check,
  ADD CONSTRAINT opportunities_source_job_type_check CHECK (
    (job_type = 'external' AND source_key <> 'outsauce_direct') OR
    (job_type = 'employer_posted' AND source_key = 'outsauce_direct')
  );

CREATE INDEX IF NOT EXISTS idx_opportunities_active_status_type
  ON public.opportunities (is_active, status, job_type, last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_opportunities_employer_posts
  ON public.opportunities (employer_id, created_at DESC)
  WHERE job_type = 'employer_posted';

ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON public.opportunities FROM anon, authenticated;
GRANT ALL ON public.opportunities TO service_role;

CREATE TABLE IF NOT EXISTS public.saved_opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  saved_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  CONSTRAINT saved_opportunities_notes_length_check CHECK (notes IS NULL OR char_length(notes) <= 2000),
  CONSTRAINT saved_opportunities_user_opportunity_unique UNIQUE (user_id, opportunity_id)
);
CREATE INDEX IF NOT EXISTS idx_saved_opportunities_user_saved
  ON public.saved_opportunities (user_id, saved_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_opportunities_opportunity
  ON public.saved_opportunities (opportunity_id);
ALTER TABLE public.saved_opportunities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.saved_opportunities FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.saved_opportunities FROM authenticated;
GRANT SELECT, DELETE ON public.saved_opportunities TO authenticated;
GRANT UPDATE (notes) ON public.saved_opportunities TO authenticated;
GRANT ALL ON public.saved_opportunities TO service_role;
DROP POLICY IF EXISTS "Users read own saved opportunities" ON public.saved_opportunities;
DROP POLICY IF EXISTS "Users update own saved opportunity notes" ON public.saved_opportunities;
DROP POLICY IF EXISTS "Users delete own saved opportunities" ON public.saved_opportunities;
CREATE POLICY "Users read own saved opportunities" ON public.saved_opportunities
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users update own saved opportunity notes" ON public.saved_opportunities
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own saved opportunities" ON public.saved_opportunities
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Serialize count+insert to enforce five new employer posts per UTC day.
CREATE OR REPLACE FUNCTION public.create_employer_opportunity(
  p_employer_id uuid, p_source_url text, p_title text, p_company_name text,
  p_description text, p_location text, p_work_mode text, p_employment_type text,
  p_contact_email text, p_apply_url text, p_seniority text, p_categories text[]
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE new_id uuid := gen_random_uuid(); post_count integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_employer_id AND user_type = 'employer') THEN
    RAISE EXCEPTION 'EMPLOYER_ROLE_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_employer_id::text, 0));
  SELECT count(*) INTO post_count FROM public.opportunities
   WHERE employer_id = p_employer_id AND job_type = 'employer_posted'
     AND created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
  IF post_count >= 5 THEN
    RAISE EXCEPTION 'EMPLOYER_DAILY_POST_LIMIT' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.opportunities (
    id, source_key, external_id, source_url, title, company_name, location,
    description_excerpt, description, work_mode, employment_type, seniority,
    categories, remote_regions, status, published_at, apply_url, job_type,
    employer_id, contact_email, is_active, last_seen_at, last_checked_at, raw
  ) VALUES (
    new_id, 'outsauce_direct', new_id::text, rtrim(p_source_url, '/') || '/' || new_id::text, p_title, p_company_name,
    p_location, left(p_description, 1000), p_description, p_work_mode,
    p_employment_type, p_seniority, coalesce(p_categories, '{}'), '{}', 'open',
    now(), p_apply_url, 'employer_posted', p_employer_id, p_contact_email, true,
    now(), now(), '{}'::jsonb
  );
  RETURN new_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_employer_opportunity(uuid,text,text,text,text,text,text,text,text,text,text,text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_employer_opportunity(uuid,text,text,text,text,text,text,text,text,text,text,text[]) TO service_role;

CREATE OR REPLACE FUNCTION public.mark_stale_employer_opportunities()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE changed integer;
BEGIN
  UPDATE public.opportunities SET status = 'stale', updated_at = now()
   WHERE job_type = 'employer_posted' AND is_active = true AND status <> 'closed'
     AND last_seen_at < now() - interval '30 days';
  GET DIAGNOSTICS changed = ROW_COUNT;
  RETURN changed;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_stale_employer_opportunities() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_stale_employer_opportunities() TO service_role;

COMMIT;
