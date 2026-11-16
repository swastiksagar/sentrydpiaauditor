import { useState, useMemo, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  GitCommit,
  GitCompare,
  RotateCcw,
  GitFork,
  Plus,
  Shield,
  ArrowRight,
  Clock,
  Sparkles,
  ChevronRight,
  Diff,
  CheckCircle2,
  AlertTriangle,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  createAssessmentVersion,
  getAssessmentVersions,
  restoreAssessmentVersion,
  normalizeSnapshotAnswers,
  normalizeSnapshotRisks,
  normalizeSnapshotControls,
  type VersionSnapshot,
} from "@/lib/versions.functions";
import { QUESTIONS, riskLabel } from "@/lib/dpia";

interface VersionsTabProps {
  assessmentId: string;
  currentRiskScore: number;
  currentStatus: string;
  onRefreshAssessment: () => void;
}

export function VersionsTab({
  assessmentId,
  currentRiskScore,
  currentStatus,
  onRefreshAssessment,
}: VersionsTabProps) {
  const queryClient = useQueryClient();
  const getVersions = useServerFn(getAssessmentVersions);
  const createVersion = useServerFn(createAssessmentVersion);
  const restoreVersion = useServerFn(restoreAssessmentVersion);

  const [isCreating, setIsCreating] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newNote, setNewNote] = useState("");
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);

  // Compare mode state
  const [compareMode, setCompareMode] = useState(false);
  const [compareVersionAId, setCompareVersionAId] = useState<string | null>(null);
  const [compareVersionBId, setCompareVersionBId] = useState<string | null>(null);

  const versionsQuery = useQuery({
    queryKey: ["assessment-versions", assessmentId],
    queryFn: async () => {
      return await getVersions({ data: { assessmentId } });
    },
  });

  const versions = useMemo(() => versionsQuery.data ?? [], [versionsQuery.data]);

  // Auto-seed baseline version if empty
  useEffect(() => {
    if (!assessmentId) return;
    if (versionsQuery.isSuccess && versions.length === 0) {
      void (async () => {
        const { getDefaultVersion } = await import("@/lib/assessment-defaults");
        const def = getDefaultVersion(assessmentId, {
          id: assessmentId,
          risk_score: currentRiskScore,
          status: currentStatus,
        });
        const { supabase } = await import("@/integrations/supabase/client");
        await supabase.from("assessment_versions").insert(def as any);
        queryClient.invalidateQueries({ queryKey: ["assessment-versions", assessmentId] });
      })();
    }
  }, [assessmentId, currentRiskScore, currentStatus, versionsQuery.isSuccess, versions.length, queryClient]);

  // Default selection
  const selectedVersion = useMemo(() => {
    if (!versions.length) return null;
    if (selectedVersionId) {
      return versions.find((v) => v.id === selectedVersionId) ?? versions[0];
    }
    return versions[0];
  }, [versions, selectedVersionId]);

  const versionA = useMemo(() => {
    return versions.find((v) => v.id === compareVersionAId) ?? null;
  }, [versions, compareVersionAId]);

  const versionB = useMemo(() => {
    return versions.find((v) => v.id === compareVersionBId) ?? null;
  }, [versions, compareVersionBId]);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!newLabel.trim()) throw new Error("Please provide a version title or label");
      return await createVersion({
        data: {
          assessmentId,
          label: newLabel.trim(),
          note: newNote.trim(),
        },
      });
    },
    onSuccess: (newVer) => {
      toast.success(`Created version ${newVer.version_number}`);
      setIsCreating(false);
      setNewLabel("");
      setNewNote("");
      queryClient.invalidateQueries({ queryKey: ["assessment-versions", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["activity", assessmentId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const restoreMutation = useMutation({
    mutationFn: async (input: { versionId: string; mode: "rollback" | "fork" }) => {
      return await restoreVersion({ data: input });
    },
    onSuccess: (res) => {
      if (res.mode === "rollback") {
        toast.success("Assessment rolled back successfully");
        onRefreshAssessment();
      } else {
        toast.success("Created new forked assessment");
        window.location.href = `/assessments/${res.assessmentId}`;
      }
      queryClient.invalidateQueries({ queryKey: ["assessment-versions", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["activity", assessmentId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Calculate comparison deltas
  const diffData = useMemo(() => {
    if (!versionA || !versionB) return null;
    const snapA = versionA.snapshot as unknown as VersionSnapshot;
    const snapB = versionB.snapshot as unknown as VersionSnapshot;

    if (!snapA || !snapB) return null;

    // Score Delta
    const scoreA = snapA.score ?? snapA.assessment?.risk_score ?? 0;
    const scoreB = snapB.score ?? snapB.assessment?.risk_score ?? 0;
    const scoreDelta = scoreB - scoreA;

    // Risks Delta
    const risksA = normalizeSnapshotRisks(snapA.risks);
    const risksB = normalizeSnapshotRisks(snapB.risks);
    const titlesA = new Set(risksA.map((r) => r.title.toLowerCase()));
    const titlesB = new Set(risksB.map((r) => r.title.toLowerCase()));

    const addedRisks = risksB.filter((r) => !titlesA.has(r.title.toLowerCase()));
    const removedRisks = risksA.filter((r) => !titlesB.has(r.title.toLowerCase()));
    const commonRisks = risksB
      .filter((r) => titlesA.has(r.title.toLowerCase()))
      .map((rb) => {
        const ra = risksA.find((r) => r.title.toLowerCase() === rb.title.toLowerCase());
        if (!ra) return null;
        return {
          title: rb.title,
          oldInherent: ra.likelihood * ra.severity,
          newInherent: rb.likelihood * rb.severity,
          oldResidual: ra.residual_likelihood * ra.residual_severity,
          newResidual: rb.residual_likelihood * rb.residual_severity,
          mitigationChanged: ra.mitigation !== rb.mitigation,
        };
      })
      .filter(Boolean) as Array<{
        title: string;
        oldInherent: number;
        newInherent: number;
        oldResidual: number;
        newResidual: number;
        mitigationChanged: boolean;
      }>;

    // Questionnaire Answers Delta
    const answersListA = normalizeSnapshotAnswers(snapA.answers);
    const answersListB = normalizeSnapshotAnswers(snapB.answers);
    const answersA = new Map(answersListA.map((a) => [a.question_id, a]));
    const answersB = new Map(answersListB.map((a) => [a.question_id, a]));

    const answerDiffs: Array<{
      prompt: string;
      ansA: string;
      notesA: string;
      ansB: string;
      notesB: string;
    }> = [];

    for (const q of QUESTIONS) {
      const aVal = answersA.get(q.id);
      const bVal = answersB.get(q.id);
      const ansA = aVal?.answer || "Not answered";
      const ansB = bVal?.answer || "Not answered";
      const notesA = aVal?.notes || "";
      const notesB = bVal?.notes || "";

      if (ansA !== ansB || notesA !== notesB) {
        answerDiffs.push({
          prompt: q.prompt,
          ansA,
          notesA,
          ansB,
          notesB,
        });
      }
    }

    return {
      scoreA,
      scoreB,
      scoreDelta,
      addedRisks,
      removedRisks,
      commonRisks,
      answerDiffs,
    };
  }, [versionA, versionB]);

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-card border border-line bg-surface p-4 sm:p-5 shadow-card">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Audit Checkpoints</div>
          <h2 className="text-sm sm:text-base font-semibold text-ink flex items-center gap-2 mt-0.5">
            <GitCommit className="size-4 text-accent" />
            Assessment Version History & Side-by-Side Diff
          </h2>
          <p className="text-xs text-ink-2 mt-0.5">
            Immutable snapshots of answers, controls, and risk scores. Snapshots are auto-created
            when status moves to Approved.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant={compareMode ? "default" : "outline"}
            size="sm"
            className="rounded-control shadow-btn text-xs active:scale-[0.97]"
            onClick={() => {
              setCompareMode(!compareMode);
              if (!compareMode && versions.length >= 2) {
                setCompareVersionAId(versions[1]?.id ?? null);
                setCompareVersionBId(versions[0]?.id ?? null);
              }
            }}
          >
            <GitCompare className="size-3.5" />
            {compareMode ? "Exit Compare Mode" : "Compare Versions"}
          </Button>

          <Button size="sm" onClick={() => setIsCreating(true)} disabled={isCreating} className="rounded-control shadow-btn text-xs active:scale-[0.97]">
            <Plus className="size-3.5" />
            Create Snapshot
          </Button>
        </div>
      </div>

      {/* Snapshot creation modal/form */}
      {isCreating && (
        <div className="rounded-card border border-accent/30 bg-accent-tint/10 p-5 space-y-4 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-ink flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-accent" />
              Capture New Version Snapshot
            </h3>
            <button
              onClick={() => setIsCreating(false)}
              className="text-xs text-ink-3 hover:text-ink"
            >
              Cancel
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Version Label *</label>
              <input
                type="text"
                placeholder="e.g. Q3 Pre-Audit Review, Post-Mitigation Check"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="mt-1 w-full rounded-control border border-line bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent shadow-hairline"
              />
            </div>
            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
                Release Notes / Justification
              </label>
              <input
                type="text"
                placeholder="Summary of controls implemented or architecture changes"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="mt-1 w-full rounded-control border border-line bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent shadow-hairline"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button variant="ghost" size="sm" onClick={() => setIsCreating(false)} className="shadow-btn">
              <X className="size-3.5 mr-1" />
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={createMutation.isPending || !newLabel.trim()}
              onClick={() => createMutation.mutate()}
              className="shadow-btn"
            >
              <Plus className="size-3.5 mr-1" />
              {createMutation.isPending ? "Creating…" : "Save Snapshot"}
            </Button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {compareMode ? (
        /* Compare Mode UI */
        <div className="space-y-6">
          <div className="rounded-card border border-line bg-surface p-5 shadow-card space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-3">
                  Baseline (Version A)
                </label>
                <select
                  value={compareVersionAId ?? ""}
                  onChange={(e) => setCompareVersionAId(e.target.value)}
                  className="mt-1.5 h-8.5 w-full rounded-control border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent cursor-pointer shadow-hairline"
                >
                  <option value="">Select baseline version</option>
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.version_number} — {v.label || "Untitled"} (
                      {new Date(v.created_at).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-3">
                  Comparison (Version B)
                </label>
                <select
                  value={compareVersionBId ?? ""}
                  onChange={(e) => setCompareVersionBId(e.target.value)}
                  className="mt-1.5 h-8.5 w-full rounded-control border border-line bg-canvas px-3 font-mono text-xs text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent cursor-pointer shadow-hairline"
                >
                  <option value="">Select target version</option>
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.version_number} — {v.label || "Untitled"} (
                      {new Date(v.created_at).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {diffData && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-line">
                <div className="rounded-control border border-line bg-canvas p-3 shadow-hairline">
                  <span className="font-mono text-[11px] text-ink-3">Score Delta</span>
                  <div className="mt-1 font-mono text-base font-bold flex items-center gap-1.5 text-ink">
                    <span>{diffData.scoreA}/10</span>
                    <ArrowRight className="size-3 text-ink-3" />
                    <span
                      className={
                        diffData.scoreDelta < 0
                          ? "text-green"
                          : diffData.scoreDelta > 0
                            ? "text-red"
                            : "text-foreground"
                      }
                    >
                      {diffData.scoreB}/10
                    </span>
                    <span
                      className={`text-xs ml-1 font-normal ${
                        diffData.scoreDelta < 0
                          ? "text-green"
                          : diffData.scoreDelta > 0
                            ? "text-red"
                            : "text-ink-3"
                      }`}
                    >
                      ({diffData.scoreDelta > 0 ? `+${diffData.scoreDelta}` : diffData.scoreDelta})
                    </span>
                  </div>
                </div>

                <div className="rounded-control border border-line bg-canvas p-3 shadow-hairline">
                  <span className="font-mono text-[11px] text-ink-3">Risks Added</span>
                  <div className="mt-1 font-mono text-base font-bold text-red tabular-nums">
                    {diffData.addedRisks.length}
                  </div>
                </div>

                <div className="rounded-control border border-line bg-canvas p-3 shadow-hairline">
                  <span className="font-mono text-[11px] text-ink-3">Risks Mitigated/Removed</span>
                  <div className="mt-1 font-mono text-base font-bold text-green tabular-nums">
                    {diffData.removedRisks.length}
                  </div>
                </div>

                <div className="rounded-control border border-line bg-canvas p-3 shadow-hairline">
                  <span className="font-mono text-[11px] text-ink-3">Answer Changes</span>
                  <div className="mt-1 font-mono text-base font-bold text-accent tabular-nums">
                    {diffData.answerDiffs.length}
                  </div>
                </div>
              </div>
            )}
          </div>

          {diffData && (
            <div className="space-y-6">
              {/* Risk Diffs */}
              <div className="rounded-card border border-line bg-surface p-4 space-y-3 shadow-card">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 font-mono flex items-center gap-1.5">
                  <Shield className="size-3.5 text-accent" />
                  Risk Log Changes
                </h3>

                {diffData.addedRisks.length === 0 &&
                diffData.removedRisks.length === 0 &&
                diffData.commonRisks.length === 0 ? (
                  <p className="text-xs text-ink-3">No risk differences detected.</p>
                ) : (
                  <div className="space-y-2">
                    {diffData.addedRisks.map((r, i) => (
                      <div
                        key={`add-${i}`}
                        className="flex items-center justify-between rounded-control border border-red/30 bg-red-tint/15 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="rounded-chip border border-red/30 bg-red-tint/30 px-1.5 py-0.5 text-[10px] font-mono font-bold text-red">
                            + ADDED
                          </span>
                          <span className="font-medium text-ink">{r.title}</span>
                        </div>
                        <span className="font-mono text-ink-3 text-[11px] tabular-nums">
                          Inherent: {r.likelihood * r.severity} / Residual:{" "}
                          {r.residual_likelihood * r.residual_severity}
                        </span>
                      </div>
                    ))}

                    {diffData.removedRisks.map((r, i) => (
                      <div
                        key={`rem-${i}`}
                        className="flex items-center justify-between rounded-control border border-green/30 bg-green-tint/15 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="rounded-chip border border-green/30 bg-green-tint/30 px-1.5 py-0.5 text-[10px] font-mono font-bold text-green">
                            - RESOLVED
                          </span>
                          <span className="font-medium text-ink">{r.title}</span>
                        </div>
                        <span className="font-mono text-ink-3 text-[11px]">Previously logged</span>
                      </div>
                    ))}

                    {diffData.commonRisks.map((r, i) => (
                      <div
                        key={`com-${i}`}
                        className="flex items-center justify-between rounded-control border border-line bg-canvas px-3 py-2 text-xs shadow-hairline"
                      >
                        <span className="font-medium text-ink">{r.title}</span>
                        <div className="flex items-center gap-3 font-mono text-[11px] text-ink-3">
                          <span>
                            Residual: {r.oldResidual} →{" "}
                            <span
                              className={
                                r.newResidual < r.oldResidual
                                    ? "text-green font-semibold"
                                  : r.newResidual > r.oldResidual
                                    ? "text-red font-semibold"
                                    : ""
                              }
                            >
                              {r.newResidual}
                            </span>
                          </span>
                          {r.mitigationChanged && (
                            <span className="text-[10px] border border-accent/30 bg-accent-tint px-1.5 py-0.5 rounded-chip font-mono text-accent">
                              Mitigation Updated
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Questionnaire Diffs */}
              <div className="rounded-card border border-line bg-surface p-4 space-y-3 shadow-card">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3 font-mono flex items-center gap-1.5">
                  <Diff className="size-3.5 text-accent" />
                  Changed Questionnaire Responses ({diffData.answerDiffs.length})
                </h3>

                {diffData.answerDiffs.length === 0 ? (
                  <p className="text-xs text-ink-3">
                    All screening questionnaire responses are identical between both versions.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {diffData.answerDiffs.map((d, i) => (
                      <div
                        key={i}
                        className="rounded-control border border-line bg-canvas p-3 text-xs space-y-2 shadow-hairline"
                      >
                        <div className="font-medium text-ink">{d.prompt}</div>
                        <div className="grid gap-3 sm:grid-cols-2 pt-1 border-t border-line">
                          <div className="rounded-control bg-red-tint/10 border border-red/20 p-2.5">
                            <span className="text-[10px] font-mono font-bold text-red uppercase">
                              {versionA?.version_number} (Baseline)
                            </span>
                            <div className="mt-1 font-semibold text-ink">{d.ansA}</div>
                            {d.notesA && (
                              <p className="mt-0.5 text-ink-3 text-[11px]">{d.notesA}</p>
                            )}
                          </div>
                          <div className="rounded-control bg-green-tint/10 border border-green/20 p-2.5">
                            <span className="text-[10px] font-mono font-bold text-green uppercase">
                              {versionB?.version_number} (Comparison)
                            </span>
                            <div className="mt-1 font-semibold text-ink">{d.ansB}</div>
                            {d.notesB && (
                              <p className="mt-0.5 text-ink-3 text-[11px]">{d.notesB}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Timeline and Inspector View */
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Timeline */}
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
              Version Timeline ({versions.length})
            </h3>

            {versions.length === 0 ? (
              <div className="rounded-card border border-dashed border-line bg-surface p-6 text-center text-xs text-ink-3">
                No versions captured yet. Click &quot;Create Snapshot&quot; above or approve the
                assessment to create the first release tag.
              </div>
            ) : (
              <div className="space-y-2">
                {versions.map((ver) => {
                  const isSelected = selectedVersion?.id === ver.id;
                  const snap = ver.snapshot as unknown as VersionSnapshot;
                  const score = snap?.score ?? 0;
                  return (
                    <div
                      key={ver.id}
                      onClick={() => setSelectedVersionId(ver.id)}
                      className={`cursor-pointer rounded-control border p-3 transition-all ${
                        isSelected
                          ? "border-accent bg-accent-tint/15 shadow-btn"
                          : "border-line bg-surface hover:border-line-strong hover:bg-hover/50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-accent">
                            {ver.version_number}
                          </span>
                          <span className="text-xs font-semibold text-ink truncate max-w-[160px]">
                            {ver.label || "Snapshot"}
                          </span>
                        </div>
                        <span
                          className={`rounded-chip px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums ${
                            score >= 7
                              ? "bg-red-tint/30 text-red border border-red/30"
                              : score >= 4
                                ? "bg-orange-tint/30 text-orange border border-orange/30"
                                : "bg-green-tint/30 text-green border border-green/30"
                          }`}
                        >
                          Score {score}/10
                        </span>
                      </div>

                      {ver.note && (
                        <p className="mt-1.5 text-[11px] text-ink-2 line-clamp-2">
                          {ver.note}
                        </p>
                      )}

                      <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-ink-3 pt-1 border-t border-line/60">
                        <span className="flex items-center gap-1">
                          <Clock className="size-2.5" />
                          {new Date(ver.created_at).toLocaleString()}
                        </span>
                        <span>{normalizeSnapshotRisks(snap?.risks).length} risks</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Inspector & Restore Options */}
          <div className="lg:col-span-7">
            {selectedVersion ? (
              <div className="rounded-card border border-line bg-surface p-5 space-y-5 shadow-card">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-line">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-accent">
                        {selectedVersion.version_number}
                      </span>
                      <h3 className="text-xs sm:text-sm font-semibold text-ink">
                        {selectedVersion.label || "Snapshot Details"}
                      </h3>
                    </div>
                    <p className="text-[11px] font-mono text-ink-3 mt-0.5">
                      Created on {new Date(selectedVersion.created_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-control shadow-btn text-xs active:scale-[0.97]"
                      disabled={restoreMutation.isPending}
                      onClick={() => {
                        if (
                          confirm(
                            `Fork this version (${selectedVersion.version_number}) into a new assessment?`,
                          )
                        ) {
                          restoreMutation.mutate({ versionId: selectedVersion.id, mode: "fork" });
                        }
                      }}
                    >
                      <GitFork className="size-3.5" />
                      Fork
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-control shadow-btn text-xs active:scale-[0.97]"
                      disabled={restoreMutation.isPending}
                      onClick={() => {
                        if (
                          confirm(
                            `Are you sure you want to rollback this assessment to ${selectedVersion.version_number}? Current draft answers and risks will be restored to this snapshot.`,
                          )
                        ) {
                          restoreMutation.mutate({
                            versionId: selectedVersion.id,
                            mode: "rollback",
                          });
                        }
                      }}
                    >
                      <RotateCcw className="size-3.5" />
                      Rollback to this
                    </Button>
                  </div>
                </div>

                {selectedVersion.note && (
                  <div className="rounded-control bg-canvas p-3 text-xs text-ink-2 border border-line">
                    <span className="font-semibold text-ink font-mono text-[11px] uppercase">Notes: </span>
                    {selectedVersion.note}
                  </div>
                )}

                {/* Snapshot Breakdown */}
                {(() => {
                  const snap = selectedVersion.snapshot as unknown as VersionSnapshot;
                  if (!snap) return null;
                  return (
                    <div className="space-y-4">
                      <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-control border border-line bg-canvas p-3">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3">Snapshot Score</span>
                          <div className="mt-1 text-sm sm:text-base font-mono font-semibold text-ink tabular-nums">
                            {snap.score}/10 ({snap.risk_level})
                          </div>
                        </div>
                        <div className="rounded-control border border-line bg-canvas p-3">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3">Status at Save</span>
                          <div className="mt-1 text-sm sm:text-base font-semibold text-accent capitalize">
                            {snap.status?.replace(/_/g, " ") || "Draft"}
                          </div>
                        </div>
                        <div className="rounded-control border border-line bg-canvas p-3">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3">Logged Risks</span>
                          <div className="mt-1 text-sm sm:text-base font-mono font-semibold text-ink tabular-nums">
                            {normalizeSnapshotRisks(snap.risks).length}
                          </div>
                        </div>
                      </div>

                      {(() => {
                        const snapRisks = normalizeSnapshotRisks(snap.risks);
                        return (
                          <div>
                            <h4 className="text-[10px] font-mono font-semibold text-ink-3 uppercase tracking-wider mb-2">
                              Risks in this snapshot ({snapRisks.length})
                            </h4>
                            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                              {snapRisks.length === 0 ? (
                                <p className="text-xs text-ink-3">
                                  No risks logged in this snapshot.
                                </p>
                              ) : (
                                snapRisks.map((r, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center justify-between rounded-control border border-line bg-canvas px-3 py-1.5 text-xs font-mono"
                                  >
                                    <span className="font-medium text-ink truncate max-w-[280px]">
                                      {r.title}
                                    </span>
                                    <span className="text-ink-3 text-[11px] tabular-nums">
                                      Inherent {r.likelihood * r.severity} / Residual{" "}
                                      {r.residual_likelihood * r.residual_severity}
                                    </span>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="rounded-card border border-dashed border-line bg-surface p-10 text-center text-xs text-ink-3">
                Select a version on the left to inspect details or rollback.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
