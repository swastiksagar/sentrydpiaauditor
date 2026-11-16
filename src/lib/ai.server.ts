const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3.8-flash";

export async function askJson<T>(
  system: string,
  user: string,
  ownerId?: string,
  timeoutMs = 120_000,
): Promise<T> {
  const { loadAiConfig } = await import("@/lib/ai-settings.server");
  const custom = await loadAiConfig(ownerId);

  let url = custom ? `${custom.url}/chat/completions` : GATEWAY;
  let key = custom ? custom.key : process.env["LOVABLE_API_KEY"];
  let model = custom ? custom.model : MODEL;

  // Support standard API keys from environment if LOVABLE_API_KEY is not configured
  if (!key && !custom) {
    if (process.env["GEMINI_API_KEY"]) {
      key = process.env["GEMINI_API_KEY"];
      url = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
      model = "gemini-2.5-flash";
    } else if (process.env["OPENAI_API_KEY"]) {
      key = process.env["OPENAI_API_KEY"];
      url = "https://api.openai.com/v1/chat/completions";
      model = "gpt-4o-mini";
    }
  }

  if (!key && !custom) {
    throw new Error(
      "AI is not configured for this project. Please set GEMINI_API_KEY or OPENAI_API_KEY in your .env or configure a provider in Settings.",
    );
  }

  const { providerHeaders, explainProviderError, isLocalOrLan } = await import(
    "@/lib/ai-settings.server"
  );
  const isLocal = isLocalOrLan(url);
  const effectiveTimeout =
    isLocal && timeoutMs >= 120_000 ? Math.max(timeoutMs, 180_000) : timeoutMs;

  const call = (u: string, k: string | undefined, m: string, jsonMode = true, tMs = effectiveTimeout) => {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, tMs);
    return fetch(u, {
      method: "POST",
      headers:
        u === GATEWAY
          ? { "Content-Type": "application/json", ...(k ? { Authorization: `Bearer ${k}` } : {}) }
          : providerHeaders(k),
      body: JSON.stringify({
        model: m,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
        messages: [
          {
            role: "system",
            content: jsonMode
              ? `${system}\n\nIMPORTANT: Return valid raw JSON only. Do not include markdown code fences, thought tags, conversational text, or explanations.`
              : `${system}\n\nReply with a single valid JSON object only — no prose, no code fences.`,
          },
          { role: "user", content: user },
        ],
      }),
      signal: controller.signal,
    })
      .catch((err) => {
        if (timedOut) {
          throw new Error(
            `AI request timed out after ${Math.round(tMs / 1000)}s while generating response. Please try again or check your model/provider latency.`,
          );
        }
        throw err;
      })
      .finally(() => clearTimeout(timer));
  };

  const busy = (status: number) => status === 429 || status >= 500;

  const retryDelay = (response: Response, attempt: number) => {
    const retryAfter = response.headers.get("retry-after");
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 12_000);
      const dateDelay = Date.parse(retryAfter) - Date.now();
      if (Number.isFinite(dateDelay) && dateDelay > 0) return Math.min(dateDelay, 12_000);
    }
    const jitter = Math.floor(Math.random() * 500);
    return Math.min(1500 * 2 ** attempt + jitter, 12_000);
  };

  // A daily/plan quota (e.g. Gemini free tier) won't clear within seconds — don't retry it.
  const quotaExhausted = async (res: Response) =>
    res.status === 429 && /quota|RESOURCE_EXHAUSTED/i.test(await res.clone().text());

  const attemptWithRetries = async (u: string, k: string | undefined, m: string, tMs = effectiveTimeout) => {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await call(u, k, m, true, tMs);
        if (!busy(res.status)) return res;
        if (await quotaExhausted(res)) return res;
        await new Promise((resolve) => setTimeout(resolve, retryDelay(res, attempt)));
      } catch (err: unknown) {
        lastError = err;
        const isAbort = (err as Error)?.name === "AbortError" || /abort/i.test(String(err));
        if (attempt < 2 && isAbort) {
          console.warn(`[AI Engine] Attempt ${attempt + 1} connection interrupted or timed out. Retrying with fresh connection...`);
          await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }
    if (lastError) throw lastError;
    throw new Error("AI request failed after multiple retries.");
  };

  // Gemini (and some other OpenAI-compatible APIs) reject json_object mode or retire model names.
  // Recover automatically instead of failing the draft.
  const attemptSmart = async (u: string, k: string | undefined, m: string) => {
    const res = await attemptWithRetries(u, k, m, effectiveTimeout);
    if (res.ok || busy(res.status)) return res;

    const body = await res.clone().text();

    // A retired/renamed model: Google's 404 names the replacement. Try it, then
    // known current models, then whatever the provider actually lists.
    if (res.status === 404 || res.status === 400) {
      const suggested =
        body
          .match(/models\/([A-Za-z0-9._-]+)/g)
          ?.map((s) => s.replace(/^models\//, ""))
          .filter((id) => id !== m) ?? [];

      const candidates = [
        ...new Set([
          ...suggested,
          "gemini-2.5-flash",
          "gemini-1.5-flash",
          "gemini-3.6-flash",
          "gemini-flash-latest",
        ]),
      ].filter((id) => id !== m);

      for (const candidate of candidates) {
        const retry = await attemptWithRetries(u, k, candidate, effectiveTimeout);
        if (retry.ok) return retry;
        if (busy(retry.status)) return retry;
      }

      // Last resort: ask the provider which models it has and use a flash-style one.
      try {
        const listed = await fetch(`${u.replace(/\/chat\/completions$/, "")}/models`, {
          headers: k ? { Authorization: `Bearer ${k}` } : {},
        });
        if (listed.ok) {
          const data = (await listed.json()) as { data?: { id?: string }[] };
          const ids = (data.data ?? [])
            .map((entry) => (entry.id ?? "").replace(/^models\//, ""))
            .filter(Boolean);
          const pick =
            ids.find((id) => /flash/i.test(id) && !/embed|image|tts|vision|live/i.test(id)) ??
            ids[0];
          if (pick && pick !== m && !candidates.includes(pick)) {
            const retry = await attemptWithRetries(u, k, pick, effectiveTimeout);
            if (retry.ok) return retry;
          }
        }
      } catch {
        // ignore discovery failures; fall through to the original error
      }
    }

    // json_object mode unsupported for this model — ask for JSON in the prompt instead.
    if (res.status === 400 || res.status === 422) {
      const plain = await call(u, k, m, false, effectiveTimeout);
      if (plain.ok) return plain;
    }
    return res;
  };

  let usingCustom = Boolean(custom);
  let response = await attemptSmart(url, key, model);

  // Only a transient overload may fall back. Terminal provider responses must
  // retain their original status and message without switching providers.
  const builtInKey = process.env["LOVABLE_API_KEY"];
  if (usingCustom && busy(response.status) && builtInKey) {
    const fallback = await attemptWithRetries(GATEWAY, builtInKey, MODEL, effectiveTimeout);
    if (fallback.ok) {
      response = fallback;
      usingCustom = false;
    }
  }

  if (!response.ok) {
    const body = await response.text();
    if (usingCustom && response.status === 429 && /quota|RESOURCE_EXHAUSTED/i.test(body)) {
      const wait = body.match(/retry in ([0-9hms.]+)/i)?.[1]?.replace(/\.\d+s$/, "s");
      throw new Error(
        `Your own AI key has used up its quota${/free_tier/i.test(body) ? " (Google's free tier allows only about 20 requests per model per day)" : ""}${wait ? ` — it resets in about ${wait}` : ""}. Switch to the built-in AI or another model in Profile → AI provider, or enable billing on your key.`,
      );
    }
    if (busy(response.status))
      throw new Error(
        "The AI provider is still busy after several spaced retries. Your saved work is safe; try this section again later.",
      );
    if (usingCustom) throw new Error(explainProviderError(response.status, body, url));
    if (response.status === 402)
      throw new Error("AI credits are exhausted for this workspace. Add credits to continue.");
    throw new Error(`AI request failed (${response.status}): ${body.slice(0, 300)}`);
  }

  const raw = await response.text();
  let payload: { choices?: { message?: { content?: string } }[] };
  try {
    payload = JSON.parse(raw) as typeof payload;
  } catch {
    if (usingCustom) {
      throw new Error(
        `Your own AI provider returned a web page instead of an answer. Check the provider address in Profile → AI provider — it should be the API base, for example https://api.openai.com/v1 (address used: ${url}).`,
      );
    }
    throw new Error("The AI service returned an unexpected response. Try again in a moment.");
  }
  const content = payload.choices?.[0]?.message?.content ?? "";
  return parseJsonFromAi<T>(content);
}

function cleanJsonCandidate(str: string): string {
  return str
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```(?:json|JSON)?/g, "")
    .replace(/```/g, "")
    .trim();
}

function repairJsonString(jsonStr: string): string {
  return jsonStr
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/,\s*([}\]])/g, "$1")
    .trim();
}

