import { useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";

export interface ThinkingStep {
  title: string;
  detail?: string;
  status?: "pending" | "running" | "done";
  time?: string;
}

export function ThinkingState({
  title = "Thinking",
  steps = [],
  defaultExpanded = true,
}: {
  title?: string;
  steps?: ThinkingStep[];
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="flex w-full flex-col text-ink">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="-mx-1.5 flex w-fit items-center gap-2 rounded-control px-2 py-1 text-left transition-colors duration-100 hover:bg-hover cursor-pointer"
      >
        <Sparkles className="size-4 text-ink-2" />
        <span className="animate-shimmer-text text-[13px] font-medium whitespace-nowrap">
          {title}
        </span>
        <ChevronDown
          className="size-3.5 text-ink-3 transition-transform duration-300"
          style={{ transform: expanded ? "rotate(180deg)" : "rotate(0)" }}
        />
      </button>

      {expanded && (
        <div className="relative mt-2 ml-2 pl-4 animate-fade-up">
          {/* Vertical connecting hairline */}
          <span
            aria-hidden="true"
            className="absolute left-[3px] top-1.5 bottom-1.5 w-px bg-line"
          />

          <div className="flex flex-col gap-2 py-1">
            {steps.map((step, idx) => (
              <div key={idx} className="relative flex items-start gap-2.5 text-[12.5px]">
                {/* Node dot */}
                <span
                  className={`mt-1 size-2 rounded-full ring-2 ring-page shrink-0 ${
                    step.status === "running"
                      ? "bg-accent animate-pulse"
                      : step.status === "done"
                      ? "bg-green"
                      : "bg-ink-3/40"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink truncate">{step.title}</span>
                    {step.time && (
                      <span className="font-mono text-[11px] tabular-nums text-ink-3 shrink-0">
                        {step.time}
                      </span>
                    )}
                  </div>
                  {step.detail && (
                    <p className="mt-0.5 text-[12px] text-ink-2 leading-relaxed">
                      {step.detail}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
