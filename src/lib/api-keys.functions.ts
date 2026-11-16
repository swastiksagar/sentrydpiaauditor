import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { name: string; kind: "secret" | "embed"; allowedOrigin?: string }) => ({
    name: String(input.name ?? "Integration key").slice(0, 80) || "Integration key",
    kind: input.kind === "embed" ? ("embed" as const) : ("secret" as const),
    allowedOrigin: String(input.allowedOrigin ?? "").slice(0, 200),
  }))
  .handler(async ({ data, context }) => {
    const { hashKey, newEmbedToken, newSecretKey } = await import("@/lib/api-keys.server");
    const value = data.kind === "embed" ? newEmbedToken() : newSecretKey();

    const row = {
      owner_id: context.userId,
      name: data.name,
      kind: data.kind,
      prefix: value.slice(0, 16),
      allowed_origin: data.allowedOrigin,
      embed_token: data.kind === "embed" ? value : null,
      key_hash: data.kind === "embed" ? null : await hashKey(value),
    };

    const { error } = await context.supabase.from("api_keys").insert(row);
    if (error) throw new Error(error.message);
    return { value, kind: data.kind };
  });
