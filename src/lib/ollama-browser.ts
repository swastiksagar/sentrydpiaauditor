/** Talks to Ollama straight from the user's browser, so localhost / LAN addresses work. */
export function isLanAddress(url: string) {
  const trimmed = url.trim();
  return (
    /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/i.test(
      trimmed,
    ) ||
    /^(localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/i.test(
      trimmed,
    ) ||
    /:11434/.test(trimmed)
  );
}

function root(url: string) {
  let u = url
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/chat\/completions$/i, "")
    .replace(/\/v1$/i, "");
  if (!/^https?:\/\//i.test(u)) u = `http://${u}`;
  return u;
}

function explain(url: string, err: unknown): Error {
  const mixed =
    typeof window !== "undefined" &&
    window.location.protocol === "https:" &&
    /^http:/i.test(root(url)) &&
    !/localhost|127\.0\.0\.1/i.test(url);
  return new Error(
    mixed
      ? 'Your browser blocked the request because this site is https and Ollama is plain http on an IP address. Use http://localhost:11434 on the same computer, or allow "Insecure content" for this site in your browser\'s site settings. Also start Ollama with OLLAMA_HOST=0.0.0.0 and OLLAMA_ORIGINS=*.'
      : `Could not reach Ollama at ${root(url)}. Make sure it is running and started with OLLAMA_HOST=0.0.0.0 and OLLAMA_ORIGINS=* (${err instanceof Error ? err.message : "network error"}).`,
  );
}

/** Installed models plus the one currently loaded in memory (if any). */
export async function browserOllamaModels(
  url: string,
): Promise<{ models: string[]; current: string | null }> {
  const base = root(url);
  try {
    const tags = (await (await fetch(`${base}/api/tags`)).json()) as {
      models?: { name?: string }[];
    };
    const models = (tags.models ?? [])
      .map((m) => m.name ?? "")
      .filter(Boolean)
      .sort();
    let current: string | null = null;
    try {
      const ps = (await (await fetch(`${base}/api/ps`)).json()) as { models?: { name?: string }[] };
      current = ps.models?.[0]?.name ?? null;
    } catch {
      /* older Ollama */
    }
    if (!models.length)
      throw new Error("Ollama has no models installed. Run: ollama pull llama3.1");
    return { models, current };
  } catch (err) {
    if (err instanceof Error && /no models/.test(err.message)) throw err;
    throw explain(url, err);
  }
}

export async function browserOllamaTest(url: string, model: string): Promise<string> {
  const base = root(url);
  let res: Response;
  try {
    res = await fetch(`${base}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply with the single word: ok" }],
      }),
    });
  } catch (err) {
    throw explain(url, err);
  }
  if (!res.ok)
    throw new Error(`Ollama answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return `Your browser reached Ollama and ${model} answered.`;
}
