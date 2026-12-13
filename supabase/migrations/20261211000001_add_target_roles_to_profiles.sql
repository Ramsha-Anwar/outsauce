ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS target_roles TEXT[] NOT NULL DEFAULT '{}'::TEXT[];
