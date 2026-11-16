export type Question = {
  id: string;
  section: string;
  prompt: string;
  help?: string;
  type: "yesno" | "text";
  /** risk weight added when answered "yes" */
  weight?: number;
};

export const SECTIONS = [
  "Processing description",
  "Necessity & proportionality",
  "Risks to individuals",
  "Safeguards & measures",
] as const;

export const QUESTIONS: Question[] = [
  {
    id: "p1",
    section: "Processing description",
    type: "text",
    prompt: "What personal data is processed?",
    help: "List categories such as name, email, location, device identifiers.",
  },
  {
    id: "p2",
    section: "Processing description",
    type: "text",
    prompt: "Who are the data subjects and how many are affected?",
  },
  {
    id: "p3",
    section: "Processing description",
    type: "text",
    prompt: "Which systems, vendors or integrations receive the data?",
  },
  {
    id: "p4",
    section: "Processing description",
    type: "yesno",
    prompt: "Is data transferred outside the EEA?",
    weight: 2,
  },

  {
    id: "n1",
    section: "Necessity & proportionality",
    type: "text",
    prompt: "What is the lawful basis for the processing?",
  },
  {
    id: "n2",
    section: "Necessity & proportionality",
    type: "yesno",
    prompt: "Could the purpose be achieved with less personal data?",
    weight: 1,
  },
  {
    id: "n3",
    section: "Necessity & proportionality",
    type: "text",
    prompt: "What is the retention period and deletion routine?",
  },
  {
    id: "n4",
    section: "Necessity & proportionality",
    type: "yesno",
    prompt: "Are individuals informed with a clear privacy notice?",
  },

  {
    id: "r1",
    section: "Risks to individuals",
    type: "yesno",
    prompt: "Are special category or criminal offence data processed?",
    weight: 3,
  },
  {
    id: "r2",
    section: "Risks to individuals",
    type: "yesno",
    prompt: "Does the processing involve automated decision-making or profiling?",
    weight: 2,
  },
  {
    id: "r3",
    section: "Risks to individuals",
    type: "yesno",
    prompt: "Are vulnerable individuals (children, patients, employees) involved?",
    weight: 2,
  },
  {
    id: "r4",
    section: "Risks to individuals",
    type: "yesno",
    prompt: "Is data matched or combined from several sources?",
    weight: 1,
  },
  {
    id: "r5",
    section: "Risks to individuals",
    type: "yesno",
    prompt: "Is systematic monitoring or tracking involved?",
    weight: 2,
  },
  {
    id: "r6",
    section: "Risks to individuals",
    type: "text",
    prompt: "Describe the worst realistic harm to an individual.",
  },

  {
    id: "s1",
    section: "Safeguards & measures",
    type: "yesno",
    prompt: "Is data encrypted in transit and at rest?",
  },
  {
    id: "s2",
    section: "Safeguards & measures",
    type: "yesno",
    prompt: "Is access restricted by role and reviewed regularly?",
  },
  {
    id: "s3",
    section: "Safeguards & measures",
    type: "yesno",
    prompt: "Is a data processing agreement in place with every processor?",
  },
  {
    id: "s4",
    section: "Safeguards & measures",
    type: "text",
    prompt: "What measures reduce the risks identified above?",
  },
  {
    id: "s5",
    section: "Safeguards & measures",
    type: "yesno",
    prompt: "Has the DPO or privacy lead reviewed this assessment?",
  },
];

export const DATA_CATEGORY_OPTIONS = [
  "Contact details",
  "Identity data",
  "Financial data",
  "Location data",
  "Health data",
  "Behavioural data",
  "Employment data",
  "Biometric data",
];

export const STATUSES = [
  "draft",
  "in_review",
  "awaiting_approval",
  "approved",
  "rejected",
] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  in_review: "In review",
  awaiting_approval: "Awaiting approval",
  approved: "Approved",
  rejected: "Rejected",
};

export function statusClasses(status: string) {
  switch (status) {
    case "approved":
      return "border-green/30 bg-green-tint text-green";
    case "rejected":
      return "border-red/30 bg-red-tint text-red";
    case "awaiting_approval":
      return "border-orange/30 bg-orange-tint text-orange";
    case "in_review":
      return "border-accent/30 bg-accent-tint text-accent";
    default:
      return "border-line bg-field text-ink-3";
  }
}

