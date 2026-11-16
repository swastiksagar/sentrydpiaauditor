import { exec } from "node:child_process";
import { promisify } from "node:util";
import { stripHtml, internalLinks, extractSignals } from "@/lib/crawl-shared";

const execAsync = promisify(exec);

export interface CrawleeStatus {
  installed: boolean;
  version?: string;
  error?: string;
}

export interface CrawleePageResult {
  ok: boolean;
  url: string;
  status?: number | undefined;
  title?: string | undefined;
  text?: string | undefined;
  signals?: string | undefined;
  links?: string[] | undefined;
  chars?: number | undefined;
  error?: string | undefined;
}

/** Check if Crawlee is installed in project */
export async function checkCrawleeInstalled(): Promise<CrawleeStatus> {
  try {
    const crawlee = await import("crawlee");
    if (typeof crawlee?.gotScraping === "function") {
      return { installed: true, version: "3.18.2" };
    }
    return { installed: false, error: "Crawlee module not found." };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { installed: false, error: msg };
  }
}

/** Install Crawlee via npm */
export async function installCrawlee(): Promise<{ ok: boolean; message: string }> {
  try {
    const { stdout, stderr } = await execAsync("npm install crawlee", {
      timeout: 120_000,
    });
    const check = await checkCrawleeInstalled();
    if (check.installed) {
      return {
        ok: true,
        message: `Crawlee v${check.version || "3.18.2"} installed successfully.`,
      };
    }
    return {
      ok: false,
      message: `Installation finished but import verification failed: ${stderr || stdout}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `Failed to install Crawlee: ${msg}` };
  }
}

/** Crawl a single page with Crawlee's gotScraping TLS & header emulator */
export async function crawlUrlWithCrawlee(
  url: string,
  options?: { timeout?: number },
): Promise<CrawleePageResult> {
  try {
    const { gotScraping } = await import("crawlee");
    const timeoutMs = (options?.timeout ?? 25) * 1000;
    
    const response = await gotScraping({
      url,
      timeout: { request: timeoutMs },
      headers: {
        "accept-language": "en-US,en;q=0.9",
      },
    });

    const finalUrl = response.url || url;
    const html = response.body || "";
    const status = response.statusCode || 200;

    // Extract title
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = (titleMatch ? titleMatch[1]?.trim() : "") || new URL(finalUrl).hostname;

    // Extract text
    const text = stripHtml(html).slice(0, 60_000);
    const signals = extractSignals(html);
    const base = new URL(finalUrl);
    const links = internalLinks(html, base);

    return {
      ok: true,
      url: finalUrl,
      status,
      title,
      text,
      signals,
      links: links.slice(0, 1000),
      chars: text.length,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      url,
      error: `Crawlee fetch failed: ${msg}`,
    };
  }
}
