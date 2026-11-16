export type AiConfig = { url: string; key: string | undefined; model: string };

export const LOCAL_HOST =
  /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/i;

let localAiSettings: {
  provider: "lovable" | "custom";
  base_url: string;
  model: string;
  api_key: string | null;
} | null = null;

export function getLocalAiSettings() {
  return localAiSettings;
}

export function setLocalAiSettings(settings: {
  provider: "lovable" | "custom";
  base_url: string;
  model: string;
  api_key: string | null;
}) {
  localAiSettings = settings;
}

export function isPrivateNetworkUrl(_url: string) {
  // Allow all local and private network addresses (LAN / home / office servers)
  return false;
}

export function isLocalOrLan(url: string): boolean {
  return (
    LOCAL_HOST.test(url.trim()) ||
    /:11434/.test(url) ||
    /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url.trim())
  );
}

/** Headers for the user's own provider. The ngrok header skips its browser warning page, which otherwise breaks API calls. */
export function providerHeaders(key: string | undefined): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
    "User-Agent": "SentryDPIA/1.0",
    ...(key ? { Authorization: `Bearer ${key}` } : {}),
  };
}

/** Turns a refused provider request into a plain explanation with the fix. */
export function explainProviderError(status: number, body: string, url: string): string {
  const snippet = body.replace(/\s+/g, " ").trim().slice(0, 200);
  const looksOllama = /:11434|ollama|ngrok|trycloudflare|loca\.lt|localtunnel/i.test(url);
  if (isLocalOrLan(url)) {
    return `Could not reach Ollama at ${url}. Make sure Ollama is running on the host/server with OLLAMA_HOST=0.0.0.0 and OLLAMA_ORIGINS=*, and that port 11434 is reachable across your network. ${snippet}`.trim();
  }
  if (status === 403 && looksOllama) {
    return "Ollama refused the request (403). Ensure Ollama is started with OLLAMA_ORIGINS=* and OLLAMA_HOST=0.0.0.0.";
  }
  if (status === 404 && looksOllama) {
    return `Ollama could not find that model or address (404). Make sure the address ends with /v1 and the model name matches one from "ollama list". ${snippet}`.trim();
  }
  if (status === 401 || status === 403) {
    return `Your AI provider refused the request (${status}). Check the API key and that your account can use this model. ${snippet}`.trim();
  }
  return `Your own AI provider failed (${status}): ${snippet}`.trim();
}

/** Formats the base URL, ensuring scheme and /v1 for Ollama/OpenAI endpoints. */
export function normalizeBaseUrl(raw: string): string {
  let url = String(raw ?? "")
    .trim()
    .replace(/\/+$/, "");
  if (!url) return url;
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  url = url.replace(/\/chat\/completions$/i, "");
  if (/generativelanguage\.googleapis\.com/i.test(url)) {
    url = url
      .replace(/\/v1beta(\/openai)?$/i, "")
      .replace(/\/v1$/i, "")
      .replace(/\/+$/, "");
    url = `${url}/v1beta/openai`;
  } else if (isLocalOrLan(url) && !/\/v1$/i.test(url)) {
    url = `${url}/v1`;
  }
  return url;
}

/** Gemini model ids are sometimes copied as "models/gemini-…"; the OpenAI-compatible API wants the bare id. */
export function normalizeModel(raw: string): string {
  return String(raw ?? "")
    .trim()
    .replace(/^models\//i, "");
}

/** Returns the signed-in user's own AI provider settings, or null to use the built-in provider. */
export async function loadAiConfig(ownerId?: string): Promise<AiConfig | null> {
  const targetId = ownerId ?? "00000000-0000-0000-0000-000000000001";
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("ai_settings")
      .select("provider, base_url, model, api_key")
      .eq("owner_id", targetId)
      .maybeSingle();

    if (data && data.provider === "custom" && data.base_url && data.model) {
      if (data.api_key || isLocalOrLan(data.base_url)) {
        return {
          url: normalizeBaseUrl(data.base_url),
          key: data.api_key ?? undefined,
          model: normalizeModel(data.model),
        };
      }
    }
  } catch {
    // If Supabase query fails, fall back to in-memory local settings
  }

  if (
    localAiSettings &&
    localAiSettings.provider === "custom" &&
    localAiSettings.base_url &&
    localAiSettings.model
  ) {
    return {
      url: normalizeBaseUrl(localAiSettings.base_url),
      key: localAiSettings.api_key ?? undefined,
      model: normalizeModel(localAiSettings.model),
    };
  }

  return null;
}
