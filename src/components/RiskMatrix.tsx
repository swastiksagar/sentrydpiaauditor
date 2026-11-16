import {
  BAND_LABEL,
  LIKELIHOOD_LABELS,
  SEVERITY_LABELS,
  bandClasses,
  matrixBand,
  matrixValue,
  type RiskRow,
} from "@/lib/risk";

type Props = {
  risks: RiskRow[];
  mode: "inherent" | "residual";
  selectedCell?: { likelihood: number; severity: number } | null;
  onSelectCell?: (cell: { likelihood: number; severity: number } | null) => void;
};

export function RiskMatrix({ risks, mode, selectedCell, onSelectCell }: Props) {
  const cellRisks = (likelihood: number, severity: number) =>
    risks.filter((risk) =>
      mode === "inherent"
        ? risk.likelihood === likelihood && risk.severity === severity
        : risk.residual_likelihood === likelihood && risk.residual_severity === severity,
    );

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[560px]">
        <div className="grid grid-cols-[120px_repeat(5,1fr)] gap-2">
          <div />
          {SEVERITY_LABELS.map((label, idx) => (
            <div key={label} className="pb-1 text-center font-mono text-[10px] uppercase tracking-wider text-ink-3">
              <span className="opacity-70">{idx + 1} · </span>{label}
            </div>
          ))}

          {[5, 4, 3, 2, 1].map((likelihood) => (
            <div key={likelihood} className="contents">
              <div className="flex items-center justify-end pr-3 text-[10px] font-mono text-ink-3">
                <span className="opacity-70 mr-1">{likelihood} · </span>{LIKELIHOOD_LABELS[likelihood - 1]}
              </div>
              {[1, 2, 3, 4, 5].map((severity) => {
                const value = matrixValue(likelihood, severity);
                const here = cellRisks(likelihood, severity);
                const isSelected =
                  selectedCell?.likelihood === likelihood && selectedCell?.severity === severity;
                const band = matrixBand(value);

                return (
                  <button
                    type="button"
                    key={severity}
                    onClick={() => {
                      if (!onSelectCell) return;
                      if (isSelected) onSelectCell(null);
                      else onSelectCell({ likelihood, severity });
                    }}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-control border p-2 text-[11px] font-mono transition-all cursor-pointer ${bandClasses(
                      band,
                    )} ${
                      isSelected
                        ? "ring-2 ring-accent scale-[1.02] shadow-overlay z-10"
                        : "hover:scale-[1.01] shadow-hairline"
                    }`}
                    title={`Likelihood ${LIKELIHOOD_LABELS[likelihood - 1]} (${likelihood}) × Impact ${
                      SEVERITY_LABELS[severity - 1]
                    } (${severity}) = ${value} (${BAND_LABEL[band] || band} Risk)`}
                  >
                    <span className="font-bold text-xs opacity-90 tabular-nums">{value}</span>
                    {here.length > 0 ? (
                      <span className="rounded-chip bg-surface/90 px-1.5 py-0.5 text-[9.5px] font-bold shadow-hairline border border-line tabular-nums">
                        {here.length} {here.length === 1 ? "risk" : "risks"}
                      </span>
                    ) : (
                      <span className="text-[10px] opacity-40 font-normal">—</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-3 pl-[120px] text-center text-[10.5px] font-mono text-ink-3 uppercase tracking-wider">
          Impact on individuals (1 Negligible → 5 Severe)
        </div>
      </div>
    </div>
  );
}
