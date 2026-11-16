import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { nextCheckAt } from "@/lib/monitor";

export const saveMonitor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string; url: string; frequency: string }) => {
    const url = new URL(input.url.trim());
    if (!/^https?:$/.test(url.protocol))
      throw new Error("Enter a full website address starting with https://");
    if (!["off", "daily", "weekly", "monthly"].includes(input.frequency))
      throw new Error("Invalid frequency");
    return { assessmentId: input.assessmentId, url: url.toString(), frequency: input.frequency };
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("monitors").upsert(
      {
        assessment_id: data.assessmentId,
        owner_id: context.userId,
        url: data.url,
        frequency: data.frequency,
        next_check_at: nextCheckAt(data.frequency),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "assessment_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const checkMonitorNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string; origin?: string }) => input)
  .handler(async ({ data, context }) => {
    // Ownership verified through the user's own RLS-scoped client.
    const { data: monitor, error } = await context.supabase
      .from("monitors")
      .select("*")
      .eq("assessment_id", data.assessmentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!monitor) throw new Error("Turn on monitoring first.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { runMonitorCheck } = await import("@/lib/monitor.server");
    return runMonitorCheck(supabaseAdmin, monitor, data.origin || "http://localhost:8080");
  });

export const acknowledgeMonitor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string }) => input)
  .handler(async ({ data, context }) => {
    await context.supabase
      .from("monitors")
      .update({ changes_pending: false })
      .eq("assessment_id", data.assessmentId);
    return { ok: true };
  });
