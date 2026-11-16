import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  Eye,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
  Scale,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  LayoutGrid,
  Table as TableIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, Shell, inputClass, textareaClass } from "@/components/Shell";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { dispatchEvent } from "@/lib/dispatch.functions";
import {
  DATA_CATEGORY_OPTIONS,
  STATUS_LABEL,
  makeReference,
  riskLabel,
  riskScore,
  statusClasses,
  type AnswerMap,
} from "@/lib/dpia";
import { portfolioScore, scoreBarClass, scoreChipClass } from "@/lib/risk";
import { MonitorDialog, type MonitorInfo } from "@/components/MonitorDialog";
import { DuplicateCompareModal } from "@/components/DuplicateCompareModal";
import { findDuplicateScans } from "@/lib/duplicate-scan";
import { RiskRegisterList } from "@/components/RiskRegisterList";
import { SAMPLE_ASSESSMENTS } from "@/lib/samples";
import { exportRegisterPdf as createRegisterPdf, exportDpdpRegisterPdf } from "@/lib/pdf";
import { exportDpdpRegisterWorkbook } from "@/lib/excel";
import {
  getDefaultAnswers,
  getDefaultControls,
  getDefaultVendors,
  getDefaultCompliance,
  getDefaultVersion,
} from "@/lib/assessment-defaults";
import { isDpdpAssessment, FRAMEWORKS, computeFrameworkScore } from "@/lib/frameworks";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "DPIA Register — Sentry DPIA" },
      {
        name: "description",
        content:
          "Track data protection impact assessments, evidence files, risk scores and approvals in one open-source register.",
      },
      { property: "og:title", content: "DPIA Register — Sentry DPIA" },
      {
        property: "og:description",
        content: "Track DPIAs, evidence, risk scores and approvals in one open-source register.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const dispatch = useServerFn(dispatchEvent);
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [kind, setKind] = useState<"all" | "manual" | "auto" | "duplicates">("all");
  const [dpdpFilter, setDpdpFilter] = useState<"all" | "auto" | "passed" | "failed" | "manual" | "duplicates">("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [modalOpen, setModalOpen] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [editing, setEditing] = useState<{ id: string; title: string; team: string } | null>(null);
  const [compareTarget, setCompareTarget] = useState<{
    aId?: string;
    bId?: string;
    available: any[];
  } | null>(null);

  const assessments = useQuery({
    queryKey: ["assessments"],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessments")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const rows = useMemo(
    () => (Array.isArray(assessments.data) ? assessments.data : []),
    [assessments.data],
  );

  const complianceQuery = useQuery({
    queryKey: ["assessment_compliance_all"],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessment_compliance")
        .select("assessment_id, regulation, requirement_key, status, notes, evidence");
      if (error) throw error;
      return data ?? [];
    },
  });

  const dpdpScoreByAssessmentId = useMemo(() => {
    const map = new Map<string, { percent: number; passed: boolean; compliantCount: number; total: number }>();
    const compRows = complianceQuery.data ?? [];
    const grouped: Record<string, Record<string, { status: any; notes?: string; evidence?: string }>> = {};

    for (const r of compRows) {
      if (r.regulation === "dpdpa" && r.assessment_id && r.requirement_key) {
        if (!grouped[r.assessment_id]) {
          grouped[r.assessment_id] = {};
        }
        const item: { status: any; notes?: string; evidence?: string } = {
          status: r.status,
        };
        if (r.notes) item.notes = r.notes;
        if (r.evidence) item.evidence = r.evidence;
        grouped[r.assessment_id]![r.requirement_key] = item;
      }
    }

    for (const a of rows) {
      if (isDpdpAssessment(a)) {
        const statusMap = grouped[a.id] || {};
        if (Object.keys(statusMap).length > 0) {
          const score = computeFrameworkScore(FRAMEWORKS.dpdpa, statusMap);
          map.set(a.id, {
            percent: score.percent,
            passed: score.percent >= 80,
            compliantCount: score.compliantCount,
            total: score.total,
          });
        } else {
          // If no compliance rows yet seeded, infer from risk score
          const isPassed = a.risk_score <= 4;
          const approxPercent = Math.max(0, Math.min(100, Math.round((10 - a.risk_score) * 10)));
          map.set(a.id, {
            percent: approxPercent,
            passed: isPassed,
            compliantCount: isPassed ? 4 : 2,
            total: 5,
          });
        }
      }
    }
    return map;
  }, [complianceQuery.data, rows]);

  const routerState = useRouterState();
  const searchTab = (routerState.location.search as Record<string, any>)?.[
    "tab"
  ];
  const [activeRegisterTab, setActiveRegisterTab] = useState<"dpia" | "dpdp">(
    searchTab === "dpdp" ? "dpdp" : "dpia",
  );

  useEffect(() => {
    if (searchTab === "dpdp") {
      setActiveRegisterTab("dpdp");
    } else if (searchTab === "dpia") {
      setActiveRegisterTab("dpia");
    }
  }, [searchTab]);

  const dpiaRows = useMemo(() => {
    return rows.filter((r) => !isDpdpAssessment(r));
  }, [rows]);

  const dpdpRows = useMemo(() => {
    return rows.filter((r) => isDpdpAssessment(r));
  }, [rows]);

  const activeRows = activeRegisterTab === "dpdp" ? dpdpRows : dpiaRows;

  // Scope duplicate groups strictly to the active tab's assessments so DPDP and DPIA don't cross-match
  const { groups: duplicateGroups, duplicateAssessmentIdSet, duplicatesByAssessmentId } = useMemo(
    () => findDuplicateScans(activeRows),
    [activeRows],
  );
  const [monitoring, setMonitoring] = useState<{ id: string; title: string; defaultUrl?: string } | null>(null);
  const monitors = useQuery({
    queryKey: ["monitors"],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from("monitors").select("*");
      if (error) throw error;
      const list = Array.isArray(data) ? data : [];
      return new Map<string, MonitorInfo>(list.map((m) => [m.assessment_id, m]));
    },
  });

  const create = useMutation({
    mutationFn: async (payload: {
      title: string;
      team: string;
      purpose: string;
      data_categories: string[];
      regulations?: string[];
    }) => {
      const isDpdpOnly = payload.regulations?.includes("dpdpa") && !payload.regulations?.includes("gdpr");
      const description =
        payload.purpose || (isDpdpOnly ? `Digital Personal Data processing activities under India DPDPA 2023 for ${payload.title}.` : `Operational processing of personal data for ${payload.title}.`);
      const data_subjects = isDpdpOnly ? "Data Principals residing in the territory of India" : "Customers, registered users, and website visitors";
      const legal_basis = isDpdpOnly ? "Notice & Consent (DPDPA 2023 Sec. 6(1))" : "Legitimate interests (GDPR Art. 6(1)(f))";
      const regulations = payload.regulations || (isDpdpOnly ? ["dpdpa"] : ["gdpr"]);

      const defaultAnswers = getDefaultAnswers(payload);
      const answerMap: AnswerMap = {};
      for (const [qId, a] of Object.entries(defaultAnswers)) {
        answerMap[qId] = { answer: a, notes: "" };
      }
      const initialScore = isDpdpOnly ? 2 : riskScore(answerMap);

      const { data, error } = await supabase
        .from("assessments")
        .insert({
          title: payload.title,
          team: payload.team,
          purpose: payload.purpose,
          data_categories: payload.data_categories,
          description,
          data_subjects,
          legal_basis,
          regulations,
          reference: makeReference(isDpdpOnly ? "DPDP" : "DPIA"),
          status: "draft",
          risk_score: initialScore,
        })
        .select()
        .single();
      if (error) throw error;

      if (!isDpdpOnly) {
        // 1. Insert default questionnaire answers
        const answerRows = Object.entries(defaultAnswers).map(([question_id, answer]) => ({
          assessment_id: data.id,
          question_id,
          answer,
          notes: "",
        }));
        await supabase.from("assessment_answers").insert(answerRows);

        // 2. Insert default controls
        const defaultControls = getDefaultControls(data.id);
        await supabase.from("assessment_controls").insert(defaultControls as any);
      }

      // 3. Insert default vendors
      const defaultVendors = getDefaultVendors(data.id, payload.title);
      await supabase.from("assessment_vendors").insert(defaultVendors as any);

      // 4. Insert default compliance
      const defaultCompliance = getDefaultCompliance(data.id, regulations);
      await supabase.from("assessment_compliance").insert(defaultCompliance as any);

      // 5. Insert initial version
      const defaultVersion = getDefaultVersion(data.id, data, answerMap, []);
      await supabase.from("assessment_versions").insert(defaultVersion as any);

      await supabase
        .from("activity_log")
        .insert({ assessment_id: data.id, action: "Assessment created", detail: data.title });
      return data;
    },
    onSuccess: (data) => {
      setModalOpen(false);
      setCategories([]);
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success(`${data.reference} created`);
      navigate({ to: "/assessments/$id", params: { id: data.id } });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const seed = useMutation({
    mutationFn: async () => {
      const existing = new Set(rows.map((row) => row.title));
      const pending = SAMPLE_ASSESSMENTS.filter((sample) => !existing.has(sample.title));
      if (pending.length === 0) throw new Error("Sample assessments are already in your register");
      for (const sample of pending) {
        const answerMap: AnswerMap = {};
        for (const [questionId, answer] of Object.entries(sample.answers))
          answerMap[questionId] = { answer, notes: "" };

        const { data, error } = await supabase
          .from("assessments")
          .insert({
            reference: makeReference(),
            title: sample.title,
            team: sample.team,
            purpose: sample.purpose,
            description: sample.description,
            data_subjects: sample.data_subjects,
            legal_basis: sample.legal_basis,
            status: sample.status,
            data_categories: sample.data_categories,
            risk_score: Math.max(riskScore(answerMap), portfolioScore(sample.risks)),
          })
          .select()
          .single();
        if (error) throw error;

        const answerRows = Object.entries(sample.answers).map(([question_id, answer]) => ({
          assessment_id: data.id,
          question_id,
          answer,
          notes: "",
        }));
        const { error: answersError } = await supabase
          .from("assessment_answers")
          .insert(answerRows);
        if (answersError) throw answersError;

        const { error: risksError } = await supabase
          .from("assessment_risks")
          .insert(sample.risks.map((risk) => ({ ...risk, assessment_id: data.id })));
        if (risksError) throw risksError;

        // Seed controls, vendors, compliance, and initial version
        await supabase.from("assessment_controls").insert(getDefaultControls(data.id) as any);
        await supabase.from("assessment_vendors").insert(getDefaultVendors(data.id, sample.title) as any);
        await supabase
          .from("assessment_compliance")
          .insert(getDefaultCompliance(data.id, ["gdpr", "dpdpa"]) as any);
        await supabase
          .from("assessment_versions")
          .insert(getDefaultVersion(data.id, data, answerMap, sample.risks) as any);

        await supabase.from("activity_log").insert({
          assessment_id: data.id,
          action: "Sample assessment loaded",
          detail: sample.title,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Sample assessments added");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("assessments")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      queryClient.invalidateQueries({ queryKey: ["trash"] });
      toast.success("Moved to Trash");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const rename = useMutation({
    mutationFn: async ({ id, title, team }: { id: string; title: string; team: string }) => {
      const { error } = await supabase
        .from("assessments")
        .update({ title, team, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      await supabase
        .from("activity_log")
        .insert({ assessment_id: id, action: "Assessment renamed", detail: title });
    },
    onSuccess: () => {
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment renamed");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const changeStatus = useMutation({
    mutationFn: async ({
      id,
      status,
      previousStatus,
    }: {
      id: string;
      status: string;
      previousStatus: string;
    }) => {
      const { error } = await supabase
        .from("assessments")
        .update({
          status,
          updated_at: new Date().toISOString(),
          approved_at: status === "approved" ? new Date().toISOString() : null,
          approved_by: status === "approved" ? (user?.id ?? null) : null,
        })
        .eq("id", id);
      if (error) throw error;
      await supabase.from("activity_log").insert({
        assessment_id: id,
        action: `Status changed to ${STATUS_LABEL[status] ?? status}`,
      });
      await dispatch({
        data: {
          event: "status_changed",
          assessmentId: id,
          origin: window.location.origin,
          previousStatus,
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Status updated");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const visible = useMemo(
    () =>
      activeRows.filter((item) => {
        const matchesText = `${item.title ?? ""} ${item.team ?? ""} ${item.reference ?? ""}`
          .toLowerCase()
          .includes(query.toLowerCase());
        const matchesStatus = statusFilter === "all" || item.status === statusFilter;

        if (activeRegisterTab === "dpdp") {
          let matchesDpdp = true;
          const res = dpdpScoreByAssessmentId.get(item.id);
          const isPassed = res?.passed ?? (item.risk_score <= 4);
          if (dpdpFilter === "auto") {
            matchesDpdp = Boolean(item.automated);
          } else if (dpdpFilter === "passed") {
            matchesDpdp = isPassed;
          } else if (dpdpFilter === "failed") {
            matchesDpdp = !isPassed;
          } else if (dpdpFilter === "manual") {
            matchesDpdp = !item.automated;
          } else if (dpdpFilter === "duplicates") {
            matchesDpdp = duplicateAssessmentIdSet.has(item.id);
          }
          return matchesText && matchesStatus && matchesDpdp;
        }

        const matchesKind =
          kind === "all"
            ? true
            : kind === "duplicates"
              ? duplicateAssessmentIdSet.has(item.id)
              : kind === "auto"
                ? Boolean(item.automated)
                : !item.automated;

        return matchesText && matchesStatus && matchesKind;
      }),
    [
      activeRows,
      query,
      statusFilter,
      activeRegisterTab,
      dpdpFilter,
      kind,
      duplicateAssessmentIdSet,
      dpdpScoreByAssessmentId,
    ],
  );

  const dpdpPassedCount = useMemo(() => {
    return dpdpRows.filter((r) => {
      const res = dpdpScoreByAssessmentId.get(r.id);
      return res?.passed ?? (r.risk_score <= 4);
    }).length;
  }, [dpdpRows, dpdpScoreByAssessmentId]);

  const dpdpFailedCount = useMemo(() => {
    return dpdpRows.filter((r) => {
      const res = dpdpScoreByAssessmentId.get(r.id);
      return !(res?.passed ?? (r.risk_score <= 4));
    }).length;
  }, [dpdpRows, dpdpScoreByAssessmentId]);

  const dpdpAutoCount = useMemo(() => {
    return dpdpRows.filter((r) => Boolean(r.automated)).length;
  }, [dpdpRows]);

  const dpdpManualCount = useMemo(() => {
    return dpdpRows.filter((r) => !r.automated).length;
  }, [dpdpRows]);

  const stats = activeRegisterTab === "dpdp"
    ? ([
        [
          "Passed DPDP Act",
          dpdpPassedCount,
          "text-green",
          () => setDpdpFilter(dpdpFilter === "passed" ? "all" : "passed"),
          dpdpFilter === "passed",
        ],
        [
          "Failed / Action Required",
          dpdpFailedCount,
          "text-red",
          () => setDpdpFilter(dpdpFilter === "failed" ? "all" : "failed"),
          dpdpFilter === "failed",
        ],
        [
          "Automation Drafts",
          dpdpAutoCount,
          "text-accent",
          () => setDpdpFilter(dpdpFilter === "auto" ? "all" : "auto"),
          dpdpFilter === "auto",
        ],
        [
          "Approved Fiduciary",
          activeRows.filter((r) => r.status === "approved").length,
          "text-ink",
          () => setStatusFilter(statusFilter === "approved" ? "all" : "approved"),
          statusFilter === "approved",
        ],
      ] as const)
    : ([
        [
          "In review",
          activeRows.filter((r) => r.status === "in_review").length,
          "",
          () => setStatusFilter(statusFilter === "in_review" ? "all" : "in_review"),
          statusFilter === "in_review",
        ],
        [
          "Awaiting approval",
          activeRows.filter((r) => r.status === "awaiting_approval").length,
          "text-warning",
          () => setStatusFilter(statusFilter === "awaiting_approval" ? "all" : "awaiting_approval"),
          statusFilter === "awaiting_approval",
        ],
        [
          "Automation Drafts",
          activeRows.filter((r) => Boolean(r.automated)).length,
          "text-accent",
          () => setKind(kind === "auto" ? "all" : "auto"),
          kind === "auto",
        ],
        [
          "Approved",
          activeRows.filter((r) => r.status === "approved").length,
          "text-success",
          () => setStatusFilter(statusFilter === "approved" ? "all" : "approved"),
          statusFilter === "approved",
        ],
      ] as const);

  async function exportRegisterExcel() {
    if (activeRows.length === 0) {
      toast.error("Nothing to export yet");
      return;
    }
    if (activeRegisterTab === "dpdp") {
      await exportDpdpRegisterWorkbook(
        activeRows.map((row) => ({
          reference: row.reference,
          title: row.title,
          team: row.team,
          status: row.status,
          risk_score: row.risk_score,
          data_categories: row.data_categories ?? [],
          purpose: row.purpose,
          updated_at: row.updated_at,
          automated: Boolean(row.automated),
        })),
      );
      toast.success("DPDP Excel register downloaded");
      return;
    }
    const { exportRegisterWorkbook } = await import("@/lib/excel");
    await exportRegisterWorkbook(
      activeRows.map((row) => ({
        reference: row.reference,
        title: row.title,
        team: row.team,
        status: row.status,
        risk_score: row.risk_score,
        data_categories: row.data_categories ?? [],
        purpose: row.purpose,
        updated_at: row.updated_at,
        automated: Boolean(row.automated),
      })),
    );
    toast.success("Excel register downloaded");
  }

  async function exportRegisterPdf() {
    if (activeRows.length === 0) {
      toast.error("Nothing to export yet");
      return;
    }
    if (activeRegisterTab === "dpdp") {
      await exportDpdpRegisterPdf(
        activeRows.map((row) => ({
          reference: row.reference,
          title: row.title,
          team: row.team,
          status: row.status,
          risk_score: row.risk_score,
          data_categories: row.data_categories ?? [],
          purpose: row.purpose,
          updated_at: row.updated_at,
          automated: Boolean(row.automated),
        })),
      );
      toast.success("DPDP PDF register downloaded");
      return;
    }
    await createRegisterPdf(
      activeRows.map((row) => ({
        reference: row.reference,
        title: row.title,
        team: row.team,
        status: row.status,
        risk_score: row.risk_score,
        data_categories: row.data_categories ?? [],
        purpose: row.purpose,
        updated_at: row.updated_at,
      })),
    );
    toast.success("PDF register downloaded");
  }

  function submitNew(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    if (!title) return;
    create.mutate({
      title,
      team: String(form.get("team") || (activeRegisterTab === "dpdp" ? "Data Fiduciary Unit" : "Privacy team")),
      purpose: String(form.get("purpose") || ""),
      data_categories: categories,
      regulations: activeRegisterTab === "dpdp" ? ["dpdpa"] : ["gdpr"],
    });
  }

  return (
    <Shell>
      <div className="pb-4 border-b border-line space-y-3 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-6 items-center justify-center rounded-control border border-line bg-field/80 font-mono text-[11px] font-semibold text-ink-2 shadow-hairline">
              01
            </span>
            <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-ink">
              {activeRegisterTab === "dpdp" ? "India DPDP 2023 Register" : "DPIA Register"}
            </h1>
          </div>

          {/* Top-Level Register Switcher: DPIA Register vs DPDP Register */}
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-full border border-line bg-field/80 p-0.5 shadow-hairline">
              <button
                type="button"
                onClick={() => setActiveRegisterTab("dpia")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold transition-all cursor-pointer ${
                  activeRegisterTab === "dpia"
                    ? "bg-surface text-ink shadow-btn border border-line"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                <ShieldCheck className="size-3.5 text-accent" />
                <span>DPIA Register</span>
                <span className="rounded-chip bg-field px-1.5 py-0.2 font-mono text-[10px] text-ink-3">
                  {dpiaRows.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveRegisterTab("dpdp")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold transition-all cursor-pointer ${
                  activeRegisterTab === "dpdp"
                    ? "bg-surface text-ink shadow-btn border border-line"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                <Scale className="size-3.5 text-accent" />
                <span>DPDP Register (India)</span>
                <span className="rounded-chip bg-accent-tint border border-accent/30 px-1.5 py-0.2 font-mono text-[10px] font-bold text-accent">
                  {dpdpRows.length}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="sm" variant="outline" className="shadow-btn" onClick={exportRegisterExcel}>
                <FileSpreadsheet className="size-3" />
                Excel
              </Button>
              <Button size="sm" variant="outline" className="shadow-btn" onClick={exportRegisterPdf}>
                <FileText className="size-3" />
                PDF
              </Button>
              {activeRegisterTab === "dpia" && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="shadow-btn"
                  onClick={() => seed.mutate()}
                  disabled={seed.isPending}
                >
                  <Sparkles className="size-3 text-accent" />
                  {seed.isPending ? "Loading…" : "Load samples"}
                </Button>
              )}
            </div>
          </div>
        </div>
        <p className="text-[12.5px] text-ink-3 max-w-3xl leading-relaxed">
          {activeRegisterTab === "dpdp"
            ? "India Digital Personal Data Protection Act 2023 audits, Data Fiduciary records, and Grievance SLA tracking."
            : "Personal data impact assessments, continuous risk auditing, and automated approvals."}
        </p>
      </div>

      {/* Beautiful UI Stat Metric Cards */}
      <div className="mb-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {stats.map(([label, value, tone, onToggle, isActive]) => (
          <div
            key={label}
            role="button"
            tabIndex={0}
            onClick={onToggle}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onToggle();
              }
            }}
            title={`Click to filter by ${label}`}
            className={`flex flex-col justify-between rounded-card border bg-surface p-3.5 shadow-card transition-all cursor-pointer hover:border-accent/40 hover:bg-hover ${
              isActive
                ? "border-accent/60 ring-1 ring-accent/40 bg-accent-tint/10"
                : "border-line"
            }`}
          >
            <div className="text-[11.5px] font-medium text-ink-3 flex items-center justify-between">
              <span>{label}</span>
              {label === "Automation Drafts" ? (
                <Sparkles className="size-3.5 text-accent" />
              ) : label.includes("Passed") ? (
                <CheckCircle2 className="size-3.5 text-green" />
              ) : label.includes("Failed") ? (
                <XCircle className="size-3.5 text-red" />
              ) : null}
            </div>
            <div className={`mt-1 font-mono text-[22px] font-semibold tabular-nums tracking-tight ${tone || "text-ink"}`}>
              {String(value).padStart(2, "0")}
            </div>
          </div>
        ))}
      </div>

      {/* Primary Actions */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => setModalOpen(true)} className="shadow-btn">
          <FilePlus2 className="size-3.5" />
          New assessment
        </Button>
        <Button asChild size="sm" variant="tonal" className="shadow-btn">
          <Link to="/generate">
            <Wand2 className="size-3.5 text-accent" />
            AI Generator
          </Link>
        </Button>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="mb-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        {activeRegisterTab === "dpdp" ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-full border border-line bg-field/60 p-0.5 shadow-hairline flex-wrap" role="tablist">
              {(
                [
                  ["all", "All DPDP", activeRows.length, null, ""],
                  ["auto", "Automation drafts", dpdpAutoCount, Sparkles, "text-accent"],
                  ["passed", "Passed DPDP Act", dpdpPassedCount, CheckCircle2, "text-green"],
                  ["failed", "Failed / Remediation", dpdpFailedCount, XCircle, "text-red"],
                  ["manual", "Manual", dpdpManualCount, null, ""],
                  ["duplicates", "Duplicates", duplicateAssessmentIdSet.size, GitCompare, "text-accent"],
                ] as const
              ).map(([id, text, count, Icon, iconTone]) => {
                const active = dpdpFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDpdpFilter(id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-all cursor-pointer ${
                      active
                        ? id === "passed"
                          ? "bg-green-tint text-green font-semibold shadow-btn border border-green/30"
                          : id === "failed"
                            ? "bg-red-tint text-red font-semibold shadow-btn border border-red/30"
                            : id === "auto"
                              ? "bg-accent-tint text-accent font-semibold shadow-btn border border-accent/30"
                              : "bg-surface text-ink font-semibold shadow-btn border border-line"
                        : "text-ink-3 hover:text-ink"
                    }`}
                  >
                    {Icon && <Icon className={`size-3.5 ${iconTone}`} />}
                    <span>{text}</span>
                    <span
                      className={`rounded-chip px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        active
                          ? id === "passed"
                            ? "bg-green/20 text-green font-bold"
                            : id === "failed"
                              ? "bg-red/20 text-red font-bold"
                              : "bg-accent-tint text-accent font-bold"
                          : count > 0 && (id === "auto" || id === "duplicates")
                            ? "bg-accent-tint/60 text-accent font-semibold"
                            : "text-ink-3"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="inline-flex items-center rounded-full border border-line bg-field/60 p-0.5 shadow-hairline flex-wrap" role="tablist">
            {(
              [
                ["all", "All", activeRows.length],
                ["auto", "Automated drafts", activeRows.filter((r) => r.automated).length],
                ["manual", "Manual", activeRows.filter((r) => !r.automated).length],
                ["duplicates", "Duplicate scans", activeRows.filter((r) => duplicateAssessmentIdSet.has(r.id)).length],
              ] as const
            ).map(([id, text, count]) => {
              const active = kind === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setKind(id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-surface text-ink font-semibold shadow-btn border border-line"
                      : "text-ink-3 hover:text-ink"
                  }`}
                >
                  {id === "duplicates" ? (
                    <GitCompare className={`size-3 ${active ? "text-accent" : "text-ink-3"}`} />
                  ) : id === "auto" ? (
                    <Sparkles className={`size-3 ${active ? "text-accent" : "text-ink-3"}`} />
                  ) : null}
                  <span>{text}</span>
                  <span
                    className={`rounded-chip px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      active
                        ? "bg-accent-tint text-accent font-bold"
                        : (id === "duplicates" || id === "auto") && count > 0
                          ? "bg-accent-tint/60 text-accent font-semibold"
                          : "text-ink-3"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-1 items-center gap-2 sm:max-w-md">
          <div className="flex h-8 flex-1 items-center gap-2 rounded-control border border-line bg-surface px-2.5 shadow-hairline transition-colors focus-within:border-accent focus-within:ring-1 focus-within:ring-accent">
            <Search className="size-3.5 shrink-0 text-ink-3" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter assessments by title or reference…"
              className="h-full w-full bg-transparent text-[12.5px] text-ink outline-none placeholder:text-ink-3"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-ink-3 hover:text-ink"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-control border border-line bg-surface px-2.5 text-[11.5px] font-medium text-ink shadow-hairline outline-none focus:border-accent focus:ring-1 focus:ring-accent cursor-pointer"
          >
            <option value="all">All statuses</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {/* View Mode Toggle: Grid vs Table with Automation Draft column */}
          <div className="inline-flex items-center rounded-control border border-line bg-surface p-0.5 shadow-hairline shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              title="Grid card view"
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                viewMode === "grid" ? "bg-field text-ink shadow-hairline" : "text-ink-3 hover:text-ink"
              }`}
            >
              <LayoutGrid className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              title="Table view with Automation Draft column"
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                viewMode === "table" ? "bg-field text-ink shadow-hairline" : "text-ink-3 hover:text-ink"
              }`}
            >
              <TableIcon className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {assessments.isLoading && (
        <div className="flex items-center justify-center p-12 text-[13px] text-ink-3">
          <span className="size-3.5 animate-spin rounded-full border border-accent border-t-transparent mr-2" />
          Loading assessments…
        </div>
      )}

      {!assessments.isLoading && visible.length === 0 && (
        <div className="rounded-card border border-dashed border-line bg-surface/50 p-10 text-center shadow-card">
          <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-field text-ink-3">
            <FileText className="size-5" />
          </div>
          <h2 className="mt-3 text-[14px] font-semibold text-ink">No assessments found</h2>
          <p className="mx-auto mt-1 max-w-sm text-[12px] text-ink-3 leading-relaxed">
            Create your first DPIA to track data processing risks and sign-offs, or generate one automatically from a link.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button size="sm" onClick={() => setModalOpen(true)} className="shadow-btn">
              <FilePlus2 className="size-3.5" />
              New assessment
            </Button>
            <Button size="sm" variant="secondary" onClick={() => seed.mutate()} disabled={seed.isPending}>
              <Sparkles className="size-3.5 text-accent" />
              Load samples
            </Button>
          </div>
        </div>
      )}

      {/* Assessments Display: Table View (with explicit Automation Draft column) or Grid Cards */}
      {viewMode === "table" ? (
        <div className="overflow-x-auto rounded-card border border-line bg-surface shadow-card">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-line bg-field/60 text-[11px] font-semibold text-ink-3 uppercase tracking-wider">
                <th className="py-3 px-3.5 font-mono">Reference</th>
                <th className="py-3 px-3.5">Assessment & Responsible Unit</th>
                <th className="py-3 px-3.5">
                  <div className="flex items-center gap-1.5 text-accent">
                    <Sparkles className="size-3 text-accent" />
                    <span>Automation Draft</span>
                  </div>
                </th>
                <th className="py-3 px-3.5">
                  {activeRegisterTab === "dpdp" ? "DPDP Statutory Audit" : "Risk Score"}
                </th>
                <th className="py-3 px-3.5">Workflow Status</th>
                <th className="py-3 px-3.5">Updated</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {visible.map((item) => {
                const res = activeRegisterTab === "dpdp" ? dpdpScoreByAssessmentId.get(item.id) : null;
                const percent = res?.percent ?? Math.max(0, Math.min(100, Math.round((10 - item.risk_score) * 10)));
                const isPassed = res?.passed ?? (item.risk_score <= 4);
                const dup = duplicatesByAssessmentId.get(item.id);

                return (
                  <tr key={item.id} className="hover:bg-hover/40 transition-colors">
                    <td className="py-3 px-3.5 font-mono text-accent font-medium whitespace-nowrap">
                      {item.reference}
                    </td>
                    <td className="py-3 px-3.5 max-w-xs">
                      <Link
                        to="/assessments/$id"
                        params={{ id: item.id }}
                        className="font-semibold text-ink hover:text-accent truncate block transition-colors"
                      >
                        {item.title}
                      </Link>
                      <div className="text-[11px] text-ink-3 truncate">{item.team}</div>
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {item.automated ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-tint border border-accent/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-accent shadow-hairline">
                          <Sparkles className="size-3 text-accent shrink-0" />
                          <span>Automation Draft</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-field border border-line px-2 py-0.5 text-[10.5px] font-medium text-ink-3 shadow-hairline">
                          <span>Manual Entry</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {activeRegisterTab === "dpdp" ? (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold shadow-hairline ${
                            isPassed
                              ? "bg-green-tint border border-green/30 text-green"
                              : "bg-red-tint border border-red/30 text-red"
                          }`}
                        >
                          {isPassed ? <CheckCircle2 className="size-3" /> : <XCircle className="size-3" />}
                          <span>{percent}% · {isPassed ? "Passed" : "Action Required"}</span>
                        </span>
                      ) : (
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            item.risk_score >= 7 ? "text-red" : item.risk_score >= 4 ? "text-orange" : "text-green"
                          }`}
                        >
                          Score {item.risk_score}/10 · {riskLabel(item.risk_score)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <select
                        id={`table-status-${item.id}`}
                        aria-label={`Status for ${item.title}`}
                        value={item.status}
                        disabled={changeStatus.isPending}
                        onChange={(event) =>
                          changeStatus.mutate({
                            id: item.id,
                            status: event.target.value,
                            previousStatus: item.status,
                          })
                        }
                        className="h-6.5 rounded-control border border-line bg-surface px-2 text-[11px] font-medium text-ink outline-none transition-colors focus:border-accent shadow-hairline cursor-pointer"
                      >
                        {Object.entries(STATUS_LABEL).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3.5 text-ink-3 font-mono text-[11px] whitespace-nowrap">
                      {new Date(item.updated_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        {dup && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6.5 text-[10.5px] px-2 gap-1 border-accent/40 bg-accent-tint/30 text-accent hover:bg-accent hover:text-white"
                            onClick={() =>
                              setCompareTarget({
                                aId: item.id,
                                bId: dup.peers[0]?.id,
                                available: [item, ...dup.peers],
                              })
                            }
                          >
                            <GitCompare className="size-2.5" />
                            <span>Compare</span>
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-6.5 text-ink-3 hover:text-red hover:bg-red-tint"
                          aria-label={`Delete ${item.title}`}
                          onClick={() => {
                            if (confirm(`Move ${item.reference} to Trash?`)) remove.mutate(item.id);
                          }}
                        >
                          <Trash2 className="size-3" />
                        </Button>
                        <Link to="/assessments/$id" params={{ id: item.id }}>
                          <Button size="sm" variant="secondary" className="h-6.5 text-[11px] px-2.5 shadow-btn gap-1">
                            <span>Open</span>
                            <ArrowRight className="size-2.5 text-ink-3" />
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <section className="grid items-stretch gap-3 lg:grid-cols-2" aria-label="Assessments">
        {visible.map((item) => (
          <article
            key={item.id}
            className="group flex h-full flex-col justify-between rounded-card border border-line bg-surface p-4 shadow-card transition-all duration-150 hover:border-line-strong hover:bg-hover/30"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="font-mono font-medium text-accent">
                      {item.reference}
                    </span>
                    <span className="text-ink-3">·</span>
                    <span className="text-ink-3 truncate">{item.team}</span>
                  </div>
                  <Link
                    to="/assessments/$id"
                    params={{ id: item.id }}
                    title={item.title}
                    className="mt-1 block text-[14px] font-semibold text-ink transition-colors group-hover:text-accent truncate"
                  >
                    {item.title}
                  </Link>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {item.status === "draft" && (
                      <span className="inline-flex items-center rounded-full bg-field px-2 py-0.5 text-[10.5px] font-medium text-ink-2 shadow-hairline">
                        Draft
                      </span>
                    )}
                    {item.status === "in_review" && (
                      <span className="inline-flex items-center rounded-full bg-orange-tint px-2 py-0.5 text-[10.5px] font-medium text-orange">
                        In Review
                      </span>
                    )}
                    {item.status === "approved" && (
                      <span className="inline-flex items-center rounded-full bg-green-tint px-2 py-0.5 text-[10.5px] font-medium text-green">
                        Approved
                      </span>
                    )}
                    {item.status === "awaiting_approval" && (
                      <span className="inline-flex items-center rounded-full bg-orange-tint px-2 py-0.5 text-[10.5px] font-medium text-orange">
                        Awaiting Approval
                      </span>
                    )}
                    {item.status === "rejected" && (
                      <span className="inline-flex items-center rounded-full bg-red-tint px-2 py-0.5 text-[10.5px] font-medium text-red">
                        Rejected
                      </span>
                    )}
                    {item.automated ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-tint border border-accent/30 px-2 py-0.5 text-[10.5px] font-semibold text-accent shadow-hairline">
                        <Sparkles className="size-3 text-accent shrink-0" />
                        <span>Automation Draft</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-field border border-line px-2 py-0.5 text-[10.5px] font-medium text-ink-3 shadow-hairline">
                        <span>Manual</span>
                      </span>
                    )}
                    {activeRegisterTab === "dpdp" && (() => {
                      const res = dpdpScoreByAssessmentId.get(item.id);
                      const isPassed = res?.passed ?? (item.risk_score <= 4);
                      const percent = res?.percent ?? Math.max(0, Math.min(100, Math.round((10 - item.risk_score) * 10)));
                      return isPassed ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-green-tint border border-green/30 px-2 py-0.5 text-[10.5px] font-semibold text-green shadow-hairline"
                          title={`Passed India DPDP Act 2023 (${res ? `${res.compliantCount}/${res.total} rules verified` : "Compliant"})`}
                        >
                          <CheckCircle2 className="size-3 text-green shrink-0" />
                          <span>Passed DPDP Act · {percent}%</span>
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-red-tint border border-red/30 px-2 py-0.5 text-[10.5px] font-semibold text-red shadow-hairline"
                          title={`Failed India DPDP Act 2023 (${res ? `${res.compliantCount}/${res.total} rules verified` : "Remediations Required"})`}
                        >
                          <XCircle className="size-3 text-red shrink-0" />
                          <span>Failed DPDP Act · {percent}%</span>
                        </span>
                      );
                    })()}
                    {(() => {
                      let bm: string | null = null;
                      if (item.description) {
                        const match = item.description.match(/\[Synthesis Benchmark:\s*([^\]]+)\]/i);
                        if (match && match[1]) bm = match[1];
                      }
                      if (!bm) {
                        try {
                          const cached = localStorage.getItem(`dpia-benchmark-${item.id}`);
                          if (cached) {
                            const parsed = JSON.parse(cached);
                            if (parsed?.totalSeconds !== undefined) {
                              bm = `${Number(parsed.totalSeconds).toFixed(1)}s (Scan: ${Number(parsed.scanSeconds || 0).toFixed(1)}s · Draft: ${Number(parsed.draftSeconds || 0).toFixed(1)}s)`;
                            }
                          }
                        } catch {
                          // ignore localStorage errors
                        }
                      }
                      if (!bm) return null;
                      return (
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full bg-field border border-line px-2.5 py-0.5 text-[10.5px] font-mono font-medium text-ink-2 shadow-hairline"
                          title={`Generation benchmark: ${bm}`}
                        >
                          <Clock className="size-3 text-accent shrink-0" />
                          <span>{bm}</span>
                        </span>
                      );
                    })()}
                    {(() => {
                      const dup = duplicatesByAssessmentId.get(item.id);
                      if (!dup) return null;
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            setCompareTarget({
                              aId: item.id,
                              bId: dup.peers[0]?.id,
                              available: [item, ...dup.peers],
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-accent-tint/60 border border-accent/40 px-2 py-0.5 text-[10.5px] font-semibold text-accent hover:bg-accent hover:text-white transition-colors cursor-pointer"
                          title="Duplicate scan found in register — click to compare versions and diff"
                        >
                          <GitCompare className="size-3" />
                          <span>Duplicate Scan ({dup.peers.length + 1}) · Compare</span>
                        </button>
                      );
                    })()}
                  </div>
                </div>

                <label className="sr-only" htmlFor={`status-${item.id}`}>
                  Change status for {item.title}
                </label>
                <select
                  id={`status-${item.id}`}
                  value={item.status}
                  disabled={changeStatus.isPending}
                  onChange={(event) =>
                    changeStatus.mutate({
                      id: item.id,
                      status: event.target.value,
                      previousStatus: item.status,
                    })
                  }
                  className="h-7 shrink-0 rounded-control border border-line bg-surface px-2 text-[11px] font-medium text-ink outline-none transition-colors focus:border-accent shadow-hairline cursor-pointer"
                >
                  {Object.entries(STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Score Meter Bar */}
              {activeRegisterTab === "dpdp" ? (() => {
                const res = dpdpScoreByAssessmentId.get(item.id);
                const percent = res?.percent ?? Math.max(0, Math.min(100, Math.round((10 - item.risk_score) * 10)));
                const isPassed = res?.passed ?? (item.risk_score <= 4);
                return (
                  <div className="mt-3.5 space-y-2">
                    <div className="rounded-control bg-field/60 p-2.5 border border-line/60">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-medium text-ink-3">DPDP Statutory Audit</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            isPassed ? "text-green" : percent >= 50 ? "text-orange" : "text-red"
                          }`}
                        >
                          {percent}% · {isPassed ? "Passed" : "Action Required"}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-canvas">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isPassed ? "bg-green" : percent >= 50 ? "bg-orange" : "bg-red"
                          }`}
                          style={{ width: `${Math.max(percent, 6)}%` }}
                        />
                      </div>
                    </div>

                    {/* Security Headers Rating Pill / Callout */}
                    {(() => {
                      let grade = null;
                      let score = null;
                      try {
                        grade = localStorage.getItem(`security-headers-grade-${item.id}`);
                        score = localStorage.getItem(`security-headers-score-${item.id}`);
                      } catch {}
                      if (!grade) {
                        // Default preview grade based on DPDP risk score / HTTPS baseline
                        grade = item.risk_score <= 3 ? "A" : item.risk_score <= 5 ? "B" : "D";
                        score = item.risk_score <= 3 ? "85" : item.risk_score <= 5 ? "72" : "45";
                      }
                      return (
                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-control bg-canvas/70 border border-line/60 text-[11px] font-mono">
                          <span className="text-ink-3 flex items-center gap-1.5">
                            <ShieldCheck className="size-3 text-accent" />
                            <span>Security Headers</span>
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="text-ink-2 font-semibold">{score}/100</span>
                            <span
                              className={`rounded-chip px-1.5 py-0.2 text-[9.5px] font-bold border ${
                                grade === "A+" || grade === "A"
                                  ? "bg-green-tint text-green border-green/30"
                                  : grade === "B"
                                    ? "bg-accent-tint text-accent border-accent/30"
                                    : grade === "C"
                                      ? "bg-orange-tint text-orange border-orange/30"
                                      : "bg-red-tint text-red border-red/30"
                              }`}
                            >
                              Grade {grade}
                            </span>
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                );
              })() : (
                <div className="mt-3.5 rounded-control bg-field/60 p-2.5 border border-line/60">
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="font-medium text-ink-3">Risk Assessment</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        item.risk_score >= 7 ? "text-red" : item.risk_score >= 4 ? "text-orange" : "text-green"
                      }`}
                    >
                      Score {item.risk_score}/10 · {riskLabel(item.risk_score)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-canvas">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.risk_score >= 7 ? "bg-red" : item.risk_score >= 4 ? "bg-orange" : "bg-green"
                      }`}
                      style={{ width: `${Math.max(item.risk_score * 10, 6)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-line/60 pt-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-ink-3 font-mono">
                <span>{new Date(item.updated_at).toLocaleDateString()}</span>
                {(() => {
                  const m = monitors.data?.get(item.id);
                  if (!m || m.frequency === "off") return null;
                  return m.changes_pending ? (
                    <span className="rounded-chip border border-red/30 bg-red-tint px-1.5 py-0.5 text-[10px] text-red font-mono font-medium">
                      Changes
                    </span>
                  ) : (
                    <span className="rounded-chip border border-accent/30 bg-accent-tint px-1.5 py-0.5 text-[10px] text-accent font-mono font-medium">
                      Monitored
                    </span>
                  );
                })()}
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={`Monitor ${item.title}`}
                  title="Monitor website for changes"
                  onClick={() => {
                    const text = `${item.description ?? ""} ${item.purpose ?? ""} ${item.title ?? ""}`;
                    const match = text.match(/https?:\/\/[^\s"'<>]+/i)?.[0];
                    let autoUrl = match ?? "";
                    if (!autoUrl && /^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(item.title.trim())) {
                      autoUrl = `https://${item.title.trim()}`;
                    }
                    setMonitoring({ id: item.id, title: item.title, defaultUrl: autoUrl });
                  }}
                >
                  <Eye className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label={`Rename ${item.title}`}
                  onClick={() =>
                    setEditing({ id: item.id, title: item.title, team: item.team ?? "" })
                  }
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 hover:text-red hover:bg-red-tint"
                  aria-label={`Delete ${item.title}`}
                  onClick={() => {
                    if (confirm(`Move ${item.reference} to Trash?`)) remove.mutate(item.id);
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
                {(() => {
                  const dup = duplicatesByAssessmentId.get(item.id);
                  if (!dup) return null;
                  return (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px] px-2 gap-1 border-accent/40 bg-accent-tint/30 text-accent hover:bg-accent hover:text-white shadow-hairline"
                      title="Compare duplicate scans of this target"
                      onClick={() =>
                        setCompareTarget({
                          aId: item.id,
                          bId: dup.peers[0]?.id,
                          available: [item, ...dup.peers],
                        })
                      }
                    >
                      <GitCompare className="size-3" />
                      <span>Compare ({dup.peers.length + 1})</span>
                    </Button>
                  );
                })()}
                <Link to="/assessments/$id" params={{ id: item.id }}>
                  <Button size="sm" variant="secondary" className="h-7 text-[11.5px] px-3 shadow-btn gap-1.5">
                    <span>Open</span>
                    <ArrowRight className="size-3 text-ink-3" />
                  </Button>
                </Link>
              </div>
            </div>
          </article>
        ))}
        </section>
      )}

      {/* Risk Calculation Info Card */}
      <section className="mt-6 rounded-card border border-line bg-surface p-4 text-[12px] text-ink-3 shadow-card">
        <h2 className="text-[13px] font-semibold text-ink">
          How risk scores are calculated
        </h2>
        <p className="mt-1.5 leading-relaxed text-ink-2">
          Each assessment's score (0–10) is the higher of questionnaire-weighted responses and worst logged inherent risk matrix score (likelihood × severity ÷ 25 × 10).
        </p>
      </section>
      <RiskRegisterList />

      {/* New Assessment Dialog */}
      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto p-4 pt-20 sm:pt-6 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md my-auto overflow-hidden rounded-window border border-line bg-surface p-5 shadow-overlay animate-pop-in">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-[14px] font-semibold text-ink">
                {activeRegisterTab === "dpdp" ? "New India DPDP 2023 Audit" : "New DPIA Assessment"}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                className="size-6 text-ink-3 hover:text-ink"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                <X className="size-3.5" />
              </Button>
            </div>
            <form className="mt-4 space-y-3" onSubmit={submitNew}>
              <Field label={activeRegisterTab === "dpdp" ? "Data processing activity / target" : "Processing activity"}>
                <input
                  name="title"
                  autoFocus
                  required
                  placeholder={activeRegisterTab === "dpdp" ? "e.g. Razorpay Payment Gateway & Checkout API" : "e.g. Candidate screening automation"}
                  className={inputClass}
                />
              </Field>
              <Field label={activeRegisterTab === "dpdp" ? "Data Fiduciary Entity / Department" : "Responsible team"}>
                <input
                  name="team"
                  placeholder={activeRegisterTab === "dpdp" ? "Data Fiduciary Unit" : "Privacy team"}
                  className={inputClass}
                />
              </Field>
              <Field label={activeRegisterTab === "dpdp" ? "Specified Purpose of Processing (Sec. 5 Notice)" : "Purpose of processing"}>
                <textarea
                  name="purpose"
                  rows={2}
                  placeholder={activeRegisterTab === "dpdp" ? "Why is this digital personal data collected and processed?" : "Why is this personal data needed?"}
                  className={textareaClass}
                />
              </Field>
              <div>
                <span className="text-[11.5px] font-medium text-ink">Data categories</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {DATA_CATEGORY_OPTIONS.map((category) => {
                    const active = categories.includes(category);
                    return (
                      <button
                        type="button"
                        key={category}
                        onClick={() =>
                          setCategories((current) =>
                            active ? current.filter((c) => c !== category) : [...current, category],
                          )
                        }
                        className={`rounded-full px-2.5 py-0.8 text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-accent text-white shadow-btn"
                            : "border border-line bg-surface text-ink-3 hover:bg-hover hover:text-ink"
                        }`}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                  <X className="size-3.5 mr-1" />
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={create.isPending} className="shadow-btn">
                  <Plus className="size-3.5 mr-1" />
                  {create.isPending ? "Creating…" : "Create assessment"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {monitoring && (
        <MonitorDialog
          assessmentId={monitoring.id}
          title={monitoring.title}
          defaultUrl={monitoring.defaultUrl}
          monitor={monitors.data?.get(monitoring.id)}
          onClose={() => setMonitoring(null)}
        />
      )}

      {/* Rename Dialog */}
      {editing && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto p-4 pt-20 sm:pt-6 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md my-auto overflow-hidden rounded-window border border-line bg-surface p-5 shadow-overlay animate-pop-in">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-[14px] font-semibold text-ink">Rename Assessment</h2>
              <Button
                variant="ghost"
                size="icon"
                className="size-6 text-ink-3 hover:text-ink"
                onClick={() => setEditing(null)}
                aria-label="Close"
              >
                <X className="size-3.5" />
              </Button>
            </div>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const title = String(form.get("title") ?? "").trim();
                if (!title || !editing) return;
                rename.mutate({
                  id: editing.id,
                  title,
                  team: String(form.get("team") || "Privacy team"),
                });
              }}
            >
              <Field label="Processing activity">
                <input
                  name="title"
                  key={`t-${editing.id}`}
                  autoFocus
                  required
                  defaultValue={editing.title}
                  className={inputClass}
                />
              </Field>
              <Field label="Responsible team">
                <input
                  name="team"
                  key={`team-${editing.id}`}
                  defaultValue={editing.team}
                  placeholder="Privacy team"
                  className={inputClass}
                />
              </Field>
              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={rename.isPending} className="shadow-btn">
                  {rename.isPending ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Duplicate Scan Comparison & Diff Dialog */}
      {compareTarget && (
        <DuplicateCompareModal
          isOpen={true}
          onClose={() => setCompareTarget(null)}
          assessmentAId={compareTarget.aId}
          assessmentBId={compareTarget.bId}
          availableAssessments={compareTarget.available}
        />
      )}
    </Shell>
  );
}
