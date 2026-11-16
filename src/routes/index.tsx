import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  FileText,
  Globe,
  Layers,
  Lock,
  Plug,
  ScanSearch,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import shieldLogo from "@/assets/sentry-shield.png.asset.json";
import { ThemeToggle } from "@/components/beautiful-ui/ThemeToggle";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sentry DPIA — Crafted Primitives for AI-Native Privacy Impact Assessments" },
      {
        name: "description",
        content:
          "Run data protection impact assessments for modern web applications: scan sites and documents, synthesize DPIAs with AI primitives, track risks and approvals, and export auditor-ready reports.",
      },
      { property: "og:title", content: "Sentry DPIA — Crafted Primitives for AI-Native Privacy Assessments" },
      {
        property: "og:description",
        content:
          "Scan sites and documents, synthesize DPIAs with AI, track risks and sign-offs, and export auditor-ready reports.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const FEATURES = [
  {
    icon: ScanSearch,
    tag: "01 / RECON",
    title: "Deep Crawler & Live Probe",
    body: "Point Sentry at a public link, local development port, or upload design documents. The engine discovers forms, third-party trackers, and sensitive data flows behind sign-in walls.",
  },
  {
    icon: Sparkles,
    tag: "02 / SYNTHESIS",
    title: "AI-Drafted DPIAs & TOMs",
    body: "Synthesize full Article 35 GDPR impact assessments: automatically map legal bases, data subjects, processing categories, and technical safeguards in seconds.",
  },
  {
    icon: ShieldCheck,
    tag: "03 / MATRIX",
    title: "Multi-Framework Risk Matrix",
    body: "Score likelihood against severity on a calibrated 5x5 matrix. Cross-walk findings across ISO 27701, NIST Privacy Framework, EU AI Act, and UK GDPR.",
  },
  {
    icon: Workflow,
    tag: "04 / GOVERNANCE",
    title: "Multi-Party Sign-Off Workflow",
    body: "Route assessments through Privacy Officers, DPOs, and Legal Counsel with cryptographic SHA-256 fingerprinting and an immutable audit timeline.",
  },
  {
    icon: FileSpreadsheet,
    tag: "05 / AUDIT",
    title: "Multi-Sheet Excel & PDF Export",
    body: "Produce pixel-perfect, auditor-ready documentation: multi-tab Excel workbooks, executive PDF summaries, and machine-readable JSON registers.",
  },
  {
    icon: Plug,
    tag: "06 / ECOSYSTEM",
    title: "Webhooks, Slack & REST API",
    body: "Automate continuous privacy governance. Trigger webhooks on risk threshold breaches, sync DPO tasks to Jira, or embed the scanner into your CI/CD pipeline.",
  },
] as const;

const STEPS = [
  {
    num: "01",
    phase: "DISCOVER",
    title: "Scan & Harvest Architecture",
    body: "Provide a target web URL, authenticated session cookie, or architectural spec. The engine maps all data fields and third-party integrations.",
  },
  {
    num: "02",
    phase: "SYNTHESIZE",
    title: "AI Analysis & Risk Scoring",
    body: "Selected reasoning models analyze legal justification, detect international data transfers, and generate tailored mitigation controls.",
  },
  {
    num: "03",
    phase: "VERIFY",
    title: "Sign-Off & Auditor Export",
    body: "Collaborate with legal reviewers, complete cryptographic sign-offs, and export executive-ready reports for regulatory oversight.",
  },
] as const;

