# Align workflows and add polished PDF exports

## What will change

- Clean up the Integrations page so provider forms, API-key controls, code samples, and the “embed the form” area use consistent widths, labels, spacing, and aligned actions.
- Rework the assessment header actions into a stable responsive action bar so Excel, PDF, Markdown, and workflow actions align cleanly on desktop and mobile.
- Add a status selector on each Register assessment card for Draft, In review, Awaiting approval, Approved, and Rejected. Changes will update the assessment, approval fields, activity log, and workflow automation consistently.
- Upgrade the Register Excel export to match the polished assessment workbook style with a title area, summary metrics, styled headers, readable column widths, alternating rows, and color-coded risk/status cells.
- Replace the Register CSV action with a polished PDF register report.
- Add a polished PDF export for each individual assessment while retaining Excel and Markdown exports.

## PDF report design

- Use a print-ready A4 layout with clear page headers, reference/date metadata, restrained blue branding, readable typography, page numbers, and automatic page breaks.
- Register PDF: summary metrics plus a structured assessment table with status and risk indicators.
- Assessment PDF: overview, purpose and processing details, questionnaire, controls, risk register, evidence list, and audit trail.
- Long text will wrap safely and tables will repeat headers across pages.

## Technical details

- Add a browser-compatible PDF library and keep report generation client-side so no document data leaves the app.
- Create a shared PDF export module and reuse the existing assessment export input shape.
- Keep existing workflow rules and completion guidance; direct status changes remain explicit and auditable.
- Validate with TypeScript, the live preview at desktop and mobile widths, downloaded PDF inspection, and Excel workbook structure checks.
