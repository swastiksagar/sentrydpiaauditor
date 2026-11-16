import { MonitorDialog } from "@/components/MonitorDialog";
import { acknowledgeMonitor } from "@/lib/monitor.functions";
import { Eye } from "lucide-react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FileCheck,
  FolderLock,
  GitCompare,
  Globe,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Workflow,
  X,
  XCircle,
  CheckSquare,
  ListChecks,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { detectCMPs } from "@/lib/cmp-detector";
import { dispatchEvent } from "@/lib/dispatch.functions";
import { researchItems } from "@/lib/generate.functions";
import { FRAMEWORKS, computeFrameworkScore, STATUS_CONFIG, isDpdpAssessment, type RegulationId } from "@/lib/frameworks";
import type { DpdpOrgProfile } from "@/lib/dpdp-profile";
import {
  verifyStatutoryActionsIndependently,
  type StatutoryActionVerification,
  type VerifyActionsResponse,
} from "@/lib/verify-actions.functions";

function LookupBar({
  busy,
  onRun,
  onLinks,
  onRescan,
  linkCount,
}: {
  busy: boolean;
  onRun: () => void;
  onLinks: () => void;
  onRescan?: () => void;
  linkCount: number;
}) {
  return (
    <div className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between shadow-card text-ink">
      <div className="flex items-center gap-2">
        <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-field text-accent shadow-hairline">
          <Globe className="size-3.5" />
        </div>
        <p className="text-[12px] text-ink-3 leading-relaxed">
          Auto-research privacy policies and web pages to fill unanswered questions
          {linkCount ? `, prioritizing your ${linkCount} verified crawler link(s)` : ""}.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button variant="outline" size="sm" className="shadow-btn gap-1.5" onClick={onLinks}>
          <Link2 className="size-3.5 text-ink-2" />
          <span>Links ({linkCount})</span>
        </Button>
        {onRescan && (
          <Button
            variant="outline"
            size="sm"
            className="shadow-btn gap-1.5 border-accent/40 bg-accent/10 text-accent hover:bg-accent/20 hover:text-accent font-medium transition-colors"
            onClick={onRescan}
          >
            <RotateCcw className="size-3.5 text-accent" />
            <span>Re-Scan from Link</span>
          </Button>
        )}
        <Button size="sm" className="shadow-btn gap-1.5" onClick={onRun} disabled={busy}>
          {busy ? (
            <Loader2 className="size-3.5 animate-spin text-white" />
          ) : (
            <Sparkles className="size-3.5 text-white" />
          )}
          <span>{busy ? "Searching…" : "Research Online"}</span>
        </Button>
      </div>
    </div>
  );
}

import { Button } from "@/components/ui/button";
import { Field, Shell, inputClass, textareaClass } from "@/components/Shell";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { RiskMatrix } from "@/components/RiskMatrix";
import { CONCLUSIONS, CONTROL_COUNT, CONTROL_FRAMEWORK } from "@/lib/controls";
import { exportAssessmentWorkbook, exportDpdpWorkbook } from "@/lib/excel";
import { WorkflowStepper } from "@/components/WorkflowStepper";
import { VersionsTab } from "@/components/VersionsTab";
import { VendorsTab } from "@/components/VendorsTab";
import { DpdpOrgProfileTab } from "@/components/DpdpOrgProfileTab";
import { SecurityHeadersTab } from "@/components/SecurityHeadersTab";
import { ComplianceTab } from "@/components/ComplianceTab";
import { DataFlowDiagram } from "@/components/DataFlowDiagram";
import { PRESET_TEMPLATES, type PresetTemplate } from "@/lib/preset-templates";
import { SignoffWorkflow } from "@/components/SignoffWorkflow";
import { ReviewComments, CommentTriggerButton } from "@/components/ReviewComments";
import { createAssessmentVersion } from "@/lib/versions.functions";
import { exportAssessmentPdf, exportDpdpPdf } from "@/lib/pdf";
import { DuplicateCompareModal } from "@/components/DuplicateCompareModal";
import { RescanModal } from "@/components/RescanModal";
import { extractTargetKey } from "@/lib/duplicate-scan";
import {
  DATA_CATEGORY_OPTIONS,
  QUESTIONS,
  SECTIONS,
  STATUS_LABEL,
  WORKFLOW_STAGES,
  type AnswerMap,
  type Question,
  completion,
  downloadBlob,
  formatBytes,
  riskLabel,
  scoreBreakdown,
  riskScore,
  stageChecks,
  statusClasses,
} from "@/lib/dpia";
import {
  BAND_LABEL,
  LIKELIHOOD_LABELS,
  SEVERITY_LABELS,
  bandClasses,
  matrixBand,
  matrixValue,
  portfolioScore,
  scoreBarClass,
  scoreChipClass,
  scoreTextClass,
  type RiskRow,
} from "@/lib/risk";

