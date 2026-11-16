ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS assessments_deleted_at_idx ON public.assessments (owner_id, deleted_at);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;