export type AnswerMap = Record<string, { answer: string; notes: string }>;

export function riskScore(answers: AnswerMap | Record<string, string>) {
  const max = QUESTIONS.reduce((sum, q) => sum + (q.weight ?? 0), 0);
  const raw = QUESTIONS.reduce((sum, q) => {
    const entry = (answers as Record<string, unknown>)[q.id];
    const val = typeof entry === "string" ? entry : (entry as { answer?: string } | undefined)?.answer;
    return sum + (q.weight && val === "yes" ? q.weight : 0);
  }, 0);
  return Math.round((raw / max) * 10);
}

export function riskLabel(score: number) {
  if (score >= 7) return "High";
  if (score >= 4) return "Medium";
  return "Low";
}

export function completion(answers: AnswerMap) {
  const done = QUESTIONS.filter((q) => (answers[q.id]?.answer ?? "").trim().length > 0).length;
  return { done, total: QUESTIONS.length, percent: Math.round((done / QUESTIONS.length) * 100) };
}

export const WORKFLOW_STAGES: Array<{ status: Status; label: string; blurb: string }> = [
  {
    status: "draft",
    label: "Scoping",
    blurb: "Describe the processing activity and the data involved.",
  },
  {
    status: "in_review",
    label: "Assessment",
    blurb: "Answer the questionnaire, log risks and attach evidence.",
  },
  {
    status: "awaiting_approval",
    label: "Sign-off",
    blurb: "Send to the DPO or privacy lead for a decision.",
  },
  {
    status: "approved",
    label: "Approved",
    blurb: "Keep the record and review it at least once a year.",
  },
];

export type StageCheck = { label: string; done: boolean };

export function stageChecks(input: {
  purpose: string;
  dataCategories: string[];
  answers: AnswerMap;
  riskCount: number;
  documentCount: number;
}): Record<string, StageCheck[]> {
  const progress = completion(input.answers);
  return {
    draft: [
      { label: "Purpose of processing described", done: input.purpose.trim().length > 0 },
      { label: "At least one data category selected", done: input.dataCategories.length > 0 },
    ],
    in_review: [
      { label: "Questionnaire fully answered", done: progress.done === progress.total },
      { label: "At least one risk logged with a mitigation", done: input.riskCount > 0 },
      { label: "Supporting evidence attached", done: input.documentCount > 0 },
    ],
    awaiting_approval: [
      { label: "DPO or privacy lead has reviewed", done: input.answers["s5"]?.answer === "yes" },
    ],
    approved: [],
  };
}

export function makeReference(prefix: "DPIA" | "DPDP" | string = "DPIA") {
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 1000);
}

export function toCsv(rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]!);
  const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  return [
    headers.join(","),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(",")),
  ].join("\n");
}

/** Plain-language breakdown of how the 0-10 assessment score is produced. */
export function scoreBreakdown(
  answers: AnswerMap,
  risks: { title: string; likelihood: number; severity: number }[],
) {
  const max = QUESTIONS.reduce((sum, q) => sum + (q.weight ?? 0), 0);
  const triggers = QUESTIONS.filter((q) => q.weight && answers[q.id]?.answer === "yes").map(
    (q) => ({ prompt: q.prompt, weight: q.weight ?? 0 }),
  );
  const raw = triggers.reduce((sum, t) => sum + t.weight, 0);
  const questionnaire = max ? Math.round((raw / max) * 10) : 0;
  const worst = risks.reduce<{
    title: string;
    value: number;
    likelihood: number;
    severity: number;
  } | null>((best, r) => {
    const value = r.likelihood * r.severity;
    return !best || value > best.value
      ? { title: r.title, value, likelihood: r.likelihood, severity: r.severity }
      : best;
  }, null);
  const riskPart = worst ? Math.round((worst.value / 25) * 10) : 0;
  const final = Math.max(questionnaire, riskPart);
  const driver = riskPart > questionnaire ? "risk" : "questionnaire";
  return {
    max,
    raw,
    triggers,
    questionnaire,
    worst,
    riskPart,
    final,
    driver,
    label: riskLabel(final),
  };
}
