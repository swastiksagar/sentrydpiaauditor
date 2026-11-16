export type SampleRisk = {
  title: string;
  description: string;
  likelihood: number;
  severity: number;
  mitigation: string;
  residual_likelihood: number;
  residual_severity: number;
};

export type Sample = {
  title: string;
  team: string;
  purpose: string;
  description: string;
  data_subjects: string;
  legal_basis: string;
  status: string;
  data_categories: string[];
  answers: Record<string, string>;
  risks: SampleRisk[];
};

export const SAMPLE_ASSESSMENTS: Sample[] = [
  {
    title: "Customer support chatbot",
    team: "Customer experience",
    purpose: "Answer product questions and triage support tickets using an AI assistant.",
    description:
      "Chat transcripts are processed by a third-party model provider and stored for 90 days for quality review.",
    data_subjects: "Customers and trial users",
    legal_basis: "Legitimate interest",
    status: "in_review",
    data_categories: ["Contact details", "Behavioural data"],
    answers: {
      p1: "Name, email, chat transcript, product usage context.",
      p2: "Roughly 40,000 customers per year.",
      p3: "Support desk, AI model provider, data warehouse.",
      p4: "yes",
      n1: "Legitimate interest, balanced against a documented LIA.",
      n2: "no",
      n3: "Transcripts deleted after 90 days; aggregates kept for 12 months.",
      n4: "yes",
      r1: "no",
      r2: "no",
      r3: "no",
      r4: "yes",
      r5: "no",
      r6: "A transcript containing account details is exposed to the wrong agent.",
      s1: "yes",
      s2: "yes",
      s3: "yes",
      s4: "Redaction of payment data before the transcript leaves the product.",
      s5: "yes",
    },
    risks: [
      {
        title: "Transcript leakage to the model provider",
        description: "Free-text messages may contain identifiers the customer volunteers.",
        likelihood: 3,
        severity: 4,
        mitigation:
          "Automatic redaction, zero-retention contract with the provider, EU region only.",
        residual_likelihood: 2,
        residual_severity: 3,
      },
      {
        title: "Excessive retention of chat history",
        description: "Transcripts kept beyond the stated 90 days by backup jobs.",
        likelihood: 3,
        severity: 2,
        mitigation: "Automated deletion job plus quarterly retention audit.",
        residual_likelihood: 1,
        residual_severity: 2,
      },
    ],
  },
  {
    title: "Employee wellbeing survey",
    team: "People operations",
    purpose: "Measure workplace wellbeing across teams on a quarterly basis.",
    description:
      "Responses are pseudonymised and reported only at team level with a minimum group size of five.",
    data_subjects: "Employees and contractors",
    legal_basis: "Consent",
    status: "awaiting_approval",
    data_categories: ["Employment data", "Health data"],
    answers: {
      p1: "Team, tenure band, survey answers including stress indicators.",
      p2: "About 600 employees.",
      p3: "Survey platform and the people analytics workspace.",
      p4: "no",
      n1: "Explicit consent, freely given and withdrawable.",
      n2: "yes",
      n3: "Raw responses deleted after 6 months; aggregates kept 3 years.",
      n4: "yes",
      r1: "yes",
      r2: "no",
      r3: "yes",
      r4: "no",
      r5: "no",
      r6: "An employee is identified from a small team's answers and treated unfairly.",
      s1: "yes",
      s2: "yes",
      s3: "yes",
      s4: "Minimum group size of five, no manager access to raw data.",
      s5: "yes",
    },
    risks: [
      {
        title: "Re-identification in small teams",
        description: "Combining team, tenure and answers could single out an individual.",
        likelihood: 3,
        severity: 4,
        mitigation: "Suppress any group under five respondents and drop tenure from reports.",
        residual_likelihood: 1,
        residual_severity: 3,
      },
      {
        title: "Perceived pressure to participate",
        description: "Consent may not be freely given in an employment relationship.",
        likelihood: 4,
        severity: 3,
        mitigation: "Fully optional, no participation tracking, reminder sent once only.",
        residual_likelihood: 2,
        residual_severity: 2,
      },
    ],
  },
  {
    title: "Marketing website analytics",
    team: "Growth",
    purpose: "Understand which pages lead to sign-ups so the site can be improved.",
    description: "Cookie-based analytics with IP truncation, loaded only after consent.",
    data_subjects: "Website visitors",
    legal_basis: "Consent",
    status: "approved",
    data_categories: ["Behavioural data", "Location data"],
    answers: {
      p1: "Truncated IP, page views, referrer, device type.",
      p2: "Around 120,000 visitors per month.",
      p3: "Analytics provider hosted in the EU.",
      p4: "no",
      n1: "Consent captured through the cookie banner.",
      n2: "yes",
      n3: "Event data retained for 14 months.",
      n4: "yes",
      r1: "no",
      r2: "no",
      r3: "no",
      r4: "no",
      r5: "yes",
      r6: "A visitor's browsing history is linked to their identity without consent.",
      s1: "yes",
      s2: "yes",
      s3: "yes",
      s4: "IP truncation, no cross-site tracking, consent required before any script loads.",
      s5: "yes",
    },
    risks: [
      {
        title: "Tracking without valid consent",
        description: "Scripts firing before the visitor makes a choice.",
        likelihood: 2,
        severity: 3,
        mitigation: "Consent-gated tag manager plus an automated monthly scan.",
        residual_likelihood: 1,
        residual_severity: 2,
      },
    ],
  },
];
