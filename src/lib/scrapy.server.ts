import { exec } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";

const execAsync = promisify(exec);

export interface ScrapyStatus {
  installed: boolean;
  version?: string;
  error?: string;
}

export interface ScrapyPageResult {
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

function getPythonCommand(): string {
  const cwd = process.cwd();
  const winVenv = path.join(cwd, ".venv", "Scripts", "python.exe");
  const unixVenv = path.join(cwd, ".venv", "bin", "python");
  if (fs.existsSync(winVenv)) return `"${winVenv}"`;
  if (fs.existsSync(unixVenv)) return `"${unixVenv}"`;
  return "python";
}

function getScriptPath(): string {
  return path.resolve(process.cwd(), "scripts", "scrapy_crawler.py");
}

function parseJsonBetweenDelimiters(stdout: string): unknown | null {
  const startMarker = "###JSON_OUTPUT_START###";
  const endMarker = "###JSON_OUTPUT_END###";
  const startIdx = stdout.indexOf(startMarker);
  const endIdx = stdout.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1) return null;
  const jsonStr = stdout.slice(startIdx + startMarker.length, endIdx);
  try {
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

/** Check if Scrapy is installed in the project environment */
export async function checkScrapyInstalled(): Promise<ScrapyStatus> {
  const script = getScriptPath();
  const py = getPythonCommand();
  try {
    const { stdout } = await execAsync(`${py} "${script}" --check`, { timeout: 8000 });
    const parsed = parseJsonBetweenDelimiters(stdout) as { installed: boolean; version?: string } | null;
    if (parsed && parsed.installed) {
      return { installed: true, version: parsed.version || "2.19.0" };
    }
    return { installed: false, error: "Scrapy is not installed." };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { installed: false, error: msg };
  }
}

/** Install Scrapy in project via pip */
export async function installScrapy(): Promise<{ ok: boolean; message: string }> {
  const py = getPythonCommand();
  try {
    const { stdout, stderr } = await execAsync(`${py} -m pip install scrapy`, {
      timeout: 120_000,
    });
    const check = await checkScrapyInstalled();
    if (check.installed) {
      return {
        ok: true,
        message: `Scrapy v${check.version || "2.19.0"} installed successfully.`,
      };
    }
    return {
      ok: false,
      message: `Installation finished but import verification failed: ${stderr || stdout}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `Failed to install Scrapy: ${msg}` };
  }
}

/** Crawl a single page with Scrapy */
export async function crawlUrlWithScrapy(
  url: string,
  options?: { timeout?: number },
): Promise<ScrapyPageResult> {
  const script = getScriptPath();
  const py = getPythonCommand();
  try {
    const { stdout } = await execAsync(`${py} "${script}" "${url}"`, {
      timeout: (options?.timeout ?? 25) * 1000,
    });
    const parsed = parseJsonBetweenDelimiters(stdout) as ScrapyPageResult | null;
    if (parsed) {
      return parsed;
    }
    return {
      ok: false,
      url,
      error: `Could not parse Scrapy output: ${stdout.slice(0, 300)}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      url,
      error: `Scrapy fetch failed: ${msg}`,
    };
  }
}
