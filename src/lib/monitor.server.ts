import { createHash } from "crypto";
import {
  consentSignals,
  internalLinks,
  isLocalHost,
  isPolicyUrl,
  stripHtml,
  thirdPartyAssets,
} from "@/lib/crawl-shared";
import { diffSnapshots, nextCheckAt, type MonitorChange, type SnapshotData } from "@/lib/monitor";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";

async function fetchPage(url: string, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "user-agent": UA, accept: "text/html,*/*" },
      redirect: "follow",
      signal: controller.signal,
    });
    const html = await res.text();
    const headers = res.headers as Headers & { getSetCookie?: () => string[] };
    const raw =
      headers.getSetCookie?.() ??
      (res.headers.get("set-cookie") ? [res.headers.get("set-cookie")!] : []);
    const cookies = raw.map((c) => c.split("=")[0]!.trim()).filter(Boolean);
    return { ok: res.ok, status: res.status, html, cookies, finalUrl: res.url || url };
  } finally {
    clearTimeout(timer);
  }
}

function hash(text: string) {
  return createHash("sha256").update(text.replace(/\s+/g, " ").trim()).digest("hex").slice(0, 16);
}

/** Quick, AI-free snapshot of the seed page and up to 5 policy pages. */
export async function takeSnapshot(rawUrl: string): Promise<SnapshotData> {
  const base = new URL(rawUrl);
  if (!/^https?:$/.test(base.protocol) || isLocalHost(base.hostname))
    throw new Error("Only public website addresses can be monitored.");
  const seed = await fetchPage(base.toString(), 20000);
  if (!seed.ok && seed.html.length < 500) throw new Error(`The site answered with ${seed.status}.`);
  const seedUrl = new URL(seed.finalUrl);
  const cookies = new Set(seed.cookies);
  const hosts = new Set<string>();
  const services = new Set<string>();
  const consent = new Set<string>();
  const policyHashes: Record<string, string> = {};
  const absorb = (html: string, url: URL) => {
    const assets = thirdPartyAssets(html, url);
    assets.hosts.forEach((h) => hosts.add(h));
    assets.services.forEach((s) => services.add(s.split(" — ")[0]!));
    consentSignals(html).forEach((c) => consent.add(c));
  };
  absorb(seed.html, seedUrl);
  const policyLinks = internalLinks(seed.html, seedUrl)
    .filter((l) => isPolicyUrl(l) && /(privacy|cookie|terms|gdpr|data-protection)/i.test(l))
    .slice(0, 5);
  const pages = [seedUrl.toString()];
  await Promise.all(
    policyLinks.map(async (link) => {
      try {
        const page = await fetchPage(link);
        if (!page.ok) return;
        page.cookies.forEach((c) => cookies.add(c));
        absorb(page.html, new URL(page.finalUrl));
        policyHashes[link] = hash(stripHtml(page.html));
        pages.push(link);
      } catch {
        // skip unreachable policy page
      }
    }),
  );
  return {
    pages,
    policy_hashes: policyHashes,
    cookies: [...cookies].sort(),
    hosts: [...hosts].sort(),
    services: [...services].sort(),
    consent: [...consent].sort(),
  };
}

type Admin = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];
type MonitorRow = {
  id: string;
  assessment_id: string;
  owner_id: string;
  url: string;
  frequency: string;
};

export async function runMonitorCheck(admin: Admin, monitor: MonitorRow, origin: string) {
  const now = new Date();
  try {
    const snap = await takeSnapshot(monitor.url);
    const { data: prev } = await admin
      .from("monitor_snapshots")
      .select("*")
      .eq("monitor_id", monitor.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const changes: MonitorChange[] = prev
      ? diffSnapshots(prev as unknown as SnapshotData, snap)
      : [];
    await admin.from("monitor_snapshots").insert({
      monitor_id: monitor.id,
      assessment_id: monitor.assessment_id,
      owner_id: monitor.owner_id,
      ...snap,
      changes: changes as never,
    });
    await admin
      .from("monitors")
      .update({
        last_checked_at: now.toISOString(),
        next_check_at: nextCheckAt(monitor.frequency, now),
        last_status: changes.length ? "changed" : prev ? "unchanged" : "baseline",
        last_error: "",
        ...(changes.length ? { changes_pending: true } : {}),
        lease_until: null,
        updated_at: now.toISOString(),
      })
      .eq("id", monitor.id);
    if (changes.length) {
      await admin.from("activity_log").insert({
        assessment_id: monitor.assessment_id,
        owner_id: monitor.owner_id,
        action: "Monitoring found changes",
        detail: changes
          .map((c) => c.summary)
          .join("; ")
          .slice(0, 900),
      });
      const { data: assessment } = await admin
        .from("assessments")
        .select("*")
        .eq("id", monitor.assessment_id)
        .maybeSingle();
      if (assessment) {
        const { dispatchWorkflowEvent } = await import("@/lib/integrations.server");
        await dispatchWorkflowEvent("drift_detected", {
          ownerId: monitor.owner_id,
          assessment,
          origin,
          driftSummary: changes.map((c) => c.summary),
        }).catch(() => undefined);
      }
    }
    return { ok: true as const, changes, baseline: !prev };
  } catch (error) {
    const message =
      (error as Error).name === "AbortError"
        ? "The site took too long to answer."
        : (error as Error).message;
    await admin
      .from("monitors")
      .update({
        last_checked_at: now.toISOString(),
        next_check_at: nextCheckAt(monitor.frequency, now),
        last_status: "error",
        last_error: message.slice(0, 300),
        lease_until: null,
      })
      .eq("id", monitor.id);
    return { ok: false as const, error: message };
  }
}
