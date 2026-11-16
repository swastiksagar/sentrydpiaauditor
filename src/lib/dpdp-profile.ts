export interface DpdpOrgProfile {
  trading_name: string;
  legal_registered_name: string;
  cin: string; // Corporate Identification Number (21 characters)
  industry_sector: string;
  primary_region: string;
  lead_assessor: string; // Lead Privacy Assessor / Lead Auditor
  registered_headquarters: string;
  statutory_basis: string; // Fiduciary statutory classification (e.g., Section 10 Significant Data Fiduciary, Standard Data Fiduciary, Consent Manager, Startup Exemption)
  contact_email?: string | undefined;
  discovered_emails?: string[] | undefined;
  grievance_officer_name?: string | undefined;
  grievance_phone?: string | undefined;
  grievance_source_url?: string | undefined;
  grievance_sla_days?: number | undefined;
  updated_at?: string | undefined;
}

export const STATUTORY_BASIS_PRESETS = [
  {
    id: "sdf_digital",
    label: "Significant Data Fiduciary (SDF) — Sec. 10 Digital Platform & Large Scale Telemetry",
    statutorySection: "Section 10, DPDP Act 2023",
    description: "High-volume data processing involving high risk of harm, automated behavioral tracking, or significant digital public infrastructure.",
    defaultLeadAssessor: "Lead Privacy Assessor & Independent Data Auditor (CERT-In / DPO Empanelled)",
    defaultRegion: "National Capital Region (NCR) & Pan-India Data Processing",
    defaultSector: "Information Technology & Digital Cloud Platforms",
  },
  {
    id: "standard_fiduciary",
    label: "Standard Data Fiduciary — Sec. 6 Notice & Granular Consent Operations",
    statutorySection: "Section 5 & 6, DPDP Act 2023",
    description: "Enterprise commercial entity determining the purpose and means of processing personal data under lawful consent grounds.",
    defaultLeadAssessor: "Certified DPO & Statutory Privacy Compliance Officer",
    defaultRegion: "State of Primary Corporate Establishment, India",
    defaultSector: "Corporate Commerce, Services & SaaS Enterprise",
  },
  {
    id: "sdf_finance_health",
    label: "Significant Data Fiduciary (SDF) — Sec. 10 Regulated Banking, FinTech & Healthcare",
    statutorySection: "Section 10 & 16, DPDP Act 2023",
    description: "Systemically critical personal financial data, health metrics, and KYC identifiers subject to RBI / IRDAI / DPB cross-border mandates.",
    defaultLeadAssessor: "Principal Privacy Auditor & Statutory Compliance Director",
    defaultRegion: "Mumbai (Maharashtra), Financial Centre of India",
    defaultSector: "Banking, Financial Services, Insurance (BFSI) & HealthTech",
  },
  {
    id: "consent_manager",
    label: "Registered Consent Manager — Sec. 6(7) DPB Registered Intermediary",
    statutorySection: "Section 6(7) & 6(8), DPDP Act 2023",
    description: "Interoperable platform enabling Data Principals to give, manage, review, and withdraw consent through accessible electronic tokens.",
    defaultLeadAssessor: "Lead Interoperability & Privacy Security Assessor",
    defaultRegion: "Bengaluru (Karnataka), Technology Hub",
    defaultSector: "Digital Public Goods & Consent Management Infrastructure",
  },
  {
    id: "startup_exempt",
    label: "Exempted Entity / Startup — Sec. 17(3) Government Notified Class",
    statutorySection: "Section 17(3), DPDP Act 2023",
    description: "Eligible DPIIT-recognized early-stage entities granted partial notice and data retention timeline relaxations under Central Government notifications.",
    defaultLeadAssessor: "Lead Information Security Officer & Privacy Specialist",
    defaultRegion: "State of Corporate Incorporation, India",
    defaultSector: "Emerging Technology & Startups",
  },
] as const;

