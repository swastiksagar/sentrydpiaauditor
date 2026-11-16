# Sentry DPIA

**Open-source, AI-native Data Protection Impact Assessment (DPIA) platform with automated website & document crawling, multi-framework compliance intelligence, 5×5 risk matrix, vendor catalog, and workflow automation.**

Sentry DPIA empowers privacy professionals, Data Protection Officers (DPOs), and security engineers to execute rigorous GDPR Article 35 impact assessments end-to-end: audit websites and system architecture, extract telemetry and tracking evidence, synthesize grounded DPIA responses with AI, visualize data flows, map 93 ISO 27001 / GDPR controls, track version diffs, manage sign-offs, and generate auditor-ready exports — all within an interface crafted with the [Beautiful UI](https://www.beautifului.dev/) design system.

---

## Table of Contents

- [Key Capabilities](#key-capabilities)
  - [1. AI-Native Evidence Ingestion & Site Crawler](#1-ai-native-evidence-ingestion--site-crawler)
  - [2. Multi-Framework Compliance Intelligence](#2-multi-framework-compliance-intelligence)
  - [3. Interactive 5×5 Risk Matrix & Mitigations](#3-interactive-55-risk-matrix--mitigations)
  - [4. Third-Party Vendor Catalog & Transfer Analysis](#4-third-party-vendor-catalog--transfer-analysis)
  - [5. Version Snapshots & Visual Diff Comparison](#5-version-snapshots--visual-diff-comparison)
  - [6. Continuous Drift Monitoring](#6-continuous-drift-monitoring)
  - [7. Sign-Off Workflows & Audit Logs](#7-sign-off-workflows--audit-logs)
  - [8. Multi-Sheet Excel, Styled PDF & Markdown Exports](#8-multi-sheet-excel-styled-pdf--markdown-exports)
- [Design Aesthetics & Beautiful UI](#design-aesthetics--beautiful-ui)
- [How It Works](#how-it-works)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Quick Start (Zero-Config Local Mode)](#quick-start-zero-config-local-mode)
  - [Production Setup (Supabase & Cloud Authentication)](#production-setup-supabase--cloud-authentication)
  - [Available Scripts](#available-scripts)
  - [Key Database Tables](#key-database-tables)
- [Public REST API](#public-rest-api)
- [Embeddable Widget](#embeddable-widget)
- [Enterprise Integrations & Webhooks](#enterprise-integrations--webhooks)
- [Security & Privacy Architecture](#security--privacy-architecture)
- [License](#license)

---

## Key Capabilities

### 1. AI-Native Evidence Ingestion & Site Crawler

- **Multi-Depth Crawling**:
  - **Single Page (1)**: Rapid audit of standalone landing pages, login portals, or privacy policies.
  - **Standard Crawl (25 pages)**: Product-wide discovery across subpaths, documentation, and app routes.
  - **Whole Site (500 pages)**: Deep exploration following sitemaps, robots.txt, dynamic links, and internal subpages (safety-capped at 2,000 pages).
- **Live Crawler Sliding Window**: Real-time sliding window DOM inspector displaying scanned URLs, queued targets, discovered scripts, and status logs. Live **Pause / Resume / Stop** controls let you stop and draft from gathered evidence at any point.
- **Zero-Leakage Localhost & Intranet Auditing**: Audit internal services, staging environments, and LAN endpoints (`http://localhost:8080`, `http://192.168.1.50:3000`) directly from your browser engine with zero telemetry leakage to external clouds.
- **Authenticated Page Auditing**:
  - **Sign in myself**: Interactive in-page browser window supporting SSO, 2FA, CSRF tokens, and complex forms.
  - **Session Cookies**: Universal cookie parser accepting raw cookie headers, `Set-Cookie` lines, Netscape formats, and JSON exports from browser extensions.
  - **HTTP Basic Authentication**: Dedicated credential verification modal with instant test-connectivity feedback.
- **Document Ingestion**: Direct client-side parsing of PDFs, DOCX, Markdown, Plain Text, CSV, JSON, and HTML architecture documents.
- **Evidence-Grounded AI Drafting**: Claims synthesized by the AI engine cite discovered technical evidence (e.g., TLS 1.3 encryption, tracking pixels, sub-processors, cookie lifetimes). Unsupported inferences are strictly labelled as *"Needs confirmation"* or *"Not evidenced"* to ensure audit validity.

### 2. Multi-Framework Compliance Intelligence

- **Regulatory Frameworks Built-In**:
  - **GDPR (Regulation EU 2016/679)**: Art. 6 legal grounds, Art. 9 special category requirements, Art. 32 TOMs, Art. 35 DPIA triggers.
  - **EU Artificial Intelligence Act (EU AI Act)**: High-risk AI system categorization, model transparency, human oversight obligations.
  - **India Digital Personal Data Protection Act (DPDPA 2023)**: Consent managers, notice compliance, data principal rights.
  - **California Consumer Privacy Act / CPRA**: Notice at collection, sensitive personal information limits, opt-out preference signals (GPC).
  - **ISO/IEC 27701 & 27001 Baseline**: Privacy Information Management System (PIMS) controls and risk treatment.
- **Interactive Framework Library & Template Manager**:
  - Over 12 authoritative preset templates sourced from international data protection authorities (UK ICO, CNIL, ISO, HIPAA).
  - Custom questionnaire authoring, category filtering chips, template duplication, and one-click "Use in DPIA".

### 3. Interactive 5×5 Risk Matrix & Mitigations

- **Standard 5×5 Risk Matrix**: 25-cell interactive matrix combining Likelihood (1–5) and Impact (1–5).
- **Inherent vs Residual Risk Tracking**: Track risk bands (*Low, Medium, High, Critical*) before and after technical/organizational mitigations.
- **Color-Coded Badges & Scoring**: Weighted risk calculations (0–10 scale) dynamically update across assessment headers, registers, and executive summaries.

### 4. Third-Party Vendor Catalog & Transfer Analysis

- **Automated Vendor Discovery**: Extracts third-party scripts, CDNs, API endpoints, and cookies from crawler bundles.
- **Catalog Identification**: Automatically identifies major vendors (AWS, Stripe, Google, Mixpanel, Datadog, Hotjar, SendGrid) with standard purpose mappings and privacy notice URLs.
- **Cross-Border Transfer Flagging**: Pinpoints sub-processors operating outside adequacy regions (e.g., US transfers requiring EU-US Data Privacy Framework or SCC mechanisms).

### 5. Version Snapshots & Visual Diff Comparison

- **Point-in-Time Versioning**: Freeze point-in-time assessment snapshots with custom version labels and release notes.
- **Visual Diff Comparison**: Side-by-side comparison highlighting question changes, altered risk scores, updated controls, and new vendor dependencies.
- **Version Forking & Rollback**: Fork earlier snapshots into new revision branches or roll back current questionnaires.

### 6. Continuous Drift Monitoring

- **Autonomous Website Monitoring**: Schedule recurring background crawler checks across registered endpoints.
- **Privacy Drift Detection**: Automatically detects newly introduced tracking pixels, unregistered cookie categories, altered privacy disclosures, or removed security headers.
- **Drift Alert Dialog**: Interactive resolution workflow to review and merge detected changes into active DPIAs.

### 7. Sign-Off Workflows & Audit Logs

- **4-Stage Lifecycle**: **Draft → In Review → Awaiting Approval → Approved / Rejected** with complete transition controls and reopen capabilities.
- **Role-Based Digital Sign-Off**: Designate and record DPO, Lead Assessor, Security Officer, and Legal approvals with timestamps and formal sign-off comments.
- **Review Thread Comments**: Inline collaboration comments per section with resolved/unresolved tracking.
- **Tamper-Evident Audit Timeline**: Immutable record of all status changes, score updates, vendor edits, and file uploads.

### 8. Multi-Sheet Excel, Styled PDF & Markdown Exports

- **Multi-Sheet Excel Workbook**: Formatted worksheets covering Executive Summary, Questionnaire, 5×5 Risk Register, 93-Control Workbook, and Third-Party Sub-processors.
- **Formal PDF Report**: Complete executive and technical impact assessment document styled with cover metadata, risk badges, question tables, and sign-off blocks.
- **Markdown Export**: Portable documentation ready for commit into Git repositories alongside codebase architecture.

---

## Design Aesthetics & Beautiful UI

Sentry DPIA implements the [Beautiful UI](https://www.beautifului.dev/) design system tokens:
- **Perceptually Uniform OKLCH Color Palettes**: Tailored lightness, chroma, and hue curves across light and dark modes with high-contrast inks (`--ink`, `--ink-2`, `--ink-3`).
- **Micro-Typography & Hairlines**: Compact monospace figures, tabular numbers, Space Grotesk display accents, and subtle hairline borders (`--shadow-hairline`, `--shadow-btn`, `--shadow-card`).
- **Interactive UI Primitives**:
  - `ThinkingState`: Expandable model reasoning and evidentiary data extraction traces.
  - `TaskRows`: Structured progress capsules with animated active stages.
  - `ToolChips`: Pill-style indicators for executed inspection tools.
  - `DiffTable`: Side-by-side visual diff comparisons.
  - `ThemeToggle`: Fluid physics-driven theme switcher.

---

## How It Works

<div align="center">

 **SENTRY DPIA**

**AI-Powered Privacy Impact Assessment Platform**

</div>

<table width="100%" cellpadding="12" cellspacing="8">
<tr>
<td width="33.33%" valign="top" bgcolor="#EFF6FF">

**<div align=""> 01 · INGEST </div>**
<hr/>

**WEBSITE & DATA COLLECTION**

- Live website crawling
- Local intranet IPs
- Document uploads
  - PDF
  - DOCX
  - Markdown
  - Other formats
- Public REST API

</td>
<td width="33.33%" valign="top" bgcolor="#F5F3FF">

**<div align=""> 02 · SYNTHESIZE</div>**
<hr/>

**AI-POWERED ANALYSIS**

- Evidence-grounded AI questionnaires
- 93 ISO / GDPR controls
- Legal ground mapping
- AI reasoning traces

</td>
<td width="33.33%" valign="top" bgcolor="#ECFDF5">

**<div align=""> 03 · GOVERN </div>**
<hr/>

**RISK & COMPLIANCE**

- Interactive 5×5 risk matrix
- Risk mitigation measures
- Sub-processor catalog
- Multi-role sign-offs
- PDF / Excel exports

</td>
</tr>
</table>

<div align="center">

⬇

<table width="60%" cellpadding="12">
<tr>
<td align="center" bgcolor="#F1F5F9">

**INTEGRATIONS**

Webhooks · Slack · Jira

</td>
</tr>
</table>

</div>



1. **Ingest**: Point Sentry at a website URL, internal IP, or system architecture document.
2. **Synthesize**: Sentry's AI engine analyzes evidence, extracts sub-processors, scores risk scenarios, and populates the 93-control workbook.
3. **Govern**: The privacy officer reviews the draft, adjusts risk mitigations on the matrix, routes for approval, and exports formal documentation.

---

## Architecture & Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | React 19, TanStack Start (SSR) | Full-stack server functions, streaming SSR, and edge execution |
| **Routing & Query** | TanStack Router, TanStack Query | Type-safe file-based routing and server-state caching |
| **Design System** | Beautiful UI, Tailwind CSS v4, Lucide | OKLCH tokens, hairline borders, micro-interactions, dark mode |
| **Backend & Auth** | Lovable Cloud / Supabase Postgres | Row Level Security (RLS), email/password, OTP, Google OAuth |
| **File Storage** | Supabase Storage | Encrypted private buckets for evidence documents & exports |
| **AI Layer** | Lovable AI Gateway / OpenAI Compatible | Built-in AI with custom provider support (Gemini, OpenAI, OpenRouter) |
| **Exports** | jsPDF, write-excel-file | Client/server generation of styled PDFs and multi-sheet Excel workbooks |
| **Server Engine** | Nitro Server Engine | Universal deployment (Node.js, Docker, Cloudflare Workers, Vercel) |

---

## Project Structure

```text
src/
├── routes/
│   ├── index.tsx              # Public landing page with AI primitive showcase
│   ├── auth.tsx               # Authentication (Password, Email OTP, Google OAuth)
│   ├── register.tsx           # Risk Register, assessment creation modal, filters
│   ├── assessments.$id.tsx    # Assessment detail workspace:
│   │                          # (Details, Controls, Questionnaire, Links, Evidence,
│   │                          #  Vendors, Matrix, Flowchart, Versions, Signoff)
│   ├── generate.tsx           # AI DPIA Generator (Link, Document, Text, Automation)
│   ├── templates.tsx          # Regulatory framework library & template manager
│   ├── integrations.tsx       # Webhooks, Slack, Jira, catalog sync, rule engine
│   ├── profile.tsx            # User profile & custom AI provider credentials
│   ├── trash.tsx              # Soft-deleted assessment recycle bin & restore
│   ├── embed.tsx              # Standalone embeddable iframe widget
│   ├── privacy-policy.tsx     # Workspace privacy policy template
│   └── api/public/v1/         # Public REST API endpoints
├── components/
│   ├── beautiful-ui/          # Beautiful UI design system component primitives
│   │   ├── Flowchart.tsx      # Vector data-flow graph & transfer tracking
│   │   ├── ThinkingState.tsx  # Reasoning & data extraction accordion
│   │   ├── TaskRows.tsx       # Progress stage rows & live checkpoints
│   │   ├── ToolChips.tsx      # Tool execution capsules
│   │   ├── DiffTable.tsx      # Side-by-side version comparison
│   │   ├── ApprovalCard.tsx   # Sign-off decision & status action card
│   │   └── ThemeToggle.tsx    # Smooth dark/light mode toggle
│   ├── CrawlSlidingWindow.tsx # Live crawler status & sliding window DOM viewer
│   ├── RiskMatrix.tsx         # Interactive 5x5 Likelihood × Impact risk matrix
│   ├── DataFlowDiagram.tsx    # Vector data flow diagrams & transfer tracking
│   ├── SignoffWorkflow.tsx    # Digital sign-off workflow & stage verification
│   ├── ReviewComments.tsx     # Threaded section-level review comments
│   ├── TemplateManager.tsx    # Template customizer, clone, and editor
│   ├── VendorsTab.tsx         # Third-party vendor discovery & catalog management
│   ├── VersionsTab.tsx        # Snapshot capture, history, and version diffs
│   ├── ComplianceTab.tsx      # Multi-framework compliance mapping & scoring
│   ├── BasicAuthModal.tsx     # HTTP Basic auth credential dialog
│   ├── LoginWindow.tsx        # Interactive browser sign-in collector frame
│   └── Shell.tsx              # Main navigation header, brand shield, and layouts
└── lib/
    ├── dpia.ts                # Questionnaire schema, statuses, and score calculations
    ├── dpia-engine.server.ts  # Web crawl orchestration & AI synthesis core
    ├── dpia-precision-engine.ts # Regulatory precision rule evaluation
    ├── local-crawl.ts         # In-browser BFS crawler for intranet / localhost
    ├── auth-crawl.ts          # Login-wall detection & authentication engines
    ├── vendor-catalog.ts      # Global third-party sub-processor catalog
    ├── controls.ts            # 93 ISO/GDPR baseline security controls
    ├── pdf.ts / excel.ts      # PDF and multi-sheet Excel export engines
    └── integrations.server.ts # Webhook, Slack, and Jira dispatch engine
```

---

## Getting Started

### Quick Start (Zero-Config Local Mode)

Sentry DPIA includes an embedded filesystem database (`data/database.json`), allowing you to test, crawl, evaluate risks, and generate DPIAs immediately with zero cloud configuration:

1. **Clone the repository**:
   ```sh
   git clone https://github.com/your-org/sentry-dpia.git
   cd sentry-dpia
   ```

2. **Install dependencies**:
   ```sh
   npm install
   ```

3. **Start the development server**:
   ```sh
   npm run dev
   ```
   Open [http://localhost:8080](http://localhost:8080) in your browser. The app runs fully locally with seeded templates, assessments, and offline risk evaluations.

---

### Production Setup (Supabase & Cloud Authentication)

For multi-tenant team workspaces, Google OAuth, and encrypted cloud storage:

1. **Configure Environment Variables**:
   Create a `.env` file in the root directory:
   ```env
   # Supabase Configuration
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
   VITE_SUPABASE_PROJECT_ID=your-project-id
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

   # Optional: Database Migration URL (for Drizzle)
   LOVABLE_DB_MIGRATION_URL=postgresql://postgres:password@db.your-project.supabase.co:5432/postgres
   ```

2. **Database Migrations**:
   Schema definitions and Row Level Security policies are managed in `drizzle/` and `supabase/`:
   ```sh
   # Push schema migrations to Postgres
   npx drizzle-kit push
   ```

3. **Production Build & Preview**:
   ```sh
   npm run build
   npm run preview
   ```

---

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite dev server with TanStack Start SSR on port `8080` (or `8081` if busy) |
| `npm run build` | Builds client static assets and universal Nitro SSR server bundle |
| `npm run preview` | Previews the production Nitro server build locally |
| `npm run lint` | Runs ESLint across TypeScript and React source files |
| `npm run format` | Formats all source files with Prettier |

---

### Key Database Tables

- `assessments`: Core DPIA record with reference IDs, status, score, purpose, and metadata.
- `assessment_answers`: Section question answers, technical evidence notes, and review flags.
- `assessment_risks`: 5×5 inherent and residual risk entries with mitigations.
- `assessment_controls`: 93 ISO 27001 / GDPR security control evaluations.
- `assessment_vendors`: Discovered and declared sub-processors with cross-border transfer details.
- `assessment_versions`: Point-in-time version snapshots for diff comparison and rollback.
- `workflow_rules` & `integration_deliveries`: Integration triggers, dispatch payloads, and audit receipts.
- `monitors` & `monitor_snapshots`: Continuous drift detection targets and periodic snapshot diffs.

---

## Public REST API

Generate impact assessments programmatically via the public REST API using workspace API keys:

```sh
curl -X POST https://your-domain.com/api/public/v1/assessments \
  -H "Authorization: Bearer <YOUR_API_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Customer Telemetry & Billing Pipeline",
    "url": "https://stripe.com/privacy",
    "controls": true,
    "thorough": true
  }'
```

**Parameters**:
- `url` *(string)*: Public website address to crawl and analyze.
- `text` *(string)*: System architecture, vendor responses, or data-flow documentation.
- `title` *(string, optional)*: Assessment title (defaults to analyzed domain).
- `controls` *(boolean, optional)*: Automatically evaluate the 93 ISO/GDPR baseline controls.

---

## Embeddable Widget

Integrate the DPIA generator into internal developer portals, compliance wikis, or admin consoles:

```html
<iframe
  src="https://your-domain.com/embed?key=<YOUR_PUBLIC_KEY>"
  width="540"
  height="720"
  style="border: 0; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.1);"
  title="Sentry DPIA Generator"
></iframe>
```

---

## Enterprise Integrations & Webhooks

- **Outbound Webhooks**: HMAC-SHA256 signed payloads (`x-dpia-signature`, `x-dpia-event`) delivered on `assessment_created`, `status_changed`, and `risk_changed`.
- **Slack**: Notification cards dispatched to privacy and security Slack channels.
- **Jira**: Automatic issue creation with links, risk bands, and status mapping when assessments enter review or hit high risk.
- **Data Catalog Sync**: Bi-directional asset and metadata syncing with internal enterprise data catalogs.
- **Automated Workflow Rules**: Define custom rule logic with conditions (`status`, `previous_status`, `risk_score`, `risk_band`) and multi-channel actions.

---

## Security & Privacy Architecture

- **Row Level Security (RLS)**: Enforced on 100% of Postgres tables. Workspaces can never access records from other tenants.
- **Zero Inbound Cloud Leakage for Local Apps**: Auditing local networks (`localhost`, `127.0.0.1`, `192.168.x.x`) occurs entirely in-browser without sending intranet traffic to third-party cloud servers.
- **SSRF Protection**: Server-side crawling strictly validates hostnames, blocking private IP ranges and internal cloud metadata services (`169.254.169.254`).
- **No Credential Retention**: Session cookies and login credentials entered during authenticated scans are used solely in memory for the active scan session and never persisted to the database.

---

## License

Released under the [MIT License](LICENSE).

Made by @swastiksagar
