CREATE TABLE public.api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  name TEXT NOT NULL DEFAULT 'Integration key',
  kind TEXT NOT NULL DEFAULT 'secret',
  prefix TEXT NOT NULL,
  key_hash TEXT,
  embed_token TEXT,
  allowed_origin TEXT NOT NULL DEFAULT '',
  revoked BOOLEAN NOT NULL DEFAULT false,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.api_keys TO authenticated;
GRANT ALL ON public.api_keys TO service_role;

ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own api keys select" ON public.api_keys FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own api keys insert" ON public.api_keys FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own api keys update" ON public.api_keys FOR UPDATE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own api keys delete" ON public.api_keys FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE UNIQUE INDEX api_keys_hash_idx ON public.api_keys (key_hash) WHERE key_hash IS NOT NULL;
CREATE UNIQUE INDEX api_keys_embed_idx ON public.api_keys (embed_token) WHERE embed_token IS NOT NULL;