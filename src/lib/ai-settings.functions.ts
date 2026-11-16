import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AiSettings = {
  provider: "lovable" | "custom";
  base_url: string;
  model: string;
  key_hint: string | null;
};

function mask(key: string | null) {
  if (!key) return null;
  return `••••${key.slice(-4)}`;
}

export const getAiSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AiSettings> => {
    const { getLocalAiSettings } = await import("@/lib/ai-settings.server");
    let data: {
      provider?: string;
      base_url?: string | null;
      model?: string | null;
      api_key?: string | null;
    } | null = null;

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const res = await supabaseAdmin
        .from("ai_settings")
        .select("provider, base_url, model, api_key")
        .eq("owner_id", context.userId)
        .maybeSingle();
      data = res.data;
    } catch {
      // Supabase query fallback
    }

    if (!data) {
      data = getLocalAiSettings();
    }

    return {
      provider: (data?.provider as AiSettings["provider"]) ?? "lovable",
      base_url: data?.base_url ?? "",
      model: data?.model ?? "",
      key_hint: mask(data?.api_key ?? null),
    };
  });

export const saveAiSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      provider: "lovable" | "custom";
      base_url?: string;
      model?: string;
      api_key?: string;
    }) => ({
      provider: input.provider === "custom" ? ("custom" as const) : ("lovable" as const),
      base_url: String(input.base_url ?? "")
        .trim()
        .slice(0, 300),
      model: String(input.model ?? "")
        .trim()
        .slice(0, 120),
      api_key: String(input.api_key ?? "")
        .trim()
        .slice(0, 400),
    }),
  )
  .handler(async ({ data, context }) => {
    const { normalizeBaseUrl, normalizeModel, setLocalAiSettings, isLocalOrLan } =
      await import("@/lib/ai-settings.server");
    data = {
      ...data,
      base_url: normalizeBaseUrl(data.base_url),
      model: normalizeModel(data.model),
    };

    let existingApiKey: string | null = null;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: existing } = await supabaseAdmin
        .from("ai_settings")
        .select("api_key")
        .eq("owner_id", context.userId)
        .maybeSingle();
      existingApiKey = existing?.api_key ?? null;
    } catch {
      // ignore
    }

    const isLocal = isLocalOrLan(data.base_url);

    if (data.provider === "custom") {
      if (!data.base_url)
        throw new Error("Enter the provider address (e.g. http://192.168.1.50:11434).");
      if (!/^https?:\/\//i.test(data.base_url))
        throw new Error("Enter the provider address starting with http:// or https://.");
      if (!data.model) throw new Error("Enter or select the model name to use.");
    }

    const apiKey = data.api_key || existingApiKey || null;
    if (data.provider === "custom" && !apiKey && !isLocal)
      throw new Error("Enter your provider key.");

    setLocalAiSettings({
      provider: data.provider,
      base_url: data.base_url,
      model: data.model,
      api_key: apiKey,
    });

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("ai_settings").upsert(
        {
          owner_id: context.userId,
          provider: data.provider,
          base_url: data.base_url || null,
          model: data.model || null,
          api_key: apiKey,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "owner_id" },
      );
    } catch {
      // Fallback already saved in local memory
    }

    return { ok: true };
  });

