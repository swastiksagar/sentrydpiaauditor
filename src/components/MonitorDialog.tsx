import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { X, Sparkles, Globe } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/Shell";
import { FREQUENCIES } from "@/lib/monitor";
import { checkMonitorNow, saveMonitor } from "@/lib/monitor.functions";

export type MonitorInfo = {
  url: string;
  frequency: string;
  last_checked_at: string | null;
  last_status: string;
  last_error: string;
  changes_pending: boolean;
};

export function MonitorDialog({
  assessmentId,
  title,
  monitor,
  defaultUrl,
  onClose,
}: {
  assessmentId: string;
  title: string;
  monitor?: MonitorInfo | undefined;
  defaultUrl?: string | undefined;
  onClose: () => void;
}) {
  const save = useServerFn(saveMonitor);
  const check = useServerFn(checkMonitorNow);
  const queryClient = useQueryClient();
  const [url, setUrl] = useState(monitor?.url ?? defaultUrl ?? "");
  const [frequency, setFrequency] = useState(monitor?.frequency ?? "weekly");
  const [busy, setBusy] = useState<"" | "save" | "check">("");
  const [autoDiscovered, setAutoDiscovered] = useState(false);

  // Automatically discover website address if blank
  useEffect(() => {
    if (url) return;

    // 1. Check passed defaultUrl
    if (defaultUrl) {
      setUrl(defaultUrl);
      setAutoDiscovered(true);
      return;
    }

    // 2. Check localStorage lookup cache
    try {
      const saved = JSON.parse(localStorage.getItem(`dpia-lookup-${assessmentId}`) ?? "{}") as {
        target?: string;
        links?: string;
      };
      if (saved.target && /^https?:\/\//i.test(saved.target)) {
        setUrl(saved.target);
        setAutoDiscovered(true);
        return;
      }
      if (saved.links) {
        const first = saved.links.split(/\r?\n/).find((l) => /^https?:\/\//i.test(l.trim()));
        if (first) {
          setUrl(first.trim());
          setAutoDiscovered(true);
          return;
        }
      }
    } catch {}

    // 3. Check database documents and title
    void (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        const { data: docs } = await supabase
          .from("documents")
          .select("source_url")
          .eq("assessment_id", assessmentId)
          .not("source_url", "is", null)
          .limit(1);

        if (docs && docs[0]?.source_url) {
          setUrl(docs[0].source_url);
          setAutoDiscovered(true);
          return;
        }

        // Domain pattern in title (e.g. acme.com or api.stripe.com)
        const match = title.match(/([a-zA-Z0-9-]+\.(?:com|org|io|net|ai|co|app|dev|in|eu|de))/i);
        if (match?.[1]) {
          setUrl(`https://${match[1].toLowerCase()}`);
          setAutoDiscovered(true);
          return;
        }

        // Clean slug from title
        const cleanSlug = title
          .toLowerCase()
          .replace(/[^\w\s-]/g, "")
          .trim()
          .split(/\s+/)[0];
        if (cleanSlug && cleanSlug.length > 2) {
          setUrl(`https://${cleanSlug}.com`);
          setAutoDiscovered(true);
        }
      } catch {}
    })();
  }, [assessmentId, defaultUrl, title, url]);

  async function persist() {
    await save({ data: { assessmentId, url, frequency } });
    queryClient.invalidateQueries({ queryKey: ["monitors"] });
  }

  async function onSave() {
    setBusy("save");
    try {
      await persist();
      toast.success(
        frequency === "off"
          ? "Monitoring paused"
          : `Monitoring ${FREQUENCIES[frequency as keyof typeof FREQUENCIES].toLowerCase()}`,
      );
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function onCheck() {
    setBusy("check");
    try {
      await persist();
      const result = await check({ data: { assessmentId, origin: window.location.origin } });
      if (!result.ok) toast.error(result.error);
      else if (result.baseline)
        toast.success("First snapshot saved. Future checks will compare against it.");
      else if (result.changes.length)
        toast.warning(
          `${result.changes.length} change(s) found — see the assessment's Monitoring tab`,
        );
      else toast.success("No changes since the last check");
      queryClient.invalidateQueries({ queryKey: ["monitors"] });
      queryClient.invalidateQueries({ queryKey: ["monitor-snapshots", assessmentId] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-overlay space-y-4 animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-control bg-accent-tint text-accent border border-line shadow-hairline">
              <Globe className="size-4" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Scheduled Audits</div>
              <h2 className="font-display text-base font-semibold tracking-tight text-ink mt-0.5">Monitor Website</h2>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="size-7 rounded-control text-ink-3 hover:text-ink">
            <X className="size-4" />
          </Button>
        </div>

        <p className="text-xs text-ink-2 leading-relaxed">
          <strong className="text-ink font-semibold">{title}</strong> — continuously monitors privacy
          policies, consent banners, third-party cookies, and sub-processor tracking changes.
        </p>

        <div className="space-y-4 pt-1">
          <Field label="Website address">
            <div className="space-y-1">
              <input
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setAutoDiscovered(false);
                }}
                placeholder="https://example.com"
                className={inputClass}
              />
              {autoDiscovered && (
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-accent">
                  <Sparkles className="size-3" />
                  <span>Identified target website from assessment register</span>
                </div>
              )}
            </div>
          </Field>

          <Field label="Check frequency">
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className={inputClass}
            >
              {Object.entries(FREQUENCIES).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>

          {monitor?.last_checked_at && (
            <p className="text-[11px] font-mono text-ink-3 bg-canvas p-2.5 rounded-control border border-line">
              Last checked {new Date(monitor.last_checked_at).toLocaleString()} ·{" "}
              <span className="font-semibold text-ink">{monitor.last_status}</span>
              {monitor.last_error && <span className="text-red font-semibold"> — {monitor.last_error}</span>}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button variant="outline" onClick={onCheck} disabled={!url || !!busy} className="rounded-control shadow-btn text-xs active:scale-[0.97]">
              {busy === "check" ? "Checking…" : "Check now"}
            </Button>
            <Button onClick={onSave} disabled={!url || !!busy} className="rounded-control shadow-btn text-xs active:scale-[0.97] px-5">
              {busy === "save" ? "Saving…" : "Save monitor"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
