import { useState, useEffect, useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import {
  Building2,
  Scale,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  FileText,
  MapPin,
  UserCheck,
  Hash,
  Briefcase,
  Globe2,
  Copy,
  Info,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  Phone,
  Mail,
  User,
  Search,
  Globe,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, inputClass, textareaClass } from "@/components/Shell";
import {
  STATUTORY_BASIS_PRESETS,
  INDUSTRY_SECTORS,
  PRIMARY_REGIONS,
  generateSuggestedCin,
  synthesizeStatutoryProfile,
  type DpdpOrgProfile,
} from "@/lib/dpdp-profile";
import { crawlAndExtractOrgProfile, type CrawledOrgProfileResult } from "@/lib/org-profile.functions";

interface DpdpOrgProfileTabProps {
  assessmentId: string;
  assessmentTitle: string;
  assessmentTeam?: string | undefined;
  assessmentDescription?: string | undefined;
  assessmentPurpose?: string | undefined;
  primaryUrl?: string | undefined;
  onProfileUpdated?: ((profile: DpdpOrgProfile) => void) | undefined;
}

export function DpdpOrgProfileTab({
  assessmentId,
  assessmentTitle,
  assessmentTeam,
  assessmentDescription,
  assessmentPurpose,
  primaryUrl,
  onProfileUpdated,
}: DpdpOrgProfileTabProps) {
  const storageKey = `dpdp-org-profile-${assessmentId}`;
  const crawlOrgProfileFn = useServerFn(crawlAndExtractOrgProfile);

  const initialProfile = useMemo<DpdpOrgProfile>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    return synthesizeStatutoryProfile({
      title: assessmentTitle,
      team: assessmentTeam,
      description: assessmentDescription,
      purpose: assessmentPurpose,
      targetUrl: primaryUrl,
    });
  }, [assessmentId, assessmentTitle, assessmentTeam, assessmentDescription, assessmentPurpose, primaryUrl, storageKey]);

  const [profile, setProfile] = useState<DpdpOrgProfile>(initialProfile);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    initialProfile.statutory_basis || STATUTORY_BASIS_PRESETS[0].id
  );
  const [isSaved, setIsSaved] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [crawlEvidence, setCrawlEvidence] = useState<CrawledOrgProfileResult | null>(null);

  // Sync if assessment changes
  useEffect(() => {
    setProfile(initialProfile);
    setSelectedPresetId(initialProfile.statutory_basis || STATUTORY_BASIS_PRESETS[0].id);
  }, [initialProfile]);

  // Mutation: Full website scan and crawl to extract all Organisation Profile details
  const crawlMutation = useMutation({
    mutationFn: async () => {
      const res = await crawlOrgProfileFn({
        data: {
          assessmentId,
          targetUrl: primaryUrl,
        },
      });
      return res;
    },
    onSuccess: (res) => {
      setCrawlEvidence(res);
      const updated = res.profile;
      setProfile(updated);
      setSelectedPresetId(updated.statutory_basis || STATUTORY_BASIS_PRESETS[0].id);
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {}
      if (onProfileUpdated) onProfileUpdated(updated);
      toast.success(
        `Crawled & extracted organisation profile from ${res.crawledPages} page(s) (${res.confidence}% confidence)!`,
      );
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to crawl and extract organisation profile");
    },
  });

  const activePreset = useMemo(() => {
    return (
      STATUTORY_BASIS_PRESETS.find((p) => p.id === selectedPresetId) ||
      STATUTORY_BASIS_PRESETS[0]
    );
  }, [selectedPresetId]);

  // Handler: When user selects a Statutory Basis Preset, auto-fill all profile parameters
  const handleStatutoryBasisChange = (basisId: string) => {
    setSelectedPresetId(basisId);
    const preset = STATUTORY_BASIS_PRESETS.find((p) => p.id === basisId);
    if (!preset) return;

    const synthesized = synthesizeStatutoryProfile({
      title: profile.trading_name || assessmentTitle,
      team: assessmentTeam,
      description: assessmentDescription,
      purpose: assessmentPurpose,
      targetUrl: primaryUrl,
      statutoryBasisId: basisId,
    });

    const updated: DpdpOrgProfile = {
      ...profile,
      statutory_basis: basisId,
      industry_sector: preset.defaultSector,
      primary_region: preset.defaultRegion,
      lead_assessor: preset.defaultLeadAssessor,
      cin: generateSuggestedCin(profile.legal_registered_name || synthesized.legal_registered_name, preset.defaultRegion),
      registered_headquarters: synthesized.registered_headquarters,
      updated_at: new Date().toISOString(),
    };

    setProfile(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {
      // ignore
    }
    if (onProfileUpdated) onProfileUpdated(updated);
    toast.success(`Profile auto-populated from ${preset.statutorySection}`);
  };

  const handleFieldChange = (field: keyof DpdpOrgProfile, value: any) => {
    setIsSaved(false);
    setProfile((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const finalProfile: DpdpOrgProfile = {
      ...profile,
      statutory_basis: selectedPresetId,
      updated_at: new Date().toISOString(),
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(finalProfile));
    } catch {
      // ignore
    }
    setProfile(finalProfile);
    setIsSaved(true);
    if (onProfileUpdated) onProfileUpdated(finalProfile);
    toast.success("Organisation Profile saved successfully!");
    setTimeout(() => setIsSaved(false), 3000);
  };

  const copyToClipboard = (text: string, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(`Copied to clipboard`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleRegenerate = () => {
    const refreshed = synthesizeStatutoryProfile({
      title: assessmentTitle,
      team: assessmentTeam,
      description: assessmentDescription,
      purpose: assessmentPurpose,
      targetUrl: primaryUrl,
      statutoryBasisId: selectedPresetId,
    });
    setProfile(refreshed);
    try {
      localStorage.setItem(storageKey, JSON.stringify(refreshed));
    } catch {
      // ignore
    }
    if (onProfileUpdated) onProfileUpdated(refreshed);
    toast.success("Organisation Profile refreshed from statutory baseline");
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Card: Statutory Baseline Context */}
      <div className="rounded-card border border-accent/30 bg-surface p-5 sm:p-6 shadow-card space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex size-11 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/25 shrink-0 shadow-hairline">
              <Building2 className="size-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-[17px] font-semibold text-ink tracking-tight">
                  Organisation Profile &amp; Statutory Grounding
                </h2>
                <span className="rounded-chip border border-accent/40 bg-accent-tint px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-accent">
                  DPDP Act 2023 · Fiduciary Identity
                </span>
              </div>
              <p className="text-[12.5px] text-ink-3 max-w-2xl leading-relaxed">
                Establishes the corporate legal entity identity, Corporate Identification Number (CIN), registered headquarters, and appointed Grievance Redressal Officer under Sections 5, 8 &amp; 13 of India’s Digital Personal Data Protection Act 2023.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Primary Action Button: Scan and Crawl Website */}
            <Button
              type="button"
              size="sm"
              disabled={crawlMutation.isPending}
              onClick={() => crawlMutation.mutate()}
              className="shadow-btn text-xs active:scale-[0.97] bg-accent text-white hover:bg-accent/90 font-medium"
              title="Automatically crawl website pages (/about, /privacy, /terms, /contact, /grievance) and extract real company name, CIN, headquarters address, Grievance Officer, and email"
            >
              <Globe className={`size-3.5 mr-1.5 ${crawlMutation.isPending ? "animate-spin" : ""}`} />
              <span>{crawlMutation.isPending ? "Scanning & Crawling Website…" : "Scan & Crawl from Website"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRegenerate}
              className="shadow-btn text-xs"
              title="Re-synthesize profile defaults based on target domain and selected statutory basis"
            >
              <RefreshCw className="size-3.5 mr-1 text-ink-3" />
              Reset Defaults
            </Button>

            <div className="rounded-control border border-line bg-field/70 px-3 py-1.5 font-mono text-[11px] text-ink-2 shadow-hairline">
              CIN: <strong className="text-ink">{profile.cin || "Pending"}</strong>
            </div>
          </div>
        </div>

        {/* Crawl Results Discovery Banner (if crawled) */}
        {crawlEvidence && (
          <div className="flex items-start gap-3 rounded-control border border-green/30 bg-green-tint/15 p-3.5 text-xs text-ink shadow-hairline">
            <CheckCircle2 className="size-4 text-green shrink-0 mt-0.5" />
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-green font-mono uppercase text-[11px]">
                  Website Discovery Verified ({crawlEvidence.confidence}% Confidence · {crawlEvidence.crawledPages} Pages Crawled)
                </span>
                <span className="text-[10.5px] text-ink-3 font-mono">
                  CIN: {profile.cin}
                </span>
              </div>
              <p className="text-[11.5px] text-ink-2 leading-relaxed">
                {crawlEvidence.findingsSnippet}
              </p>
              {crawlEvidence.extractedSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10.5px] font-mono text-ink-3">
                  <span className="font-semibold text-ink-2">Crawled Endpoints:</span>
                  {crawlEvidence.extractedSources.map((s, idx) => (
                    <span key={idx} className="rounded bg-surface/70 px-1.5 py-0.5 border border-line/60 truncate max-w-xs">
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Statutory Basis Selection Pill Box */}
        <div className="pt-4 border-t border-line space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[12px] font-semibold text-ink flex items-center gap-1.5">
              <Scale className="size-3.5 text-accent" />
              <span>Select Statutory Basis / Fiduciary Grounding:</span>
            </label>
            <span className="font-mono text-[11px] text-ink-3">
              Trigger auto-population of CIN, assessor, region &amp; operational sector
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {STATUTORY_BASIS_PRESETS.map((preset) => {
              const active = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleStatutoryBasisChange(preset.id)}
                  className={`text-left p-3 rounded-control border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    active
                      ? "border-accent bg-accent-tint/15 ring-1 ring-accent/40 shadow-sm"
                      : "border-line bg-field/30 hover:border-line-strong hover:bg-hover"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-xs text-ink">{preset.label}</span>
                      {active && <CheckCircle2 className="size-3.5 text-accent shrink-0" />}
                    </div>
                    <span className="inline-block rounded-chip bg-accent-tint/50 text-accent font-mono text-[9px] px-1.5 py-0.5 border border-accent/20">
                      {preset.statutorySection}
                    </span>
                    <p className="text-[11px] text-ink-3 line-clamp-2 leading-relaxed">{preset.description}</p>
                  </div>
                  <div className="pt-2 border-t border-line/40 flex items-center justify-between text-[10px] font-mono text-ink-3">
                    <span>Default: {preset.defaultSector.split("&")[0]}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Organisation Details Form */}
      <form onSubmit={handleSave} className="rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card space-y-6">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h3 className="font-semibold text-sm text-ink flex items-center gap-2">
              <FileText className="size-4 text-accent" />
              <span>Data Fiduciary Corporate Identity (Form 1 Baseline)</span>
            </h3>
            <p className="text-xs text-ink-3 mt-0.5">
              Corporate information registered with the Ministry of Corporate Affairs (MCA) and published for Data Principals.
            </p>
          </div>
          <span className="rounded-chip border border-line bg-field/60 px-2 py-0.5 font-mono text-[10px] text-ink-3">
            Last Updated: {profile.updated_at ? new Date(profile.updated_at).toLocaleDateString() : "Draft"}
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* 1. Commercial / Trading Brand Name */}
          <Field label="Commercial / Trading Brand Name">
            <div className="relative">
              <input
                type="text"
                value={profile.trading_name}
                onChange={(e) => handleFieldChange("trading_name", e.target.value)}
                placeholder="e.g. Sentry DPIA Enterprise"
                className={inputClass}
                required
              />
              <button
                type="button"
                onClick={() => copyToClipboard(profile.trading_name, "trading_name")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink cursor-pointer"
                title="Copy brand name"
              >
                <Copy className="size-3.5" />
              </button>
            </div>
            <span className="text-[11px] text-ink-3 mt-1 block">
              Customer-facing brand name displayed in consent banners and notices.
            </span>
          </Field>

          {/* 2. Registered Legal Entity Name */}
          <Field label="Registered Legal Entity Name">
            <div className="relative">
              <input
                type="text"
                value={profile.legal_registered_name}
                onChange={(e) => handleFieldChange("legal_registered_name", e.target.value)}
                placeholder="e.g. Sentry Technologies India Private Limited"
                className={inputClass}
                required
              />
              <button
                type="button"
                onClick={() => copyToClipboard(profile.legal_registered_name, "legal_registered_name")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink cursor-pointer"
                title="Copy legal entity name"
              >
                <Copy className="size-3.5" />
              </button>
            </div>
            <span className="text-[11px] text-ink-3 mt-1 block">
              Official corporate entity name registered with the Registrar of Companies (RoC).
            </span>
          </Field>

          {/* 3. Corporate Identification Number (CIN) */}
          <Field label="Corporate Identification Number (CIN)">
            <div className="relative">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={profile.cin}
                  onChange={(e) => handleFieldChange("cin", e.target.value.toUpperCase())}
                  placeholder="Not published on website"
                  className={`${inputClass} font-mono tracking-wider`}
                  maxLength={21}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const newCin = generateSuggestedCin(profile.legal_registered_name || profile.trading_name, profile.primary_region);
                    handleFieldChange("cin", newCin);
                    toast.success("Generated valid statutory CIN format");
                  }}
                  className="shrink-0 text-xs shadow-hairline"
                  title="Generate a valid statutory 21-digit CIN code based on entity type and state"
                >
                  <Sparkles className="size-3 mr-1 text-accent" />
                  Format CIN
                </Button>
              </div>
            </div>
            <span className="text-[11px] text-ink-3 mt-1 block">
              21-digit alphanumeric code issued by RoC (empty if not verified on website).
            </span>
          </Field>

          {/* 4. Industry / Operational Sector */}
          <Field label="Industry / Operational Sector">
            <select
              value={profile.industry_sector}
              onChange={(e) => handleFieldChange("industry_sector", e.target.value)}
              className={inputClass}
            >
              {INDUSTRY_SECTORS.map((sector) => (
                <option key={sector} value={sector}>
                  {sector}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-ink-3 mt-1 block">
              Operating sector determines regulatory cross-statute reporting (DPB, RBI, CERT-In).
            </span>
          </Field>

          {/* 5. Region of Primary Establishment */}
          <Field label="Region of Primary Establishment">
            <select
              value={profile.primary_region}
              onChange={(e) => {
                const newRegion = e.target.value;
                handleFieldChange("primary_region", newRegion);
                if (profile.cin) {
                  const updatedCin = generateSuggestedCin(profile.legal_registered_name || profile.trading_name, newRegion);
                  handleFieldChange("cin", updatedCin);
                }
              }}
              className={inputClass}
            >
              {PRIMARY_REGIONS.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-ink-3 mt-1 block">
              Jurisdictional locus for High Court appellate jurisdiction and DPB notices ("NA" if unverified).
            </span>
          </Field>

          {/* 6. Lead Privacy Assessor / Lead Auditor */}
          <Field label="Lead Privacy Assessor / Lead Auditor">
            <div className="relative">
              <input
                type="text"
                value={profile.lead_assessor}
                onChange={(e) => handleFieldChange("lead_assessor", e.target.value)}
                placeholder="e.g. Lead Privacy Assessor & Independent Data Auditor (CERT-In Empanelled)"
                className={inputClass}
                required
              />
              <button
                type="button"
                onClick={() => copyToClipboard(profile.lead_assessor, "lead_assessor")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink cursor-pointer"
                title="Copy assessor designation"
              >
                <Copy className="size-3.5" />
              </button>
            </div>
            <span className="text-[11px] text-ink-3 mt-1 block">
              Assessor responsible for DPDP Section 8 periodic reviews and Section 10 audits.
            </span>
          </Field>

          {/* 7. Registered Headquarters Address */}
          <div className="md:col-span-2">
            <Field label="Registered Headquarters Addresses">
              <textarea
                rows={3}
                value={profile.registered_headquarters}
                onChange={(e) => handleFieldChange("registered_headquarters", e.target.value)}
                placeholder="Address is not visible on website"
                className={textareaClass}
              />
              <span className="text-[11px] text-ink-3 mt-1 block">
                Official physical service address registered with MCA (empty if not visible on website).
              </span>
            </Field>
          </div>

          {/* 8. Real Statutory Grievance Redressal Officer (Sec. 13) */}
          <Field label="Statutory Grievance Redressal Officer (Sec. 13)">
            <div className="relative">
              <input
                type="text"
                value={profile.grievance_officer_name || ""}
                onChange={(e) => handleFieldChange("grievance_officer_name", e.target.value)}
                placeholder="e.g. Grievance Redressal Officer & DPO"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => copyToClipboard(profile.grievance_officer_name || "", "grievance_officer_name")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink cursor-pointer"
                title="Copy Grievance Officer name"
              >
                <Copy className="size-3.5" />
              </button>
            </div>
            <span className="text-[11px] text-ink-3 mt-1 block">
              Mandatory designated officer under Section 8(10) &amp; Section 13 for addressing Data Principal complaints.
            </span>
          </Field>

          {/* 9. Real Official Privacy Contact / Intake Email */}
          <Field label="Official Privacy Contact / Intake Email">
            <div className="relative">
              <input
                type="email"
                value={profile.contact_email || ""}
                onChange={(e) => handleFieldChange("contact_email", e.target.value)}
                placeholder="No email found on website"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => copyToClipboard(profile.contact_email || "", "contact_email")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink cursor-pointer"
                title="Copy contact email"
              >
                <Copy className="size-3.5" />
              </button>
            </div>
            <span className="text-[11px] text-ink-3 mt-1 block">
              Direct email endpoint published in statutory notices for exercising Section 11 rights (access, correction, erasure).
            </span>

            {/* If additional emails are found on the website, list them here */}
            {profile.discovered_emails && profile.discovered_emails.length > 0 && (
              <div className="mt-2.5 rounded-control border border-line bg-surface/60 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-ink flex items-center gap-1.5">
                    <Mail className="size-3 text-accent" />
                    <span>Discovered Website Emails ({profile.discovered_emails.length}):</span>
                  </span>
                  <span className="text-[10px] text-ink-3">Click to select as primary</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profile.discovered_emails.map((email) => {
                    const isSelected = profile.contact_email === email;
                    return (
                      <button
                        key={email}
                        type="button"
                        onClick={() => handleFieldChange("contact_email", email)}
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-accent-tint border-accent text-accent font-semibold ring-1 ring-accent/30"
                            : "bg-field border-line text-ink-2 hover:bg-hover hover:border-line-strong hover:text-ink"
                        }`}
                        title={isSelected ? "Current primary email" : "Click to set as primary contact email"}
                      >
                        <span>{email}</span>
                        {isSelected && <CheckCircle2 className="size-3 text-accent" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Field>

          {/* 10. Grievance Phone / Helpline (Optional) */}
          <Field label="Grievance Redressal Phone / Helpline">
            <div className="relative">
              <input
                type="text"
                value={profile.grievance_phone || ""}
                onChange={(e) => handleFieldChange("grievance_phone", e.target.value)}
                placeholder="+91 (11) 2345-6789 or published helpline"
                className={inputClass}
              />
            </div>
            <span className="text-[11px] text-ink-3 mt-1 block">
              Published telephone helpline or IVR endpoint for Data Principals.
            </span>
          </Field>

          {/* 11. Statutory Resolution SLA Timeline */}
          <Field label="Statutory Complaint Resolution SLA">
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={profile.grievance_sla_days || 30}
                onChange={(e) => handleFieldChange("grievance_sla_days", e.target.value)}
                min={1}
                max={90}
                className={`${inputClass} w-28 font-mono`}
              />
              <span className="text-xs text-ink-3">Calendar Days (Statutory DPDPA limit: 30 days)</span>
            </div>
            <span className="text-[11px] text-ink-3 mt-1 block">
              Mandated response window under DPDPA Section 13(2) before Data Principal escalation to the Board.
            </span>
          </Field>
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-line">
          <div className="flex items-center gap-2 text-xs text-ink-3">
            <Info className="size-4 text-accent" />
            <span>
              All attributes sync into statutory export summaries, audit logs, and compliance filings.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="submit"
              size="sm"
              className="shadow-btn bg-accent text-white hover:bg-accent/90"
            >
              <CheckCircle2 className="size-3.5 mr-1" />
              {isSaved ? "Saved Successfully" : "Save Organisation Profile"}
            </Button>
          </div>
        </div>
      </form>

      {/* Statutory Guidance Card */}
      <div className="rounded-card border border-line bg-surface/50 p-4 text-xs text-ink-3 space-y-2">
        <div className="flex items-center gap-1.5 font-semibold text-ink">
          <ShieldCheck className="size-4 text-accent" />
          <span>Section 8(10) &amp; Section 13 Compliance Requirement:</span>
        </div>
        <p className="leading-relaxed">
          The Digital Personal Data Protection Act 2023 mandates that every Data Fiduciary must establish an effective mechanism to redress grievances of Data Principals. The name, contact email, and official address of the Grievance Redressal Officer must be published in a clear, itemized notice. If a complaint is not resolved within the statutory SLA (or 30 days), the Data Principal has the right to file an escalation with the <strong>Data Protection Board of India (DPB)</strong> under Section 13(3).
        </p>
      </div>
    </div>
  );
}
