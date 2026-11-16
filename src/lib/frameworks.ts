export type RegulationId =
  | "gdpr"
  | "dpdpa"
  | "ccpa"
  | "eu_ai_act"
  | "soc2"
  | "hipaa"
  | "iso27001"
  | "nist_privacy";

export type ComplianceStatus =
  "compliant" | "partial" | "non_compliant" | "not_applicable" | "unverified";

export interface FrameworkRequirement {
  key: string;
  article: string;
  title: string;
  description: string;
  guidance: string;
  mandatory: boolean;
}

export interface ComplianceFramework {
  id: RegulationId;
  name: string;
  shortName: string;
  jurisdiction: string;
  legalReference: string;
  badgeClass: string;
  requirements: FrameworkRequirement[];
}

export const FRAMEWORKS: Record<RegulationId, ComplianceFramework> = {
  gdpr: {
    id: "gdpr",
    name: "General Data Protection Regulation",
    shortName: "EU GDPR",
    jurisdiction: "European Union / EEA",
    legalReference: "Regulation (EU) 2016/679",
    badgeClass: "border-blue-500/30 bg-blue-500/10 text-blue-400",
    requirements: [
      {
        key: "gdpr_art5_principles",
        article: "Article 5",
        title: "Core Data Protection Principles",
        description:
          "Processing must adhere to lawfulness, fairness, transparency, purpose limitation, data minimisation, accuracy, storage limitation, and accountability.",
        guidance:
          "Document personal data categories, enforce retention caps, and record lawful bases.",
        mandatory: true,
      },
      {
        key: "gdpr_art6_lawfulness",
        article: "Article 6",
        title: "Lawful Basis for Processing",
        description:
          "Every processing operation must rely on one of the 6 legal grounds: consent, contract, legal obligation, vital interests, public task, or legitimate interests.",
        guidance:
          "Specify the exact lawful basis per processing purpose; conduct an LIA where relying on legitimate interest.",
        mandatory: true,
      },
      {
        key: "gdpr_art13_14_transparency",
        article: "Articles 13 & 14",
        title: "Data Subject Privacy Notice",
        description:
          "Clear, concise, and transparent information must be provided to data subjects at the time of data collection or within 30 days if obtained from third parties.",
        guidance:
          "Publish an accessible privacy policy disclosing identity of controller, DPO contacts, recipients, retention, and rights.",
        mandatory: true,
      },
      {
        key: "gdpr_art32_security",
        article: "Article 32",
        title: "Security of Processing & Encryption",
        description:
          "Appropriate technical and organizational measures (TOMs) must be implemented, including encryption in transit and at rest, role-based access, and vulnerability management.",
        guidance:
          "Enforce TLS 1.3, AES-256 at rest, strict IAM least-privilege, and periodic penetration testing.",
        mandatory: true,
      },
      {
        key: "gdpr_art35_dpia",
        article: "Article 35",
        title: "Data Protection Impact Assessment",
        description:
          "Mandatory DPIA prior to high-risk processing, such as systematic profiling, large-scale sensitive data handling, or systematic public monitoring.",
        guidance:
          "Maintain this DPIA documentation, evaluate necessity/proportionality, and consult DPO.",
        mandatory: true,
      },
      {
        key: "gdpr_art44_transfers",
        article: "Articles 44–49",
        title: "International Data Transfers",
        description:
          "Transfers of personal data to third countries outside the EEA require an adequacy decision, Standard Contractual Clauses (SCCs), or binding corporate rules (BCRs) with Transfer Impact Assessment (TIA).",
        guidance:
          "Audit third-party SaaS hosts (especially US-based services), verify EU Data Privacy Framework certification or execute valid SCCs.",
        mandatory: true,
      },
    ],
  },

  dpdpa: {
    id: "dpdpa",
    name: "Digital Personal Data Protection Act 2023",
    shortName: "India DPDPA",
    jurisdiction: "Republic of India",
    legalReference: "Act No. 22 of 2023",
    badgeClass: "border-orange-500/30 bg-orange-500/10 text-orange-400",
    requirements: [
      {
        key: "dpdpa_sec5_notice",
        article: "Section 5",
        title: "Itemised Notice & Multilingual Option",
        description:
          "Data fiduciaries must issue clear, itemised notice specifying personal data collected, processing purpose, exercise of rights, and grievance officer details, available in English and 22 scheduled Indian languages.",
        guidance: "Provide clear itemised consent requests separate from general terms.",
        mandatory: true,
      },
      {
        key: "dpdpa_sec6_consent",
        article: "Section 6",
        title: "Free, Specific, Informed & Unconditional Consent",
        description:
          "Consent must be verifiable, capable of being withdrawn as easily as given, with a Consent Manager integration option.",
        guidance:
          "Log consent tokens with timestamp; ensure withdrawal mechanism does not penalize basic service access.",
        mandatory: true,
      },
      {
        key: "dpdpa_sec8_fiduciary_obligations",
        article: "Section 8",
        title: "Fiduciary Obligations & Mandatory Erasure",
        description:
          "Data fiduciaries must ensure data accuracy, implement reasonable security safeguards to prevent breaches, and erase data immediately once the specified purpose is fulfilled or consent withdrawn.",
        guidance:
          "Implement automated data retention lifecycles and prompt notification protocol to Data Protection Board of India in case of breach.",
        mandatory: true,
      },
      {
        key: "dpdpa_sec9_children",
        article: "Section 9",
        title: "Protection of Children's Personal Data",
        description:
          "Processing data of individuals under 18 requires verifiable parental consent. Strict prohibition on behavioral tracking, targeted advertisements, or harm to children.",
        guidance:
          "Verify age gating; block ad trackers and profiling scripts when minors interact with the service.",
        mandatory: true,
      },
      {
        key: "dpdpa_sec10_sdf",
        article: "Section 10",
        title: "Significant Data Fiduciary (SDF) Governance",
        description:
          "Entities designated as SDFs must appoint an India-based Data Protection Officer, retain an independent data auditor, and undertake periodic DPIAs.",
        guidance:
          "Designate and publish local DPO contact; conduct annual independent privacy audits.",
        mandatory: false,
      },
    ],
  },

  ccpa: {
    id: "ccpa",
    name: "California Consumer Privacy Act (CPRA)",
    shortName: "CCPA / CPRA",
    jurisdiction: "California, USA",
    legalReference: "Cal. Civ. Code § 1798.100 et seq.",
    badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    requirements: [
      {
        key: "ccpa_notice_collection",
        article: "§ 1798.100(a)",
        title: "Notice at Collection",
        description:
          "Disclose categories of personal information collected, purposes of use, whether information is sold or shared, and retention periods at or before the point of collection.",
        guidance:
          "Display a direct hyperlink to Notice at Collection on all web landing pages and form inputs.",
        mandatory: true,
      },
      {
        key: "ccpa_opt_out_sale",
        article: "§ 1798.120",
        title: '"Do Not Sell or Share My Personal Information"',
        description:
          "Consumers have the right to opt out of the sale or sharing of their personal information for cross-context behavioral advertising.",
        guidance:
          "Implement a prominent 'Do Not Sell or Share My Personal Information' footer link and honor opt-out cookies.",
        mandatory: true,
      },
      {
        key: "ccpa_gpc_signals",
        article: "11 CCR § 7025",
        title: "Global Privacy Control (GPC) Signal Recognition",
        description:
          "Websites must detect and automatically honor browser-level opt-out preference signals (e.g., GPC) as a valid opt-out request.",
        guidance:
          "Inspect Sec-GPC HTTP headers and navigator.globalPrivacyControl to suppress third-party marketing tags.",
        mandatory: true,
      },
      {
        key: "ccpa_limit_sensitive",
        article: "§ 1798.121",
        title: "Right to Limit Use of Sensitive Personal Information",
        description:
          "Provide a link to 'Limit the Use of My Sensitive Personal Information' if using sensitive attributes (precise geolocation, race, health, SSN) beyond service delivery.",
        guidance: "Segregate sensitive PI attributes and restrict downstream vendor processing.",
        mandatory: true,
      },
      {
        key: "ccpa_service_provider_contracts",
        article: "§ 1798.140(ag)",
        title: "Service Provider Agreement Restrictions",
        description:
          "Contracts with vendors must prohibit retaining, using, or disclosing personal information for any purpose other than the business purposes specified in the contract.",
        guidance:
          "Execute CCPA-compliant Service Provider Addenda with all cloud and analytics vendors.",
        mandatory: true,
      },
    ],
  },

  eu_ai_act: {
    id: "eu_ai_act",
    name: "EU Artificial Intelligence Act",
    shortName: "EU AI Act",
    jurisdiction: "European Union",
    legalReference: "Regulation (EU) 2024/1689",
    badgeClass: "border-purple-500/30 bg-purple-500/10 text-purple-400",
    requirements: [
      {
        key: "ai_risk_classification",
        article: "Articles 5 & 6",
        title: "AI Risk Classification & Prohibitions",
        description:
          "Determine whether the AI system is prohibited (subliminal manipulation, social scoring, biometric categorization) or High-Risk under Annex III (recruitment, credit, essential services).",
        guidance:
          "Document AI architecture, input features, and verify absence of prohibited manipulative techniques.",
        mandatory: true,
      },
      {
        key: "ai_data_governance",
        article: "Article 10",
        title: "Data Governance & Bias Mitigation",
        description:
          "Training, validation, and testing datasets must be examined for potential biases, gaps, and statistical shortcomings affecting data subjects.",
        guidance:
          "Perform demographic parity checks, document training data lineage, and sanitize sensitive proxies.",
        mandatory: true,
      },
      {
        key: "ai_transparency_disclosure",
        article: "Article 13 & 50",
        title: "Transparency & User Notification",
        description:
          "Users must be clearly informed when they are interacting with an AI system, and synthetic/generated content (deepfakes, AI text) must be detectably watermarked.",
        guidance:
          "Display clear inline disclaimer: 'This feature is powered by AI' and disclose model capabilities/limitations.",
        mandatory: true,
      },
      {
        key: "ai_human_oversight",
        article: "Article 14",
        title: "Human Oversight & Intervention (HITL)",
        description:
          "AI systems must be designed to enable natural persons to oversee operation, detect automation bias, and override or stop the system.",
        guidance:
          "Provide administrative manual override, human-in-the-loop validation, and kill-switch mechanisms.",
        mandatory: true,
      },
      {
        key: "ai_accuracy_cybersecurity",
        article: "Article 15",
        title: "Accuracy, Robustness & Cybersecurity",
        description:
          "High-risk AI systems must achieve appropriate levels of accuracy and resilience against adversarial inputs, prompt injection, and data poisoning.",
        guidance:
          "Establish guardrails against prompt injection, model drift tracking, and automated fallback routines.",
        mandatory: true,
      },
    ],
  },

  soc2: {
    id: "soc2",
    name: "SOC 2 Type II (Trust Services Criteria)",
    shortName: "SOC 2 Type II",
    jurisdiction: "United States / Global",
    legalReference: "AICPA TSP Section 100",
    badgeClass: "border-cyan-500/30 bg-cyan-500/10 text-cyan-400",
    requirements: [
      {
        key: "soc2_cc6_access_control",
        article: "CC6.1 / CC6.2",
        title: "Logical Access Security & Identity Governance",
        description:
          "The entity implements logical access security software, multi-factor authentication (MFA), and role-based access control (RBAC) to restrict unauthorized access to sensitive systems.",
        guidance:
          "Enforce mandatory MFA on all administration portals, rotate service credentials every 90 days, and audit IAM permissions quarterly.",
        mandatory: true,
      },
      {
        key: "soc2_cc6_data_transmission",
        article: "CC6.6 / CC6.7",
        title: "Encryption in Transit and at Rest",
        description:
          "Customer data is protected against unauthorized alteration or disclosure through encryption across public networks and at rest in production datastores.",
        guidance:
          "Verify TLS 1.3 for all web traffic, AES-256 for persistent database storage, and strict cryptographic key rotation policies.",
        mandatory: true,
      },
      {
        key: "soc2_cc7_vulnerability_mgmt",
        article: "CC7.1 / CC7.2",
        title: "Vulnerability Management & Incident Monitoring",
        description:
          "The entity continuously detects, scans, and remediates software vulnerabilities, unauthorized configuration changes, and active security anomalies.",
        guidance:
          "Implement automated SAST/DAST CI/CD scanners, 24/7 SIEM alert logging, and annual third-party penetration testing.",
        mandatory: true,
      },
      {
        key: "soc2_p3_privacy_notice",
        article: "P3.1 / P3.2",
        title: "Privacy Notice & Purpose Commitment",
        description:
          "The entity provides notice of its privacy practices specifying what information is collected, how it is processed, and third parties to whom it is disclosed.",
        guidance:
          "Ensure published privacy notice aligns with actual data flows, tracking scripts, and sub-processor agreements.",
        mandatory: true,
      },
      {
        key: "soc2_p6_data_retention",
        article: "P6.1",
        title: "Data Retention & Secure Disposal",
        description:
          "Personal information is retained only as long as necessary to fulfill the stated purposes and securely sanitized or permanently deleted thereafter.",
        guidance:
          "Automate database retention caps, tombstone purging, and verified crypto-erasure of backups.",
        mandatory: true,
      },
    ],
  },

  hipaa: {
    id: "hipaa",
    name: "Health Insurance Portability & Accountability Act",
    shortName: "HIPAA Security & Privacy",
    jurisdiction: "United States (Healthcare)",
    legalReference: "45 CFR Parts 160 & 164",
    badgeClass: "border-rose-500/30 bg-rose-500/10 text-rose-400",
    requirements: [
      {
        key: "hipaa_tech_access_control",
        article: "45 CFR § 164.312(a)(1)",
        title: "Unique User Identification & Emergency Access",
        description:
          "Implement technical policies and procedures to allow only authorized personnel to access electronic protected health information (ePHI).",
        guidance:
          "Assign unique credentials per staff member, disallow shared accounts, and implement an audited emergency break-glass procedure.",
        mandatory: true,
      },
      {
        key: "hipaa_encryption_standards",
        article: "45 CFR § 164.312(a)(2)(iv) & (e)(2)(ii)",
        title: "ePHI Encryption & Decryption Mechanisms",
        description:
          "Encrypt ePHI whenever deemed reasonable and appropriate, both while stored at rest and during electronic transmission over external networks.",
        guidance:
          "Enforce NIST FIPS 140-2 validated cryptographic modules, TLS 1.3 in transit, and client-side encryption for sensitive health forms.",
        mandatory: true,
      },
      {
        key: "hipaa_audit_controls",
        article: "45 CFR § 164.312(b)",
        title: "Audit Logs & Access Tracking",
        description:
          "Implement hardware, software, and procedural mechanisms that record and examine activity in information systems that contain or use ePHI.",
        guidance:
          "Retain immutable audit trails of all view, modify, and delete actions on patient/client records for at least 6 years.",
        mandatory: true,
      },
      {
        key: "hipaa_baa_contracts",
        article: "45 CFR § 164.504(e)",
        title: "Business Associate Agreements (BAA)",
        description:
          "Execute binding Business Associate Agreements with all cloud hosts, sub-processors, and third-party vendors handling or transmitting ePHI.",
        guidance:
          "Verify signed BAAs with all cloud infrastructure (AWS/GCP/Azure), database hosts, and communication APIs before processing health data.",
        mandatory: true,
      },
      {
        key: "hipaa_minimum_necessary",
        article: "45 CFR § 164.502(b)",
        title: "Minimum Necessary Rule & Data Segregation",
        description:
          "Make reasonable efforts to limit protected health information to the minimum necessary to accomplish the intended purpose of the use or disclosure.",
        guidance:
          "Segregate health diagnostics from public web telemetry; strip PHI from marketing analytics and error logs.",
        mandatory: true,
      },
    ],
  },

  iso27001: {
    id: "iso27001",
    name: "ISO/IEC 27001:2022 & ISO/IEC 27701:2019 (PIMS)",
    shortName: "ISO 27001 / 27701",
    jurisdiction: "International Standard",
    legalReference: "ISO/IEC 27001:2022 / ISO 27701:2019",
    badgeClass: "border-indigo-500/30 bg-indigo-500/10 text-indigo-400",
    requirements: [
      {
        key: "iso_a5_15_access_control",
        article: "Annex A.5.15 & A.5.18",
        title: "Access Control & Privileged Access Rights",
        description:
          "Rules to control physical and logical access to information and other associated assets must be established and applied according to business and topic-specific requirements.",
        guidance:
          "Enforce Principle of Least Privilege, just-in-time privilege escalation, and zero trust network architecture.",
        mandatory: true,
      },
      {
        key: "iso_a8_24_cryptography",
        article: "Annex A.8.24",
        title: "Use of Cryptography & Key Management",
        description:
          "Rules for the effective use of cryptography, including cryptographic key management throughout their whole lifecycle, must be defined and implemented.",
        guidance:
          "Use automated Hardware Security Modules (HSM) or cloud KMS with annual key rotation and secure key destruction policies.",
        mandatory: true,
      },
      {
        key: "iso_7_2_pims_consent",
        article: "ISO 27701 Clause 7.2",
        title: "Consent Management & Purpose Specification",
        description:
          "PII controllers must identify and document the specific purposes for which PII is processed and determine lawful bases prior to collection.",
        guidance:
          "Maintain explicit consent logs with timestamp, banner version, and privacy policy revision hash.",
        mandatory: true,
      },
      {
        key: "iso_7_4_privacy_by_design",
        article: "ISO 27701 Clause 7.4.4",
        title: "Privacy by Design & Default (PbD)",
        description:
          "Information systems and processes must be designed such that collection and processing of PII are limited to what is strictly necessary.",
        guidance:
          "Incorporate privacy threat modeling and automated DPIA checkpoints into sprint planning and CI/CD pipelines.",
        mandatory: true,
      },
    ],
  },

  nist_privacy: {
    id: "nist_privacy",
    name: "NIST Privacy Framework (Version 1.0)",
    shortName: "NIST Privacy",
    jurisdiction: "United States / Federal & Enterprise",
    legalReference: "NIST CSWP 06",
    badgeClass: "border-teal-500/30 bg-teal-500/10 text-teal-400",
    requirements: [
      {
        key: "nist_id_inventory",
        article: "IDENTIFY-P (ID.IM-P)",
        title: "Inventory and Mapping of Data Processing Operations",
        description:
          "Systems, products, and services that process data are identified and inventoried, including owners, third-party sub-processors, and system components.",
        guidance:
          "Maintain live data inventory with classification tags, cross-border paths, and system dependencies.",
        mandatory: true,
      },
      {
        key: "nist_gv_governance",
        article: "GOVERN-P (GV.PO-P)",
        title: "Governance & Privacy Policies",
        description:
          "Organizational privacy policies and procedures are established, communicated, and maintained to reflect legal requirements and privacy values.",
        guidance:
          "Formally assign Privacy Officer oversight, conduct annual workforce training, and audit DPIA coverage.",
        mandatory: true,
      },
      {
        key: "nist_ct_control",
        article: "CONTROL-P (CT.DM-P)",
        title: "Data Processing Controls & Minimization",
        description:
          "Data are managed consistent with the organization’s risk strategy to protect individuals' privacy through technical and operational safeguards.",
        guidance:
          "Implement data de-identification, pseudonymization, and selective field-level tokenization.",
        mandatory: true,
      },
      {
        key: "nist_pr_protection",
        article: "PROTECT-P (PR.DS-P)",
        title: "Data Security & Breach Containment",
        description:
          "Technical security safeguards are applied to protect data against unauthorized disclosure, loss, or manipulation.",
        guidance:
          "Establish incident response playbook with 72-hour regulatory notification criteria and regular tabletop simulations.",
        mandatory: true,
      },
    ],
  },
};