export function parseJsonFromAi<T>(content: string): T {
  if (!content || !content.trim()) {
    throw new Error("The AI returned an empty answer. Try again.");
  }

  // 1. Direct parse attempt
  try {
    return JSON.parse(content) as T;
  } catch {
    // continue
  }

  // 2. Clean reasoning blocks & code fences
  const cleaned = cleanJsonCandidate(content);
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // continue
  }

  // 3. Try to locate outermost { ... } or [ ... ]
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  const firstBracket = cleaned.indexOf("[");
  const lastBracket = cleaned.lastIndexOf("]");

  let snippet = "";
  if (firstBrace !== -1 && lastBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    snippet = cleaned.slice(firstBrace, lastBrace + 1);
  } else if (firstBracket !== -1 && lastBracket !== -1) {
    snippet = cleaned.slice(firstBracket, lastBracket + 1);
  }

  if (snippet) {
    try {
      return JSON.parse(snippet) as T;
    } catch {
      try {
        const repaired = repairJsonString(snippet);
        return JSON.parse(repaired) as T;
      } catch {
        // continue
      }
    }
  }

  // 4. Try repairing full cleaned string
  try {
    const repaired = repairJsonString(cleaned);
    return JSON.parse(repaired) as T;
  } catch {
    // continue
  }

  console.error("Failed to parse AI JSON response. Raw content was:\n", content);
  throw new Error("The AI returned an unexpected answer format. Try again.");
}
