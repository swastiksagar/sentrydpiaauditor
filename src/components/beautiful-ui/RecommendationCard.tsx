import { Check, X, ShieldAlert } from "lucide-react";

export function RecommendationCard({
  title,
  confidence,
  rationale,
  actionLabel = "Apply mitigation",
  onApply,
  onDismiss,
}: {
  title: string;
  confidence: number; // 0 to 100
  rationale: string;
  actionLabel?: string;
  onApply?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div className="relative overflow-hidden rounded-card bg-surface p-4 shadow-card border border-line text-ink animate-fade-up">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-full bg-accent-tint text-accent">
            <ShieldAlert className="size-3.5" />
          </span>
          <span className="text-[13px] font-semibold text-ink">{title}</span>
        </div>

        {/* Confidence Meter */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-field">
            <div
              className="h-full bg-accent transition-all duration-500 rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, confidence))}%` }}
            />
          </div>
          <span className="font-mono text-[11px] font-medium tabular-nums text-ink-3">
            {confidence}%
          </span>
        </div>
      </div>

      <p className="mt-2 text-[12.5px] leading-relaxed text-ink-2">
        {rationale}
      </p>

      {/* Action buttons */}
      <div className="mt-3.5 flex items-center justify-end gap-2 border-t border-line pt-2.5">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="flex h-6.5 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-medium text-ink-3 hover:bg-hover hover:text-ink transition-colors cursor-pointer"
          >
            <X className="size-3" />
            Dismiss
          </button>
        )}
        {onApply && (
          <button
            type="button"
            onClick={onApply}
            className="flex h-6.5 items-center gap-1.5 rounded-full bg-accent px-3 text-[11.5px] font-medium text-white shadow-btn hover:bg-accent-ink transition-colors cursor-pointer"
          >
            <Check className="size-3 stroke-[2.5]" />
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
