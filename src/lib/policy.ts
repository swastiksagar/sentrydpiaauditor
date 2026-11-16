export type PolicyInput = {
  company: string;
  website: string;
  contactEmail: string;
  dpoName: string;
  address: string;
  categories: string[];
  purposes: string[];
  lawfulBases: string[];
  processors: string;
  retention: string;
  transfers: boolean;
  cookies: boolean;
  automatedDecisions: boolean;
  supervisoryAuthority: string;
};

export const DEFAULT_POLICY: PolicyInput = {
  company: "",
  website: "",
  contactEmail: "",
  dpoName: "",
  address: "",
  categories: ["Contact details", "Identity data"],
  purposes: ["Providing and maintaining the service", "Customer support"],
  lawfulBases: ["Contract", "Legitimate interest"],
  processors: "Hosting provider, email provider, analytics provider",
  retention: "For as long as your account is active, then 12 months",
  transfers: false,
  cookies: true,
  automatedDecisions: false,
  supervisoryAuthority: "your national data protection authority",
};

export const PURPOSE_OPTIONS = [
  "Providing and maintaining the service",
  "Customer support",
  "Billing and payments",
  "Security and fraud prevention",
  "Product analytics and improvement",
  "Marketing communications",
  "Legal and regulatory compliance",
];

export const LAWFUL_BASIS_OPTIONS = [
  "Consent",
  "Contract",
  "Legal obligation",
  "Vital interests",
  "Public task",
  "Legitimate interest",
];

function bullets(items: string[]) {
  return items.length > 0 ? items.map((item) => `- ${item}`).join("\n") : "- (none recorded)";
}

export function buildPolicy(input: PolicyInput) {
  const company = input.company || "[Company name]";
  const today = new Date().toISOString().slice(0, 10);

  return `# Privacy Policy — ${company}

_Last updated: ${today}_

${company} ("we", "us") respects your privacy. This policy explains what personal data we collect${input.website ? ` through ${input.website}` : ""}, why we collect it, and the rights you have over it.

## 1. Who we are

${company}${input.address ? `, ${input.address}` : ""} is the data controller for the personal data described in this policy.
${input.dpoName ? `Our data protection contact is ${input.dpoName}.` : ""}
${input.contactEmail ? `You can reach us at ${input.contactEmail}.` : "Contact details: [add an email address]."}

## 2. What personal data we collect

${bullets(input.categories)}

## 3. Why we use your data

${bullets(input.purposes)}

## 4. Our lawful bases

We rely on the following lawful bases under the GDPR:

${bullets(input.lawfulBases)}

Where we rely on consent, you may withdraw it at any time without affecting processing carried out before withdrawal.

## 5. Who we share data with

We share personal data only with service providers acting on our instructions under a written data processing agreement:

${input.processors || "- (none recorded)"}

We never sell your personal data.

## 6. International transfers

${
  input.transfers
    ? "Some of our providers are located outside the European Economic Area. Those transfers rely on the European Commission's Standard Contractual Clauses together with additional technical measures such as encryption."
    : "We keep personal data within the European Economic Area. If that changes we will update this policy and put appropriate safeguards in place first."
}

## 7. How long we keep data

${input.retention}

## 8. Cookies and similar technologies

${
  input.cookies
    ? "We use strictly necessary cookies to run the service, and optional cookies for analytics only where you have given consent. You can change your choice at any time from the cookie settings."
    : "We do not use cookies beyond those strictly required to deliver the service."
}

## 9. Automated decision-making

${
  input.automatedDecisions
    ? "We carry out automated decision-making or profiling that may significantly affect you. You can ask for human review of any such decision, express your point of view, and contest the outcome."
    : "We do not make decisions about you based solely on automated processing."
}

## 10. How we protect your data

We apply encryption in transit and at rest, role-based access control with regular reviews, logging and monitoring, supplier due diligence, and a documented breach response procedure. High-risk processing is assessed through a data protection impact assessment before launch.

## 11. Your rights

You have the right to access, rectify, erase, restrict, and port your personal data, and to object to processing based on legitimate interests. To exercise any right, contact us${input.contactEmail ? ` at ${input.contactEmail}` : ""}. We respond within one month.

If you are not satisfied with our response, you may lodge a complaint with ${input.supervisoryAuthority}.

## 12. Changes to this policy

We review this policy at least once a year and whenever our processing changes materially. The date at the top shows the latest version.
`;
}
