CREATE TABLE public.monitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL UNIQUE REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  url text NOT NULL,
  frequency text NOT NULL DEFAULT 'weekly',
  next_check_at timestamptz,
  last_checked_at timestamptz,
  last_status text NOT NULL DEFAULT 'pending',
  last_error text NOT NULL DEFAULT '',
  changes_pending boolean NOT NULL DEFAULT false,
  lease_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.monitors TO authenticated;
GRANT ALL ON public.monitors TO service_role;
ALTER TABLE public.monitors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own monitors select" ON public.monitors FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "own monitors insert" ON public.monitors FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own monitors update" ON public.monitors FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "own monitors delete" ON public.monitors FOR DELETE TO authenticated USING (auth.uid() = owner_id);

CREATE TABLE public.monitor_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  monitor_id uuid NOT NULL REFERENCES public.monitors(id) ON DELETE CASCADE,
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  pages jsonb NOT NULL DEFAULT '[]'::jsonb,
  policy_hashes jsonb NOT NULL DEFAULT '{}'::jsonb,
  cookies text[] NOT NULL DEFAULT '{}',
  hosts text[] NOT NULL DEFAULT '{}',
  services text[] NOT NULL DEFAULT '{}',
  consent text[] NOT NULL DEFAULT '{}',
  changes jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.monitor_snapshots TO authenticated;
GRANT ALL ON public.monitor_snapshots TO service_role;
ALTER TABLE public.monitor_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own snapshots select" ON public.monitor_snapshots FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE INDEX monitors_due_idx ON public.monitors (next_check_at);
CREATE INDEX monitor_snapshots_monitor_idx ON public.monitor_snapshots (monitor_id, created_at DESC);