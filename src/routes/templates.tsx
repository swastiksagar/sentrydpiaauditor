import { createFileRoute } from "@tanstack/react-router";
import { FileText, Sparkles, BookOpen, Layers } from "lucide-react";
import { Shell } from "@/components/Shell";
import { TemplateManager } from "@/components/TemplateManager";

export const Route = createFileRoute("/templates")({
  head: () => ({
    meta: [
      { title: "Questionnaires & Templates — Sentry DPIA" },
      {
        name: "description",
        content:
          "Browse, customize, and manage compliance questionnaire templates for GDPR, ISO 27001, HIPAA, SOC 2, AI Act, and cloud services.",
      },
      { property: "og:title", content: "Questionnaires & Templates — Sentry DPIA" },
      {
        property: "og:description",
        content: "Enterprise privacy questionnaire templates and assessment frameworks.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: TemplatesPage,
});

function TemplatesPage() {
  return (
    <Shell>
      <div className="pb-4 border-b border-line space-y-2 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-6 items-center justify-center rounded-control border border-line bg-field/80 font-mono text-[11px] font-semibold text-ink-2 shadow-hairline">
              03
            </span>
            <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-ink">
              Questionnaires &amp; Templates
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-chip border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium shadow-hairline text-ink">
              <Sparkles className="size-3 text-accent" />
              Standard Library
            </span>
          </div>
        </div>
        <p className="text-[12.5px] text-ink-3 max-w-3xl leading-relaxed">
          Create, customize, and clone industry-standard privacy questionnaires for your assessments (GDPR, ISO 27001, SOC 2, HIPAA, NIST CSF, EU AI Act).
        </p>
      </div>

      <div className="mt-2">
        <TemplateManager />
      </div>
    </Shell>
  );
}
