import { QUESTIONS, riskLabel } from "@/lib/dpia";
import type { DraftAssessment } from "@/lib/generate.functions";
import type { VersionSnapshot } from "@/lib/versions.functions";
import {
  normalizeSnapshotAnswers,
  normalizeSnapshotRisks,
  normalizeSnapshotControls,
} from "@/lib/versions.functions";

/**
 * Parses and extracts a clean host/domain from a string or URL.
 */
export function cleanHostFromUrl(raw?: string | null): string | null {
  if (!raw) return null;
  let text = raw.trim();
  if (!text) return null;

  // If starts with http:// or https://
  if (!/^https?:\/\//i.test(text)) {
    // Check if it resembles a domain or localhost
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(text) || /^localhost(:\d+)?$/i.test(text)) {
      text = `https://${text}`;
    }
  }

  try {
    const parsed = new URL(text);
    return parsed.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

/**
 * Extracts a normalized comparison key for an assessment or target string.
 * Used to identify duplicate scans of the same system/target across the register.
 */
export function extractTargetKey(item: {
  title?: string | null;
  description?: string | null;
  purpose?: string | null;
  id?: string | null;
  url?: string | null;
}): string {
  // 1. Direct explicit URL
  if (item.url) {
    const host = cleanHostFromUrl(item.url);
    if (host) return host;
  }

  // 2. Client-side localStorage lookup cache if available
  if (typeof window !== "undefined" && item.id) {
    try {
      const stored = localStorage.getItem(`dpia-lookup-${item.id}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.target) {
          const host = cleanHostFromUrl(parsed.target);
          if (host) return host;
        }
        if (parsed.links) {
          const first = String(parsed.links)
            .split(/\r?\n/)
            .find((l) => /^https?:\/\//i.test(l.trim()));
          if (first) {
            const host = cleanHostFromUrl(first);
            if (host) return host;
          }
        }
      }
    } catch {
      // ignore localStorage errors
    }
  }

  // 3. Check title for URL / domain
  const rawTitle = (item.title ?? "").trim();
  const hostFromTitle = cleanHostFromUrl(rawTitle);
  if (hostFromTitle) return hostFromTitle;

  // 4. Check description or purpose for URL pattern
  const text = `${item.description ?? ""} ${item.purpose ?? ""}`;
  const urlMatch = text.match(/https?:\/\/[^\s"'<>]+/i)?.[0];
  if (urlMatch) {
    const hostFromDesc = cleanHostFromUrl(urlMatch);
    if (hostFromDesc) return hostFromDesc;
  }

  // 5. Fallback: normalize title by stripping noise and version suffixes
  const normalizedTitle = rawTitle
    .toLowerCase()
    .replace(/\s*\(copy\)/gi, "")
    .replace(/\s*\(v\d+(\.\d+)?\)/gi, "")
    .replace(/\s*-\s*copy/gi, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  return normalizedTitle;
}

/**
 * Human-readable display label for a target.
 */
export function extractTargetDisplay(item: {
  title?: string | null;
  description?: string | null;
  purpose?: string | null;
  id?: string | null;
}): string {
  const host = cleanHostFromUrl(item.title);
  if (host) return host;
  return (item.title ?? "").trim() || "Target System";
}

export interface DuplicateScanGroup {
  targetKey: string;
  targetDisplay: string;
  assessments: any[];
}

/**
 * Groups a list of assessments by normalized target key and finds all duplicate scans.
 */
export function findDuplicateScans(assessments: any[]): {
  groups: DuplicateScanGroup[];
  duplicateAssessmentIdSet: Set<string>;
  duplicatesByAssessmentId: Map<string, { group: DuplicateScanGroup; peers: any[] }>;
} {
  const grouped = new Map<string, any[]>();

  for (const item of assessments) {
    if (!item) continue;
    const key = extractTargetKey(item);
    if (!key) continue;

    const list = grouped.get(key) ?? [];
    list.push(item);
    grouped.set(key, list);
  }

  const groups: DuplicateScanGroup[] = [];
  const duplicateAssessmentIdSet = new Set<string>();
  const duplicatesByAssessmentId = new Map<
    string,
    { group: DuplicateScanGroup; peers: any[] }
  >();

  for (const [targetKey, list] of grouped.entries()) {
    if (list.length > 1) {
      // Sort assessments newest first
      const sorted = [...list].sort(
        (a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime(),
      );

      const group: DuplicateScanGroup = {
        targetKey,
        targetDisplay: extractTargetDisplay(sorted[0]),
        assessments: sorted,
      };
      groups.push(group);

      for (const item of sorted) {
        duplicateAssessmentIdSet.add(item.id);
        const peers = sorted.filter((p) => p.id !== item.id);
        duplicatesByAssessmentId.set(item.id, { group, peers });
      }
    }
  }

  return {
    groups,
    duplicateAssessmentIdSet,
    duplicatesByAssessmentId,
  };
}

export interface RiskDeltaItem {
  title: string;
  description?: string;
  oldInherent?: number;
  newInherent?: number;
  oldResidual?: number;
  newResidual?: number;
  mitigationChanged?: boolean;
  oldMitigation?: string;
  newMitigation?: string;
  status: "added" | "resolved" | "common";
}

export interface AnswerDiffItem {
  questionId: string;
  prompt: string;
  ansA: string;
  notesA: string;
  ansB: string;
  notesB: string;
}

export interface ScanComparisonResult {
  scoreA: number;
  scoreB: number;
  scoreDelta: number; // positive = increased risk, negative = improved/reduced risk
  statusA: string;
  statusB: string;
  addedRisks: Array<{
    title: string;
    description: string;
    inherent: number;
    residual: number;
    mitigation: string;
  }>;
  removedRisks: Array<{
    title: string;
    description: string;
    inherent: number;
    residual: number;
    mitigation: string;
  }>;
  commonRisks: Array<{
    title: string;
    oldInherent: number;
    newInherent: number;
    oldResidual: number;
    newResidual: number;
    mitigationChanged: boolean;
    oldMitigation: string;
    newMitigation: string;
  }>;
  answerDiffs: AnswerDiffItem[];
  metadataDiff: {
    titleChanged: boolean;
    purposeChanged: boolean;
    dataSubjectsChanged: boolean;
    legalBasisChanged: boolean;
    categoriesAdded: string[];
    categoriesRemoved: string[];
  };
}

/**
 * Calculates a complete diff between two version snapshots.
 */
export function calculateScanDiff(
  snapA: VersionSnapshot | null,
  snapB: VersionSnapshot | null,
): ScanComparisonResult | null {
  if (!snapA || !snapB) return null;

  const scoreA = snapA.score ?? snapA.assessment?.risk_score ?? 0;
  const scoreB = snapB.score ?? snapB.assessment?.risk_score ?? 0;
  const scoreDelta = Number((scoreB - scoreA).toFixed(1));

  const risksA = normalizeSnapshotRisks(snapA.risks);
  const risksB = normalizeSnapshotRisks(snapB.risks);

  const titlesA = new Map(risksA.map((r) => [r.title.toLowerCase().trim(), r]));
  const titlesB = new Map(risksB.map((r) => [r.title.toLowerCase().trim(), r]));

  const addedRisks = risksB
    .filter((r) => !titlesA.has(r.title.toLowerCase().trim()))
    .map((r) => ({
      title: r.title,
      description: r.description,
      inherent: r.likelihood * r.severity,
      residual: r.residual_likelihood * r.residual_severity,
      mitigation: r.mitigation,
    }));

  const removedRisks = risksA
    .filter((r) => !titlesB.has(r.title.toLowerCase().trim()))
    .map((r) => ({
      title: r.title,
      description: r.description,
      inherent: r.likelihood * r.severity,
      residual: r.residual_likelihood * r.residual_severity,
      mitigation: r.mitigation,
    }));

  const commonRisks = risksB
    .filter((rb) => titlesA.has(rb.title.toLowerCase().trim()))
    .map((rb) => {
      const ra = titlesA.get(rb.title.toLowerCase().trim())!;
      return {
        title: rb.title,
        oldInherent: ra.likelihood * ra.severity,
        newInherent: rb.likelihood * rb.severity,
        oldResidual: ra.residual_likelihood * ra.residual_severity,
        newResidual: rb.residual_likelihood * rb.residual_severity,
        mitigationChanged: ra.mitigation?.trim() !== rb.mitigation?.trim(),
        oldMitigation: ra.mitigation || "None documented",
        newMitigation: rb.mitigation || "None documented",
      };
    });

  // Questionnaire screening answers diff
  const answersListA = normalizeSnapshotAnswers(snapA.answers);
  const answersListB = normalizeSnapshotAnswers(snapB.answers);
  const mapA = new Map(answersListA.map((a) => [a.question_id, a]));
  const mapB = new Map(answersListB.map((a) => [a.question_id, a]));

  const answerDiffs: AnswerDiffItem[] = [];

  for (const q of QUESTIONS) {
    const aVal = mapA.get(q.id);
    const bVal = mapB.get(q.id);
    const ansA = aVal?.answer || "Not answered";
    const ansB = bVal?.answer || "Not answered";
    const notesA = aVal?.notes || "";
    const notesB = bVal?.notes || "";

    if (ansA !== ansB || notesA !== notesB) {
      answerDiffs.push({
        questionId: q.id,
        prompt: q.prompt,
        ansA,
        notesA,
        ansB,
        notesB,
      });
    }
  }

  // Metadata differences
  const catsA = new Set(snapA.assessment?.data_categories ?? []);
  const catsB = new Set(snapB.assessment?.data_categories ?? []);

  const categoriesAdded = [...catsB].filter((c) => !catsA.has(c));
  const categoriesRemoved = [...catsA].filter((c) => !catsB.has(c));

  return {
    scoreA,
    scoreB,
    scoreDelta,
    statusA: snapA.status || snapA.assessment?.status || "draft",
    statusB: snapB.status || snapB.assessment?.status || "draft",
    addedRisks,
    removedRisks,
    commonRisks,
    answerDiffs,
    metadataDiff: {
      titleChanged: (snapA.assessment?.title ?? "") !== (snapB.assessment?.title ?? ""),
      purposeChanged: (snapA.assessment?.purpose ?? "") !== (snapB.assessment?.purpose ?? ""),
      dataSubjectsChanged:
        (snapA.assessment?.data_subjects ?? "") !== (snapB.assessment?.data_subjects ?? ""),
      legalBasisChanged:
        (snapA.assessment?.legal_basis ?? "") !== (snapB.assessment?.legal_basis ?? ""),
      categoriesAdded,
      categoriesRemoved,
    },
  };
}

/**
 * Converts a generated DraftAssessment (from /generate) into a full VersionSnapshot
 * so it can be compared side-by-side with any existing assessment in the register.
 */
export function draftToSnapshot(
  draft: DraftAssessment,
  label: string,
  riskScoreValue: number,
): VersionSnapshot {
  return {
    assessment: {
      reference: "NEW SCAN (DRAFT)",
      title: draft.title || label,
      team: draft.team || "Privacy Team",
      status: "draft",
      purpose: draft.purpose || "",
      description: draft.description || "",
      data_subjects: draft.data_subjects || "",
      legal_basis: draft.legal_basis || "",
      data_categories: draft.data_categories || [],
      risk_score: riskScoreValue,
    },
    answers: Object.entries(draft.answers || {}).map(([question_id, val]) => ({
      question_id,
      answer: val.answer,
      notes: val.notes || "",
    })),
    controls: [],
    risks: (draft.risks || []).map((r) => ({
      title: r.title,
      description: r.description,
      likelihood: r.likelihood,
      severity: r.severity,
      mitigation: r.mitigation,
      residual_likelihood: r.residual_likelihood,
      residual_severity: r.residual_severity,
    })),
    score: riskScoreValue,
    risk_level: riskLabel(riskScoreValue),
    status: "draft",
  };
}