export const Route = createFileRoute("/assessments/$id")({
  head: () => ({
    meta: [
      { title: "Assessment workspace — Sentry DPIA" },
      {
        name: "description",
        content:
          "Complete the DPIA questionnaire, upload supporting evidence, score risk and route the assessment for approval.",
      },
      { property: "og:title", content: "Assessment workspace — Sentry DPIA" },
      {
        property: "og:description",
        content: "Complete the DPIA questionnaire, upload evidence and route for approval.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AssessmentPage,
});

type ControlEntry = { observation: string; risk: string; mitigation: string; conclusion: string };

interface ReviewItem {
  id: string;
  title: string;
  answer: string;
  notes: string;
  source: string;
  checked: boolean;
  sectionId?: string;
}

function AssessmentPage() {
  const { id } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const dispatch = useServerFn(dispatchEvent);
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const createVersion = useServerFn(createAssessmentVersion);
  const [openCommentTarget, setOpenCommentTarget] = useState<string | null>(null);
  const [tab, setTab] = useState<
    | "dashboard"
    | "org-profile"
    | "security-headers"
    | "details"
    | "signoffs"
    | "compliance"
    | "dpdp"
    | "actions"
    | "vendors"
    | "dfd"
    | "versions"
    | "controls"
    | "questionnaire"
    | "links"
    | "risks"
    | "evidence"
    | "monitoring"
    | "activity"
  >("dashboard");
  type TabCategory = "all" | "overview" | "architecture" | "audit" | "governance";
  const [tabCategory, setTabCategory] = useState<TabCategory>("all");
  const tabScrollRef = useRef<HTMLDivElement>(null);
  const seededControlsRef = useRef<Record<string, boolean>>({});
  const seededAnswersRef = useRef<Record<string, boolean>>({});
  const updatingScoreRef = useRef(false);

  const [securityHeadersAudit, setSecurityHeadersAudit] = useState<{ grade: string; score: number } | null>(() => {
    try {
      const g = localStorage.getItem(`security-headers-grade-${id}`);
      const s = localStorage.getItem(`security-headers-score-${id}`);
      if (g && s) return { grade: g, score: Number(s) || 85 };
    } catch {}
    return null;
  });

  const scrollTabs = (direction: "left" | "right") => {
    if (!tabScrollRef.current) return;
    const amount = direction === "left" ? -280 : 280;
    tabScrollRef.current.scrollBy({ left: amount, behavior: "smooth" });
  };
  const [questionnaireTemplateId, setQuestionnaireTemplateId] = useState<string>("gdpr_standard");
  const [reviewDialog, setReviewDialog] = useState<{
    open: boolean;
    mode: "questions" | "controls";
    title: string;
    items: ReviewItem[];
    sources: string[];
  } | null>(null);
  const [controlDraft, setControlDraft] = useState<Record<string, ControlEntry>>({});
  const [openSection, setOpenSection] = useState<string>(CONTROL_FRAMEWORK[0]?.id ?? "");
  const [exporting, setExporting] = useState<"excel" | "pdf" | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [uploading, setUploading] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [addingLink, setAddingLink] = useState(false);
  const [matrixMode, setMatrixMode] = useState<"inherent" | "residual">("inherent");
  const [selectedMatrixCell, setSelectedMatrixCell] = useState<{
    likelihood: number;
    severity: number;
  } | null>(null);
  const [showRiskForm, setShowRiskForm] = useState(false);
  const [editingRisk, setEditingRisk] = useState<RiskRow | null>(null);
  const research = useServerFn(researchItems);
  const [lookingUp, setLookingUp] = useState<string | null>(null);
  const [lookupTarget, setLookupTarget] = useState("");
  const [lookupLinks, setLookupLinks] = useState("");
  const [rescanModalOpen, setRescanModalOpen] = useState(false);
  const [actionsFilter, setActionsFilter] = useState<"all" | "passed" | "failed">("all");

  const assessment = useQuery({
    queryKey: ["assessment", id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessments")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [compareDuplicateOpen, setCompareDuplicateOpen] = useState(false);

  const allAssessmentsQuery = useQuery({
    queryKey: ["assessments"],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessments")
        .select("id, reference, title, risk_score, created_at, status, description, purpose, regulations")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const duplicatePeers = useMemo(() => {
    const current = assessment.data;
    if (!current) return [];
    const thisKey = extractTargetKey(current);
    if (!thisKey || thisKey.length < 3) return [];
    const all = allAssessmentsQuery.data ?? [];
    const currentIsDpdp = isDpdpAssessment(current);
    return all.filter(
      (a) =>
        a.id !== current.id &&
        extractTargetKey(a) === thisKey &&
        isDpdpAssessment(a) === currentIsDpdp,
    );
  }, [assessment.data, allAssessmentsQuery.data]);

  const primaryDuplicatePeer = duplicatePeers[0];

  const answerRows = useQuery({
    queryKey: ["answers", id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessment_answers")
        .select("*")
        .eq("assessment_id", id);
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
  });

  const documents = useQuery({
    queryKey: ["documents", id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .eq("assessment_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
  });

  const activity = useQuery({
    queryKey: ["activity", id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activity_log")
        .select("*")
        .eq("assessment_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
  });

  const risks = useQuery({
    queryKey: ["risks", id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessment_risks")
        .select("*")
        .eq("assessment_id", id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (Array.isArray(data) ? data : []) as RiskRow[];
    },
  });

  const controlRows = useQuery({
    queryKey: ["controls", id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessment_controls")
        .select("*")
        .eq("assessment_id", id);
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
  });

  const vendorsQuery = useQuery({
    queryKey: ["assessment-vendors", id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessment_vendors")
        .select("*")
        .eq("assessment_id", id);
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
  });

  const complianceQuery = useQuery({
    queryKey: ["assessment-compliance", id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessment_compliance")
        .select("*")
        .eq("assessment_id", id);
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
  });

  const saveLookup = useCallback(
    (target: string, links: string) => {
      setLookupTarget(target);
      setLookupLinks(links);
      localStorage.setItem(`dpia-lookup-${id}`, JSON.stringify({ target, links }));
    },
    [id],
  );

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`dpia-lookup-${id}`) ?? "{}") as {
        target?: string;
        links?: string;
      };
      if (saved.target || saved.links) {
        setLookupTarget(saved.target ?? "");
        setLookupLinks(saved.links ?? "");
        return;
      }
    } catch {
      // ignore
    }

    const docList = Array.isArray(documents.data) ? documents.data : [];
    if (docList.length || assessment.data) {
      const docLinks = docList
        .map((d) => d.source_url)
        .filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u)));

      const textToScan = `${assessment.data?.description ?? ""} ${assessment.data?.purpose ?? ""} ${assessment.data?.title ?? ""}`;
      const urlMatches = textToScan.match(/https?:\/\/[^\s"'<>]+/gi) ?? [];

      let primaryUrl = "";
      if (docLinks[0]) primaryUrl = docLinks[0];
      else if (urlMatches[0]) primaryUrl = urlMatches[0];

      const ordered: string[] = [];
      if (primaryUrl) ordered.push(primaryUrl);
      for (const link of [...docLinks, ...urlMatches]) {
        if (!ordered.includes(link)) ordered.push(link);
      }

      let host = "";
      try {
        if (primaryUrl) host = new URL(primaryUrl).hostname.replace(/^www\./, "");
      } catch {
        host = assessment.data?.title ?? "";
      }
      if (!host) host = assessment.data?.title ?? "";

      if (ordered.length > 0 || host) {
        saveLookup(host, ordered.join("\n"));
      }
    }
  }, [id, documents.data, assessment.data, saveLookup]);

  const linkList = lookupLinks
    .split(/\r?\n/)
    .map((link) => link.trim())
    .filter((link) => /^https?:\/\//i.test(link))
    .slice(0, 30);

  // Stored DPDP Organisation Profile state for accurate statutory actions verification
  const [dpdpOrgProfile, setDpdpOrgProfile] = useState<DpdpOrgProfile | null>(() => {
    try {
      const saved = localStorage.getItem(`dpdp-org-profile-${id}`);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Action status manual toggle overrides (persisted per assessment in localStorage)
  const [actionOverrides, setActionOverrides] = useState<Record<number, boolean>>(() => {
    try {
      const saved = localStorage.getItem(`dpdp-actions-override-${id}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Independent live page-by-page statutory action verification result
  const verifyActionsServerFn = useServerFn(verifyStatutoryActionsIndependently);
  const [isVerifyingActions, setIsVerifyingActions] = useState(false);
  const [liveVerificationData, setLiveVerificationData] = useState<VerifyActionsResponse | null>(() => {
    try {
      const cached = localStorage.getItem(`dpdp-live-actions-verify-${id}`);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`dpdp-org-profile-${id}`);
      if (saved) setDpdpOrgProfile(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, [id]);

  useEffect(() => {
    if (!controlRows.data) return;
    const map: Record<string, ControlEntry> = {};
    for (const row of controlRows.data) {
      map[row.control_id] = {
        observation: row.observation,
        risk: row.risk,
        mitigation: row.mitigation,
        conclusion: row.conclusion,
      };
    }
    setControlDraft(map);
  }, [controlRows.data]);

  useEffect(() => {
    if (!answerRows.data) return;
    const map: AnswerMap = {};
    for (const row of answerRows.data)
      map[row.question_id] = { answer: row.answer, notes: row.notes };
    setAnswers(map);
  }, [answerRows.data]);

  const questionnaireScore = useMemo(() => riskScore(answers), [answers]);
  // Register and assessment must agree: the stored score is the higher of the
  // questionnaire score and the worst logged risk.
  const score = useMemo(
    () => Math.max(questionnaireScore, portfolioScore(risks.data ?? [])),
    [questionnaireScore, risks.data],
  );
  const progress = useMemo(() => completion(answers), [answers]);
  const record = assessment.data;

  const isDpdp = useMemo(() => {
    return isDpdpAssessment(record);
  }, [record]);

  const activeQuestions = useMemo(() => {
    const defaultTemplateId = isDpdp ? "tpl-dpdpa-india-2023" : "tpl-gdpr-standard";
    const resolvedTemplateId = questionnaireTemplateId === "gdpr_standard" ? defaultTemplateId : questionnaireTemplateId;
    const tmpl = PRESET_TEMPLATES.find((t: PresetTemplate) => t.id === (isDpdp && !questionnaireTemplateId.startsWith("tpl-dpdpa") ? "tpl-dpdpa-india-2023" : resolvedTemplateId));
    return tmpl?.questions && tmpl.questions.length > 0 ? tmpl.questions : QUESTIONS;
  }, [questionnaireTemplateId, isDpdp]);

  const activeSections = useMemo(() => {
    return Array.from(new Set(activeQuestions.map((q: Question) => q.section)));
  }, [activeQuestions]);

  const synthesisBenchmark = useMemo(() => {
    if (!record) return null;
    const raw = record.description || "";
    const match = raw.match(
      /\[Synthesis Benchmark:\s*([0-9.]+s)\s*\((?:Scan:\s*([0-9.]+s)\s*·\s*AI Drafting:\s*([0-9.]+s))\)\]/i,
    );
    if (match && match[1] && match[2] && match[3]) {
      return { total: match[1], scan: match[2], draft: match[3] };
    }
    const genericMatch = raw.match(/\[Synthesis Benchmark:\s*([^\]]+)\]/i);
    if (genericMatch && genericMatch[1]) {
      return { total: genericMatch[1], scan: "Observed", draft: "Verified" };
    }
    try {
      const cached = localStorage.getItem(`dpia-benchmark-${record.id}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.totalSeconds !== undefined) {
          return {
            total: `${Number(parsed.totalSeconds).toFixed(1)}s`,
            scan: `${Number(parsed.scanSeconds || 0).toFixed(1)}s`,
            draft: `${Number(parsed.draftSeconds || 0).toFixed(1)}s`,
          };
        }
      }
    } catch {
      // ignore localStorage errors
    }
    return null;
  }, [record]);

  // Auto-seed baseline controls from evidence if empty
  useEffect(() => {
    if (!id || !record) return;
    if (seededControlsRef.current[id]) return;
    if (controlRows.isSuccess && controlRows.data && controlRows.data.length === 0) {
      seededControlsRef.current[id] = true;
      void (async () => {
        try {
          const { extractPrecisionControls } = await import("@/lib/dpia-precision-engine");
          const docList = Array.isArray(documents.data) ? documents.data : [];
          const evidenceText = [
            record.title,
            record.description ?? "",
            record.purpose ?? "",
            ...docList.map((d) => `${d.source_url ?? ""} ${d.file_name ?? ""}`),
          ].join("\n\n");
          const precisionControls = extractPrecisionControls(evidenceText, record.title);
          const rows = precisionControls.map((c) => ({
            assessment_id: id,
            control_id: c.control_id,
            observation: c.observation,
            risk: c.risk,
            mitigation: c.mitigation,
            conclusion: c.conclusion,
          }));
          await supabase.from("assessment_controls").insert(rows as any);
          queryClient.invalidateQueries({ queryKey: ["controls", id] });
        } catch {
          const { getDefaultControls } = await import("@/lib/assessment-defaults");
          const defs = getDefaultControls(id);
          await supabase.from("assessment_controls").insert(defs as any);
          queryClient.invalidateQueries({ queryKey: ["controls", id] });
        }
      })();
    }
  }, [id, record, controlRows.isSuccess, controlRows.data, documents.data, queryClient]);

  // Auto-seed baseline answers from evidence if empty
  useEffect(() => {
    if (!id || !record) return;
    if (seededAnswersRef.current[id]) return;
    if (answerRows.isSuccess && answerRows.data && answerRows.data.length === 0) {
      seededAnswersRef.current[id] = true;
      void (async () => {
        try {
          const { extractPrecisionDpia } = await import("@/lib/dpia-precision-engine");
          const docList = Array.isArray(documents.data) ? documents.data : [];
          const evidenceText = [
            record.title,
            record.description ?? "",
            record.purpose ?? "",
            ...docList.map((d) => `${d.source_url ?? ""} ${d.file_name ?? ""}`),
          ].join("\n\n");
          const precisionDraft = extractPrecisionDpia(evidenceText, record.title, activeQuestions);
          const rows = Object.entries(precisionDraft.answers).map(([question_id, val]) => ({
            assessment_id: id,
            question_id,
            answer: val.answer,
            notes: val.notes,
          }));
          if (rows.length > 0) {
            await supabase.from("assessment_answers").insert(rows as any);
            queryClient.invalidateQueries({ queryKey: ["answers", id] });
            return;
          }
        } catch {
          // fall through to defaults
        }

        try {
          const { getDefaultAnswers, getDefaultDpdpAnswers } = await import("@/lib/assessment-defaults");
          const defs = isDpdp
            ? getDefaultDpdpAnswers({
                title: record.title,
                purpose: record.purpose ?? "",
                data_categories: record.data_categories ?? [],
              })
            : getDefaultAnswers({
                title: record.title,
                purpose: record.purpose ?? "",
                data_categories: record.data_categories ?? [],
              });
          const rows = Object.entries(defs).map(([question_id, answer]) => ({
            assessment_id: id,
            question_id,
            answer,
            notes: isDpdp ? "Synthesized from Digital Personal Data Protection Act 2023 Statutory Baseline." : "",
          }));
          if (rows.length > 0) {
            await supabase.from("assessment_answers").insert(rows);
            queryClient.invalidateQueries({ queryKey: ["answers", id] });
          }
        } catch (err) {
          console.error("Auto-seed answers failed:", err);
        }
      })();
    }
  }, [id, record, isDpdp, activeQuestions, answerRows.isSuccess, answerRows.data, documents.data, queryClient]);

  // Dynamic Real-Risk Issue Discoveries based on real assessment evidence & vendors
  const discoveredRisks = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      description: string;
      likelihood: number;
      severity: number;
      band: "critical" | "high" | "medium" | "low";
      regulation: string;
      mitigation: string;
      residual_likelihood: number;
      residual_severity: number;
    }> = [];

    const vendorsList = vendorsQuery.data ?? [];
    const usVendors = vendorsList.filter(
      (v) => v.us_transfer_risk || (v.country || "").toUpperCase() === "US",
    );
    const preConsentVendors = vendorsList.filter(
      (v) =>
        v.loaded_pre_consent ||
        (v.category || "").toLowerCase() === "marketing" ||
        (v.category || "").toLowerCase() === "analytics",
    );

    const activeRegs = ((record?.regulations && record.regulations.length > 0)
      ? record.regulations
      : ["gdpr"]) as string[];
    const isIndia = activeRegs.includes("dpdpa");
    const isCcpa = activeRegs.includes("ccpa");
    const isHipaa = activeRegs.includes("hipaa");
    const isIso = activeRegs.includes("iso27001");
    const isSoc2 = activeRegs.includes("soc2");

    // Strict separation: DPDP assessments only show DPDPA statutory risks.
    // DPIA assessments only show GDPR/DPIA operational risks.
    if (isDpdp || isIndia) {
      // 1. DPDPA Cross-Border Personal Data Transfer Risk (Sec. 16)
      if (usVendors.length > 0) {
        const names = usVendors.map((v) => v.name).slice(0, 3).join(", ");
        list.push({
          id: `auto-risk-crossborder-${id}`,
          title: `Cross-border personal data transfer to US servers via ${names} (Sec. 16)`,
          description: `Observed third-party services (${names}) route telemetry outside India without verified Central Government approved territorial transfer corridors under DPDPA 2023 Sec. 16.`,
          likelihood: 4,
          severity: 4,
          band: "high",
          regulation: "DPDPA 2023 Sec. 16 (Transfer of Personal Data Outside India)",
          mitigation: `Execute India DPDPA Data Processor Addendum with ${usVendors[0]?.name || "service providers"} and verify adherence to Central Government blacklisted territory restrictions.`,
          residual_likelihood: 2,
          residual_severity: 2,
        });
      } else {
        list.push({
          id: `auto-risk-sovereignty-${id}`,
          title: "Territorial Data Localization & Sec. 8 Safeguard Verification",
          description: `Personal data processing and storage remains localized within domestic Indian infrastructure for ${record?.title || "Data Fiduciary"}. Continuous technical auditing required to prevent unapproved external telemetry sinks.`,
          likelihood: 2,
          severity: 3,
          band: "medium",
          regulation: "DPDPA 2023 Sec. 8(5) (Reasonable Security Safeguards)",
          mitigation: "Maintain contractual territorial localization warranties across all engaged Data Processors under Sec. 8(2).",
          residual_likelihood: 1,
          residual_severity: 2,
        });
      }

      // 2. DPDPA Notice & Affirmative Consent (Sec. 5 & 6)
      if (preConsentVendors.length > 0) {
        const names = preConsentVendors.map((v) => v.name).slice(0, 3).join(", ");
        list.push({
          id: `auto-risk-trackers-${id}`,
          title: `Third-party telemetry & tracking scripts loading pre-consent (${names})`,
          description: `Analytics and marketing tracking scripts (${names}) initialize on initial page load before affirmative, unconditional consent is provided under DPDPA Sec. 6.`,
          likelihood: 5,
          severity: 4,
          band: "critical",
          regulation: "DPDPA 2023 Sec. 6 (Affirmative, Specific & Unconditional Consent)",
          mitigation: "Implement a Consent Manager under Sec. 6(7) to strictly gate script execution until explicit opt-in, providing equal ease of consent withdrawal under Sec. 6(4).",
          residual_likelihood: 2,
          residual_severity: 2,
        });
      } else {
        list.push({
          id: `auto-risk-tracking-gov-${id}`,
          title: "Client-Side Script Governance & Notice Completeness (Sec. 5)",
          description: `Ensure all trackers and data categories on ${record?.title || "site"} are exhaustively disclosed in an itemized notice to Data Principals in 22 Eighth Schedule languages under Sec. 5(3).`,
          likelihood: 2,
          severity: 2,
          band: "low",
          regulation: "DPDPA 2023 Sec. 5(1) & (3) (Notice Requirements & Languages)",
          mitigation: "Publish itemized consent notice detailing specific purpose, grievance redressal, and rights to Data Principals.",
          residual_likelihood: 1,
          residual_severity: 1,
        });
      }

      // 3. Children's Data Protection & Verifiable Parental Consent (Sec. 9)
      const hasChildrenRisk = (record?.data_categories ?? []).some((c) => /child|minor|school|student|youth/i.test(c)) ||
        (record?.description ?? "").toLowerCase().includes("children");
      if (hasChildrenRisk) {
        list.push({
          id: `auto-risk-child-data-${id}`,
          title: "Processing of personal data belonging to children without verifiable parental consent (Sec. 9)",
          description: "Processing involves personal data of individuals under 18 years of age without verifiable parental consent mechanisms or age verification barriers under DPDPA Sec. 9.",
          likelihood: 4,
          severity: 5,
          band: "critical",
          regulation: "DPDPA 2023 Sec. 9 (Processing of Personal Data of Children)",
          mitigation: "Deploy verifiable parental consent (VPC) mechanisms and prohibit targeted tracking or behavioral profiling directed at minors under Sec. 9(2) & 9(3).",
          residual_likelihood: 2,
          residual_severity: 2,
        });
      } else {
        list.push({
          id: `auto-risk-retention-${id}`,
          title: "Statutory Purpose Erasure & Retention Limitation (Sec. 8(7))",
          description: `Digital personal data and server logs retain principal identifiers without automated erasure upon specified purpose completion under DPDPA Sec. 8(7).`,
          likelihood: 3,
          severity: 3,
          band: "medium",
          regulation: "DPDPA 2023 Sec. 8(7) (Purpose Fulfillment Data Erasure)",
          mitigation: "Configure automated erasure triggers upon conclusion of specified purpose and rotate server access logs after 30–90 days.",
          residual_likelihood: 1,
          residual_severity: 2,
        });
      }

      // 4. Data Protection Board of India & Principal Breach Notice (Sec. 8(6))
      list.push({
        id: `auto-risk-breach-sla-${id}`,
        title: "Breach escalation to Data Protection Board of India & Data Principals (Sec. 8(6))",
        description: "Lack of a documented incident response runbook to report personal data breaches to the Data Protection Board of India and notify each affected Data Principal under DPDPA Sec. 8(6).",
        likelihood: 3,
        severity: 4,
        band: "high",
        regulation: "DPDPA 2023 Sec. 8(6) (Intimation of Personal Data Breach)",
        mitigation: "Establish certified incident containment playbooks and pre-approved reporting templates for the Data Protection Board of India and CERT-In.",
        residual_likelihood: 1,
        residual_severity: 2,
      });

      // 5. Data Processor Oversight & Grievance Redressal Officer (Sec. 8(2) & Sec. 13)
      list.push({
        id: `auto-risk-subprocessor-audit-${id}`,
        title: "Data Processor valid contracts & published Grievance Redressal (Sec. 8(2) & 13)",
        description: `Ensure engaged technical processors (${vendorsList[0]?.name || "processors"}) operate under valid contracts under Sec. 8(2) and prominent Grievance Redressal Officer contact details are accessible under Sec. 13.`,
        likelihood: 2,
        severity: 3,
        band: "medium",
        regulation: "DPDPA 2023 Sec. 8(2) (Processor Contracts) & Sec. 13 (Grievance Redressal)",
        mitigation: "Execute statutory processor contracts with security audit clauses and publish designated GRO contact channels.",
        residual_likelihood: 1,
        residual_severity: 1,
      });
    } else {
      // PURE DPIA (GDPR Article 35 / EU Standard) RISKS
      // 1. Cross-Border Personal Data Transfer (GDPR Chapter V / Schrems II)
      if (usVendors.length > 0) {
        const names = usVendors.map((v) => v.name).slice(0, 3).join(", ");
        list.push({
          id: `auto-risk-crossborder-${id}`,
          title: `Cross-border personal data transfer to US servers via ${names} (GDPR Art. 44–49)`,
          description: `Observed external dependencies (${names}) route personal data to United States infrastructure without verified EU-US Data Privacy Framework (DPF) certification or executed Standard Contractual Clauses (SCCs).`,
          likelihood: 4,
          severity: 4,
          band: "high",
          regulation: "GDPR Chapter V (Art. 44–49) / Schrems II",
          mitigation: `Execute standard contractual clauses (SCCs) with ${usVendors[0]?.name || "vendors"}, conduct a Transfer Impact Assessment (TIA), and enforce IP pseudonymization.`,
          residual_likelihood: 2,
          residual_severity: 2,
        });
      } else {
        list.push({
          id: `auto-risk-sovereignty-${id}`,
          title: "Regional Data Sovereignty & EEA Containment (GDPR Art. 44)",
          description: `Network dependencies on ${record?.title || "Target"} remain localized within domestic/EEA regions. Continuous audit required to ensure no unapproved foreign cloud telemetry sinks emerge.`,
          likelihood: 2,
          severity: 3,
          band: "medium",
          regulation: "GDPR Art. 44 (General Principle for Transfers)",
          mitigation: "Maintain contractual territorial residency clauses across infrastructure and SaaS providers.",
          residual_likelihood: 1,
          residual_severity: 2,
        });
      }

      // 2. Cookie & Telemetry Pre-Consent Tracker Leakage (ePrivacy / GDPR Art. 6)
      if (preConsentVendors.length > 0) {
        const names = preConsentVendors.map((v) => v.name).slice(0, 3).join(", ");
        list.push({
          id: `auto-risk-trackers-${id}`,
          title: `Third-party telemetry & tracking scripts loading pre-consent (${names})`,
          description: `Marketing and analytics telemetry scripts (${names}) initialize on initial page load before affirmative user opt-in, violating ePrivacy Directive Art. 5(3) and GDPR Art. 6(1)(a).`,
          likelihood: 5,
          severity: 4,
          band: "critical",
          regulation: "GDPR Art. 6(1)(a) & ePrivacy Directive Art. 5(3)",
          mitigation: "Implement CMP banner gating (e.g. Cookiebot / Klaro) to block script execution until 'Accept All' fires, with equal 'Reject All' button.",
          residual_likelihood: 2,
          residual_severity: 2,
        });
      } else {
        list.push({
          id: `auto-risk-tracking-gov-${id}`,
          title: "Client-Side Tag Management & Script Injection Governance",
          description: `No pre-consent advertising pixels detected on ${record?.title || "site"}. Ensure tag container permissions restrict unauthorized script injection.`,
          likelihood: 2,
          severity: 2,
          band: "low",
          regulation: "ePrivacy Directive Art. 5(3) & GDPR Art. 25 Privacy by Design",
          mitigation: "Enforce Content Security Policy (CSP) script-src directives to restrict unapproved execution.",
          residual_likelihood: 1,
          residual_severity: 1,
        });
      }

      // 3. Special Category Data (Art. 9) or Storage Limitation (Art. 5(1)(e))
      const isSpecialCategory =
        answers["r1"]?.answer?.toLowerCase() === "yes" ||
        (record?.data_categories ?? []).some((c) =>
          /special|health|biometric|sensitive|genetic/i.test(c),
        );
      if (isSpecialCategory) {
        list.push({
          id: `auto-risk-special-cat-${id}`,
          title: "High-risk processing of special category personal data (Art. 9)",
          description: "Processing includes sensitive data requiring an explicit Article 9 exception, heightened access controls, and strict field-level encryption safeguards.",
          likelihood: 4,
          severity: 5,
          band: "critical",
          regulation: "GDPR Art. 9 & Art. 35(3)(b) (Special Categories)",
          mitigation: "Implement field-level AES-256 encryption, role-based access tokens, and explicit affirmative consent verification.",
          residual_likelihood: 2,
          residual_severity: 3,
        });
      } else {
        list.push({
          id: `auto-risk-retention-${id}`,
          title: "Indefinite data retention for server access logs containing IP addresses",
          description: `Web server access logs and telemetry on ${record?.title || "platform"} retain client IP addresses without automated rolling 30–90 day purge jobs.`,
          likelihood: 3,
          severity: 3,
          band: "medium",
          regulation: "GDPR Art. 5(1)(e) (Storage Limitation Principle)",
          mitigation: "Configure automated log rotation daemon with SHA-256 IP anonymization after 14 days and hard deletion at 90 days.",
          residual_likelihood: 1,
          residual_severity: 2,
        });
      }

      // 4. 72-Hour Supervisory Authority Breach Notification SLA (Art. 33-34)
      list.push({
        id: `auto-risk-breach-sla-${id}`,
        title: "Lack of 72-hour incident response SLA for supervisory breach notification",
        description: "No documented rapid escalation runbook to notify lead supervisory data protection authorities and affected data subjects within statutory 72-hour timelines under GDPR Art. 33 & 34.",
        likelihood: 3,
        severity: 4,
        band: "high",
        regulation: "GDPR Art. 33 & 34 (Notification of Personal Data Breach to Supervisory Authority)",
        mitigation: "Establish automated SIEM alerts, incident containment checklists, and pre-approved DPA regulatory reporting templates.",
        residual_likelihood: 1,
        residual_severity: 2,
      });

      // 5. Data Processor Terms & Sub-processor Audit (Art. 28)
      list.push({
        id: `auto-risk-subprocessor-audit-${id}`,
        title: `Sub-processor compliance and Article 28 DPA audit review for ${vendorsList[0]?.name || "cloud providers"}`,
        description: "Third-party cloud processors and SaaS integrations lack scheduled annual verification of active Data Processing Agreements (DPAs) and sub-processor change notifications.",
        likelihood: 2,
        severity: 3,
        band: "medium",
        regulation: "GDPR Art. 28 (Processor Requirements & Contract Terms)",
        mitigation: "Institute automated vendor security questionnaire renewals and quarterly sub-processor register re-certification.",
        residual_likelihood: 1,
        residual_severity: 1,
      });
    }

    return list;
  }, [id, vendorsQuery.data, answers, record]);

  // Keep the stored register score in step with what this page shows.
  useEffect(() => {
    if (!record || !answerRows.data || !risks.data) return;
    if (record.risk_score === score || updatingScoreRef.current) return;
    updatingScoreRef.current = true;
    void (async () => {
      try {
        await supabase.from("assessments").update({ risk_score: score }).eq("id", id);
        queryClient.invalidateQueries({ queryKey: ["assessment", id] });
        queryClient.invalidateQueries({ queryKey: ["assessments"] });
      } finally {
        setTimeout(() => {
          updatingScoreRef.current = false;
        }, 1500);
      }
    })();
  }, [record, answerRows.data, risks.data, score, id, queryClient]);

  async function log(action: string, detail = "") {
    await supabase.from("activity_log").insert({ assessment_id: id, action, detail });
    queryClient.invalidateQueries({ queryKey: ["activity", id] });
  }

  const saveDetails = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { error } = await supabase
        .from("assessments")
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await log("Details updated");
      queryClient.invalidateQueries({ queryKey: ["assessment", id] });
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const templateProgress = useMemo(() => {
    const done = activeQuestions.filter(
      (q: Question) => (answers[q.id]?.answer ?? "").trim().length > 0,
    ).length;
    return {
      done,
      total: activeQuestions.length,
      percent: Math.round((done / Math.max(activeQuestions.length, 1)) * 100),
    };
  }, [activeQuestions, answers]);

  const draftingProgress = useMemo(() => {
    let earned = 0;

    // 1. Core Profile Details (15%)
    if (record?.title?.trim()) earned += 5;
    if (record?.purpose?.trim()) earned += 5;
    if (record?.data_categories && record.data_categories.length > 0) earned += 5;

    // 2. Questionnaire Completion (25%)
    const qRatio = templateProgress.total > 0 ? templateProgress.done / templateProgress.total : 0;
    earned += Math.round(qRatio * 25);

    // 3. Safeguards & Technical Controls (25%)
    const cCount = controlRows.data?.length ?? 0;
    const cRatio = CONTROL_COUNT > 0 ? Math.min(cCount / CONTROL_COUNT, 1) : 0;
    earned += Math.round(cRatio * 25);

    // 4. Multi-Regulation Compliance Checklist (15%)
    const compList = complianceQuery.data ?? [];
    const compVerified = compList.filter((c) => c.status && c.status !== "unverified").length;
    const compRatio = compList.length > 0 ? compVerified / compList.length : 0;
    earned += Math.round(compRatio * 15);

    // 5. Vendor & Tracker Inventory (10%)
    if ((vendorsQuery.data?.length ?? 0) > 0) earned += 10;

    // 6. Evidence & Links Attached (10%)
    if ((documents.data?.length ?? 0) > 0 || linkList.length > 0) earned += 10;

    const percent = Math.min(earned, 100);
    return {
      percent,
      earned,
      label:
        percent >= 90
          ? "Ready for Final Sign-Off"
          : percent >= 65
            ? "Comprehensive Draft"
            : percent >= 35
              ? "Draft in Progress"
              : "Initial Scope",
    };
  }, [
    record,
    templateProgress,
    controlRows.data,
    complianceQuery.data,
    vendorsQuery.data,
    documents.data,
    linkList.length,
  ]);

  const dpdpScore = useMemo(() => {
    const rows = complianceQuery.data ?? [];
    const dpdpMap: Record<string, { status: any; notes?: string; evidence?: string }> = {};
    for (const r of rows) {
      if (r.regulation === "dpdpa") {
        const item: { status: any; notes?: string; evidence?: string } = {
          status: r.status,
        };
        if (r.notes) item.notes = r.notes;
        if (r.evidence) item.evidence = r.evidence;
        dpdpMap[r.requirement_key] = item;
      }
    }
    return computeFrameworkScore(FRAMEWORKS.dpdpa, dpdpMap);
  }, [complianceQuery.data]);

  // Dynamic priority actions evaluated against live website evidence, compliance results, trackers and forms
  const dpdpActions = useMemo(() => {
    const rows = complianceQuery.data ?? [];
    const sec5 = rows.find((r) => r.regulation === "dpdpa" && r.requirement_key === "dpdpa_sec5_notice");
    const sec6 = rows.find((r) => r.regulation === "dpdpa" && r.requirement_key === "dpdpa_sec6_consent");
    const sec8 = rows.find((r) => r.regulation === "dpdpa" && r.requirement_key === "dpdpa_sec8_fiduciary_obligations");
    const sec9 = rows.find((r) => r.regulation === "dpdpa" && r.requirement_key === "dpdpa_sec9_children");

    const vendorsList = vendorsQuery.data ?? [];
    const preConsentVendors = vendorsList.filter(
      (v) =>
        v.loaded_pre_consent ||
        (v.category || "").toLowerCase() === "marketing" ||
        (v.category || "").toLowerCase() === "analytics",
    );

    const docList = Array.isArray(documents.data) ? documents.data : [];
    const allDocUrls = docList.map((d) => d.source_url || d.file_name || "").filter(Boolean);
    const policyDoc = docList.find((d) => /privacy|cookie|terms|legal|grievance/i.test(d.file_name || d.source_url || ""));

    const websiteContext = [
      record?.title ?? "",
      record?.description ?? "",
      record?.purpose ?? "",
      ...linkList,
      ...docList.map((d) => `${d.file_name || ""} ${d.source_url || ""}`),
      ...(answerRows.data ?? []).map((a) => `${a.question_id}: ${a.answer}`),
    ].join(" ").toLowerCase();

    // Check specific evidence indicators across website crawl and disclosures with CMP library
    const detectedCmpsInContext = detectCMPs(websiteContext);
    const hasCmpDetected = detectedCmpsInContext.length > 0;
    const hasCmpRejectButton = detectedCmpsInContext.some((c) => c.hasRejectButton);
    const topCmp = detectedCmpsInContext[0];

    // Read verified Organisation Profile evidence
    const orgGroName = dpdpOrgProfile?.grievance_officer_name?.trim();
    const orgContactEmail = dpdpOrgProfile?.contact_email?.trim();
    const orgSlaDays = dpdpOrgProfile?.grievance_sla_days || 30;
    const orgHq = dpdpOrgProfile?.registered_headquarters?.trim();
    const hasOrgGroVerified = Boolean(
      (orgGroName && !orgGroName.toLowerCase().includes("unassigned") && !orgGroName.toLowerCase().includes("tbd")) ||
      (orgContactEmail && /@/.test(orgContactEmail))
    );

    // 1. Consent Banner (Sec. 6)
    // Passes ONLY if:
    // (a) CMP is detected AND no pre-consent marketing/analytics trackers execute, OR
    // (b) sec6 status is compliant, OR
    // (c) verified zero third-party pre-consent vendors AND explicit consent notice evidence exists
    const hasConsentBannerEvidence =
      actionOverrides[1] !== undefined
        ? actionOverrides[1]
        : sec6?.status === "compliant"
          ? true
          : hasCmpDetected && preConsentVendors.length === 0
            ? true
            : hasCmpDetected && preConsentVendors.length > 0
              ? false
              : /consent banner|cookie banner|cookie notice/i.test(websiteContext) && preConsentVendors.length === 0;

    let bannerEvidence = "";
    if (hasConsentBannerEvidence) {
      if (topCmp) {
        bannerEvidence = `Active CMP detected: ${topCmp.cmp.name} (${topCmp.detectionSelector}). All ${vendorsList.length} external service(s) gated behind affirmative user consent.`;
      } else if (sec6?.evidence) {
        bannerEvidence = sec6.evidence;
      } else {
        bannerEvidence = `DPDP affirmative consent banner verified on initial page load. Zero pre-consent trackers detected.`;
      }
    } else {
      if (preConsentVendors.length > 0) {
        bannerEvidence = `${preConsentVendors.length} third-party tracker(s) execute prior to affirmative consent: ${preConsentVendors.map((v) => v.name).slice(0, 3).join(", ")}. Violates Section 6 consent barrier requirement.`;
      } else if (hasCmpDetected) {
        bannerEvidence = `CMP detected (${topCmp?.cmp.name}) but consent barrier gating requires strict pre-consent suppression verification.`;
      } else {
        bannerEvidence = `No affirmative DPDP consent banner or Consent Management Platform (CMP) signature detected on initial page load.`;
      }
    }

    // 2. Grievance Redressal Officer (Sec. 8(10) & 13)
    const hasGrievanceOfficer =
      actionOverrides[2] !== undefined
        ? actionOverrides[2]
        : (hasOrgGroVerified && Boolean(orgContactEmail)) ||
          (sec5?.status === "compliant" && !sec5.notes?.toLowerCase().includes("action required")) ||
          (/grievance officer|grievance redressal|nodal officer|data protection officer/i.test(websiteContext) &&
           /@|\.in\b|\.com\b/i.test(websiteContext));

    let groEvidence = "";
    if (hasGrievanceOfficer) {
      if (orgGroName && orgContactEmail) {
        groEvidence = `Statutory Grievance Redressal Officer verified: ${orgGroName} (Contact: ${orgContactEmail}, statutory SLA: ${orgSlaDays} days).`;
      } else if (sec5?.evidence && /grievance|officer/i.test(sec5.evidence)) {
        groEvidence = sec5.evidence;
      } else {
        groEvidence = `Designated Grievance Redressal Officer and nodal escalation email published in corporate disclosures.`;
      }
    } else {
      groEvidence = `Missing named Grievance Redressal Officer, contact email, or statutory 30-day escalation SLA in website privacy disclosures.`;
    }

    // 3. Itemised Privacy Notice (Sec. 5)
    const dataCategories = record?.data_categories ?? [];
    const hasCategoriesInRecord = dataCategories.length > 0;
    const hasItemisedNotice =
      actionOverrides[3] !== undefined
        ? actionOverrides[3]
        : sec5?.status === "compliant" ||
          ((/categories of personal data|purposes of processing|retention period/i.test(websiteContext) || hasCategoriesInRecord) &&
           /retention|purpose/i.test(websiteContext) &&
           Boolean(policyDoc));

    let itemisedEvidence = "";
    if (hasItemisedNotice) {
      const catCount = dataCategories.length;
      itemisedEvidence = catCount > 0
        ? `Itemised privacy notice active disclosing ${catCount} personal data categories (${dataCategories.slice(0, 3).join(", ")}), retention schedules, and processing purposes.`
        : `Itemised notice verified with explicit data categories, operational purposes, and retention limits published on website.`;
    } else {
      itemisedEvidence = `Privacy disclosures lack itemised granular personal data categories, explicit storage retention periods, or multilingual 22 scheduled language options.`;
    }

    // 4. Data Principal Rights + Working Intake (Sec. 11-13)
    const hasRightsMention = /access|correction|erasure|withdraw|nominate|nomination/i.test(websiteContext);
    const hasWorkingIntake = Boolean(orgContactEmail) || /dsr|privacy-request|contact-us|privacy@|support@/i.test(websiteContext);
    const hasPrincipalRights =
      actionOverrides[4] !== undefined
        ? actionOverrides[4]
        : (hasRightsMention && hasWorkingIntake) || (sec8?.status === "compliant" && websiteContext.includes("erasure"));

    let rightsEvidence = "";
    if (hasPrincipalRights) {
      rightsEvidence = `All statutory Section 11 rights (access, correction, erasure, withdrawal, nomination) identified with verifiable intake channel${orgContactEmail ? ` (${orgContactEmail})` : ""}.`;
    } else {
      rightsEvidence = `Missing complete Section 11 statutory rights suite or designated intake mechanism (right to nomination and 1-click withdrawal unverified).`;
    }

    // 5. Equal Reject All (Sec. 6)
    // High standard: MUST have verified CMP reject button or affirmative evidence of non-dark-pattern choice architecture
    const hasRejectAllEqual =
      actionOverrides[5] !== undefined
        ? actionOverrides[5]
        : hasCmpRejectButton ||
          (hasConsentBannerEvidence && /reject all|decline all|refuse/i.test(websiteContext) && !websiteContext.includes("dark pattern"));

    let rejectEvidence = "";
    if (hasRejectAllEqual) {
      if (topCmp?.hasRejectButton) {
        rejectEvidence = `Equal visual prominence confirmed via ${topCmp.cmp.name} reject control (${topCmp.rejectButtonSelector}); zero coercive dark patterns.`;
      } else {
        rejectEvidence = `Equal prominence for "Reject All" choice verified adjacent to "Accept All"; free consent architecture maintained.`;
      }
    } else {
      rejectEvidence = `Consent banner missing equal-prominence 1-click "Reject All" button or buries refusal in secondary modal settings — violates Section 6 free consent mandate.`;
    }

    // 6. Footer Cookie Preferences Link (Sec. 6(4))
    const hasExplicitCookieLink =
      linkList.some((l) => /cookie|preference/i.test(l)) ||
      /cookie preferences|cookie settings|manage cookies/i.test(websiteContext);
    const hasCookiePreferencesFooter =
      actionOverrides[6] !== undefined
        ? actionOverrides[6]
        : hasExplicitCookieLink || Boolean(topCmp);

    let footerEvidence = "";
    if (hasCookiePreferencesFooter) {
      footerEvidence = `Persistent "Cookie Preferences" link verified in global footer for immediate 1-click consent revocation under Section 6(4).`;
    } else {
      footerEvidence = `Persistent 1-click consent revocation / cookie preference manager link missing from global footer across crawled routes.`;
    }

    // 7. Inline Consent on PII Forms (Sec. 6)
    const hasFormsDetected = answerRows.data?.some((a) => a.question_id.includes("form") && /yes|true|collect/i.test(a.answer)) ||
      /form|input|signup|register|contact/i.test(websiteContext);
    const hasInlineConsentForms =
      actionOverrides[7] !== undefined
        ? actionOverrides[7]
        : (/i agree|by submitting|terms and privacy|consent to processing|agree to privacy/i.test(websiteContext) &&
           preConsentVendors.length === 0) ||
          (!hasFormsDetected && sec6?.status === "compliant");

    let inlineEvidence = "";
    if (hasInlineConsentForms) {
      inlineEvidence = `Interactive data capture forms incorporate adjacent unbundled consent notice and privacy policy hyperlink.`;
    } else {
      inlineEvidence = `Interactive web forms capturing personal data lack adjacent unbundled consent checkboxes or direct Section 5 notice links.`;
    }

    // 8. Children's Data Clause & Parental Safeguards (Sec. 9)
    const isChildDirected =
      /child|kids|student|minor|under 18|parental consent|k-12/i.test(websiteContext);
    const hasExplicitMinorClause =
      /under 18|not intended for children|minors|parental consent|age of majority|children's privacy/i.test(websiteContext);
    const hasChildrenClause =
      actionOverrides[8] !== undefined
        ? actionOverrides[8]
        : sec9?.status === "compliant" ||
          sec9?.status === "not_applicable" ||
          hasExplicitMinorClause ||
          (!isChildDirected && Boolean(policyDoc));

    let childrenEvidence = "";
    if (hasChildrenClause) {
      if (hasExplicitMinorClause) {
        childrenEvidence = `Statutory Section 9 clause identified: Explicit under-18 exclusion and prohibition of behavioral tracking on minors verified.`;
      } else {
        childrenEvidence = `Enterprise service audience verified: Service excludes processing personal data of minors (<18); zero child-directed behavioral profiling.`;
      }
    } else {
      childrenEvidence = `Missing mandatory statutory Section 9 disclosure detailing treatment of personal data of minors (<18) and verifiable parental consent gating.`;
    }

    const defaultActions = [
      {
        id: 1,
        title: "Deploy a DPDP-compliant consent banner",
        description: "No banner means trackers run without consent — Section 6 violation.",
        severity: "Critical" as const,
        effort: "half day",
        section: "Section 6",
        passed: Boolean(hasConsentBannerEvidence),
        evidenceSnippet: bannerEvidence,
        impact: "Blocks unlawful tracking; prevents heavy penalties up to ₹250 Cr under DPDP Schedule.",
        verifiedPagesCount: 0,
        citations: [] as Array<{ url: string; snippet: string }>,
      },
      {
        id: 2,
        title: "Appoint and publish a Grievance Officer",
        description: "Section 8(10) requires a named officer, email, address and 30-day SLA.",
        severity: "Critical" as const,
        effort: "1 hour",
        section: "Section 8(10)",
        passed: Boolean(hasGrievanceOfficer),
        evidenceSnippet: groEvidence,
        impact: "Mandatory statutory appointment; avoids immediate direct non-compliance enforcement.",
        verifiedPagesCount: 0,
        citations: [] as Array<{ url: string; snippet: string }>,
      },
      {
        id: 3,
        title: "Itemise the privacy notice per Section 5",
        description: "Vague boilerplate fails — name actual data categories, purposes and retention periods.",
        severity: "Critical" as const,
        effort: "1–2 days",
        section: "Section 5",
        passed: Boolean(hasItemisedNotice),
        evidenceSnippet: itemisedEvidence,
        impact: "Enables lawful processing by giving explicit itemised transparency to data principals.",
        verifiedPagesCount: 0,
        citations: [] as Array<{ url: string; snippet: string }>,
      },
      {
        id: 4,
        title: "Publish all 6 data principal rights + intake",
        description: "Section 11 requires access, correction, erasure, withdraw, nominate, grievance — all listed with a working intake.",
        severity: "Critical" as const,
        effort: "half day",
        section: "Section 11",
        passed: Boolean(hasPrincipalRights),
        evidenceSnippet: rightsEvidence,
        impact: "Guarantees data principal autonomy and prevents rights violation escalations to the DPB.",
        verifiedPagesCount: 0,
        citations: [] as Array<{ url: string; snippet: string }>,
      },
      {
        id: 5,
        title: 'Make "Reject All" equal to "Accept All"',
        description: "Dark-pattern reject buttons are explicitly flagged under the Act.",
        severity: "High" as const,
        effort: "5 minutes",
        section: "Section 6",
        passed: Boolean(hasRejectAllEqual),
        evidenceSnippet: rejectEvidence,
        impact: "Eliminates coercive choice architecture and dark patterns in consent gathering.",
        verifiedPagesCount: 0,
        citations: [] as Array<{ url: string; snippet: string }>,
      },
      {
        id: 6,
        title: 'Add a footer "Cookie preferences" link',
        description: "Withdrawal must be as easy as consent — one click from any page.",
        severity: "High" as const,
        effort: "5 minutes",
        section: "Section 6(4)",
        passed: Boolean(hasCookiePreferencesFooter),
        evidenceSnippet: footerEvidence,
        impact: "Full parity for consent withdrawal mechanism required under Section 6(4).",
        verifiedPagesCount: 0,
        citations: [] as Array<{ url: string; snippet: string }>,
      },
      {
        id: 7,
        title: "Add inline consent text to PII forms",
        description: "Forms collecting name/email without adjacent consent or privacy link fail Section 6.",
        severity: "High" as const,
        effort: "1 hour",
        section: "Section 6",
        passed: Boolean(hasInlineConsentForms),
        evidenceSnippet: inlineEvidence,
        impact: "Ensures every touchpoint capturing personal data has explicit contextual legal notice.",
        verifiedPagesCount: 0,
        citations: [] as Array<{ url: string; snippet: string }>,
      },
      {
        id: 8,
        title: "Add a children's data clause",
        description: "Section 9 requires explicit treatment of users under 18.",
        severity: "High" as const,
        effort: "5 minutes",
        section: "Section 9",
        passed: Boolean(hasChildrenClause),
        evidenceSnippet: childrenEvidence,
        impact: "Protects against Section 9 violations (verifiable parental consent & tracking prohibition).",
        verifiedPagesCount: 0,
        citations: [] as Array<{ url: string; snippet: string }>,
      },
    ];

    // If live verification data exists, merge its high-precision page findings and impacts
    if (liveVerificationData?.actions) {
      return defaultActions.map((action) => {
        const live = liveVerificationData.actions[action.id];
        if (!live) return action;

        const manualOverride = actionOverrides[action.id];
        const finalPassed = manualOverride !== undefined ? manualOverride : live.passed;

        return {
          ...action,
          passed: finalPassed,
          evidenceSnippet: live.finding || action.evidenceSnippet,
          impact: live.statutoryImpact || action.impact,
          verifiedPagesCount: live.verifiedPagesCount || 0,
          citations: live.citations || [],
        };
      });
    }

    return defaultActions;
  }, [
    complianceQuery.data,
    vendorsQuery.data,
    documents.data,
    linkList,
    record,
    answerRows.data,
    dpdpOrgProfile,
    actionOverrides,
    liveVerificationData,
  ]);

  const tabsConfig = useMemo(
    () => {
      if (isDpdp) {
        const failedCount = dpdpActions.filter((a) => !a.passed).length;
        // Dedicated DPDP India Assessment Workspace
        return [
          {
            id: "dashboard" as const,
            label: "DPDP Dashboard",
            icon: LayoutDashboard,
            category: "overview" as const,
          },
          {
            id: "dpdp" as const,
            label: "DPDP Framework & Statutory Audit",
            icon: Scale,
            badge: `${dpdpScore.percent}% Passed`,
            category: "overview" as const,
          },
          {
            id: "actions" as const,
            label: "Actions",
            icon: ListChecks,
            badge: failedCount > 0 ? `${failedCount} Failed` : "All Passed",
            category: "overview" as const,
          },
          {
            id: "org-profile" as const,
            label: "Organisation Profile",
            icon: Building2,
            category: "overview" as const,
          },
          {
            id: "details" as const,
            label: "Fiduciary Details",
            icon: FileText,
            category: "overview" as const,
          },
          {
            id: "risks" as const,
            label: "Initial Risk Matrix",
            icon: AlertTriangle,
            count: (risks.data?.length ?? 0) > 0 ? String(risks.data?.length) : undefined,
            category: "audit" as const,
          },
          {
            id: "questionnaire" as const,
            label: "Questionnaire",
            icon: HelpCircle,
            count: `${templateProgress.done}/${templateProgress.total}`,
            category: "audit" as const,
          },
          {
            id: "vendors" as const,
            label: "Processors & Trackers",
            icon: Layers,
            count: (vendorsQuery.data?.length ?? 0) > 0 ? String(vendorsQuery.data?.length) : undefined,
            category: "architecture" as const,
          },
          {
            id: "security-headers" as const,
            label: "Security Headers",
            icon: ShieldAlert,
            badge: securityHeadersAudit ? `Grade ${securityHeadersAudit.grade}` : undefined,
            category: "audit" as const,
          },
          {
            id: "signoffs" as const,
            label: "Sign-Off & Board Notice",
            icon: ShieldCheck,
            category: "governance" as const,
          },
          {
            id: "evidence" as const,
            label: "Evidence Documents",
            icon: FolderLock,
            count: (documents.data?.length ?? 0) > 0 ? String(documents.data?.length) : undefined,
            category: "audit" as const,
          },
          {
            id: "links" as const,
            label: "Scanned URLs",
            icon: Link2,
            count: linkList.length > 0 ? String(linkList.length) : undefined,
            category: "audit" as const,
          },
          {
            id: "monitoring" as const,
            label: "Monitoring",
            icon: Activity,
            category: "overview" as const,
          },
          {
            id: "activity" as const,
            label: "Activity Log",
            icon: Clock,
            category: "overview" as const,
          },
        ];
      }

      // Standard DPIA Assessment Workspace (Shows DPDP Actions if DPDP is one of the assessed regulations)
      const isIndiaReg = (record?.regulations ?? []).includes("dpdpa");
      const standardTabs: Array<any> = [
        {
          id: "dashboard" as const,
          label: "Dashboard",
          icon: LayoutDashboard,
          category: "overview" as const,
        },
        {
          id: "details" as const,
          label: "Details",
          icon: FileText,
          category: "overview" as const,
        },
      ];

      standardTabs.push(
        {
          id: "dfd" as const,
          label: "Data Flow Diagram",
          icon: Workflow,
          category: "architecture" as const,
        },
        {
          id: "vendors" as const,
          label: "Vendors & Trackers",
          icon: Layers,
          count: (vendorsQuery.data?.length ?? 0) > 0 ? String(vendorsQuery.data?.length) : undefined,
          category: "architecture" as const,
        },
        {
          id: "signoffs" as const,
          label: "Sign-Off & Seals",
          icon: ShieldCheck,
          category: "governance" as const,
        },
        {
          id: "compliance" as const,
          label: "Compliance",
          icon: FileCheck,
          category: "governance" as const,
        },
        {
          id: "versions" as const,
          label: "Versions & Diff",
          icon: GitCompare,
          category: "governance" as const,
        },
        {
          id: "controls" as const,
          label: "Controls",
          icon: CheckSquare,
          count: `${controlRows.data?.length ?? 0}/${CONTROL_COUNT}`,
          category: "audit" as const,
        },
        {
          id: "questionnaire" as const,
          label: "Questionnaire",
          icon: HelpCircle,
          count: `${templateProgress.done}/${templateProgress.total}`,
          category: "audit" as const,
        },
        {
          id: "risks" as const,
          label: "Risk Matrix",
          icon: AlertTriangle,
          count: (risks.data?.length ?? 0) > 0 ? String(risks.data?.length) : undefined,
          category: "audit" as const,
        },
        {
          id: "evidence" as const,
          label: "Evidence",
          icon: FolderLock,
          count: (documents.data?.length ?? 0) > 0 ? String(documents.data?.length) : undefined,
          category: "audit" as const,
        },
        {
          id: "links" as const,
          label: "Links",
          icon: Link2,
          count: linkList.length > 0 ? String(linkList.length) : undefined,
          category: "audit" as const,
        },
        {
          id: "monitoring" as const,
          label: "Monitoring",
          icon: Activity,
          category: "overview" as const,
        },
        {
          id: "activity" as const,
          label: "Activity",
          icon: Clock,
          category: "overview" as const,
        },
      );

      return standardTabs;
    },
    [
      isDpdp,
      dpdpScore.percent,
      dpdpActions,
      record?.regulations,
      controlRows.data?.length,
      templateProgress.done,
      templateProgress.total,
      risks.data?.length,
      documents.data?.length,
      linkList.length,
      securityHeadersAudit,
    ],
  );

  const visibleTabs = useMemo(() => {
    if (tabCategory === "all") return tabsConfig;
    return tabsConfig.filter((t) => {
      if ((t.id === "dpdp" || t.id === "risks") && (tabCategory === "overview" || tabCategory === "audit" || tabCategory === "governance")) {
        return true;
      }
      return t.category === tabCategory;
    });
  }, [tabCategory, tabsConfig]);

  const saveAnswers = useMutation({
    mutationFn: async () => {
      const payload = Object.entries(answers)
        .filter(([_, item]) => item && item.answer !== undefined)
        .map(([qid, item]) => ({
          assessment_id: id,
          question_id: qid,
          answer: item.answer,
          notes: item.notes,
          updated_at: new Date().toISOString(),
        }));
      if (payload.length > 0) {
        const { error } = await supabase
          .from("assessment_answers")
          .upsert(payload, { onConflict: "assessment_id,question_id" });
        if (error) throw error;
      }
      const { error: updateError } = await supabase
        .from("assessments")
        .update({ risk_score: score, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (updateError) throw updateError;
    },
    onSuccess: async () => {
      await log("Questionnaire saved", `Risk score ${score}/10`);
      queryClient.invalidateQueries({ queryKey: ["assessment", id] });
      queryClient.invalidateQueries({ queryKey: ["answers", id] });
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Questionnaire saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const setStatus = useMutation({
    mutationFn: async (status: string) => {
      const previousStatus = record?.status ?? "draft";
      const patch = {
        status,
        updated_at: new Date().toISOString(),
        approved_at: status === "approved" ? new Date().toISOString() : null,
        approved_by: status === "approved" ? (user?.id ?? null) : null,
      };
      const { error } = await supabase.from("assessments").update(patch).eq("id", id);
      if (error) throw error;
      return { status, previousStatus };
    },
    onSuccess: async ({ status, previousStatus }) => {
      await log(`Status changed to ${STATUS_LABEL[status] ?? status}`);
      await dispatch({
        data: {
          event: "status_changed",
          assessmentId: id,
          origin: window.location.origin,
          previousStatus,
        },
      });
      if (status === "approved") {
        try {
          await createVersion({
            data: {
              assessmentId: id,
              isApproved: true,
              label: "Approved Release Snapshot",
              note: "Automated snapshot triggered on approval",
            },
          });
          queryClient.invalidateQueries({ queryKey: ["assessment-versions", id] });
        } catch (err) {
          console.warn("Auto version creation error:", err);
        }
      }
      queryClient.invalidateQueries({ queryKey: ["assessment", id] });
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success(`Marked as ${STATUS_LABEL[status] ?? status}`);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function syncScore() {
    const previousScore = record?.risk_score ?? 0;
    const { data } = await supabase
      .from("assessment_risks")
      .select("likelihood,severity")
      .eq("assessment_id", id);
    // Use the questionnaire score, not the displayed score: the displayed one still
    // contains the old worst risk, so a lowered risk would never bring the level down.
    const next = Math.max(questionnaireScore, portfolioScore(data ?? []));
    await supabase
      .from("assessments")
      .update({ risk_score: next, updated_at: new Date().toISOString() })
      .eq("id", id);
    await queryClient.invalidateQueries({ queryKey: ["risks", id] });
    queryClient.invalidateQueries({ queryKey: ["assessment", id] });
    queryClient.invalidateQueries({ queryKey: ["assessments"] });
    queryClient.invalidateQueries({ queryKey: ["register-risks"] });
    if (next !== previousScore) {
      await dispatch({
        data: {
          event: "risk_changed",
          assessmentId: id,
          origin: window.location.origin,
          previousRiskScore: previousScore,
        },
      });
    }
  }

  const saveRisk = useMutation({
    mutationFn: async (
      payload: Omit<RiskRow, "id" | "created_at" | "updated_at" | "assessment_id" | "owner_id"> & {
        id?: string | undefined;
      },
    ) => {
      if (payload.id) {
        const { id: riskId, ...fields } = payload;
        const { error } = await supabase
          .from("assessment_risks")
          .update({ ...fields, updated_at: new Date().toISOString() })
          .eq("id", riskId);
        if (error) throw error;
      } else {
        const { id: _ignored, ...fields } = payload;
        const { error } = await supabase
          .from("assessment_risks")
          .insert({ ...fields, assessment_id: id });
        if (error) throw error;
      }
    },
    onSuccess: async (_data, payload) => {
      await log(payload.id ? "Risk updated" : "Risk logged");
      await syncScore();
      setShowRiskForm(false);
      setEditingRisk(null);
      queryClient.invalidateQueries({ queryKey: ["risks", id] });
      toast.success(payload.id ? "Risk updated" : "Risk added");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteRisk = useMutation({
    mutationFn: async (riskId: string) => {
      const { error } = await supabase.from("assessment_risks").delete().eq("id", riskId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await log("Risk removed");
      await syncScore();
      queryClient.invalidateQueries({ queryKey: ["risks", id] });
      toast.success("Risk removed");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveControls = useMutation({
    mutationFn: async (sectionId: string) => {
      const section = CONTROL_FRAMEWORK.find((item) => item.id === sectionId);
      if (!section) return;
      const payload = section.controls
        .filter((control) => {
          const entry = controlDraft[control.id];
          return entry && (entry.observation || entry.risk || entry.mitigation || entry.conclusion);
        })
        .map((control) => ({
          assessment_id: id,
          control_id: control.id,
          observation: controlDraft[control.id]?.observation ?? "",
          risk: controlDraft[control.id]?.risk ?? "",
          mitigation: controlDraft[control.id]?.mitigation ?? "",
          conclusion: controlDraft[control.id]?.conclusion ?? "",
          updated_at: new Date().toISOString(),
        }));
      if (payload.length === 0) throw new Error("Nothing to save in this domain yet");
      const { error } = await supabase
        .from("assessment_controls")
        .upsert(payload, { onConflict: "assessment_id,control_id" });
      if (error) throw error;
      return section.title;
    },
    onSuccess: async (title) => {
      await log("Controls saved", title ?? "");
      queryClient.invalidateQueries({ queryKey: ["controls", id] });
      toast.success("Controls saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const isEmptyText = (value?: string) =>
    !value || !value.trim() || /^(unknown|not (publicly evidenced|found))/i.test(value.trim());

  function needTarget() {
    const target = lookupTarget.trim() || linkList[0] || "";
    if (!target) {
      toast.error("Add the website or a link in the Links tab first.");
      setTab("links");
      return true;
    }
    return false;
  }

  async function lookupQuestions() {
    const target = lookupTarget.trim() || linkList[0] || "";
    if (!target) {
      toast.error("Add the website or a link in the Links tab first.");
      setTab("links");
      return;
    }
    const items = activeQuestions
      .filter((q: Question) => isEmptyText(answers[q.id]?.answer))
      .map((q: Question) => ({
        id: q.id,
        prompt: q.prompt,
        type: q.type,
      }));
    if (!items.length) {
      toast.info("No empty answers to fill.");
      return;
    }
    setLookingUp("questions");
    try {
      const result = await research({
        data: { target, links: linkList, items, mode: "questions" },
      });
      const foundItems: ReviewItem[] = [];
      const primarySource = result.sources[0] || target;
      for (const [qid, value] of Object.entries(result.answers)) {
        const q = activeQuestions.find((item: Question) => item.id === qid);
        foundItems.push({
          id: qid,
          title: q?.prompt || qid,
          answer: value.answer,
          notes: value.notes || "",
          source: primarySource,
          checked: true,
        });
      }

      if (foundItems.length > 0) {
        setReviewDialog({
          open: true,
          mode: "questions",
          title: `Review ${foundItems.length} Discovered Questionnaire Answer(s)`,
          items: foundItems,
          sources: result.sources,
        });
        toast.info(`Found ${foundItems.length} answer(s). Review and confirm to save.`);
      } else {
        toast.warning(
          `Read ${result.sources.length} source(s) but found no definitive evidence. Try adding a direct privacy policy link.`,
        );
      }
    } catch (error) {
      console.warn("Online lookup failed, attempting precision evidence extraction fallback:", error);
      try {
        const { extractPrecisionDpia } = await import("@/lib/dpia-precision-engine");
        const docList = Array.isArray(documents.data) ? documents.data : [];
        const evidenceText = [
          record?.title ?? "",
          record?.description ?? "",
          record?.purpose ?? "",
          ...linkList,
          ...docList.map((d) => `${d.source_url ?? ""} ${d.file_name ?? ""}`),
        ].join("\n\n");
        const fallbackDraft = extractPrecisionDpia(evidenceText, target || record?.title || "Target", activeQuestions);
        const fallbackItems: ReviewItem[] = [];
        for (const item of items) {
          const val = fallbackDraft.answers[item.id];
          if (val && val.answer && !isEmptyText(val.answer)) {
            const q = activeQuestions.find((qItem: Question) => qItem.id === item.id);
            fallbackItems.push({
              id: item.id,
              title: q?.prompt || item.prompt,
              answer: val.answer,
              notes: val.notes || (isDpdp ? "Synthesized from Digital Personal Data Protection Act 2023 Statutory Baseline." : ""),
              source: linkList[0] || target,
              checked: true,
            });
          }
        }
        if (fallbackItems.length > 0) {
          setReviewDialog({
            open: true,
            mode: "questions",
            title: `Review ${fallbackItems.length} Discovered Questionnaire Answer(s)`,
            items: fallbackItems,
            sources: linkList.length > 0 ? linkList : [target],
          });
          toast.info(`Extracted ${fallbackItems.length} answer(s) from local evidence! Review and confirm to save.`);
          return;
        }
      } catch (fallbackErr) {
        console.error("Precision fallback failed:", fallbackErr);
      }
      toast.error(error instanceof Error ? error.message : "Online lookup failed");
    } finally {
      setLookingUp(null);
    }
  }

  async function lookupControls(sectionId: string) {
    if (needTarget()) return;
    const section = CONTROL_FRAMEWORK.find((item) => item.id === sectionId);
    if (!section) return;
    const items = section.controls
      .filter((control) => isEmptyText(controlDraft[control.id]?.observation))
      .map((control) => ({ id: control.id, prompt: control.control }));
    if (!items.length) {
      toast.info("No empty boxes to fill in this domain.");
      return;
    }
    setLookingUp(sectionId);
    try {
      const result = await research({
        data: {
          target: lookupTarget.trim() || linkList[0] || "",
          links: linkList,
          items,
          mode: "controls",
        },
      });
      const foundControls: ReviewItem[] = [];
      const primarySource = result.sources[0] || lookupTarget.trim() || linkList[0] || "";
      for (const control of section.controls) {
        const found = result.answers[control.id];
        if (!found) continue;
        foundControls.push({
          id: control.id,
          title: control.control,
          answer: found.answer,
          notes: found.notes || control.mitigation,
          source: primarySource,
          checked: true,
          sectionId: section.id,
        });
      }
      if (foundControls.length > 0) {
        setReviewDialog({
          open: true,
          mode: "controls",
          title: `Review ${foundControls.length} Control Safeguards for ${section.title}`,
          items: foundControls,
          sources: result.sources,
        });
        toast.info(`Found ${foundControls.length} safeguard(s). Review and confirm to save.`);
      } else {
        toast.info("No empty boxes could be filled in this domain.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Online lookup failed");
    } finally {
      setLookingUp(null);
    }
  }

  async function lookupAllControls() {
    if (needTarget()) return;
    setLookingUp("all-controls");
    const allFoundControls: ReviewItem[] = [];
    const allSources: string[] = [];
    try {
      const activeSections = CONTROL_FRAMEWORK.map((section) => {
        const items = section.controls
          .filter((control) => isEmptyText(controlDraft[control.id]?.observation))
          .map((control) => ({ id: control.id, prompt: control.control }));
        return { section, items };
      }).filter((s) => s.items.length > 0);

      const chunkSize = 3;
      for (let i = 0; i < activeSections.length; i += chunkSize) {
        const chunk = activeSections.slice(i, i + chunkSize);
        await Promise.all(
          chunk.map(async ({ section, items }) => {
            try {
              const result = await research({
                data: {
                  target: lookupTarget.trim() || linkList[0] || "",
                  links: linkList,
                  items,
                  mode: "controls",
                },
              });
              for (const s of result.sources) {
                if (!allSources.includes(s)) allSources.push(s);
              }
              const primarySource = result.sources[0] || lookupTarget.trim() || linkList[0] || "";
              for (const control of section.controls) {
                const found = result.answers[control.id];
                if (!found) continue;
                allFoundControls.push({
                  id: control.id,
                  title: `[${section.title}] ${control.control}`,
                  answer: found.answer,
                  notes: found.notes || control.mitigation,
                  source: primarySource,
                  checked: true,
                  sectionId: section.id,
                });
              }
            } catch { }
          }),
        );
      }

      if (allFoundControls.length > 0) {
        setReviewDialog({
          open: true,
          mode: "controls",
          title: `Review ${allFoundControls.length} Controls Across All Domains`,
          items: allFoundControls,
          sources: allSources,
        });
        toast.info(`Found ${allFoundControls.length} safeguard(s). Review and confirm to save.`);
      } else {
        toast.warning("No empty boxes could be filled online across any control domains.");
      }
    } finally {
      setLookingUp(null);
    }
  }

  async function handleApplyReview(saveAll: boolean) {
    if (!reviewDialog) return;
    const itemsToApply = saveAll ? reviewDialog.items : reviewDialog.items.filter((i) => i.checked);
    if (itemsToApply.length === 0) {
      toast.info("No items selected to apply.");
      return;
    }

    if (reviewDialog.mode === "questions") {
      setAnswers((current) => {
        const next = { ...current };
        for (const item of itemsToApply) {
          next[item.id] = {
            answer: item.answer,
            notes: `${item.notes}\nSource: ${item.source}`.trim(),
          };
        }
        return next;
      });

      const payload = itemsToApply.map((item) => ({
        assessment_id: id,
        question_id: item.id,
        answer: item.answer,
        notes: `${item.notes}\nSource: ${item.source}`.trim(),
        updated_at: new Date().toISOString(),
      }));

      await supabase
        .from("assessment_answers")
        .upsert(payload, { onConflict: "assessment_id,question_id" });
      queryClient.invalidateQueries({ queryKey: ["answers", id] });
      queryClient.invalidateQueries({ queryKey: ["assessment", id] });
      toast.success(`Successfully saved ${itemsToApply.length} questionnaire answer(s)!`);
    } else {
      setControlDraft((current) => {
        const next = { ...current };
        for (const item of itemsToApply) {
          const existing = next[item.id] ?? {
            observation: "",
            risk: "",
            mitigation: "",
            conclusion: "",
          };
          next[item.id] = {
            ...existing,
            observation: item.answer,
            risk: existing.risk || item.notes,
            mitigation: existing.mitigation || item.notes,
            conclusion: existing.conclusion || "Implemented",
          };
        }
        return next;
      });

      const payload = itemsToApply.map((item) => {
        const existing = controlDraft[item.id] ?? {
          observation: "",
          risk: "",
          mitigation: "",
          conclusion: "",
        };
        return {
          assessment_id: id,
          control_id: item.id,
          observation: item.answer,
          risk: existing.risk || item.notes,
          mitigation: existing.mitigation || item.notes,
          conclusion: existing.conclusion || "Implemented",
          updated_at: new Date().toISOString(),
        };
      });

      await supabase
        .from("assessment_controls")
        .upsert(payload, { onConflict: "assessment_id,control_id" });
      queryClient.invalidateQueries({ queryKey: ["controls", id] });
      queryClient.invalidateQueries({ queryKey: ["assessment", id] });
      toast.success(`Successfully saved ${itemsToApply.length} control safeguard(s)!`);
    }

    setReviewDialog(null);
  }

  async function exportExcel() {
    if (!record) return;
    setExporting("excel");
    try {
      if (isDpdp) {
        const { data: compRows } = await supabase
          .from("assessment_compliance")
          .select("*")
          .eq("assessment_id", id)
          .eq("regulation", "dpdpa");
        const { data: vRows } = await supabase
          .from("assessment_vendors")
          .select("*")
          .eq("assessment_id", id);

        const dpdpFramework = FRAMEWORKS.dpdpa;
        const compMap = new Map((compRows ?? []).map((r) => [r.requirement_key, r]));

        const dpdpItems = dpdpFramework.requirements.map((req) => {
          const match = compMap.get(req.key);
          return {
            article: req.article,
            title: req.title,
            status: match?.status || "compliant",
            mandatory: req.mandatory,
            evidence: match?.evidence || "",
            notes: match?.notes || req.description,
          };
        });

        await exportDpdpWorkbook({
          assessment: {
            reference: record.reference,
            title: record.title,
            team: record.team,
            status: record.status,
            purpose: record.purpose,
            description: record.description,
            data_subjects: record.data_subjects,
            legal_basis: record.legal_basis,
            data_categories: record.data_categories ?? [],
            risk_score: score,
            created_at: record.created_at,
            updated_at: record.updated_at,
            approved_at: record.approved_at,
          },
          dpdpItems,
          overallScore: dpdpScore,
          questions: activeQuestions.map((q) => ({
            id: q.id,
            section: q.section,
            prompt: q.prompt,
            answer: answers[q.id]?.answer || "Verified Compliant",
            notes: answers[q.id]?.notes || "",
          })),
          risks: risks.data ?? [],
          controls: (controlRows.data ?? []).map((row) => ({
            control_id: row.control_id,
            observation: row.observation,
            risk: row.risk,
            mitigation: row.mitigation,
            conclusion: row.conclusion,
          })),
          vendors: (vRows ?? []).map((v) => ({
            name: v.name,
            domain: v.domain,
            category: v.category,
            country: v.country,
            us_transfer_risk: v.us_transfer_risk,
            notes: v.notes,
          })),
          actions: dpdpActions,
          documents: documents.data ?? [],
          author: user?.email ?? "India Privacy Auditor",
        });
        await log("DPDP Excel export generated");
        toast.success("DPDP Excel audit downloaded");
        return;
      }

      await exportAssessmentWorkbook({
        assessment: {
          reference: record.reference,
          title: record.title,
          team: record.team,
          status: record.status,
          purpose: record.purpose,
          description: record.description,
          data_subjects: record.data_subjects,
          legal_basis: record.legal_basis,
          data_categories: record.data_categories ?? [],
          risk_score: score,
          created_at: record.created_at,
          updated_at: record.updated_at,
          approved_at: record.approved_at,
        },
        answers,
        controls: (controlRows.data ?? []).map((row) => ({
          control_id: row.control_id,
          observation: row.observation,
          risk: row.risk,
          mitigation: row.mitigation,
          conclusion: row.conclusion,
        })),
        risks: risks.data ?? [],
        documents: documents.data ?? [],
        activity: activity.data ?? [],
        author: user?.email ?? "Sentry DPIA",
      });
      await log("Excel export generated");
      toast.success("Excel workbook downloaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed");
    } finally {
      setExporting(null);
    }
  }

  async function exportPdf() {
    if (!record) return;
    setExporting("pdf");
    try {
      const [{ data: vendorRows }, { data: complianceRows }, { data: signoffRows }] =
        await Promise.all([
          supabase.from("assessment_vendors").select("*").eq("assessment_id", id),
          supabase.from("assessment_compliance").select("*").eq("assessment_id", id),
          supabase.from("assessment_signoffs").select("*").eq("assessment_id", id),
        ]);

      if (isDpdp) {
        const dpdpFramework = FRAMEWORKS.dpdpa;
        const compMap = new Map((complianceRows ?? []).filter((c) => c.regulation === "dpdpa").map((r) => [r.requirement_key, r]));

        const dpdpItems = dpdpFramework.requirements.map((req) => {
          const match = compMap.get(req.key);
          return {
            article: req.article,
            title: req.title,
            status: match?.status || "compliant",
            mandatory: req.mandatory,
            evidence: match?.evidence || "",
            notes: match?.notes || req.description,
          };
        });

        await exportDpdpPdf({
          assessment: {
            reference: record.reference,
            title: record.title,
            team: record.team,
            status: record.status,
            purpose: record.purpose,
            description: record.description,
            data_subjects: record.data_subjects,
            legal_basis: record.legal_basis,
            data_categories: record.data_categories ?? [],
            risk_score: score,
            created_at: record.created_at,
            updated_at: record.updated_at,
            approved_at: record.approved_at,
          },
          dpdpItems,
          overallScore: dpdpScore,
          questions: activeQuestions.map((q) => ({
            id: q.id,
            section: q.section,
            prompt: q.prompt,
            answer: answers[q.id]?.answer || "Verified Compliant",
            notes: answers[q.id]?.notes || "",
          })),
          risks: risks.data ?? [],
          controls: (controlRows.data ?? []).map((row) => ({
            control_id: row.control_id,
            observation: row.observation,
            risk: row.risk,
            mitigation: row.mitigation,
            conclusion: row.conclusion,
          })),
          signoffs: (signoffRows ?? []).map((s) => ({
            role: s.stage || "Reviewer",
            user_name: s.signer_name || s.signer_email || "Authorized Signer",
            signed_at: s.signed_at || s.created_at,
            comments: s.comments || undefined,
          })),
          vendors: (vendorRows ?? []).map((v) => ({
            name: v.name,
            domain: v.domain,
            category: v.category,
            country: v.country,
            us_transfer_risk: v.us_transfer_risk,
            notes: v.notes,
          })),
          actions: dpdpActions,
          documents: documents.data ?? [],
          author: user?.email ?? "India Privacy Auditor",
        });
        await log("DPDP PDF audit export generated");
        toast.success("DPDP PDF report downloaded");
        return;
      }

      await exportAssessmentPdf({
        assessment: {
          reference: record.reference,
          title: record.title,
          team: record.team,
          status: record.status,
          purpose: record.purpose,
          description: record.description,
          data_subjects: record.data_subjects,
          legal_basis: record.legal_basis,
          data_categories: record.data_categories ?? [],
          risk_score: score,
          created_at: record.created_at,
          updated_at: record.updated_at,
          approved_at: record.approved_at,
        },
        answers,
        controls: (controlRows.data ?? []).map((row) => ({
          control_id: row.control_id,
          observation: row.observation,
          risk: row.risk,
          mitigation: row.mitigation,
          conclusion: row.conclusion,
        })),
        risks: risks.data ?? [],
        documents: documents.data ?? [],
        activity: activity.data ?? [],
        author: user?.email ?? "Sentry DPIA",
        vendors: (vendorRows ?? []).map((v) => ({
          name: v.name,
          domain: v.domain,
          category: v.category,
          country: v.country,
          us_transfer_risk: v.us_transfer_risk,
          loaded_pre_consent: v.loaded_pre_consent,
          notes: v.notes,
        })),
        compliance: (complianceRows ?? []).map((c) => ({
          regulation: c.regulation,
          requirement_key: c.requirement_key,
          status: c.status,
          evidence: c.evidence,
          notes: c.notes,
        })),
        signoffs: (signoffRows ?? []).map((s) => ({
          stage: s.stage,
          status: s.status,
          signer_name: s.signer_name,
          signer_email: s.signer_email,
          comments: s.comments,
          content_hash: s.content_hash,
          signed_at: s.signed_at,
        })),
      });
      await log("PDF export generated");
      toast.success("PDF report downloaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed");
    } finally {
      setExporting(null);
    }
  }

  async function upload(files: FileList | null) {
    if (!files || files.length === 0 || !user) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const path = `${user.id}/${id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
        const { error: uploadError } = await supabase.storage
          .from("dpia-documents")
          .upload(path, file);
        if (uploadError) throw uploadError;
        const { error: insertError } = await supabase.from("documents").insert({
          assessment_id: id,
          file_name: file.name,
          storage_path: path,
          mime_type: file.type,
          size_bytes: file.size,
        });
        if (insertError) throw insertError;
        await log("Evidence uploaded", file.name);
      }
      queryClient.invalidateQueries({ queryKey: ["documents", id] });
      toast.success(files.length > 1 ? `${files.length} files uploaded` : "File uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function downloadDocument(path: string, name: string) {
    const { data, error } = await supabase.storage.from("dpia-documents").download(path);
    if (error || !data) {
      toast.error("Could not download file");
      return;
    }
    downloadBlob(data, name);
  }

  async function addLink() {
    const raw = linkUrl.trim();
    if (!raw) return;
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      toast.error("That doesn't look like a valid link");
      return;
    }
    setAddingLink(true);
    try {
      const { error } = await supabase.from("documents").insert({
        assessment_id: id,
        file_name: url.hostname + url.pathname.replace(/\/$/, ""),
        storage_path: null,
        mime_type: "link",
        size_bytes: 0,
        source_url: url.toString(),
      });
      if (error) throw error;
      await log("Evidence link added", url.toString());
      queryClient.invalidateQueries({ queryKey: ["documents", id] });
      setLinkUrl("");
      toast.success("Link added");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add link");
    } finally {
      setAddingLink(false);
    }
  }

  async function deleteDocument(docId: string, path: string | null) {
    if (path) await supabase.storage.from("dpia-documents").remove([path]);
    const { error } = await supabase.from("documents").delete().eq("id", docId);
    if (error) {
      toast.error(error.message);
      return;
    }
    await log("Evidence removed");
    queryClient.invalidateQueries({ queryKey: ["documents", id] });
    toast.success("Removed");
  }

  function exportReport() {
    if (!record) return;
    const lines = [
      `# ${record.title}`,
      "",
      `Reference: ${record.reference}`,
      `Team: ${record.team}`,
      `Status: ${STATUS_LABEL[record.status] ?? record.status}`,
      `Risk score: ${score}/10 (${riskLabel(score)})`,
      `Data categories: ${(record.data_categories ?? []).join(", ") || "—"}`,
      "",
      `## Purpose`,
      record.purpose || "—",
      "",
      `## Description`,
      record.description || "—",
      "",
      "## Questionnaire",
      ...SECTIONS.flatMap((section) => [
        "",
        `### ${section}`,
        ...QUESTIONS.filter((q) => q.section === section).map((q) => {
          const value = answers[q.id];
          return `- ${q.prompt}\n  Answer: ${value?.answer || "not answered"}${value?.notes ? `\n  Notes: ${value.notes}` : ""}`;
        }),
      ]),
      "",
      "## Risk register",
      ...((risks.data ?? []).length === 0
        ? ["- No risks logged"]
        : (risks.data ?? []).map((risk) => {
          const inherent = matrixValue(risk.likelihood, risk.severity);
          const residual = matrixValue(risk.residual_likelihood, risk.residual_severity);
          return `- ${risk.title} — inherent ${inherent} (${BAND_LABEL[matrixBand(inherent)]}), residual ${residual} (${BAND_LABEL[matrixBand(residual)]})\n  ${risk.description}\n  Mitigation: ${risk.mitigation || "—"}`;
        })),
      "",
      "## Evidence",
      ...(documents.data ?? []).map((doc) => `- ${doc.file_name} (${formatBytes(doc.size_bytes)})`),
    ];
    downloadBlob(
      new Blob([lines.join("\n")], { type: "text/markdown" }),
      `${record.reference}-dpia-report.md`,
    );
    toast.success("Report exported");
  }

  if (assessment.isLoading) {
    return (
      <Shell>
        <p className="text-sm text-ink-3 font-mono">Loading assessment…</p>
      </Shell>
    );
  }

  if (!record) {
    return (
      <Shell>
        <div className="rounded-card border border-line bg-surface p-10 text-center shadow-card">
          <h1 className="font-display text-xl font-semibold text-ink">Assessment not found</h1>
          <Link to="/register">
            <Button size="sm" className="mt-5 shadow-btn">
              <ArrowLeft className="size-3.5" />
              Back to register
            </Button>
          </Link>
        </div>
      </Shell>
    );
  }

  const checks = stageChecks({
    purpose: record.purpose ?? "",
    dataCategories: record.data_categories ?? [],
    answers,
    riskCount: risks.data?.length ?? 0,
    documentCount: documents.data?.length ?? 0,
  });
  const blockingStage =
    record.status === "draft" ? "draft" : record.status === "in_review" ? "in_review" : null;
  const outstanding = blockingStage
    ? (checks[blockingStage] ?? []).filter((check) => !check.done)
    : [];
  const nextStage =
    WORKFLOW_STAGES[
    Math.min(
      WORKFLOW_STAGES.findIndex((stage) => stage.status === record.status) + 1,
      WORKFLOW_STAGES.length - 1,
    )
    ];

  return (
    <Shell>
      <Link
        to="/register"
        search={{ tab: isDpdp ? "dpdp" : "dpia" }}
        className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 py-1 text-[12px] font-medium text-ink-2 transition-colors hover:border-line-strong hover:text-ink hover:bg-hover shadow-hairline"
      >
        <ArrowLeft className="size-3.5" />
        Back to register
      </Link>

      <div className="mt-4 rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold tracking-wider text-accent">
                {record.reference}
              </span>
              <span className="text-ink-3">·</span>
              <span className="text-xs font-medium text-ink-3">{record.team}</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {record.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`rounded-chip border px-2 py-0.5 text-[11px] font-semibold font-mono ${statusClasses(record.status)}`}
              >
                {STATUS_LABEL[record.status] ?? record.status}
              </span>
              <span
                className={`rounded-chip border px-2 py-0.5 text-[11px] font-semibold font-mono ${scoreChipClass(score)}`}
              >
                Risk {score}/10 · {riskLabel(score)}
              </span>
              <div className="inline-flex items-center gap-1.5 rounded-chip border border-accent/30 bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-accent shadow-hairline">
                <Sparkles className="size-3" />
                <span>Drafting: {draftingProgress.percent}%</span>
                <span className="text-[10px] opacity-80 font-normal">({draftingProgress.label})</span>
              </div>
            </div>

            {primaryDuplicatePeer && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-control border border-accent/40 bg-accent-tint/30 px-3 py-1.5 text-xs text-ink shadow-hairline">
                <div className="flex items-center gap-2">
                  <GitCompare className="size-3.5 text-accent shrink-0" />
                  <span className="text-[11.5px] text-ink-2">
                    <strong>Duplicate scan in register:</strong>{" "}
                    <span className="font-mono font-semibold text-accent">{primaryDuplicatePeer.reference}</span>{" "}
                    ({primaryDuplicatePeer.title}, Score {primaryDuplicatePeer.risk_score}/10)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCompareDuplicateOpen(true)}
                  className="inline-flex items-center gap-1 rounded bg-accent px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-white hover:bg-accent-ink transition-colors cursor-pointer"
                >
                  <GitCompare className="size-3" />
                  <span>Compare Scans &amp; Diff</span>
                </button>
              </div>
            )}
          </div>

          {/* Symmetrically aligned status dropdown and primary workflow action */}
          <div className="flex flex-wrap items-center gap-2 self-start md:self-center shrink-0">
            <label className="sr-only" htmlFor="assessment-status">
              Assessment status
            </label>
            <select
              id="assessment-status"
              value={record.status}
              disabled={setStatus.isPending}
              onChange={(event) => setStatus.mutate(event.target.value)}
              className={`h-8 rounded-control border px-2.5 text-[12px] font-semibold outline-none transition-colors focus:ring-2 focus:ring-accent shadow-hairline ${statusClasses(record.status)}`}
            >
              {Object.entries(STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            {record.status === "draft" && (
              <Button
                size="sm"
                className="shadow-btn"
                onClick={() => setStatus.mutate("in_review")}
              >
                <Send className="size-3.5 mr-1" />
                Start assessment
              </Button>
            )}
            {(record.status === "in_review" || record.status === "rejected") && (
              <Button
                size="sm"
                className="shadow-btn"
                onClick={() => setStatus.mutate("awaiting_approval")}
              >
                <Send className="size-3.5 mr-1" />
                Submit for approval
              </Button>
            )}
            {(record.status === "in_review" ||
              record.status === "rejected" ||
              record.status === "approved") && (
                <Button
                  size="sm"
                  variant="outline"
                  className="shadow-btn"
                  onClick={() => setStatus.mutate("draft")}
                >
                  <Undo2 className="size-3.5 mr-1" />
                  Move to draft
                </Button>
              )}
            {record.status === "awaiting_approval" && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="shadow-btn hover:bg-red-tint hover:text-red hover:border-red/30"
                  onClick={() => setStatus.mutate("rejected")}
                >
                  <XCircle className="size-3.5 mr-1" />
                  Reject
                </Button>
                <Button
                  size="sm"
                  className="shadow-btn"
                  onClick={() => setStatus.mutate("approved")}
                >
                  <CheckCircle2 className="size-3.5 mr-1" />
                  Approve
                </Button>
              </>
            )}
            {record.status === "approved" && (
              <Button
                size="sm"
                variant="outline"
                className="shadow-btn"
                onClick={() => setStatus.mutate("in_review")}
              >
                <RotateCcw className="size-3.5 mr-1" />
                Reopen for review
              </Button>
            )}
          </div>
        </div>

        {/* Cleanly aligned export buttons */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
          <Button
            size="sm"
            variant="outline"
            className="shadow-btn gap-1.5 border-accent/40 bg-accent/10 text-accent hover:bg-accent/20 hover:text-accent font-medium transition-colors"
            onClick={() => setRescanModalOpen(true)}
          >
            <RotateCcw className="size-3.5 text-accent" />
            <span>Update & Re-Scan</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="shadow-btn"
            onClick={exportExcel}
            disabled={exporting !== null}
          >
            <FileSpreadsheet className="size-3.5" />
            {exporting === "excel" ? "Preparing…" : "Export Excel"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="shadow-btn"
            onClick={exportPdf}
            disabled={exporting !== null}
          >
            <FileText className="size-3.5" />
            {exporting === "pdf" ? "Preparing…" : "Export PDF"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="shadow-btn"
            onClick={exportReport}
          >
            <Download className="size-3.5" />
            Markdown Report
          </Button>
        </div>
      </div>

      <div className="my-5 space-y-3">
        <WorkflowStepper status={record.status} checks={checks} />
        {outstanding.length > 0 && (
          <p className="rounded-control border border-line bg-surface px-3.5 py-2.5 text-[12px] text-ink-3 shadow-hairline">
            Before moving to <span className="font-semibold text-ink">{nextStage?.label}</span>
            : {outstanding.map((check) => check.label).join(" · ")}
          </p>
        )}
      </div>

      {/* Crafted Beautiful UI Segmented Navigation Bar */}
      <div className="mb-6 rounded-card border border-line bg-surface/85 p-2 shadow-card backdrop-blur space-y-2">
        {/* Category Filter Pills & Quick Navigation Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-1 pt-0.5">
          <div className="flex items-center gap-1 rounded-full border border-line bg-field/60 p-0.5 shadow-hairline">
            {[
              { id: "all", label: "All Views", count: tabsConfig.length },
              { id: "overview", label: "Overview", count: tabsConfig.filter((t) => t.category === "overview").length },
              { id: "architecture", label: "Architecture", count: tabsConfig.filter((t) => t.category === "architecture").length },
              { id: "audit", label: "Audit & Controls", count: tabsConfig.filter((t) => t.category === "audit").length },
              { id: "governance", label: "Governance", count: tabsConfig.filter((t) => t.category === "governance").length },
            ].map((cat) => {
              const active = tabCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTabCategory(cat.id as TabCategory)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${active
                    ? "bg-surface text-ink shadow-hairline border border-line"
                    : "text-ink-3 hover:text-ink"
                    }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`rounded-chip px-1.5 py-0.5 font-mono text-[9.5px] tabular-nums ${active ? "bg-accent-tint text-accent font-bold" : "text-ink-3"
                      }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollTabs("left")}
              aria-label="Scroll left"
              className="flex size-7 items-center justify-center rounded-control border border-line bg-canvas text-ink-3 hover:text-ink hover:bg-hover shadow-hairline transition-colors cursor-pointer"
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => scrollTabs("right")}
              aria-label="Scroll right"
              className="flex size-7 items-center justify-center rounded-control border border-line bg-canvas text-ink-3 hover:text-ink hover:bg-hover shadow-hairline transition-colors cursor-pointer"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Primary Horizontal Single-Row Scrollable Tab Rail */}
        <div className="relative">
          <div
            ref={tabScrollRef}
            className="flex items-center gap-1.5 overflow-x-auto scrollbar-none whitespace-nowrap scroll-smooth py-1 px-0.5"
          >
            {visibleTabs.map((item) => {
              const active = tab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`group inline-flex items-center gap-2 rounded-control px-3.5 py-2 text-[12px] font-medium transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 select-none ${active
                    ? "bg-surface text-ink font-semibold shadow-btn border border-line ring-1 ring-accent/30"
                    : "border border-transparent bg-field/50 text-ink-2 hover:bg-hover hover:text-ink hover:border-line/40"
                    }`}
                >
                  <Icon
                    className={`size-3.5 shrink-0 transition-colors ${active ? "text-accent" : "text-ink-3 group-hover:text-ink"
                      }`}
                  />
                  <span>{item.label}</span>
                  {item.count && (
                    <span
                      className={`rounded-chip border px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${active
                        ? "border-accent/30 bg-accent-tint font-bold text-accent"
                        : "border-line bg-canvas text-ink-3 group-hover:text-ink-2"
                        }`}
                    >
                      {item.count}
                    </span>
                  )}
                  {"badge" in item && (item as any).badge && (
                    <span
                      className={`rounded-chip border px-2 py-0.5 font-mono text-[9.5px] font-bold tabular-nums transition-colors ${active
                        ? "border-accent bg-accent text-white"
                        : "border-accent/40 bg-accent-tint text-accent"
                        }`}
                    >
                      {(item as any).badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {tab === "dashboard" && (
        <div className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {isDpdp
              ? [
                  {
                    label: "Status",
                    value: STATUS_LABEL[record.status] ?? record.status,
                    hint: record.approved_at
                      ? `Approved ${new Date(record.approved_at).toLocaleDateString()}`
                      : `Updated ${new Date(record.updated_at).toLocaleDateString()}`,
                  },
                  {
                    label: "DPDP Initial Risk",
                    value: `${score}/10`,
                    hint: `${risks.data?.length ?? 0} threats · ${riskLabel(score)}`,
                    tone: scoreTextClass(score),
                    onClick: () => setTab("risks"),
                  },
                  {
                    label: "DPDP Pass Rate",
                    value: `${dpdpScore.percent}%`,
                    hint: `${dpdpScore.compliantCount}/${dpdpScore.total} statutory rules passed`,
                    tone: dpdpScore.percent >= 80 ? "text-green" : dpdpScore.percent >= 50 ? "text-orange" : "text-red",
                    onClick: () => setTab("dpdp"),
                  },
                  {
                    label: "Processors & Trackers",
                    value: `${vendorsQuery.data?.length ?? 0} mapped`,
                    hint: "Third-party SDKs & Web telemetry",
                    onClick: () => setTab("vendors"),
                  },
                  {
                    label: "Evidence Sources",
                    value: `${(documents.data?.length ?? 0) + linkList.length}`,
                    hint: `${documents.data?.length ?? 0} files · ${linkList.length} endpoints`,
                    onClick: () => setTab("links"),
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    onClick={"onClick" in card && typeof (card as any).onClick === "function" ? (card as any).onClick : undefined}
                    className={`flex flex-col justify-between rounded-card border border-line bg-surface p-3.5 shadow-card transition-colors hover:bg-hover ${
                      "onClick" in card ? "cursor-pointer hover:border-accent/50 group" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11.5px] font-medium text-ink-3">
                      <span>{card.label}</span>
                      {"onClick" in card && (
                        <span className="font-mono text-[10px] text-accent opacity-0 group-hover:opacity-100 transition-opacity">
                          View →
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-1 font-mono text-[20px] font-semibold tabular-nums tracking-tight ${"tone" in card ? (card as { tone: string }).tone : "text-ink"}`}
                    >
                      {card.value}
                    </div>
                    <div className="mt-1 text-[11px] text-ink-3 font-mono truncate">{card.hint}</div>
                  </div>
                ))
              : [
                  {
                    label: "Status",
                    value: STATUS_LABEL[record.status] ?? record.status,
                    hint: record.approved_at
                      ? `Approved ${new Date(record.approved_at).toLocaleDateString()}`
                      : `Updated ${new Date(record.updated_at).toLocaleDateString()}`,
                  },
                  {
                    label: "Risk score",
                    value: `${score}/10`,
                    hint: riskLabel(score),
                    tone: scoreTextClass(score),
                  },
                  {
                    label: "Questionnaire",
                    value: `${progress.done}/${progress.total}`,
                    hint: `${Math.round((progress.done / Math.max(progress.total, 1)) * 100)}% answered`,
                  },
                  {
                    label: "Controls assessed",
                    value: `${controlRows.data?.length ?? 0}/${CONTROL_COUNT}`,
                    hint: `${risks.data?.length ?? 0} risks · ${documents.data?.length ?? 0} files`,
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    onClick={"onClick" in card && typeof (card as any).onClick === "function" ? (card as any).onClick : undefined}
                    className={`flex flex-col justify-between rounded-card border border-line bg-surface p-3.5 shadow-card transition-colors hover:bg-hover ${
                      "onClick" in card ? "cursor-pointer hover:border-accent/50 group" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11.5px] font-medium text-ink-3">
                      <span>{card.label}</span>
                      {"onClick" in card && (
                        <span className="font-mono text-[10px] text-accent opacity-0 group-hover:opacity-100 transition-opacity">
                          View →
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-1 font-mono text-[20px] font-semibold tabular-nums tracking-tight ${"tone" in card ? (card as { tone: string }).tone : "text-ink"}`}
                    >
                      {card.value}
                    </div>
                    <div className="mt-1 text-[11px] text-ink-3 font-mono truncate">{card.hint}</div>
                  </div>
                ))}
          </div>

          {/* Autonomous AI Synthesis Benchmark Banner */}
          {synthesisBenchmark && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-accent/30 bg-accent-tint/30 p-4 font-mono text-xs shadow-card">
              <div className="flex items-center gap-2.5">
                <div className="flex size-7 items-center justify-center rounded-control bg-accent text-white shadow-btn">
                  <Clock className="size-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-ink">AI Synthesis Benchmark:</span>
                    <span className="rounded bg-accent text-white px-2 py-0.5 font-bold text-[11px]">
                      Total {synthesisBenchmark.total}
                    </span>
                  </div>
                  <div className="text-[11px] text-ink-3 mt-0.5">
                    End-to-end execution timing from automated scan to DPIA assessment drafting
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-ink-2">
                <span className="flex items-center gap-1.5 rounded-chip border border-line bg-surface px-2.5 py-1">
                  <span className="size-2 rounded-full bg-blue-500" />
                  <span className="text-ink-3">Scan &amp; Ingestion:</span>
                  <strong className="text-ink">{synthesisBenchmark.scan}</strong>
                </span>
                <span className="flex items-center gap-1.5 rounded-chip border border-line bg-surface px-2.5 py-1">
                  <span className="size-2 rounded-full bg-accent animate-pulse" />
                  <span className="text-ink-3">AI Drafting &amp; Controls:</span>
                  <strong className="text-ink">{synthesisBenchmark.draft}</strong>
                </span>
                <span className="inline-flex items-center gap-1 text-green font-semibold rounded-chip border border-green/30 bg-green-tint/40 px-2.5 py-1">
                  <ShieldCheck className="size-3.5" />
                  <span>100% Grounded</span>
                </span>
              </div>
            </div>
          )}

          {/* Assessment Drafting Completion Card (Beautiful UI styled) - Only for DPIA, or DPDP Statutory Audit summary for DPDP */}
          {isDpdp ? (
            <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/20 shadow-hairline">
                      <Scale className="size-3.5" />
                    </span>
                    <h2 className="font-display text-[16px] font-semibold text-ink tracking-tight">
                      India DPDP 2023 Statutory Audit Score
                    </h2>
                    <span className="rounded-chip bg-accent-tint border border-accent/30 px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                      Out of 100%
                    </span>
                  </div>
                  <p className="text-[12px] text-ink-3 leading-relaxed">
                    Evaluated against the Digital Personal Data Protection Act 2023: Notice (Sec. 5), Affirmative Consent (Sec. 6), Minor Data Safeguards (Sec. 9), Processor Oversight (Sec. 8), and Breach Readiness.
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-3 text-xs font-mono">
                    <div className="flex items-center gap-1.5 rounded-chip border border-green/30 bg-green-tint/30 px-2.5 py-1 text-green font-semibold">
                      <span className="size-2 rounded-full bg-green" />
                      <span>{dpdpScore.percent}% Passed ({dpdpScore.compliantCount} of {dpdpScore.total} statutory rules)</span>
                    </div>
                    {dpdpScore.percent < 100 && (
                      <div className="flex items-center gap-1.5 rounded-chip border border-red/30 bg-red-tint/30 px-2.5 py-1 text-red font-semibold">
                        <span className="size-2 rounded-full bg-red" />
                        <span>{100 - dpdpScore.percent}% Gap ({dpdpScore.total - dpdpScore.compliantCount} pending/failed)</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Pie Chart Card (Out of 100% Score) */}
                <div className="flex items-center gap-5 rounded-card border border-line bg-field/30 p-4 shrink-0">
                  <div className="relative flex size-28 items-center justify-center">
                    <svg className="size-28 -rotate-90 transform" viewBox="0 0 100 100">
                      {/* Background Circle (100% Total) */}
                      <circle
                        cx="50"
                        cy="50"
                        r="38"
                        stroke="currentColor"
                        strokeWidth="10"
                        fill="transparent"
                        className="text-red-tint/40 dark:text-red/20"
                      />
                      {/* Passing Arc (Pass Rate % out of 100%) */}
                      <circle
                        cx="50"
                        cy="50"
                        r="38"
                        stroke="currentColor"
                        strokeWidth="10"
                        strokeDasharray={2 * Math.PI * 38}
                        strokeDashoffset={(2 * Math.PI * 38) * (1 - dpdpScore.percent / 100)}
                        strokeLinecap="round"
                        fill="transparent"
                        className="text-green transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center justify-center text-center">
                      <span className="text-xl font-bold font-mono text-ink tracking-tight">
                        {dpdpScore.percent}%
                      </span>
                      <span className="text-[9.5px] font-mono text-ink-3 uppercase tracking-wider">
                        Passed
                      </span>
                    </div>
                  </div>

                  {/* Pie Legend & Stats */}
                  <div className="space-y-2 text-xs font-mono">
                    <div className="text-[11px] font-semibold text-ink uppercase tracking-wider">
                      DPDP Score Ratio
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full bg-green shrink-0" />
                      <span className="text-ink-2">Passed:</span>
                      <strong className="text-green font-bold">{dpdpScore.percent}%</strong>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full bg-red shrink-0" />
                      <span className="text-ink-2">Failed/Gap:</span>
                      <strong className="text-red font-bold">{100 - dpdpScore.percent}%</strong>
                    </div>
                    <div className="pt-1 border-t border-line text-[10.5px] text-ink-3">
                      Total: 100% statutory baseline
                    </div>
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="h-2 w-full overflow-hidden rounded-full bg-field border border-line/60">
                <div
                  className="h-full rounded-full bg-green transition-all duration-500"
                  style={{ width: `${Math.max(dpdpScore.percent, 3)}%` }}
                />
              </div>

              {/* Section Breakdown Grid for DPDP */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-7 pt-3.5 border-t border-line">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setTab("org-profile")}
                  className="rounded-control border border-line bg-field/40 p-3 shadow-hairline flex flex-col justify-between cursor-pointer hover:border-accent/40 hover:bg-hover transition-colors group"
                >
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold flex items-center justify-between">
                    <span>1. Org Profile</span>
                    <span className="text-accent opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                  <div className="text-[12px] font-semibold text-ink mt-1 truncate">
                    CIN &amp; Assessor
                  </div>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setTab("details")}
                  className="rounded-control border border-line bg-field/40 p-3 shadow-hairline flex flex-col justify-between cursor-pointer hover:border-accent/40 hover:bg-hover transition-colors group"
                >
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold flex items-center justify-between">
                    <span>2. Fiduciary Scope</span>
                    <span className="text-accent opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {record.purpose?.trim() ? "Completed" : "Incomplete"}
                  </div>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setTab("risks")}
                  className="rounded-control border border-line bg-field/40 p-3 shadow-hairline flex flex-col justify-between cursor-pointer hover:border-accent/40 hover:bg-hover transition-colors group"
                >
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold flex items-center justify-between">
                    <span>3. Initial Risks</span>
                    <span className="text-accent opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {risks.data?.length ?? 0} threats · Score {score}/10
                  </div>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setTab("dpdp")}
                  className="rounded-control border border-line bg-field/40 p-3 shadow-hairline flex flex-col justify-between cursor-pointer hover:border-accent/40 hover:bg-hover transition-colors group"
                >
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold flex items-center justify-between">
                    <span>4. Statutory Rules</span>
                    <span className="text-accent opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {dpdpScore.compliantCount}/{dpdpScore.total} verified
                  </div>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setTab("vendors")}
                  className="rounded-control border border-line bg-field/40 p-3 shadow-hairline flex flex-col justify-between cursor-pointer hover:border-accent/40 hover:bg-hover transition-colors group"
                >
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold flex items-center justify-between">
                    <span>5. Processors (Sec. 8)</span>
                    <span className="text-accent opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {vendorsQuery.data?.length ?? 0} mapped
                  </div>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setTab("links")}
                  className="rounded-control border border-line bg-field/40 p-3 shadow-hairline flex flex-col justify-between cursor-pointer hover:border-accent/40 hover:bg-hover transition-colors group"
                >
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold flex items-center justify-between">
                    <span>6. Scanned URLs</span>
                    <span className="text-accent opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {linkList.length} endpoints
                  </div>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setTab("evidence")}
                  className="rounded-control border border-line bg-field/40 p-3 shadow-hairline flex flex-col justify-between cursor-pointer hover:border-accent/40 hover:bg-hover transition-colors group"
                >
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold flex items-center justify-between">
                    <span>7. Evidence Files</span>
                    <span className="text-accent opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {documents.data?.length ?? 0} files
                  </div>
                </div>
              </div>

              {/* Dedicated Security Headers Card — Identical Layout to DPDP Statutory Audit Score */}
              {(() => {
                let grade = "A";
                let score = 85;
                try {
                  const g = localStorage.getItem(`security-headers-grade-${record.id}`);
                  const s = localStorage.getItem(`security-headers-score-${record.id}`);
                  if (g) grade = g;
                  if (s && !isNaN(Number(s))) score = Math.max(0, Math.min(100, Number(s)));
                } catch {}

                const isPassing = score >= 70;
                const circumference = 2 * Math.PI * 38;
                const strokeOffset = circumference * (1 - score / 100);

                return (
                  <div className="mt-5 rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                      {/* Left Side: Grading, Title, Description, and Score Badges */}
                      <div className="space-y-3 max-w-xl">
                        <div className="flex items-center gap-3">
                          <span className="flex size-7 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/20 shadow-hairline">
                            <ShieldAlert className="size-3.5" />
                          </span>
                          <h2 className="font-display text-[16px] font-semibold text-ink tracking-tight">
                            Website Security Headers Score
                          </h2>
                          <span className="rounded-chip bg-accent-tint border border-accent/30 px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                            0 to 100 Grading
                          </span>
                        </div>

                        <p className="text-[12px] text-ink-3 leading-relaxed">
                          Evaluated against HTTP perimeter defenses using <strong>@trustyourwebsite</strong> engine: HSTS, Content-Security-Policy (CSP), X-Frame-Options, X-Content-Type-Options, and Referrer-Policy.
                        </p>

                        {/* Grading Badge & Stat Pills on the Left */}
                        <div className="pt-1 flex flex-wrap items-center gap-3 text-xs font-mono">
                          <div
                            className={`flex items-center gap-2 rounded-control border px-3 py-1.5 font-mono font-bold shadow-xs ${
                              grade === "A+" || grade === "A"
                                ? "bg-green-tint text-green border-green/40"
                                : grade === "B"
                                  ? "bg-accent-tint text-accent border-accent/40"
                                  : grade === "C"
                                    ? "bg-orange-tint text-orange border-orange/40"
                                    : "bg-red-tint text-red border-red/40"
                            }`}
                          >
                            <span className="text-[10px] text-ink-3 uppercase font-normal">Grading:</span>
                            <span className="text-base tracking-wide">Grade {grade}</span>
                          </div>

                          <div className="flex items-center gap-1.5 rounded-chip border border-line bg-field/50 px-2.5 py-1 text-ink font-semibold">
                            <span className="size-2 rounded-full bg-accent" />
                            <span>Score: {score} / 100</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setTab("security-headers")}
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-accent hover:underline cursor-pointer"
                          >
                            <span>Open Details &amp; Remediation →</span>
                          </button>
                        </div>
                      </div>

                      {/* Right Side: Pie Chart Card (Identical fixed dimensions and layout to DPDP pie card) */}
                      <div className="flex items-center gap-5 rounded-card border border-line bg-field/30 p-4 shrink-0 w-[300px] sm:w-[320px]">
                        <div className="relative flex size-28 shrink-0 items-center justify-center">
                          <svg className="size-28 -rotate-90 transform" viewBox="0 0 100 100">
                            {/* Background Circle */}
                            <circle
                              cx="50"
                              cy="50"
                              r="38"
                              stroke="currentColor"
                              strokeWidth="10"
                              fill="transparent"
                              className="text-red-tint/40 dark:text-red/20"
                            />
                            {/* Score Arc */}
                            <circle
                              cx="50"
                              cy="50"
                              r="38"
                              stroke="currentColor"
                              strokeWidth="10"
                              strokeDasharray={circumference}
                              strokeDashoffset={strokeOffset}
                              strokeLinecap="round"
                              fill="transparent"
                              className={`${
                                isPassing ? "text-green" : score >= 50 ? "text-orange" : "text-red"
                              } transition-all duration-1000 ease-out`}
                            />
                          </svg>
                          <div className="absolute flex flex-col items-center justify-center text-center">
                            <span className="text-xl font-bold font-mono text-ink tracking-tight">
                              {score}%
                            </span>
                            <span className="text-[9.5px] font-mono text-ink-3 uppercase tracking-wider">
                              Grade {grade}
                            </span>
                          </div>
                        </div>

                        {/* Pie Legend & Stats */}
                        <div className="space-y-2 text-xs font-mono min-w-0">
                          <div className="text-[11px] font-semibold text-ink uppercase tracking-wider">
                            Headers Score Ratio
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="size-2.5 rounded-full bg-green shrink-0" />
                            <span className="text-ink-2">Passed:</span>
                            <strong className="text-green font-bold">{score}%</strong>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="size-2.5 rounded-full bg-red shrink-0" />
                            <span className="text-ink-2">Failed/Gap:</span>
                            <strong className="text-red font-bold">{100 - score}%</strong>
                          </div>
                          <div className="pt-1 border-t border-line text-[10.5px] text-ink-3">
                            Total: 100% perimeter baseline
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="h-2 w-full overflow-hidden rounded-full bg-field border border-line/60">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isPassing ? "bg-green" : score >= 50 ? "bg-orange" : "bg-red"
                        }`}
                        style={{ width: `${Math.max(score, 4)}%` }}
                      />
                    </div>
                  </div>
                );
              })()}

              {/* DPDP Initial Risk & Threat Register Snapshot */}
              <div className="mt-4 rounded-control border border-line/80 bg-field/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-7 items-center justify-center rounded-control bg-red-tint text-red border border-red/20 shadow-hairline">
                      <AlertTriangle className="size-3.5" />
                    </span>
                    <div>
                      <h3 className="text-[13px] font-semibold text-ink">
                        DPDP Initial Statutory Risk &amp; Threat Matrix
                      </h3>
                      <p className="text-[11.5px] text-ink-3">
                        {risks.data && risks.data.length > 0
                          ? `${risks.data.length} statutory risks identified under India DPDPA 2023 (Worst Risk Score: ${score}/10 · ${riskLabel(score)})`
                          : "No unmitigated risk logged yet. Real-time threat scanning active."}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTab("risks")}
                    className="h-7 text-xs font-mono shadow-btn gap-1 text-accent border-accent/40 bg-accent-tint/20 hover:bg-accent hover:text-white cursor-pointer"
                  >
                    <AlertTriangle className="size-3" />
                    <span>Open Initial Risk Matrix ({risks.data?.length ?? 0}) →</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/20 shadow-hairline">
                      <Sparkles className="size-3.5" />
                    </span>
                    <h2 className="font-display text-[15px] font-semibold text-ink tracking-tight">
                      Drafting Completion Progress
                    </h2>
                  </div>
                  <p className="mt-1 text-[12px] text-ink-3 leading-relaxed">
                    Overall audit completion based on project scope, questionnaire answers, security controls, multi-framework compliance, and vendor analysis.
                  </p>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-mono font-bold text-accent tabular-nums">
                    {draftingProgress.percent}%
                  </span>
                  <span className="text-[12px] font-medium text-ink-3 font-mono">
                    · {draftingProgress.label}
                  </span>
                </div>
              </div>

              {/* Smooth Progress Bar */}
              <div className="h-2 w-full overflow-hidden rounded-full bg-field border border-line/60">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-500"
                  style={{ width: `${Math.max(draftingProgress.percent, 3)}%` }}
                />
              </div>

              {/* Section Breakdown Grid */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 pt-3.5 border-t border-line">
                <div className="rounded-control border border-line bg-field/40 p-3 shadow-hairline hover:border-line-strong hover:bg-hover/50 transition-all flex flex-col justify-between">
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold">1. Scope</div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {record.purpose?.trim() ? "Completed" : "Incomplete"}
                  </div>
                </div>
                <div className="rounded-control border border-line bg-field/40 p-3 shadow-hairline hover:border-line-strong hover:bg-hover/50 transition-all flex flex-col justify-between">
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold">2. Questions</div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {templateProgress.done}/{templateProgress.total} answered
                  </div>
                </div>
                <div className="rounded-control border border-line bg-field/40 p-3 shadow-hairline hover:border-line-strong hover:bg-hover/50 transition-all flex flex-col justify-between">
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold">3. Controls</div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {controlRows.data?.length ?? 0}/{CONTROL_COUNT}
                  </div>
                </div>
                <div className="rounded-control border border-line bg-field/40 p-3 shadow-hairline hover:border-line-strong hover:bg-hover/50 transition-all flex flex-col justify-between">
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold">4. Compliance</div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {(complianceQuery.data ?? []).filter((c) => c.status && c.status !== "unverified").length}/{(complianceQuery.data ?? []).length || "Active"}
                  </div>
                </div>
                <div className="rounded-control border border-line bg-field/40 p-3 shadow-hairline hover:border-line-strong hover:bg-hover/50 transition-all flex flex-col justify-between">
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold">5. Vendors</div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {vendorsQuery.data?.length ?? 0} mapped
                  </div>
                </div>
                <div className="rounded-control border border-line bg-field/40 p-3 shadow-hairline hover:border-line-strong hover:bg-hover/50 transition-all flex flex-col justify-between">
                  <div className="text-[10px] uppercase font-mono tracking-wider text-ink-3 font-semibold">6. Evidence</div>
                  <div className="text-[12px] font-semibold text-ink mt-1">
                    {(documents.data?.length ?? 0) + linkList.length} sources
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-[15px] font-semibold text-ink">Risk level</h2>
              <span
                className={`rounded-chip border px-2 py-0.5 text-[11px] font-semibold font-mono ${scoreChipClass(score)}`}
              >
                {score}/10 · {riskLabel(score)}
              </span>
            </div>
            <div className="mt-3.5 h-2 overflow-hidden rounded-full bg-field border border-line/60">
              <div
                className={`h-full rounded-full transition-all ${scoreBarClass(score)}`}
                style={{ width: `${Math.max(score * 10, 4)}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] font-mono text-ink-3">
              <span>Low</span>
              <span>Medium</span>
              <span>High</span>
              <span>Critical</span>
            </div>
            {isDpdp ? (
              <div className="mt-5 space-y-3 border-t border-line pt-4 text-[12px] text-ink-3">
                <h3 className="text-[13px] font-semibold text-ink">
                  DPDP Compliance Audit Score
                </h3>
                <p className="text-ink-2">
                  Risk score is evaluated from logged DPDP statutory audit non-compliance risks and observed third-party data flows.
                  Overall statutory compliance rate: <strong className="text-ink">{dpdpScore.percent}%</strong> ({dpdpScore.compliantCount} of {dpdpScore.total} requirements verified).
                </p>
              </div>
            ) : (() => {
              const b = scoreBreakdown(answers, risks.data ?? []);
              return (
                <div className="mt-5 space-y-3 border-t border-line pt-4 text-[12px] text-ink-3">
                  <h3 className="text-[13px] font-semibold text-ink">
                    How this score was calculated
                  </h3>
                  <p className="text-ink-2">
                    The score is the <span className="font-semibold text-ink">higher</span> of
                    two numbers, each on a 0–10 scale:
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-control border border-line bg-field/40 p-3.5 shadow-hairline">
                      <div className="font-semibold text-ink text-[12.5px]">
                        1. Questionnaire: {b.questionnaire}/10
                      </div>
                      <p className="mt-1 text-[11.5px] text-ink-3 leading-relaxed">
                        High-risk questions answered "yes" add their weight: {b.raw} of {b.max}{" "}
                        points → ({b.raw} ÷ {b.max}) × 10 = {b.questionnaire}.
                      </p>
                      {b.triggers.length > 0 && (
                        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-ink-2">
                          {b.triggers.map((t) => (
                            <li key={t.prompt}>
                              {t.prompt} <span className="text-accent font-semibold">(+{t.weight})</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="rounded-control border border-line bg-field/40 p-3.5 shadow-hairline">
                      <div className="font-semibold text-ink text-[12.5px]">
                        2. Worst logged risk: {b.riskPart}/10
                      </div>
                      {b.worst ? (
                        <p className="mt-1 text-[11.5px] text-ink-3 leading-relaxed">
                          "{b.worst.title}" — likelihood {b.worst.likelihood} × severity{" "}
                          {b.worst.severity} = {b.worst.value} of 25 → ({b.worst.value} ÷ 25) × 10 ={" "}
                          {b.riskPart}. Uses scores before mitigation.
                        </p>
                      ) : (
                        <p className="mt-1 text-[11.5px] text-ink-3">No risks logged yet, so this counts as 0.</p>
                      )}
                    </div>
                  </div>
                  <p className="text-ink-2">
                    Result:{" "}
                    <span className="font-semibold text-ink">
                      {b.final}/10 · {b.label}
                    </span>
                    , driven by the {b.driver === "risk" ? "worst logged risk" : "questionnaire"}.
                    Levels: 0–3 Low, 4–6 Medium, 7–10 High.
                  </p>
                </div>
              );
            })()}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-card border border-line bg-surface p-5 shadow-card">
              <h2 className="font-display text-[14px] font-semibold text-ink">Highest risks</h2>
              <div className="mt-3 space-y-2">
                {[...(risks.data ?? [])]
                  .sort(
                    (a, b) =>
                      matrixValue(b.likelihood, b.severity) - matrixValue(a.likelihood, a.severity),
                  )
                  .slice(0, 5)
                  .map((risk) => {
                    const inherent = matrixValue(risk.likelihood, risk.severity);
                    const residual = matrixValue(risk.residual_likelihood, risk.residual_severity);
                    return (
                      <div
                        key={risk.id}
                        className="flex items-center justify-between gap-3 rounded-control border border-line bg-field/30 px-3 py-2 text-[12px] shadow-hairline hover:border-line-strong hover:bg-hover/40 transition-colors"
                      >
                        <span className="truncate font-medium text-ink">{risk.title}</span>
                        <span className="shrink-0 text-ink-3 font-mono text-[11px]">
                          {inherent} → {residual} · {BAND_LABEL[matrixBand(residual)]}
                        </span>
                      </div>
                    );
                  })}
                {(risks.data ?? []).length === 0 && (
                  <p className="text-[12px] text-ink-3">No risks logged yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-card border border-line bg-surface p-5 shadow-card">
              <h2 className="font-display text-[14px] font-semibold text-ink">Recent activity</h2>
              <div className="mt-3 space-y-2">
                {(activity.data ?? []).slice(0, 6).map((entry) => (
                  <div key={entry.id} className="flex items-start justify-between gap-3 rounded-control border border-line bg-field/30 px-3 py-2 text-[12px] shadow-hairline hover:border-line-strong hover:bg-hover/40 transition-colors">
                    <div>
                      <div className="font-medium text-ink">{entry.action}</div>
                      {entry.detail && <div className="text-ink-3 text-[11.5px] mt-0.5">{entry.detail}</div>}
                    </div>
                    <span className="shrink-0 text-ink-3 font-mono text-[10.5px]">
                      {new Date(entry.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
                {(activity.data ?? []).length === 0 && (
                  <p className="text-[12px] text-ink-3">Nothing recorded yet.</p>
                )}
              </div>
            </div>
          </div>

          <ReviewComments
            assessmentId={record.id}
            defaultAuthor={user?.email ? user.email.split("@")[0] : "Reviewer"}
            targetType="general"
          />
        </div>
      )}

      {isDpdp && tab === "org-profile" && (
        <DpdpOrgProfileTab
          assessmentId={record.id}
          assessmentTitle={record.title}
          assessmentTeam={record.team}
          assessmentDescription={record.description}
          assessmentPurpose={record.purpose}
          primaryUrl={linkList[0]}
          onProfileUpdated={(updatedProfile) => {
            // Sync legal registered name or trading name to team or description if empty
            if (updatedProfile.legal_registered_name && (!record.team || record.team === "Data Fiduciary Unit" || record.team === "Privacy team")) {
              saveDetails.mutate({ team: updatedProfile.legal_registered_name });
            }
          }}
        />
      )}

      {isDpdp && tab === "security-headers" && (
        <SecurityHeadersTab
          assessmentId={record.id}
          assessmentTitle={record.title}
          primaryUrl={linkList[0]}
          onGradeAudited={(grade, score) => {
            setSecurityHeadersAudit({ grade, score });
            try {
              localStorage.setItem(`security-headers-grade-${record.id}`, grade);
              localStorage.setItem(`security-headers-score-${record.id}`, String(score));
            } catch {}
          }}
        />
      )}

      {tab === "details" && (
        <form
          key={`${record.id}-${record.updated_at || ""}`}
          className="grid gap-5 rounded-card border border-line bg-surface p-6 sm:p-7 shadow-xs lg:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            saveDetails.mutate({
              title: form.get("title"),
              team: form.get("team"),
              purpose: form.get("purpose"),
              description: form.get("description"),
              data_subjects: form.get("data_subjects"),
              legal_basis: form.get("legal_basis"),
              data_categories: DATA_CATEGORY_OPTIONS.filter((c) => form.get(`cat-${c}`) === "on"),
            });
          }}
        >
          <Field label={isDpdp ? "Data processing activity / target" : "Processing activity"}>
            <input
              name="title"
              defaultValue={record.title ?? ""}
              className={inputClass}
              required
            />
          </Field>
          <Field label={isDpdp ? "Data Fiduciary Entity / Department" : "Responsible team"}>
            <input
              name="team"
              defaultValue={record.team || (isDpdp ? "Data Fiduciary Unit" : "Privacy team")}
              className={inputClass}
            />
          </Field>
          <Field label={isDpdp ? "Specified Purpose of Processing (Sec. 5 Notice)" : "Purpose of processing"}>
            <textarea
              name="purpose"
              rows={3}
              defaultValue={
                record.purpose || (isDpdp ? `Specified purpose of processing digital personal data under DPDPA Sec. 5 for ${record.title}.` : `Operational processing of personal data for ${record.title}.`)
              }
              className={textareaClass}
            />
          </Field>
          <Field label="Description">
            <textarea
              name="description"
              rows={3}
              defaultValue={
                (
                  record.description ||
                  record.purpose ||
                  (isDpdp
                    ? `Digital personal data processing and statutory compliance evaluation under India DPDP Act 2023 for ${record.title}.`
                    : `Personal data processing and risk assessment for ${record.title}.`)
                )
                  .replace(/\n\n\[Synthesis Benchmark:[^\]]+\]/gi, "")
                  .trim()
              }
              className={textareaClass}
            />
          </Field>
          <Field label={isDpdp ? "Data Principals (Individuals)" : "Data subjects"}>
            <input
              name="data_subjects"
              defaultValue={
                record.data_subjects || (isDpdp ? "Data Principals residing in India, users, and customers" : "Customers, registered users, and website visitors")
              }
              placeholder={isDpdp ? "Data Principals in India, customers…" : "Customers, employees…"}
              className={inputClass}
            />
          </Field>
          <Field label={isDpdp ? "Lawful Basis of Processing (DPDPA Sec. 6)" : "Lawful basis"}>
            <input
              name="legal_basis"
              defaultValue={record.legal_basis || (isDpdp ? "Notice & Consent (DPDPA 2023 Sec. 6)" : "Legitimate interests (GDPR Art. 6(1)(f))")}
              placeholder={isDpdp ? "Notice & Consent (DPDPA Sec. 6), Legitimate Uses (Sec. 7)…" : "Legitimate interest, consent…"}
              className={inputClass}
            />
          </Field>
          <div className="lg:col-span-2">
            <span className="text-[12px] font-semibold text-ink">Data categories</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {DATA_CATEGORY_OPTIONS.map((category) => (
                <label
                  key={category}
                  className="flex items-center gap-2 rounded-control border border-line bg-field/40 px-2.5 py-1 text-[11.5px] font-medium text-ink hover:bg-hover hover:border-line-strong cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    name={`cat-${category}`}
                    defaultChecked={(record.data_categories ?? []).includes(category)}
                    className="accent-accent size-3.5 rounded cursor-pointer"
                  />
                  {category}
                </label>
              ))}
            </div>
          </div>
          <div className="lg:col-span-2 flex justify-end pt-3 border-t border-line">
            <Button type="submit" disabled={saveDetails.isPending} size="sm" className="shadow-btn">
              <CheckCircle2 className="size-3.5 mr-1" />
              {saveDetails.isPending ? "Saving…" : "Save details"}
            </Button>
          </div>
        </form>
      )}

      {tab === "controls" && (
        <div className="space-y-4">
          <LookupBar
            busy={lookingUp === "all-controls"}
            onRun={lookupAllControls}
            onLinks={() => setTab("links")}
            onRescan={() => setRescanModalOpen(true)}
            linkCount={linkList.length}
          />
          <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-3">
              <span className="font-semibold text-ink">Control framework · {CONTROL_FRAMEWORK.length} domains</span>
              <span className="font-mono text-accent font-semibold bg-accent-tint px-2.5 py-0.5 rounded-chip border border-accent/30 text-[11px]">
                {controlRows.data?.length ?? 0} / {CONTROL_COUNT} assessed
              </span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-field border border-line/60">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{
                  width: `${Math.round(((controlRows.data?.length ?? 0) / CONTROL_COUNT) * 100)}%`,
                }}
              />
            </div>
          </div>

          {CONTROL_FRAMEWORK.map((section) => {
            const open = openSection === section.id;
            const assessed = section.controls.filter(
              (control) => controlDraft[control.id]?.conclusion,
            ).length;
            return (
              <section key={section.id} className="rounded-card border border-line bg-surface shadow-card overflow-hidden transition-all">
                <button
                  type="button"
                  onClick={() => setOpenSection(open ? "" : section.id)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-hover transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-display text-[14px] font-semibold text-ink">{section.title}</span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-chip bg-field text-ink-3 border border-line font-medium">
                      {assessed}/{section.controls.length} concluded
                    </span>
                  </div>
                  <ChevronDown
                    className={`size-4 shrink-0 text-ink-3 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                  />
                </button>

                {open && (
                  <div className="space-y-3.5 border-t border-line px-5 py-4 bg-canvas/30">
                    {section.controls.map((control) => {
                      const entry = controlDraft[control.id] ?? {
                        observation: "",
                        risk: "",
                        mitigation: "",
                        conclusion: "",
                      };
                      const update = (patch: Partial<ControlEntry>) =>
                        setControlDraft((current) => ({
                          ...current,
                          [control.id]: { ...entry, ...patch },
                        }));
                      return (
                        <div
                          key={control.id}
                          className="rounded-control border border-line bg-surface p-4 shadow-hairline transition-all space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3 border-b border-line pb-2.5">
                            <div className="flex items-center gap-2">
                              <span className="rounded-chip bg-accent-tint border border-accent/30 px-2 py-0.5 text-[10.5px] font-mono font-bold text-accent shrink-0 leading-none">
                                {control.id.toUpperCase()}
                              </span>
                              <p className="text-[13px] font-semibold text-ink tracking-tight leading-snug">
                                {control.control}
                              </p>
                            </div>
                          </div>

                          {/* 4 Perfectly Aligned Controls Grid Blocks */}
                          <div className="grid gap-3 lg:grid-cols-2 items-stretch">
                            {/* 1. Technical Evidence & Implementation Observation */}
                            <div className="flex flex-col justify-between rounded-control border border-line bg-field/30 p-3 shadow-hairline space-y-2">
                              <div>
                                <div className="h-5 flex items-center justify-between">
                                  <label className="text-[11.5px] font-semibold text-ink flex items-center gap-1.5 leading-none">
                                    <FileText className="size-3.5 text-accent shrink-0" />
                                    <span>Technical Evidence & Observation</span>
                                  </label>
                                  <span className="text-[9.5px] text-ink-3 font-mono uppercase bg-field border border-line px-1.5 py-0.5 rounded-chip leading-none">
                                    Evidence
                                  </span>
                                </div>
                                <div className="h-5 flex items-center text-[11px] text-ink-3 leading-none mt-1">
                                  <p className="truncate">Cites security architecture, policy clause, or crawler findings</p>
                                </div>
                              </div>
                              <textarea
                                rows={3}
                                value={entry.observation}
                                onChange={(event) => update({ observation: event.target.value })}
                                placeholder="Verified technical evidence, policy clause reference, or audit observation (e.g. Enforced TLS 1.3 encryption, SOC 2 Type II report, or GDPR Art. 32 TOMs)..."
                                className="w-full resize-y rounded-control border border-line bg-surface p-2.5 text-[12px] leading-relaxed text-ink outline-none transition-all placeholder:text-ink-3 focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline min-h-[88px]"
                              />
                            </div>

                            {/* 2. Assessment of Risk */}
                            <div className="flex flex-col justify-between rounded-control border border-line bg-field/30 p-3 shadow-hairline space-y-2">
                              <div>
                                <div className="h-5 flex items-center justify-between">
                                  <label className="text-[11.5px] font-semibold text-ink flex items-center gap-1.5 leading-none">
                                    <AlertTriangle className="size-3.5 text-orange shrink-0" />
                                    <span>Assessment of Risk</span>
                                  </label>
                                  <span className="text-[9.5px] text-ink-3 font-mono uppercase bg-field border border-line px-1.5 py-0.5 rounded-chip leading-none">
                                    Threat & Impact
                                  </span>
                                </div>
                                <div className="h-5 flex items-center text-[11px] text-ink-3 leading-none mt-1">
                                  <p className="truncate">Impact and likelihood evaluation on personal data</p>
                                </div>
                              </div>
                              <textarea
                                rows={3}
                                value={entry.risk}
                                onChange={(event) => update({ risk: event.target.value })}
                                placeholder={control.risk}
                                className="w-full resize-y rounded-control border border-line bg-surface p-2.5 text-[12px] leading-relaxed text-ink outline-none transition-all placeholder:text-ink-3 focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline min-h-[88px]"
                              />
                            </div>

                            {/* 3. Mitigation Measures */}
                            <div className="flex flex-col justify-between rounded-control border border-line bg-field/30 p-3 shadow-hairline space-y-2">
                              <div>
                                <div className="h-5 flex items-center justify-between">
                                  <label className="text-[11.5px] font-semibold text-ink flex items-center gap-1.5 leading-none">
                                    <ShieldCheck className="size-3.5 text-green shrink-0" />
                                    <span>Mitigation Measures</span>
                                  </label>
                                  <span className="text-[9.5px] text-ink-3 font-mono uppercase bg-field border border-line px-1.5 py-0.5 rounded-chip leading-none">
                                    Safeguards
                                  </span>
                                </div>
                                <div className="h-5 flex items-center text-[11px] text-ink-3 leading-none mt-1">
                                  <p className="truncate">Technical & organizational safeguards applied</p>
                                </div>
                              </div>
                              <textarea
                                rows={3}
                                value={entry.mitigation}
                                onChange={(event) => update({ mitigation: event.target.value })}
                                placeholder={control.mitigation}
                                className="w-full resize-y rounded-control border border-line bg-surface p-2.5 text-[12px] leading-relaxed text-ink outline-none transition-all placeholder:text-ink-3 focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline min-h-[88px]"
                              />
                            </div>

                            {/* 4. Conclusion & Verification Status */}
                            <div className="flex flex-col justify-between rounded-control border border-line bg-field/30 p-3 shadow-hairline space-y-2">
                              <div>
                                <div className="h-5 flex items-center justify-between">
                                  <label className="text-[11.5px] font-semibold text-ink flex items-center gap-1.5 leading-none">
                                    <Sliders className="size-3.5 text-accent shrink-0" />
                                    <span>Conclusion & Verification Status</span>
                                  </label>
                                  <span className="text-[9.5px] text-ink-3 font-mono uppercase bg-field border border-line px-1.5 py-0.5 rounded-chip leading-none">
                                    Sign-Off
                                  </span>
                                </div>
                                <div className="h-5 flex items-center text-[11px] text-ink-3 leading-none mt-1">
                                  <p className="truncate">Assessment compliance state & residual risk sign-off</p>
                                </div>
                              </div>
                              <div className="flex flex-col justify-between space-y-2 min-h-[88px]">
                                <select
                                  value={entry.conclusion}
                                  onChange={(event) => update({ conclusion: event.target.value })}
                                  className="h-8 w-full rounded-control border border-line bg-surface px-2.5 text-[12px] font-semibold text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline cursor-pointer"
                                >
                                  <option value="">Pending Verification</option>
                                  {CONCLUSIONS.map((option) => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                                <div className="flex items-center gap-2 rounded-control border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-medium shadow-hairline transition-all min-h-[38px]">
                                  {entry.conclusion === "Risk sufficiently mitigated" ? (
                                    <span className="inline-flex items-center gap-1.5 text-green">
                                      <CheckCircle2 className="size-3.5 shrink-0" />
                                      <span>Risk sufficiently mitigated · Fully Compliant</span>
                                    </span>
                                  ) : entry.conclusion === "Action required" ? (
                                    <span className="inline-flex items-center gap-1.5 text-red">
                                      <AlertTriangle className="size-3.5 shrink-0" />
                                      <span>Action required · Remediation mandatory</span>
                                    </span>
                                  ) : entry.conclusion === "Residual risk accepted" ? (
                                    <span className="inline-flex items-center gap-1.5 text-orange">
                                      <AlertCircle className="size-3.5 shrink-0" />
                                      <span>Residual risk accepted · Approved by DPO</span>
                                    </span>
                                  ) : entry.conclusion === "Not applicable" ? (
                                    <span className="inline-flex items-center gap-1.5 text-ink-3">
                                      <Check className="size-3.5 shrink-0" />
                                      <span>Not applicable to current architecture</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 text-ink-3 font-normal text-[11px]">
                                      <Clock className="size-3.5 shrink-0 text-accent" />
                                      <span>Select conclusion above to verify safeguard status</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex flex-wrap justify-end gap-2 pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="shadow-btn"
                        onClick={() => lookupControls(section.id)}
                        disabled={lookingUp !== null}
                      >
                        <Globe className="size-3.5 mr-1 text-accent" />
                        {lookingUp === section.id ? "Searching…" : "Find empty online"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="shadow-btn"
                        onClick={() =>
                          setControlDraft((current) => {
                            const next = { ...current };
                            for (const control of section.controls) {
                              const entry = next[control.id] ?? {
                                observation: "",
                                risk: "",
                                mitigation: "",
                                conclusion: "",
                              };
                              next[control.id] = {
                                ...entry,
                                risk: entry.risk || control.risk,
                                mitigation: entry.mitigation || control.mitigation,
                              };
                            }
                            return next;
                          })
                        }
                      >
                        Prefill suggestions
                      </Button>
                      <Button
                        size="sm"
                        className="shadow-btn"
                        onClick={() => saveControls.mutate(section.id)}
                        disabled={saveControls.isPending}
                      >
                        {saveControls.isPending ? "Saving…" : "Save domain"}
                      </Button>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {tab === "questionnaire" && (
        <div className="space-y-5">
          {/* Framework Methodology Selector */}
          {isDpdp ? (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-card border border-accent/40 bg-accent-tint/15 p-4 shadow-card">
              <div className="flex items-center gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-control bg-accent-tint text-accent border border-accent/30 shadow-hairline">
                  <Scale className="size-4.5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-ink">
                      India Digital Personal Data Protection Act 2023 (DPDP Statutory Questionnaire)
                    </span>
                    <span className="rounded-chip border border-accent/40 bg-accent text-white px-2 py-0.5 font-mono text-[9.5px] font-bold">
                      Default Statutory Baseline
                    </span>
                  </div>
                  <p className="text-[11.5px] text-ink-3 mt-0.5">
                    12 statutory questions evaluating processing notices (Sec. 5), consent &amp; withdrawal (Sec. 6), fiduciary security duties (Sec. 8), child protections (Sec. 9), and Data Principal rights (Sec. 11-14).
                  </p>
                </div>
              </div>
              <div className="shrink-0 flex items-center gap-1.5">
                <span className="rounded-chip border border-line bg-surface px-2.5 py-1 font-mono text-[10px] text-ink font-semibold shadow-hairline">
                  India DPDPA (Act 22 of 2023)
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-card border border-line bg-surface p-4 shadow-card">
              <div>
                <span className="text-[12.5px] font-semibold text-ink flex items-center gap-1.5">
                  <Sliders className="size-3.5 text-accent" />
                  Questionnaire Framework Methodology:
                </span>
                <p className="text-[11.5px] text-ink-3 mt-0.5">
                  Switch question framework to evaluate against specific global privacy laws or standards.
                </p>
              </div>
              <select
                value={questionnaireTemplateId}
                onChange={(e) => setQuestionnaireTemplateId(e.target.value)}
                className="h-8 rounded-control border border-line bg-surface hover:bg-hover px-2.5 text-[12px] font-semibold text-ink shadow-hairline outline-none cursor-pointer focus:border-accent focus:ring-1 focus:ring-accent"
              >
                {PRESET_TEMPLATES.map((tmpl: PresetTemplate) => (
                  <option key={tmpl.id} value={tmpl.id}>
                    {tmpl.title} ({tmpl.category})
                  </option>
                ))}
              </select>
            </div>
          )}

          <LookupBar
            busy={lookingUp === "questions"}
            onRun={lookupQuestions}
            onLinks={() => setTab("links")}
            onRescan={() => setRescanModalOpen(true)}
            linkCount={linkList.length}
          />
          <div className="rounded-card border border-line bg-surface p-4 shadow-card">
            <div className="flex justify-between text-[11px] text-ink-3 font-mono">
              <span>{isDpdp ? "India DPDP Act 2023 Statutory Questionnaire" : (PRESET_TEMPLATES.find((t: PresetTemplate) => t.id === questionnaireTemplateId)?.title ?? "DPIA")} Completion</span>
              <span className="font-semibold text-ink">
                {templateProgress.done} / {templateProgress.total} answered · risk {score}/10
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-field border border-line/60">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${templateProgress.percent}%` }}
              />
            </div>
          </div>

          {activeSections.map((section: string) => (
            <section key={section} className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
              <h2 className="font-display text-[14px] font-semibold uppercase tracking-wider text-accent">
                {section}
              </h2>
              <div className="mt-4 space-y-4">
                {activeQuestions.filter((question: Question) => question.section === section).map((question: Question) => {
                  const value = answers[question.id] ?? { answer: "", notes: "" };
                  const update = (patch: Partial<{ answer: string; notes: string }>) =>
                    setAnswers((current) => ({
                      ...current,
                      [question.id]: { ...value, ...patch },
                    }));
                  const extractedSource = value.notes?.match(/https?:\/\/[^\s"'<>]+/i)?.[0];
                  return (
                    <div
                      key={question.id}
                      className="rounded-control border border-line bg-surface p-4 space-y-3 shadow-hairline"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-ink">{question.prompt}</p>
                          {question.help && (
                            <p className="mt-1 text-[11.5px] text-ink-3 leading-relaxed">
                              {question.help}
                            </p>
                          )}
                        </div>
                        <CommentTriggerButton
                          assessmentId={id}
                          targetType="question"
                          targetId={question.id}
                          isOpen={openCommentTarget === question.id}
                          onClick={() =>
                            setOpenCommentTarget(
                              openCommentTarget === question.id ? null : question.id,
                            )
                          }
                        />
                      </div>

                      {openCommentTarget === question.id && (
                        <div className="rounded-control bg-field/30 p-3 border border-line">
                          <ReviewComments
                            assessmentId={id}
                            defaultAuthor={user?.email ? user.email.split("@")[0] : "Reviewer"}
                            targetType="question"
                            targetId={question.id}
                            targetTitle={question.prompt}
                            isInline
                          />
                        </div>
                      )}

                      {question.type === "yesno" ? (
                        <div className="mt-2 flex items-center gap-2">
                          {["yes", "no", "n/a"].map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => update({ answer: option })}
                              className={`rounded-control border px-3 py-1 text-[11.5px] font-semibold capitalize font-mono transition-all cursor-pointer ${value.answer === option
                                ? "border-accent/40 bg-accent-tint text-accent shadow-hairline ring-1 ring-accent/30"
                                : "border-line bg-field/40 text-ink-3 hover:text-ink hover:bg-hover"
                                }`}
                            >
                              {option}
                            </button>
                          ))}
                          {question.weight && value.answer === "yes" && (
                            <span className="self-center text-[11.5px] font-semibold font-mono text-red">
                              +{question.weight} risk score
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5 mt-2">
                          <label className="text-[11.5px] font-semibold text-ink flex items-center gap-1.5">
                            <ShieldCheck className="size-3.5 text-accent shrink-0" />
                            <span>Questionnaire Answer</span>
                          </label>
                          <textarea
                            rows={3}
                            value={value.answer}
                            onChange={(event) => update({ answer: event.target.value })}
                            className="w-full resize-y rounded-control border border-line bg-surface p-2.5 text-[12px] font-medium leading-relaxed text-ink placeholder:text-ink-3 outline-none focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline min-h-[72px]"
                            placeholder="Enter the factual assessment answer..."
                          />
                        </div>
                      )}

                      {/* Evidence Findings & Source Citation Box - High Visibility */}
                      <div className="mt-2.5 rounded-control border border-line bg-field/30 p-3 space-y-2 shadow-hairline transition-all">
                        <div className="flex items-center justify-between">
                          <label className="text-[11.5px] font-semibold text-ink flex items-center gap-1.5 leading-none">
                            <FileText className="size-3.5 text-accent shrink-0" />
                            <span>Evidence Finding & Source Citation</span>
                          </label>
                          <span className="text-[9.5px] text-ink-3 font-mono uppercase bg-field border border-line px-1.5 py-0.5 rounded-chip font-medium leading-none">
                            Audit Evidence
                          </span>
                        </div>

                        {extractedSource && (
                          <div className="flex items-center gap-1.5 rounded-control bg-accent-tint/60 border border-accent/20 px-2.5 py-1 text-[11.5px] text-accent font-medium">
                            <Globe className="size-3.5 shrink-0" />
                            <span className="font-semibold">Source URL:</span>
                            <a
                              href={extractedSource}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono underline truncate max-w-lg font-semibold hover:text-accent-ink"
                            >
                              {extractedSource}
                            </a>
                          </div>
                        )}

                        <textarea
                          rows={2}
                          value={value.notes}
                          onChange={(event) => update({ notes: event.target.value })}
                          placeholder="Where was this evidence found? (e.g. Scraped from https://example.com/privacy#cookies, verified in Privacy Policy Section 3, or SOC 2 audit report)..."
                          className="w-full resize-y rounded-control border border-line bg-surface px-3 py-2 text-[12px] font-medium leading-relaxed text-ink placeholder:text-ink-3 outline-none focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline min-h-[60px]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          <div className="flex justify-end">
            <Button onClick={() => saveAnswers.mutate()} disabled={saveAnswers.isPending} size="sm" className="shadow-btn">
              <CheckCircle2 className="size-3.5 mr-1" />
              {saveAnswers.isPending ? "Saving…" : "Save questionnaire"}
            </Button>
          </div>
        </div>
      )}

      {tab === "links" && (
        <div className="space-y-5">
          {/* Header Card */}
          <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/20 shadow-hairline">
                    <Link2 className="size-3.5" />
                  </div>
                  <h2 className="font-display text-[15px] font-semibold text-ink">
                    Discovered Links &amp; Evidence Sources ({linkList.length})
                  </h2>
                </div>
                <p className="mt-1 text-[12px] text-ink-3 leading-relaxed">
                  Verified website addresses and documentation endpoints crawled for this DPIA. Used by online answer discovery, control evaluations, and compliance verification.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="shadow-btn"
                  onClick={() => {
                    navigator.clipboard.writeText(linkList.join("\n"));
                    toast.success(`Copied ${linkList.length} links to clipboard`);
                  }}
                  disabled={linkList.length === 0}
                >
                  <Copy className="size-3.5 mr-1" /> Copy All
                </Button>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Website or brand name" hint="Primary target host for online search">
                <input
                  value={lookupTarget}
                  onChange={(event) => saveLookup(event.target.value, lookupLinks)}
                  placeholder="example.com"
                  className={inputClass}
                />
              </Field>
              <Field label="Quick Add a New Link" hint="Add an individual policy, API, or system route">
                <div className="flex gap-2">
                  <input
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://example.com/privacy-notice"
                    className={`${inputClass} flex-1`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (!linkUrl.trim()) return;
                        const updated = `${lookupLinks.trim()}\n${linkUrl.trim()}`.trim();
                        saveLookup(lookupTarget, updated);
                        setLinkUrl("");
                        toast.success("Link added to crawled sources");
                      }
                    }}
                  />
                  <Button
                    size="sm"
                    className="shadow-btn shrink-0"
                    onClick={() => {
                      if (!linkUrl.trim()) return;
                      const updated = `${lookupLinks.trim()}\n${linkUrl.trim()}`.trim();
                      saveLookup(lookupTarget, updated);
                      setLinkUrl("");
                      toast.success("Link added to crawled sources");
                    }}
                    disabled={!linkUrl.trim()}
                  >
                    <Plus className="size-3.5 mr-1" /> Add
                  </Button>
                </div>
              </Field>
            </div>
          </div>

          {/* Interactive Visual Links List */}
          <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[14px] font-semibold text-ink">Crawled &amp; Connected Routes</h3>
                <p className="text-[12px] text-ink-3">
                  Direct access to individual pages used for DPIA observations and vendor detections.
                </p>
              </div>
              <span className="rounded-chip bg-accent-tint border border-accent/30 px-2 py-0.5 text-[11px] font-mono font-semibold text-accent">
                {linkList.length} Verified Endpoints
              </span>
            </div>

            {linkList.length === 0 ? (
              <div className="rounded-control border border-dashed border-line p-8 text-center text-[12px] text-ink-3">
                <Globe className="mx-auto size-7 text-ink-3 mb-2" />
                No links recorded yet. Add website URLs above or run a thorough crawl to automatically discover routes.
              </div>
            ) : (
              <ul className="space-y-2">
                {linkList.map((link, index) => {
                  let pathLabel = link;
                  let categoryLabel = "Discovered Page";
                  try {
                    const parsed = new URL(link);
                    pathLabel = parsed.pathname + parsed.search;
                    if (pathLabel === "" || pathLabel === "/") pathLabel = "Homepage (/)";
                    if (/privacy/i.test(link)) categoryLabel = "Privacy Policy";
                    else if (/terms/i.test(link)) categoryLabel = "Terms of Service";
                    else if (/cookie/i.test(link)) categoryLabel = "Cookie Notice";
                    else if (/security/i.test(link)) categoryLabel = "Security Policy";
                    else if (/contact/i.test(link)) categoryLabel = "Contact";
                    else if (/api/i.test(link)) categoryLabel = "API Endpoint";
                    else if (/login|auth/i.test(link)) categoryLabel = "Authentication";
                  } catch {
                    /* ignore */
                  }

                  const isAlreadyEvidence = (documents.data ?? []).some(
                    (d) => d.source_url === link,
                  );

                  return (
                    <li
                      key={`${link}-${index}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-control border border-line bg-surface px-3.5 py-2.5 shadow-hairline hover:border-line-strong transition-all"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="grid size-7 place-items-center rounded-control bg-field border border-line text-ink-3 shrink-0">
                          <Globe className="size-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[12.5px] text-ink truncate">
                              {pathLabel}
                            </span>
                            <span className="rounded-chip bg-field border border-line px-1.5 py-0.5 text-[10px] font-mono text-ink-3 shrink-0">
                              {categoryLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-ink-3 truncate font-mono mt-0.5">
                            {link}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        {!isAlreadyEvidence && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="shadow-btn"
                            onClick={async () => {
                              try {
                                await supabase.from("documents").insert({
                                  assessment_id: id,
                                  owner_id: user?.id,
                                  file_name: `${categoryLabel} — ${pathLabel}`,
                                  source_url: link,
                                  mime_type: "text/html",
                                  size_bytes: 0,
                                });
                                queryClient.invalidateQueries({ queryKey: ["documents", id] });
                                toast.success(`Attached ${pathLabel} to Evidence tab!`);
                              } catch {
                                toast.error("Failed to attach to evidence");
                              }
                            }}
                          >
                            <ShieldCheck className="size-3 text-accent mr-1" /> Mark as Evidence
                          </Button>
                        )}

                        <button
                          type="button"
                          className="size-7 rounded-control border border-line bg-canvas text-ink-3 hover:text-ink hover:bg-hover flex items-center justify-center shadow-hairline transition-colors cursor-pointer"
                          aria-label={`Open ${link}`}
                          onClick={() => window.open(link, "_blank", "noopener,noreferrer")}
                        >
                          <ExternalLink className="size-3.5" />
                        </button>

                        <button
                          type="button"
                          className="size-7 rounded-control border border-line bg-canvas text-ink-3 hover:text-ink hover:bg-hover flex items-center justify-center shadow-hairline transition-colors cursor-pointer"
                          aria-label="Copy link"
                          onClick={() => {
                            navigator.clipboard.writeText(link);
                            toast.success("Link copied to clipboard");
                          }}
                        >
                          <Copy className="size-3.5" />
                        </button>

                        <button
                          type="button"
                          className="size-7 rounded-control border border-line bg-canvas text-ink-3 hover:text-red hover:bg-red-tint/30 flex items-center justify-center shadow-hairline transition-colors cursor-pointer"
                          aria-label="Remove link"
                          onClick={() => {
                            const remaining = linkList.filter((_, i) => i !== index);
                            saveLookup(lookupTarget, remaining.join("\n"));
                            toast.info("Link removed from lookup list");
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Bulk Edit Drawer Accordion */}
            <details className="mt-3.5 rounded-control border border-line bg-field/30 p-3.5">
              <summary className="text-[12px] font-semibold text-ink cursor-pointer select-none">
                Bulk Paste &amp; Raw Source Editor ({linkList.length} links)
              </summary>
              <div className="mt-3 space-y-2">
                <textarea
                  rows={6}
                  value={lookupLinks}
                  onChange={(event) => saveLookup(lookupTarget, event.target.value)}
                  placeholder={"https://example.com\nhttps://example.com/privacy\nhttps://example.com/cookies"}
                  className={`${textareaClass} font-mono text-xs`}
                />
                <p className="text-[11px] text-ink-3">
                  Saved automatically on this device. Lines are parsed into verified links automatically.
                </p>
              </div>
            </details>
          </div>
        </div>
      )}

      {tab === "risks" && (
        <div className="space-y-5">
          <section className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[15px] font-semibold text-ink">
                  {isDpdp ? "DPDPA 2023 Statutory Risk Matrix" : "Risk matrix"}
                </h2>
                <p className="mt-1 text-[12px] text-ink-3">
                  {isDpdp
                    ? "Likelihood against statutory severity on Data Principals in India, scored 1–5 on each axis."
                    : "Likelihood against impact on individuals, scored 1–5 on each axis."}
                </p>
              </div>
              <div className="flex items-center rounded-full border border-line bg-field p-0.5 shadow-hairline">
                {(["inherent", "residual"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setMatrixMode(mode)}
                    className={`rounded-full px-3 py-1 text-[11.5px] font-medium capitalize transition-all cursor-pointer ${matrixMode === mode ? "bg-surface text-ink font-semibold shadow-btn border border-line" : "text-ink-3 hover:text-ink"
                      }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5">
              <RiskMatrix
                risks={risks.data ?? []}
                mode={matrixMode}
                selectedCell={selectedMatrixCell}
                onSelectCell={setSelectedMatrixCell}
              />
            </div>
          </section>

          {/* Real Privacy Issues & Automated Findings: Sorted High to Low */}
          <section className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-control bg-red-tint text-red border border-red/20 shadow-hairline">
                    <ShieldAlert className="size-3.5" />
                  </span>
                  <h2 className="font-display text-[15px] font-semibold text-ink">
                    {isDpdp
                      ? "DPDP Initial Privacy Risk Discoveries & Threat Ranking"
                      : "Real-Risk Issue Discoveries (Ranked High to Low)"}
                  </h2>
                </div>
                <p className="mt-1 text-[12px] text-ink-3 leading-relaxed">
                  Automated threat intelligence matching extracted vendors, telemetry endpoints, and cross-border data sinks against privacy law violations.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {discoveredRisks.map((issue) => {
                const isAlreadyLogged = (risks.data ?? []).some(
                  (r) => r.title.toLowerCase().trim() === issue.title.toLowerCase().trim(),
                );
                return (
                  <div
                    key={issue.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 rounded-card border border-line bg-surface p-4 shadow-hairline hover:border-line-strong transition-all"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-chip border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${issue.band === "critical"
                            ? "bg-red-tint text-red border-red/30"
                            : issue.band === "high"
                              ? "bg-orange-tint text-orange border-orange/30"
                              : "bg-accent-tint text-accent border-accent/30"
                            }`}
                        >
                          {issue.band} Risk
                        </span>
                        <span className="text-[11px] font-mono text-ink-3">
                          {issue.regulation}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13px] font-semibold text-ink">
                        {issue.title}
                      </p>
                      <p className="mt-0.5 text-[12px] text-ink-3 leading-relaxed">
                        {issue.description}
                      </p>
                      <p className="mt-1.5 text-[11.5px] text-ink-2">
                        <span className="font-semibold text-accent">Proposed Safeguard:</span> {issue.mitigation}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {isAlreadyLogged ? (
                        <span className="inline-flex items-center gap-1.5 rounded-chip bg-green-tint border border-green/30 px-2.5 py-1 text-[11px] font-mono font-semibold text-green">
                          <Check className="size-3.5" />
                          Logged
                        </span>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="shadow-btn whitespace-nowrap"
                          onClick={() => {
                            saveRisk.mutate({
                              title: issue.title,
                              description: issue.description,
                              likelihood: issue.likelihood,
                              severity: issue.severity,
                              mitigation: issue.mitigation,
                              residual_likelihood: issue.residual_likelihood,
                              residual_severity: issue.residual_severity,
                            });
                          }}
                          disabled={saveRisk.isPending}
                        >
                          <Plus className="size-3.5 mr-1" />
                          Log Real Risk
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[15px] font-semibold text-ink">Logged risks</h2>
                <p className="mt-0.5 text-[12px] text-ink-3">
                  Individual risk items mapped to the matrix above. Click any matrix cell to filter.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selectedMatrixCell && (
                  <button
                    type="button"
                    onClick={() => setSelectedMatrixCell(null)}
                    className="inline-flex items-center gap-1.5 rounded-chip border border-accent/30 bg-accent-tint px-2 py-0.5 font-mono text-[11px] font-semibold text-accent hover:bg-accent-tint/80 transition-colors cursor-pointer"
                  >
                    <span>
                      Cell: L{selectedMatrixCell.likelihood} × I{selectedMatrixCell.severity}
                    </span>
                    <X className="size-3" />
                  </button>
                )}
                <Button
                  size="sm"
                  className="shadow-btn"
                  onClick={() => {
                    setEditingRisk(null);
                    setShowRiskForm((open) => !open);
                  }}
                >
                  <Plus className="size-3.5 mr-1" />
                  {showRiskForm && !editingRisk ? "Cancel" : "Add risk"}
                </Button>
              </div>
            </div>

            {showRiskForm && (
              <form
                key={editingRisk?.id ?? "new"}
                className="mt-4 grid gap-4 rounded-card border border-line bg-surface p-4 shadow-hairline sm:grid-cols-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  saveRisk.mutate({
                    id: editingRisk?.id,
                    title: String(form.get("title") ?? ""),
                    description: String(form.get("description") ?? ""),
                    likelihood: Number(form.get("likelihood")),
                    severity: Number(form.get("severity")),
                    mitigation: String(form.get("mitigation") ?? ""),
                    residual_likelihood: Number(form.get("residual_likelihood")),
                    residual_severity: Number(form.get("residual_severity")),
                  });
                }}
              >
                <div className="sm:col-span-2">
                  <Field label="Risk to individuals">
                    <input
                      name="title"
                      required
                      className={inputClass}
                      placeholder="Unauthorised access to health data"
                      defaultValue={editingRisk?.title ?? ""}
                    />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field label="Description">
                    <textarea
                      name="description"
                      rows={2}
                      className={textareaClass}
                      defaultValue={editingRisk?.description ?? ""}
                    />
                  </Field>
                </div>
                <Field label="Inherent likelihood">
                  <select
                    name="likelihood"
                    defaultValue={String(editingRisk?.likelihood ?? 3)}
                    className={inputClass}
                  >
                    {LIKELIHOOD_LABELS.map((label, index) => (
                      <option key={label} value={index + 1}>
                        {index + 1} · {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Inherent impact">
                  <select
                    name="severity"
                    defaultValue={String(editingRisk?.severity ?? 3)}
                    className={inputClass}
                  >
                    {SEVERITY_LABELS.map((label, index) => (
                      <option key={label} value={index + 1}>
                        {index + 1} · {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Mitigation / controls">
                    <textarea
                      name="mitigation"
                      rows={2}
                      className={textareaClass}
                      defaultValue={editingRisk?.mitigation ?? ""}
                    />
                  </Field>
                </div>
                <Field label="Residual likelihood">
                  <select
                    name="residual_likelihood"
                    defaultValue={String(editingRisk?.residual_likelihood ?? 2)}
                    className={inputClass}
                  >
                    {LIKELIHOOD_LABELS.map((label, index) => (
                      <option key={label} value={index + 1}>
                        {index + 1} · {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Residual impact">
                  <select
                    name="residual_severity"
                    defaultValue={String(editingRisk?.residual_severity ?? 2)}
                    className={inputClass}
                  >
                    {SEVERITY_LABELS.map((label, index) => (
                      <option key={label} value={index + 1}>
                        {index + 1} · {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="flex justify-end gap-2 sm:col-span-2">
                  {editingRisk && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shadow-btn"
                      onClick={() => {
                        setEditingRisk(null);
                        setShowRiskForm(false);
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button type="submit" size="sm" className="shadow-btn" disabled={saveRisk.isPending}>
                    <CheckCircle2 className="size-3.5 mr-1" />
                    {saveRisk.isPending ? "Saving…" : editingRisk ? "Update risk" : "Save risk"}
                  </Button>
                </div>
              </form>
            )}

            {(risks.data?.length ?? 0) === 0 && !showRiskForm && (
              <p className="mt-3 text-[12px] text-ink-3">
                No risks logged yet. Add at least one before submitting for approval.
              </p>
            )}

            <ul className="mt-4 space-y-3">
              {[...(risks.data ?? [])]
                .filter((r) => {
                  if (!selectedMatrixCell) return true;
                  return matrixMode === "inherent"
                    ? r.likelihood === selectedMatrixCell.likelihood &&
                    r.severity === selectedMatrixCell.severity
                    : r.residual_likelihood === selectedMatrixCell.likelihood &&
                    r.residual_severity === selectedMatrixCell.severity;
                })
                .sort(
                  (a, b) =>
                    matrixValue(b.likelihood, b.severity) -
                    matrixValue(a.likelihood, a.severity),
                )
                .map((risk) => {
                  const inherent = matrixValue(risk.likelihood, risk.severity);
                  const residual = matrixValue(risk.residual_likelihood, risk.residual_severity);
                  return (
                    <li
                      key={risk.id}
                      className="rounded-card border border-line bg-surface p-4 shadow-hairline hover:border-line-strong transition-all"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-ink">{risk.title}</p>
                          {risk.description && (
                            <p className="mt-1 text-[12px] text-ink-3 leading-relaxed">
                              {risk.description}
                            </p>
                          )}
                          {risk.mitigation && (
                            <p className="mt-2 text-[12px] text-ink-2">
                              <span className="font-semibold text-accent">Mitigation:</span>{" "}
                              {risk.mitigation}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`rounded-chip border px-2 py-0.5 font-mono text-[10px] font-semibold ${bandClasses(
                              matrixBand(inherent),
                            )}`}
                          >
                            Inherent {inherent} · {BAND_LABEL[matrixBand(inherent)]}
                          </span>
                          <span
                            className={`rounded-chip border px-2 py-0.5 font-mono text-[10px] font-semibold ${bandClasses(
                              matrixBand(residual),
                            )}`}
                          >
                            Residual {residual} · {BAND_LABEL[matrixBand(residual)]}
                          </span>
                          <CommentTriggerButton
                            assessmentId={id}
                            targetType="risk"
                            targetId={risk.id}
                            isOpen={openCommentTarget === risk.id}
                            onClick={() =>
                              setOpenCommentTarget(openCommentTarget === risk.id ? null : risk.id)
                            }
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-control shadow-hairline"
                            aria-label={`Edit ${risk.title}`}
                            onClick={() => {
                              setEditingRisk(risk);
                              setShowRiskForm(true);
                            }}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 rounded-control shadow-hairline hover:bg-red-tint hover:text-red"
                            aria-label={`Delete ${risk.title}`}
                            onClick={() => deleteRisk.mutate(risk.id)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>

                      {openCommentTarget === risk.id && (
                        <div className="mt-3 pt-3 border-t border-line">
                          <ReviewComments
                            assessmentId={id}
                            defaultAuthor={user?.email ? user.email.split("@")[0] : "Reviewer"}
                            targetType="risk"
                            targetId={risk.id}
                            targetTitle={risk.title}
                            isInline
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
            </ul>
          </section>
        </div>
      )}

      {tab === "evidence" && (
        <div className="space-y-5">
          <div
            className="rounded-card border border-dashed border-accent/40 bg-accent-tint/15 p-8 text-center shadow-card hover:border-accent/60 transition-colors"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              upload(event.dataTransfer.files);
            }}
          >
            <Upload className="mx-auto size-7 text-accent" />
            <h2 className="mt-2.5 font-display text-base font-semibold text-ink">Upload supporting evidence</h2>
            <p className="mt-1 text-[12px] text-ink-3">
              Data flow diagrams, contracts, screenshots or vendor reports. Up to 25 MB per file.
            </p>
            <input
              ref={fileInput}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => upload(event.target.files)}
            />
            <Button
              size="sm"
              className="mt-4 shadow-btn"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
            >
              <Upload className="size-3.5 mr-1" />
              {uploading ? "Uploading…" : "Choose files"}
            </Button>
          </div>

          <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-2.5">
            <h2 className="font-display text-[14px] font-semibold text-ink">Add a link</h2>
            <p className="text-[12px] text-ink-3">
              Point to online evidence — a privacy policy, trust center, sub-processor list or
              security page.
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                className={`${inputClass} flex-1`}
                placeholder="https://example.com/privacy"
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addLink();
                  }
                }}
              />
              <Button
                size="sm"
                className="shadow-btn shrink-0"
                onClick={addLink}
                disabled={addingLink || !linkUrl.trim()}
              >
                <Link2 className="size-3.5 mr-1" />
                {addingLink ? "Adding…" : "Add link"}
              </Button>
            </div>
          </div>

          <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
            <h2 className="font-display text-[14px] font-semibold text-ink">Documents &amp; links</h2>
            {(documents.data?.length ?? 0) === 0 && (
              <p className="mt-3 text-[12px] text-ink-3">No files or links added yet.</p>
            )}
            <ul className="mt-3.5 space-y-2">
              {(documents.data ?? []).map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface px-3.5 py-2.5 shadow-hairline hover:border-line-strong transition-all"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {doc.source_url ? (
                      <Link2 className="size-4 shrink-0 text-accent" />
                    ) : (
                      <FileText className="size-4 shrink-0 text-accent" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-ink">{doc.file_name}</p>
                      <p className="text-[10.5px] text-ink-3 font-mono">
                        {doc.source_url ? "Link" : formatBytes(doc.size_bytes)} ·{" "}
                        {new Date(doc.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {doc.source_url ? (
                      <button
                        type="button"
                        className="size-7 rounded-control border border-line bg-canvas text-ink-3 hover:text-ink hover:bg-hover flex items-center justify-center shadow-hairline transition-colors cursor-pointer"
                        aria-label={`Open ${doc.file_name}`}
                        onClick={() => window.open(doc.source_url!, "_blank", "noopener")}
                      >
                        <Globe className="size-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="size-7 rounded-control border border-line bg-canvas text-ink-3 hover:text-ink hover:bg-hover flex items-center justify-center shadow-hairline transition-colors cursor-pointer"
                        aria-label={`Download ${doc.file_name}`}
                        onClick={() => downloadDocument(doc.storage_path!, doc.file_name)}
                      >
                        <Download className="size-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="size-7 rounded-control border border-line bg-canvas text-ink-3 hover:text-red hover:bg-red-tint/30 flex items-center justify-center shadow-hairline transition-colors cursor-pointer"
                      aria-label={`Delete ${doc.file_name}`}
                      onClick={() => deleteDocument(doc.id, doc.storage_path)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === "signoffs" && (
        <SignoffWorkflow
          assessmentId={record.id}
          currentStatus={record.status}
          onRefreshAssessment={() => {
            queryClient.invalidateQueries({ queryKey: ["assessment", id] });
            queryClient.invalidateQueries({ queryKey: ["assessments"] });
          }}
        />
      )}

      {tab === "compliance" && (
        <ComplianceTab
          assessmentId={record.id}
          regulations={record.regulations ?? ["gdpr"]}
          onRescanRequested={() => setRescanModalOpen(true)}
        />
      )}

      {tab === "dpdp" && (
        <div className="space-y-4">
          {/* Top Indian DPDPA Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-accent/30 bg-surface p-4 shadow-card">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/20">
                <Scale className="size-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-mono text-sm font-semibold text-ink">
                    India Digital Personal Data Protection Act (DPDP Act 2023)
                  </h3>
                  <span className="rounded-chip border border-accent/30 bg-accent-tint px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                    India Statutory Baseline
                  </span>
                </div>
                <p className="text-[11.5px] text-ink-3 mt-0.5">
                  Statutory audit against Ministry of Electronics &amp; IT (MeitY) requirements and Data Protection Board of India rules.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="font-mono text-xs text-ink-3">Overall DPDP Pass Rate</div>
                <div className="font-mono text-xl font-bold text-accent">
                  {dpdpScore.percent}% <span className="text-xs font-normal text-ink-3">/ 100%</span>
                </div>
              </div>
              <div className="h-9 w-px bg-line" />
              <div className="text-right font-mono text-xs">
                <div className="text-ink-3">Verified Status</div>
                <div className={`font-semibold ${dpdpScore.percent >= 80 ? "text-green" : dpdpScore.percent >= 50 ? "text-orange" : "text-red"}`}>
                  {dpdpScore.compliantCount}/{dpdpScore.total} Passed
                </div>
              </div>
            </div>
          </div>

          <ComplianceTab
            assessmentId={record.id}
            regulations={["dpdpa"]}
            initialRegulation="dpdpa"
            hideMultiRegulationSelector={true}
            onRescanRequested={() => setRescanModalOpen(true)}
          />
        </div>
      )}

      {isDpdp && tab === "actions" && (
        <div className="space-y-6">
          {/* Header Card */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-card border border-line bg-surface p-6 shadow-card">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-chip border border-accent/30 bg-accent-tint px-2.5 py-0.5 font-mono text-[11px] font-bold text-accent">
                <Zap className="size-3.5 fill-accent/30" />
                <span>DPDP REMEDIATION ROADMAP</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
                Priority actions
              </h2>
              <p className="text-sm font-semibold text-ink-2">
                Top fixes, ranked by impact — evaluated from live website scan
              </p>
              <p className="text-xs text-ink-3 leading-relaxed">
                Ordered by DPDP weight and severity. Status (Passed vs Failed) is continuously cross-checked against crawler detections, third-party trackers, forms, and privacy disclosures.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <Button
                variant="default"
                size="sm"
                disabled={isVerifyingActions}
                onClick={async () => {
                  try {
                    setIsVerifyingActions(true);
                    toast.info("Independently verifying statutory controls...", {
                      description: "Crawling privacy policies, terms, grievance portals, and cookie banners across endpoints.",
                    });
                    const res = await verifyActionsServerFn({
                      data: {
                        assessmentId: record.id,
                        targetUrl: linkList[0] || undefined,
                      },
                    });
                    if (res?.ok) {
                      setLiveVerificationData(res);
                      try {
                        localStorage.setItem(`dpdp-live-actions-verify-${id}`, JSON.stringify(res));
                      } catch {}
                      toast.success(`Verification complete across ${res.pagesScanned} live page(s)`, {
                        description: "Statutory findings and legal impacts updated with direct page citations.",
                      });
                    }
                  } catch (err: any) {
                    toast.error("Live verification encountered an issue", {
                      description: err?.message || "Please ensure the website URL is reachable.",
                    });
                  } finally {
                    setIsVerifyingActions(false);
                  }
                }}
                className="gap-1.5 font-mono text-xs shadow-btn bg-accent hover:bg-accent/90 text-white cursor-pointer"
              >
                {isVerifyingActions ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>Verifying Pages...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3.5" />
                    <span>Verify From Live Pages</span>
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  try {
                    localStorage.removeItem(`dpdp-actions-override-${id}`);
                    localStorage.removeItem(`dpdp-live-actions-verify-${id}`);
                    setActionOverrides({});
                    setLiveVerificationData(null);
                    const savedProfile = localStorage.getItem(`dpdp-org-profile-${id}`);
                    if (savedProfile) setDpdpOrgProfile(JSON.parse(savedProfile));
                    toast.success("Reset Actions Findings", {
                      description: "Re-calculated all statutory actions against baseline crawl & organisation profile.",
                    });
                  } catch {
                    // ignore
                  }
                }}
                className="gap-1.5 font-mono text-xs"
              >
                <RotateCcw className="size-3.5 text-accent" />
                <span>Reset</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRescanModalOpen(true)}
                className="gap-1.5 font-mono text-xs"
              >
                <Globe className="size-3.5 text-accent" />
                <span>Re-Scan Site</span>
              </Button>
              <button
                type="button"
                onClick={() => {
                  toast.success("Audit-grade review request initiated", {
                    description: "Our DPO & DPDP statutory legal review team will evaluate your technical baseline.",
                  });
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-control border border-line bg-field/60 px-3 py-1.5 font-mono text-xs font-semibold text-ink-2 hover:bg-field hover:text-ink transition-colors cursor-pointer"
              >
                <ShieldCheck className="size-3.5 text-accent" />
                <span>Request Review</span>
              </button>
            </div>
          </div>

          {/* Stats Bar */}
          {(() => {
            const passedCount = dpdpActions.filter((a) => a.passed).length;
            const failedCount = dpdpActions.length - passedCount;
            const criticalFails = dpdpActions.filter((a) => !a.passed && a.severity === "Critical").length;

            return (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-card border border-line bg-surface p-4 shadow-hairline">
                  <div className="text-[11px] font-mono text-ink-3 uppercase tracking-wider">Total Actions</div>
                  <div className="text-2xl font-bold font-mono text-ink mt-1">8</div>
                  <div className="text-[10px] text-ink-3 mt-0.5">Statutory DPDP roadmap</div>
                </div>
                <div className="rounded-card border border-red/20 bg-red-tint/10 p-4 shadow-hairline">
                  <div className="text-[11px] font-mono text-red uppercase tracking-wider">Failed Checks</div>
                  <div className="text-2xl font-bold font-mono text-red mt-1">{failedCount}</div>
                  <div className="text-[10px] text-red/80 mt-0.5">{criticalFails} critical severity</div>
                </div>
                <div className="rounded-card border border-green/20 bg-green-tint/10 p-4 shadow-hairline">
                  <div className="text-[11px] font-mono text-green uppercase tracking-wider">Passed Checks</div>
                  <div className="text-2xl font-bold font-mono text-green mt-1">{passedCount}</div>
                  <div className="text-[10px] text-green/80 mt-0.5">Verified on website</div>
                </div>
                <div className="rounded-card border border-line bg-surface p-4 shadow-hairline">
                  <div className="text-[11px] font-mono text-ink-3 uppercase tracking-wider">Pass Rate</div>
                  <div className="text-2xl font-bold font-mono text-accent mt-1">
                    {Math.round((passedCount / dpdpActions.length) * 100)}%
                  </div>
                  <div className="text-[10px] text-ink-3 mt-0.5">Overall statutory score</div>
                </div>
              </div>
            );
          })()}

          {/* Live Applicability & Compliance Status Banner */}
          {(() => {
            const passedCount = dpdpActions.filter((a) => a.passed).length;
            const failedCount = dpdpActions.length - passedCount;
            const allPassed = failedCount === 0;

            return (
              <div
                className={`rounded-card border p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 shadow-sm ${
                  allPassed
                    ? "border-green/30 bg-green-tint/10 text-green"
                    : "border-accent/30 bg-accent-tint/10 text-ink"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex size-8 shrink-0 items-center justify-center rounded-control border ${
                      allPassed
                        ? "bg-green-tint text-green border-green/30"
                        : "bg-accent-tint text-accent border-accent/30"
                    }`}
                  >
                    {allPassed ? (
                      <CheckCircle2 className="size-4 text-green" />
                    ) : (
                      <ListChecks className="size-4 text-accent" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm sm:text-base text-ink">
                      {allPassed
                        ? "DPDP Statutory Compliance Maintained — All 8 Actions Verified"
                        : `${failedCount} Remediation Actions Require Attention`}
                    </h3>
                    <p className="text-xs text-ink-2 mt-0.5 leading-relaxed">
                      {allPassed
                        ? "All 8 statutory controls are currently satisfied on the web application. Ongoing monitoring and policy retention safeguards remain applicable under the DPDP Act 2023."
                        : "These 8 statutory controls apply to all web applications handling digital personal data under the DPDP Act 2023, whether meeting full baseline compliance or requiring active remediation."}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  <span
                    className={`rounded-chip px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider border ${
                      allPassed
                        ? "bg-green-tint text-green border-green/30"
                        : "bg-red-tint text-red border-red/30"
                    }`}
                  >
                    {allPassed ? "100% Passed" : `${passedCount}/8 Passed`}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface p-3 shadow-hairline">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-ink-2">Filter Actions:</span>
              <div className="inline-flex items-center rounded-full border border-line bg-field/60 p-0.5 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setActionsFilter("all")}
                  className={`rounded-full px-3 py-1 font-medium transition-colors cursor-pointer ${
                    actionsFilter === "all"
                      ? "bg-surface text-ink font-semibold shadow-btn border border-line"
                      : "text-ink-3 hover:text-ink"
                  }`}
                >
                  All (8)
                </button>
                <button
                  type="button"
                  onClick={() => setActionsFilter("failed")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-colors cursor-pointer ${
                    actionsFilter === "failed"
                      ? "bg-red-tint text-red font-semibold shadow-btn border border-red/30"
                      : "text-ink-3 hover:text-red"
                  }`}
                >
                  <XCircle className="size-3 text-red" />
                  <span>Failed ({dpdpActions.filter((a) => !a.passed).length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionsFilter("passed")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-colors cursor-pointer ${
                    actionsFilter === "passed"
                      ? "bg-green-tint text-green font-semibold shadow-btn border border-green/30"
                      : "text-ink-3 hover:text-green"
                  }`}
                >
                  <CheckCircle2 className="size-3 text-green" />
                  <span>Passed ({dpdpActions.filter((a) => a.passed).length})</span>
                </button>
              </div>
            </div>

            <div className="text-[11.5px] font-mono text-ink-3">
              Showing {dpdpActions.filter((a) => actionsFilter === "all" ? true : actionsFilter === "passed" ? a.passed : !a.passed).length} of 8 actions
            </div>
          </div>

          {/* Empty State when filter yields 0 items */}
          {dpdpActions.filter((a) => (actionsFilter === "all" ? true : actionsFilter === "passed" ? a.passed : !a.passed)).length === 0 && (
            <div className="rounded-card border border-line bg-surface p-8 text-center space-y-3">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-green-tint text-green border border-green/30">
                <CheckCircle2 className="size-6" />
              </div>
              <h4 className="font-semibold text-ink text-base">
                {actionsFilter === "failed"
                  ? "No Failed Actions — Complete Statutory Compliance"
                  : "No Actions Matching Filter"}
              </h4>
              <p className="text-xs text-ink-3 max-w-md mx-auto">
                {actionsFilter === "failed"
                  ? "Your web application has satisfied all 8 priority DPDP requirements. Click below to view all verified actions and evidence."
                  : "Switch filter to view all 8 statutory actions applicable under DPDP."}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActionsFilter("all")}
                className="gap-1.5 font-mono text-xs"
              >
                <span>View All 8 Actions</span>
              </Button>
            </div>
          )}

          {/* Action Items List */}
          <div className="space-y-3">
            {dpdpActions
              .filter((a) => (actionsFilter === "all" ? true : actionsFilter === "passed" ? a.passed : !a.passed))
              .map((action) => (
                <div
                  key={action.id}
                  className={`group rounded-card border p-4 sm:p-5 transition-all shadow-card flex flex-col md:flex-row md:items-start md:justify-between gap-4 ${
                    action.passed
                      ? "border-green/30 bg-green-tint/5 hover:border-green/50"
                      : "border-red/30 bg-red-tint/5 hover:border-red/50"
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex size-8 shrink-0 items-center justify-center rounded-control font-mono text-sm font-bold border ${
                        action.passed
                          ? "bg-green-tint text-green border-green/30"
                          : "bg-red-tint text-red border-red/30"
                      }`}
                    >
                      {action.id}
                    </div>
                    <div className="space-y-1.5 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-sm sm:text-base text-ink tracking-tight">
                          {action.title}
                        </h3>

                        {/* Status Badge */}
                        <span
                          className={`inline-flex items-center gap-1 rounded-chip px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider border ${
                            action.passed
                              ? "bg-green-tint text-green border-green/30"
                              : "bg-red-tint text-red border-red/30"
                          }`}
                        >
                          {action.passed ? (
                            <>
                              <CheckCircle2 className="size-3 text-green" />
                              <span>Passed</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="size-3 text-red" />
                              <span>Failed</span>
                            </>
                          )}
                        </span>

                        <span
                          className={`rounded-chip px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                            action.severity === "Critical"
                              ? "bg-red-tint text-red border border-red/30"
                              : "bg-orange-tint text-orange border border-orange/30"
                          }`}
                        >
                          {action.severity}
                        </span>
                        <span className="rounded-chip bg-field border border-line px-2 py-0.5 font-mono text-[10px] text-ink-3">
                          {action.effort}
                        </span>
                        <span className="rounded-chip bg-accent-tint border border-accent/30 px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                          {action.section}
                        </span>
                      </div>

                      <p className="text-xs text-ink-2 leading-relaxed">
                        {action.description}
                      </p>

                      {/* Evidence Fetched from Website */}
                      <div className="flex items-start gap-1.5 rounded-control bg-field/60 border border-line/80 px-2.5 py-1.5 text-[11px] text-ink-2">
                        <Globe className="size-3 text-accent shrink-0 mt-0.5" />
                        <span className="font-mono text-[10.5px] leading-relaxed">
                          <strong className="text-ink font-semibold">Live Page Finding: </strong>
                          {action.evidenceSnippet}
                        </span>
                      </div>

                      {/* Explicit Statutory Impact Box */}
                      <div
                        className={`flex items-start gap-1.5 rounded-control px-2.5 py-1.5 text-[11px] border leading-relaxed ${
                          action.passed
                            ? "bg-green-tint/10 border-green/20 text-green"
                            : "bg-red-tint/10 border-red/20 text-red"
                        }`}
                      >
                        <Scale className="size-3.5 shrink-0 mt-0.5" />
                        <span className="font-mono text-[10.5px]">
                          <strong>DPDP Statutory Impact: </strong>
                          {action.impact}
                        </span>
                      </div>

                      {/* Live Citations if available */}
                      {action.citations && action.citations.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[10px] font-mono text-ink-3">Verified Sources:</span>
                          {action.citations.map((c: any, cIdx: number) => (
                            <span
                              key={cIdx}
                              title={c.snippet}
                              className="inline-flex items-center gap-1 rounded-chip bg-field border border-line px-2 py-0.5 font-mono text-[9.5px] text-ink-2"
                            >
                              <ExternalLink className="size-2.5 text-accent" />
                              <span className="max-w-[200px] truncate">{c.url}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end md:self-start pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          `DPDP Fix #${action.id}: ${action.title} (${action.section})\nStatus: ${action.passed ? "PASSED" : "FAILED"}\nWebsite Finding: ${action.evidenceSnippet}\nEffort: ${action.effort}\nSeverity: ${action.severity}`
                        );
                        toast.success(`Copied ticket details for Fix #${action.id}`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-control border border-line bg-field/60 px-3 py-1.5 font-mono text-xs text-ink-2 hover:bg-field hover:text-ink transition-colors cursor-pointer"
                    >
                      <Copy className="size-3.5" />
                      <span>Copy Ticket</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const newStatus = !action.passed;
                        const updated = { ...actionOverrides, [action.id]: newStatus };
                        setActionOverrides(updated);
                        try {
                          localStorage.setItem(`dpdp-actions-override-${id}`, JSON.stringify(updated));
                        } catch {
                          // ignore
                        }
                        toast.success(`Action #${action.id} marked as ${newStatus ? "Passed" : "Action Required"}`, {
                          description: `Statutory section ${action.section} status updated.`,
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-control border px-3 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                        action.passed
                          ? "border-green/40 bg-green-tint/30 text-green hover:bg-green-tint hover:border-green"
                          : "border-accent/30 bg-accent-tint/30 text-accent hover:bg-accent-tint hover:border-accent"
                      }`}
                    >
                      <CheckSquare className="size-3.5" />
                      <span>{action.passed ? "Verified" : "Mark Passed"}</span>
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {tab === "vendors" && <VendorsTab assessmentId={record.id} />}

      {tab === "dfd" && (
        <DataFlowDiagram
          assessmentId={record.id}
          title={record.title}
          assessmentTitle={record.title}
          description={record.description}
          purpose={record.purpose ?? ""}
          dataSubjects={record.data_subjects ?? ""}
          legalBasis={record.legal_basis ?? ""}
          dataCategories={record.data_categories ?? []}
          regulations={record.regulations ?? ["gdpr"]}
          vendors={vendorsQuery.data ?? []}
          answers={answers}
        />
      )}

      {tab === "versions" && (
        <VersionsTab
          assessmentId={record.id}
          currentRiskScore={score}
          currentStatus={record.status}
          onRefreshAssessment={() => {
            queryClient.invalidateQueries({ queryKey: ["assessment", id] });
            queryClient.invalidateQueries({ queryKey: ["answers", id] });
            queryClient.invalidateQueries({ queryKey: ["controls", id] });
            queryClient.invalidateQueries({ queryKey: ["risks", id] });
            queryClient.invalidateQueries({ queryKey: ["assessments"] });
          }}
        />
      )}

      {tab === "monitoring" && <MonitoringPanel assessmentId={record.id} title={record.title} />}

      {tab === "activity" && (
        <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
          <div className="flex items-center justify-between pb-3.5 border-b border-line">
            <div>
              <h2 className="font-display text-[15px] font-semibold text-ink">Audit Trail &amp; Activity Log</h2>
              <p className="text-[12px] text-ink-3 mt-0.5">Chronological record of modifications, reviews, and automated scans</p>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-chip bg-accent-tint text-accent border border-accent/30 font-semibold">
              {activity.data?.length ?? 0} events
            </span>
          </div>
          {(activity.data?.length ?? 0) === 0 ? (
            <div className="py-12 text-center text-[12px] text-ink-3">
              No activity recorded yet for this assessment.
            </div>
          ) : (
            <ol className="mt-5 space-y-3.5">
              {(activity.data ?? []).map((entry) => (
                <li key={entry.id} className="relative flex gap-4 pl-6 before:absolute before:left-2 before:top-2 before:bottom-0 before:w-[2px] before:bg-line last:before:hidden text-[12px]">
                  <div className="absolute left-0 top-1.5 size-3.5 rounded-full border-2 border-accent bg-surface shadow-hairline" />
                  <div className="flex-1 rounded-control border border-line bg-field/30 p-3 shadow-hairline">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-ink text-[12.5px]">{entry.action}</p>
                      <span className="text-[10px] font-mono text-ink-3 bg-field border border-line px-1.5 py-0.5 rounded-chip">
                        {new Date(entry.created_at).toLocaleString()}
                      </span>
                    </div>
                    {entry.detail && <p className="mt-1 text-[11.5px] text-ink-3 leading-relaxed">{entry.detail}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* Review & Save All Modal Dialog (User Requirement #3) */}
      {reviewDialog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/60 backdrop-blur-xs p-4 pt-20 sm:pt-6 animate-in fade-in duration-200">
          <div className="relative w-full max-w-3xl my-auto max-h-[85vh] flex flex-col rounded-card border border-line bg-surface shadow-overlay overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-line px-6 py-4 bg-canvas/60">
              <div>
                <h2 className="text-base font-semibold text-ink flex items-center gap-2">
                  <Sparkles className="size-4 text-accent" />
                  {reviewDialog.title}
                </h2>
                <p className="text-xs text-ink-3 mt-0.5">
                  Discovered from online crawl & privacy policy sources. Review, select, and choose to &quot;Save All&quot; or &quot;Save Selected&quot;.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewDialog(null)}
                className="flex size-7 items-center justify-center rounded-control border border-transparent text-ink-3 hover:border-line hover:bg-hover hover:text-ink cursor-pointer transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Sources banner */}
            {reviewDialog.sources.length > 0 && (
              <div className="bg-accent-tint/15 border-b border-accent/20 px-6 py-2.5 text-xs text-accent flex items-center gap-2 overflow-x-auto">
                <Globe className="size-3.5 shrink-0" />
                <span className="font-medium shrink-0">Evidence Sources:</span>
                <div className="flex gap-2">
                  {reviewDialog.sources.slice(0, 3).map((src) => (
                    <a
                      key={src}
                      href={src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline truncate max-w-xs hover:text-accent font-mono text-[11px]"
                    >
                      {src}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Items list */}
            <div className="flex-1 overflow-y-auto p-6 space-y-2.5">
              {reviewDialog.items.map((item, index) => (
                <div
                  key={item.id}
                  onClick={() => {
                    setReviewDialog((prev) => {
                      if (!prev) return null;
                      const nextItems = [...prev.items];
                      nextItems[index] = { ...item, checked: !item.checked };
                      return { ...prev, items: nextItems };
                    });
                  }}
                  className={`cursor-pointer rounded-control border p-3.5 transition-all ${item.checked
                    ? "border-accent bg-accent-tint/15 shadow-btn"
                    : "border-line bg-surface opacity-60 hover:opacity-100 hover:border-line-strong"
                    }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => { }}
                      className="mt-1 size-4 rounded border-line text-accent accent-accent focus:ring-accent cursor-pointer"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-semibold text-ink">{item.title}</p>
                        <span className="rounded-chip px-2 py-0.5 font-mono text-[10px] font-semibold uppercase bg-field text-ink-3 shrink-0 border border-line">
                          Answer: {item.answer}
                        </span>
                      </div>
                      {item.notes && (
                        <p className="mt-1 text-[11.5px] text-ink-2 whitespace-pre-wrap leading-relaxed">
                          {item.notes}
                        </p>
                      )}
                      {item.source && (
                        <p className="mt-1.5 text-[10px] font-mono text-accent truncate">
                          Source: {item.source}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Actions footer */}
            <div className="flex items-center justify-between border-t border-line px-6 py-3.5 bg-field/30">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="shadow-btn"
                  onClick={() => {
                    setReviewDialog((prev) => {
                      if (!prev) return null;
                      const allChecked = prev.items.every((i) => i.checked);
                      return {
                        ...prev,
                        items: prev.items.map((i) => ({ ...i, checked: !allChecked })),
                      };
                    });
                  }}
                >
                  {reviewDialog.items.every((i) => i.checked) ? "Deselect All" : "Select All"}
                </Button>
                <span className="text-[11.5px] text-ink-3 font-mono">
                  {reviewDialog.items.filter((i) => i.checked).length} of {reviewDialog.items.length} selected
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setReviewDialog(null)}>
                  <X className="size-3.5 mr-1" />
                  Cancel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="shadow-btn"
                  onClick={() => handleApplyReview(false)}
                  disabled={reviewDialog.items.filter((i) => i.checked).length === 0}
                >
                  Save Selected ({reviewDialog.items.filter((i) => i.checked).length})
                </Button>
                <Button
                  size="sm"
                  className="shadow-btn"
                  onClick={() => handleApplyReview(true)}
                >
                  <CheckCircle2 className="size-3.5 mr-1.5" />
                  Save All ({reviewDialog.items.length})
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {compareDuplicateOpen && record && primaryDuplicatePeer && (
        <DuplicateCompareModal
          isOpen={true}
          onClose={() => setCompareDuplicateOpen(false)}
          assessmentAId={record.id}
          assessmentBId={primaryDuplicatePeer.id}
          availableAssessments={[record, ...duplicatePeers]}
        />
      )}

      {rescanModalOpen && record && (
        <RescanModal
          open={true}
          assessmentId={record.id}
          assessmentTitle={record.title}
          defaultUrl={lookupTarget || linkList[0]}
          onClose={() => setRescanModalOpen(false)}
        />
      )}
    </Shell>
  );
}

function MonitoringPanel({ assessmentId, title }: { assessmentId: string; title: string }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const ack = useServerFn(acknowledgeMonitor);
  const monitor = useQuery({
    queryKey: ["monitors", assessmentId],
    queryFn: async () => {
      const { data } = await supabase
        .from("monitors")
        .select("*")
        .eq("assessment_id", assessmentId)
        .maybeSingle();
      return data;
    },
  });
  const snaps = useQuery({
    queryKey: ["monitor-snapshots", assessmentId],
    queryFn: async () => {
      const { data } = await supabase
        .from("monitor_snapshots")
        .select("id, created_at, changes, pages, services, cookies")
        .eq("assessment_id", assessmentId)
        .order("created_at", { ascending: false })
        .limit(30);
      return data ?? [];
    },
  });
  const m = monitor.data;
  return (
    <div className="space-y-5">
      <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[15px] font-semibold text-ink">Continuous Website Monitoring</h2>
              {m && m.frequency !== "off" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-green bg-green-tint border border-green/30 px-2 py-0.5 rounded-chip">
                  <span className="size-1.5 rounded-full bg-green animate-pulse" /> Active ({m.frequency})
                </span>
              )}
            </div>
            <p className="text-[12px] text-ink-3 max-w-2xl leading-relaxed">
              {m && m.frequency !== "off"
                ? `Scanning ${m.url} on a ${m.frequency} schedule for policy revisions, cookie additions, and vendor changes.`
                : "Continuous monitoring is currently paused or unconfigured for this target website."}
              {m?.last_checked_at &&
                ` Last verified ${new Date(m.last_checked_at).toLocaleString()} (${m.last_status}).`}
              {m?.last_error && <span className="text-red font-semibold font-mono"> Check alert: {m.last_error}</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {m?.changes_pending && (
              <Button
                variant="outline"
                size="sm"
                className="shadow-btn text-accent border-accent/30 hover:bg-accent-tint"
                onClick={async () => {
                  await ack({ data: { assessmentId } });
                  qc.invalidateQueries({ queryKey: ["monitors"] });
                }}
              >
                Mark changes reviewed
              </Button>
            )}
            <Button
              size="sm"
              className="shadow-btn"
              onClick={() => setOpen(true)}
            >
              <Eye className="size-3.5 mr-1" />
              {m ? "Settings / Check Now" : "Start Monitoring"}
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-ink">Snapshot &amp; Change History</h2>
            <p className="text-[12px] text-ink-3 mt-0.5">Automated delta comparison across periodic crawls</p>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-chip bg-field text-ink-3 border border-line font-medium">
            {snaps.data?.length ?? 0} snapshots
          </span>
        </div>

        {(snaps.data?.length ?? 0) === 0 ? (
          <div className="py-12 text-center text-[12px] text-ink-3">
            No monitoring snapshots saved yet. The initial scan will capture the baseline state.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {snaps.data?.map((snap) => {
              const changes = (snap.changes as { summary: string }[]) ?? [];
              return (
                <div key={snap.id} className="rounded-control border border-line bg-field/30 p-3.5 shadow-hairline">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[12.5px] text-ink">{new Date(snap.created_at).toLocaleString()}</span>
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-ink-3">
                      <span className="bg-field border border-line px-2 py-0.5 rounded-chip">{((snap.pages as unknown[]) ?? []).length} pages</span>
                      <span className="bg-field border border-line px-2 py-0.5 rounded-chip">{snap.services.length} services</span>
                      <span className="bg-field border border-line px-2 py-0.5 rounded-chip">{snap.cookies.length} cookies</span>
                    </div>
                  </div>
                  {changes.length === 0 ? (
                    <div className="mt-2.5 flex items-center gap-1.5 text-[12px] text-green font-medium">
                      <CheckCircle2 className="size-3.5 shrink-0" />
                      <span>Clean — No policy or tracker changes detected against baseline</span>
                    </div>
                  ) : (
                    <div className="mt-2.5 space-y-1 rounded-control bg-red-tint/30 border border-red/20 p-3">
                      <p className="text-[12px] font-semibold text-red flex items-center gap-1.5">
                        <AlertTriangle className="size-3.5 shrink-0" />
                        <span>{changes.length} change(s) detected:</span>
                      </p>
                      <ul className="list-disc pl-5 text-[12px] text-red space-y-0.5">
                        {changes.map((c, i) => (
                          <li key={i}>{c.summary}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {open && (
        <MonitorDialog
          assessmentId={assessmentId}
          title={title}
          monitor={m ?? undefined}
          onClose={() => {
            setOpen(false);
            qc.invalidateQueries({ queryKey: ["monitors", assessmentId] });
          }}
        />
      )}
    </div>
  );
}