/** Lists the models the user's provider actually offers (works for Gemini, OpenAI, OpenRouter, Ollama). */
export const listAiModels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { base_url?: string; api_key?: string }) => ({
    base_url: String(input.base_url ?? "")
      .trim()
      .slice(0, 300),
    api_key: String(input.api_key ?? "")
      .trim()
      .slice(0, 400),
  }))
  .handler(async ({ data, context }): Promise<{ models: string[]; current?: string | null }> => {
    const { normalizeBaseUrl, getLocalAiSettings, isLocalOrLan } =
      await import("@/lib/ai-settings.server");

    let saved: { base_url?: string | null; api_key?: string | null } | null = null;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const res = await supabaseAdmin
        .from("ai_settings")
        .select("base_url, api_key")
        .eq("owner_id", context.userId)
        .maybeSingle();
      saved = res.data;
    } catch {
      // ignore
    }

    if (!saved) {
      saved = getLocalAiSettings();
    }

    const url = normalizeBaseUrl(data.base_url || saved?.base_url || "");
    const key = data.api_key || saved?.api_key || "";
    if (!url) throw new Error("Enter the provider address first.");

    let models: string[] = [];
    let current: string | null = null;

    // Check if this is an Ollama endpoint (by port, name, or LAN IP)
    const isOllama = /:11434|ollama/i.test(url) || isLocalOrLan(url);
    if (isOllama) {
      const rootUrl = url.replace(/\/v1\/?$/i, "").replace(/\/chat\/completions\/?$/i, "");
      try {
        const tagsRes = await fetch(`${rootUrl}/api/tags`, {
          signal: AbortSignal.timeout(6000),
        });
        if (tagsRes.ok) {
          const tagsData = (await tagsRes.json()) as {
            models?: { name?: string; model?: string }[];
          };
          models = (tagsData.models ?? [])
            .map((m) => m.name || m.model || "")
            .filter(Boolean)
            .sort();
        }
      } catch {
        // Tag query failed, will try /v1/models below
      }

      try {
        const psRes = await fetch(`${rootUrl}/api/ps`, {
          signal: AbortSignal.timeout(3000),
        });
        if (psRes.ok) {
          const psData = (await psRes.json()) as { models?: { name?: string; model?: string }[] };
          current = psData.models?.[0]?.name || psData.models?.[0]?.model || null;
        }
      } catch {
        // ignore ps error
      }
    }

    // Try standard OpenAI /models endpoint if tags didn't find anything
    if (!models.length) {
      try {
        const modelsUrl = url.endsWith("/v1")
          ? `${url}/models`
          : `${url.replace(/\/+$/, "")}/models`;
        const response = await fetch(modelsUrl, {
          headers: key ? { Authorization: `Bearer ${key}` } : {},
          signal: AbortSignal.timeout(6000),
        });
        if (response.ok) {
          const payload = (await response.json()) as { data?: { id?: string }[] };
          const isGemini = /generativelanguage\.googleapis\.com/i.test(url);
          models = (payload.data ?? [])
            .map((entry) => String(entry.id ?? "").replace(/^models\//, ""))
            .filter(Boolean)
            .filter(
              (id) =>
                !isGemini ||
                !/embed|aqa|image|imagen|tts|speech|audio|live|vision-native|robotics/i.test(id),
            )
            .sort();
        }
      } catch {
        // ignore
      }
    }

    if (!models.length) {
      if (isOllama) {
        throw new Error(
          `Could not reach Ollama or no models found at ${url}. Make sure Ollama is running with OLLAMA_HOST=0.0.0.0 and has at least one model (e.g. "ollama run llama3.1").`,
        );
      }
      throw new Error(
        `Your provider at ${url} returned no text models. Check the address and API key.`,
      );
    }

    return { models, current };
  });

/** Tests what is typed in the form (falls back to saved values), so unsaved changes can be checked first. */
export const testAiSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (
      input:
        | { provider?: "lovable" | "custom"; base_url?: string; model?: string; api_key?: string }
        | undefined,
    ) => ({
      provider: input?.provider,
      base_url: String(input?.base_url ?? "")
        .trim()
        .slice(0, 300),
      model: String(input?.model ?? "")
        .trim()
        .slice(0, 120),
      api_key: String(input?.api_key ?? "")
        .trim()
        .slice(0, 400),
    }),
  )
  .handler(async ({ data, context }) => {
    const {
      normalizeBaseUrl,
      normalizeModel,
      providerHeaders,
      explainProviderError,
      getLocalAiSettings,
    } = await import("@/lib/ai-settings.server");

    if (data.provider === "lovable") return { ok: true, message: "Using the built-in AI." };

    let saved: {
      provider?: string;
      base_url?: string | null;
      model?: string | null;
      api_key?: string | null;
    } | null = null;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const res = await supabaseAdmin
        .from("ai_settings")
        .select("provider, base_url, model, api_key")
        .eq("owner_id", context.userId)
        .maybeSingle();
      saved = res.data;
    } catch {
      // ignore
    }

    if (!saved) {
      saved = getLocalAiSettings();
    }

    if (!data.provider && saved?.provider !== "custom")
      return { ok: true, message: "Using the built-in AI." };

    const url = normalizeBaseUrl(data.base_url || saved?.base_url || "");
    const model = normalizeModel(data.model || saved?.model || "");
    const key = data.api_key || saved?.api_key || undefined;
    if (!url || !model)
      return { ok: false, message: "Enter the provider address and model name first." };

    let response: Response;
    try {
      response = await fetch(`${url}/chat/completions`, {
        method: "POST",
        headers: providerHeaders(key),
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: "Reply with the single word: ok" }],
        }),
        signal: AbortSignal.timeout(10000),
      });
    } catch (err) {
      return {
        ok: false,
        message: explainProviderError(0, err instanceof Error ? err.message : "", url),
      };
    }

    if (!response.ok) {
      const body = await response.text();
      return { ok: false, message: explainProviderError(response.status, body, url) };
    }
    const text = await response.text();
    if (/<html/i.test(text.slice(0, 200)))
      return {
        ok: false,
        message:
          "The address returned a web page instead of an AI answer. Make sure it ends with /v1.",
      };
    return {
      ok: true,
      message: `Connected — ${model} answered successfully. Click Save changes to use it.`,
    };
  });
