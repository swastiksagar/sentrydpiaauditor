// Control framework derived from the DPDP/GDPR PIA-DPIA workbook.
export type FrameworkControl = { id: string; control: string; risk: string; mitigation: string };
export type FrameworkSection = { id: string; title: string; controls: FrameworkControl[] };

export const CONTROL_FRAMEWORK: FrameworkSection[] = [
  {
    id: "sec1",
    title: "Purpose specification",
    controls: [
      {
        id: "c1",
        control:
          "A documented list of personal and logistics data collected is maintained and reviewed, and data classification is performed to support defined processing purposes.",
        risk: "Risk of collecting personal/logistics data without a defined purpose.",
        mitigation:
          "Document all processing purposes for collected personal data; train staff; link all data fields to defined purposes; apply privacy-by-design.",
      },
      {
        id: "c2",
        control:
          "Controls are in place to ensure GPS and logistics data are used only for the specified and documented purposes.",
        risk: "Risk that GPS/logistics data may be reused for unintended secondary purposes.",
        mitigation:
          "Restrict secondary processing; require approval; document purpose; audit reuse.",
      },
      {
        id: "c3",
        control:
          "Clearly defined and documented purposes for processing personal data are approved by management and communicated to users and partners via privacy notices and agreements before data collection.",
        risk: "Purpose may be unclear to users or partners.",
        mitigation:
          "Publish detailed purposes: onboarding, routing, analytics, billing, compliance.",
      },
      {
        id: "c4",
        control:
          "Data minimization controls ensure collection is proportionate to defined purposes",
        risk: "Excessive collection (e.g., high-frequency GPS).",
        mitigation:
          "Define and document GPS data collection frequency based on business need, implement technical limits to restrict excessive collection, and periodically review data collection practices to ensure ongoing proportionality.",
      },
      {
        id: "c5",
        control: "Validation and update controls ensure data accuracy and completeness",
        risk: "Data from users/partners may be inaccurate or incomplete.",
        mitigation: "Standardize validation, periodic confirmations, and correction procedures",
      },
      {
        id: "c6",
        control:
          "Complete, accurate, and up-to-date documentation is maintained for policies, procedures, and data processing activities",
        risk: "Poor documentation creates compliance risks.",
        mitigation:
          "Implement a standardized documentation framework, conduct regular reviews and updates, and assign ownership to ensure all compliance-related records are maintained accurately.",
      },
      {
        id: "c7",
        control: "Verification and update controls ensure third-party data accuracy and timeliness",
        risk: "Third-party data may be outdated or incorrect.",
        mitigation:
          "Implement verification procedures, periodic updates, and contractual accuracy obligations",
      },
      {
        id: "c8",
        control:
          "Privacy notices and consent mechanisms clearly explain data collection, purpose, and scope",
        risk: "Users may not understand GPS/analytics collection.",
        mitigation:
          "Enhance transparency, use plain-language notices, and conduct awareness campaigns",
      },
      {
        id: "c9",
        control:
          "Access restrictions, approval workflows, and monitoring prevent unauthorized collection",
        risk: "Risk of unauthorized data collection.",
        mitigation:
          "Strengthen access controls, enforce approvals, and review collection practices periodically",
      },
      {
        id: "c10",
        control:
          "Are there any secondary purposes for processing personal information, and if so, are they justified and transparent?",
        risk: "Users may not understand benchmarking/analytics reuse.",
        mitigation:
          "Enhance transparency, provide plain-language explanations, and conduct awareness campaigns",
      },
      {
        id: "c11",
        control: "Are these purposes communicated transparently to data subjects?",
        risk: "Lack of visibility into analytics usage.",
        mitigation:
          "Implement comprehensive monitoring, maintain access logs, and conduct regular reviews",
      },
      {
        id: "c12",
        control: "Privacy notices and guidance clearly explain the purpose and use of identifiers",
        risk: "Users may misunderstand why identifiers are used.",
        mitigation:
          "Improve communication with plain-language explanations and awareness campaigns",
      },
    ],
  },
  {
    id: "sec2",
    title: "Data limitation",
    controls: [
      {
        id: "c13",
        control: "Data minimization controls ensure only necessary details are collected",
        risk: "Risk of collecting unnecessary identity/logistics details.",
        mitigation: "Review data elements, document necessity, and remove unnecessary fields",
      },
      {
        id: "c14",
        control: "Privacy notices and disclosures ensure transparency of data practices",
        risk: "Potential lack of transparency.",
        mitigation: "Improve clarity of notices and review disclosures regularly",
      },
      {
        id: "c15",
        control:
          "Optional fields are justified, clearly labeled, and limited to necessary information",
        risk: "Optional fields may capture excess data.",
        mitigation: "Review optional fields, document justification, and remove unnecessary fields",
      },
      {
        id: "c16",
        control:
          "Role-based access controls, authentication, and logging restrict and monitor access",
        risk: "Risk of unauthorized or unmonitored access.",
        mitigation: "Enforce RBAC, conduct periodic reviews, and enhance access monitoring",
      },
      {
        id: "c17",
        control: "GPS collection limits are defined and aligned with data minimization",
        risk: "Excessive GPS frequency or detail.",
        mitigation: "Define limits, enforce technical controls, and review periodically",
      },
      {
        id: "c18",
        control:
          "Approved data-sharing agreements and controls limit data shared with third parties",
        risk: "Third-party integrations may send extra data.",
        mitigation: "Review integrations, restrict data fields, and perform periodic checks",
      },
      {
        id: "c19",
        control: "RBAC, authentication, and monitoring prevent unauthorized access",
        risk: "Unauthorized internal or external access to personal or logistics data may occur.",
        mitigation: "Enforce RBAC, review access regularly, and strengthen monitoring",
      },
    ],
  },
  {
    id: "sec3",
    title: "Right to information",
    controls: [
      {
        id: "c20",
        control: "Privacy notices and guidance clearly explain logistics data usage",
        risk: "Users may misunderstand how logistics data supports platform services.",
        mitigation: "Enhance clarity using plain language and examples",
      },
      {
        id: "c21",
        control:
          "Does the system/application provide data subjects with the right to access their personal information?",
        risk: "Limited visibility into data usage and system activities may frustrate user expectations.",
        mitigation: "Improve disclosures, dashboards, and transparency reviews",
      },
      {
        id: "c22",
        control: "Privacy notices and disclosures ensure transparent communication",
        risk: "Lack of transparency regarding personal or logistics data collection, use, or sharing.",
        mitigation: "Simplify notices and review transparency practices",
      },
      {
        id: "c23",
        control: "Plain-language privacy communications are used",
        risk: "Use of technical or legal language may confuse users and reduce their understanding of data practices.",
        mitigation: "Simplify language, add summaries, and review readability",
      },
      {
        id: "c24",
        control: "Indirect data sources are identified, documented, and disclosed",
        risk: "Indirect personal data sources (e.g., data received from partners, analytics tools, or third parties) may not be visible or disclosed to users.",
        mitigation: "Identify all sources, update notices, and review data flows",
      },
      {
        id: "c25",
        control: "Backend data fields are documented and reviewed for necessity",
        risk: "Hidden or undocumented backend data fields may result in collection or processing of personal data without user awareness.",
        mitigation: "Publish summary of collected data categories.",
      },
      {
        id: "c26",
        control: "Users are informed about data correction rights and processes",
        risk: "Users may have unclear expectations about how they can correct or update their personal or logistics data.",
        mitigation: "Improve communication and simplify correction procedures",
      },
      {
        id: "c27",
        control: "Privacy notices clearly explain ID tracking and linkage",
        risk: "Users may misunderstand how identifiers (IDs) are tracked, linked, or used across systems.",
        mitigation: "Improve plain-language explanations and examples",
      },
    ],
  },
  {
    id: "sec4",
    title: "Legal basis for data processing/transfer",
    controls: [
      {
        id: "c28",
        control: "Plain-language disclosures support informed consent for analytics",
        risk: "Use of complex or technical analytics may limit users’ ability to provide informed consent.",
        mitigation: "Simplify disclosures, add summaries, and review consent materials",
      },
      {
        id: "c29",
        control: "Consent processes ensure data provision is voluntary and informed",
        risk: "Users may feel coerced or compelled to provide personal or logistics data, undermining voluntary consent.",
        mitigation:
          "Clarify voluntariness, provide opt-out options, and review consent communications",
      },
      {
        id: "c30",
        control: "Consent evidence is recorded and stored to demonstrate accountability",
        risk: "Absence of documented evidence showing that users have provided consent for personal or logistics data collection and processing.",
        mitigation:
          "Implement formal recording, maintain historical records, and review periodically",
      },
      {
        id: "c31",
        control: "Consent is specific, purpose-limited, and clearly documented",
        risk: "Consent that is too broad or non-specific may lead to misuse of personal or logistics data beyond the user’s intended scope.",
        mitigation: "Review consent forms, clarify scope, and audit consent usage.",
      },
      {
        id: "c32",
        control: "Explicit, informed, and verifiable consent is obtained",
        risk: "Relying on implicit consent may result in users not truly understanding or agreeing to personal or logistics data processing, making the consent invalid.",
        mitigation: "Implement explicit consent mechanisms and audit consent processes",
      },
      {
        id: "c33",
        control: "Policies, approvals, and logs govern consent overrides",
        risk: "Staff may override user consent to access or process personal or logistics data in safety-critical situations, potentially impacting privacy rights.",
        mitigation: "Enforce policies, maintain logs, and audit consent overrides",
      },
      {
        id: "c34",
        control: "Validation and accuracy checks are applied to proxy data",
        risk: "Proxy data (e.g., inferred, aggregated, or surrogate data) may be inaccurate, leading to incorrect conclusions or decisions.",
        mitigation: "Implement validation checks, document assumptions, and review periodically",
      },
      {
        id: "c35",
        control: "All processing activities have documented and approved legal basis",
        risk: "Processing personal or logistics data without a documented legal basis may increase organizational liability and regulatory non-compliance.",
        mitigation: "Document legal basis, obtain approval, and perform periodic audits",
      },
      {
        id: "c36",
        control: "Regular audits and monitoring ensure compliance with DPDP and internal policies",
        risk: "Failure to comply with DPDP or internal privacy requirements may result in audit findings or non-compliance.",
        mitigation: "Formalize audit schedule, maintain records, and review audit effectiveness",
      },
      {
        id: "c37",
        control: "Compliance mechanisms ensure adherence to DPDP and other regulations",
        risk: "Non-compliance with DPDP or other applicable privacy regulations may result in penalties, legal action, or reputational damage.",
        mitigation: "Strengthen compliance, conduct reviews, train staff, and maintain records",
      },
    ],
  },
  {
    id: "sec5",
    title: "Right to access / Rectification / Deletion",
    controls: [
      {
        id: "c38",
        control: "Timely and accessible processes for data subject requests are in place",
        risk: "Users or staff may experience delays or barriers in accessing, correcting, or managing personal or logistics data, impacting rights and operational efficiency.",
        mitigation: "Streamline workflows, implement automation, and monitor response times",
      },
      {
        id: "c39",
        control:
          "Retention policies identify data that must be retained and enforce deletion restrictions",
        risk: "Certain personal or logistics data cannot be deleted due to legal, regulatory, or contractual obligations, potentially limiting compliance with user deletion requests.",
        mitigation:
          "Document retention requirements, enforce deletion restrictions, and review periodically",
      },
      {
        id: "c40",
        control: "Privacy notices and guidance clearly explain data restrictions",
        risk: "Users may not understand limitations or restrictions on how their personal or logistics data can be used, shared, or retained.",
        mitigation:
          "Simplify communications, use plain language, and review materials periodically",
      },
      {
        id: "c41",
        control: "Legal retention requirements are documented and enforced",
        risk: "Legal or regulatory obligations may prevent the deletion, correction, or restriction of personal or logistics data, limiting user rights.",
        mitigation:
          "Maintain register, implement controls, provide guidance, and review periodically",
      },
      {
        id: "c42",
        control: "HR data is validated, reviewed, and reconciled regularly",
        risk: "Inaccurate or outdated HR data may negatively impact operational decisions, payroll, compliance, or reporting.",
        mitigation: "Implement routine checks, automation, staff training, and audits",
      },
      {
        id: "c43",
        control: "Standardized SAR processes, tracking, and staff training ensure compliance",
        risk: "Requests from data subjects (SARs – Subject Access Requests) may not be handled consistently, leading to delays, incomplete responses, or non-compliance.",
        mitigation: "Standardize workflows, maintain logs, train staff, and audit processes",
      },
      {
        id: "c44",
        control:
          "Lack of standardized workflows, incomplete logs, insufficient staff training, or irregular audits",
        risk: "Lack of standardized workflows, incomplete logs, insufficient staff training, or irregular audits may lead to operational inefficiencies and non-compliance with DPDP requirements",
        mitigation:
          "Standardize workflows, maintain logs, train staff, and audit processes regularly",
      },
      {
        id: "c45",
        control: "Deadline tracking, reminders, and escalation procedures ensure timely compliance",
        risk: "Failure to meet legal or regulatory deadlines (e.g., data deletion, correction, or reporting obligations) may result in non-compliance, penalties, or reputational damage.",
        mitigation: "Implement tracking, automated reminders, escalation procedures, and audits",
      },
    ],
  },
  {
    id: "sec6",
    title: "Information Quality and Accuracy",
    controls: [
      {
        id: "c46",
        control: "Logistics data is validated, verified, and reconciled before use in analytics",
        risk: "Inaccurate or incomplete logistics data may lead to incorrect analytics results, impacting decision-making and operational efficiency.",
        mitigation: "Implement validation, reconciliation, staff training, and periodic audits",
      },
      {
        id: "c47",
        control: "Shared data is updated, validated, and communicated with partners",
        risk: "Partners or third parties may rely on outdated personal or logistics data, leading to incorrect decisions, reporting errors, or operational issues.",
        mitigation: "Implement refresh schedules, validation checks, and periodic audits",
      },
      {
        id: "c48",
        control: "Contact and GPS data are regularly updated, validated, and maintained",
        risk: "Outdated contact or GPS data may lead to inaccurate tracking, miscommunication, or operational inefficiencies.",
        mitigation: "Automated refresh; user verification prompts.",
      },
      {
        id: "c49",
        control: "Updates are validated, approved, and reconciled before application",
        risk: "Incorrect or erroneous updates to personal or logistics data may lead to operational errors, misinformed decisions, or harm to users or the organization.",
        mitigation: "Implement formal validation, approval, staff training, and audits",
      },
      {
        id: "c50",
        control: "Versioning, validation, and approval prevent overwriting accurate data",
        risk: "Correct personal or logistics data may be accidentally overwritten by erroneous updates, leading to data inaccuracies and operational issues.",
        mitigation: "Implement version control, validation, approvals, staff training, and audits",
      },
    ],
  },
  {
    id: "sec7",
    title: "Appropriate Security Measures",
    controls: [
      {
        id: "c51",
        control:
          "Access is restricted, consent is obtained, and usage is monitored to prevent misuse",
        risk: "Personal or logistics location data, or other sensitive information, may be misused intentionally or unintentionally, leading to privacy violations or operational risks.",
        mitigation:
          "Implement strict access controls, audit usage, enforce purpose limitation, and train staff",
      },
      {
        id: "c52",
        control: "Technical safeguards, monitoring, and incident response protect data",
        risk: "Unauthorized access, cyberattacks, or security breaches may compromise personal, logistics, or sensitive data, leading to data loss, privacy violations, or operational disruption.",
        mitigation:
          "Continuous monitoring, regular audits, staff training, and incident response plan",
      },
      {
        id: "c53",
        control:
          "Partner security assessments, contractual obligations, and monitoring ensure data protection",
        risk: "Partners or third-party service providers with weak security practices may expose personal, logistics, or sensitive data to breaches, misuse, or unauthorized access.",
        mitigation:
          "Conduct assessments, enforce obligations, monitor partners, and limit data sharing",
      },
      {
        id: "c54",
        control:
          "Role-based access, least privilege, reviews, and monitoring prevent excessive access",
        risk: "Users or staff with excessive access rights may unintentionally or intentionally access sensitive, personal, or logistics data beyond their job requirements, leading to privacy violations or operational risk.",
        mitigation:
          "Enforce least privilege, review access periodically, monitor, and correct excessive rights",
      },
      {
        id: "c55",
        control:
          "Staff training, validation checks, monitored workflows, and procedures minimize errors",
        risk: "Human errors in handling personal, logistics, or sensitive data may lead to inaccuracies, unauthorized access, or operational disruptions.",
        mitigation: "Regular training, automated checks, enforce SOPs, and periodic audits",
      },
      {
        id: "c56",
        control: "Encryption and secure protocols protect data in transit",
        risk: "Transmitting personal, logistics, or sensitive data in cleartext may expose it to interception or unauthorized access, compromising confidentiality and privacy.",
        mitigation: "Encryption and secure protocols protect data in transit",
      },
      {
        id: "c57",
        control:
          "Continuous monitoring, automated alerts, and incident response plan ensure timely action",
        risk: "Delays in detecting and responding to security incidents, breaches, or unauthorized access may increase the impact on personal, logistics, or sensitive data.",
        mitigation:
          "Real-time monitoring, automated alerts, test response plans, and conduct drills",
      },
      {
        id: "c58",
        control:
          "Regular threat assessments and risk analyses accurately evaluate potential impact",
        risk: "Failing to accurately assess the potential impact of threats to personal, logistics, or sensitive data may result in inadequate controls and increased risk of data breaches",
        mitigation:
          "Strengthen assessments, perform scenario testing, update analyses, and train staff",
      },
      {
        id: "c59",
        control:
          "Risk-based prioritization frameworks, reviews, and escalation ensure critical areas are addressed",
        risk: "Inaccurate prioritization of security, operational, or compliance activities may result in resources being allocated to less critical areas, leaving higher-risk areas insufficiently protected.",
        mitigation:
          "Establish clear criteria, review risks periodically, implement escalation, and train staff",
      },
      {
        id: "c60",
        control:
          "Role-based access, authentication, least privilege, monitoring, and reviews prevent unauthorized access",
        risk: "Unauthorized internal or external users may access personal, logistics, or sensitive data, leading to privacy violations, data breaches, or operational disruption.",
        mitigation:
          "Enforce least privilege, strong authentication, monitor activity, review access, remediate issues",
      },
      {
        id: "c61",
        control:
          "Configuration management, reviews, approvals, and automated checks prevent misconfigurations",
        risk: "Misconfiguration of systems, applications, or security settings may expose personal, logistics, or sensitive data to unauthorized access, breaches, or operational issues.",
        mitigation: "Standardize procedures, enforce approvals, conduct reviews, and train staff",
      },
      {
        id: "c62",
        control: "Standardized procedures, training, monitoring, and audits ensure consistency",
        risk: "Personal, logistics, or sensitive data may be handled inconsistently across processes, staff, or systems, leading to errors, privacy violations, or operational inefficiencies.",
        mitigation: "Enforce procedures, train staff, monitor, and audit regularly",
      },
      {
        id: "c63",
        control: "Encryption, secure protocols, and monitoring protect data in storage and transit",
        risk: "Personal, logistics, or sensitive data may be exposed to unauthorized access or interception during storage or transfer, leading to privacy violations or data breaches.",
        mitigation: "Enforce encryption, secure mechanisms, monitoring, and periodic audits",
      },
      {
        id: "c64",
        control: "Regular audits, risk assessments, and monitoring identify gaps",
        risk: "Unidentified gaps in processes, controls, or systems may leave personal, logistics, or sensitive data exposed, resulting in compliance, privacy, or operational risks.",
        mitigation:
          "Strengthen audits, continuous monitoring, document findings, and remediate gaps",
      },
      {
        id: "c65",
        control:
          "Strong authentication, network security, intrusion detection, monitoring, and response prevent unauthorized intrusion",
        risk: "Unauthorized intrusion by internal or external actors may compromise personal, logistics, or sensitive data, leading to data breaches, privacy violations, or operational disruption.",
        mitigation:
          "Strengthen security, implement intrusion detection, conduct testing, and maintain response plan",
      },
      {
        id: "c66",
        control: "Encryption, secure protocols, and monitoring protect data in transit",
        risk: "Personal, logistics, or sensitive data may be exposed, intercepted, or altered during transmission, leading to privacy violations, data breaches, or operational disruption.",
        mitigation:
          "Enforce encryption, use secure protocols, monitor network, and audit processes",
      },
      {
        id: "c67",
        control: "Clear roles, audit trails, documentation, and monitoring ensure accountability",
        risk: "Lack of accountability in handling personal, logistics, or sensitive data may lead to errors, unauthorized access, privacy violations, or non-compliance with regulatory requirements.",
        mitigation: "Define roles, maintain audit trails, review compliance, and train staff",
      },
      {
        id: "c68",
        control:
          "Data sharing agreements, restricted access, monitoring, and purpose alignment prevent misuse",
        risk: "Sharing personal, logistics, or sensitive data with partners or third parties may increase the risk of data breaches, unauthorized access, or misuse.",
        mitigation: "Enforce agreements, purpose limitation, monitoring, and regular audits",
      },
    ],
  },
  {
    id: "sec8",
    title: "Data Sharing, Disclosure/Publication and/or Transfer",
    controls: [
      {
        id: "c69",
        control:
          "Partner security assessments, contractual obligations, and monitoring ensure data protection",
        risk: "Partners or third-party service providers with weak security or data protection controls may expose personal, logistics, or sensitive data to breaches, misuse, or unauthorized access",
        mitigation:
          "Conduct assessments, enforce obligations, monitor partners, and limit data sharing",
      },
      {
        id: "c70",
        control:
          "Explicit, informed consent obtained, recorded, and managed with withdrawal options",
        risk: "Personal data may be processed without valid or sufficient consent from users, leading to privacy violations, non-compliance, or legal liabilities.",
        mitigation:
          "Strengthen consent procedures, maintain records, provide withdrawal options, and train staff",
      },
      {
        id: "c71",
        control:
          "Strong anonymization/pseudonymization, restricted access, and monitoring prevent re-identification",
        risk: "Anonymized or pseudonymized data may be re-identified, leading to exposure of personal information and privacy violations.",
        mitigation: "Strengthen anonymization, limit linkage, monitor for risks, and train staff",
      },
      {
        id: "c72",
        control:
          "Secure protocols, legal compliance, monitoring, and documentation protect data during transfers",
        risk: "Personal, logistics, or sensitive data may be transferred unlawfully or via insecure channels, increasing the risk of data breaches, privacy violations, or non-compliance.",
        mitigation:
          "Enforce secure protocols, ensure compliance, document transfers, monitor, and train staff",
      },
      {
        id: "c73",
        control:
          "Access restrictions, encryption, secure storage/transfer, monitoring, and incident response prevent exposure",
        risk: "Personal, logistics, or sensitive data may be exposed to unauthorized access, breaches, or misuse, compromising privacy and security.",
        mitigation:
          "Enforce access restrictions, encryption, monitoring, and incident response plan",
      },
      {
        id: "c74",
        control: "Encryption, secure protocols, access restrictions, and network monitoring",
        risk: "Personal, logistics, or sensitive data may be intercepted during transmission, resulting in unauthorized access, data leakage, or privacy violations.",
        mitigation:
          "Enforce encryption, secure protocols, continuous monitoring, and regular reviews",
      },
      {
        id: "c75",
        control: "Contract reviews ensure DPDP-aligned data protection obligations",
        risk: "Contracts with partners or service providers may not clearly align with data protection obligations, leading to unclear responsibilities, misuse of data, or regulatory non-compliance.",
        mitigation: "Standardize contracts, clarify obligations, and perform periodic reviews",
      },
      {
        id: "c76",
        control: "Defined retention policies and deletion/anonymization processes",
        risk: "Retaining data indefinitely increases risk.",
        mitigation: "Enforce schedules, automate deletion, review data periodically",
      },
    ],
  },
  {
    id: "sec9",
    title: "Data retention",
    controls: [
      {
        id: "c77",
        control: "Regular data reviews, retention rules, and update/deletion processes",
        risk: "Personal, logistics, or sensitive data may become outdated over time and continue to be stored or used, leading to inaccuracies, operational issues, and increased privacy risk.",
        mitigation: "Periodic reviews, automation, clear ownership, staff training",
      },
      {
        id: "c78",
        control: "Defined retention schedules and deletion/anonymization processes",
        risk: "Storing excessive historical personal, logistics, or sensitive data beyond business or legal need increases exposure to privacy, security, and compliance risks.",
        mitigation: "Automate purging, audit retention, and assign data ownership",
      },
      {
        id: "c79",
        control: "Governed archiving with access restrictions and retention alignment",
        risk: "Archiving personal, logistics, or sensitive data without defined controls or oversight may lead to excessive retention, unauthorized access, or non-compliance with data protection requirements.",
        mitigation: "Formal archiving policy, access restriction, periodic review, automation",
      },
      {
        id: "c80",
        control: "PII-minimized logging with masking and retention limits",
        risk: "System or application logs may capture excessive personal or sensitive information (PII), increasing exposure to unauthorized access, misuse, and compliance risk.",
        mitigation: "Reconfigure logging, mask PII, restrict access, enforce retention",
      },
      {
        id: "c81",
        control: "Legally defined retention schedules and deletion processes",
        risk: "Personal or logistics data may be retained longer than permitted by law or business purpose, leading to non-compliance with DPDP retention requirements and increased privacy risk.",
        mitigation: "Update schedules, automate deletion, perform audits",
      },
      {
        id: "c82",
        control: "Secure deletion procedures and verification mechanisms",
        risk: "Personal or logistics data may not be fully or securely deleted when no longer required, leading to unauthorized access, residual data exposure, and non-compliance with data protection obligations.",
        mitigation: "Automate deletion, verify backups, maintain logs",
      },
      {
        id: "c83",
        control: "Time-bound identifier use with pseudonymization",
        risk: "Long-term retention or reuse of identifiers may allow personal or logistics data to be linked over time, increasing the risk of profiling, re-identification, and misuse.",
        mitigation: "Expire/rotate IDs, restrict linking, periodic reviews",
      },
      {
        id: "c84",
        control: "Minimized, purpose-limited, and access-restricted location data",
        risk: "Collection or use of GPS and location data may expose individuals to personal safety risks such as tracking, stalking, or physical harm if misused, accessed without authorization, or disclosed improperly.",
        mitigation: "Reduce precision, restrict access, encrypt, and review usage",
      },
    ],
  },
  {
    id: "sec10",
    title: "Risks to Individuals (Other than the risks identified above)",
    controls: [
      {
        id: "c85",
        control: "DPIA/PIA risk identification, tracking, and ownership",
        risk: "Identified or emerging privacy and security risks may not be fully addressed due to incomplete risk assessment, lack of ownership, or insufficient follow-up actions.",
        mitigation: "Central risk register, ownership, periodic reviews",
      },
      {
        id: "c86",
        control: "DPIA/PIA risk assessment and mitigation process",
        risk: "Risks to individuals not fully assessed or mitigated",
        mitigation: "Document risks, assign owners, track and review actions",
      },
      {
        id: "c87",
        control: "Ongoing threat monitoring and periodic risk reassessment",
        risk: "Emerging threats may go unnoticed.",
        mitigation: "Continuous monitoring, regular reviews, escalation",
      },
      {
        id: "c88",
        control: "Standard policies, procedures, and training",
        risk: "Inconsistent compliance across teams.",
        mitigation: "Standardization, training, audits, ownership",
      },
    ],
  },
  {
    id: "sec11",
    title: "Accountability/Oversight mechanism",
    controls: [
      {
        id: "c89",
        control: "Defined data protection governance framework",
        risk: "Governance gaps may occur.",
        mitigation: "Clarify roles, strengthen oversight, periodic reviews",
      },
      {
        id: "c90",
        control: "Documented procedures with monitoring and audit",
        risk: "Risk of process drift.",
        mitigation: "Continuous monitoring, audits, training, corrective actions",
      },
      {
        id: "c91",
        control: "Track, assign, and review remediation actions",
        risk: "Follow-through may be insufficient.",
        mitigation: "Central risk register, ownership, periodic reviews, escalation",
      },
      {
        id: "c92",
        control: "Timely incident reporting with escalation procedures",
        risk: "Delay in reporting increases impact.",
        mitigation: "Define timelines, automate notifications, train staff, monitor adherence",
      },
      {
        id: "c93",
        control: "Defined processes for reporting, escalation, documentation, and notification",
        risk: "Delayed or inconsistent reporting of breaches and compliance issues",
        mitigation:
          "Implement procedures, train staff, maintain logs, perform audits, ensure timely notifications",
      },
    ],
  },
];

export const CONTROL_COUNT = CONTROL_FRAMEWORK.reduce(
  (sum, section) => sum + section.controls.length,
  0,
);

export const CONCLUSIONS = [
  "Risk sufficiently mitigated",
  "Residual risk accepted",
  "Action required",
  "Not applicable",
] as const;
export type Conclusion = (typeof CONCLUSIONS)[number];