export const STATUS_CONFIG: Record<
  ComplianceStatus,
  { label: string; badgeClass: string; score: number }
> = {
  compliant: {
    label: "Compliant",
    badgeClass: "border-green/30 bg-green-tint text-green",
    score: 1,
  },
  partial: {
    label: "Partial",
    badgeClass: "border-orange/30 bg-orange-tint text-orange",
    score: 0.5,
  },
  non_compliant: {
    label: "Non-compliant",
    badgeClass: "border-red/30 bg-red-tint text-red",
    score: 0,
  },
  not_applicable: {
    label: "N/A",
    badgeClass: "border-line bg-canvas text-ink-3",
    score: 1,
  },
  unverified: {
    label: "Unverified",
    badgeClass: "border-line bg-field/60 text-ink-3",
    score: 0,
  },
};

export function computeFrameworkScore(
  framework: ComplianceFramework,
  statusMap: Record<string, { status: ComplianceStatus; notes?: string; evidence?: string }>,
) {
  if (framework.requirements.length === 0) return { percent: 100, compliantCount: 0, total: 0 };

  let totalScore = 0;
  let verifiedCount = 0;
  let compliantCount = 0;

  for (const req of framework.requirements) {
    const item = statusMap[req.key];
    const status: ComplianceStatus = item?.status ?? "unverified";
    const cfg = STATUS_CONFIG[status];
    totalScore += cfg.score;
    if (status !== "unverified") verifiedCount += 1;
    if (status === "compliant" || status === "not_applicable") compliantCount += 1;
  }

  const percent = Math.round((totalScore / framework.requirements.length) * 100);
  return {
    percent,
    verifiedCount,
    compliantCount,
    total: framework.requirements.length,
  };
}

/**
 * Checks if an assessment record belongs specifically to DPDP (India 2023)
 * as opposed to standard DPIA (GDPR/Global).
 */
export function isDpdpAssessment(record?: {
  regulations?: string[] | null | undefined;
  title?: string | null | undefined;
} | null): boolean {
  if (!record) return false;
  const regs = record.regulations ?? [];
  if (regs.length === 1 && regs[0] === "dpdpa") return true;
  if (regs.includes("dpdpa") && !regs.includes("gdpr")) return true;
  if (record.title) {
    const titleLower = record.title.toLowerCase();
    if (titleLower.includes("[dpdp]") || titleLower.includes("dpdp 2023") || titleLower.includes("dpdpa")) {
      return true;
    }
    if (/dpdp|india/i.test(record.title) && !titleLower.includes("gdpr") && !titleLower.includes("dpia")) {
      return true;
    }
  }
  return false;
}
