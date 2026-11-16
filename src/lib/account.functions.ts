import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const OWNED_TABLES = [
  "activity_log",
  "assessment_answers",
  "assessment_controls",
  "assessment_risks",
  "documents",
  "integration_deliveries",
  "integrations",
  "workflow_rules",
  "api_keys",
  "assessments",
] as const;

/** Permanently deletes the signed-in user's workspace data and their login. */
export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    for (const table of OWNED_TABLES) {
      await supabaseAdmin.from(table).delete().eq("owner_id", userId);
    }
    await supabaseAdmin.from("profiles").delete().eq("id", userId);

    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