export const INDUSTRY_SECTORS = [
  "Information Technology & SaaS Cloud Platforms",
  "Banking, Financial Services & FinTech (BFSI)",
  "E-Commerce, Marketplace & Retail Logistics",
  "Healthcare, Digital Health & Telemedicine",
  "Telecommunications & Digital Media Networks",
  "Education Technology (EdTech) & Learning Platforms",
  "Manufacturing, Automotive & Supply Chain",
  "Hospitality, Travel & Aviation Services",
  "Public Sector Undertaking (PSU) & Government Utilities",
  "Professional Legal, HR & Enterprise Consulting",
];

export const PRIMARY_REGIONS = [
  "NA",
  "National Capital Region (NCR - New Delhi / Gurugram / Noida)",
  "Bengaluru (Karnataka - Southern Tech Hub)",
  "Mumbai & Pune (Maharashtra - Western Financial & Industrial Hub)",
  "Hyderabad (Telangana - Cyberabad Technology Zone)",
  "Chennai (Tamil Nadu - Industrial & IT Hub)",
  "Kolkata (West Bengal - Eastern Commercial Hub)",
  "Ahmedabad & GIFT City (Gujarat - International Financial Centre)",
  "Multi-State / Pan-India Commercial Operations",
  "Overseas Establishment with Territorial Nexus under DPDP Sec. 16",
];

export function generateSuggestedCin(seedName: string, region: string): string {
  // Indian CIN format: U + 5 digits industry + 2 letters State + 4 digits Year + PLC/PTC + 6 digits serial
  // Example: U72200DL2021PTC384912
  const isPublic = /ltd\b|limited\b/i.test(seedName) && !/pvt|private/i.test(seedName);
  const typeCode = isPublic ? "PLC" : "PTC";

  let stateCode = "DL";
  if (/karnataka|bengaluru/i.test(region)) stateCode = "KA";
  else if (/maharashtra|mumbai|pune/i.test(region)) stateCode = "MH";
  else if (/telangana|hyderabad/i.test(region)) stateCode = "TG";
  else if (/tamil nadu|chennai/i.test(region)) stateCode = "TN";
  else if (/gujarat|gift/i.test(region)) stateCode = "GJ";
  else if (/west bengal|kolkata/i.test(region)) stateCode = "WB";

  // Deterministic numeric hash based on name
  let hash = 0;
  for (let i = 0; i < seedName.length; i++) {
    hash = (hash << 5) - hash + seedName.charCodeAt(i);
    hash |= 0;
  }
  const positiveHash = Math.abs(hash);
  const serial = String(positiveHash % 900000 + 100000);
  const year = 2018 + (positiveHash % 6); // 2018-2023

  return `U72900${stateCode}${year}${typeCode}${serial}`;
}

export function synthesizeStatutoryProfile(context: {
  title?: string | undefined;
  team?: string | undefined;
  description?: string | undefined;
  purpose?: string | undefined;
  targetUrl?: string | undefined;
  statutoryBasisId?: string | undefined;
}): DpdpOrgProfile {
  const seed = (context.title || "Enterprise Entity").replace(/^\[DPDP\]\s*/i, "").trim();
  const selectedPreset =
    STATUTORY_BASIS_PRESETS.find((p) => p.id === context.statutoryBasisId) ||
    STATUTORY_BASIS_PRESETS[0];

  // Derive trading name vs registered entity name
  let tradingName = seed;
  if (/^https?:\/\//i.test(seed)) {
    try {
      tradingName = new URL(seed).hostname.replace(/^www\./, "");
    } catch {
      tradingName = seed;
    }
  }

  // Capitalize nicely
  const prettyName = tradingName
    .split(/[\s._-]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
    .trim() || "Sentry DPIA Enterprise";

  const legalRegisteredName = /private|pvt|limited|ltd|inc|corp|technologies/i.test(prettyName)
    ? prettyName
    : `${prettyName} Technologies India Private Limited`;

  const primaryRegion = "NA";
  const cin = "";

  return {
    trading_name: prettyName,
    legal_registered_name: legalRegisteredName,
    cin: "",
    industry_sector: selectedPreset.defaultSector,
    primary_region: "NA",
    lead_assessor: selectedPreset.defaultLeadAssessor,
    registered_headquarters: "",
    statutory_basis: selectedPreset.id,
    contact_email: "",
    discovered_emails: [],
    grievance_officer_name: 'No mention of "grievance officer"',
    updated_at: new Date().toISOString(),
  };
}
