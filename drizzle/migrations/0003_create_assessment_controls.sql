CREATE TABLE public.assessment_controls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  control_id TEXT NOT NULL,
  observation TEXT NOT NULL DEFAULT '',
  risk TEXT NOT NULL DEFAULT '',
  mitigation TEXT NOT NULL DEFAULT '',
  conclusion TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, control_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_controls TO authenticated;
GRANT ALL ON public.assessment_controls TO service_role;

ALTER TABLE public.assessment_controls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own controls select" ON public.assessment_controls FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own controls insert" ON public.assessment_controls FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own controls update" ON public.assessment_controls FOR UPDATE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own controls delete" ON public.assessment_controls FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE INDEX assessment_controls_assessment_idx ON public.assessment_controls (assessment_id);