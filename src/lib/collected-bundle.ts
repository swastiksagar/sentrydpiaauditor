import type { CrawlResult, CrawledPage } from "@/lib/auth-crawl";
import type { CollectedBundle, CollectedPage } from "@/lib/collector-snippet";

function isPage(value: unknown): value is CollectedPage {
  const page = value as CollectedPage | null;
  return Boolean(page && typeof page.url === "string" && typeof page.text === "string");
}

export function isCollectedBundle(value: unknown): value is CollectedBundle {
  const bundle = value as CollectedBundle | null;
  return Boolean(
    bundle &&
    (bundle.v === 1 || typeof bundle.v === "undefined") &&
    Array.isArray(bundle.pages) &&
    bundle.pages.every(isPage),
  );
}

/** Turns a collected bundle into the same shape the normal crawlers return. */
export function bundleToCrawlResult(bundle: CollectedBundle): CrawlResult {
  const pages: CrawledPage[] = [];
  const parts: string[] = [];

  for (const page of bundle.pages) {
    const text = page.text.slice(0, 12000);
    pages.push({
      url: page.url,
      title: page.title || page.url,
      chars: text.length,
      authenticated: true,
    });
    parts.push(
      `# ${page.title || page.url}\n${page.url}\n${page.signals ? `${page.signals}\n` : ""}${text}`,
    );
  }

  return {
    site: bundle.site || "Collected application",
    pages,
    text: parts.join("\n\n").slice(0, 120000),
    loginStatus: "signed_in",
  };
}

export function parseBundle(input: string): CrawlResult {
  let value: unknown;
  try {
    value = JSON.parse(input.trim());
  } catch {
    throw new Error(
      "That does not look like the collected result. Copy the whole thing from the sign-in window and paste it again.",
    );
  }
  if (!isCollectedBundle(value))
    throw new Error(
      "The pasted result is incomplete. Run the collector again and paste everything it copies.",
    );
  if (!value.pages.length)
    throw new Error(
      "The collector did not capture any pages. Make sure you are signed in before running it.",
    );
  return bundleToCrawlResult(value);
}
