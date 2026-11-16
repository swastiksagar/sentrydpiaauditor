CREATE TABLE public.assessment_vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  domain text NOT NULL,
  category text NOT NULL CHECK (category IN ('necessary', 'analytics', 'marketing', 'unclassified')),
  country text DEFAULT 'US',
  us_transfer_risk boolean DEFAULT false,
  loaded_pre_consent boolean DEFAULT false,
  cookies jsonb DEFAULT '[]'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_vendors TO authenticated;
GRANT ALL ON public.assessment_vendors TO service_role;

ALTER TABLE public.assessment_vendors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own assessment_vendors select" ON public.assessment_vendors FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "own assessment_vendors insert" ON public.assessment_vendors FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own assessment_vendors update" ON public.assessment_vendors FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own assessment_vendors delete" ON public.assessment_vendors FOR DELETE TO authenticated USING (auth.uid() = owner_id);

CREATE INDEX assessment_vendors_assessment_id_idx ON public.assessment_vendors (assessment_id, created_at DESC);
