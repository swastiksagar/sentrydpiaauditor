CREATE TABLE public.ai_settings (
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'lovable' CHECK (provider IN ('lovable','custom')),
  base_url text,
  model text,
  api_key text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.ai_settings TO service_role;

ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;
