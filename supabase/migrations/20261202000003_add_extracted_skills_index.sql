CREATE INDEX IF NOT EXISTS idx_profiles_extracted_skills
  ON public.profiles USING GIN (extracted_skills);
