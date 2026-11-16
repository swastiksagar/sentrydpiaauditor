# Real workflow automation for Sentry DPIA

## Goal

Make the Integrations page actually do work. Today the Jira, Slack, Data catalog and Outbound webhook cards are UI-only toggles. This plan wires them so that status changes, risk-score thresholds and approval events automatically trigger real messages, tickets and signed webhook deliveries.

## What will change

### 1. Outbound webhooks (highest priority)

- Store a webhook URL plus a signing secret for the owner.
- On every assessment status change or risk-score crossing a configured threshold, POST a signed JSON payload.
- Signature: HMAC-SHA256 of the raw body using the stored secret, delivered in `X-DPIA-Signature`.
- Persist every delivery attempt in a new `integration_deliveries` table so users can see success/failure and retry.

### 2. Slack notifications

- Store a Slack incoming-webhook URL.
- Send a formatted Slack message when:
  - an assessment is submitted for approval,
  - an assessment is approved or rejected,
  - risk score reaches the configured threshold.
- Message includes reference, title, status, risk band and a link back to the assessment.

### 3. Jira issue creation

- Store Jira base URL, project key, user email and API token.
- Create a Jira issue when an assessment moves to `in_review` or its risk band becomes `high`/`critical`.
- Store the returned issue key on the assessment so the UI can link to it.

### 4. Data catalog sync

- Store a data-catalog API endpoint and bearer token.
- Add a "Sync now" button that fetches processing activities and suggests new assessments or updated data categories.
- First version is read-only pull; writes to the catalog can follow later.

### 5. Workflow rules UI

- Replace the static "Workflow automation" list on `/integrations` with configurable rules.
- Each rule: `when [event] and [condition] then [action]`.
- Events: status changed, risk score changed, assessment created.
- Conditions: status equals, risk band equals or greater than, control completion below threshold.
- Actions: send Slack, create Jira, call webhook, block transition.

## Technical approach

```text
Database
├── extend public.integrations with encrypted credential fields
│   (webhook_secret, slack_url, jira_email, jira_token, catalog_token)
├── public.workflow_rules (owner_id, event, condition, action, config, enabled)
└── public.integration_deliveries (owner_id, integration_id, rule_id?, event, payload, response_status, error, created_at)

Server
├── src/lib/integrations.server.ts
│   ├── dispatchEvent(ownerId, event, assessment, context)
│   ├── sendWebhook(url, secret, payload)
│   ├── sendSlack(url, blocks)
│   ├── createJiraIssue(config, assessment)
│   └── fetchCatalog(config)
├── src/lib/integrations.functions.ts
│   ├── testIntegration(provider) — validate credentials without side effects
│   └── syncCatalog(provider)
└── hook dispatchEvent into assessment status transitions
    (assessments.$id.tsx setStatus, generate.tsx save, API generateAndStore)

UI
├── update /integrations cards to capture provider-specific credentials
├── add "Test connection" and delivery-log buttons
└── replace static workflow list with a rule builder
```

## Security and reliability

- All provider secrets stored in the database; only service-role code reads them.
- Webhook signatures use timing-safe comparison.
- Delivery attempts are async and do not block the user action.
- Failed deliveries are retried once after 60 seconds via a lightweight server function; permanent failures are shown in the log.
- No PII is sent to Slack/Jira beyond assessment reference, title, status and risk band unless the user configures extra fields.

## Verification

- `bunx tsgo --noEmit` passes.
- Build succeeds with no errors.
- Playwright:
  - connect an outbound webhook to a request-bin URL and verify a signed payload arrives on status change;
  - create a high-risk assessment and confirm a Jira-style POST is dispatched;
  - confirm Slack/webhook delivery logs appear in the UI.

## Out of scope for this plan

- Email notifications, dashboard analytics, comments/mentions, audit certificates. These can be planned separately after this phase ships.
