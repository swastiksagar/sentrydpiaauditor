import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

const BATCH = 3;

export const Route = createFileRoute("/api/public/jobs/monitor")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { runMonitorCheck } = await import("@/lib/monitor.server");
        const now = new Date().toISOString();
        const { data: due } = await supabaseAdmin
          .from("monitors")
          .select("*")
          .neq("frequency", "off")
          .lte("next_check_at", now)
          .or(`lease_until.is.null,lease_until.lt.${now}`)
          .order("next_check_at", { ascending: true })
          .limit(BATCH);

        const origin = new URL(request.url).origin;
        const results = [];
        for (const monitor of due ?? []) {
          // Lease the row so an overlapping run skips it.
          const lease = new Date(Date.now() + 5 * 60_000).toISOString();
          const { data: claimed } = await supabaseAdmin
            .from("monitors")
            .update({ lease_until: lease })
            .eq("id", monitor.id)
            .or(`lease_until.is.null,lease_until.lt.${now}`)
            .select("id");
          if (!claimed?.length) continue;
          const result = await runMonitorCheck(supabaseAdmin, monitor, origin);
          results.push({ id: monitor.id, ok: result.ok });
        }
        return Response.json({ checked: results.length });
      },
    },
  },
});
