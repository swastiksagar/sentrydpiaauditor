# Add all six suggested features (phased)

All six are large, so they ship in phases. Each phase is usable on its own. Phase 1 starts right after approval.

## Phase 1 — Monitoring (with a button on every register card)

- New **Monitor** button (eye icon) on each assessment card in the register, beside rename/delete. It opens a small dialog: website address (pre-filled from the assessment's source), frequency (off / daily / weekly / monthly), and "Check now".
- Cards being monitored show a "Monitored · last checked …" badge, plus a red "Changes found" badge when drift is detected.
- Each check does a quick scan (seed page, privacy/cookie pages) and records a snapshot: privacy-policy fingerprint, cookies, third-party hosts, consent wording.
- Compared with the previous snapshot: policy text changed, new/removed trackers, new cookies, consent wording changed. Changes are listed in a new **Monitoring** tab in the assessment, with dates.
- When changes are found: entry in the activity log, and an alert sent through the existing integrations (Slack, webhook, Jira) using a new "drift_detected" event.
- A scheduled job runs hourly and checks only assessments that are due, a few at a time, so it never floods the scanner. No AI calls are used for checks.

## Phase 2 — Versions and side-by-side comparison

- Approving an assessment saves a numbered version (v1.0, v1.1…) with its answers, risks and score.
- A **Versions** tab lists them; pick two to see added/removed/changed risks, answers and score.

## Phase 3 — Tracker and vendor inventory

- **Trackers** tab built from scan evidence: each cookie/script/host grouped as Necessary, Performance, Marketing or Unclassified, using a built-in list of common vendors.
- Flags: US-based vendor (transfer + SCCs needed), and loaded before consent where detectable.

## Phase 4 — More regulations

- Regulation toggles per assessment: GDPR (default), India DPDPA 2023, CCPA/CPRA, EU AI Act.
- Each adds its own question set to the questionnaire and a section in the PDF export.

## Phase 5 — Review comments and sign-off chain

- Comment threads on any question or risk.
- Three-step sign-off (System owner → Legal/Security → DPO), each recorded with name, time and a fingerprint of the content approved.
- Note: team members need access to the same assessment, so this adds simple sharing by email.

## Phase 6 — Questionnaire templates

- Choose a template when creating an assessment: Standard, 15-question fast track, NIST Privacy Framework, or a custom template you build (add/edit/remove questions and weights).

## Technical details

- Phase 1 tables: `monitors` (assessment_id, url, frequency, next_check_at, last_checked_at, status) and `monitor_snapshots` (fingerprints, cookies, hosts, consent text, diff summary); owner-scoped RLS + grants.
- Scheduled route `/api/public/jobs/monitor` with `authenticateCronRequest`, batch of 3, DB lease lock, created via the managed schedule tool. "Check now" is an authenticated server function reusing the same check code.
- Drift reuses `crawlSiteCore` evidence helpers in fast mode; dispatch adds `drift_detected` to workflow events.
- Later phases add tables `assessment_versions`, `comments`, `signoffs`, `assessment_members`, `templates`; regulation and tracker data use static catalogs in `src/lib`.
