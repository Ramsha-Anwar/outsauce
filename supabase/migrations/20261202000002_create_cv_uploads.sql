CREATE TABLE public.cv_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880),
  mime_type TEXT NOT NULL CHECK (mime_type = 'application/pdf'),
  parsed_json JSONB,
  parsing_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (parsing_status IN ('pending', 'parsing', 'completed', 'failed')),
  parsing_error TEXT,
  auto_filled_profile BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX cv_uploads_user_id_idx ON public.cv_uploads(user_id);
CREATE INDEX cv_uploads_parsing_status_idx ON public.cv_uploads(parsing_status);
CREATE INDEX cv_uploads_created_at_idx ON public.cv_uploads(created_at DESC);

ALTER TABLE public.cv_uploads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own cv_uploads"
  ON public.cv_uploads FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users insert own cv_uploads"
  ON public.cv_uploads FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users update own cv_uploads"
  ON public.cv_uploads FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

REVOKE ALL ON public.cv_uploads FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.cv_uploads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cv_uploads TO service_role;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS extracted_skills TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS extracted_experience JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS extracted_education JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS cv_last_uploaded_at TIMESTAMPTZ;

INSERT INTO storage.buckets (id, name, public)
VALUES ('cv-uploads', 'cv-uploads', false)
ON CONFLICT (id) DO UPDATE SET public = false;

CREATE POLICY "CV uploads insert in own storage folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'cv-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "CV uploads read own storage folder"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'cv-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
