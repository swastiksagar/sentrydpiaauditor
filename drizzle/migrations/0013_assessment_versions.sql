CREATE TABLE public.assessment_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  version_number text NOT NULL,
  label text,
  note text,
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, DELETE ON public.assessment_versions TO authenticated;
GRANT ALL ON public.assessment_versions TO service_role;

ALTER TABLE public.assessment_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own assessment_versions select" ON public.assessment_versions FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "own assessment_versions insert" ON public.assessment_versions FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own assessment_versions delete" ON public.assessment_versions FOR DELETE TO authenticated USING (auth.uid() = owner_id);

CREATE INDEX assessment_versions_assessment_id_idx ON public.assessment_versions (assessment_id, created_at DESC);
