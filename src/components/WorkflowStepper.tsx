import { Check } from "lucide-react";

import { WORKFLOW_STAGES, type StageCheck } from "@/lib/dpia";

type Props = {
  status: string;
  checks: Record<string, StageCheck[]>;
};

export function WorkflowStepper({ status, checks }: Props) {
  const currentIndex = Math.max(
    0,
    WORKFLOW_STAGES.findIndex((stage) => stage.status === status),
  );

  return (
    <div className="grid gap-2.5 sm:grid-cols-4">
      {WORKFLOW_STAGES.map((stage, index) => {
        const state =
          status === "rejected" && index > 0
            ? "todo"
            : index < currentIndex
              ? "done"
              : index === currentIndex
                ? "current"
                : "todo";
        return (
          <div
            key={stage.status}
            className={`rounded-control border p-3.5 space-y-1.5 transition-all shadow-hairline ${
              state === "current"
                ? "border-accent/50 bg-accent-tint/15 shadow-btn"
                : state === "done"
                  ? "border-green/30 bg-green-tint/10"
                  : "border-line bg-surface"
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`grid size-5 place-items-center rounded-full text-[10px] font-mono font-bold ${
                  state === "done"
                    ? "bg-green text-white"
                    : state === "current"
                      ? "bg-accent text-white"
                      : "bg-field text-ink-3"
                }`}
              >
                {state === "done" ? <Check className="size-3" /> : index + 1}
              </span>
              <span className="text-xs font-semibold text-ink">{stage.label}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-ink-2">
              {stage.blurb}
            </p>
            {(checks[stage.status] ?? []).length > 0 && (
              <ul className="mt-2 space-y-1">
                {(checks[stage.status] ?? []).map((check) => (
                  <li
                    key={check.label}
                    className={`flex items-start gap-1.5 text-[10px] font-mono ${check.done ? "text-green" : "text-ink-3"}`}
                  >
                    <span className="mt-[4px] size-1.5 shrink-0 rounded-full bg-current" />
                    {check.label}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
