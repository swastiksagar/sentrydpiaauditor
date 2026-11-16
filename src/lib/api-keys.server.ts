function toHex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes: number) {
  const array = new Uint8Array(bytes);
  crypto.getRandomValues(array);
  return [...array].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashKey(raw: string) {
  return toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)));
}

export function newSecretKey() {
  return `dpia_sk_${randomHex(24)}`;
}

export function newEmbedToken() {
  return `dpia_pk_${randomHex(16)}`;
}

export type ResolvedKey = {
  id: string;
  ownerId: string;
  kind: "secret" | "embed";
  allowedOrigin: string;
};

/** Resolve an API key or embed token to its owner. Returns null when unknown or revoked. */
export async function resolveApiKey(raw: string | null): Promise<ResolvedKey | null> {
  const value = (raw ?? "").trim();
  if (!value) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const query = value.startsWith("dpia_pk_")
    ? supabaseAdmin
        .from("api_keys")
        .select("id, owner_id, kind, allowed_origin, revoked")
        .eq("embed_token", value)
    : supabaseAdmin
        .from("api_keys")
        .select("id, owner_id, kind, allowed_origin, revoked")
        .eq("key_hash", await hashKey(value));

  const { data } = await query.maybeSingle();
  if (!data || data.revoked) return null;

  await supabaseAdmin
    .from("api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", data.id);
  return {
    id: data.id,
    ownerId: data.owner_id,
    kind: data.kind === "embed" ? "embed" : "secret",
    allowedOrigin: data.allowed_origin ?? "",
  };
}
