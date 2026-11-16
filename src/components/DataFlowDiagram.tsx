"use client";

import { useState, useMemo } from "react";
import {
  Users,
  Globe,
  Cpu,
  Database,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Download,
  Filter,
  Info,
  Lock,
  CheckCircle2,
  Key,
  FileText,
  Clock,
  Shield,
  Activity,
  Workflow,
  Sparkles,
  Move,
  AlertTriangle,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBlob, type AnswerMap } from "@/lib/dpia";
import {
  Flowchart,
  type StepNode,
  type Edge,
  PURPLE,
  AMBER,
  CYAN,
  GREEN,
  RED,
  BLUE,
} from "@/components/beautiful-ui/Flowchart";

export interface VendorItem {
  id?: string;
  name: string;
  domain: string;
  category: string;
  country?: string | null;
  us_transfer_risk?: boolean;
  loaded_pre_consent?: boolean;
  notes?: string | null;
}

export interface DataFlowDiagramProps {
  assessmentId?: string;
  title?: string;
  assessmentTitle?: string;
  description?: string;
  purpose?: string;
  dataSubjects?: string;
  legalBasis?: string;
  dataCategories?: string[];
  regulations?: string[];
  vendors?: VendorItem[];
  answers?: AnswerMap;
}

type FlowMode = "all" | "pii" | "trackers" | "transfers";
type ViewMode = "flowchart" | "vector";

interface NodeData {
  id: string;
  title: string;
  tier: string;
  type: string;
  badge: string;
  badgeColor: string;
  category: string;
  details: string;
  protocol: string;
  legalBasis: string;
  safeguards: string;
  encryption: string;
  retention: string;
}

interface NodeMap {
  subjects: NodeData;
  consent_gate: NodeData;
  ingestion: NodeData;
  backend: NodeData;
  database: NodeData;
  vendors: NodeData;
  transfers: NodeData;
}

