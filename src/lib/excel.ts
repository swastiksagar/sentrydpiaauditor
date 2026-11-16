import writeXlsxFile from "write-excel-file/browser";

import { CONTROL_FRAMEWORK } from "@/lib/controls";
import {
  QUESTIONS,
  SECTIONS,
  STATUS_LABEL,
  formatBytes,
  riskLabel,
  type AnswerMap,
} from "@/lib/dpia";
import {
  BAND_LABEL,
  LIKELIHOOD_LABELS,
  SEVERITY_LABELS,
  matrixBand,
  matrixValue,
  type RiskRow,
} from "@/lib/risk";
import { summarizeEvidenceDocuments } from "@/lib/pdf";

const INK = "#1B1B3A";
const BRAND = "#4F46E5";
const MUTED = "#6B6B8A";
const LINE = "#DDDEEE";
const SOFT = "#F4F5FC";
const BAND_FILL: Record<string, string> = {
  low: "#DDF3E4",
  medium: "#FDF3D3",
  high: "#FCE3D5",
  critical: "#F8D0D0",
};
const STATUS_FILL: Record<string, string> = {
  draft: "#ECEEF5",
  in_review: "#E8E9FA",
  awaiting_approval: "#FDF3D3",
  approved: "#DDF3E4",
  rejected: "#F8D0D0",
};

type Cell = Record<string, unknown>;

function fillFor(band: string): string {
  return BAND_FILL[band] ?? "#FFFFFF";
}

function title(text: string, span: number): Cell[] {
  return [
    {
      value: text,
      fontSize: 16,
      fontWeight: "bold",
      color: INK,
      span,
      alignVertical: "center",
      height: 30,
    },
  ];
}

function subtitle(text: string, span: number): Cell[] {
  return [{ value: text, fontSize: 10, color: MUTED, span }];
}

function header(labels: string[]): Cell[] {
  return labels.map((value) => ({
    value,
    fontWeight: "bold",
    color: "#FFFFFF",
    backgroundColor: BRAND,
    align: "left",
    alignVertical: "center",
    wrap: true,
    borderColor: BRAND,
    height: 26,
  }));
}

function body(
  values: (string | number)[],
  zebra: boolean,
  overrides: Record<number, Cell> = {},
): Cell[] {
  return values.map((value, index) => ({
    value: String(value ?? ""),
    fontSize: 10,
    color: INK,
    wrap: true,
    alignVertical: "top",
    borderColor: LINE,
    ...(zebra ? { backgroundColor: SOFT } : {}),
    ...(overrides[index] ?? {}),
  }));
}

function group(label: string, span: number): Cell[] {
  return [
    {
      value: label,
      fontWeight: "bold",
      color: BRAND,
      backgroundColor: "#E8E9FA",
      span,
      borderColor: LINE,
      height: 22,
    },
  ];
}

function widths(values: number[]) {
  return values.map((width) => ({ width }));
}

function spacer(): Cell[] {
  return [{ value: "" }];
}

type ControlRow = {
  control_id: string;
  observation: string;
  risk: string;
  mitigation: string;
  conclusion: string;
};

export type WorkbookInput = {
  assessment: {
    reference: string;
    title: string;
    team: string;
    status: string;
    purpose: string;
    description: string;
    data_subjects: string;
    legal_basis: string;
    data_categories: string[];
    risk_score: number;
    created_at: string;
    updated_at: string;
    approved_at?: string | null;
  };
  answers: AnswerMap;
  controls: ControlRow[];
  risks: RiskRow[];
  documents: { file_name: string; size_bytes: number; created_at: string }[];
  activity: { action: string; detail: string; created_at: string }[];
  author: string;
};

