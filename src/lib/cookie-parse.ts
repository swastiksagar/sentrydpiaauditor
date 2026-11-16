/**
 * Turns whatever a user copies out of their browser into one clean
 * `name=value; name2=value2` cookie header. Client and server safe.
 */

export type ParsedCookies = {
  /** Ready-to-send Cookie header value. */
  header: string;
  /** Cookie names that made it in, for the preview. */
  names: string[];
};

type CookiePair = { name: string; value: string; domain?: string };

const ATTRS = new Set([
  "path",
  "domain",
  "expires",
  "max-age",
  "samesite",
  "secure",
  "httponly",
  "partitioned",
  "priority",
]);

function hostMatches(cookieDomain: string | undefined, host: string): boolean {
  if (!cookieDomain) return true;
  const d = cookieDomain.replace(/^\./, "").toLowerCase();
  const h = host.toLowerCase();
  return h === d || h.endsWith(`.${d}`);
}

function fromJson(text: string): CookiePair[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const list = Array.isArray(data) ? data : [data];
  const out: CookiePair[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") return null;
    const rec = item as Record<string, unknown>;
    const name = rec["name"];
    const value = rec["value"];
    const domain = rec["domain"];
    if (typeof name !== "string" || value === undefined) return null;
    out.push({ name, value: String(value), ...(typeof domain === "string" ? { domain } : {}) });
  }
  return out.length ? out : null;
}

function fromNetscapeLine(line: string): CookiePair | null {
  const parts = line.split("\t");
  if (parts.length < 7) return null;
  return { domain: parts[0]!, name: parts[5]!.trim(), value: parts.slice(6).join("\t").trim() };
}

function fromSetCookieLine(line: string): CookiePair | null {
  const first = line.split(";")[0]?.trim() ?? "";
  const eq = first.indexOf("=");
  if (eq <= 0) return null;
  return { name: first.slice(0, eq).trim(), value: first.slice(eq + 1).trim() };
}

function fromHeaderString(text: string): CookiePair[] {
  return text
    .split(";")
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .filter((chunk) => !ATTRS.has(chunk.split("=")[0]!.trim().toLowerCase()))
    .map((chunk) => {
      const eq = chunk.indexOf("=");
      if (eq <= 0) return null;
      return { name: chunk.slice(0, eq).trim(), value: chunk.slice(eq + 1).trim() };
    })
    .filter((p): p is CookiePair => Boolean(p && p.name));
}

/**
 * Detects the pasted format (JSON export, Set-Cookie lines, Netscape file,
 * or a plain cookie header) and normalizes it. Returns null when nothing
 * cookie-like is found.
 */
export function parseCookieInput(input: string, targetHost?: string): ParsedCookies | null {
  const text = input.trim();
  if (!text) return null;

  let pairs: CookiePair[] | null = fromJson(text);

  if (!pairs) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));
    if (lines.length > 1 || /^set-cookie\s*:/i.test(lines[0] ?? "") || lines[0]?.includes("\t")) {
      const collected: CookiePair[] = [];
      for (const line of lines) {
        const cleaned = line.replace(/^set-cookie\s*:\s*/i, "");
        const pair = cleaned.includes("\t")
          ? fromNetscapeLine(cleaned)
          : fromSetCookieLine(cleaned);
        if (pair && pair.name) collected.push(pair);
      }
      if (collected.length) pairs = collected;
    }
  }

  if (!pairs) pairs = fromHeaderString(text.replace(/^cookie\s*:\s*/i, ""));

  const seen = new Set<string>();
  const kept = pairs.filter((p) => {
    const key = p.name;
    if (seen.has(key)) return false;
    seen.add(key);
    return p.name.length > 0 && hostMatches(p.domain, targetHost ?? "");
  });

  if (!kept.length) return null;
  return {
    header: kept.map((p) => `${p.name}=${p.value}`).join("; "),
    names: kept.map((p) => p.name),
  };
}
