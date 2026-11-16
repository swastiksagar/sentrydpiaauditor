import { exec } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";

const execAsync = promisify(exec);

export interface ScraplingStatus {
  installed: boolean;
  version?: string;
  error?: string;
}

export interface ScraplingPageResult {
  ok: boolean;
  url: string;
  status?: number;
  title?: string;
  text?: string;
  signals?: string;
  links?: string[];
  chars?: number;
  error?: string;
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
  return path.resolve(process.cwd(), "scripts", "scrapling_crawler.py");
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

/** Check if Scrapling is installed in the current environment */
export async function checkScraplingInstalled(): Promise<ScraplingStatus> {
  const script = getScriptPath();
  const py = getPythonCommand();
  try {
    const { stdout } = await execAsync(`${py} "${script}" --check`, { timeout: 8000 });
    const parsed = parseJsonBetweenDelimiters(stdout) as { installed: boolean; version?: string } | null;
    if (parsed && parsed.installed) {
      return { installed: true, version: parsed.version || "0.5" };
    }
    return { installed: false, error: "Scrapling is not installed in the python environment." };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { installed: false, error: msg };
  }
}

/** Install Scrapling and its stealth fetchers via pip */
export async function installScrapling(): Promise<{ ok: boolean; message: string }> {
  const py = getPythonCommand();
  try {
    const { stdout, stderr } = await execAsync(`${py} -m pip install "scrapling[fetchers]"`, {
      timeout: 120_000,
    });
    const check = await checkScraplingInstalled();
    if (check.installed) {
      return {
        ok: true,
        message: `Scrapling v${check.version || "0.5"} installed successfully with stealth fetchers.`,
      };
    }
    return {
      ok: false,
      message: `Installation finished but import verification failed: ${stderr || stdout}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `Failed to install Scrapling: ${msg}` };
  }
}

/** Crawl a URL using Scrapling anti-detection & adaptive parser */
export async function crawlUrlWithScrapling(
  url: string,
  options?: { stealth?: boolean; timeout?: number },
): Promise<ScraplingPageResult> {
  const script = getScriptPath();
  const py = getPythonCommand();
  const stealthFlag = options?.stealth ? " --stealth" : "";
  try {
    const { stdout } = await execAsync(`${py} "${script}" "${url}"${stealthFlag}`, {
      timeout: (options?.timeout ?? 25) * 1000,
    });
    const parsed = parseJsonBetweenDelimiters(stdout) as ScraplingPageResult | null;
    if (parsed) {
      return parsed;
    }
    return {
      ok: false,
      url,
      error: `Could not parse Scrapling output: ${stdout.slice(0, 300)}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      url,
      error: `Scrapling fetch failed: ${msg}`,
    };
  }
}