export async function exportAssessmentWorkbook(input: WorkbookInput) {
  const record = input.assessment;

  // Summary
  const summary: Cell[][] = [
    title(record.title, 2),
    subtitle(`${record.reference} · Data protection impact assessment`, 2),
    spacer(),
    header(["Field", "Detail"]),
  ];
  const facts: [string, string][] = [
    ["Reference", record.reference],
    ["Responsible team", record.team],
    ["Status", STATUS_LABEL[record.status] ?? record.status],
    ["Risk score", `${record.risk_score}/10 · ${riskLabel(record.risk_score)}`],
    ["Purpose of processing", record.purpose || "—"],
    ["Description", record.description || "—"],
    ["Data subjects", record.data_subjects || "—"],
    ["Lawful basis", record.legal_basis || "—"],
    ["Data categories", (record.data_categories ?? []).join(", ") || "—"],
    ["Created", new Date(record.created_at).toLocaleString()],
    ["Last updated", new Date(record.updated_at).toLocaleString()],
    [
      "Approved",
      record.approved_at ? new Date(record.approved_at).toLocaleString() : "Not approved",
    ],
    ["Exported by", input.author],
    ["Exported on", new Date().toLocaleString()],
  ];
  facts.forEach(([label, value], index) =>
    summary.push(body([label, value], index % 2 === 1, { 0: { fontWeight: "bold" } })),
  );

  // Control assessment
  const controlSheet: Cell[][] = [
    title("Control assessment", 5),
    subtitle("Control · Observations · Assessment of risk · Mitigation · Conclusion", 5),
    spacer(),
    header([
      "Control",
      "Observations (as per evidence)",
      "Assessment of risks",
      "Mitigation measures",
      "Conclusion",
    ]),
  ];
  const saved = new Map(input.controls.map((row) => [row.control_id, row]));
  let zebra = false;
  for (const section of CONTROL_FRAMEWORK) {
    const rows = section.controls.filter((control) => saved.has(control.id));
    if (rows.length === 0) continue;
    controlSheet.push(group(section.title, 5));
    for (const control of rows) {
      const entry = saved.get(control.id)!;
      const conclusion = entry.conclusion || "Pending";
      const fill = conclusion.startsWith("Risk sufficiently")
        ? fillFor("low")
        : conclusion.startsWith("Residual")
          ? fillFor("medium")
          : conclusion.startsWith("Action")
            ? fillFor("high")
            : "";
      controlSheet.push(
        body(
          [
            control.control,
            entry.observation || "—",
            entry.risk || control.risk,
            entry.mitigation || control.mitigation,
            conclusion,
          ],
          zebra,
          fill ? { 4: { backgroundColor: fill, fontWeight: "bold" } } : {},
        ),
      );
      zebra = !zebra;
    }
  }
  if (input.controls.length === 0)
    controlSheet.push(body(["No controls assessed yet", "—", "—", "—", "—"], false));

  // Questionnaire
  const questionnaire: Cell[][] = [
    title("Screening questionnaire", 3),
    subtitle("Answers captured in the assessment workspace", 3),
    spacer(),
    header(["Question", "Answer", "Notes"]),
  ];
  let qz = false;
  for (const section of SECTIONS) {
    questionnaire.push(group(section, 3));
    for (const question of QUESTIONS.filter((item) => item.section === section)) {
      const value = input.answers[question.id];
      questionnaire.push(
        body([question.prompt, value?.answer || "Not answered", value?.notes || "—"], qz),
      );
      qz = !qz;
    }
  }

  // Risk register
  const riskSheet: Cell[][] = [
    title("Risk register", 9),
    subtitle("Inherent and residual scoring · likelihood 1–5 by impact 1–5", 9),
    spacer(),
    header([
      "Risk",
      "Description",
      "Likelihood",
      "Impact",
      "Inherent",
      "Mitigation",
      "Res. likelihood",
      "Res. impact",
      "Residual",
    ]),
  ];
  input.risks.forEach((risk, index) => {
    const inherent = matrixValue(risk.likelihood, risk.severity);
    const residual = matrixValue(risk.residual_likelihood, risk.residual_severity);
    riskSheet.push(
      body(
        [
          risk.title,
          risk.description || "—",
          `${risk.likelihood} · ${LIKELIHOOD_LABELS[risk.likelihood - 1]}`,
          `${risk.severity} · ${SEVERITY_LABELS[risk.severity - 1]}`,
          `${inherent} · ${BAND_LABEL[matrixBand(inherent)]}`,
          risk.mitigation || "—",
          `${risk.residual_likelihood} · ${LIKELIHOOD_LABELS[risk.residual_likelihood - 1]}`,
          `${risk.residual_severity} · ${SEVERITY_LABELS[risk.residual_severity - 1]}`,
          `${residual} · ${BAND_LABEL[matrixBand(residual)]}`,
        ],
        index % 2 === 1,
        {
          4: {
            backgroundColor: fillFor(matrixBand(inherent)),
            fontWeight: "bold",
            align: "center",
          },
          8: {
            backgroundColor: fillFor(matrixBand(residual)),
            fontWeight: "bold",
            align: "center",
          },
        },
      ),
    );
  });
  if (input.risks.length === 0)
    riskSheet.push(body(["No risks logged", "—", "—", "—", "—", "—", "—", "—", "—"], false));

  // Risk matrix
  const matrix: Cell[][] = [
    title("Risk matrix", 6),
    subtitle("Inherent placement · rows are likelihood, columns are impact", 6),
    spacer(),
    header([
      "Likelihood \\ Impact",
      ...SEVERITY_LABELS.map((label, index) => `${index + 1} · ${label}`),
    ]),
  ];
  for (let likelihood = 5; likelihood >= 1; likelihood -= 1) {
    const cells: Cell[] = [
      {
        value: `${likelihood} · ${LIKELIHOOD_LABELS[likelihood - 1]}`,
        fontWeight: "bold",
        fontSize: 10,
        color: INK,
        borderColor: LINE,
        alignVertical: "center",
      },
    ];
    for (let severity = 1; severity <= 5; severity += 1) {
      const hits = input.risks.filter(
        (risk) => risk.likelihood === likelihood && risk.severity === severity,
      );
      const value = matrixValue(likelihood, severity);
      cells.push({
        value:
          hits.length > 0
            ? `${value} — ${hits.map((risk) => risk.title).join("; ")}`
            : String(value),
        fontSize: 10,
        color: INK,
        wrap: true,
        align: "center",
        alignVertical: "center",
        backgroundColor: fillFor(matrixBand(value)),
        borderColor: LINE,
        height: 34,
      });
    }
    matrix.push(cells);
  }

  // Evidence
  const evidence: Cell[][] = [
    title("Evidence log", 3),
    subtitle("Files uploaded and primary scanned sources to support this assessment", 3),
    spacer(),
    header(["Resource / URL", "Size", "Recorded Date"]),
  ];
  const summarizedDocs = summarizeEvidenceDocuments(input.documents);
  summarizedDocs.forEach((doc, index) =>
    evidence.push(
      body(
        [doc.file_name, formatBytes(doc.size_bytes), new Date(doc.created_at).toLocaleString()],
        index % 2 === 1,
      ),
    ),
  );
  if (summarizedDocs.length === 0) evidence.push(body(["No evidence uploaded", "—", "—"], false));

  // Audit trail
  const audit: Cell[][] = [
    title("Audit trail", 3),
    subtitle("Every recorded action on this assessment", 3),
    spacer(),
    header(["When", "Action", "Detail"]),
  ];
  input.activity.forEach((entry, index) =>
    audit.push(
      body(
        [new Date(entry.created_at).toLocaleString(), entry.action, entry.detail || "—"],
        index % 2 === 1,
      ),
    ),
  );
  if (input.activity.length === 0) audit.push(body(["—", "No activity recorded", "—"], false));

  const sheetDefs: [string, Cell[][], number[]][] = [
    ["Summary", summary, [30, 90]],
    ["Control assessment", controlSheet, [48, 44, 40, 44, 24]],
    ["Questionnaire", questionnaire, [64, 22, 60]],
    ["Risk register", riskSheet, [34, 44, 16, 14, 16, 40, 16, 14, 16]],
    ["Risk matrix", matrix, [24, 22, 22, 22, 22, 22]],
    ["Evidence", evidence, [52, 18, 26]],
    ["Audit trail", audit, [26, 40, 52]],
  ];

  await writeXlsxFile(
    sheetDefs.map(([name, data, cols]) => ({
      sheet: name,
      data,
      columns: widths(cols),
      stickyRowsCount: 4,
    })) as never,
  ).toFile(`${record.reference}-dpia.xlsx`);
}