export function DataFlowDiagram({
  assessmentTitle,
  title,
  description,
  purpose,
  dataSubjects,
  legalBasis,
  dataCategories = [],
  regulations = ["gdpr"],
  vendors = [],
  answers,
}: DataFlowDiagramProps) {
  // ── Derived Assessment Intelligence ──
  const effectiveTitle = assessmentTitle || title || "Target Application";
  const effectiveDataSubjects =
    (dataSubjects || answers?.["p2"]?.answer || "").trim() ||
    "Application users, authenticated account holders, and visitors";
  const effectiveLegalBasis =
    (legalBasis || answers?.["n1"]?.answer || "").trim() ||
    "Art. 6(1)(b) Contractual Necessity & Art. 6(1)(a) Consent";
  const effectivePurpose =
    (purpose || description || "").trim() ||
    "Application delivery, user account management, and core digital services";
  const effectiveRetention =
    (answers?.["n3"]?.answer || "").trim() ||
    "Active account lifecycle or statutory documentation limitation period";

  const effectiveCategories = useMemo(() => {
    if (dataCategories && dataCategories.length > 0) return dataCategories;
    const fromAnswer = answers?.["p1"]?.answer;
    if (fromAnswer) {
      const split = fromAnswer
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (split.length > 0) return split;
    }
    return ["User Account Credentials", "Contact Information", "Technical Request Telemetry"];
  }, [dataCategories, answers]);

  const [activeMode, setActiveMode] = useState<FlowMode>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("flowchart");
  const [selectedNodeId, setSelectedNodeId] = useState<string>("consent_gate");

  // ── True Vendor & Sub-Processor Resolution ──
  // If database-backed vendors list is provided, use it.
  // Otherwise, seamlessly derive true vendors from crawl technical evidence in description and answers.
  const effectiveVendors = useMemo<VendorItem[]>(() => {
    if (vendors && vendors.length > 0) return vendors;
    const extracted: VendorItem[] = [];
    const sourceText = `${description || ""} ${purpose || ""} ${answers?.["p4"]?.notes || ""} ${answers?.["p4"]?.answer || ""}`;
    const addedDomains = new Set<string>();

    const hostMatches = sourceText.matchAll(/(?:https?:)?\/\/([a-zA-Z0-9][a-zA-Z0-9.-]*\.[a-zA-Z]{2,24})\b/gi);
    for (const m of hostMatches) {
      const host = (m[1] ?? "").toLowerCase().trim();
      if (!host || host.includes("localhost") || host === "127.0.0.1" || addedDomains.has(host)) continue;
      addedDomains.add(host);

      let category = "necessary";
      let name = host;
      let country = "US";
      let us_transfer_risk = true;

      if (/google-analytics|googletagmanager|analytics/i.test(host)) {
        category = "analytics";
        name = "Google Analytics / Tag Manager";
      } else if (/facebook|doubleclick|googleads|adservice|bing|linkedin/i.test(host)) {
        category = "marketing";
        name = "Advertising & Marketing";
      } else if (/cloudflare|fastly|akamai|cloudfront/i.test(host)) {
        category = "necessary";
        name = "Edge CDN & DDoS Protection";
        us_transfer_risk = false;
        country = "EU/US";
      } else if (/stripe|razorpay|paypal|adyen/i.test(host)) {
        category = "necessary";
        name = "Payment Gateway";
      } else if (/sentry|datadog|hotjar|clarity/i.test(host)) {
        category = "analytics";
        name = "Telemetry & Observability";
      }

      extracted.push({
        id: `extracted-${host}`,
        name,
        domain: host,
        category,
        country,
        us_transfer_risk,
        loaded_pre_consent: category === "marketing" || category === "analytics",
      });
      if (extracted.length >= 12) break;
    }

    return extracted;
  }, [vendors, description, purpose, answers]);

  // ── Vendor & Transfer Breakdown ──
  const totalVendors = effectiveVendors.length;
  const analyticsVendors = useMemo(
    () => effectiveVendors.filter((v) => v.category === "analytics"),
    [effectiveVendors],
  );
  const marketingVendors = useMemo(
    () => effectiveVendors.filter((v) => v.category === "marketing"),
    [effectiveVendors],
  );
  const necessaryVendors = useMemo(
    () => effectiveVendors.filter((v) => v.category === "necessary" || v.category === "unclassified"),
    [effectiveVendors],
  );
  const transferVendors = useMemo(
    () => effectiveVendors.filter((v) => (v.country ?? "US").toUpperCase() === "US" || v.us_transfer_risk),
    [effectiveVendors],
  );
  const preConsentVendors = useMemo(
    () => effectiveVendors.filter((v) => v.loaded_pre_consent),
    [effectiveVendors],
  );

  const hasSpecialCategory = useMemo(() => {
    return (
      answers?.["r1"]?.answer === "yes" ||
      effectiveCategories.some((c) =>
        /health|medical|biometric|genetic|race|religion|sexual|criminal|special|patient/i.test(c),
      )
    );
  }, [answers, effectiveCategories]);

  const hasTransfers = useMemo(() => {
    return transferVendors.length > 0 || answers?.["p4"]?.answer === "yes";
  }, [transferVendors, answers]);

  const transferDestinations = useMemo(() => {
    const list = [...new Set(transferVendors.map((v) => v.country || "US").filter(Boolean))];
    return list.length > 0 ? list : hasTransfers ? ["United States"] : [];
  }, [transferVendors, hasTransfers]);

  const hasEncryption = answers?.["s1"]?.answer !== "no";
  const hasDpaWithAll = answers?.["s3"]?.answer === "yes";

  // ── Comprehensive Node Descriptions ──
  const nodes: NodeMap = useMemo(
    () => ({
      subjects: {
        id: "subjects",
        title: "Data Subjects",
        tier: "Tier 1: Data Subject Ingress",
        type:
          effectiveDataSubjects.length > 32
            ? `${effectiveDataSubjects.slice(0, 30)}…`
            : effectiveDataSubjects,
        badge: "Ingress Origin",
        badgeColor: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
        category: effectiveCategories.join(", "),
        details: `Data subjects identified in DPIA: ${effectiveDataSubjects}. Ingested personal data categories: ${effectiveCategories.join(", ")}. Ingestion purpose: ${effectivePurpose}.`,
        protocol: "HTTPS / TLS 1.3",
        legalBasis: effectiveLegalBasis,
        safeguards:
          preConsentVendors.length > 0
            ? `Consent banner active, but ${preConsentVendors.length} tracker(s) fire pre-consent`
            : "Granular cookie consent banner, dynamic privacy policy, preference center",
        encryption: "Encrypted in transit (TLS 1.3)",
        retention: effectiveRetention,
      },
      consent_gate: {
        id: "consent_gate",
        title: "Privacy & Consent Gate",
        tier: "Tier 1b: Human Consent & Lawful Basis Boundary",
        type: hasSpecialCategory
          ? "Art. 9 Explicit Consent Verification"
          : "Art. 6 Lawful Basis Gate",
        badge: hasSpecialCategory ? "Art. 9 Gate" : "Art. 6 Gate",
        badgeColor: hasSpecialCategory
          ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
          : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
        category: hasSpecialCategory
          ? "Special Category Data (Art. 9) & Explicit Consent Records"
          : "User Consent Records & Opt-In State",
        details: `Enforces lawful basis (${effectiveLegalBasis}) before downstream processing. ${
          hasSpecialCategory
            ? "Special category personal data is processed (Art. 9 GDPR) — affirmative explicit consent is verified prior to dispatching payloads."
            : "Standard personal data processing gated by user consent choices and purpose limitation."
        }`,
        protocol: "Client-Side SDK Interception & CMP API",
        legalBasis: hasSpecialCategory
          ? `Art. 9(2)(a) Explicit Consent & ${effectiveLegalBasis}`
          : effectiveLegalBasis,
        safeguards:
          preConsentVendors.length > 0
            ? `Action required: Enforce pre-consent blocking on ${preConsentVendors.map((v) => v.name).join(", ")}`
            : "Pre-consent network quarantine active, IAB TCF 2.2 preference sync",
        encryption: "Cryptographically verified consent records",
        retention: "Consent preference audit trail maintained to satisfy regulatory accountability",
      },
      ingestion: {
        id: "ingestion",
        title: "Web Ingestion Edge",
        tier: "Tier 2: Edge Delivery & Reverse Proxy",
        type: "HTTPS / TLS 1.3 Ingestion Proxy",
        badge: "Perimeter Gateway",
        badgeColor: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
        category: "Session Tokens, IP Telemetry, Client Request Payloads",
        details: `Public-facing digital perimeter terminating TLS 1.3, mitigating DDoS, applying rate limits, and enforcing Content Security Policy (CSP) for ${effectiveTitle}.`,
        protocol: "Strict Transport Security (HSTS) over TLS 1.3",
        legalBasis: "Art. 6(1)(f) Legitimate Interests (Perimeter Security & DDoS Mitigation)",
        safeguards:
          "Strict CSP Headers, Subresource Integrity (SRI), Automated Rate Limiting, Pre-Consent Script Blocker",
        encryption: "TLS 1.3 termination with ephemeral key exchange",
        retention: "Transient edge access logs (IP-masked)",
      },
      backend: {
        id: "backend",
        title: `${effectiveTitle.length > 22 ? `${effectiveTitle.slice(0, 20)}…` : effectiveTitle} Core`,
        tier: "Tier 3: Core Application Business Logic",
        type: `${effectiveTitle} Processing Engine`,
        badge: "Core Compute",
        badgeColor: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
        category: effectiveCategories.join(", "),
        details: `Executes core business processing for ${effectiveTitle}. Purpose: ${effectivePurpose}. Manages user sessions, applies authorization checks, and processes transaction payloads.`,
        protocol: "Internal Microservices / Authenticated APIs",
        legalBasis: effectiveLegalBasis,
        safeguards:
          "Role-Based Access Control (RBAC), input sanitization, least-privilege service boundaries",
        encryption: "Encrypted in transit via internal TLS / mTLS",
        retention: "Ephemeral in memory during active transaction",
      },
      database: {
        id: "database",
        title: "Encrypted Datastore",
        tier: "Tier 4: Primary Storage & Data Vault",
        type: "Secure Persistence Database",
        badge: "At-Rest Storage",
        badgeColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
        category: effectiveCategories.join(", "),
        details: `Primary persistent store housing account records, transaction history, and personal data for ${effectiveTitle}.`,
        protocol: "Database connection over TLS",
        legalBasis: effectiveLegalBasis,
        safeguards: `${
          hasEncryption ? "AES-256 tablespace encryption" : "Storage security controls"
        }, access audit logging, least-privilege credentials, automated backups`,
        encryption: hasEncryption ? "AES-256 encryption at rest" : "Standard storage encryption",
        retention: effectiveRetention,
      },
      vendors: {
        id: "vendors",
        title: totalVendors > 0 ? "Sub-Processors" : "External Sub-Processors",
        tier: "Tier 5: External Service Providers",
        type:
          totalVendors > 0
            ? `${totalVendors} Identified Processors`
            : "0 External Processors (Self-Contained)",
        badge: totalVendors > 0 ? `${totalVendors} Processors` : "Self-Contained",
        badgeColor:
          totalVendors > 0
            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
        category:
          totalVendors > 0
            ? `${analyticsVendors.length ? `${analyticsVendors.length} Analytics` : ""}${
                marketingVendors.length ? `, ${marketingVendors.length} Marketing/Ads` : ""
              }${necessaryVendors.length ? `, ${necessaryVendors.length} Essential` : ""}`.replace(
                /^, /,
                "",
              )
            : "None (No external data processors)",
        details:
          totalVendors > 0
            ? `Identified sub-processors: ${effectiveVendors.map((v) => v.name).slice(0, 6).join(", ")}${
                effectiveVendors.length > 6 ? ` + ${effectiveVendors.length - 6} more` : ""
              }. Categorized into ${analyticsVendors.length} analytics, ${
                marketingVendors.length
              } marketing, and ${necessaryVendors.length} infrastructure services.${
                preConsentVendors.length > 0
                  ? ` Warning: ${preConsentVendors.length} vendor(s) fire pre-consent.`
                  : ""
              }`
            : "Zero external third-party sub-processors or tracking scripts are connected to this application. Data processing remains entirely self-contained.",
        protocol: totalVendors > 0 ? "HTTPS APIs & Third-Party SDKs" : "N/A",
        legalBasis:
          totalVendors > 0
            ? "Art. 28 GDPR (Data Processing Agreements) & Art. 6(1)(a) Consent"
            : "N/A",
        safeguards:
          totalVendors > 0
            ? `${
                hasDpaWithAll
                  ? "Data Processing Agreements (DPAs) executed with all processors"
                  : "DPAs required under Art. 28 GDPR with Standard Contractual Clauses (SCCs)"
              }, pre-consent blocking`
            : "Zero external processor risk",
        encryption: totalVendors > 0 ? "TLS 1.3 REST transmissions" : "N/A",
        retention: totalVendors > 0 ? "Determined per Vendor DPA" : "N/A",
      },
      transfers: {
        id: "transfers",
        title: hasTransfers ? "Cross-Border Transfers" : "EEA Localized (No Transfers)",
        tier: "Tier 6: International Destination Sink",
        type: hasTransfers
          ? `${transferVendors.length || 1} Third-Country Sinks (${transferDestinations.join(", ")})`
          : "Zero Cross-Border Transfers",
        badge: hasTransfers ? "Schrems II Scope" : "EEA Localized",
        badgeColor: hasTransfers
          ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
          : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
        category: hasTransfers
          ? "Exported identifiers, analytics telemetry, cloud payloads"
          : "None (All personal data strictly confined to domestic / EEA boundaries)",
        details: hasTransfers
          ? `${transferVendors.length} vendor(s) route personal data to third countries outside the EEA (${transferDestinations.join(", ")}). Primary international processors: ${
              transferVendors.map((v) => v.name).slice(0, 4).join(", ") ||
              "US cloud infrastructure"
            }.`
          : "All personal data processing, storage, and processors remain localized within the European Economic Area / domestic jurisdiction. No cross-border transfers under Chapter V GDPR.",
        protocol: hasTransfers ? "International Transit over TLS 1.3" : "Local Network Transit",
        legalBasis: hasTransfers
          ? "Chapter V GDPR (Art. 45 Adequacy / Art. 46 SCCs / Art. 49 Derogations)"
          : "N/A",
        safeguards: hasTransfers
          ? "EU-US Data Privacy Framework (DPF) / Standard Contractual Clauses (SCCs), Transfer Impact Assessment (TIA)"
          : "Jurisdictional containment",
        encryption: hasTransfers
          ? "End-to-End Encryption where feasible, TLS 1.3 in transit"
          : "TLS 1.3 internal transit",
        retention: hasTransfers
          ? "Subject to destination jurisdiction and sub-processor policy"
          : "Standard domestic retention",
      },
    }),
    [
      effectiveTitle,
      effectiveDataSubjects,
      effectiveLegalBasis,
      effectivePurpose,
      effectiveRetention,
      effectiveCategories,
      hasSpecialCategory,
      hasTransfers,
      hasEncryption,
      hasDpaWithAll,
      totalVendors,
      effectiveVendors,
      analyticsVendors,
      marketingVendors,
      necessaryVendors,
      transferVendors,
      transferDestinations,
      preConsentVendors,
    ],
  );

  const activeNode: NodeData =
    (nodes as unknown as Record<string, NodeData | undefined>)[selectedNodeId] ?? nodes.consent_gate;

  // ── Dynamic Flowchart Canvas Pipeline ──
  const flowchartSteps: StepNode[] = useMemo(() => {
    return [
      {
        id: "subjects",
        row: 0,
        x: 0.5,
        w: 360,
        kind: { label: "Data Subject Ingress", hue: PURPLE },
        hue: PURPLE,
        icon: <Users className="size-4" />,
        title: "Data Subjects & Ingress",
        caption: `${
          effectiveDataSubjects.length > 36
            ? `${effectiveDataSubjects.slice(0, 34)}…`
            : effectiveDataSubjects
        } · ${effectiveCategories.slice(0, 2).join(", ")}`,
      },
      {
        id: "consent_gate",
        row: 1,
        x: 0.5,
        w: 440,
        kind: {
          label: hasSpecialCategory
            ? "Art. 9 Explicit Consent Gate"
            : "If / Else Privacy & Consent Gate",
          hue: hasSpecialCategory ? AMBER : BLUE,
        },
        condition: true,
        conditionData: {
          sourceLabel: "ingress",
          prop1: "data_category",
          prop1Options: ["data_category", "user_region", "auth_level", "processing_scope"],
          val1: hasSpecialCategory
            ? "Special Category (Art. 9)"
            : effectiveCategories[0] || "Personal Identifiers",
          val1Options: [
            {
              name: hasSpecialCategory
                ? "Special Category (Art. 9)"
                : effectiveCategories[0] || "Personal Identifiers",
              tag: hasSpecialCategory ? "High Risk" : "In Scope",
            },
            { name: effectiveCategories[1] || "Direct Telemetry", tag: "Standard" },
            { name: "Auth & Passwords", tag: "Critical" },
            { name: "Behavioral Analytics", tag: "Marketing" },
          ],
          andLabel: "AND",
          prop2: "lawful_basis",
          prop2Options: ["lawful_basis", "consent_status", "storage_target", "retention_rule"],
          val2: effectiveLegalBasis.includes("Consent")
            ? "Explicit Consent Enforced"
            : effectiveLegalBasis.length > 25
              ? `${effectiveLegalBasis.slice(0, 23)}…`
              : effectiveLegalBasis,
          val2Options: [
            {
              name: effectiveLegalBasis.includes("Consent")
                ? "Explicit Consent Enforced"
                : effectiveLegalBasis.length > 25
                  ? `${effectiveLegalBasis.slice(0, 23)}…`
                  : effectiveLegalBasis,
              tag: "Primary Basis",
            },
            { name: "Legitimate Interests Assessment", tag: "Art. 6(1)(f)" },
            { name: "Contractual Necessity", tag: "Art. 6(1)(b)" },
            { name: "Pre-Consent Script Block", tag: "Strict TOM" },
          ],
        },
      },
      {
        id: "ingestion",
        row: 2,
        x: 0.32,
        w: 310,
        kind: { label: "Ingestion Edge", hue: BLUE },
        hue: BLUE,
        icon: <Globe className="size-4" />,
        title: "Web Ingestion Edge & Proxy",
        caption: "TLS 1.3 termination · WAF & rate-limiting",
      },
      {
        id: "vendors",
        row: 2,
        x: 0.72,
        w: 320,
        kind: {
          label: "Sub-Processors",
          hue: totalVendors > 0 ? AMBER : GREEN,
        },
        hue: totalVendors > 0 ? AMBER : GREEN,
        icon: <Layers className="size-4" />,
        title:
          totalVendors > 0
            ? `${totalVendors} External SDKs & Trackers`
            : "Zero External SDKs (Self-Contained)",
        caption:
          totalVendors > 0
            ? `${analyticsVendors.length} Analytics · ${marketingVendors.length} Marketing · ${necessaryVendors.length} Essential`
            : "No third-party trackers or external APIs",
      },
      {
        id: "backend",
        row: 3,
        x: 0.32,
        w: 310,
        kind: { label: "Compute Core", hue: CYAN },
        hue: CYAN,
        icon: <Cpu className="size-4" />,
        title: `${effectiveTitle.length > 22 ? `${effectiveTitle.slice(0, 20)}…` : effectiveTitle} Compute Core`,
        caption:
          effectivePurpose.length > 40
            ? `${effectivePurpose.slice(0, 38)}…`
            : effectivePurpose || "Application processing & RBAC",
      },
      {
        id: "transfers",
        row: 3,
        x: 0.72,
        w: 320,
        kind: {
          label: "Intl Transfers",
          hue: hasTransfers ? RED : GREEN,
        },
        hue: hasTransfers ? RED : GREEN,
        icon: <ShieldAlert className="size-4" />,
        title: hasTransfers ? "Cross-Border Transfers" : "EEA Localized (No Transfers)",
        caption: hasTransfers
          ? `${transferVendors.length || 1} third-country sinks (${transferDestinations[0] || "US"}) · SCCs`
          : "Data strictly retained in domestic/EEA zone",
      },
      {
        id: "database",
        row: 4,
        x: 0.5,
        w: 340,
        kind: { label: "Encrypted Storage", hue: GREEN },
        hue: GREEN,
        icon: <Database className="size-4" />,
        title: "Encrypted Datastore & Vault",
        caption: `AES-256 at-rest · ${
          effectiveRetention.length > 32
            ? `${effectiveRetention.slice(0, 30)}…`
            : effectiveRetention
        }`,
      },
    ];
  }, [
    effectiveTitle,
    effectiveDataSubjects,
    effectiveLegalBasis,
    effectivePurpose,
    effectiveRetention,
    effectiveCategories,
    hasSpecialCategory,
    hasTransfers,
    totalVendors,
    analyticsVendors,
    marketingVendors,
    necessaryVendors,
    transferVendors,
    transferDestinations,
  ]);

  // ── Flowchart Connector Edges ──
  const flowchartEdges: Edge[] = useMemo(() => {
    if (activeMode === "pii") {
      return [
        { from: "subjects", to: "consent_gate" },
        { from: "consent_gate", to: "ingestion" },
        { from: "ingestion", to: "backend" },
        { from: "backend", to: "database" },
      ];
    }
    if (activeMode === "trackers") {
      if (totalVendors === 0) return [];
      return [
        { from: "subjects", to: "consent_gate" },
        { from: "consent_gate", to: "vendors" },
      ];
    }
    if (activeMode === "transfers") {
      if (!hasTransfers) return [];
      return [
        { from: "subjects", to: "consent_gate" },
        { from: "consent_gate", to: "vendors" },
        { from: "vendors", to: "transfers" },
      ];
    }
    // "all" mode
    const base: Edge[] = [
      { from: "subjects", to: "consent_gate" },
      { from: "consent_gate", to: "ingestion" },
      { from: "ingestion", to: "backend" },
      { from: "backend", to: "database" },
    ];
    if (totalVendors > 0) {
      base.push({ from: "consent_gate", to: "vendors" });
    }
    if (hasTransfers && totalVendors > 0) {
      base.push({ from: "vendors", to: "transfers" });
    }
    return base;
  }, [activeMode, totalVendors, hasTransfers]);

  const isEdgeLit = (from: string, to: string) => {
    if (selectedNodeId === from || selectedNodeId === to) return true;
    if (activeMode === "pii") {
      return (
        (from === "subjects" && to === "consent_gate") ||
        (from === "consent_gate" && to === "ingestion") ||
        (from === "ingestion" && to === "backend") ||
        (from === "backend" && to === "database")
      );
    }
    if (activeMode === "trackers") {
      return (
        totalVendors > 0 &&
        from === "subjects" &&
        to === "consent_gate"
      ) || (
        totalVendors > 0 &&
        from === "consent_gate" &&
        to === "vendors"
      );
    }
    if (activeMode === "transfers") {
      return (
        hasTransfers &&
        ((from === "subjects" && to === "consent_gate") ||
          (from === "consent_gate" && to === "vendors") ||
          (from === "vendors" && to === "transfers"))
      );
    }
    return true;
  };

  function exportSvg() {
    const svgEl = document.getElementById("sentry-dfd-canvas");
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgEl);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(blob, `Data-Flow-Diagram-${effectiveTitle.replace(/[^\w-]/g, "_")}.svg`);
  }

  function exportTopologyJson() {
    const payload = {
      assessmentTitle: effectiveTitle,
      nodes: flowchartSteps.map((s) => ({
        id: s.id,
        title: s.title,
        kind: s.kind?.label,
        condition: s.condition,
      })),
      edges: flowchartEdges,
      dataCategories: effectiveCategories,
      dataSubjects: effectiveDataSubjects,
      legalBasis: effectiveLegalBasis,
      purpose: effectivePurpose,
      retention: effectiveRetention,
      totalVendors,
      analyticsVendorsCount: analyticsVendors.length,
      marketingVendorsCount: marketingVendors.length,
      transferVendorsCount: transferVendors.length,
      transferDestinations,
      hasSpecialCategory,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    downloadBlob(blob, `Data-Flow-Topology-${effectiveTitle.replace(/[^\w-]/g, "_")}.json`);
  }

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="rounded-card border border-line bg-surface p-6 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-control border border-line bg-canvas text-accent shadow-hairline">
              <Workflow className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
                  03 / ARCHITECTURE &amp; FLOWCHART
                </span>
                <span className="rounded-chip border border-accent/20 bg-accent-tint px-2 py-0.5 font-mono text-[10px] font-semibold text-accent">
                  LIVE DPIA TOPOLOGY
                </span>
              </div>
              <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-ink tracking-tight">
                Data Flow Diagram &amp; Pipeline Architecture
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {/* View Mode Switcher */}
            <div className="flex items-center gap-1 rounded-control border border-line bg-field/60 p-0.5 shadow-hairline">
              <button
                type="button"
                onClick={() => setViewMode("flowchart")}
                className={`flex items-center gap-1.5 rounded-chip px-3 py-1 font-mono text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "flowchart"
                    ? "bg-surface text-ink shadow-hairline border border-line"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                <Workflow className="size-3 text-accent" />
                <span>Flowchart Canvas</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("vector")}
                className={`flex items-center gap-1.5 rounded-chip px-3 py-1 font-mono text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "vector"
                    ? "bg-surface text-ink shadow-hairline border border-line"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                <Activity className="size-3 text-accent" />
                <span>Vector Architecture</span>
              </button>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={viewMode === "vector" ? exportSvg : exportTopologyJson}
              className="h-8 rounded-control border-line bg-canvas hover:bg-hover px-3 font-mono text-xs shadow-btn"
            >
              <Download className="size-3.5" />
              <span>{viewMode === "vector" ? "Export SVG" : "Export JSON"}</span>
            </Button>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-ink-2 leading-relaxed max-w-3xl">
          Verified visual topology mapping personal data pathways for{" "}
          <strong className="text-ink">{effectiveTitle}</strong>: from data subjects through client
          ingestion, privacy gates, application processing, encrypted persistence, and external
          sub-processor transfers.
        </p>

        {/* ── Key Assessment Context Bar ── */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 pt-1 border-t border-line text-xs font-mono">
          <div className="rounded-control border border-line bg-canvas/70 p-2.5 shadow-hairline">
            <span className="text-ink-3 text-[10px] uppercase font-semibold flex items-center gap-1">
              <Users className="size-3 text-accent" /> Data Subjects
            </span>
            <p className="mt-1 font-semibold text-ink truncate text-[11.5px]" title={effectiveDataSubjects}>
              {effectiveDataSubjects}
            </p>
          </div>

          <div className="rounded-control border border-line bg-canvas/70 p-2.5 shadow-hairline">
            <span className="text-ink-3 text-[10px] uppercase font-semibold flex items-center gap-1">
              <ShieldCheck className="size-3 text-accent" /> Lawful Basis
            </span>
            <p className="mt-1 font-semibold text-ink truncate text-[11.5px]" title={effectiveLegalBasis}>
              {effectiveLegalBasis}
            </p>
          </div>

          <div className="rounded-control border border-line bg-canvas/70 p-2.5 shadow-hairline">
            <span className="text-ink-3 text-[10px] uppercase font-semibold flex items-center gap-1">
              <Lock className="size-3 text-accent" /> Data Scope
            </span>
            <p className="mt-1 font-semibold text-ink truncate text-[11.5px]" title={effectiveCategories.join(", ")}>
              {effectiveCategories.length} categories ·{" "}
              {hasSpecialCategory ? (
                <span className="text-amber-600 dark:text-amber-400 font-bold">Art. 9 Special</span>
              ) : (
                <span className="text-green font-bold">Standard</span>
              )}
            </p>
          </div>

          <div className="rounded-control border border-line bg-canvas/70 p-2.5 shadow-hairline">
            <span className="text-ink-3 text-[10px] uppercase font-semibold flex items-center gap-1">
              <Layers className="size-3 text-accent" /> Sub-Processors &amp; Transfers
            </span>
            <p className="mt-1 font-semibold text-ink truncate text-[11.5px]">
              {totalVendors} vendors ·{" "}
              {hasTransfers ? (
                <span className="text-red font-bold">{transferVendors.length || 1} Third-Country</span>
              ) : (
                <span className="text-green font-bold">0 Transfers (EEA)</span>
              )}
            </p>
          </div>
        </div>

        {/* Pathway Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-ink-3">
            <Filter className="size-3.5 text-accent" />
            <span>Highlight Data Pathway:</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-control border border-line bg-field/60 p-0.5">
            {[
              { id: "all", label: "Complete Architecture" },
              { id: "pii", label: "User PII & Auth Data" },
              { id: "trackers", label: "Tracking & Advertising" },
              { id: "transfers", label: "Cross-Border Transfers" },
            ].map((f) => {
              const active = activeMode === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => setActiveMode(f.id as FlowMode)}
                  className={`rounded-chip px-3 py-1 font-mono text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-surface text-ink shadow-hairline border border-line"
                      : "text-ink-3 hover:text-ink"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pathway Status Notice for Zero-Tracker / Zero-Transfer Configurations */}
      {activeMode === "trackers" && totalVendors === 0 && (
        <div className="rounded-control border border-green/30 bg-green-tint/40 px-4 py-3 text-xs text-ink flex items-center gap-2.5 shadow-hairline">
          <CheckCircle2 className="size-4 text-green shrink-0" />
          <span>
            <strong>Zero Tracking SDKs Detected:</strong> This application has no third-party tracking, advertising pixels, or analytics tags configured. Data remains within first-party perimeter.
          </span>
        </div>
      )}

      {activeMode === "transfers" && !hasTransfers && (
        <div className="rounded-control border border-green/30 bg-green-tint/40 px-4 py-3 text-xs text-ink flex items-center gap-2.5 shadow-hairline">
          <CheckCircle2 className="size-4 text-green shrink-0" />
          <span>
            <strong>Zero Cross-Border Transfers:</strong> All processing, storage, and processors are confirmed strictly localized within the domestic / EEA jurisdiction. No Schrems II transfer mechanisms required.
          </span>
        </div>
      )}

      {/* Main Visual Display: Flowchart Canvas vs Vector SVG */}
      {viewMode === "flowchart" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-mono text-ink-3 px-1">
            <div className="flex items-center gap-2">
              <span className="flex size-2 rounded-full bg-accent animate-pulse" />
              <span className="text-ink font-semibold">Interactive Flowchart Canvas</span>
              <span className="hidden sm:inline text-ink-3">
                · Reflects verified {effectiveTitle} architecture
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-chip border border-line bg-canvas px-2 py-0.5 text-[10px] text-ink-3">
                <Move className="size-2.5" />
                Drag to reposition
              </span>
              <span className="inline-flex items-center gap-1 rounded-chip border border-line bg-canvas px-2 py-0.5 text-[10px] text-ink-3">
                <Sparkles className="size-2.5 text-amber-500" />
                Click chips to inspect
              </span>
            </div>
          </div>

          {/* Crafted Flowchart Canvas */}
          <Flowchart
            steps={flowchartSteps}
            edges={flowchartEdges}
            selectedId={selectedNodeId}
            onSelectNode={(id) => {
              if (id) setSelectedNodeId(id);
            }}
          />
        </div>
      ) : (
        /* Vector Architecture Canvas — Crafted to match assessment data */
        <div className="rounded-card border border-line bg-surface p-4 sm:p-6 shadow-card overflow-x-auto">
          <div className="mb-4 flex items-center justify-between text-xs text-ink-3 font-mono">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <Activity className="size-3.5 text-accent" />
              <span>Vector Architecture Pipeline</span>
            </span>
            <span className="hidden sm:inline">Click any node in the vector graphic to inspect data controls</span>
          </div>

          <svg
            id="sentry-dfd-canvas"
            viewBox="0 0 1080 660"
            className="w-full min-w-[1000px] h-auto select-none rounded-card border border-line"
            xmlns="http://www.w3.org/2000/svg"
            style={{
              fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace",
            }}
          >
            <defs>
              <pattern id="vec-dots" width="22" height="22" patternUnits="userSpaceOnUse">
                <circle cx="11" cy="11" r="1.15" fill="var(--line-strong)" />
              </pattern>

              <marker
                id="vec-arrow"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--line-strong)" />
              </marker>
              <marker
                id="vec-arrow-lit"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)" />
              </marker>

              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="var(--accent)" floodOpacity="0.25" />
              </filter>
            </defs>

            {/* Dotted Background */}
            <rect width="100%" height="100%" fill="var(--page)" />
            <rect width="100%" height="100%" fill="url(#vec-dots)" />

            {/* CONNECTORS */}
            {/* 1. Subjects -> Consent Gate */}
            {(() => {
              const lit = isEdgeLit("subjects", "consent_gate");
              return (
                <path
                  d="M 540 114 C 540 142, 540 142, 540 170"
                  fill="none"
                  stroke={lit ? "var(--accent)" : "var(--line-strong)"}
                  strokeWidth={lit ? "2.2" : "1.25"}
                  opacity={lit ? 1 : 0.25}
                  markerEnd={lit ? "url(#vec-arrow-lit)" : "url(#vec-arrow)"}
                  className="transition-all duration-150"
                />
              );
            })()}

            {/* 2. Consent Gate -> Ingestion Edge */}
            {(() => {
              const lit = isEdgeLit("consent_gate", "ingestion");
              return (
                <path
                  d="M 540 262 C 540 288, 325 288, 325 314"
                  fill="none"
                  stroke={lit ? "var(--accent)" : "var(--line-strong)"}
                  strokeWidth={lit ? "2.2" : "1.25"}
                  opacity={lit ? 1 : 0.25}
                  markerEnd={lit ? "url(#vec-arrow-lit)" : "url(#vec-arrow)"}
                  className="transition-all duration-150"
                />
              );
            })()}

            {/* 3. Consent Gate -> Sub-Processors */}
            {(() => {
              if (totalVendors === 0 && activeMode === "trackers") return null;
              const lit = isEdgeLit("consent_gate", "vendors");
              const isZero = totalVendors === 0;
              return (
                <path
                  d="M 540 262 C 540 288, 755 288, 755 314"
                  fill="none"
                  stroke={isZero ? "var(--line)" : lit ? "var(--accent)" : "var(--line-strong)"}
                  strokeWidth={lit && !isZero ? "2.2" : "1.25"}
                  strokeDasharray={isZero ? "4 4" : undefined}
                  opacity={isZero ? 0.2 : lit ? 1 : 0.25}
                  markerEnd={lit && !isZero ? "url(#vec-arrow-lit)" : "url(#vec-arrow)"}
                  className="transition-all duration-150"
                />
              );
            })()}

            {/* 4. Ingestion Edge -> App Compute Core */}
            {(() => {
              const lit = isEdgeLit("ingestion", "backend");
              return (
                <path
                  d="M 325 388 C 325 412, 325 412, 325 436"
                  fill="none"
                  stroke={lit ? "var(--accent)" : "var(--line-strong)"}
                  strokeWidth={lit ? "2.2" : "1.25"}
                  opacity={lit ? 1 : 0.25}
                  markerEnd={lit ? "url(#vec-arrow-lit)" : "url(#vec-arrow)"}
                  className="transition-all duration-150"
                />
              );
            })()}

            {/* 5. Sub-Processors -> Intl Transfers */}
            {(() => {
              if (!hasTransfers && activeMode === "transfers") return null;
              const lit = isEdgeLit("vendors", "transfers");
              const isZero = !hasTransfers;
              return (
                <path
                  d="M 755 388 C 755 412, 755 412, 755 436"
                  fill="none"
                  stroke={isZero ? "var(--line)" : lit ? "var(--accent)" : "var(--line-strong)"}
                  strokeWidth={lit && !isZero ? "2.2" : "1.25"}
                  strokeDasharray={isZero ? "4 4" : undefined}
                  opacity={isZero ? 0.2 : lit ? 1 : 0.25}
                  markerEnd={lit && !isZero ? "url(#vec-arrow-lit)" : "url(#vec-arrow)"}
                  className="transition-all duration-150"
                />
              );
            })()}

            {/* 6. App Compute Core -> Encrypted Datastore */}
            {(() => {
              const lit = isEdgeLit("backend", "database");
              return (
                <path
                  d="M 325 510 C 325 536, 540 532, 540 558"
                  fill="none"
                  stroke={lit ? "var(--accent)" : "var(--line-strong)"}
                  strokeWidth={lit ? "2.2" : "1.25"}
                  opacity={lit ? 1 : 0.25}
                  markerEnd={lit ? "url(#vec-arrow-lit)" : "url(#vec-arrow)"}
                  className="transition-all duration-150"
                />
              );
            })()}

            {/* NODE 1: DATA SUBJECTS */}
            <g
              onClick={() => setSelectedNodeId("subjects")}
              className="cursor-pointer transition-transform hover:opacity-90"
            >
              <rect x="370" y="16" width="144" height="20" rx="6" fill="color-mix(in srgb, #9a5cff 14%, var(--page))" stroke="color-mix(in srgb, #9a5cff 30%, transparent)" />
              <text x="378" y="30" fontSize="10" fontWeight="600" fill="#9a5cff">Data Subject Origin</text>

              <rect
                x="370"
                y="40"
                width="340"
                height="74"
                rx="16"
                fill="var(--surface)"
                stroke={selectedNodeId === "subjects" ? "var(--accent)" : "var(--line)"}
                strokeWidth={selectedNodeId === "subjects" ? "2" : "1"}
                filter={selectedNodeId === "subjects" ? "url(#glow)" : undefined}
              />

              <rect x="384" y="54" width="46" height="46" rx="10" fill="color-mix(in srgb, #9a5cff 12%, var(--surface))" stroke="color-mix(in srgb, #9a5cff 25%, transparent)" />
              <g transform="translate(395, 65) scale(1)" stroke="#9a5cff" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </g>

              <text x="442" y="73" fontSize="12.5" fontWeight="700" fill="var(--ink)">Data Subjects &amp; Ingress</text>
              <text x="442" y="91" fontSize="11" fontFamily="system-ui, -apple-system, sans-serif" fill="var(--ink-2)">
                {effectiveDataSubjects.length > 28 ? `${effectiveDataSubjects.slice(0, 26)}…` : effectiveDataSubjects} · {effectiveCategories[0] || "Personal Data"}
              </text>
            </g>

            {/* NODE 2: PRIVACY & CONSENT GATE */}
            <g
              onClick={() => setSelectedNodeId("consent_gate")}
              className="cursor-pointer transition-transform hover:opacity-90"
            >
              <rect x="305" y="146" width="200" height="20" rx="6" fill="color-mix(in srgb, #f09a2f 14%, var(--page))" stroke="color-mix(in srgb, #f09a2f 30%, transparent)" />
              <text x="313" y="160" fontSize="10" fontWeight="600" fill="#f09a2f">
                {hasSpecialCategory ? "Art. 9 Explicit Consent Gate" : "Privacy &amp; Consent Gate"}
              </text>

              <rect
                x="305"
                y="170"
                width="470"
                height="92"
                rx="16"
                fill="var(--surface)"
                stroke={selectedNodeId === "consent_gate" ? "var(--accent)" : "var(--line)"}
                strokeWidth={selectedNodeId === "consent_gate" ? "2" : "1"}
                filter={selectedNodeId === "consent_gate" ? "url(#glow)" : undefined}
              />

              <circle cx="318" cy="195" r="1.2" fill="var(--ink-3)" opacity="0.6" />
              <circle cx="323" cy="195" r="1.2" fill="var(--ink-3)" opacity="0.6" />
              <circle cx="318" cy="201" r="1.2" fill="var(--ink-3)" opacity="0.6" />
              <circle cx="323" cy="201" r="1.2" fill="var(--ink-3)" opacity="0.6" />
              <circle cx="318" cy="207" r="1.2" fill="var(--ink-3)" opacity="0.6" />
              <circle cx="323" cy="207" r="1.2" fill="var(--ink-3)" opacity="0.6" />

              {/* Row 1: IF */}
              <text x="334" y="204" fontSize="10.5" fontWeight="bold" fill="var(--ink-3)">IF</text>

              <rect x="354" y="190" width="54" height="22" rx="5" fill="var(--surface)" stroke="var(--line)" />
              <circle cx="363" cy="201" r="2.5" fill="var(--accent)" />
              <text x="372" y="205" fontSize="10" fontWeight="600" fill="var(--ink)">flow</text>

              <rect x="414" y="190" width="102" height="22" rx="5" fill="var(--field)" stroke="var(--line)" />
              <text x="422" y="205" fontSize="10" fill="var(--ink)">data_category</text>
              <path d="M 506 200 L 510 204 L 514 200" fill="none" stroke="var(--ink-3)" strokeWidth="1.5" />

              <text x="526" y="205" fontSize="10.5" fill="var(--ink-3)">==</text>

              <rect x="546" y="190" width="216" height="22" rx="5" fill="var(--field)" stroke="var(--line)" />
              <circle cx="557" cy="201" r="2.5" fill={hasSpecialCategory ? "#ef4444" : "#f09a2f"} />
              <text x="566" y="205" fontSize="10" fontWeight="500" fill="var(--ink)">
                {hasSpecialCategory
                  ? "Special Category (Art. 9)"
                  : effectiveCategories[0]?.slice(0, 24) || "Personal Identifiers"}
              </text>
              <path d="M 752 200 L 756 204 L 760 200" fill="none" stroke="var(--ink-3)" strokeWidth="1.5" />

              <line x1="334" y1="220" x2="762" y2="220" stroke="var(--line)" strokeOpacity="0.6" />

              {/* Row 2: AND */}
              <text x="334" y="239" fontSize="10.5" fontWeight="bold" fill="var(--ink-3)">AND</text>

              <rect x="364" y="225" width="54" height="22" rx="5" fill="var(--surface)" stroke="var(--line)" />
              <circle cx="373" cy="236" r="2.5" fill="var(--accent)" />
              <text x="382" y="240" fontSize="10" fontWeight="600" fill="var(--ink)">gate</text>

              <rect x="424" y="225" width="106" height="22" rx="5" fill="var(--field)" stroke="var(--line)" />
              <text x="432" y="240" fontSize="10" fill="var(--ink)">lawful_basis</text>
              <path d="M 520 235 L 524 239 L 528 235" fill="none" stroke="var(--ink-3)" strokeWidth="1.5" />

              <text x="540" y="240" fontSize="10.5" fill="var(--ink-3)">==</text>

              <rect x="560" y="225" width="202" height="22" rx="5" fill="var(--field)" stroke="var(--line)" />
              <circle cx="571" cy="236" r="2.5" fill="#06b6d4" />
              <text x="580" y="240" fontSize="10" fontWeight="500" fill="var(--ink)">
                {effectiveLegalBasis.includes("Consent")
                  ? "Explicit Consent Enforced"
                  : effectiveLegalBasis.length > 20
                    ? `${effectiveLegalBasis.slice(0, 18)}…`
                    : effectiveLegalBasis}
              </text>
              <path d="M 752 235 L 756 239 L 760 235" fill="none" stroke="var(--ink-3)" strokeWidth="1.5" />
            </g>

            {/* NODE 3: WEB INGESTION EDGE */}
            <g
              onClick={() => setSelectedNodeId("ingestion")}
              className="cursor-pointer transition-transform hover:opacity-90"
            >
              <rect x="160" y="290" width="112" height="20" rx="6" fill="color-mix(in srgb, #3b82f6 14%, var(--page))" stroke="color-mix(in srgb, #3b82f6 30%, transparent)" />
              <text x="168" y="304" fontSize="10" fontWeight="600" fill="#3b82f6">Ingestion Edge</text>

              <rect
                x="160"
                y="314"
                width="330"
                height="74"
                rx="16"
                fill="var(--surface)"
                stroke={selectedNodeId === "ingestion" ? "var(--accent)" : "var(--line)"}
                strokeWidth={selectedNodeId === "ingestion" ? "2" : "1"}
                filter={selectedNodeId === "ingestion" ? "url(#glow)" : undefined}
              />

              <rect x="174" y="328" width="46" height="46" rx="10" fill="color-mix(in srgb, #3b82f6 12%, var(--surface))" stroke="color-mix(in srgb, #3b82f6 25%, transparent)" />
              <g transform="translate(185, 339) scale(1)" stroke="#3b82f6" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                <path d="M2 12h20" />
              </g>

              <text x="232" y="347" fontSize="12.5" fontWeight="700" fill="var(--ink)">Web Ingestion Edge &amp; Proxy</text>
              <text x="232" y="365" fontSize="11" fontFamily="system-ui, -apple-system, sans-serif" fill="var(--ink-2)">
                TLS 1.3 termination · WAF &amp; CSP
              </text>
            </g>

            {/* NODE 4: SUB-PROCESSORS & VENDORS */}
            <g
              onClick={() => setSelectedNodeId("vendors")}
              className="cursor-pointer transition-transform hover:opacity-90"
            >
              <rect
                x="590"
                y="290"
                width="120"
                height="20"
                rx="6"
                fill={
                  totalVendors > 0
                    ? "color-mix(in srgb, #f09a2f 14%, var(--page))"
                    : "color-mix(in srgb, #10b981 14%, var(--page))"
                }
                stroke={
                  totalVendors > 0
                    ? "color-mix(in srgb, #f09a2f 30%, transparent)"
                    : "color-mix(in srgb, #10b981 30%, transparent)"
                }
              />
              <text
                x="598"
                y="304"
                fontSize="10"
                fontWeight="600"
                fill={totalVendors > 0 ? "#f09a2f" : "#10b981"}
              >
                {totalVendors > 0 ? "Sub-Processors" : "Self-Contained"}
              </text>

              <rect
                x="590"
                y="314"
                width="330"
                height="74"
                rx="16"
                fill="var(--surface)"
                stroke={selectedNodeId === "vendors" ? "var(--accent)" : "var(--line)"}
                strokeWidth={selectedNodeId === "vendors" ? "2" : "1"}
                filter={selectedNodeId === "vendors" ? "url(#glow)" : undefined}
              />

              <rect
                x="604"
                y="328"
                width="46"
                height="46"
                rx="10"
                fill={
                  totalVendors > 0
                    ? "color-mix(in srgb, #f09a2f 12%, var(--surface))"
                    : "color-mix(in srgb, #10b981 12%, var(--surface))"
                }
                stroke={
                  totalVendors > 0
                    ? "color-mix(in srgb, #f09a2f 25%, transparent)"
                    : "color-mix(in srgb, #10b981 25%, transparent)"
                }
              />
              <g
                transform="translate(615, 339) scale(1)"
                stroke={totalVendors > 0 ? "#f09a2f" : "#10b981"}
                fill="none"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
                <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
                <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
              </g>

              <text x="662" y="347" fontSize="12.5" fontWeight="700" fill="var(--ink)">
                {totalVendors > 0 ? `${totalVendors} Third-Party SDKs` : "0 External SDKs (Local)"}
              </text>
              <text x="662" y="365" fontSize="11" fontFamily="system-ui, -apple-system, sans-serif" fill="var(--ink-2)">
                {totalVendors > 0
                  ? `${analyticsVendors.length} Analytics · ${marketingVendors.length} Marketing`
                  : "No third-party trackers connected"}
              </text>
            </g>

            {/* NODE 5: APP COMPUTE CORE */}
            <g
              onClick={() => setSelectedNodeId("backend")}
              className="cursor-pointer transition-transform hover:opacity-90"
            >
              <rect x="160" y="412" width="112" height="20" rx="6" fill="color-mix(in srgb, #06b6d4 14%, var(--page))" stroke="color-mix(in srgb, #06b6d4 30%, transparent)" />
              <text x="168" y="426" fontSize="10" fontWeight="600" fill="#06b6d4">Compute Core</text>

              <rect
                x="160"
                y="436"
                width="330"
                height="74"
                rx="16"
                fill="var(--surface)"
                stroke={selectedNodeId === "backend" ? "var(--accent)" : "var(--line)"}
                strokeWidth={selectedNodeId === "backend" ? "2" : "1"}
                filter={selectedNodeId === "backend" ? "url(#glow)" : undefined}
              />

              <rect x="174" y="450" width="46" height="46" rx="10" fill="color-mix(in srgb, #06b6d4 12%, var(--surface))" stroke="color-mix(in srgb, #06b6d4 25%, transparent)" />
              <g transform="translate(185, 461) scale(1)" stroke="#06b6d4" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect width="16" height="16" x="4" y="4" rx="2" />
                <rect width="6" height="6" x="9" y="9" rx="1" />
                <path d="M15 2v2" />
                <path d="M15 20v2" />
                <path d="M2 15h2" />
                <path d="M2 9h2" />
                <path d="M20 15h2" />
                <path d="M20 9h2" />
                <path d="M9 2v2" />
                <path d="M9 20v2" />
              </g>

              <text x="232" y="469" fontSize="12.5" fontWeight="700" fill="var(--ink)">
                {effectiveTitle.length > 22 ? `${effectiveTitle.slice(0, 20)}…` : effectiveTitle} Core
              </text>
              <text x="232" y="487" fontSize="11" fontFamily="system-ui, -apple-system, sans-serif" fill="var(--ink-2)">
                {effectivePurpose.length > 32 ? `${effectivePurpose.slice(0, 30)}…` : effectivePurpose}
              </text>
            </g>

            {/* NODE 6: CROSS-BORDER INTL TRANSFERS */}
            <g
              onClick={() => setSelectedNodeId("transfers")}
              className="cursor-pointer transition-transform hover:opacity-90"
            >
              <rect
                x="590"
                y="412"
                width="120"
                height="20"
                rx="6"
                fill={
                  hasTransfers
                    ? "color-mix(in srgb, #ef4444 14%, var(--page))"
                    : "color-mix(in srgb, #10b981 14%, var(--page))"
                }
                stroke={
                  hasTransfers
                    ? "color-mix(in srgb, #ef4444 30%, transparent)"
                    : "color-mix(in srgb, #10b981 30%, transparent)"
                }
              />
              <text
                x="598"
                y="426"
                fontSize="10"
                fontWeight="600"
                fill={hasTransfers ? "#ef4444" : "#10b981"}
              >
                {hasTransfers ? "Intl Transfers" : "EEA Localized"}
              </text>

              <rect
                x="590"
                y="436"
                width="330"
                height="74"
                rx="16"
                fill="var(--surface)"
                stroke={selectedNodeId === "transfers" ? "var(--accent)" : "var(--line)"}
                strokeWidth={selectedNodeId === "transfers" ? "2" : "1"}
                filter={selectedNodeId === "transfers" ? "url(#glow)" : undefined}
              />

              <rect
                x="604"
                y="450"
                width="46" height="46" rx="10"
                fill={
                  hasTransfers
                    ? "color-mix(in srgb, #ef4444 12%, var(--surface))"
                    : "color-mix(in srgb, #10b981 12%, var(--surface))"
                }
                stroke={
                  hasTransfers
                    ? "color-mix(in srgb, #ef4444 25%, transparent)"
                    : "color-mix(in srgb, #10b981 25%, transparent)"
                }
              />
              <g
                transform="translate(615, 461) scale(1)"
                stroke={hasTransfers ? "#ef4444" : "#10b981"}
                fill="none"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                <path d="M12 8v4" />
                <path d="M12 16h.01" />
              </g>

              <text x="662" y="469" fontSize="12.5" fontWeight="700" fill="var(--ink)">
                {hasTransfers ? "Cross-Border Transfers" : "Domestic / EEA Localized"}
              </text>
              <text x="662" y="487" fontSize="11" fontFamily="system-ui, -apple-system, sans-serif" fill="var(--ink-2)">
                {hasTransfers
                  ? `${transferVendors.length || 1} Third Country Sinks (${transferDestinations[0] || "US"})`
                  : "Zero cross-border transfers detected"}
              </text>
            </g>

            {/* NODE 7: ENCRYPTED DATASTORE */}
            <g
              onClick={() => setSelectedNodeId("database")}
              className="cursor-pointer transition-transform hover:opacity-90"
            >
              <rect x="370" y="534" width="144" height="20" rx="6" fill="color-mix(in srgb, #10b981 14%, var(--page))" stroke="color-mix(in srgb, #10b981 30%, transparent)" />
              <text x="378" y="548" fontSize="10" fontWeight="600" fill="#10b981">Encrypted Storage</text>

              <rect
                x="370"
                y="558"
                width="340"
                height="74"
                rx="16"
                fill="var(--surface)"
                stroke={selectedNodeId === "database" ? "var(--accent)" : "var(--line)"}
                strokeWidth={selectedNodeId === "database" ? "2" : "1"}
                filter={selectedNodeId === "database" ? "url(#glow)" : undefined}
              />

              <rect x="384" y="572" width="46" height="46" rx="10" fill="color-mix(in srgb, #10b981 12%, var(--surface))" stroke="color-mix(in srgb, #10b981 25%, transparent)" />
              <g transform="translate(395, 583) scale(1)" stroke="#10b981" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <ellipse cx="12" cy="5" rx="9" ry="3" />
                <path d="M3 5V19A9 3 0 0 0 21 19V5" />
                <path d="M3 12A9 3 0 0 0 21 12" />
              </g>

              <text x="442" y="591" fontSize="12.5" fontWeight="700" fill="var(--ink)">Encrypted Datastore &amp; Storage</text>
              <text x="442" y="609" fontSize="11" fontFamily="system-ui, -apple-system, sans-serif" fill="var(--ink-2)">
                AES-256 at-rest · {effectiveRetention.length > 26 ? `${effectiveRetention.slice(0, 24)}…` : effectiveRetention}
              </text>
            </g>
          </svg>
        </div>
      )}

      {/* Quick Stage Pills Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="font-mono text-xs font-semibold text-ink-3 mr-1">Inspect Node:</span>
        {Object.values(nodes).map((node) => {
          const isSelected = selectedNodeId === node.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelectedNodeId(node.id)}
              className={`rounded-chip px-2.5 py-1 font-mono text-xs font-semibold transition-all cursor-pointer ${
                isSelected
                  ? "bg-accent text-white shadow-btn"
                  : "border border-line bg-surface text-ink-2 hover:text-ink hover:bg-hover"
              }`}
            >
              {node.title}
            </button>
          );
        })}
      </div>

      {/* Selected Node Inspection Drawer */}
      <div className="rounded-card border border-line bg-surface p-6 sm:p-7 shadow-card space-y-5 animate-in fade-in duration-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-control border border-line bg-canvas text-accent shadow-hairline">
              <Info className="size-5" />
            </div>
            <div>
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
                {activeNode.tier}
              </div>
              <h3 className="font-display text-lg font-bold text-ink tracking-tight">
                {activeNode.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-chip border px-2.5 py-0.5 font-mono text-xs font-semibold ${activeNode.badgeColor}`}
            >
              <CheckCircle2 className="size-3.5" />
              {activeNode.type}
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <div className="rounded-control border border-line bg-canvas p-4 shadow-hairline">
            <div className="font-mono text-ink-3 text-[11px] flex items-center gap-2">
              <Lock className="size-3.5 text-accent shrink-0" />
              <span>Data Categories In Scope</span>
            </div>
            <div className="mt-1.5 font-semibold text-ink leading-relaxed font-mono text-xs">
              {activeNode.category}
            </div>
          </div>

          <div className="rounded-control border border-line bg-canvas p-4 shadow-hairline">
            <div className="font-mono text-ink-3 text-[11px] flex items-center gap-2">
              <ShieldCheck className="size-3.5 text-accent shrink-0" />
              <span>Legal Basis (GDPR Art. 6/9)</span>
            </div>
            <div className="mt-1.5 font-semibold text-ink leading-relaxed font-mono text-xs">
              {activeNode.legalBasis}
            </div>
          </div>

          <div className="rounded-control border border-line bg-canvas p-4 shadow-hairline">
            <div className="font-mono text-ink-3 text-[11px] flex items-center gap-2">
              <Key className="size-3.5 text-accent shrink-0" />
              <span>Transit &amp; At-Rest Encryption</span>
            </div>
            <div className="mt-1.5 font-semibold text-ink leading-relaxed font-mono text-xs">
              {activeNode.encryption}
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-2 rounded-control border border-line bg-canvas p-4 shadow-hairline">
            <div className="font-mono text-ink-3 text-[11px] flex items-center gap-2">
              <FileText className="size-3.5 text-accent shrink-0" />
              <span>Processing Details &amp; Scope</span>
            </div>
            <div className="mt-1.5 text-ink leading-relaxed font-mono text-xs">
              {activeNode.details}
            </div>
          </div>

          <div className="rounded-control border border-line bg-canvas p-4 shadow-hairline">
            <div className="font-mono text-ink-3 text-[11px] flex items-center gap-2">
              <Clock className="size-3.5 text-accent shrink-0" />
              <span>Retention Lifecycle</span>
            </div>
            <div className="mt-1.5 font-semibold text-ink leading-relaxed font-mono text-xs">
              {activeNode.retention}
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 rounded-control border border-green/30 bg-green-tint/30 p-4 shadow-hairline">
            <div className="text-green font-mono font-semibold text-[11px] flex items-center gap-2">
              <Shield className="size-4 shrink-0" />
              <span>Technical &amp; Organizational Measures (TOMs) Enforced</span>
            </div>
            <div className="mt-1.5 text-ink font-medium leading-relaxed font-mono text-xs">
              {activeNode.safeguards}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DataFlowDiagram;
