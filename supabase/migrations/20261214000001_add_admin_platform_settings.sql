CREATE TABLE IF NOT EXISTS public.admin_platform_settings (
  id text PRIMARY KEY CHECK (id = 'global'),
  settings jsonb NOT NULL DEFAULT '{"enabledSources":{"remoteok":true,"himalayas":true,"skillzdunya":true,"remotive":true,"jobicy":true,"arbeitnow":true},"maxJobsPerSync":20}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.admin_platform_settings (id)
VALUES ('global')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.admin_platform_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_platform_settings FROM anon, authenticated;
GRANT ALL ON public.admin_platform_settings TO service_role;