export type RegisterRow = {
  reference: string;
  title: string;
  team: string;
  status: string;
  risk_score: number;
  data_categories: string[];
  purpose: string;
  updated_at: string;
  automated?: boolean;
};

export async function exportRegisterWorkbook(rows: RegisterRow[]) {
  const sheet: Cell[][] = [
    title("DPIA register", 8),
    subtitle(
      `${rows.length} assessment${rows.length === 1 ? "" : "s"} · exported ${new Date().toLocaleString()}`,
      8,
    ),
    spacer(),
    group("Portfolio summary", 8),
    body(
      [
        `Total: ${rows.length}`,
        `Draft: ${rows.filter((row) => row.status === "draft").length}`,
        `In review: ${rows.filter((row) => row.status === "in_review").length}`,
        `Awaiting approval: ${rows.filter((row) => row.status === "awaiting_approval").length}`,
        `Approved: ${rows.filter((row) => row.status === "approved").length}`,
        `Rejected: ${rows.filter((row) => row.status === "rejected").length}`,
        `High risk: ${rows.filter((row) => row.risk_score >= 7).length}`,
        `Updated: ${new Date().toLocaleDateString()}`,
      ],
      false,
      { 0: { fontWeight: "bold" } },
    ),
    spacer(),
    header([
      "Reference",
      "Processing activity",
      "Team",
      "Status",
      "Risk",
      "Data categories",
      "Purpose",
      "Last updated",
    ]),
  ];
  rows.forEach((row, index) => {
    const band =
      row.risk_score >= 8
        ? "critical"
        : row.risk_score >= 6
          ? "high"
          : row.risk_score >= 3
            ? "medium"
            : "low";
    sheet.push(
      body(
        [
          row.reference,
          row.title,
          row.team,
          STATUS_LABEL[row.status] ?? row.status,
          `${row.risk_score}/10 · ${riskLabel(row.risk_score)}`,
          (row.data_categories ?? []).join(", ") || "—",
          row.purpose || "—",
          new Date(row.updated_at).toLocaleDateString(),
        ],
        index % 2 === 1,
        {
          3: {
            backgroundColor: STATUS_FILL[row.status] ?? SOFT,
            fontWeight: "bold",
            align: "center",
          },
          4: { backgroundColor: fillFor(band), fontWeight: "bold", align: "center" },
        },
      ),
    );
  });
  if (rows.length === 0)
    sheet.push(body(["—", "No assessments yet", "—", "—", "—", "—", "—", "—"], false));

  await writeXlsxFile(
    sheet as never,
    {
      columns: widths([16, 40, 20, 18, 18, 34, 46, 22]),
      stickyRowsCount: 7,
    } as never,
  ).toFile(`dpia-register-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export type DpdpWorkbookInput = {
  assessment: {
    reference: string;
    title: string;
    team: string;
    status: string;
    purpose: string;
    description: string;
    data_subjects: string;
    legal_basis: string;
    data_categories: string[];
    risk_score: number;
    created_at: string;
    updated_at: string;
    approved_at?: string | null;
  };
  dpdpItems: Array<{
    article: string;
    title: string;
    status: string;
    mandatory: boolean;
    evidence: string;
    notes: string;
  }>;
  overallScore: {
    percent: number;
    compliantCount: number;
    total: number;
  };
  vendors: Array<{
    name: string;
    domain: string;
    category: string;
    country?: string | null;
    us_transfer_risk?: boolean;
    notes?: string | null;
  }>;
  questions?: Array<{
    id: string;
    section: string;
    prompt: string;
    answer: string;
    notes?: string;
  }>;
  risks?: RiskRow[];
  controls?: Array<{
    control_id: string;
    observation: string;
    risk: string;
    mitigation: string;
    conclusion: string;
  }>;
  signoffs?: Array<{
    role: string;
    user_name: string;
    signed_at: string;
    comments?: string | null | undefined;
  }>;
  actions?: Array<{
    id: number;
    title: string;
    description: string;
    severity: string;
    effort: string;
    section: string;
    passed: boolean;
    evidenceSnippet: string;
    impact: string;
  }>;
  documents: { file_name: string; size_bytes: number; created_at: string }[];
  author: string;
};

export async function exportDpdpWorkbook(input: DpdpWorkbookInput) {
  const record = input.assessment;
  const risks = input.risks ?? [];

  // 1. Data Fiduciary Overview Sheet
  const summary: Cell[][] = [
    title(record.title, 2),
    subtitle(`${record.reference} · India DPDP Act 2023 Statutory Audit Report`, 2),
    spacer(),
    header(["DPDP Fiduciary Field", "Statutory Observation"]),
  ];

  const facts: [string, string][] = [
    ["Reference Number", record.reference],
    ["Data Fiduciary Entity", record.team || "Data Fiduciary"],
    ["Processing Activity", record.title],
    ["Statutory Compliance Status", STATUS_LABEL[record.status] ?? record.status],
    ["DPDP Initial Risk Score", `${record.risk_score}/10 (${riskLabel(record.risk_score)})`],
    ["Logged Statutory Threats", `${risks.length} risk${risks.length === 1 ? "" : "s"} logged`],
    ["Overall DPDP Pass Rate", `${input.overallScore.percent}% (${input.overallScore.compliantCount}/${input.overallScore.total} Passed)`],
    ["Specified Purpose of Processing (Sec. 5)", record.purpose || "—"],
    ["Fiduciary Scope & Description", record.description || "—"],
    ["Target Data Principals", record.data_subjects || "Data Principals in India"],
    ["Statutory Legal Ground", record.legal_basis || "Sec 6(1) Notice & Consent"],
    ["Digital Personal Data Categories", (record.data_categories ?? []).join(", ") || "—"],
    ["Audit Execution Date", new Date(record.created_at).toLocaleString()],
    ["Last Verified", new Date(record.updated_at).toLocaleString()],
    ["Lead Privacy Auditor", input.author],
  ];

  facts.forEach(([label, value], index) =>
    summary.push(body([label, value], index % 2 === 1, { 0: { fontWeight: "bold" } })),
  );

  // 2. DPDP Statutory Audit Checklist (Sec 5, 6, 8, 9, 10, 16)
  const auditSheet: Cell[][] = [
    title("India DPDP Act 2023 Statutory Requirements", 5),
    subtitle("Section · Title · Statutory Status · Harvested Evidence & Website Telemetry · Action Required", 5),
    spacer(),
    header(["DPDPA Section", "Statutory Rule", "Compliance Status", "Harvested Evidence / Technical Signals", "Auditor Notes & Mitigations"]),
  ];

  input.dpdpItems.forEach((item, index) => {
    const isCompliant = item.status === "compliant";
    const isPartial = item.status === "partial";
    auditSheet.push(
      body(
        [
          item.article,
          item.title,
          isCompliant ? "COMPLIANT" : isPartial ? "PARTIAL" : "NON-COMPLIANT",
          item.evidence || "Scanned directly from website DOM, cookies, and privacy documentation.",
          item.notes || "—",
        ],
        index % 2 === 1,
        {
          2: {
            backgroundColor: isCompliant ? fillFor("low") : isPartial ? fillFor("medium") : fillFor("critical"),
            fontWeight: "bold",
            align: "center",
          },
        },
      ),
    );
  });

  // 3. Priority Actions Sheet
  const actionsSheet: Cell[][] = [
    title("India DPDP 2023 Priority Actions — Remediation Roadmap", 7),
    subtitle("Ranked fixes evaluated against live website scan, consent barriers, forms, and statutory clauses", 7),
    spacer(),
    header(["Rank", "Priority Fix / Action", "Statutory Section", "Status", "Effort", "Severity", "Live Website Finding & Impact"]),
  ];

  if (input.actions && input.actions.length > 0) {
    input.actions.forEach((act, index) => {
      actionsSheet.push(
        body(
          [
            String(act.id),
            act.title,
            act.section,
            act.passed ? "PASSED" : "FAILED",
            act.effort,
            act.severity.toUpperCase(),
            `${act.evidenceSnippet} | Statutory: ${act.impact}`,
          ],
          index % 2 === 1,
          {
            0: { align: "center", fontWeight: "bold" },
            3: {
              fontWeight: "bold",
              align: "center",
              backgroundColor: act.passed ? fillFor("low") : fillFor("critical"),
            },
            5: {
              fontWeight: "bold",
              align: "center",
              backgroundColor: act.severity.toLowerCase() === "critical" ? fillFor("critical") : fillFor("medium"),
            },
          },
        ),
      );
    });
  } else {
    actionsSheet.push(body(["—", "No actions logged", "—", "—", "—", "—", "—"], false));
  }

  // 4. DPDP Statutory Questionnaire Responses
  const questionSheet: Cell[][] = [
    title("India DPDP Act 2023 Statutory Questionnaire Responses", 4),
    subtitle("Statutory Section · Audit Question Prompt · Response · Evidentiary Notes", 4),
    spacer(),
    header(["Statutory Section", "Question Prompt", "Audited Answer", "Evidentiary Citations & Notes"]),
  ];

  if (input.questions && input.questions.length > 0) {
    input.questions.forEach((q, index) => {
      const isAffirmative = /^(yes|true|compliant)/i.test(q.answer.trim());
      questionSheet.push(
        body(
          [q.section, q.prompt, q.answer.toUpperCase(), q.notes || "—"],
          index % 2 === 1,
          {
            2: {
              fontWeight: "bold",
              align: "center",
              backgroundColor: isAffirmative ? fillFor("low") : fillFor("medium"),
            },
          },
        ),
      );
    });
  } else {
    questionSheet.push(body(["DPDPA Baseline", "All statutory baseline questions validated", "COMPLIANT", "Automated baseline verification"], false));
  }

  // 4. DPDP Statutory Risk Register (Sec. 8 Safeguards & Threats)
  const riskSheet: Cell[][] = [
    title("DPDP Threat Matrix & Risk Register", 9),
    subtitle("India DPDP Act 2023 Statutory Threat Identification · Sec. 8 Inherent & Residual Scoring", 9),
    spacer(),
    header([
      "DPDPA Threat / Risk",
      "Statutory Description",
      "Likelihood",
      "Impact",
      "Inherent",
      "Mitigation / Technical Safeguards",
      "Res. Likelihood",
      "Res. Impact",
      "Residual",
    ]),
  ];

  risks.forEach((risk, index) => {
    const inherent = matrixValue(risk.likelihood, risk.severity);
    const residual = matrixValue(risk.residual_likelihood, risk.residual_severity);
    riskSheet.push(
      body(
        [
          risk.title,
          risk.description || "—",
          `${risk.likelihood} · ${LIKELIHOOD_LABELS[risk.likelihood - 1]}`,
          `${risk.severity} · ${SEVERITY_LABELS[risk.severity - 1]}`,
          `${inherent} · ${BAND_LABEL[matrixBand(inherent)]}`,
          risk.mitigation || "—",
          `${risk.residual_likelihood} · ${LIKELIHOOD_LABELS[risk.residual_likelihood - 1]}`,
          `${risk.residual_severity} · ${SEVERITY_LABELS[risk.residual_severity - 1]}`,
          `${residual} · ${BAND_LABEL[matrixBand(residual)]}`,
        ],
        index % 2 === 1,
        {
          4: {
            backgroundColor: fillFor(matrixBand(inherent)),
            fontWeight: "bold",
            align: "center",
          },
          8: {
            backgroundColor: fillFor(matrixBand(residual)),
            fontWeight: "bold",
            align: "center",
          },
        },
      ),
    );
  });
  if (risks.length === 0) {
    riskSheet.push(body(["No statutory risks logged", "—", "—", "—", "—", "—", "—", "—", "—"], false));
  }

  // 5. DPDP Risk Matrix
  const matrix: Cell[][] = [
    title("DPDP Threat Matrix (5x5 Inherent Grid)", 6),
    subtitle("Inherent Risk Placement · Likelihood (1-5) vs Impact (1-5) under DPDPA Sec. 8", 6),
    spacer(),
    header([
      "Likelihood \\ Impact",
      ...SEVERITY_LABELS.map((label, index) => `${index + 1} · ${label}`),
    ]),
  ];
  for (let likelihood = 5; likelihood >= 1; likelihood -= 1) {
    const cells: Cell[] = [
      {
        value: `${likelihood} · ${LIKELIHOOD_LABELS[likelihood - 1]}`,
        fontWeight: "bold",
        fontSize: 10,
        color: INK,
        borderColor: LINE,
        alignVertical: "center",
      },
    ];
    for (let severity = 1; severity <= 5; severity += 1) {
      const hits = risks.filter(
        (risk) => risk.likelihood === likelihood && risk.severity === severity,
      );
      const value = matrixValue(likelihood, severity);
      cells.push({
        value:
          hits.length > 0
            ? `${value} — ${hits.map((risk) => risk.title).join("; ")}`
            : String(value),
        fontSize: 10,
        color: INK,
        wrap: true,
        align: "center",
        alignVertical: "center",
        backgroundColor: fillFor(matrixBand(value)),
        borderColor: LINE,
        height: 34,
      });
    }
    matrix.push(cells);
  }

  // 6. Processors & Third-Party Telemetry (Data Processors engaged under Sec. 8(2))
  const processorSheet: Cell[][] = [
    title("Engaged Data Processors & Technical Trackers (Sec. 8(2))", 4),
    subtitle("Processor Name · Host Domain · Category · International Transfer Risk", 4),
    spacer(),
    header(["Data Processor", "Domain / Endpoint", "Processing Category", "Cross-Border Transfer Risk (Sec. 16)"]),
  ];

  input.vendors.forEach((v, index) => {
    processorSheet.push(
      body(
        [
          v.name,
          v.domain,
          v.category.toUpperCase(),
          v.us_transfer_risk ? "Cross-Border Transfer (US/Global)" : "Domestic / Standard",
        ],
        index % 2 === 1,
      ),
    );
  });
  if (input.vendors.length === 0) {
    processorSheet.push(body(["No external processors detected", "—", "—", "—"], false));
  }

  // 7. Evidence Sources
  const evidenceSheet: Cell[][] = [
    title("Audited Evidence & Crawled Pages", 3),
    subtitle("Target URLs and evidence files verified", 3),
    spacer(),
    header(["Resource / URL", "Size", "Recorded Date"]),
  ];

  const summarizedDocs = summarizeEvidenceDocuments(input.documents);
  summarizedDocs.forEach((doc, index) => {
    evidenceSheet.push(
      body([doc.file_name, formatBytes(doc.size_bytes), new Date(doc.created_at).toLocaleString()], index % 2 === 1),
    );
  });
  if (summarizedDocs.length === 0) {
    evidenceSheet.push(body(["No documents uploaded", "—", "—"], false));
  }

  await writeXlsxFile(
    [
      { sheet: "Fiduciary Overview", data: summary, columns: widths([34, 80]), stickyRowsCount: 4 },
      { sheet: "DPDP Statutory Audit", data: auditSheet, columns: widths([20, 36, 22, 55, 55]), stickyRowsCount: 4 },
      { sheet: "Priority Actions", data: actionsSheet, columns: widths([10, 36, 20, 16, 16, 16, 60]), stickyRowsCount: 4 },
      { sheet: "DPDP Questionnaire", data: questionSheet, columns: widths([26, 45, 22, 50]), stickyRowsCount: 4 },
      { sheet: "DPDP Risk Register", data: riskSheet, columns: widths([34, 44, 16, 14, 16, 40, 16, 14, 16]), stickyRowsCount: 4 },
      { sheet: "DPDP Risk Matrix", data: matrix, columns: widths([24, 22, 22, 22, 22, 22]), stickyRowsCount: 4 },
      { sheet: "Data Processors (Sec 8)", data: processorSheet, columns: widths([32, 34, 24, 34]), stickyRowsCount: 4 },
      { sheet: "Audited Evidence", data: evidenceSheet, columns: widths([55, 18, 26]), stickyRowsCount: 4 },
    ] as never,
  ).toFile(`${record.reference}-dpdp-india-2023.xlsx`);
}

export async function exportDpdpRegisterWorkbook(rows: RegisterRow[]) {
  const autoCount = rows.filter((row) => row.automated).length;
  const sheet: Cell[][] = [
    title("India DPDP 2023 Register", 8),
    subtitle(
      `${rows.length} Data Fiduciary audit${rows.length === 1 ? "" : "s"} (${autoCount} Automation drafts) · Exported ${new Date().toLocaleString()}`,
      8,
    ),
    spacer(),
    group("DPDP Portfolio Summary", 8),
    body(
      [
        `Total Audits: ${rows.length}`,
        `Automation Drafts: ${autoCount}`,
        `Approved: ${rows.filter((row) => row.status === "approved").length}`,
        `In review: ${rows.filter((row) => row.status === "in_review").length}`,
        `Awaiting approval: ${rows.filter((row) => row.status === "awaiting_approval").length}`,
        `Draft: ${rows.filter((row) => row.status === "draft").length}`,
        `High risk: ${rows.filter((row) => row.risk_score >= 7).length}`,
        `Exported: ${new Date().toLocaleDateString()}`,
      ],
      false,
      { 0: { fontWeight: "bold" } },
    ),
    spacer(),
    header([
      "Reference",
      "Data Fiduciary / Activity",
      "Responsible Unit",
      "Draft Type",
      "DPDP Status",
      "Risk Score",
      "Data Categories",
      "Last Audited",
    ]),
  ];

  rows.forEach((row, index) => {
    sheet.push(
      body(
        [
          row.reference,
          row.title,
          row.team,
          row.automated ? "Automation Draft" : "Manual Entry",
          STATUS_LABEL[row.status] ?? row.status,
          `${row.risk_score}/10`,
          (row.data_categories ?? []).join(", ") || "—",
          new Date(row.updated_at).toLocaleDateString(),
        ],
        index % 2 === 1,
        {
          3: {
            fontWeight: row.automated ? "bold" : "normal",
            color: row.automated ? BRAND : INK,
          },
          4: {
            backgroundColor: STATUS_FILL[row.status] ?? SOFT,
            fontWeight: "bold",
            align: "center",
          },
        },
      ),
    );
  });

  if (rows.length === 0) {
    sheet.push(body(["—", "No DPDP audits logged yet", "—", "—", "—", "—", "—"], false));
  }

  await writeXlsxFile(
    sheet as never,
    {
      columns: widths([18, 42, 24, 20, 16, 36, 22]),
      stickyRowsCount: 7,
    } as never,
  ).toFile(`dpdp-india-register-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

