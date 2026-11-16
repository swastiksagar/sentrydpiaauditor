import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, Shell, inputClass, textareaClass } from "@/components/Shell";
import { useAuth } from "@/hooks/useAuth";
import { DATA_CATEGORY_OPTIONS, downloadBlob } from "@/lib/dpia";
import {
  DEFAULT_POLICY,
  LAWFUL_BASIS_OPTIONS,
  PURPOSE_OPTIONS,
  buildPolicy,
  type PolicyInput,
} from "@/lib/policy";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title: "Privacy policy template — Sentry DPIA" },
      {
        name: "description",
        content:
          "Generate a GDPR-ready privacy policy from your processing activities, lawful bases and retention periods, then export it as Markdown.",
      },
      { property: "og:title", content: "Privacy policy template — Sentry DPIA" },
      {
        property: "og:description",
        content:
          "Generate a GDPR-ready privacy policy from your processing activities and export it.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PolicyPage,
});

function PolicyPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [input, setInput] = useState<PolicyInput>(DEFAULT_POLICY);

  const policy = useMemo(() => buildPolicy(input), [input]);
  const set = <K extends keyof PolicyInput>(key: K, value: PolicyInput[K]) =>
    setInput((current) => ({ ...current, [key]: value }));
  const toggle = (key: "categories" | "purposes" | "lawfulBases", value: string) =>
    setInput((current) => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter((item) => item !== value)
        : [...current[key], value],
    }));

  const chip = (active: boolean) =>
    `rounded-control border px-3 py-1.5 text-[11.5px] font-medium transition-all cursor-pointer ${
      active
        ? "border-accent bg-accent-tint text-accent font-semibold shadow-hairline ring-1 ring-accent/30"
        : "border-line bg-surface text-ink-3 hover:bg-hover hover:text-ink shadow-hairline"
    }`;

  return (
    <Shell>
      <div className="pb-5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-ink-3 tabular-nums">06</span>
          <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-ink">
            Privacy Policy Generator
          </h1>
        </div>
        <p className="mt-0.5 text-[12.5px] text-ink-3 max-w-2xl">
          Fill in your details and the policy preview on the right updates live with GDPR Article 13 &amp; 14 compliance terms.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <section className="grid gap-3.5 rounded-card border border-line bg-surface p-5 shadow-card sm:grid-cols-2">
            <Field label="Company name">
              <input
                className={inputClass}
                value={input.company}
                onChange={(e) => set("company", e.target.value)}
                placeholder="Northwind Ltd"
              />
            </Field>
            <Field label="Website">
              <input
                className={inputClass}
                value={input.website}
                onChange={(e) => set("website", e.target.value)}
                placeholder="northwind.com"
              />
            </Field>
            <Field label="Contact email">
              <input
                className={inputClass}
                value={input.contactEmail}
                onChange={(e) => set("contactEmail", e.target.value)}
                placeholder="privacy@northwind.com"
              />
            </Field>
            <Field label="Privacy contact / DPO">
              <input
                className={inputClass}
                value={input.dpoName}
                onChange={(e) => set("dpoName", e.target.value)}
                placeholder="Alex Kumar"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Registered address">
                <input
                  className={inputClass}
                  value={input.address}
                  onChange={(e) => set("address", e.target.value)}
                  placeholder="12 Harbour Street, Dublin"
                />
              </Field>
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-6 sm:p-7 shadow-card">
            <h2 className="font-mono text-xs font-bold text-ink uppercase tracking-wider">Data we collect</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {DATA_CATEGORY_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={chip(input.categories.includes(item))}
                  onClick={() => toggle("categories", item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <h2 className="mt-5 font-mono text-xs font-bold text-ink uppercase tracking-wider">Purposes</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {PURPOSE_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={chip(input.purposes.includes(item))}
                  onClick={() => toggle("purposes", item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <h2 className="mt-5 font-mono text-xs font-bold text-ink uppercase tracking-wider">Lawful bases</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {LAWFUL_BASIS_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={chip(input.lawfulBases.includes(item))}
                  onClick={() => toggle("lawfulBases", item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section className="grid gap-4 rounded-card border border-line bg-surface p-6 sm:p-7 shadow-card">
            <Field label="Processors and providers">
              <textarea
                rows={3}
                className={textareaClass}
                value={input.processors}
                onChange={(e) => set("processors", e.target.value)}
              />
            </Field>
            <Field label="Retention">
              <input
                className={inputClass}
                value={input.retention}
                onChange={(e) => set("retention", e.target.value)}
              />
            </Field>
            <Field label="Supervisory authority">
              <input
                className={inputClass}
                value={input.supervisoryAuthority}
                onChange={(e) => set("supervisoryAuthority", e.target.value)}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={chip(input.transfers)}
                onClick={() => set("transfers", !input.transfers)}
              >
                Transfers outside the EEA
              </button>
              <button
                type="button"
                className={chip(input.cookies)}
                onClick={() => set("cookies", !input.cookies)}
              >
                Uses cookies
              </button>
              <button
                type="button"
                className={chip(input.automatedDecisions)}
                onClick={() => set("automatedDecisions", !input.automatedDecisions)}
              >
                Automated decisions
              </button>
            </div>
          </section>
        </div>

        <section className="rounded-card border border-line bg-surface p-6 sm:p-7 shadow-card lg:sticky lg:top-6 lg:self-start">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-mono text-xs font-bold text-ink uppercase tracking-wider">Preview</h2>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="shadow-btn inline-flex items-center gap-1.5"
                onClick={async () => {
                  await navigator.clipboard.writeText(policy);
                  toast.success("Policy copied");
                }}
              >
                <Copy className="size-3.5" />
                Copy
              </Button>
              <Button
                size="sm"
                className="shadow-btn inline-flex items-center gap-1.5"
                onClick={() => {
                  downloadBlob(
                    new Blob([policy], { type: "text/markdown;charset=utf-8" }),
                    "privacy-policy.md",
                  );
                }}
              >
                <Download className="size-3.5" />
                Download
              </Button>
            </div>
          </div>
          <pre className="mt-4 max-h-[70vh] overflow-auto whitespace-pre-wrap rounded-control border border-line bg-canvas p-4 font-mono text-[11px] leading-relaxed shadow-hairline">
            {policy}
          </pre>
        </section>
      </div>
    </Shell>
  );
}
