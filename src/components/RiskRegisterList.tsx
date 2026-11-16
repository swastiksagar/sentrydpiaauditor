import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { BAND_LABEL, bandClasses, matrixBand, matrixValue } from "@/lib/risk";

type Row = {
  id: string;
  title: string;
  likelihood: number;
  severity: number;
  mitigation: string | null;
  assessment_id: string;
  assessments: { title: string; reference: string; deleted_at: string | null } | null;
};

/** Every logged risk across the register, split into major (score 10+) and minor. */
export function RiskRegisterList() {
  const [view, setView] = useState<"major" | "minor">("major");
  const query = useQuery({
    queryKey: ["register-risks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessment_risks")
        .select(
          "id,title,likelihood,severity,mitigation,assessment_id,assessments(title,reference,deleted_at)",
        );
      if (error) throw error;
      const list = Array.isArray(data) ? (data as unknown as Row[]) : [];
      return list.filter((row) => row.assessments && !row.assessments.deleted_at);
    },
  });

  const rows = [...(Array.isArray(query.data) ? query.data : [])].sort(
    (a, b) => matrixValue(b.likelihood, b.severity) - matrixValue(a.likelihood, a.severity),
  );
  const major = rows.filter((row) => matrixValue(row.likelihood, row.severity) >= 10);
  const minor = rows.filter((row) => matrixValue(row.likelihood, row.severity) < 10);
  const list = view === "major" ? major : minor;

  return (
    <section className="mt-8 rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Risk Register</div>
          <h2 className="font-display text-base font-semibold text-ink mt-0.5">All Risks</h2>
          <p className="text-xs text-ink-2 mt-0.5">
            Major = score 10 or more (likelihood × severity). Minor = below 10.
          </p>
        </div>
        <div className="flex gap-0.5 rounded-control border border-line bg-field/50 p-0.5">
          {(
            [
              ["major", `Major (${major.length})`],
              ["minor", `Minor (${minor.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`rounded-chip px-3 py-1 text-xs font-mono font-medium transition-all ${
                view === key
                  ? "bg-surface text-ink font-semibold shadow-btn"
                  : "text-ink-2 hover:text-ink hover:bg-hover/50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {query.isLoading && <p className="mt-4 text-xs font-mono text-ink-3">Loading risks…</p>}
      {!query.isLoading && list.length === 0 && (
        <p className="mt-4 text-xs font-mono text-ink-3">No {view} risks logged.</p>
      )}

      <ul className="mt-4 divide-y divide-line">
        {list.map((row) => {
          const value = matrixValue(row.likelihood, row.severity);
          const band = matrixBand(value);
          return (
            <li
              key={row.id}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-ink">{row.title}</p>
                <Link
                  to="/assessments/$id"
                  params={{ id: row.assessment_id }}
                  className="text-[11px] font-mono text-ink-3 hover:text-accent transition-colors"
                >
                  {row.assessments?.reference} · {row.assessments?.title}
                </Link>
              </div>
              <span
                className={`shrink-0 self-start rounded-chip border px-2 py-0.5 text-[10.5px] font-mono font-semibold sm:self-center tabular-nums ${bandClasses(band)}`}
              >
                {value} · {BAND_LABEL[band]}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
