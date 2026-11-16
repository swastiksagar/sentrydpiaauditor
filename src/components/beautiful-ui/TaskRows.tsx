import { useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

export interface TaskSubItem {
  label: string;
  value: string;
}

export interface TaskRowItem {
  id: string;
  title: string;
  meta?: string;
  status: "completed" | "running" | "failed" | "pending";
  stepNumber?: number;
  subItems?: TaskSubItem[];
}

export function TaskRows({ rows }: { rows: TaskRowItem[] }) {
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="flex w-full flex-col gap-2">
      {rows.map((row) => {
        const isOpen = openIds.has(row.id);
        return (
          <div
            key={row.id}
            className="overflow-hidden rounded-[20px] bg-surface shadow-card transition-colors duration-200 hover:bg-inset"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggle(row.id)}
              className="flex h-11 w-full items-center gap-2.5 px-3 text-left cursor-pointer"
            >
              {/* Status Indicator */}
              <span className="flex size-6 shrink-0 items-center justify-center">
                {row.status === "completed" && (
                  <span className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-green text-white animate-pop-in">
                    <Check className="size-3.5 stroke-[3]" />
                  </span>
                )}
                {row.status === "running" && (
                  <span className="relative flex size-6 shrink-0 items-center justify-center">
                    <svg className="size-6 animate-spin text-accent" viewBox="0 0 24 24">
                      <circle
                        cx="12"
                        cy="12"
                        r="10"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeDasharray="20 45"
                        strokeLinecap="round"
                        className="opacity-90"
                      />
                    </svg>
                    <span className="absolute font-mono text-[10px] font-semibold text-ink">
                      {row.stepNumber ?? "•"}
                    </span>
                  </span>
                )}
                {row.status === "failed" && (
                  <span className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-red text-white">
                    <X className="size-3.5 stroke-[3]" />
                  </span>
                )}
                {row.status === "pending" && (
                  <span className="size-2 rounded-full bg-ink-3/40" />
                )}
              </span>

              {/* Title */}
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
                {row.title}
              </span>

              {/* Meta label */}
              {row.meta && (
                <span className="font-mono text-[12px] text-ink-2 tabular-nums">
                  {row.meta}
                </span>
              )}

              {/* Status pill */}
              {row.status === "completed" && (
                <span className="inline-flex h-5.5 items-center rounded-full bg-green-tint px-2 text-[11px] font-medium text-green">
                  Completed
                </span>
              )}
              {row.status === "running" && (
                <span className="inline-flex h-5.5 items-center rounded-full bg-accent-tint px-2 text-[11px] font-medium text-accent">
                  Running
                </span>
              )}

              {/* Expand chevron */}
              {row.subItems && row.subItems.length > 0 && (
                <span className="flex size-6 shrink-0 items-center justify-center text-ink-3">
                  <ChevronDown
                    className="size-3.5 transition-transform duration-200"
                    style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0)" }}
                  />
                </span>
              )}
            </button>

            {/* Expandable details */}
            {isOpen && row.subItems && row.subItems.length > 0 && (
              <div className="border-t border-line/60 px-4 py-2.5 bg-inset/50 animate-fade-in">
                <div className="flex flex-col gap-1.5">
                  {row.subItems.map((sub, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-[12px] text-ink-2"
                    >
                      <span>{sub.label}</span>
                      <span className="font-mono text-[11.5px] text-ink-3 tabular-nums">
                        {sub.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
