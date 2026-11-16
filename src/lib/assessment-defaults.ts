import { CONTROL_FRAMEWORK } from "./controls";
import { FRAMEWORKS, type RegulationId } from "./frameworks";
import { QUESTIONS } from "./dpia";
import {
  evaluateComplianceRequirement,
  type ComplianceEvaluationContext,
} from "./compliance-intelligence";

export function getDefaultAnswers(payload: {
  title: string;
  purpose?: string;
  data_categories?: string[];
}): Record<string, string> {
  const cats =
    payload.data_categories && payload.data_categories.length > 0
      ? payload.data_categories.join(", ")
      : "Contact details, device identifiers, activity logs";

  return {
    p1: cats,
    p2: "Customers, prospective users, and registered account holders (approx. 25,000 annually).",
    p3: "Cloud hosting provider, encrypted primary database, operational analytics platform.",
    p4: "no",
    n1: "Legitimate interests (GDPR Art. 6(1)(f)) balanced with comprehensive privacy notice.",
    n2: "no",
    n3: "Personal data retained for the active account duration plus 12 months, followed by automated purging.",
    n4: "yes",
    r1: "no",
    r2: "no",
    r3: "no",
    r4: "no",
    r5: "no",
    r6: "Potential unauthorized exposure of contact information during transmission.",
    s1: "yes",
    s2: "yes",
    s3: "yes",
    s4: "TLS 1.3 in transit, AES-256 at rest, strict role-based access control (RBAC), and automated audit logs.",
    s5: "yes",
  };
}

export function getDefaultDpdpAnswers(payload: {
  title: string;
  purpose?: string;
  data_categories?: string[];
}): Record<string, string> {
  const cats =
    payload.data_categories && payload.data_categories.length > 0
      ? payload.data_categories.join(", ")
      : "Contact details, digital telemetry, authentication credentials";

  return {
    dpdp_q1: `Personal data collected includes: ${cats}. Itemized notice is provided to Data Principals specifying purpose and rights under Sec. 5.`,
    dpdp_q2: "yes",
    dpdp_q3: "yes",
    dpdp_q4: "Data Principals can withdraw consent through their profile privacy settings or by contacting the Grievance Redressal Officer without barrier under Sec. 6(4).",
    dpdp_q5: "TLS 1.3 encryption in transit, AES-256 encryption at rest, role-based access control (RBAC), multi-factor authentication, and audited log trails under Sec. 8(5).",
    dpdp_q6: "yes",
    dpdp_q7: "Automated database TTL purge daemons execute hard erasure upon specified purpose fulfillment or verified consent withdrawal under Sec. 8(7).",
    dpdp_q8: "yes",
    dpdp_q9: "yes",
    dpdp_q10: "Self-serve data portal enables Data Principals to view summary of data processed, request correction of inaccurate data, and demand complete erasure under Sec. 11 & 12.",
    dpdp_q11: `Published Grievance Redressal Officer and designated redressal mechanism with response turnaround within statutory SLAs under Sec. 13.`,
    dpdp_q12: "yes",
  };
}

export function getDefaultControls(assessmentId: string) {
  const rows: Array<{
    id: string;
    assessment_id: string;
    control_id: string;
    observation: string;
    risk: string;
    mitigation: string;
    conclusion: string;
    created_at: string;
    updated_at: string;
  }> = [];

  const now = new Date().toISOString();

  for (const section of CONTROL_FRAMEWORK) {
    for (const control of section.controls) {
      rows.push({
        id: `ctrl-${assessmentId.slice(0, 8)}-${control.id}`,
        assessment_id: assessmentId,
        control_id: control.id,
        observation: `Verified technical control implemented in accordance with policy: ${control.control.slice(0, 90)}...`,
        risk: control.risk,
        mitigation: control.mitigation,
        conclusion: "Satisfactory",
        created_at: now,
        updated_at: now,
      });
    }
  }

  return rows;
}

