ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS regulations text[] DEFAULT '{gdpr}';

CREATE TABLE public.assessment_compliance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  regulation text NOT NULL CHECK (regulation IN ('gdpr', 'dpdpa', 'ccpa', 'eu_ai_act')),
  requirement_key text NOT NULL,
  status text CHECK (status IN ('compliant', 'partial', 'non_compliant', 'not_applicable', 'unverified')),
  evidence text,
  notes text,
  updated_at timestamptz DEFAULT now(),
  UNIQUE (assessment_id, regulation, requirement_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_compliance TO authenticated;
GRANT ALL ON public.assessment_compliance TO service_role;

ALTER TABLE public.assessment_compliance ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own assessment_compliance select" ON public.assessment_compliance FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "own assessment_compliance insert" ON public.assessment_compliance FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own assessment_compliance update" ON public.assessment_compliance FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own assessment_compliance delete" ON public.assessment_compliance FOR DELETE TO authenticated USING (auth.uid() = owner_id);

CREATE INDEX assessment_compliance_assessment_id_idx ON public.assessment_compliance (assessment_id, regulation);
