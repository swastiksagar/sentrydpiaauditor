CREATE TABLE public.assessment_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  author_name text NOT NULL,
  target_type text CHECK (target_type IN ('general', 'question', 'risk', 'control')),
  target_id text,
  body text NOT NULL,
  resolved boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_comments TO authenticated;
GRANT ALL ON public.assessment_comments TO service_role;

ALTER TABLE public.assessment_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own assessment_comments select" ON public.assessment_comments FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "own assessment_comments insert" ON public.assessment_comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own assessment_comments update" ON public.assessment_comments FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own assessment_comments delete" ON public.assessment_comments FOR DELETE TO authenticated USING (auth.uid() = owner_id);

CREATE INDEX assessment_comments_assessment_id_idx ON public.assessment_comments (assessment_id, created_at ASC);

CREATE TABLE public.assessment_signoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  stage text NOT NULL CHECK (stage IN ('system_owner', 'security_legal', 'dpo')),
  status text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  signer_name text,
  signer_email text,
  comments text,
  content_hash text NOT NULL,
  signed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, stage)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_signoffs TO authenticated;
GRANT ALL ON public.assessment_signoffs TO service_role;

ALTER TABLE public.assessment_signoffs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own assessment_signoffs select" ON public.assessment_signoffs FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "own assessment_signoffs insert" ON public.assessment_signoffs FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own assessment_signoffs update" ON public.assessment_signoffs FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own assessment_signoffs delete" ON public.assessment_signoffs FOR DELETE TO authenticated USING (auth.uid() = owner_id);

CREATE INDEX assessment_signoffs_assessment_id_idx ON public.assessment_signoffs (assessment_id);
