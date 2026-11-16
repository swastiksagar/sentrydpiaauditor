import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Sparkles, Shield, AlertTriangle, ExternalLink } from "lucide-react";

import { GlassBackdrop } from "@/components/Shell";
import { Button } from "@/components/ui/button";

type Result = {
  reference: string;
  title: string;
  purpose: string;
  summary: string;
  risk_score: number;
  data_categories: string[];
  risks: {
    title: string;
    description: string;
    mitigation: string;
    likelihood: number;
    severity: number;
  }[];
};

export const Route = createFileRoute("/embed")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    key: typeof search["key"] === "string" ? (search["key"] as string) : "",
    controls: search["controls"] === "1" || search["controls"] === true,
  }),
  head: () => ({
    meta: [
      { title: "DPIA Generator Widget — Sentry DPIA" },
      {
        name: "description",
        content:
          "Embeddable widget that turns a website link or description into a full GDPR data protection impact assessment.",
      },
      { property: "og:title", content: "DPIA Generator Widget — Sentry DPIA" },
      {
        property: "og:description",
        content: "Drop this widget into any site to generate a data protection impact assessment.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EmbedWidget,
});

function EmbedWidget() {
  const { key, controls } = Route.useSearch();
  const [mode, setMode] = useState<"link" | "text">("link");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!key) {
      setError("This widget is missing its API authentication key.");
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch("/api/public/v1/assessments", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key },
        body: JSON.stringify({ [mode === "link" ? "url" : "text"]: value, controls }),
      });
      const body = (await response.json()) as { assessment?: Result; error?: string };
      if (!response.ok || !body.assessment)
        throw new Error(body.error ?? "Could not generate the assessment.");
      setResult(body.assessment);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-page p-4 text-ink antialiased selection:bg-accent/15 selection:text-accent">
      <GlassBackdrop />
      <div className="relative z-10 mx-auto max-w-2xl py-6">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/20">
            <Shield className="size-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-accent uppercase tracking-wider">
              <span>01 / EMBEDDABLE WIDGET</span>
            </div>
            <h1 className="font-display text-lg font-bold text-ink">
              Autonomous DPIA Generator
            </h1>
          </div>
        </div>

        <p className="mt-2 text-xs text-ink-2 leading-relaxed">
          Provide a target web URL or describe the data processing activity. The assessment is synthesized
          and saved directly to your workspace register.
        </p>

        <form onSubmit={submit} className="mt-5 rounded-card border border-line bg-surface p-5 shadow-card space-y-4">
          <div className="flex gap-1 rounded-control border border-line bg-field/60 p-0.5">
            {(["link", "text"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setMode(item)}
                className={`flex-1 rounded-chip px-3 py-1.5 font-mono text-xs font-medium transition-all ${
                  mode === item
                    ? "bg-surface text-ink shadow-hairline border border-line"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                {item === "link" ? "Target Website URL" : "Freeform Description"}
              </button>
            ))}
          </div>

          {mode === "link" ? (
            <input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="https://app.example.com"
              className="h-10 w-full rounded-control border border-field bg-field px-3 font-mono text-xs text-ink outline-none transition-colors focus:border-accent focus:ring-1 focus:ring-accent"
            />
          ) : (
            <textarea
              value={value}
              onChange={(event) => setValue(event.target.value)}
              rows={6}
              placeholder="Describe the processing activity, categories of data subjects, storage infrastructure, and external processors involved…"
              className="w-full rounded-control border border-field bg-field p-3 text-xs text-ink outline-none transition-colors focus:border-accent focus:ring-1 focus:ring-accent leading-relaxed"
            />
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="font-mono text-[11px] text-ink-3">
              {busy ? "Analyzing architecture & computing safeguards…" : "\u00A0"}
            </span>
            <Button
              type="submit"
              size="sm"
              disabled={busy || value.trim().length < 4}
              className="rounded-control shadow-btn font-mono text-xs px-4"
            >
              <Sparkles className="size-3.5" />
              {busy ? "Synthesizing…" : "Generate DPIA"}
            </Button>
          </div>

          {error && (
            <div role="alert" className="rounded-control border border-red/30 bg-red-tint/30 p-3 font-mono text-xs text-red">
              {error}
            </div>
          )}
        </form>

        {result && (
          <section className="mt-5 rounded-card border border-line bg-surface p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <span className="rounded-chip border border-accent/20 bg-accent-tint px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                {result.reference}
              </span>
              <span className="font-mono text-[11px] text-ink-3">
                Risk Score: {result.risk_score}
              </span>
            </div>

            <h2 className="font-display text-base font-bold text-ink">{result.title}</h2>
            <p className="text-xs text-ink-2 leading-relaxed">{result.purpose}</p>
            <p className="rounded-control border border-line bg-canvas p-3 font-mono text-xs text-ink-2 leading-relaxed shadow-hairline">
              {result.summary}
            </p>

            <div className="pt-2">
              <div className="text-[11px] font-mono text-ink-3 mb-1.5 uppercase tracking-wider">
                Personal Data Categories:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.data_categories.map((category) => (
                  <span
                    key={category}
                    className="rounded-chip border border-line bg-canvas px-2.5 py-0.5 font-mono text-[10px] text-ink-2 shadow-hairline"
                  >
                    {category}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <div className="text-[11px] font-mono text-ink-3 mb-1 uppercase tracking-wider">
                Assessed Risks & Safeguards:
              </div>
              {result.risks.map((risk) => (
                <div key={risk.title} className="rounded-control border border-line bg-canvas p-3 shadow-hairline space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">{risk.title}</span>
                    <span className="rounded-chip border border-orange/30 bg-orange-tint px-2 py-0.5 font-mono text-[10px] font-bold text-orange">
                      L{risk.likelihood} × S{risk.severity} = {risk.likelihood * risk.severity}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-2 leading-relaxed">{risk.description}</p>
                  <div className="pt-1 flex items-start gap-1.5 text-[11px] text-accent">
                    <span className="font-mono font-medium">Control:</span>
                    <span className="text-ink">{risk.mitigation}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
