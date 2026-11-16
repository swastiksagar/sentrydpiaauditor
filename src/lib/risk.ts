export const LIKELIHOOD_LABELS = ["Rare", "Unlikely", "Possible", "Likely", "Almost certain"];
export const SEVERITY_LABELS = ["Negligible", "Minor", "Moderate", "Major", "Severe"];

export type RiskRow = {
  id: string;
  title: string;
  description: string;
  likelihood: number;
  severity: number;
  mitigation: string;
  residual_likelihood: number;
  residual_severity: number;
};

export function matrixValue(likelihood: number, severity: number) {
  return likelihood * severity;
}

export function matrixBand(value: number) {
  if (value >= 15) return "critical" as const;
  if (value >= 10) return "high" as const;
  if (value >= 5) return "medium" as const;
  return "low" as const;
}

export const BAND_LABEL: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export function bandClasses(band: string) {
  switch (band) {
    case "critical":
      return "bg-red-tint text-red border-red/40";
    case "high":
      return "bg-red-tint text-red border-red/25";
    case "medium":
      return "bg-orange-tint text-orange border-orange/30";
    default:
      return "bg-green-tint text-green border-green/25";
  }
}

/** Band for a 0-10 register score. */
export function scoreBand(score: number) {
  if (score >= 8) return "critical" as const;
  if (score >= 6) return "high" as const;
  if (score >= 3) return "medium" as const;
  return "low" as const;
}

export function scoreTextClass(score: number) {
  switch (scoreBand(score)) {
    case "critical":
    case "high":
      return "text-red";
    case "medium":
      return "text-orange";
    default:
      return "text-green";
  }
}

export function scoreBarClass(score: number) {
  switch (scoreBand(score)) {
    case "critical":
      return "bg-red";
    case "high":
      return "bg-red/80";
    case "medium":
      return "bg-orange";
    default:
      return "bg-green";
  }
}

export function scoreChipClass(score: number) {
  return bandClasses(scoreBand(score));
}

/** Highest inherent band across all recorded risks, expressed 0-10 for the register. */
export function portfolioScore(rows: Pick<RiskRow, "likelihood" | "severity">[]) {
  if (rows.length === 0) return 0;
  const worst = Math.max(...rows.map((row) => matrixValue(row.likelihood, row.severity)));
  return Math.round((worst / 25) * 10);
}
