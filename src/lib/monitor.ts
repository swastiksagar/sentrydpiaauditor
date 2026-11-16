export type SnapshotData = {
  pages: string[];
  policy_hashes: Record<string, string>;
  cookies: string[];
  hosts: string[];
  services: string[];
  consent: string[];
};

export type MonitorChange = {
  kind: "policy" | "tracker" | "cookie" | "host" | "consent";
  summary: string;
};

export const FREQUENCIES = {
  off: "Off",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
} as const;

const DAY = 86_400_000;

export function nextCheckAt(frequency: string, from = new Date()): string | null {
  const days =
    frequency === "daily" ? 1 : frequency === "weekly" ? 7 : frequency === "monthly" ? 30 : 0;
  return days ? new Date(from.getTime() + days * DAY).toISOString() : null;
}

function added(a: string[] = [], b: string[] = []) {
  const set = new Set(a);
  return b.filter((x) => !set.has(x));
}

export function diffSnapshots(prev: SnapshotData, next: SnapshotData): MonitorChange[] {
  const out: MonitorChange[] = [];
  const prevHashes = prev.policy_hashes ?? {};
  for (const [url, h] of Object.entries(next.policy_hashes)) {
    if (prevHashes[url] && prevHashes[url] !== h)
      out.push({ kind: "policy", summary: `Policy page changed: ${url}` });
    else if (!prevHashes[url])
      out.push({ kind: "policy", summary: `New policy page found: ${url}` });
  }
  for (const url of Object.keys(prevHashes))
    if (!(url in next.policy_hashes))
      out.push({ kind: "policy", summary: `Policy page no longer reachable: ${url}` });
  for (const s of added(prev.services, next.services))
    out.push({ kind: "tracker", summary: `New third-party service: ${s}` });
  for (const s of added(next.services, prev.services))
    out.push({ kind: "tracker", summary: `Third-party service removed: ${s}` });
  for (const c of added(prev.cookies, next.cookies))
    out.push({ kind: "cookie", summary: `New cookie set: ${c}` });
  const newHosts = added(prev.hosts, next.hosts);
  if (newHosts.length)
    out.push({
      kind: "host",
      summary: `Loads from ${newHosts.length} new outside host(s): ${newHosts.slice(0, 5).join(", ")}`,
    });
  if (added(prev.consent, next.consent).length || added(next.consent, prev.consent).length)
    out.push({ kind: "consent", summary: "Cookie/consent banner wording changed" });
  return out;
}
