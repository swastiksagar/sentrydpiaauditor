import { createHmac, timingSafeEqual } from "crypto";
import type { Database, Json } from "@/integrations/supabase/types";
import { matrixBand, type RiskRow } from "@/lib/risk";

type AssessmentRow = Database["public"]["Tables"]["assessments"]["Row"];
type IntegrationRow = Database["public"]["Tables"]["integrations"]["Row"];
type WorkflowRuleRow = Database["public"]["Tables"]["workflow_rules"]["Row"];
type DeliveryInsert = Database["public"]["Tables"]["integration_deliveries"]["Insert"];

export type WorkflowEventKind =
  "assessment_created" | "status_changed" | "risk_changed" | "drift_detected";

export interface DispatchContext {
  ownerId: string;
  assessment: AssessmentRow;
  origin: string;
  risks?: RiskRow[];
  previousStatus?: string;
  previousRiskScore?: number;
  driftSummary?: string[];
}

function band(score: number) {
  return matrixBand(score);
}

function assessmentUrl(origin: string, assessment: AssessmentRow) {
  return `${origin.replace(/\/$/, "")}/assessments/${assessment.id}`;
}

async function logDelivery(
  ownerId: string,
  insert: Omit<DeliveryInsert, "owner_id" | "created_at" | "payload"> & { payload: unknown },
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("integration_deliveries").insert({
    ...insert,
    payload: insert.payload as Json,
    owner_id: ownerId,
  });
}

export async function dispatchWorkflowEvent(event: WorkflowEventKind, context: DispatchContext) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [{ data: integrations }, { data: rules }] = await Promise.all([
    supabaseAdmin
      .from("integrations")
      .select("*")
      .eq("owner_id", context.ownerId)
      .eq("connected", true),
    supabaseAdmin
      .from("workflow_rules")
      .select("*")
      .eq("owner_id", context.ownerId)
      .eq("enabled", true),
  ]);

  const previousStatus = context.previousStatus ?? context.assessment.status;
  const previousRiskScore = context.previousRiskScore ?? context.assessment.risk_score;

  const ruleContext = {
    event,
    status: context.assessment.status,
    previousStatus,
    riskScore: context.assessment.risk_score,
    previousRiskScore,
    riskBand: band(context.assessment.risk_score),
    previousRiskBand: band(previousRiskScore),
  };

  // Default dispatch for the four built-in providers on status changes.
  if ((event === "status_changed" || event === "drift_detected") && integrations) {
    for (const integration of integrations) {
      await dispatchDefaultIntegration(integration, event, context);
    }
  }

  // Rule-based dispatch for all events.
  if (rules) {
    for (const rule of rules) {
      if (ruleMatches(rule, ruleContext)) {
        await executeRuleAction(rule, event, context, integrations ?? []);
      }
    }
  }
}

interface RuleContext {
  event: WorkflowEventKind;
  status: string;
  previousStatus: string;
  riskScore: number;
  previousRiskScore: number;
  riskBand: ReturnType<typeof matrixBand>;
  previousRiskBand: ReturnType<typeof matrixBand>;
}

function ruleMatches(rule: WorkflowRuleRow, ctx: RuleContext): boolean {
  if (!rule.condition_field || !rule.condition_op) return true;

  let value: string | number;
  switch (rule.condition_field) {
    case "event":
      value = ctx.event;
      break;
    case "status":
      value = ctx.status;
      break;
    case "previous_status":
      value = ctx.previousStatus;
      break;
    case "risk_score":
      value = ctx.riskScore;
      break;
    case "risk_band":
      value = ctx.riskBand;
      break;
    default:
      return false;
  }

  const target = rule.condition_value;
  const numericTarget = Number(target);
  const numericValue = typeof value === "number" ? value : Number(value);

  switch (rule.condition_op) {
    case "eq":
      return String(value) === target;
    case "neq":
      return String(value) !== target;
    case "gte":
      return (
        !Number.isNaN(numericValue) && !Number.isNaN(numericTarget) && numericValue >= numericTarget
      );
    case "gt":
      return (
        !Number.isNaN(numericValue) && !Number.isNaN(numericTarget) && numericValue > numericTarget
      );
    case "lte":
      return (
        !Number.isNaN(numericValue) && !Number.isNaN(numericTarget) && numericValue <= numericTarget
      );
    case "lt":
      return (
        !Number.isNaN(numericValue) && !Number.isNaN(numericTarget) && numericValue < numericTarget
      );
    default:
      return false;
  }
}