function HomePage() {
  return (
    <div className="min-h-screen bg-page text-ink antialiased selection:bg-accent/15 selection:text-accent">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8">
          <Link to="/" className="flex items-center gap-3 group shrink-0">
            <div className="relative flex size-8 items-center justify-center rounded-control border border-line bg-canvas p-1 shadow-hairline transition-all group-hover:border-accent/40">
              <img src={shieldLogo.url} alt="Sentry DPIA" className="size-6 object-contain" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2 font-mono text-[13px] font-semibold tracking-tight text-ink">
                <span>SENTRY DPIA</span>
                <span className="rounded-chip border border-accent/20 bg-accent-tint px-1.5 py-0.5 text-[10px] font-mono text-accent">
                  AI-NATIVE
                </span>
              </div>
              <div className="text-[11px] text-ink-3 font-normal">
                Autonomous Privacy Engineering
              </div>
            </div>
          </Link>

          <nav className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-1 rounded-full border border-line bg-field/60 p-0.5 shadow-hairline">
              <Link
                to="/register"
                className="rounded-full px-3 py-1 text-[12px] font-medium text-ink-3 hover:text-ink hover:bg-surface transition-colors"
              >
                Register
              </Link>
              <Link
                to="/generate"
                className="rounded-full px-3 py-1 text-[12px] font-medium text-ink-3 hover:text-ink hover:bg-surface transition-colors"
              >
                AI Generator
              </Link>
              <Link
                to="/templates"
                className="rounded-full px-3 py-1 text-[12px] font-medium text-ink-3 hover:text-ink hover:bg-surface transition-colors"
              >
                Templates
              </Link>
              <Link
                to="/integrations"
                className="rounded-full px-3 py-1 text-[12px] font-medium text-ink-3 hover:text-ink hover:bg-surface transition-colors"
              >
                Integrations
              </Link>
            </div>

            <ThemeToggle />

            <Link to="/register">
              <Button size="sm" className="shadow-btn font-mono text-[12px]">
                Launch Workspace
                <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Hero Section */}
        <section className="relative py-16 sm:py-24 text-center">
          {/* Index Pill */}
          <div className="inline-flex items-center gap-2 rounded-chip border border-line bg-canvas px-3 py-1 text-[11px] font-mono text-ink-2 shadow-hairline">
            <span className="size-1.5 rounded-full bg-accent animate-pulse" />
            <span className="text-accent font-semibold">00 / AI-NATIVE</span>
            <span className="text-ink-3">·</span>
            <span>GDPR Art. 35 · ISO 27701 · NIST Privacy Framework</span>
          </div>

          <h1 className="mx-auto mt-6 max-w-3xl font-display text-4xl sm:text-6xl font-bold tracking-tight text-ink sm:leading-[1.12]">
            Privacy impact assessments crafted for AI-native teams
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-ink-2">
            Scan web applications, map sensitive data flows, synthesize auditor-grade DPIAs with AI reasoning,
            and maintain an immutable, cryptographic risk register.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/generate">
              <Button size="lg" className="shadow-btn px-6 font-semibold">
                <Sparkles className="size-4" />
                Generate DPIA with AI
                <ArrowRight className="size-4" />
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="outline" size="lg" className="shadow-btn px-6 font-semibold gap-2">
                <ShieldCheck className="size-4 text-accent" />
                <span>Open Risk Register</span>
              </Button>
            </Link>
          </div>

          {/* Interactive AI Primitives Hero Showcase Card */}
          <div className="mt-14 mx-auto max-w-4xl text-left rounded-card border border-line bg-surface p-5 sm:p-7 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex size-7 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/20">
                  <Cpu className="size-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 font-mono text-[12px] font-semibold text-ink">
                    <span>AUTONOMOUS DPIA DRAFTER</span>
                    <span className="rounded-chip border border-green/20 bg-green-tint px-1.5 py-0.5 text-[10px] font-mono text-green">
                      ACTIVE RUN
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-ink-3">Target: https://portal.enterprise-health.io/api</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-chip border border-line bg-canvas px-2.5 py-1 font-mono text-[11px] text-ink-2 shadow-hairline">
                  Model: claude-3-5-sonnet
                </span>
                <span className="rounded-chip border border-line bg-field px-2.5 py-1 font-mono text-[11px] text-ink-2">
                  4 Tasks · 0 Errors
                </span>
              </div>
            </div>

            {/* Task Row Primitives Showcase */}
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between rounded-control border border-line bg-canvas/80 px-3.5 py-2.5 text-xs shadow-hairline">
                <div className="flex items-center gap-3">
                  <span className="flex size-5 items-center justify-center rounded-full bg-green-tint text-green border border-green/30">
                    <CheckCircle2 className="size-3.5" />
                  </span>
                  <div>
                    <span className="font-mono text-[12px] font-medium text-ink">Authenticated crawl & DOM form extraction</span>
                    <span className="ml-2 font-mono text-[10px] text-ink-3">28 endpoints · 6 login forms detected</span>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-green font-semibold">Done · 1.4s</span>
              </div>

              <div className="flex items-center justify-between rounded-control border border-line bg-canvas/80 px-3.5 py-2.5 text-xs shadow-hairline">
                <div className="flex items-center gap-3">
                  <span className="flex size-5 items-center justify-center rounded-full bg-green-tint text-green border border-green/30">
                    <CheckCircle2 className="size-3.5" />
                  </span>
                  <div>
                    <span className="font-mono text-[12px] font-medium text-ink">Third-party tracker & sub-processor identification</span>
                    <span className="ml-2 font-mono text-[10px] text-ink-3">AWS us-east-1, Stripe, Segment</span>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-green font-semibold">Done · 0.9s</span>
              </div>

              <div className="flex items-center justify-between rounded-control border border-accent/30 bg-accent-tint/30 px-3.5 py-2.5 text-xs shadow-hairline">
                <div className="flex items-center gap-3">
                  <span className="flex size-5 items-center justify-center rounded-full bg-accent-tint text-accent border border-accent/40 animate-spin">
                    <Sparkles className="size-3" />
                  </span>
                  <div>
                    <span className="font-mono text-[12px] font-semibold text-ink">Synthesizing GDPR Article 35 questionnaire & risk matrix</span>
                    <span className="ml-2 font-mono text-[10px] text-accent">Generating 93 safeguards…</span>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-accent font-semibold animate-pulse">Computing… 3.2s</span>
              </div>
            </div>

            {/* Recommendation Preview Card */}
            <div className="mt-4 rounded-control border border-orange/30 bg-orange-tint/40 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="size-4 text-orange" />
                  <span className="font-mono text-[11px] font-bold text-orange uppercase tracking-wider">
                    High Risk Finding Identified (Art. 44–49)
                  </span>
                </div>
                <span className="font-mono text-[10px] text-ink-3">Confidence: 94%</span>
              </div>
              <p className="mt-1 text-xs text-ink-2 leading-relaxed">
                Health telemetry is transmitted to US-based analytics processors without Standard Contractual Clauses (SCCs) or supplementary technical measures.
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <span className="rounded-chip border border-orange/30 bg-surface px-2 py-0.5 font-mono text-[10px] text-orange font-medium">
                  Recommendation: Apply pseudonymization token filter before edge ingestion
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="py-12 border-t border-line" aria-label="Engine Capabilities">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
                02 / CAPABILITIES
              </div>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                Crafted for continuous privacy assurance
              </h2>
            </div>
            <p className="text-xs text-ink-3 font-mono max-w-sm sm:text-right">
              Built on Beautiful UI design tokens &amp; high-precision compliance heuristics
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, tag, title, body }) => (
              <article
                key={title}
                className="group rounded-card border border-line bg-surface p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-line-2 hover:shadow-card"
              >
                <div className="flex items-center justify-between">
                  <div className="flex size-10 items-center justify-center rounded-control border border-line bg-canvas text-accent shadow-hairline transition-transform group-hover:scale-105">
                    <Icon className="size-5" />
                  </div>
                  <span className="font-mono text-[10px] text-ink-3 tracking-wider">{tag}</span>
                </div>
                <h3 className="mt-5 font-mono text-[14px] font-bold tracking-tight text-ink">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-2">{body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* How It Works Section */}
        <section className="py-16 border-t border-line" aria-label="Process Overview">
          <div className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-1.5 rounded-chip border border-line bg-canvas px-3 py-1 font-mono text-[11px] font-semibold text-accent shadow-hairline">
              03 / PIPELINE
            </div>
            <h2 className="mt-3 font-display text-2xl sm:text-4xl font-bold tracking-tight text-ink">
              From application URL to signed audit register
            </h2>
            <p className="mt-2 text-sm text-ink-2">
              Three deterministic steps with human-in-the-loop oversight at every gate.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {STEPS.map(({ num, phase, title, body }) => (
              <article key={num} className="rounded-card border border-line bg-surface p-6 shadow-card">
                <div className="flex items-center justify-between">
                  <span className="flex size-7 items-center justify-center rounded-control border border-line bg-canvas font-mono text-[12px] font-bold text-accent shadow-hairline">
                    {num}
                  </span>
                  <span className="font-mono text-[10px] tracking-widest text-ink-3 uppercase">{phase}</span>
                </div>
                <h3 className="mt-4 font-mono text-[13px] font-bold tracking-tight text-ink">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-2">{body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Bottom CTA Card */}
        <section className="pb-24 pt-6" aria-label="Launch Workspace">
          <div className="relative overflow-hidden rounded-card border border-line bg-surface p-8 sm:p-12 shadow-card text-center">
            <div className="inline-flex items-center gap-2 rounded-chip border border-accent/20 bg-accent-tint px-3 py-1 font-mono text-[11px] text-accent">
              <Sparkles className="size-3.5" />
              <span>Ready for audit &amp; regulatory inspection</span>
            </div>
            <h2 className="mt-4 font-display text-2xl sm:text-4xl font-bold tracking-tight text-ink">
              Start your first AI-native assessment
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-xs sm:text-sm leading-relaxed text-ink-2">
              Scan a live website or upload system documentation, and generate an auditor-ready DPIA with multi-sheet Excel exports in minutes.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/register">
                <Button size="lg" className="shadow-btn font-mono text-[13px] px-8 gap-2">
                  <ShieldCheck className="size-4" />
                  <span>Open Register</span>
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link to="/generate">
                <Button variant="outline" size="lg" className="shadow-btn font-mono text-[13px] px-8 gap-2">
                  <Sparkles className="size-4 text-accent" />
                  <span>Launch AI Generator</span>
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-line bg-surface/50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 font-mono text-[11px] text-ink-3 sm:px-8">
          <div className="flex items-center gap-2.5">
            <img src={shieldLogo.url} alt="" className="size-4 object-contain opacity-80" />
            <span>SENTRY DPIA · AI-NATIVE PRIVACY IMPACT ASSESSMENTS</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/privacy-policy" className="hover:text-ink transition-colors">
              Policy Template
            </Link>
            <Link to="/templates" className="hover:text-ink transition-colors">
              Standard Library
            </Link>
            <Link to="/integrations" className="hover:text-ink transition-colors">
              API &amp; Webhooks
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
