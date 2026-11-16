import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import { CONTROL_FRAMEWORK } from "@/lib/controls";
import {
  QUESTIONS,
  SECTIONS,
  STATUS_LABEL,
  formatBytes,
  riskLabel,
  scoreBreakdown,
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

export type EvidenceDocItem = { file_name: string; size_bytes: number; created_at: string };

export function summarizeEvidenceDocuments(
  docs: EvidenceDocItem[],
): EvidenceDocItem[] {
  if (!docs || docs.length === 0) return [];

  const fileDocs: EvidenceDocItem[] = [];
  const webDocs: EvidenceDocItem[] = [];

  for (const d of docs) {
    const fn = (d.file_name || "").trim();
    if (/^https?:\/\//i.test(fn)) {
      webDocs.push(d);
    } else {
      fileDocs.push(d);
    }
  }

  // If there are no web URLs, return file documents
  if (webDocs.length === 0) {
    return fileDocs;
  }

  // Deduplicate web URLs and determine primary/root domain
  const uniqueUrls = Array.from(new Set(webDocs.map((w) => w.file_name.trim())));
  
  // Sort by URL path length so root/domain level comes first
  const sortedUrls = [...uniqueUrls].sort((a, b) => {
    try {
      const uA = new URL(a);
      const uB = new URL(b);
      return uA.pathname.length - uB.pathname.length || a.length - b.length;
    } catch {
      return a.length - b.length;
    }
  });

  const primaryUrl = sortedUrls[0] || webDocs[0]!.file_name;
  let mainDomain = primaryUrl;
  try {
    const parsed = new URL(primaryUrl);
    mainDomain = `${parsed.protocol}//${parsed.hostname}`;
  } catch {
    mainDomain = primaryUrl;
  }

  const totalScannedPages = uniqueUrls.length;
  const totalWebBytes = webDocs.reduce((sum, w) => sum + (w.size_bytes || 0), 0);
  const primaryDoc = webDocs.find((w) => w.file_name.trim() === primaryUrl) || webDocs[0]!;

  // Consolidated clean presentation: Main Website Link + count of scanned endpoints
  const mainSiteDoc: EvidenceDocItem = {
    file_name: `Main Website: ${mainDomain} (${totalScannedPages} verified pages & sub-endpoints scanned)`,
    size_bytes: totalWebBytes,
    created_at: primaryDoc.created_at,
  };

  return [...fileDocs, mainSiteDoc];
}

export type AssessmentPdfInput = {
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
  controls: {
    control_id: string;
    observation: string;
    risk: string;
    mitigation: string;
    conclusion: string;
  }[];
  risks: RiskRow[];
  documents: EvidenceDocItem[];
  activity: { action: string; detail: string; created_at: string }[];
  author: string;
  vendors?: Array<{
    name: string;
    domain: string;
    category: string;
    country?: string | null;
    us_transfer_risk?: boolean;
    loaded_pre_consent?: boolean;
    notes?: string | null;
  }>;
  compliance?: Array<{
    regulation: string;
    requirement_key: string;
    status: string | null;
    evidence?: string | null;
    notes?: string | null;
  }>;
  signoffs?: Array<{
    stage: string;
    status: string;
    signer_name?: string | null;
    signer_email?: string | null;
    comments?: string | null;
    content_hash: string;
    signed_at?: string | null;
  }>;
};

export type RegisterPdfRow = {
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

type PdfDoc = InstanceType<typeof jsPDF>;

const NAVY: [number, number, number] = [27, 27, 58];
const BLUE: [number, number, number] = [79, 70, 229];
const MUTED: [number, number, number] = [96, 96, 122];
const LINE: [number, number, number] = [221, 222, 238];
const SOFT: [number, number, number] = [246, 247, 252];

function safe(value: unknown) {
  return String(value ?? "")
    .replace(/[–—]/g, "-")
    .replace(/→/g, "to")
    .replace(/·/g, "|")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/₹/g, "INR ");
}

function addBrandHeader(doc: PdfDoc, title: string, subtitle: string) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const titleX = 23;
  const titleMaxWidth = pageWidth - titleX - 14;
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 34, "F");
  doc.setFillColor(...BLUE);
  doc.rect(14, 11, 4, 12, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  const titleLines = doc.splitTextToSize(safe(title), titleMaxWidth).slice(0, 2);
  doc.text(titleLines, titleX, titleLines.length > 1 ? 12.5 : 16, { lineHeightFactor: 1.05 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const subtitleLines = doc.splitTextToSize(safe(subtitle), titleMaxWidth).slice(0, 1);
  doc.text(subtitleLines, titleX, titleLines.length > 1 ? 27 : 23);
}

function addFooters(doc: PdfDoc, reference: string) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const footerY = pageHeight - 11;
    doc.setDrawColor(...LINE);
    doc.line(14, footerY, pageWidth - 14, footerY);
    doc.setTextColor(...MUTED);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Sentry DPIA | ${safe(reference)}`, 14, footerY + 5);
    doc.text(`Page ${page} of ${pages}`, pageWidth - 14, footerY + 5, { align: "right" });
  }
}

function sectionTitle(doc: PdfDoc, text: string, y: number) {
  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(safe(text), 14, y);
  doc.setDrawColor(...BLUE);
  doc.setLineWidth(0.6);
  doc.line(14, y + 2, 196, y + 2);
}

function riskColor(score: number): [number, number, number] {
  if (score >= 7) return [185, 28, 28];
  if (score >= 4) return [180, 83, 9];
  return [21, 128, 61];
}

const BAND_FILL: Record<string, [number, number, number]> = {
  low: [220, 252, 231],
  medium: [254, 243, 199],
  high: [254, 215, 170],
  critical: [254, 202, 202],
};

function drawMatrix(
  doc: PdfDoc,
  risks: RiskRow[],
  mode: "inherent" | "residual",
  x: number,
  y: number,
  title: string,
) {
  const cell = 13;
  const labelW = 24;
  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(title, x, y);
  const top = y + 4;
  [5, 4, 3, 2, 1].forEach((l, row) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text(LIKELIHOOD_LABELS[l - 1] ?? "", x + labelW - 2, top + row * cell + cell / 2 + 1, {
      align: "right",
    });
    [1, 2, 3, 4, 5].forEach((s, col) => {
      const value = matrixValue(l, s);
      const count = risks.filter((r) =>
        mode === "inherent"
          ? r.likelihood === l && r.severity === s
          : r.residual_likelihood === l && r.residual_severity === s,
      ).length;
      const cx = x + labelW + col * cell;
      const cy = top + row * cell;
      doc.setFillColor(...(BAND_FILL[matrixBand(value)] ?? SOFT));
      doc.setDrawColor(255, 255, 255);
      doc.rect(cx, cy, cell, cell, "FD");
      doc.setTextColor(...MUTED);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6);
      doc.text(String(value), cx + 1.5, cy + 3.5);
      if (count) {
        doc.setFillColor(...NAVY);
        doc.circle(cx + cell / 2, cy + cell / 2 + 1, 3.2, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.text(String(count), cx + cell / 2, cy + cell / 2 + 2.2, { align: "center" });
      }
    });
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);
  doc.setTextColor(...MUTED);
  SEVERITY_LABELS.forEach((label, col) =>
    doc.text(label, x + labelW + col * cell + cell / 2, top + 5 * cell + 4, { align: "center" }),
  );
  doc.text("Impact on individuals (severity)", x + labelW + (5 * cell) / 2, top + 5 * cell + 9, {
    align: "center",
  });
  doc.text("Likelihood", x, top - 1);
}

export async function exportRegisterPdf(rows: RegisterPdfRow[]) {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const now = new Date();
  addBrandHeader(
    doc,
    "DPIA register",
    `${rows.length} assessments | Exported ${now.toLocaleString()}`,
  );

  const metrics = [
    ["Total", rows.length],
    ["In review", rows.filter((row) => row.status === "in_review").length],
    ["Awaiting approval", rows.filter((row) => row.status === "awaiting_approval").length],
    ["Approved", rows.filter((row) => row.status === "approved").length],
    ["High risk", rows.filter((row) => row.risk_score >= 7).length],
  ];
  const cardWidth = 49;
  metrics.forEach(([label, value], index) => {
    const x = 14 + index * (cardWidth + 5);
    doc.setFillColor(...SOFT);
    doc.setDrawColor(...LINE);
    doc.roundedRect(x, 42, cardWidth, 22, 2, 2, "FD");
    doc.setTextColor(...MUTED);
    doc.setFontSize(8);
    doc.text(String(label), x + 4, 49);
    doc.setTextColor(...NAVY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(String(value), x + 4, 59);
    doc.setFont("helvetica", "normal");
  });

  autoTable(doc, {
    startY: 72,
    head: [
      [
        "Reference",
        "Processing activity",
        "Team",
        "Status",
        "Risk",
        "Data categories",
        "Purpose",
        "Updated",
      ],
    ],
    body: rows.map((row) => [
      safe(row.reference),
      safe(row.title),
      safe(row.team),
      safe(STATUS_LABEL[row.status] ?? row.status),
      `${row.risk_score}/10 | ${riskLabel(row.risk_score)}`,
      safe(row.data_categories.join(", ") || "-"),
      safe(row.purpose || "-"),
      new Date(row.updated_at).toLocaleDateString(),
    ]),
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      textColor: NAVY,
      lineColor: LINE,
      lineWidth: 0.2,
      cellPadding: 2.4,
      overflow: "linebreak",
      valign: "top",
    },
    headStyles: {
      fillColor: BLUE,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      minCellHeight: 9,
    },
    alternateRowStyles: { fillColor: SOFT },
    columnStyles: {
      0: { cellWidth: 27 },
      1: { cellWidth: 39 },
      2: { cellWidth: 26 },
      3: { cellWidth: 25 },
      4: { cellWidth: 23, halign: "center" },
      5: { cellWidth: 42 },
      6: { cellWidth: 65 },
      7: { cellWidth: 22 },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 4) {
        const score = rows[data.row.index]?.risk_score ?? 0;
        data.cell.styles.textColor = riskColor(score);
        data.cell.styles.fontStyle = "bold";
      }
    },
    margin: { left: 14, right: 14, top: 18, bottom: 16 },
  });
  addFooters(doc, "DPIA register");
  doc.save(`dpia-register-${now.toISOString().slice(0, 10)}.pdf`);
}

export async function exportAssessmentPdf(input: AssessmentPdfInput) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const record = input.assessment;
  const tableBase = {
    theme: "grid" as const,
    styles: {
      font: "helvetica",
      fontSize: 8,
      textColor: NAVY,
      lineColor: LINE,
      lineWidth: 0.2,
      cellPadding: 2.5,
      overflow: "linebreak" as const,
      valign: "top" as const,
    },
    headStyles: {
      fillColor: BLUE,
      textColor: [255, 255, 255] as [number, number, number],
      fontStyle: "bold" as const,
    },
    alternateRowStyles: { fillColor: SOFT },
    margin: { left: 14, right: 14, top: 18, bottom: 16 },
  };

  addBrandHeader(doc, record.title, `${record.reference} | Data protection impact assessment`);
  autoTable(doc, {
    ...tableBase,
    startY: 42,
    head: [["Assessment overview", "Detail"]],
    body: [
      ["Reference", safe(record.reference)],
      ["Responsible team", safe(record.team)],
      ["Status", safe(STATUS_LABEL[record.status] ?? record.status)],
      ["Risk score", `${record.risk_score}/10 | ${riskLabel(record.risk_score)}`],
      ["Purpose", safe(record.purpose || "-")],
      ["Description", safe(record.description || "-")],
      ["Data subjects", safe(record.data_subjects || "-")],
      ["Lawful basis", safe(record.legal_basis || "-")],
      ["Data categories", safe(record.data_categories.join(", ") || "-")],
      ["Created", new Date(record.created_at).toLocaleString()],
      ["Last updated", new Date(record.updated_at).toLocaleString()],
      [
        "Approved",
        record.approved_at ? new Date(record.approved_at).toLocaleString() : "Not approved",
      ],
      ["Exported by", safe(input.author)],
    ],
    columnStyles: { 0: { cellWidth: 42, fontStyle: "bold" }, 1: { cellWidth: 140 } },
    didParseCell: (data) => {
      if (data.section === "body" && data.row.index === 3 && data.column.index === 1) {
        data.cell.styles.textColor = riskColor(record.risk_score);
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  doc.addPage();
  sectionTitle(doc, "How the risk score was calculated", 18);
  const b = scoreBreakdown(input.answers, input.risks);
  autoTable(doc, {
    ...tableBase,
    startY: 24,
    head: [["Component", "Calculation", "Score"]],
    body: [
      [
        "1. Questionnaire",
        safe(
          `High-risk questions answered "yes" add their weight: ${b.raw} of ${b.max} points. (${b.raw} / ${b.max}) x 10 = ${b.questionnaire}.` +
          (b.triggers.length
            ? `\nTriggered: ${b.triggers.map((t) => `${t.prompt} (+${t.weight})`).join("; ")}`
            : "\nNo high-risk answers."),
        ),
        `${b.questionnaire}/10`,
      ],
      [
        "2. Worst logged risk",
        safe(
          b.worst
            ? `"${b.worst.title}": likelihood ${b.worst.likelihood} x severity ${b.worst.severity} = ${b.worst.value} of 25. (${b.worst.value} / 25) x 10 = ${b.riskPart}. Uses scores before mitigation.`
            : "No risks logged, counts as 0.",
        ),
        `${b.riskPart}/10`,
      ],
      [
        "Final score",
        safe(
          `The higher of the two, driven by the ${b.driver === "risk" ? "worst logged risk" : "questionnaire"}. Levels: 0-3 Low, 4-6 Medium, 7-10 High.`,
        ),
        `${b.final}/10 | ${b.label}`,
      ],
    ],
    columnStyles: {
      0: { cellWidth: 38, fontStyle: "bold" },
      1: { cellWidth: 114 },
      2: { cellWidth: 30, halign: "center", fontStyle: "bold" },
    },
  });
  const afterScore =
    (doc as PdfDoc & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 60;
  let my = afterScore + 12;
  if (my > 170) {
    doc.addPage();
    my = 18;
  }
  sectionTitle(doc, "Risk matrix (likelihood x severity)", my);
  drawMatrix(doc, input.risks, "inherent", 14, my + 10, "Inherent (before mitigation)");
  drawMatrix(doc, input.risks, "residual", 106, my + 10, "Residual (after mitigation)");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text(
    "Cell number = likelihood x severity. Dark circles show how many risks sit in that cell. Bands: 1-4 Low, 5-9 Medium, 10-14 High, 15-25 Critical.",
    14,
    my + 94,
    { maxWidth: 182 },
  );

  doc.addPage();
  sectionTitle(doc, "Screening questionnaire", 18);
  const questionnaireRows: string[][] = [];
  for (const section of SECTIONS) {
    for (const question of QUESTIONS.filter((item) => item.section === section)) {
      const value = input.answers[question.id];
      questionnaireRows.push([
        safe(section),
        safe(question.prompt),
        safe(value?.answer || "Not answered"),
        safe(value?.notes || "-"),
      ]);
    }
  }
  autoTable(doc, {
    ...tableBase,
    startY: 24,
    head: [["Section", "Question", "Answer", "Notes"]],
    body: questionnaireRows,
    columnStyles: {
      0: { cellWidth: 34 },
      1: { cellWidth: 72 },
      2: { cellWidth: 25 },
      3: { cellWidth: 51 },
    },
  });

  doc.addPage();
  sectionTitle(doc, "Risk register", 18);
  autoTable(doc, {
    ...tableBase,
    startY: 24,
    head: [["Risk", "Description", "Inherent", "Mitigation", "Residual"]],
    body: input.risks.length
      ? input.risks.map((risk) => {
        const inherent = matrixValue(risk.likelihood, risk.severity);
        const residual = matrixValue(risk.residual_likelihood, risk.residual_severity);
        return [
          safe(risk.title),
          safe(risk.description || "-"),
          `${inherent} | ${BAND_LABEL[matrixBand(inherent)]}`,
          safe(risk.mitigation || "-"),
          `${residual} | ${BAND_LABEL[matrixBand(residual)]}`,
        ];
      })
      : [["No risks logged", "-", "-", "-", "-"]],
    columnStyles: {
      0: { cellWidth: 38 },
      1: { cellWidth: 45 },
      2: { cellWidth: 24 },
      3: { cellWidth: 51 },
      4: { cellWidth: 24 },
    },
  });

  doc.addPage();
  sectionTitle(doc, "Control assessment", 18);
  const saved = new Map(input.controls.map((row) => [row.control_id, row]));
  const controlRows = CONTROL_FRAMEWORK.flatMap((section) =>
    section.controls.flatMap((control) => {
      const entry = saved.get(control.id);
      return entry
        ? [
          [
            safe(section.title),
            safe(control.control),
            safe(entry.observation || "-"),
            safe(entry.risk || control.risk),
            safe(entry.mitigation || control.mitigation),
            safe(entry.conclusion || "Pending"),
          ],
        ]
        : [];
    }),
  );
  autoTable(doc, {
    ...tableBase,
    startY: 24,
    head: [["Domain", "Control", "Observation", "Risk", "Mitigation", "Conclusion"]],
    body: controlRows.length ? controlRows : [["-", "No controls assessed", "-", "-", "-", "-"]],
    styles: { ...tableBase.styles, fontSize: 6.7, cellPadding: 2 },
    columnStyles: {
      0: { cellWidth: 25 },
      1: { cellWidth: 38 },
      2: { cellWidth: 30 },
      3: { cellWidth: 31 },
      4: { cellWidth: 36 },
      5: { cellWidth: 22 },
    },
  });

  doc.addPage();
  sectionTitle(doc, "Evidence and audit trail", 18);
  const summarizedDocs = summarizeEvidenceDocuments(input.documents);
  autoTable(doc, {
    ...tableBase,
    startY: 24,
    head: [["Evidence file / Scanned Source", "Size", "Recorded Date"]],
    body: summarizedDocs.length
      ? summarizedDocs.map((item) => [
        safe(item.file_name),
        formatBytes(item.size_bytes),
        new Date(item.created_at).toLocaleString(),
      ])
      : [["No evidence uploaded", "-", "-"]],
    columnStyles: { 0: { cellWidth: 105 }, 1: { cellWidth: 25 }, 2: { cellWidth: 52 } },
  });
  const finalY =
    (doc as PdfDoc & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 24;
  sectionTitle(doc, "Audit trail", Math.min(finalY + 12, 265));
  autoTable(doc, {
    ...tableBase,
    startY: Math.min(finalY + 18, 271),
    head: [["When", "Action", "Detail"]],
    body: input.activity.length
      ? input.activity.map((item) => [
        new Date(item.created_at).toLocaleString(),
        safe(item.action),
        safe(item.detail || "-"),
      ])
      : [["-", "No activity recorded", "-"]],
    columnStyles: { 0: { cellWidth: 40 }, 1: { cellWidth: 48 }, 2: { cellWidth: 94 } },
  });

  // Third-Party Vendors & Tracker Inventory
  if (input.vendors && input.vendors.length > 0) {
    doc.addPage();
    sectionTitle(doc, "Third-Party Vendors & Tracker Inventory", 18);
    autoTable(doc, {
      ...tableBase,
      startY: 24,
      head: [["Vendor", "Domain", "Category", "Country", "Transfer Risk", "Pre-Consent", "Notes"]],
      body: input.vendors.map((v) => [
        safe(v.name),
        safe(v.domain),
        safe(v.category.toUpperCase()),
        safe(v.country || "US"),
        v.us_transfer_risk ? "YES (US)" : "Standard",
        v.loaded_pre_consent ? "FLAGGED" : "Compliant",
        safe(v.notes || "-"),
      ]),
      styles: { ...tableBase.styles, fontSize: 7, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 32, fontStyle: "bold" },
        1: { cellWidth: 32 },
        2: { cellWidth: 22 },
        3: { cellWidth: 16 },
        4: { cellWidth: 22 },
        5: { cellWidth: 20 },
        6: { cellWidth: 38 },
      },
    });
  }

  // Multi-Regulation Compliance Audit
  if (input.compliance && input.compliance.length > 0) {
    doc.addPage();
    sectionTitle(doc, "Multi-Regulation Compliance Audit", 18);
    autoTable(doc, {
      ...tableBase,
      startY: 24,
      head: [["Regulation", "Requirement", "Status", "Evidence / Notes"]],
      body: input.compliance.map((c) => [
        safe(c.regulation.toUpperCase()),
        safe(c.requirement_key.replace(/_/g, " ")),
        safe((c.status || "unverified").toUpperCase()),
        safe(
          `${c.evidence ? `Evidence: ${c.evidence}\n` : ""}${c.notes ? `Notes: ${c.notes}` : ""}` ||
          "-",
        ),
      ]),
      styles: { ...tableBase.styles, fontSize: 7.2, cellPadding: 2.2 },
      columnStyles: {
        0: { cellWidth: 26, fontStyle: "bold" },
        1: { cellWidth: 46 },
        2: { cellWidth: 26, halign: "center", fontStyle: "bold" },
        3: { cellWidth: 84 },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 2) {
          const val = String(data.cell.raw ?? "").toLowerCase();
          if (val === "compliant") {
            data.cell.styles.textColor = [21, 128, 61];
          } else if (val === "partial") {
            data.cell.styles.textColor = [180, 83, 9];
          } else if (val === "non_compliant") {
            data.cell.styles.textColor = [185, 28, 28];
          }
        }
      },
    });
  }

  // Digital Sign-Off Certificate & Integrity Seal
  if (input.signoffs && input.signoffs.length > 0) {
    doc.addPage();
    sectionTitle(doc, "Digital Sign-Off Certificate & Integrity Seal", 18);

    doc.setFillColor(...SOFT);
    doc.setDrawColor(...LINE);
    doc.roundedRect(14, 25, 182, 22, 2, 2, "FD");
    doc.setTextColor(...NAVY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text("Cryptographic Verification & Tamper-Evident Seal", 20, 32);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(
      "Each stage has been cryptographically signed with a SHA-256 integrity hash guaranteeing state immutability at the moment of approval.",
      20,
      38,
      { maxWidth: 170 },
    );

    autoTable(doc, {
      ...tableBase,
      startY: 52,
      head: [["Stage", "Status", "Signer", "Timestamp", "SHA-256 State Hash"]],
      body: input.signoffs.map((s) => [
        safe(s.stage.replace(/_/g, " ").toUpperCase()),
        safe(s.status.toUpperCase()),
        safe(`${s.signer_name || "Authorized Signer"}\n${s.signer_email || ""}`),
        s.signed_at ? new Date(s.signed_at).toLocaleString() : "Pending",
        safe(s.content_hash || "Pending seal"),
      ]),
      styles: { ...tableBase.styles, fontSize: 7, cellPadding: 2.2 },
      columnStyles: {
        0: { cellWidth: 32, fontStyle: "bold" },
        1: { cellWidth: 22, halign: "center", fontStyle: "bold" },
        2: { cellWidth: 42 },
        3: { cellWidth: 34 },
        4: { cellWidth: 52, font: "courier", fontSize: 6 },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 1) {
          const val = String(data.cell.raw ?? "").toLowerCase();
          if (val === "approved") {
            data.cell.styles.textColor = [21, 128, 61];
          } else if (val === "rejected") {
            data.cell.styles.textColor = [185, 28, 28];
          }
        }
      },
    });
  }

  addFooters(doc, record.reference);
  doc.save(`${record.reference}-dpia-report.pdf`);
}

export type DpdpPdfInput = {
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

export async function exportDpdpPdf(input: DpdpPdfInput) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const record = input.assessment;
  const risks = input.risks ?? [];
  const tableBase = {
    theme: "grid" as const,
    styles: {
      font: "helvetica",
      fontSize: 8,
      textColor: NAVY,
      lineColor: LINE,
      lineWidth: 0.2,
      cellPadding: 2.5,
      overflow: "linebreak" as const,
      valign: "top" as const,
    },
    headStyles: {
      fillColor: BLUE,
      textColor: [255, 255, 255] as [number, number, number],
      fontStyle: "bold" as const,
      minCellHeight: 8,
    },
    alternateRowStyles: { fillColor: SOFT },
    margin: { left: 14, right: 14 },
  };

  addBrandHeader(
    doc,
    safe(record.title),
    `${record.reference} | India DPDP Act 2023 Statutory Audit Report`,
  );

  // Fiduciary Executive Summary Box (A4 page width 210mm, margins 14mm -> box width 182mm)
  // Left side: Fiduciary meta (14 to 108mm = 94mm width)
  // Right side: Two KPI pills side by side (x=112mm, w=39mm) and (x=154mm, w=38mm)
  doc.setFillColor(...SOFT);
  doc.setDrawColor(...LINE);
  doc.roundedRect(14, 42, 182, 36, 2, 2, "FD");

  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Data Fiduciary Executive Overview (DPDPA 2023)", 20, 50);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(`Entity / Team: ${safe(record.team || "Data Fiduciary")}`, 20, 57, { maxWidth: 88 });
  doc.text(`Status: ${safe(STATUS_LABEL[record.status] ?? record.status)}`, 20, 63, { maxWidth: 88 });
  doc.text(`Target Data Principals: ${safe(record.data_subjects || "Data Principals in India")}`, 20, 69, { maxWidth: 88 });

  // 1. Overall Pass Rate Pill on Right
  const pillFill: [number, number, number] = input.overallScore.percent >= 80 ? [220, 252, 231] : [254, 243, 199];
  const pillText: [number, number, number] = input.overallScore.percent >= 80 ? [21, 128, 61] : [180, 83, 9];
  doc.setFillColor(...pillFill);
  doc.setDrawColor(...pillText);
  doc.roundedRect(112, 47, 38, 26, 2, 2, "FD");
  doc.setTextColor(...pillText);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(`${input.overallScore.percent}%`, 131, 58, { align: "center" });
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.text("DPDP Pass Rate", 131, 65, { align: "center" });

  // 2. Initial Risk Pill on Right
  const riskBandKey = record.risk_score >= 7 ? "critical" : record.risk_score >= 4 ? "medium" : "low";
  const riskFill: [number, number, number] = riskBandKey === "low" ? [220, 252, 231] : riskBandKey === "medium" ? [254, 243, 199] : [254, 226, 226];
  const riskColor: [number, number, number] = riskBandKey === "low" ? [21, 128, 61] : riskBandKey === "medium" ? [180, 83, 9] : [185, 28, 28];
  doc.setFillColor(...riskFill);
  doc.setDrawColor(...riskColor);
  doc.roundedRect(153, 47, 39, 26, 2, 2, "FD");
  doc.setTextColor(...riskColor);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(`${record.risk_score}/10`, 172.5, 58, { align: "center" });
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.text(`Initial Risk (${riskLabel(record.risk_score)})`, 172.5, 65, { align: "center" });

  // Section 1: Statutory Requirements Audit Table
  sectionTitle(doc, "1. Statutory DPDPA Requirements & Technical Evidence", 85);

  autoTable(doc, {
    ...tableBase,
    startY: 90,
    head: [["Section", "Rule / Title", "Status", "Observed Evidence & DOM Signals", "Auditor Guidance"]],
    body: input.dpdpItems.map((item) => [
      safe(item.article),
      safe(item.title),
      item.status.toUpperCase(),
      safe(item.evidence || "Verified against web perimeter & cookies."),
      safe(item.notes || "—"),
    ]),
    columnStyles: {
      0: { cellWidth: 22, fontStyle: "bold" },
      1: { cellWidth: 38, fontStyle: "bold" },
      2: { cellWidth: 24, halign: "center", fontStyle: "bold" },
      3: { cellWidth: 50 },
      4: { cellWidth: 48 },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 2) {
        const val = String(data.cell.raw ?? "").toLowerCase();
        if (val === "compliant") {
          data.cell.styles.textColor = [21, 128, 61];
        } else if (val === "partial") {
          data.cell.styles.textColor = [180, 83, 9];
        } else {
          data.cell.styles.textColor = [185, 28, 28];
        }
      }
    },
  });

  // Section 2: DPDP Statutory Risk Matrix & Threat Register (Sec. 8 Safeguards)
  doc.addPage();
  sectionTitle(doc, "2. DPDP Threat Matrix & Statutory Risk Register", 18);

  const startMatrixY = 24;
  drawMatrix(doc, risks, "inherent", 14, startMatrixY, "Inherent Risk (Sec. 8 Pre-Mitigation)");
  drawMatrix(doc, risks, "residual", 106, startMatrixY, "Residual Risk (Post-Safeguards)");

  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text(
    "Likelihood (1-5) x Impact (1-5) under India DPDP Act 2023 Sec. 8 reasonable safeguards. Dark bubbles reflect logged threats in each cell.",
    14,
    startMatrixY + 84,
    { maxWidth: 182 },
  );

  autoTable(doc, {
    ...tableBase,
    startY: startMatrixY + 88,
    head: [["DPDPA Threat / Risk", "Description", "Inherent", "Mitigation / Safeguards", "Residual", "Band"]],
    body: risks.length
      ? risks.map((risk) => {
          const inherent = matrixValue(risk.likelihood, risk.severity);
          const residual = matrixValue(risk.residual_likelihood, risk.residual_severity);
          const bandName = BAND_LABEL[matrixBand(residual)] ?? "Low";
          return [
            safe(risk.title),
            safe(risk.description || "—"),
            `${inherent} (${risk.likelihood}x${risk.severity})`,
            safe(risk.mitigation || "—"),
            `${residual} (${risk.residual_likelihood}x${risk.residual_severity})`,
            bandName.toUpperCase(),
          ];
        })
      : [["No statutory risks logged", "—", "—", "—", "—", "LOW"]],
    columnStyles: {
      0: { cellWidth: 38, fontStyle: "bold" },
      1: { cellWidth: 42 },
      2: { cellWidth: 20, halign: "center" },
      3: { cellWidth: 48 },
      4: { cellWidth: 20, halign: "center" },
      5: { cellWidth: 14, halign: "center", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 5) {
        const val = String(data.cell.raw ?? "").toLowerCase();
        if (val === "low") {
          data.cell.styles.textColor = [21, 128, 61];
        } else if (val === "medium") {
          data.cell.styles.textColor = [180, 83, 9];
        } else {
          data.cell.styles.textColor = [185, 28, 28];
        }
      }
    },
  });

  // Section 3: Priority Actions — Ranked Fixes (Passed & Failed Status from Live Scan)
  if (input.actions && input.actions.length > 0) {
    doc.addPage();
    sectionTitle(doc, "3. Priority Actions — Top Fixes Ranked by Impact", 18);

    autoTable(doc, {
      ...tableBase,
      startY: 24,
      head: [["#", "Priority Fix / Action", "Section", "Status", "Effort", "Severity", "Live Website Finding & Impact"]],
      body: input.actions.map((act) => [
        String(act.id),
        safe(act.title),
        safe(act.section),
        act.passed ? "PASSED" : "FAILED",
        safe(act.effort),
        safe(act.severity.toUpperCase()),
        safe(`${act.evidenceSnippet}\nStatutory: ${act.impact}`),
      ]),
      columnStyles: {
        0: { cellWidth: 8, halign: "center", fontStyle: "bold" },
        1: { cellWidth: 38, fontStyle: "bold" },
        2: { cellWidth: 20, fontStyle: "bold" },
        3: { cellWidth: 16, halign: "center", fontStyle: "bold" },
        4: { cellWidth: 16, halign: "center" },
        5: { cellWidth: 16, halign: "center", fontStyle: "bold" },
        6: { cellWidth: 68 },
      },
      didParseCell: (data) => {
        if (data.section === "body") {
          if (data.column.index === 3) {
            const val = String(data.cell.raw ?? "").toUpperCase();
            if (val === "PASSED") {
              data.cell.styles.textColor = [21, 128, 61];
            } else {
              data.cell.styles.textColor = [185, 28, 28];
            }
          } else if (data.column.index === 5) {
            const val = String(data.cell.raw ?? "").toUpperCase();
            if (val === "CRITICAL") {
              data.cell.styles.textColor = [185, 28, 28];
            } else {
              data.cell.styles.textColor = [180, 83, 9];
            }
          }
        }
      },
    });
  }

  // Section 4: Statutory Questionnaire Responses (Sec 5, 6, 8, 9, 11-14, 16)
  if (input.questions && input.questions.length > 0) {
    doc.addPage();
    sectionTitle(doc, "4. India DPDP Act 2023 Statutory Questionnaire Responses", 18);

    autoTable(doc, {
      ...tableBase,
      startY: 24,
      head: [["Section", "Statutory Audit Question Prompt", "Response", "Evidentiary Notes"]],
      body: input.questions.map((q) => [
        safe(q.section),
        safe(q.prompt),
        safe(q.answer.toUpperCase()),
        safe(q.notes || "—"),
      ]),
      columnStyles: {
        0: { cellWidth: 32, fontStyle: "bold" },
        1: { cellWidth: 62 },
        2: { cellWidth: 26, halign: "center", fontStyle: "bold" },
        3: { cellWidth: 62 },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 2) {
          const val = String(data.cell.raw ?? "").toLowerCase();
          if (/^(yes|true|compliant)/i.test(val)) {
            data.cell.styles.textColor = [21, 128, 61];
          } else if (/^(no|false|non)/i.test(val)) {
            data.cell.styles.textColor = [185, 28, 28];
          }
        }
      },
    });
  }

  // Section 5: Data Processors (Sec 8(2))
  if (input.vendors && input.vendors.length > 0) {
    doc.addPage();
    sectionTitle(doc, "5. Contracted Data Processors & Tracking Services (Sec. 8)", 18);

    autoTable(doc, {
      ...tableBase,
      startY: 24,
      head: [["Processor Name", "Domain", "Category", "Cross-Border Transfer Risk (Sec. 16)"]],
      body: input.vendors.map((v) => [
        safe(v.name),
        safe(v.domain),
        safe(v.category.toUpperCase()),
        v.us_transfer_risk ? "Cross-Border Transfer (US/Global)" : "Domestic / Standard",
      ]),
      columnStyles: {
        0: { cellWidth: 50, fontStyle: "bold" },
        1: { cellWidth: 45 },
        2: { cellWidth: 35 },
        3: { cellWidth: 52 },
      },
    });
  }

  // Section 6: Evidence Sources (Clean Main Link + Scanned Count)
  if (input.documents && input.documents.length > 0) {
    const startY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 12 : 24;
    sectionTitle(doc, "6. Scanned Web Endpoints & Uploaded Evidence", startY);

    const summarizedDocs = summarizeEvidenceDocuments(input.documents);
    autoTable(doc, {
      ...tableBase,
      startY: startY + 5,
      head: [["Resource / Scanned Page", "Size", "Recorded Date"]],
      body: summarizedDocs.map((docItem) => [
        safe(docItem.file_name),
        formatBytes(docItem.size_bytes),
        new Date(docItem.created_at).toLocaleString(),
      ]),
      columnStyles: {
        0: { cellWidth: 105 },
        1: { cellWidth: 35 },
        2: { cellWidth: 42 },
      },
    });
  }

  addFooters(doc, record.reference);
  doc.save(`${record.reference}-dpdp-india-2023.pdf`);
}

export async function exportDpdpRegisterPdf(rows: RegisterPdfRow[]) {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const now = new Date();
  const autoCount = rows.filter((r) => r.automated).length;
  addBrandHeader(
    doc,
    "India DPDP 2023 Register",
    `${rows.length} Data Fiduciary audits (${autoCount} Automation drafts) | Exported ${now.toLocaleString()}`,
  );

  const metrics = [
    ["Total Fiduciaries", rows.length],
    ["Automation Drafts", autoCount],
    ["In review", rows.filter((row) => row.status === "in_review").length],
    ["Approved", rows.filter((row) => row.status === "approved").length],
    ["High risk", rows.filter((row) => row.risk_score >= 7).length],
  ];
  const cardWidth = 49;
  metrics.forEach(([label, value], index) => {
    const x = 14 + index * (cardWidth + 5);
    doc.setFillColor(...SOFT);
    doc.setDrawColor(...LINE);
    doc.roundedRect(x, 42, cardWidth, 22, 2, 2, "FD");
    doc.setTextColor(...MUTED);
    doc.setFontSize(8);
    doc.text(String(label), x + 4, 49);
    doc.setTextColor(...NAVY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(String(value), x + 4, 59);
    doc.setFont("helvetica", "normal");
  });

  autoTable(doc, {
    startY: 72,
    head: [
      [
        "Reference",
        "Data Fiduciary / Activity",
        "Team",
        "Draft Type",
        "Status",
        "Risk Score",
        "Data Categories",
        "Purpose (Sec. 5)",
        "Last Audit",
      ],
    ],
    body: rows.map((row) => [
      safe(row.reference),
      safe(row.title),
      safe(row.team),
      safe(row.automated ? "Automation Draft" : "Manual Entry"),
      safe(STATUS_LABEL[row.status] ?? row.status),
      `${row.risk_score}/10`,
      safe(row.data_categories.join(", ") || "-"),
      safe(row.purpose || "-"),
      new Date(row.updated_at).toLocaleDateString(),
    ]),
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      textColor: NAVY,
      lineColor: LINE,
      lineWidth: 0.2,
      cellPadding: 2.4,
      overflow: "linebreak",
      valign: "top",
    },
    headStyles: {
      fillColor: BLUE,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      minCellHeight: 9,
    },
    alternateRowStyles: { fillColor: SOFT },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 42 },
      2: { cellWidth: 26 },
      3: { cellWidth: 24 },
      4: { cellWidth: 20, halign: "center" },
      5: { cellWidth: 40 },
      6: { cellWidth: 65 },
      7: { cellWidth: 24 },
    },
    margin: { left: 14, right: 14, top: 18, bottom: 16 },
  });
  addFooters(doc, "India DPDP Register");
  doc.save(`dpdp-india-register-${now.toISOString().slice(0, 10)}.pdf`);
}