async function executeRuleAction(
  rule: WorkflowRuleRow,
  event: WorkflowEventKind,
  context: DispatchContext,
  integrations: IntegrationRow[],
) {
  const config = (rule.action_config ?? {}) as Record<string, unknown>;

  switch (rule.action) {
    case "webhook": {
      const integration = integrations.find((i) => i.provider === "webhook");
      if (!integration) return;
      await sendWebhook(
        integration,
        event,
        context,
        String(
          config["secret"] ?? (integration.config as Record<string, unknown>)?.["secret"] ?? "",
        ),
      );
      break;
    }
    case "slack": {
      const integration = integrations.find((i) => i.provider === "slack");
      if (!integration) return;
      await sendSlack(integration, event, context);
      break;
    }
    case "jira": {
      const integration = integrations.find((i) => i.provider === "jira");
      if (!integration) return;
      await createJiraIssue(integration, context, String(config["summary"] ?? ""));
      break;
    }
  }
}

async function dispatchDefaultIntegration(
  integration: IntegrationRow,
  event: WorkflowEventKind,
  context: DispatchContext,
) {
  switch (integration.provider) {
    case "webhook": {
      const secret = String((integration.config as Record<string, unknown>)?.["secret"] ?? "");
      await sendWebhook(integration, event, context, secret);
      break;
    }
    case "slack": {
      await sendSlack(integration, event, context);
      break;
    }
    case "jira": {
      const assessment = context.assessment;
      if (
        assessment.status !== "in_review" &&
        band(assessment.risk_score) !== "high" &&
        band(assessment.risk_score) !== "critical"
      ) {
        return;
      }
      if (assessment.jira_issue_key) return;
      await createJiraIssue(integration, context);
      break;
    }
  }
}

function buildPayload(event: WorkflowEventKind, context: DispatchContext) {
  return {
    event,
    assessment: {
      id: context.assessment.id,
      reference: context.assessment.reference,
      title: context.assessment.title,
      status: context.assessment.status,
      risk_score: context.assessment.risk_score,
      risk_band: band(context.assessment.risk_score),
      url: assessmentUrl(context.origin, context.assessment),
    },
    previous_status: context.previousStatus,
    previous_risk_score: context.previousRiskScore,
    drift: context.driftSummary,
    timestamp: new Date().toISOString(),
  };
}

function buildSlackBlocks(event: WorkflowEventKind, context: DispatchContext) {
  const assessment = context.assessment;
  const statusLabel = assessment.status.replace(/_/g, " ").toUpperCase();
  const riskBand = band(assessment.risk_score);
  const url = assessmentUrl(context.origin, assessment);

  let text = `DPIA *${assessment.reference}* — ${assessment.title}`;
  if (event === "status_changed") text += ` moved to *${statusLabel}*.`;
  else if (event === "assessment_created") text += ` was created.`;
  else if (event === "drift_detected")
    text += ` — monitoring found website changes:\n• ${(context.driftSummary ?? []).slice(0, 8).join("\n• ")}`;
  else if (event === "risk_changed")
    text += ` risk is now *${riskBand}* (${assessment.risk_score}).`;

  return {
    text,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `${text}\n<${url}|Open assessment>`,
        },
      },
    ],
  };
}

async function sendWebhook(
  integration: IntegrationRow,
  event: WorkflowEventKind,
  context: DispatchContext,
  secret: string,
) {
  const url = integration.endpoint;
  if (!url) return;

  const payload = buildPayload(event, context);
  const body = JSON.stringify(payload);
  const signature = createHmac("sha256", secret || "")
    .update(body)
    .digest("hex");

  let responseStatus: number | null = null;
  let responseBody = "";
  let errorText = "";

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-dpia-signature": signature,
        "x-dpia-event": event,
      },
      body,
    });
    responseStatus = response.status;
    responseBody = await response.text().catch(() => "");
    if (!response.ok) throw new Error(`Webhook returned ${response.status}: ${responseBody}`);
  } catch (error) {
    errorText = (error as Error).message;
  }

  await logDelivery(context.ownerId, {
    integration_id: integration.id,
    assessment_id: context.assessment.id,
    provider: "webhook",
    event,
    payload:
      payload as unknown as import("@/integrations/supabase/types").Database["public"]["Tables"]["integration_deliveries"]["Insert"]["payload"],
    response_status: responseStatus ?? null,
    response_body: responseBody,
    error: errorText,
  });
}

