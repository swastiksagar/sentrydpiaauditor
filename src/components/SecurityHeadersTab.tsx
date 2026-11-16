import { useState, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Lock,
  Globe,
  Sliders,
  Copy,
  Check,
  Search,
  FileSpreadsheet,
  Server,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/dpia";
import { auditSecurityHeaders, type SecurityHeadersAuditResponse } from "@/lib/security-headers.functions";
import type { Grade, HeaderResult } from "@trustyourwebsite/security-headers";

interface SecurityHeadersTabProps {
  assessmentId: string;
  assessmentTitle: string;
  primaryUrl?: string | undefined;
  onGradeAudited?: (grade: Grade, score: number) => void;
}

export function SecurityHeadersTab({
  assessmentId,
  assessmentTitle,
  primaryUrl,
  onGradeAudited,
}: SecurityHeadersTabProps) {
  const auditFn = useServerFn(auditSecurityHeaders);
  const cacheKey = `sentry-security-headers-${assessmentId}`;

  const [inputUrl, setInputUrl] = useState(() => {
    if (primaryUrl && primaryUrl.startsWith("http")) return primaryUrl;
    try {
      const saved = localStorage.getItem(cacheKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.url) return parsed.url;
      }
    } catch {}
    return primaryUrl || "";
  });

  const [auditData, setAuditData] = useState<SecurityHeadersAuditResponse | null>(() => {
    try {
      const saved = localStorage.getItem(cacheKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });

  const [filter, setFilter] = useState<"all" | "fail" | "warn" | "pass">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedHeader, setCopiedHeader] = useState<string | null>(null);

  const scanMutation = useMutation({
    mutationFn: async (urlToScan: string) => {
      const res = await auditFn({ data: { url: urlToScan } });
      return res;
    },
    onSuccess: (res) => {
      setAuditData(res);
      try {
        localStorage.setItem(cacheKey, JSON.stringify(res));
      } catch {}
      if (res.error) {
        toast.error(`Scan failed: ${res.error}`);
      } else {
        toast.success(`Security headers graded: ${res.grade} (${res.score}/100)`);
        onGradeAudited?.(res.grade, res.score);
      }
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to audit security headers");
    },
  });

  function handleScan() {
    const target = inputUrl.trim();
    if (!target) {
      toast.error("Please enter a valid website URL or domain");
      return;
    }
    scanMutation.mutate(target);
  }

  function copyText(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedHeader(id);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedHeader(null), 2000);
  }

  function exportCsv() {
    const list = auditData?.headers ?? [];
    if (list.length === 0) {
      toast.info("No security headers data to export");
      return;
    }
    const headers = [
      "Header Name",
      "Status",
      "Score",
      "Max Score",
      "Severity",
      "Observed Value",
      "Finding Message",
      "Remediation Guidance",
    ];
    const rows = list.map((h) => [
      `"${h.name.replace(/"/g, '""')}"`,
      `"${h.status.toUpperCase()}"`,
      h.score,
      h.maxScore,
      `"${h.severity.toUpperCase()}"`,
      `"${(h.value ?? "").replace(/"/g, '""')}"`,
      `"${(h.message ?? "").replace(/"/g, '""')}"`,
      `"${(h.remediation ?? "").replace(/"/g, '""')}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    downloadBlob(
      new Blob([csvContent], { type: "text/csv;charset=utf-8;" }),
      `security-headers-${assessmentId.slice(0, 8)}.csv`,
    );
    toast.success("Exported CSV");
  }

  const gradeBadgeClasses: Record<Grade, string> = {
    "A+": "bg-green-tint text-green border-green/40 shadow-xs",
    A: "bg-green-tint text-green border-green/30 shadow-xs",
    B: "bg-accent-tint text-accent border-accent/30 shadow-xs",
    C: "bg-orange-tint text-orange border-orange/30 shadow-xs",
    D: "bg-red-tint text-red border-red/30 shadow-xs",
    F: "bg-red text-white border-red shadow-xs",
  };

  const headers = auditData?.headers ?? [];
  const passCount = headers.filter((h) => h.status === "pass").length;
  const warnCount = headers.filter((h) => h.status === "warn").length;
  const failCount = headers.filter((h) => h.status === "fail").length;
  const totalEvaluated = headers.length || 6;

  const filteredHeaders = useMemo(() => {
    return headers.filter((h) => {
      const matchFilter = filter === "all" || h.status === filter;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        h.name.toLowerCase().includes(q) ||
        (h.value ?? "").toLowerCase().includes(q) ||
        (h.message ?? "").toLowerCase().includes(q) ||
        (h.remediation ?? "").toLowerCase().includes(q);
      return matchFilter && matchSearch;
    });
  }, [headers, filter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* 1. Standard 4-Stat Metrics Row (Identical structure to VendorsTab) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
              Total Headers
            </span>
            <Server className="size-3.5 text-accent" />
          </div>
          <div className="mt-2 text-2xl font-mono font-semibold text-ink tabular-nums">
            {totalEvaluated}
          </div>
          <span className="text-[11px] text-ink-3">Perimeter defenses checked</span>
        </div>

        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
              Passed Headers
            </span>
            <CheckCircle2 className="size-3.5 text-green" />
          </div>
          <div className="mt-2 text-2xl font-mono font-semibold text-green tabular-nums">
            {passCount}
          </div>
          <span className="text-[11px] text-ink-3">Hardened & fully satisfied</span>
        </div>

        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
              Deficiencies
            </span>
            <AlertTriangle className="size-3.5 text-orange" />
          </div>
          <div className="mt-2 text-2xl font-mono font-semibold text-orange tabular-nums">
            {warnCount}
          </div>
          <span className="text-[11px] text-ink-3">Permissive or partial directives</span>
        </div>

        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
              Critical Missing
            </span>
            <XCircle className="size-3.5 text-red" />
          </div>
          <div className="mt-2 text-2xl font-mono font-semibold text-red tabular-nums">
            {failCount}
          </div>
          <span className="text-[11px] text-ink-3">Absent HTTP security headers</span>
        </div>
      </div>

      {/* 2. Overview / Score Bar Card (Identical layout to ComplianceTab Overview) */}
      <div className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-control bg-accent-tint text-accent border border-accent/30 shadow-hairline">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
                  HTTP Perimeter Hardening
                </div>
                <span className="rounded-chip border border-accent/30 bg-accent-tint px-2 py-0.5 font-mono text-[9px] font-bold text-accent">
                  @trustyourwebsite Engine
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-semibold text-ink tracking-tight leading-snug mt-0.5">
                Security Headers Audit & Technical Safeguards (DPDP Sec. 8(5))
              </h2>
            </div>
          </div>

          {/* Quick Score Badge on Top Right */}
          {auditData && !auditData.error ? (
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div className="font-mono text-[10px] uppercase text-ink-3">Audit Score</div>
                <div className="font-mono text-2xl font-bold text-ink leading-none mt-0.5">
                  {auditData.score}
                  <span className="text-xs text-ink-3 font-normal">/100</span>
                </div>
              </div>
              <div
                className={`grid size-11 place-items-center rounded-card border font-mono text-xl font-black ${
                  gradeBadgeClasses[auditData.grade] || "bg-field text-ink border-line"
                }`}
              >
                {auditData.grade}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-control border border-line bg-field/40 px-3 py-1.5 text-xs text-ink-3 font-mono">
              <Info className="size-3.5 text-accent" />
              <span>Audit pending execution</span>
            </div>
          )}
        </div>

        {/* Progress Bar & Subtitle */}
        {auditData && !auditData.error && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-ink-2">Perimeter Hardening Level:</span>
              <span className="font-semibold text-ink">
                {auditData.score}% ({passCount} of {headers.length} satisfied)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-field overflow-hidden">
              <div
                className={`h-full transition-all duration-500 rounded-full ${
                  auditData.score >= 80
                    ? "bg-green"
                    : auditData.score >= 50
                      ? "bg-orange"
                      : "bg-red"
                }`}
                style={{ width: `${Math.max(5, auditData.score)}%` }}
              />
            </div>
          </div>
        )}

        {/* Endpoint Input & Audit Execution Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-3">
              <Globe className="size-3.5" />
            </div>
            <input
              type="text"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="https://your-domain.com or target service URL"
              className="h-8 w-full pl-9 pr-3 rounded-control border border-line bg-canvas font-mono text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent shadow-hairline"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleScan();
              }}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              onClick={handleScan}
              disabled={scanMutation.isPending}
              className="rounded-control shadow-btn text-xs active:scale-[0.97]"
            >
              <RefreshCw className={`size-3 ${scanMutation.isPending ? "animate-spin" : ""}`} />
              <span>{scanMutation.isPending ? "Auditing…" : "Run Security Audit"}</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={exportCsv}
              disabled={headers.length === 0}
              className="rounded-control shadow-btn text-xs active:scale-[0.97]"
            >
              <FileSpreadsheet className="size-3" />
              <span>Export CSV</span>
            </Button>
          </div>
        </div>

        {/* TLS Edge Encryption Badge if verified */}
        {auditData?.tlsVersion && (
          <div className="flex items-center gap-2 rounded-control bg-field/40 border border-line/60 px-3 py-1.5 text-xs font-mono">
            <Lock className="size-3.5 text-green" />
            <span className="text-ink-3">Edge TLS Protocol:</span>
            <span className="font-semibold text-green">{auditData.tlsVersion}</span>
            <span className="text-ink-3 ml-auto text-[11px]">Enforces Encrypted In-Transit Safeguards</span>
          </div>
        )}
      </div>

      {/* 3. Action / Search & Filter Bar (Identical styling to VendorsTab & ComplianceTab) */}
      <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between shadow-card">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-ink-3" />
          <input
            type="text"
            placeholder="Search header, directive or remediation…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 w-44 sm:w-64 rounded-control border border-line bg-canvas pl-8 pr-3 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent shadow-hairline"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar whitespace-nowrap rounded-full border border-line bg-field/60 p-0.5 shadow-hairline">
          {(
            [
              { id: "all", label: `All (${headers.length || 6})` },
              { id: "fail", label: `Critical / Missing (${failCount})` },
              { id: "warn", label: `Warnings (${warnCount})` },
              { id: "pass", label: `Passed (${passCount})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                filter === item.id
                  ? "bg-surface text-ink font-semibold shadow-btn border border-line"
                  : "text-ink-3 hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Information Disclosure Warnings (Server banners, X-Powered-By leaks) */}
      {auditData && auditData.infoDisclosure.length > 0 && (
        <div className="rounded-card border border-orange/30 bg-orange-tint/20 p-4 space-y-2.5 shadow-hairline">
          <div className="flex items-center gap-2 text-orange font-mono text-xs font-bold uppercase tracking-wider">
            <AlertTriangle className="size-4 shrink-0" />
            <span>Information Disclosure Risk Identified ({auditData.infoDisclosure.length} Header Leaks)</span>
          </div>
          <div className="space-y-1.5">
            {auditData.infoDisclosure.map((info, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-control bg-surface border border-orange/20 text-xs font-mono shadow-hairline"
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-ink">{info.name}:</span>
                  <span className="text-orange">{info.value}</span>
                </div>
                <span className="text-ink-3 text-[11px]">{info.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Header Results Cards List */}
      {auditData && filteredHeaders.length > 0 && (
        <div className="space-y-3">
          {filteredHeaders.map((header) => {
            const isPass = header.status === "pass";
            const isWarn = header.status === "warn";
            const isFail = header.status === "fail";

            return (
              <div
                key={header.name}
                className={`rounded-card border p-4 sm:p-5 transition-all shadow-card space-y-3 bg-surface ${
                  isPass
                    ? "border-green/30"
                    : isWarn
                      ? "border-orange/30"
                      : "border-red/30"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded-chip border px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase ${
                        isPass
                          ? "border-green/40 bg-green-tint text-green"
                          : isWarn
                            ? "border-orange/40 bg-orange-tint text-orange"
                            : "border-red/40 bg-red-tint text-red"
                      }`}
                    >
                      {header.status.toUpperCase()}
                    </span>
                    <span className="font-mono text-xs font-bold text-ink">{header.name}</span>
                    <span className="rounded-chip border border-line bg-field/60 px-1.5 py-0.5 font-mono text-[9px] text-ink-3 uppercase">
                      Severity: {header.severity}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="text-ink-3 text-[11px]">Score:</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        header.score === header.maxScore ? "text-green" : header.score > 0 ? "text-orange" : "text-red"
                      }`}
                    >
                      {header.score}/{header.maxScore} pts
                    </span>
                  </div>
                </div>

                <p className="text-xs text-ink-2 leading-relaxed">{header.message}</p>

                {header.value && (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-control bg-canvas border border-line font-mono text-[11px] text-ink shadow-hairline">
                    <span className="truncate">{header.value}</span>
                    <button
                      type="button"
                      onClick={() => copyText(header.value!, header.name)}
                      className="text-ink-3 hover:text-accent p-1 shrink-0 cursor-pointer"
                      title="Copy header value"
                    >
                      {copiedHeader === header.name ? (
                        <Check className="size-3.5 text-green" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </button>
                  </div>
                )}

                {header.remediation && (
                  <div className="flex items-start gap-2 pt-1 text-[11.5px] rounded-control bg-field/40 p-2.5 border border-line/60">
                    <span className="font-mono font-semibold text-orange shrink-0">Remediation:</span>
                    <span className="text-ink leading-relaxed font-sans">{header.remediation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Empty State when no scan run yet */}
      {!auditData && !scanMutation.isPending && (
        <div className="rounded-card border border-dashed border-line bg-surface/40 p-8 text-center space-y-3 shadow-card">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-accent-tint text-accent border border-accent/20">
            <ShieldCheck className="size-6" />
          </div>
          <h3 className="font-semibold text-sm text-ink">No Security Headers Scan Recorded Yet</h3>
          <p className="text-xs text-ink-3 max-w-md mx-auto leading-relaxed">
            Run an automated audit on your target web endpoints to inspect and grade HSTS, Content-Security-Policy (CSP), X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and TLS edge configurations.
          </p>
          <Button
            size="sm"
            onClick={handleScan}
            className="rounded-control shadow-btn text-xs active:scale-[0.97]"
          >
            <RefreshCw className="size-3.5" />
            <span>Audit {inputUrl || "Primary URL"} Now</span>
          </Button>
        </div>
      )}
    </div>
  );
}
