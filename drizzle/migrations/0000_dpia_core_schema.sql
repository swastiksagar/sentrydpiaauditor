-- profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY,
  email TEXT,
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles readable by authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid());

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- assessments
CREATE TABLE public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  reference TEXT NOT NULL,
  title TEXT NOT NULL,
  team TEXT NOT NULL DEFAULT 'Privacy team',
  description TEXT NOT NULL DEFAULT '',
  purpose TEXT NOT NULL DEFAULT '',
  data_subjects TEXT NOT NULL DEFAULT '',
  data_categories TEXT[] NOT NULL DEFAULT '{}',
  legal_basis TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  risk_score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ,
  approved_by UUID
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessments TO authenticated;
GRANT ALL ON public.assessments TO service_role;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own assessments select" ON public.assessments FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own assessments insert" ON public.assessments FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own assessments update" ON public.assessments FOR UPDATE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own assessments delete" ON public.assessments FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- answers
CREATE TABLE public.assessment_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  question_id TEXT NOT NULL,
  answer TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, question_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assessment_answers TO authenticated;
GRANT ALL ON public.assessment_answers TO service_role;
ALTER TABLE public.assessment_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own answers select" ON public.assessment_answers FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own answers insert" ON public.assessment_answers FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own answers update" ON public.assessment_answers FOR UPDATE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own answers delete" ON public.assessment_answers FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- documents
CREATE TABLE public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT '',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own documents select" ON public.documents FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own documents insert" ON public.documents FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own documents delete" ON public.documents FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- activity log
CREATE TABLE public.activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID REFERENCES public.assessments(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.activity_log TO authenticated;
GRANT ALL ON public.activity_log TO service_role;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own activity select" ON public.activity_log FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own activity insert" ON public.activity_log FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());

-- integrations
CREATE TABLE public.integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  provider TEXT NOT NULL,
  connected BOOLEAN NOT NULL DEFAULT false,
  endpoint TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, provider)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.integrations TO authenticated;
GRANT ALL ON public.integrations TO service_role;
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own integrations select" ON public.integrations FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own integrations insert" ON public.integrations FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own integrations update" ON public.integrations FOR UPDATE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own integrations delete" ON public.integrations FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE INDEX idx_assessments_owner ON public.assessments(owner_id, created_at DESC);
CREATE INDEX idx_answers_assessment ON public.assessment_answers(assessment_id);
CREATE INDEX idx_documents_assessment ON public.documents(assessment_id);
CREATE INDEX idx_activity_assessment ON public.activity_log(assessment_id, created_at DESC);