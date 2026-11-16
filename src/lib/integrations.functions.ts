import { createServerFn } from "@tanstack/react-start";
import type { Json } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { syncDataCatalog, type WorkflowEventKind } from "@/lib/integrations.server";

export const saveIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      provider: string;
      connected: boolean;
      endpoint: string;
      config?: Record<string, unknown>;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("integrations").upsert(
      {
        owner_id: context.userId,
        provider: data.provider,
        connected: data.connected,
        endpoint: data.endpoint,
        config: (data.config ?? {}) as Json,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "owner_id,provider" },
    );
    if (error) throw error;
    return { ok: true };
  });

export const testIntegration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { provider: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("integrations")
      .select("*")
      .eq("owner_id", context.userId)
      .eq("provider", data.provider)
      .maybeSingle();
    if (error) throw error;
    if (!row || !row.connected) throw new Error("Integration is not connected");

    switch (data.provider) {
      case "webhook": {
        const secret = String((row.config as Record<string, unknown>)?.["secret"] ?? "");
        const payload = {
          event: "test",
          message: "Sentry DPIA webhook test",
          timestamp: new Date().toISOString(),
        };
        const body = JSON.stringify(payload);
        const { createHmac } = await import("crypto");
        const signature = createHmac("sha256", secret || "")
          .update(body)
          .digest("hex");
        const response = await fetch(row.endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-dpia-signature": signature,
            "x-dpia-event": "test",
          },
          body,
        });
        const responseBody = await response.text().catch(() => "");
        if (!response.ok) throw new Error(`Webhook returned ${response.status}: ${responseBody}`);
        return { ok: true, status: response.status };
      }
      case "slack": {
        const response = await fetch(row.endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: "Sentry DPIA Slack connection test" }),
        });
        const responseBody = await response.text().catch(() => "");
        if (!response.ok) throw new Error(`Slack returned ${response.status}: ${responseBody}`);
        return { ok: true, status: response.status };
      }
      case "jira": {
        const cfg = (row.config ?? {}) as Record<string, unknown>;
        const baseUrl = String(row.endpoint).replace(/\/$/, "");
        const email = String(cfg["email"] ?? "");
        const token = String(cfg["token"] ?? "");
        const missing = [
          ...(baseUrl ? [] : ["base URL"]),
          ...(email ? [] : ["user email"]),
          ...(token ? [] : ["API token"]),
        ];
        if (missing.length > 0) {
          return {
            ok: false,
            status: null,
            error: `Jira is missing: ${missing.join(", ")}. Fill in every field and select Save changes.`,
          };
        }
        try {
          const response = await fetch(`${baseUrl}/rest/api/2/myself`, {
            headers: {
              authorization: `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`,
            },
          });
          if (!response.ok) {
            const detail =
              response.status === 401 || response.status === 403
                ? "Check the Jira user email and API token."
                : "Check the Jira base URL and try again.";
            return {
              ok: false,
              status: response.status,
              error: `Jira returned ${response.status}. ${detail}`,
            };
          }
          return { ok: true, status: response.status };
        } catch {
          return {
            ok: false,
            status: null,
            error: "Jira could not be reached. Check the base URL and try again.",
          };
        }
      }
      case "catalog": {
        await syncDataCatalog(row);
        return { ok: true };
      }
      default:
        throw new Error("Unknown provider");
    }
  });

export const syncCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { provider: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("integrations")
      .select("*")
      .eq("owner_id", context.userId)
      .eq("provider", data.provider)
      .maybeSingle();
    if (error) throw error;
    if (!row || !row.connected) throw new Error("Catalog integration is not connected");
    const result = await syncDataCatalog(row);
    return { ok: true, result: JSON.stringify(result) };
  });

export const createWorkflowRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      name: string;
      event: WorkflowEventKind;
      condition_field: string;
      condition_op: string;
      condition_value: string;
      action: string;
      action_config?: Record<string, unknown>;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("workflow_rules").insert({
      owner_id: context.userId,
      name: data.name,
      event: data.event,
      condition_field: data.condition_field,
      condition_op: data.condition_op,
      condition_value: data.condition_value,
      action: data.action,
      action_config: (data.action_config ?? {}) as Json,
    });
    if (error) throw error;
    return { ok: true };
  });

export const updateWorkflowRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      id: string;
      name?: string;
      event?: WorkflowEventKind;
      condition_field?: string;
      condition_op?: string;
      condition_value?: string;
      action?: string;
      action_config?: Record<string, unknown>;
      enabled?: boolean;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { id, ...updates } = data;
    const patch: {
      updated_at: string;
      name?: string;
      event?: string;
      condition_field?: string;
      condition_op?: string;
      condition_value?: string;
      action?: string;
      action_config?: Json;
      enabled?: boolean;
    } = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) patch.name = updates.name;
    if (updates.event !== undefined) patch.event = updates.event;
    if (updates.condition_field !== undefined) patch.condition_field = updates.condition_field;
    if (updates.condition_op !== undefined) patch.condition_op = updates.condition_op;
    if (updates.condition_value !== undefined) patch.condition_value = updates.condition_value;
    if (updates.action !== undefined) patch.action = updates.action;
    if (updates.action_config !== undefined) patch.action_config = updates.action_config as Json;
    if (updates.enabled !== undefined) patch.enabled = updates.enabled;
    const { error } = await supabase
      .from("workflow_rules")
      .update(patch)
      .eq("id", id)
      .eq("owner_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const deleteWorkflowRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("workflow_rules")
      .delete()
      .eq("id", data.id)
      .eq("owner_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });
