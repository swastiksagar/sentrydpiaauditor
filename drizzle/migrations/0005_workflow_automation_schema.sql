-- Extend integrations with flexible provider configuration
ALTER TABLE public.integrations ADD COLUMN IF NOT EXISTS config JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Track external references created by integrations
ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS jira_issue_key TEXT NOT NULL DEFAULT '';

-- Configurable workflow rules
CREATE TABLE IF NOT EXISTS public.workflow_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  name TEXT NOT NULL DEFAULT 'Workflow rule',
  event TEXT NOT NULL,
  condition_field TEXT NOT NULL DEFAULT '',
  condition_op TEXT NOT NULL DEFAULT 'eq',
  condition_value TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  action_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workflow_rules TO authenticated;
GRANT ALL ON public.workflow_rules TO service_role;
ALTER TABLE public.workflow_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own workflow rules select" ON public.workflow_rules FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own workflow rules insert" ON public.workflow_rules FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own workflow rules update" ON public.workflow_rules FOR UPDATE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own workflow rules delete" ON public.workflow_rules FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- Integration delivery log
CREATE TABLE IF NOT EXISTS public.integration_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  integration_id UUID REFERENCES public.integrations(id) ON DELETE SET NULL,
  rule_id UUID REFERENCES public.workflow_rules(id) ON DELETE SET NULL,
  assessment_id UUID REFERENCES public.assessments(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT '',
  event TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  response_status INTEGER,
  response_body TEXT NOT NULL DEFAULT '',
  error TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.integration_deliveries TO authenticated;
GRANT ALL ON public.integration_deliveries TO service_role;
ALTER TABLE public.integration_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own deliveries select" ON public.integration_deliveries FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own deliveries insert" ON public.integration_deliveries FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_deliveries_owner ON public.integration_deliveries(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_deliveries_assessment ON public.integration_deliveries(assessment_id, created_at DESC);
