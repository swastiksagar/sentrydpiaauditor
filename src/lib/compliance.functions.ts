import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ComplianceStatus, RegulationId } from "@/lib/frameworks";

export const getAssessmentCompliance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("assessment_compliance")
      .select("*")
      .eq("assessment_id", data.assessmentId);

    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const saveAssessmentCompliance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      assessmentId: string;
      regulation: RegulationId;
      requirementKey: string;
      status: ComplianceStatus;
      evidence?: string | undefined;
      notes?: string | undefined;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { data: upserted, error } = await context.supabase
      .from("assessment_compliance")
      .upsert(
        {
          assessment_id: data.assessmentId,
          owner_id: context.userId,
          regulation: data.regulation,
          requirement_key: data.requirementKey,
          status: data.status,
          evidence: data.evidence || null,
          notes: data.notes || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "assessment_id,regulation,requirement_key" },
      )
      .select()
      .single();

    if (error) throw new Error(error.message);
    return upserted;
  });

export const updateAssessmentRegulations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string; regulations: string[] }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("assessments")
      .update({
        regulations: data.regulations,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.assessmentId);

    if (error) throw new Error(error.message);

    await context.supabase.from("activity_log").insert({
      assessment_id: data.assessmentId,
      owner_id: context.userId,
      action: "Updated compliance frameworks",
      detail: data.regulations.join(", ").toUpperCase(),
    });

    return { ok: true, regulations: data.regulations };
  });
