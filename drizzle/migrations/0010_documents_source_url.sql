ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE public.documents ALTER COLUMN storage_path DROP NOT NULL;