export function getDefaultVendors(assessmentId: string, title = "") {
  const now = new Date().toISOString();
  const isAi = /ai|gpt|chat|bot|model/i.test(title);

  const vendors = [
    {
      id: `vnd-${assessmentId.slice(0, 8)}-1`,
      assessment_id: assessmentId,
      name: "Cloudflare Edge Security & CDN",
      domain: "cloudflare.com",
      category: "necessary" as const,
      country: "US",
      us_transfer_risk: false,
      loaded_pre_consent: false,
      notes: "DDoS mitigation, TLS termination, and edge caching.",
      owner_id: "00000000-0000-0000-0000-000000000001",
      created_at: now,
    },
    {
      id: `vnd-${assessmentId.slice(0, 8)}-2`,
      assessment_id: assessmentId,
      name: "Google Analytics 4",
      domain: "google-analytics.com",
      category: "analytics" as const,
      country: "US",
      us_transfer_risk: true,
      loaded_pre_consent: false,
      notes: "Aggregated site usage metrics with IP anonymization enabled.",
      owner_id: "00000000-0000-0000-0000-000000000001",
      created_at: now,
    },
    {
      id: `vnd-${assessmentId.slice(0, 8)}-3`,
      assessment_id: assessmentId,
      name: "Stripe Payments & Billing",
      domain: "stripe.com",
      category: "necessary" as const,
      country: "US",
      us_transfer_risk: true,
      loaded_pre_consent: false,
      notes: "PCI-DSS Level 1 payment processor under EU Standard Contractual Clauses (SCCs).",
      owner_id: "00000000-0000-0000-0000-000000000001",
      created_at: now,
    },
  ];

  if (isAi) {
    vendors.push({
      id: `vnd-${assessmentId.slice(0, 8)}-4`,
      assessment_id: assessmentId,
      name: "OpenAI Model API",
      domain: "api.openai.com",
      category: "necessary" as const,
      country: "US",
      us_transfer_risk: true,
      loaded_pre_consent: false,
      notes: "Zero-retention enterprise agreement for model inference.",
      owner_id: "00000000-0000-0000-0000-000000000001",
      created_at: now,
    });
  }

  return vendors;
}

export function getDefaultCompliance(
  assessmentId: string,
  regulations: string[] = ["gdpr", "dpdpa"],
  context?: import("./compliance-intelligence").ComplianceEvaluationContext,
) {
  const now = new Date().toISOString();
  const rows: Array<{
    id: string;
    assessment_id: string;
    owner_id: string;
    regulation: string;
    requirement_key: string;
    status: string;
    evidence: string;
    notes: string;
    created_at: string;
    updated_at: string;
  }> = [];

  const regIds = (regulations.length > 0 ? regulations : ["gdpr", "dpdpa"]) as RegulationId[];

  for (const regId of regIds) {
    const fw = FRAMEWORKS[regId];
    if (!fw) continue;

    for (const req of fw.requirements) {
      const evaluation = evaluateComplianceRequirement(regId, req, context ?? {});
      rows.push({
        id: `cmp-${assessmentId.slice(0, 8)}-${req.key}`,
        assessment_id: assessmentId,
        owner_id: "00000000-0000-0000-0000-000000000001",
        regulation: regId,
        requirement_key: req.key,
        status: evaluation.status,
        evidence: evaluation.evidence,
        notes: evaluation.notes,
        created_at: now,
        updated_at: now,
      });
    }
  }

  return rows;
}

export function getDefaultVersion(
  assessmentId: string,
  assessmentData: Record<string, unknown>,
  answers: Record<string, { answer: string; notes: string }> = {},
  risks: unknown[] = [],
) {
  const now = new Date().toISOString();
  return {
    id: `ver-${assessmentId.slice(0, 8)}-init`,
    assessment_id: assessmentId,
    version_number: "v1.0",
    label: "Initial Baseline Snapshot",
    note: "Comprehensive baseline DPIA risk and controls assessment.",
    snapshot: {
      assessment: assessmentData,
      answers,
      risks,
      score: assessmentData["risk_score"] ?? 3,
      captured_at: now,
    },
    created_by: "00000000-0000-0000-0000-000000000001",
    created_at: now,
  };
}
