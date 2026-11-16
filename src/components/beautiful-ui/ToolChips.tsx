import { useState } from "react";
import { ChevronDown, Terminal, CheckCircle2 } from "lucide-react";

export interface ToolCallItem {
  id: string;
  name: string;
  target?: string;
  status?: "done" | "running" | "error";
  time?: string;
}

export function ToolChips({
  title = "Tool executions",
  tools,
}: {
  title?: string;
  tools: ToolCallItem[];
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="flex w-full flex-col">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="-mx-1.5 flex w-fit items-center gap-1.5 rounded-control px-2 py-1 text-[12.5px] text-ink-2 transition-colors duration-100 hover:bg-hover cursor-pointer"
      >
        <ChevronDown
          className="size-3 transition-transform duration-200"
          style={{ transform: expanded ? "rotate(180deg)" : "rotate(0)" }}
        />
        <span className="font-mono tabular-nums text-ink">
          {tools.length} tool {tools.length === 1 ? "call" : "calls"}
        </span>
      </button>

      {expanded && (
        <div className="mt-2 flex flex-wrap gap-1.5 animate-fade-in">
          {tools.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-1.5 rounded-chip border border-line bg-surface px-2.5 py-1 text-[11.5px] shadow-btn transition-colors hover:bg-hover"
            >
              <Terminal className="size-3 text-ink-3" />
              <span className="font-mono font-medium text-ink">{t.name}</span>
              {t.target && (
                <span className="max-w-[140px] truncate text-ink-3 font-mono">
                  ({t.target})
                </span>
              )}
              {t.status === "done" && (
                <CheckCircle2 className="size-3 text-green ml-0.5" />
              )}
              {t.time && (
                <span className="font-mono text-[10px] text-ink-3 tabular-nums ml-1">
                  {t.time}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
