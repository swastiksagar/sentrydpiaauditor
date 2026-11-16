import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dispatchWorkflowEvent, type WorkflowEventKind } from "@/lib/integrations.server";

export const dispatchEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      event: WorkflowEventKind;
      assessmentId: string;
      origin?: string;
      previousStatus?: string;
      previousRiskScore?: number;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    try {
      const { supabase } = context;
      const { data: assessment, error } = await supabase
        .from("assessments")
        .select("*")
        .eq("id", data.assessmentId)
        .maybeSingle();
      if (error) throw error;
      if (!assessment) throw new Error("Assessment not found");

      await dispatchWorkflowEvent(data.event, {
        ownerId: context.userId,
        assessment,
        origin: data.origin || process.env["SITE_URL"] || "http://localhost:8080",
        ...(data.previousStatus !== undefined ? { previousStatus: data.previousStatus } : {}),
        ...(data.previousRiskScore !== undefined
          ? { previousRiskScore: data.previousRiskScore }
          : {}),
      });
    } catch (error) {
      console.error("Workflow dispatch failed:", (error as Error).message);
    }

    return { ok: true };
  });
