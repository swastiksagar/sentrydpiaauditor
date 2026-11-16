import { useState, useMemo, useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  GitCompare,
  GitCommit,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Diff,
  ExternalLink,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
  FileText,
  Clock,
  TrendingDown,
  TrendingUp,
  Minus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  calculateScanDiff,
  draftToSnapshot,
  extractTargetDisplay,
  type ScanComparisonResult,
} from "@/lib/duplicate-scan";
import {
  getAssessmentComparisonSnapshot,
  appendVersionFromDraft,
} from "@/lib/duplicate-scan.functions";
import type { VersionSnapshot } from "@/lib/versions.functions";
import type { DraftAssessment } from "@/lib/generate.functions";
import { riskLabel } from "@/lib/dpia";

export interface DuplicateCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Either two assessment IDs or an assessment list to pick from:
  assessmentAId?: string | undefined;
  assessmentBId?: string | undefined;
  availableAssessments?: any[] | undefined;
  // Or in draft mode (from /generate):
  isDraftMode?: boolean | undefined;
  draftData?:
    | {
        draft: DraftAssessment;
        label: string;
        riskScore: number;
        existingAssessment: any;
      }
    | undefined;
  onSaveAsVersionSuccess?: ((versionNumber: string) => void) | undefined;
}

export function DuplicateCompareModal({
  isOpen,
  onClose,
  assessmentAId: initialAId,
  assessmentBId: initialBId,
  availableAssessments = [],
  isDraftMode = false,
  draftData,
  onSaveAsVersionSuccess,
}: DuplicateCompareModalProps) {
  const navigate = useNavigate();
  const getSnapshot = useServerFn(getAssessmentComparisonSnapshot);
  const appendDraftVersion = useServerFn(appendVersionFromDraft);

  // Tab state
  const [activeTab, setActiveTab] = useState<"risks" | "answers" | "metadata">("risks");

  // Selection state
  const [selectedAId, setSelectedAId] = useState<string>(
    initialAId || availableAssessments[1]?.id || availableAssessments[0]?.id || "",
  );
  const [selectedBId, setSelectedBId] = useState<string>(
    initialBId || availableAssessments[0]?.id || "",
  );
  const [isAppending, setIsAppending] = useState(false);

  // Sync state if props change
  useEffect(() => {
    if (initialAId) setSelectedAId(initialAId);
    if (initialBId) setSelectedBId(initialBId);
    else if (availableAssessments.length >= 2 && !initialBId) {
      // Pick first two as default A (older) and B (newer)
      setSelectedAId(availableAssessments[1]?.id ?? availableAssessments[0]?.id);
      setSelectedBId(availableAssessments[0]?.id);
    }
  }, [initialAId, initialBId, availableAssessments]);

  // Query snapshot for A
  const snapAQuery = useQuery({
    queryKey: [
      "assessment-compare-snapshot",
      isDraftMode ? draftData?.existingAssessment?.id : selectedAId,
    ],
    enabled: Boolean(isOpen && (isDraftMode ? draftData?.existingAssessment?.id : selectedAId)),
    queryFn: async () => {
      const id = isDraftMode ? draftData?.existingAssessment?.id : selectedAId;
      if (!id) return null;
      return await getSnapshot({ data: { assessmentId: id } });
    },
  });

  // Query snapshot for B (if not in draft mode)
  const snapBQuery = useQuery({
    queryKey: ["assessment-compare-snapshot", selectedBId],
    enabled: Boolean(isOpen && !isDraftMode && selectedBId && selectedBId !== selectedAId),
    queryFn: async () => {
      if (!selectedBId) return null;
      return await getSnapshot({ data: { assessmentId: selectedBId } });
    },
  });

  // Construct snapshot objects
  const snapshotA: VersionSnapshot | null = snapAQuery.data?.snapshot ?? null;
  const snapshotB: VersionSnapshot | null = useMemo(() => {
    if (isDraftMode && draftData) {
      return draftToSnapshot(draftData.draft, draftData.label, draftData.riskScore);
    }
    return snapBQuery.data?.snapshot ?? null;
  }, [isDraftMode, draftData, snapBQuery.data]);

  // Compute diff
  const diffResult: ScanComparisonResult | null = useMemo(() => {
    if (!snapshotA || !snapshotB) return null;
    return calculateScanDiff(snapshotA, snapshotB);
  }, [snapshotA, snapshotB]);

  if (!isOpen) return null;

  const targetTitle =
    (isDraftMode ? draftData?.existingAssessment?.title : snapshotA?.assessment?.title) ||
    "Duplicate Scan Comparison";

  async function handleAppendAsVersion() {
    if (!isDraftMode || !draftData) return;
    setIsAppending(true);
    try {
      const res = await appendDraftVersion({
        data: {
          existingAssessmentId: draftData.existingAssessment.id,
          label: `Automated Re-scan (${new Date().toLocaleDateString()})`,
          note: `Scanned target ${draftData.label} — Score: ${draftData.riskScore}/10`,
          riskScore: draftData.riskScore,
          answers: draftData.draft.answers,
          risks: draftData.draft.risks || [],
        },
      });
      toast.success(
        `Saved as version ${res.versionNumber} on ${draftData.existingAssessment.reference}`,
      );
      onSaveAsVersionSuccess?.(res.versionNumber);
      onClose();
      navigate({ to: "/assessments/$id", params: { id: draftData.existingAssessment.id } });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setIsAppending(false);
    }
  }

  const isLoading = snapAQuery.isLoading || (!isDraftMode && snapBQuery.isLoading);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      className="fixed inset-0 z-[100] grid place-items-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 pt-16 sm:pt-4 animate-in fade-in duration-150 overflow-y-auto"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-card border border-line bg-surface shadow-overlay animate-in zoom-in-95 duration-150 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4 bg-field/30">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-control bg-accent-tint text-accent border border-line shadow-hairline">
              <GitCompare className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-accent font-bold">
                  Duplicate Scan Inspector
                </span>
                <span className="rounded-chip border border-line bg-surface px-1.5 py-0.2 font-mono text-[10px] text-ink-3">
                  Side-by-Side Diff
                </span>
              </div>
              <h2
                id="compare-modal-title"
                className="font-display text-base font-semibold tracking-tight text-ink mt-0.5 truncate max-w-md"
              >
                {targetTitle}
              </h2>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close"
            className="size-7 rounded-control text-ink-3 hover:text-ink"
          >
            <X className="size-4" />
          </Button>
        </div>

        {/* Scan Selector Bar */}
        <div className="border-b border-line bg-field/10 px-5 py-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
            {/* Scan A Selector */}
            <div className="rounded-control border border-line bg-surface p-2.5 shadow-hairline">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-mono uppercase font-bold text-ink-3 flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-orange" />
                  Baseline Scan (A)
                </span>
                <span className="font-mono text-ink-3">
                  Score:{" "}
                  <strong className="text-ink">
                    {snapshotA?.score ?? snapAQuery.data?.assessment?.risk_score ?? "—"}/10
                  </strong>
                </span>
              </div>
              {availableAssessments.length > 2 && !isDraftMode ? (
                <select
                  value={selectedAId}
                  onChange={(e) => setSelectedAId(e.target.value)}
                  className="w-full h-7 rounded border border-line bg-surface text-xs font-medium text-ink px-2"
                >
                  {availableAssessments.map((a) => (
                    <option key={a.id} value={a.id} disabled={a.id === selectedBId}>
                      {a.reference} — {a.title} ({new Date(a.created_at).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-ink truncate">
                    {snapshotA?.assessment?.reference} · {snapshotA?.assessment?.title}
                  </span>
                  <span className="text-[11px] text-ink-3 font-mono">
                    {snapAQuery.data?.versionNumber ?? "v1.0"}
                  </span>
                </div>
              )}
            </div>

            {/* Scan B Selector */}
            <div className="rounded-control border border-line bg-surface p-2.5 shadow-hairline">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-mono uppercase font-bold text-accent flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-accent" />
                  {isDraftMode ? "New In-Flight Scan (B)" : "Compared Scan (B)"}
                </span>
                <span className="font-mono text-ink-3">
                  Score:{" "}
                  <strong className="text-ink">
                    {snapshotB?.score ?? (isDraftMode ? draftData?.riskScore : "—")}/10
                  </strong>
                </span>
              </div>
              {isDraftMode ? (
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-accent truncate">
                    Draft Scan: {draftData?.label || "Live Scanner"}
                  </span>
                  <span className="text-[11px] font-mono text-accent bg-accent-tint/40 px-1.5 py-0.2 rounded-chip font-bold">
                    Draft
                  </span>
                </div>
              ) : availableAssessments.length > 2 ? (
                <select
                  value={selectedBId}
                  onChange={(e) => setSelectedBId(e.target.value)}
                  className="w-full h-7 rounded border border-line bg-surface text-xs font-medium text-ink px-2"
                >
                  {availableAssessments.map((a) => (
                    <option key={a.id} value={a.id} disabled={a.id === selectedAId}>
                      {a.reference} — {a.title} ({new Date(a.created_at).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-ink truncate">
                    {snapshotB?.assessment?.reference} · {snapshotB?.assessment?.title}
                  </span>
                  <span className="text-[11px] text-ink-3 font-mono">
                    {snapBQuery.data?.versionNumber ?? "Latest"}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Executive Score Delta & Metric Cards */}
        {diffResult && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 px-5 py-3 border-b border-line bg-canvas">
            {/* Score Delta Card */}
            <div className="rounded-control border border-line bg-surface p-2.5 shadow-hairline">
              <span className="text-[10px] font-mono uppercase text-ink-3 font-semibold block">
                Risk Score Movement
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-sm font-mono font-bold text-ink">
                  {diffResult.scoreA} → {diffResult.scoreB}
                </span>
                {diffResult.scoreDelta < 0 ? (
                  <span className="flex items-center gap-0.5 text-[10.5px] font-mono font-bold text-green bg-green-tint px-1.5 py-0.5 rounded-chip">
                    <TrendingDown className="size-3" />
                    {diffResult.scoreDelta} (Improved)
                  </span>
                ) : diffResult.scoreDelta > 0 ? (
                  <span className="flex items-center gap-0.5 text-[10.5px] font-mono font-bold text-red bg-red-tint px-1.5 py-0.5 rounded-chip">
                    <TrendingUp className="size-3" />+{diffResult.scoreDelta} (Elevated)
                  </span>
                ) : (
                  <span className="flex items-center gap-0.5 text-[10.5px] font-mono font-bold text-ink-3 bg-field px-1.5 py-0.5 rounded-chip">
                    <Minus className="size-3" /> 0.0 (Unchanged)
                  </span>
                )}
              </div>
            </div>

            {/* Added Risks */}
            <div className="rounded-control border border-line bg-surface p-2.5 shadow-hairline">
              <span className="text-[10px] font-mono uppercase text-ink-3 font-semibold block">
                New Risks Detected
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span
                  className={`text-sm font-mono font-bold ${diffResult.addedRisks.length > 0 ? "text-red" : "text-ink"}`}
                >
                  +{diffResult.addedRisks.length}
                </span>
                <span className="text-[11px] text-ink-3 font-mono">
                  {diffResult.addedRisks.length === 1 ? "threat" : "threats"}
                </span>
              </div>
            </div>

            {/* Resolved Risks */}
            <div className="rounded-control border border-line bg-surface p-2.5 shadow-hairline">
              <span className="text-[10px] font-mono uppercase text-ink-3 font-semibold block">
                Mitigated / Resolved
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span
                  className={`text-sm font-mono font-bold ${diffResult.removedRisks.length > 0 ? "text-green" : "text-ink"}`}
                >
                  -{diffResult.removedRisks.length}
                </span>
                <span className="text-[11px] text-ink-3 font-mono">
                  {diffResult.removedRisks.length === 1 ? "resolved" : "resolved"}
                </span>
              </div>
            </div>

            {/* Answer Diffs */}
            <div className="rounded-control border border-line bg-surface p-2.5 shadow-hairline">
              <span className="text-[10px] font-mono uppercase text-ink-3 font-semibold block">
                Screening Diffs
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span
                  className={`text-sm font-mono font-bold ${diffResult.answerDiffs.length > 0 ? "text-accent" : "text-ink"}`}
                >
                  {diffResult.answerDiffs.length}
                </span>
                <span className="text-[11px] text-ink-3 font-mono">questions changed</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 border-b border-line px-5 py-2 bg-field/20">
          <button
            type="button"
            onClick={() => setActiveTab("risks")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-control transition-colors ${
              activeTab === "risks"
                ? "bg-accent text-white shadow-hairline"
                : "text-ink-2 hover:bg-hover hover:text-ink"
            }`}
          >
            <ShieldAlert className="size-3.5" />
            <span>Risks Delta</span>
            <span
              className={`rounded-chip px-1 py-0.2 text-[10px] font-mono tabular-nums ${
                activeTab === "risks" ? "bg-white/20 text-white" : "bg-field text-ink-3"
              }`}
            >
              {(diffResult?.addedRisks.length ?? 0) + (diffResult?.removedRisks.length ?? 0)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("answers")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-control transition-colors ${
              activeTab === "answers"
                ? "bg-accent text-white shadow-hairline"
                : "text-ink-2 hover:bg-hover hover:text-ink"
            }`}
          >
            <Diff className="size-3.5" />
            <span>Questionnaire Evidence</span>
            <span
              className={`rounded-chip px-1 py-0.2 text-[10px] font-mono tabular-nums ${
                activeTab === "answers" ? "bg-white/20 text-white" : "bg-field text-ink-3"
              }`}
            >
              {diffResult?.answerDiffs.length ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("metadata")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-control transition-colors ${
              activeTab === "metadata"
                ? "bg-accent text-white shadow-hairline"
                : "text-ink-2 hover:bg-hover hover:text-ink"
            }`}
          >
            <Layers className="size-3.5" />
            <span>System Profile</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {isLoading && (
            <div className="flex items-center justify-center py-16 text-xs text-ink-3">
              <span className="size-4 animate-spin rounded-full border border-accent border-t-transparent mr-2" />
              Loading duplicate scan snapshots and computing diff…
            </div>
          )}

          {!isLoading && !diffResult && (
            <div className="py-12 text-center text-xs text-ink-3">
              Unable to calculate comparison. Select two different scans to compare.
            </div>
          )}

          {!isLoading && diffResult && (
            <>
              {/* TAB 1: RISKS DELTA */}
              {activeTab === "risks" && (
                <div className="space-y-4">
                  {/* Added Risks */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-chip border border-red/30 bg-red-tint/30 px-2 py-0.5 text-[10.5px] font-mono font-bold text-red">
                        + NEW RISKS ({diffResult.addedRisks.length})
                      </span>
                      <span className="text-xs text-ink-3">
                        Identified in comparison scan but absent from baseline
                      </span>
                    </div>

                    {diffResult.addedRisks.length === 0 ? (
                      <div className="rounded-control border border-line bg-canvas/60 p-3 text-xs text-ink-3">
                        No new risks detected in the comparison scan.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {diffResult.addedRisks.map((r, i) => (
                          <div
                            key={`added-${i}`}
                            className="rounded-control border border-red/30 bg-red-tint/10 p-3 space-y-1.5 text-xs shadow-hairline"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className="font-semibold text-ink">{r.title}</span>
                              <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                                <span className="text-ink-3">Inherent: {r.inherent}</span>
                                <span className="font-bold text-red">Residual: {r.residual}</span>
                              </div>
                            </div>
                            {r.description && (
                              <p className="text-ink-2 text-[11.5px] leading-relaxed">
                                {r.description}
                              </p>
                            )}
                            {r.mitigation && (
                              <div className="text-[11px] text-ink-3 bg-surface/80 rounded p-2 border border-line">
                                <strong className="text-ink">Safeguard: </strong>
                                {r.mitigation}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Removed / Mitigated Risks */}
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-chip border border-green/30 bg-green-tint/30 px-2 py-0.5 text-[10.5px] font-mono font-bold text-green">
                        ✓ RESOLVED / MITIGATED ({diffResult.removedRisks.length})
                      </span>
                      <span className="text-xs text-ink-3">
                        Present in baseline but no longer detected in comparison scan
                      </span>
                    </div>

                    {diffResult.removedRisks.length === 0 ? (
                      <div className="rounded-control border border-line bg-canvas/60 p-3 text-xs text-ink-3">
                        No risks resolved compared to baseline.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {diffResult.removedRisks.map((r, i) => (
                          <div
                            key={`rem-${i}`}
                            className="rounded-control border border-green/30 bg-green-tint/10 p-3 space-y-1 text-xs shadow-hairline"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-semibold text-ink line-through decoration-green">
                                {r.title}
                              </span>
                              <span className="font-mono text-green text-[11px] font-bold">
                                Resolved
                              </span>
                            </div>
                            {r.description && (
                              <p className="text-ink-3 text-[11.5px]">{r.description}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Common Risks */}
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-chip border border-line bg-field px-2 py-0.5 text-[10.5px] font-mono font-bold text-ink-2">
                        COMMON RISKS ({diffResult.commonRisks.length})
                      </span>
                      <span className="text-xs text-ink-3">
                        Risks tracked across both scans with residual severity deltas
                      </span>
                    </div>

                    {diffResult.commonRisks.length === 0 ? (
                      <div className="rounded-control border border-line bg-canvas/60 p-3 text-xs text-ink-3">
                        No overlapping risks between scans.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {diffResult.commonRisks.map((r, i) => (
                          <div
                            key={`com-${i}`}
                            className="rounded-control border border-line bg-surface p-3 space-y-1.5 text-xs shadow-hairline"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-semibold text-ink">{r.title}</span>
                              <div className="flex items-center gap-2 font-mono text-[11px]">
                                <span className="text-ink-3">Residual:</span>
                                <span>{r.oldResidual}</span>
                                <ArrowRight className="size-3 text-ink-3" />
                                <span
                                  className={
                                    r.newResidual < r.oldResidual
                                      ? "text-green font-bold"
                                      : r.newResidual > r.oldResidual
                                        ? "text-red font-bold"
                                        : "font-semibold text-ink"
                                  }
                                >
                                  {r.newResidual}
                                </span>
                              </div>
                            </div>
                            {r.mitigationChanged && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] pt-1 border-t border-line">
                                <div className="rounded bg-red-tint/10 p-2 border border-red/20">
                                  <span className="font-mono text-[10px] text-red font-bold uppercase block mb-0.5">
                                    Baseline Safeguard
                                  </span>
                                  <span className="text-ink-2">{r.oldMitigation}</span>
                                </div>
                                <div className="rounded bg-green-tint/10 p-2 border border-green/20">
                                  <span className="font-mono text-[10px] text-green font-bold uppercase block mb-0.5">
                                    Updated Safeguard
                                  </span>
                                  <span className="text-ink-2">{r.newMitigation}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: SCREENING QUESTIONNAIRE EVIDENCE DIFF */}
              {activeTab === "answers" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-ink-3 pb-1 border-b border-line">
                    <span>
                      Changed Screening Questions:{" "}
                      <strong className="text-ink">{diffResult.answerDiffs.length}</strong>
                    </span>
                    <span className="text-[11px] font-mono">
                      {diffResult.answerDiffs.length === 0 ? "100% Identical" : "Evidence Updated"}
                    </span>
                  </div>

                  {diffResult.answerDiffs.length === 0 ? (
                    <div className="rounded-control border border-line bg-canvas/60 p-6 text-center text-xs text-ink-3">
                      <CheckCircle2 className="size-5 text-green mx-auto mb-2" />
                      All screening responses and evidence notes are identical between both scans.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {diffResult.answerDiffs.map((d, i) => (
                        <div
                          key={`ans-${i}`}
                          className="rounded-control border border-line bg-surface p-3.5 space-y-2.5 text-xs shadow-hairline"
                        >
                          <div className="font-semibold text-ink">{d.prompt}</div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-line">
                            {/* Baseline Answer */}
                            <div className="rounded-control bg-field/60 border border-line p-2.5 space-y-1">
                              <span className="font-mono text-[10px] font-bold text-ink-3 uppercase">
                                Baseline Response (A)
                              </span>
                              <div className="font-semibold text-ink">{d.ansA}</div>
                              {d.notesA && (
                                <p className="text-[11px] text-ink-3 leading-relaxed mt-1">
                                  {d.notesA}
                                </p>
                              )}
                            </div>

                            {/* Comparison Answer */}
                            <div className="rounded-control bg-accent-tint/15 border border-accent/30 p-2.5 space-y-1">
                              <span className="font-mono text-[10px] font-bold text-accent uppercase">
                                Comparison Response (B)
                              </span>
                              <div className="font-semibold text-ink">{d.ansB}</div>
                              {d.notesB && (
                                <p className="text-[11px] text-ink-2 leading-relaxed mt-1">
                                  {d.notesB}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: SYSTEM PROFILE & METADATA DIFF */}
              {activeTab === "metadata" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Baseline Profile */}
                    <div className="rounded-control border border-line bg-surface p-3.5 space-y-2 text-xs">
                      <span className="font-mono text-[10px] font-bold uppercase text-ink-3">
                        Baseline Profile (A)
                      </span>
                      <div>
                        <span className="text-[11px] text-ink-3 block">Target Title</span>
                        <span className="font-semibold text-ink">
                          {snapshotA?.assessment?.title}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-ink-3 block">Processing Purpose</span>
                        <p className="text-ink-2 text-[11.5px] mt-0.5">
                          {snapshotA?.assessment?.purpose || "Not specified"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-ink-3 block">Legal Basis</span>
                        <span className="text-ink">
                          {snapshotA?.assessment?.legal_basis || "Not specified"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-ink-3 block">Data Categories</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {(snapshotA?.assessment?.data_categories ?? []).map((cat, i) => (
                            <span
                              key={i}
                              className="rounded-chip border border-line bg-field px-1.5 py-0.5 text-[10.5px] text-ink-2 font-mono"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Comparison Profile */}
                    <div className="rounded-control border border-accent/30 bg-surface p-3.5 space-y-2 text-xs">
                      <span className="font-mono text-[10px] font-bold uppercase text-accent">
                        Comparison Profile (B)
                      </span>
                      <div>
                        <span className="text-[11px] text-ink-3 block">Target Title</span>
                        <span className="font-semibold text-ink">
                          {snapshotB?.assessment?.title}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-ink-3 block">Processing Purpose</span>
                        <p className="text-ink-2 text-[11.5px] mt-0.5">
                          {snapshotB?.assessment?.purpose || "Not specified"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-ink-3 block">Legal Basis</span>
                        <span className="text-ink">
                          {snapshotB?.assessment?.legal_basis || "Not specified"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-ink-3 block">Data Categories</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {(snapshotB?.assessment?.data_categories ?? []).map((cat, i) => (
                            <span
                              key={i}
                              className={`rounded-chip border px-1.5 py-0.5 text-[10.5px] font-mono ${
                                diffResult.metadataDiff.categoriesAdded.includes(cat)
                                  ? "border-accent/40 bg-accent-tint text-accent font-bold"
                                  : "border-line bg-field text-ink-2"
                              }`}
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Actions Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-line px-5 py-3.5 bg-field/30">
          <div className="flex items-center gap-2">
            {!isDraftMode && selectedAId && (
              <Link to="/assessments/$id" params={{ id: selectedAId }} target="_blank">
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5 shadow-hairline">
                  <ExternalLink className="size-3 text-ink-3" />
                  <span>Open Baseline (A)</span>
                </Button>
              </Link>
            )}
            {!isDraftMode && selectedBId && (
              <Link to="/assessments/$id" params={{ id: selectedBId }} target="_blank">
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5 shadow-hairline">
                  <ExternalLink className="size-3 text-ink-3" />
                  <span>Open Comparison (B)</span>
                </Button>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {isDraftMode && (
              <Button
                size="sm"
                variant="secondary"
                disabled={isAppending}
                onClick={handleAppendAsVersion}
                className="h-8 text-xs gap-1.5 bg-accent text-white hover:bg-accent/90 shadow-btn"
              >
                {isAppending ? (
                  <span className="size-3.5 animate-spin rounded-full border border-white border-t-transparent mr-1" />
                ) : (
                  <GitCommit className="size-3.5" />
                )}
                <span>Save as Version Checkpoint</span>
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={onClose} className="h-8 text-xs">
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
