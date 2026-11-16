-- 1. Trigger-only SECURITY DEFINER function must not be callable from the API
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- 2. profiles: restrict reads to the owner
DROP POLICY IF EXISTS "profiles readable by authenticated" ON public.profiles;
CREATE POLICY "own profile select" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

-- 3. api_keys: hide secret material, limit updatable columns
REVOKE SELECT, UPDATE ON public.api_keys FROM authenticated;
GRANT SELECT (id, owner_id, name, kind, prefix, allowed_origin, revoked, last_used_at, created_at)
  ON public.api_keys TO authenticated;
GRANT UPDATE (name, allowed_origin, revoked) ON public.api_keys TO authenticated;

-- 4. integration_deliveries: written only by trusted server code; hide payload bodies
REVOKE INSERT, SELECT ON public.integration_deliveries FROM authenticated;
DROP POLICY IF EXISTS "own deliveries insert" ON public.integration_deliveries;
GRANT SELECT (id, owner_id, integration_id, rule_id, assessment_id, provider, event, response_status, error, created_at)
  ON public.integration_deliveries TO authenticated;

-- 5. workflow_rules: action_config can hold secrets, keep it write-only for clients
REVOKE SELECT ON public.workflow_rules FROM authenticated;
GRANT SELECT (id, owner_id, name, event, condition_field, condition_op, condition_value, action, enabled, created_at, updated_at)
  ON public.workflow_rules TO authenticated;