async function sendSlack(
  integration: IntegrationRow,
  event: WorkflowEventKind,
  context: DispatchContext,
) {
  const url = integration.endpoint;
  if (!url) return;

  const blocks = buildSlackBlocks(event, context);
  let responseStatus: number | null = null;
  let responseBody = "";
  let errorText = "";

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(blocks),
    });
    responseStatus = response.status;
    responseBody = await response.text().catch(() => "");
    if (!response.ok) throw new Error(`Slack returned ${response.status}: ${responseBody}`);
  } catch (error) {
    errorText = (error as Error).message;
  }

  await logDelivery(context.ownerId, {
    integration_id: integration.id,
    assessment_id: context.assessment.id,
    provider: "slack",
    event,
    payload: blocks,
    response_status: responseStatus ?? null,
    response_body: responseBody,
    error: errorText,
  });
}

async function createJiraIssue(
  integration: IntegrationRow,
  context: DispatchContext,
  overrideSummary?: string,
) {
  const cfg = (integration.config ?? {}) as Record<string, unknown>;
  const baseUrl = integration.endpoint.replace(/\/$/, "");
  const projectKey = String(cfg["projectKey"] ?? "");
  const email = String(cfg["email"] ?? "");
  const token = String(cfg["token"] ?? "");

  if (!baseUrl || !projectKey || !email || !token) {
    await logDelivery(context.ownerId, {
      integration_id: integration.id,
      assessment_id: context.assessment.id,
      provider: "jira",
      event: "status_changed",
      payload: { error: "Jira credentials incomplete" },
      response_status: null,
      response_body: "",
      error: "Jira base URL, project key, email and API token are required",
    });
    return;
  }

  const assessment = context.assessment;
  const summary = overrideSummary || `${assessment.reference}: ${assessment.title}`;
  const url = assessmentUrl(context.origin, assessment);
  const description = `DPIA assessment moved to ${assessment.status.replace(/_/g, " ")}.\nRisk score: ${assessment.risk_score} (${band(assessment.risk_score)}).\nOpen: ${url}`;

  let responseStatus: number | null = null;
  let responseBody = "";
  let errorText = "";
  let issueKey = "";

  try {
    const response = await fetch(`${baseUrl}/rest/api/2/issue`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`,
      },
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          summary,
          description,
          issuetype: { name: "Task" },
        },
      }),
    });
    responseStatus = response.status;
    responseBody = await response.text().catch(() => "");
    if (!response.ok) throw new Error(`Jira returned ${responseStatus}: ${responseBody}`);

    const parsed = JSON.parse(responseBody) as { key?: string };
    issueKey = parsed.key ?? "";
  } catch (error) {
    errorText = (error as Error).message;
  }

  if (issueKey) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("assessments")
      .update({ jira_issue_key: issueKey })
      .eq("id", assessment.id);
  }

  await logDelivery(context.ownerId, {
    integration_id: integration.id,
    assessment_id: assessment.id,
    provider: "jira",
    event: "status_changed",
    payload: { summary, description, projectKey },
    response_status: responseStatus ?? null,
    response_body: responseBody,
    error: errorText,
  });
}

export async function syncDataCatalog(integration: IntegrationRow) {
  const cfg = (integration.config ?? {}) as Record<string, unknown>;
  const token = String(cfg["token"] ?? "");
  const headers = (cfg["headers"] ?? {}) as Record<string, string>;

  if (!integration.endpoint) throw new Error("Catalog endpoint is missing");

  const response = await fetch(integration.endpoint, {
    headers: {
      authorization: token ? `Bearer ${token}` : "",
      ...headers,
    },
  });

  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Catalog returned ${response.status}: ${body}`);
  }

  return JSON.parse(body) as Record<string, unknown>;
}

export function verifyWebhookSignature(body: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}
