CREATE TABLE public.assessment_risks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  likelihood integer NOT NULL DEFAULT 3,
  severity integer NOT NULL DEFAULT 3,
  mitigation text NOT NULL DEFAULT '',
  residual_likelihood integer NOT NULL DEFAULT 2,
  residual_severity integer NOT NULL DEFAULT 2,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_risks TO authenticated;
GRANT ALL ON public.assessment_risks TO service_role;

ALTER TABLE public.assessment_risks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own risks select" ON public.assessment_risks FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own risks insert" ON public.assessment_risks FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own risks update" ON public.assessment_risks FOR UPDATE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own risks delete" ON public.assessment_risks FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE INDEX assessment_risks_assessment_id_idx ON public.assessment_risks (assessment_id);