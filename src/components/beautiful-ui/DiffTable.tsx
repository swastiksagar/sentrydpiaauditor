import { ArrowRight, Check, Sparkles } from "lucide-react";

export interface DiffRow {
  field: string;
  before: string;
  after: string;
  status?: "modified" | "added" | "kept";
}

export function DiffTable({
  title = "AI Proposed Transformations",
  rows,
  onAcceptAll,
}: {
  title?: string;
  rows: DiffRow[];
  onAcceptAll?: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-card bg-surface shadow-card border border-line text-ink">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5 bg-inset/40">
        <div className="flex items-center gap-2">
          <Sparkles className="size-3.5 text-accent" />
          <span className="text-[12.5px] font-semibold text-ink">{title}</span>
        </div>
        {onAcceptAll && (
          <button
            type="button"
            onClick={onAcceptAll}
            className="flex h-6 items-center gap-1 rounded-full bg-accent-tint px-2.5 text-[11px] font-medium text-accent hover:bg-accent hover:text-white transition-colors cursor-pointer"
          >
            <Check className="size-3" />
            Accept all
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-line/80 bg-field/30 text-[11px] font-medium text-ink-3">
              <th className="px-3.5 py-2">Field</th>
              <th className="px-3.5 py-2">Current</th>
              <th className="px-3.5 py-2"></th>
              <th className="px-3.5 py-2">Proposed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {rows.map((row, idx) => (
              <tr key={idx} className="transition-colors hover:bg-hover/60">
                <td className="px-3.5 py-2 font-medium text-ink whitespace-nowrap">
                  {row.field}
                </td>
                <td className="px-3.5 py-2 text-ink-3 line-through font-mono text-[11.5px]">
                  {row.before || "—"}
                </td>
                <td className="px-1 py-2 text-ink-3">
                  <ArrowRight className="size-3" />
                </td>
                <td className="px-3.5 py-2 text-green font-mono text-[11.5px] font-medium bg-green-tint/30">
                  {row.after}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
