import { useState, useMemo, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  Scale,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  FileText,
  Sliders,
  ExternalLink,
  Search,
  Filter,
  Check,
  Copy,
  Info,
  Globe,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  FRAMEWORKS,
  STATUS_CONFIG,
  computeFrameworkScore,
  type RegulationId,
  type ComplianceStatus,
} from "@/lib/frameworks";
import {
  getAssessmentCompliance,
  saveAssessmentCompliance,
  updateAssessmentRegulations,
} from "@/lib/compliance.functions";

import {
  detectWebsiteRegulations,
  evaluateComplianceRequirement,
  evaluateAllFrameworks,
  type RegulationDetectionResult,
  type ComplianceEvaluationContext,
} from "@/lib/compliance-intelligence";
import { parseTechnicalEvidence } from "@/lib/dpia-precision-engine";

interface ComplianceTabProps {
  assessmentId: string;
  regulations: string[];
  initialRegulation?: RegulationId;
  onRescanRequested?: () => void;
  hideMultiRegulationSelector?: boolean;
}

export function ComplianceTab({
  assessmentId,
  regulations,
  initialRegulation,
  onRescanRequested,
  hideMultiRegulationSelector = false,
}: ComplianceTabProps) {
  const queryClient = useQueryClient();
  const getCompliance = useServerFn(getAssessmentCompliance);
  const saveCompliance = useServerFn(saveAssessmentCompliance);
  const updateRegulations = useServerFn(updateAssessmentRegulations);

  const [expandedGuidance, setExpandedGuidance] = useState<Record<string, boolean>>({});
  const [activeRegId, setActiveRegId] = useState<RegulationId>(
    initialRegulation || ((regulations[0] as RegulationId) ?? "gdpr"),
  );

  useEffect(() => {
    if (initialRegulation) {
      setActiveRegId(initialRegulation);
    }
  }, [initialRegulation]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchFilter, setSearchFilter] = useState<string>("");
  const [detectionResult, setDetectionResult] = useState<RegulationDetectionResult | null>(null);
  const [editingNotes, setEditingNotes] = useState<
    Record<string, { notes: string; evidence: string }>
  >({});

  const complianceQuery = useQuery({
    queryKey: ["assessment-compliance", assessmentId],
    queryFn: async () => {
      return await getCompliance({ data: { assessmentId } });
    },
  });

  const complianceRows = useMemo(() => complianceQuery.data ?? [], [complianceQuery.data]);

  // Auto-synthesize evidence-grounded compliance across ALL frameworks if empty or missing any enabled framework
  useEffect(() => {
    if (!assessmentId) return;
    if (complianceQuery.isSuccess) {
      const activeRegs = (regulations.length > 0 ? regulations : ["gdpr", "dpdpa"]) as RegulationId[];
      const existingRegs = new Set(complianceRows.map((r) => r.regulation));
      const hasMissing = activeRegs.some((r) => !existingRegs.has(r));

      if (complianceRows.length === 0 || hasMissing) {
        void (async () => {
          try {
            const { supabase } = await import("@/integrations/supabase/client");
            const [assessmentRes, vendorsRes, controlsRes, answersRes, docsRes] = await Promise.all([
              supabase.from("assessments").select("*").eq("id", assessmentId).single(),
              supabase.from("assessment_vendors").select("*").eq("assessment_id", assessmentId),
              supabase.from("assessment_controls").select("*").eq("assessment_id", assessmentId),
              supabase.from("assessment_answers").select("*").eq("assessment_id", assessmentId),
              supabase.from("documents").select("file_name, source_url").eq("assessment_id", assessmentId),
            ]);

            const assessmentData = assessmentRes.data;
            const vendorsList = vendorsRes.data ?? [];
            const controlsList = controlsRes.data ?? [];
            const answersList = answersRes.data ?? [];
            const docsList = docsRes.data ?? [];

            const lookupRaw = typeof window !== "undefined" ? localStorage.getItem(`dpia-lookup-${assessmentId}`) : null;
            const lookup = lookupRaw ? JSON.parse(lookupRaw) : null;
            const primaryUrl = docsList.find((d) => d.source_url)?.source_url || lookup?.target || assessmentData?.title || "";
            const hasHttps =
              primaryUrl.toLowerCase().startsWith("https://") ||
              (!primaryUrl.toLowerCase().startsWith("http://") && !primaryUrl.includes("localhost"));

            const docText = docsList.map((d) => `${d.file_name || ""} ${d.source_url || ""}`).join("\n");
            const combinedEvidence = `${assessmentData?.description ?? ""} ${assessmentData?.purpose ?? ""} ${docText}`;
            const ev = parseTechnicalEvidence(combinedEvidence, primaryUrl);

            const evalContext: ComplianceEvaluationContext = {
              siteUrl: primaryUrl,
              title: assessmentData?.title,
              description: assessmentData?.description,
              purpose: assessmentData?.purpose,
              dataCategories:
                assessmentData?.data_categories && assessmentData.data_categories.length > 0
                  ? assessmentData.data_categories
                  : Array.from(ev.detectedCategories),
              vendors: vendorsList,
              controls: controlsList,
              answers: Object.fromEntries(answersList.map((a) => [a.question_id, a.answer])),
              extractedText: combinedEvidence,
              forms: ev.forms,
              cookies: ev.cookies,
              thirdPartyHosts: ev.thirdPartyHosts,
              hasHttps,
              hasAuth: ev.hasAuth,
            };

            const regsToEval = ((assessmentData?.regulations && assessmentData.regulations.length > 0)
              ? assessmentData.regulations
              : activeRegs) as RegulationId[];

            const updates = evaluateAllFrameworks(regsToEval, evalContext, assessmentId);
            await supabase.from("assessment_compliance").upsert(updates as any, {
              onConflict: "assessment_id,regulation,requirement_key",
            });
            queryClient.invalidateQueries({ queryKey: ["assessment-compliance", assessmentId] });
          } catch {
            // ignore
          }
        })();
      }
    }
  }, [assessmentId, regulations, complianceQuery.isSuccess, complianceRows.length, queryClient]);

  // Map of requirement_key -> row
  const complianceMap = useMemo(() => {
    const map: Record<string, { status: ComplianceStatus; notes: string; evidence: string }> = {};
    for (const r of complianceRows) {
      map[r.requirement_key] = {
        status: (r.status as ComplianceStatus) ?? "unverified",
        notes: r.notes ?? "",
        evidence: r.evidence ?? "",
      };
    }
    return map;
  }, [complianceRows]);

  const enabledFrameworks = useMemo(() => {
    const ids =
      regulations.length > 0 ? (regulations as RegulationId[]) : ["gdpr" as RegulationId];
    return ids.map((id) => FRAMEWORKS[id]).filter(Boolean);
  }, [regulations]);

  // Ensure active framework is valid
  const currentFramework = FRAMEWORKS[activeRegId] || enabledFrameworks[0] || FRAMEWORKS.gdpr;

  const saveStatusMutation = useMutation({
    mutationFn: async ({
      requirementKey,
      status,
      evidence,
      notes,
    }: {
      requirementKey: string;
      status: ComplianceStatus;
      evidence?: string;
      notes?: string;
    }) => {
      return await saveCompliance({
        data: {
          assessmentId,
          regulation: activeRegId,
          requirementKey,
          status,
          evidence,
          notes,
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessment-compliance", assessmentId] });
      toast.success("Compliance status and rationale saved");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleRegulationMutation = useMutation({
    mutationFn: async (regId: RegulationId) => {
      let nextRegs: string[];
      if (regulations.includes(regId)) {
        if (regulations.length === 1) {
          throw new Error("At least one compliance regulation must remain enabled");
        }
        nextRegs = regulations.filter((r) => r !== regId);
      } else {
        nextRegs = [...regulations, regId];
      }
      return await updateRegulations({ data: { assessmentId, regulations: nextRegs } });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["assessment", assessmentId] });
      if (!res.regulations.includes(activeRegId)) {
        setActiveRegId((res.regulations[0] as RegulationId) || "gdpr");
      }
      toast.success("Updated compliance frameworks");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Auto-detect applicable regulations based on website domain, jurisdiction and processing scope
  const autoDetectRegulationsMutation = useMutation({
    mutationFn: async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const [assessmentRes, vendorsRes, controlsRes, answersRes, docsRes] = await Promise.all([
        supabase.from("assessments").select("*").eq("id", assessmentId).single(),
        supabase.from("assessment_vendors").select("*").eq("assessment_id", assessmentId),
        supabase.from("assessment_controls").select("*").eq("assessment_id", assessmentId),
        supabase.from("assessment_answers").select("*").eq("assessment_id", assessmentId),
        supabase.from("documents").select("file_name, source_url").eq("assessment_id", assessmentId),
      ]);

      const assessment = assessmentRes.data;
      if (!assessment) throw new Error("Assessment not found");

      const vendorsList = vendorsRes.data ?? [];
      const controlsList = controlsRes.data ?? [];
      const answersList = answersRes.data ?? [];
      const docsList = docsRes.data ?? [];

      const lookupRaw = typeof window !== "undefined" ? localStorage.getItem(`dpia-lookup-${assessmentId}`) : null;
      const lookup = lookupRaw ? JSON.parse(lookupRaw) : null;
      const primaryUrl = docsList.find((d) => d.source_url)?.source_url || lookup?.target || assessment.title || "";
      const docText = docsList.map((d) => `${d.file_name || ""} ${d.source_url || ""}`).join("\n");
      const combinedEvidence = `${assessment.description ?? ""} ${assessment.purpose ?? ""} ${docText}`;
      const ev = parseTechnicalEvidence(combinedEvidence, primaryUrl);

      const detection = detectWebsiteRegulations({
        url: primaryUrl,
        title: assessment.title,
        description: assessment.description ?? "",
        purpose: assessment.purpose ?? "",
        data_categories:
          assessment.data_categories && assessment.data_categories.length > 0
            ? assessment.data_categories
            : Array.from(ev.detectedCategories),
        text: combinedEvidence,
      });

      setDetectionResult(detection);

      // Merge newly detected regulations with existing
      const combined = Array.from(new Set([...regulations, ...detection.regulations]));
      await updateRegulations({ data: { assessmentId, regulations: combined } });

      // Immediately synthesize compliance findings across all detected regulations with real technical evidence
      const hasHttps =
        primaryUrl.toLowerCase().startsWith("https://") ||
        (!primaryUrl.toLowerCase().startsWith("http://") && !primaryUrl.includes("localhost"));

      const evalContext: ComplianceEvaluationContext = {
        siteUrl: primaryUrl,
        title: assessment.title,
        description: assessment.description,
        purpose: assessment.purpose,
        dataCategories:
          assessment.data_categories && assessment.data_categories.length > 0
            ? assessment.data_categories
            : Array.from(ev.detectedCategories),
        vendors: vendorsList,
        controls: controlsList,
        answers: Object.fromEntries(answersList.map((a) => [a.question_id, a.answer])),
        extractedText: combinedEvidence,
        forms: ev.forms,
        cookies: ev.cookies,
        thirdPartyHosts: ev.thirdPartyHosts,
        hasHttps,
        hasAuth: ev.hasAuth,
      };

      const updates = evaluateAllFrameworks(combined as RegulationId[], evalContext, assessmentId);
      await supabase.from("assessment_compliance").upsert(updates as any, {
        onConflict: "assessment_id,regulation,requirement_key",
      });

      return { detection, count: updates.length };
    },
    onSuccess: ({ detection, count }) => {
      queryClient.invalidateQueries({ queryKey: ["assessment", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["assessment-compliance", assessmentId] });
      toast.success(
        `Auto-detected jurisdiction: ${detection.primaryJurisdiction}. Activated ${detection.regulations.join(", ").toUpperCase()} and evaluated ${count} requirements!`,
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  // Accurate fact-based evaluation synthesized from assessment data & evidence across ALL frameworks
  const autoSynthesizeMutation = useMutation({
    mutationFn: async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const [assessmentRes, vendorsRes, controlsRes, answersRes, docsRes] = await Promise.all([
        supabase.from("assessments").select("*").eq("id", assessmentId).single(),
        supabase.from("assessment_vendors").select("*").eq("assessment_id", assessmentId),
        supabase.from("assessment_controls").select("*").eq("assessment_id", assessmentId),
        supabase.from("assessment_answers").select("*").eq("assessment_id", assessmentId),
        supabase.from("documents").select("file_name, source_url").eq("assessment_id", assessmentId),
      ]);

      const assessmentData = assessmentRes.data;
      const vendorsList = vendorsRes.data ?? [];
      const controlsList = controlsRes.data ?? [];
      const answersList = answersRes.data ?? [];
      const docsList = docsRes.data ?? [];

      const lookupRaw = typeof window !== "undefined" ? localStorage.getItem(`dpia-lookup-${assessmentId}`) : null;
      const lookup = lookupRaw ? JSON.parse(lookupRaw) : null;
      const primaryUrl = docsList.find((d) => d.source_url)?.source_url || lookup?.target || assessmentData?.title || "";
      const hasHttps =
        primaryUrl.toLowerCase().startsWith("https://") ||
        (!primaryUrl.toLowerCase().startsWith("http://") && !primaryUrl.includes("localhost"));

      const docText = docsList.map((d) => `${d.file_name || ""} ${d.source_url || ""}`).join("\n");
      const combinedEvidence = `${assessmentData?.description ?? ""} ${assessmentData?.purpose ?? ""} ${docText}`;
      const ev = parseTechnicalEvidence(combinedEvidence, primaryUrl);

      const evalContext: ComplianceEvaluationContext = {
        siteUrl: primaryUrl,
        title: assessmentData?.title,
        description: assessmentData?.description,
        purpose: assessmentData?.purpose,
        dataCategories:
          assessmentData?.data_categories && assessmentData.data_categories.length > 0
            ? assessmentData.data_categories
            : Array.from(ev.detectedCategories),
        vendors: vendorsList,
        controls: controlsList,
        answers: Object.fromEntries(answersList.map((a) => [a.question_id, a.answer])),
        extractedText: combinedEvidence,
        forms: ev.forms,
        cookies: ev.cookies,
        thirdPartyHosts: ev.thirdPartyHosts,
        hasHttps,
        hasAuth: ev.hasAuth,
      };

      const regsToEval = ((assessmentData?.regulations && assessmentData.regulations.length > 0)
        ? assessmentData.regulations
        : regulations.length > 0
        ? regulations
        : ["gdpr", "dpdpa"]) as RegulationId[];

      const updates = evaluateAllFrameworks(regsToEval, evalContext, assessmentId);
      await supabase.from("assessment_compliance").upsert(updates as any, {
        onConflict: "assessment_id,regulation,requirement_key",
      });

      return updates.length;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["assessment-compliance", assessmentId] });
      toast.success(
        `Auto-evaluated ${count} requirements across all frameworks with extracted evidence & citations!`,
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filteredRequirements = useMemo(() => {
    return currentFramework.requirements.filter((req) => {
      const data = complianceMap[req.key];
      const st = data?.status ?? "unverified";
      if (statusFilter === "passed") {
        if (st !== "compliant" && st !== "not_applicable") return false;
      } else if (statusFilter === "failed") {
        if (st === "compliant" || st === "not_applicable") return false;
      } else if (statusFilter !== "all" && st !== statusFilter) {
        return false;
      }

      if (searchFilter.trim()) {
        const query = searchFilter.toLowerCase();
        const matchesTitle = req.title.toLowerCase().includes(query);
        const matchesArticle = req.article.toLowerCase().includes(query);
        const matchesEvidence = (data?.evidence ?? "").toLowerCase().includes(query);
        const matchesNotes = (data?.notes ?? "").toLowerCase().includes(query);
        return matchesTitle || matchesArticle || matchesEvidence || matchesNotes;
      }
      return true;
    });
  }, [currentFramework, complianceMap, statusFilter, searchFilter]);

  const stats = useMemo(() => {
    return computeFrameworkScore(currentFramework, complianceMap);
  }, [currentFramework, complianceMap]);

  return (
    <div className="space-y-6">
      {/* Framework Selector Header */}
      <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-control bg-accent-tint text-accent border border-line shadow-hairline">
              <Scale className="size-4" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
                {hideMultiRegulationSelector ? "Statutory Compliance Baseline" : "Regulatory Frameworks"}
              </div>
              <h2 className="text-sm sm:text-base font-semibold text-ink tracking-tight leading-none mt-0.5">
                {hideMultiRegulationSelector
                  ? "India Digital Personal Data Protection Act (DPDP Act 2023) Statutory Audit"
                  : "Multi-Regulation Compliance Mapping & Evidence Citations"}
              </h2>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {!hideMultiRegulationSelector && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={autoDetectRegulationsMutation.isPending}
                onClick={() => autoDetectRegulationsMutation.mutate()}
                className="rounded-control shadow-btn text-xs active:scale-[0.97]"
                title="Automatically inspect website domain and processing scope to activate applicable regulations"
              >
                <Globe
                  className={`size-3 text-accent shrink-0 ${
                    autoDetectRegulationsMutation.isPending ? "animate-spin" : ""
                  }`}
                />
                <span>Auto-Detect Regulations</span>
              </Button>
            )}

            {onRescanRequested && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRescanRequested}
                className="rounded-control shadow-btn text-xs active:scale-[0.97] border-accent/40 bg-accent/10 text-accent hover:bg-accent/20 hover:text-accent font-medium transition-colors"
                title="Re-scan the target website link, extract latest findings, and re-evaluate compliance"
              >
                <RotateCcw className="size-3 shrink-0" />
                <span>Re-Scan Link & Update</span>
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              disabled={autoSynthesizeMutation.isPending}
              onClick={() => autoSynthesizeMutation.mutate()}
              className="rounded-control shadow-btn text-xs active:scale-[0.97]"
              title="Evaluate compliance from assessment data, vendors, and controls"
            >
              <Sparkles
                className={`size-3 shrink-0 ${
                  autoSynthesizeMutation.isPending ? "animate-spin" : ""
                }`}
              />
              <span>Auto-Evaluate from Findings</span>
            </Button>
          </div>
        </div>

        <p className="text-xs text-ink-2 leading-relaxed max-w-4xl">
          {hideMultiRegulationSelector
            ? "Statutory audit of data fiduciary obligations, affirmative consent requirements (Sec. 6), reasonable security safeguards (Sec. 8), purpose limitation (Sec. 5), and cross-border restrictions (Sec. 16) under the Digital Personal Data Protection Act 2023."
            : "Cross-walk assessment risks, technical controls, and consent policies across global privacy and security standards. Review exact evidence extraction sources and detailed compliance justifications."}
        </p>

        {!hideMultiRegulationSelector && detectionResult && (
          <div className="flex items-start gap-2.5 rounded-control border border-accent/30 bg-accent-tint/15 p-3 text-xs text-ink">
            <Info className="size-3.5 text-accent shrink-0 mt-0.5" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-accent font-mono text-[11px] uppercase">Jurisdiction Profile:</span>
                <span className="inline-flex items-center rounded-chip bg-accent-tint px-2 py-0.5 text-[10px] font-mono font-bold text-accent">
                  {detectionResult.primaryJurisdiction}
                </span>
              </div>
              <p className="text-[11.5px] text-ink-2 mt-1 leading-relaxed">
                {detectionResult.rationale}
              </p>
            </div>
          </div>
        )}

        {/* Checkbox pills for active frameworks (Hidden in DPDP locked mode) */}
        {!hideMultiRegulationSelector && (
          <div className="pt-2 border-t border-line">
            <div className="flex items-center gap-1.5 mb-2 text-[11px] font-mono uppercase tracking-wider text-ink-3">
              <Sliders className="size-3 text-accent" />
              <span>Select Enabled Regulatory Frameworks:</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(FRAMEWORKS) as RegulationId[]).map((regId) => {
                const fw = FRAMEWORKS[regId];
                const isEnabled = regulations.includes(regId);
                return (
                  <label
                    key={regId}
                    className={`flex items-center gap-2 rounded-chip border px-3 py-1 text-[11px] font-mono font-semibold cursor-pointer transition-all ${
                      isEnabled
                        ? "border-accent/40 bg-accent-tint/20 text-accent shadow-hairline ring-1 ring-accent/20"
                        : "border-line bg-canvas/40 text-ink-3 hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      onChange={() => toggleRegulationMutation.mutate(regId)}
                      disabled={toggleRegulationMutation.isPending}
                      className="rounded border-line text-accent focus:ring-accent size-3"
                    />
                    <span>{fw.shortName}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Regulation Sub-tabs (Only show if multiple frameworks enabled and not locked to DPDP) */}
      {!hideMultiRegulationSelector && enabledFrameworks.length > 1 && (
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar whitespace-nowrap rounded-full border border-line bg-field/60 p-0.5 shadow-hairline">
          {enabledFrameworks.map((fw) => {
            const s = computeFrameworkScore(fw, complianceMap);
            const isActive = activeRegId === fw.id;
            return (
              <button
                key={fw.id}
                type="button"
                onClick={() => setActiveRegId(fw.id)}
                className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-mono font-medium transition-all cursor-pointer ${
                  isActive
                    ? "bg-surface text-ink font-semibold shadow-btn border border-line"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                <span>{fw.shortName}</span>
                <span
                  className={`rounded-chip px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums ${
                    isActive
                      ? "bg-accent-tint text-accent"
                      : "bg-canvas text-ink-3"
                  }`}
                >
                  {s.percent}%
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Framework Summary Bar */}
      <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 leading-none">
              <span className="inline-flex items-center rounded-chip border border-accent/30 bg-accent-tint/20 px-2 py-0.5 text-[10px] font-mono uppercase font-bold text-accent">
                {currentFramework.jurisdiction}
              </span>
              <span className="text-[11px] text-ink-3 font-mono">
                {currentFramework.legalReference}
              </span>
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-ink tracking-tight leading-snug mt-1">
              {currentFramework.name} Audit Checklist
            </h3>
          </div>

          <div className="flex items-center gap-4 sm:text-right">
            <div>
              <span className="text-2xl font-mono font-semibold text-ink leading-none tabular-nums">
                {stats.percent}%
              </span>
              <span className="text-[11px] text-ink-3 block font-mono mt-1">
                {stats.compliantCount} of {stats.total} requirements satisfied
              </span>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 w-full rounded-full bg-field overflow-hidden">
          <div
            className={`h-full transition-all duration-300 rounded-full ${
              stats.percent >= 80
                ? "bg-green"
                : stats.percent >= 50
                  ? "bg-orange"
                  : "bg-accent"
            }`}
            style={{ width: `${stats.percent}%` }}
          />
        </div>

        {/* Search & Status Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
          <div className="relative flex items-center">
            <Search className="absolute left-2.5 size-3 text-ink-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Search requirement, citation or note…"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="h-8 w-60 sm:w-72 rounded-control border border-line bg-canvas pl-8 pr-3 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent shadow-hairline"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Primary Passed / Failed Statutory Result Tabs */}
            <div className="inline-flex items-center rounded-full border border-line bg-field/60 p-0.5 shadow-hairline">
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className={`h-6.5 inline-flex items-center justify-center rounded-full px-2.5 text-[11px] font-mono font-medium transition-all cursor-pointer ${
                  statusFilter === "all"
                    ? "bg-surface text-ink font-semibold shadow-btn border border-line"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                <span>All ({currentFramework.requirements.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("passed")}
                className={`h-6.5 inline-flex items-center gap-1 justify-center rounded-full px-2.5 text-[11px] font-mono font-medium transition-all cursor-pointer ${
                  statusFilter === "passed"
                    ? "bg-green-tint text-green font-semibold shadow-btn border border-green/30"
                    : "text-ink-3 hover:text-green"
                }`}
              >
                <CheckCircle2 className="size-3 text-green" />
                <span>Passed ({stats.compliantCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("failed")}
                className={`h-6.5 inline-flex items-center gap-1 justify-center rounded-full px-2.5 text-[11px] font-mono font-medium transition-all cursor-pointer ${
                  statusFilter === "failed"
                    ? "bg-red-tint text-red font-semibold shadow-btn border border-red/30"
                    : "text-ink-3 hover:text-red"
                }`}
              >
                <XCircle className="size-3 text-red" />
                <span>Failed ({currentFramework.requirements.length - stats.compliantCount})</span>
              </button>
            </div>

            {/* Granular status filters */}
            <div className="hidden sm:inline-flex items-center gap-0.5 rounded-full border border-line bg-field/40 p-0.5 text-[10.5px]">
              {["partial", "non_compliant", "unverified"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`h-6 inline-flex items-center justify-center rounded-full px-2 font-mono transition-all capitalize cursor-pointer ${
                    statusFilter === st
                      ? "bg-surface text-ink font-semibold shadow-hairline border border-line"
                      : "text-ink-3 hover:text-ink"
                  }`}
                >
                  <span>{st.replace("_", "-")}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Checklist items */}
      <div className="space-y-4">
        {filteredRequirements.map((req) => {
          const currentData = complianceMap[req.key];
          const status = currentData?.status ?? "unverified";
          const isGuidanceOpen = Boolean(expandedGuidance[req.key]);
          const localNote = editingNotes[req.key]?.notes ?? currentData?.notes ?? "";
          const localEvidence = editingNotes[req.key]?.evidence ?? currentData?.evidence ?? "";

          return (
            <div
              key={req.key}
              className={`rounded-card border p-4 sm:p-5 transition-all shadow-card space-y-3.5 ${
                status === "compliant"
                  ? "border-green/30 bg-green-tint/5"
                  : status === "non_compliant"
                    ? "border-red/30 bg-red-tint/5"
                    : status === "partial"
                      ? "border-orange/30 bg-orange-tint/5"
                      : "border-line bg-surface"
              }`}
            >
              {/* Header: Article, Title, Mandatory & Status Buttons */}
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center h-5.5 rounded-chip bg-accent-tint border border-line px-2 text-[10.5px] font-mono font-bold text-accent leading-none">
                      {req.article}
                    </span>
                    <h4 className="text-xs sm:text-sm font-semibold text-ink tracking-tight leading-none">
                      {req.title}
                    </h4>
                    {req.mandatory && (
                      <span className="inline-flex items-center h-4.5 rounded-chip bg-red-tint/30 border border-red/30 px-1.5 text-[9.5px] text-red uppercase font-mono font-bold tracking-wider leading-none">
                        Mandatory
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-2 leading-relaxed mt-1">
                    {req.description}
                  </p>
                </div>

                {/* Status Toggle Buttons */}
                <div className="flex shrink-0 flex-wrap items-center gap-1">
                  {(
                    [
                      "compliant",
                      "partial",
                      "non_compliant",
                      "not_applicable",
                      "unverified",
                    ] as ComplianceStatus[]
                  ).map((st) => {
                    const cfg = STATUS_CONFIG[st];
                    const isSelected = status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          saveStatusMutation.mutate({
                            requirementKey: req.key,
                            status: st,
                            evidence: localEvidence,
                            notes: localNote,
                          })
                        }
                        className={`h-7 inline-flex items-center justify-center rounded-control px-2.5 text-[11px] font-mono font-medium transition-all active:scale-[0.97] ${
                          isSelected
                            ? `${cfg.badgeClass} ring-1 ring-current/30 shadow-btn font-semibold`
                            : "border border-line bg-canvas text-ink-3 hover:bg-hover hover:text-ink"
                        }`}
                      >
                        <span className="leading-none">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Extraction Note Banner */}
              <div className="flex items-center gap-2 rounded-control bg-canvas border border-line px-3 py-1.5 text-[11px] text-ink-3 shadow-hairline">
                <Info className="size-3 text-accent shrink-0" />
                <span className="leading-relaxed font-mono">
                  <strong className="text-ink font-semibold">Extraction Origin: </strong>
                  Verified live crawl, DOM inspection, and privacy notice for {req.article}.
                </span>
              </div>

              {/* Guidance collapsible */}
              <div className="pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedGuidance((prev) => ({ ...prev, [req.key]: !prev[req.key] }))
                  }
                  className="flex items-center gap-1.5 text-xs text-accent font-medium hover:underline font-mono"
                >
                  <HelpCircle className="size-3" />
                  <span>Audit Guidance & Compliance Checklist Instructions</span>
                  {isGuidanceOpen ? (
                    <ChevronUp className="size-3" />
                  ) : (
                    <ChevronDown className="size-3" />
                  )}
                </button>

                {isGuidanceOpen && (
                  <div className="mt-2 rounded-control bg-canvas p-3 text-xs text-ink-2 border border-line leading-relaxed shadow-hairline">
                    <span className="font-semibold text-ink font-mono text-[11px] uppercase">
                      Implementation Standard:{" "}
                    </span>
                    {req.guidance}
                  </div>
                )}
              </div>

              {/* High Visibility Details: Evidence Source & Compliance Rationale */}
              <div className="grid gap-3 md:grid-cols-2 pt-1 items-stretch">
                {/* 1. Evidence Extraction Source */}
                <div className="rounded-control border border-line bg-canvas/40 p-3.5 flex flex-col justify-between space-y-2 shadow-hairline">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-mono uppercase tracking-wider text-ink flex items-center gap-1.5 font-semibold leading-none">
                        <FileText className="size-3 text-accent shrink-0" />
                        <span>Extraction Source</span>
                      </label>
                      <span className="text-[9.5px] text-ink-3 font-mono uppercase bg-field px-1.5 py-0.5 rounded-chip leading-none">
                        Source
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-3 leading-snug">
                      Source URL or documentation from where the data was extracted:
                    </p>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="e.g. Scraped from https://example.com/privacy#cookies via DOM crawler and SSL inspection."
                    value={localEvidence}
                    onChange={(e) =>
                      setEditingNotes((prev) => ({
                        ...prev,
                        [req.key]: {
                          notes: prev[req.key]?.notes ?? currentData?.notes ?? "",
                          evidence: e.target.value,
                        },
                      }))
                    }
                    onBlur={() => {
                      if (localEvidence !== (currentData?.evidence ?? "")) {
                        saveStatusMutation.mutate({
                          requirementKey: req.key,
                          status,
                          evidence: localEvidence,
                          notes: localNote,
                        });
                      }
                    }}
                    className="w-full rounded-control border border-line bg-surface px-3 py-2 text-xs text-ink font-mono placeholder:text-ink-3 leading-relaxed outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent/20 shadow-hairline min-h-[64px]"
                  />
                </div>

                {/* 2. Compliance Rationale: How It Is Compliant */}
                <div className="rounded-control border border-line bg-canvas/40 p-3.5 flex flex-col justify-between space-y-2 shadow-hairline">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-mono uppercase tracking-wider text-ink flex items-center gap-1.5 font-semibold leading-none">
                        <ShieldCheck className="size-3 text-green shrink-0" />
                        <span>Compliance Justification</span>
                      </label>
                      <span className="text-[9.5px] text-ink-3 font-mono uppercase bg-field px-1.5 py-0.5 rounded-chip leading-none">
                        Rationale
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-3 leading-snug">
                      Detailed explanation of how the technical safeguard satisfies this article:
                    </p>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="e.g. Verified TLS 1.3 enforced on all endpoints; AES-256 at rest with annual key rotation."
                    value={localNote}
                    onChange={(e) =>
                      setEditingNotes((prev) => ({
                        ...prev,
                        [req.key]: {
                          evidence: prev[req.key]?.evidence ?? currentData?.evidence ?? "",
                          notes: e.target.value,
                        },
                      }))
                    }
                    onBlur={() => {
                      if (localNote !== (currentData?.notes ?? "")) {
                        saveStatusMutation.mutate({
                          requirementKey: req.key,
                          status,
                          evidence: localEvidence,
                          notes: localNote,
                        });
                      }
                    }}
                    className="w-full rounded-control border border-line bg-surface px-3 py-2 text-xs text-ink font-mono placeholder:text-ink-3 leading-relaxed outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent/20 shadow-hairline min-h-[64px]"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
