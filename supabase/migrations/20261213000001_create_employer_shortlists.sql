CREATE TABLE IF NOT EXISTS public.employer_shortlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employer_shortlists_employer_candidate_unique UNIQUE (employer_id, candidate_id),
  CONSTRAINT employer_shortlists_not_self CHECK (employer_id <> candidate_id)
);

CREATE INDEX IF NOT EXISTS idx_employer_shortlists_candidate
  ON public.employer_shortlists (candidate_id, created_at DESC);

ALTER TABLE public.employer_shortlists ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.employer_shortlists FROM anon, authenticated;
GRANT ALL ON public.employer_shortlists TO service_role;
