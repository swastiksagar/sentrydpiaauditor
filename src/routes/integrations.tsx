import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Plug, RefreshCw, Trash2, Unplug, Zap } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { createApiKey } from "@/lib/api-keys.functions";
import {
  createWorkflowRule,
  deleteWorkflowRule,
  saveIntegration,
  syncCatalog,
  testIntegration,
  updateWorkflowRule,
} from "@/lib/integrations.functions";
import type { WorkflowEventKind } from "@/lib/integrations.server";

export const Route = createFileRoute("/integrations")({
  head: () => ({
    meta: [
      { title: "Integrations & workflows — Sentry DPIA" },
      {
        name: "description",
        content:
          "Connect Jira, Slack and your data catalog, build workflow rules and review delivery logs.",
      },
      { property: "og:title", content: "Integrations & workflows — Sentry DPIA" },
      {
        property: "og:description",
        content: "Connect Jira, Slack and your data catalog to automate DPIA workflows.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IntegrationsPage,
});

type ProviderKey = "webhook" | "slack" | "jira" | "catalog";

const PROVIDERS: {
  key: ProviderKey;
  name: string;
  blurb: string;
  fields: { name: string; label: string; type?: string; placeholder?: string; hint?: string }[];
}[] = [
  {
    key: "webhook",
    name: "Outbound webhook",
    blurb: "Send every assessment event to your own endpoint with an HMAC-SHA256 signature.",
    fields: [
      { name: "endpoint", label: "Webhook URL", placeholder: "https://example.com/hooks/dpia" },
      {
        name: "secret",
        label: "Signature secret",
        type: "password",
        placeholder: "shared secret for HMAC verification",
      },
    ],
  },
  {
    key: "slack",
    name: "Slack alerts",
    blurb: "Post approval requests and status changes to a privacy channel.",
    fields: [
      {
        name: "endpoint",
        label: "Incoming webhook URL",
        placeholder: "https://hooks.slack.com/services/…",
      },
    ],
  },
  {
    key: "jira",
    name: "Jira Service Desk",
    blurb: "Raise a remediation ticket when an assessment is flagged high risk or moved to review.",
    fields: [
      { name: "endpoint", label: "Jira base URL", placeholder: "https://your-org.atlassian.net" },
      { name: "projectKey", label: "Project key", placeholder: "DPIA" },
      { name: "email", label: "Jira user email", type: "email", placeholder: "you@company.com" },
      { name: "token", label: "API token", type: "password", placeholder: "Jira API token" },
    ],
  },
  {
    key: "catalog",
    name: "Data catalog sync",
    blurb: "Pull processing activities and data categories from your catalog.",
    fields: [
      {
        name: "endpoint",
        label: "Catalog endpoint",
        placeholder: "https://catalog.internal/api/activities",
      },
      {
        name: "token",
        label: "Bearer token",
        type: "password",
        placeholder: "optional bearer token",
      },
      { name: "headers", label: "Extra headers", placeholder: '{"x-custom":"value"}' },
    ],
  },
];

const EVENT_OPTIONS: { value: WorkflowEventKind; label: string }[] = [
  { value: "assessment_created", label: "Assessment created" },
  { value: "status_changed", label: "Status changed" },
  { value: "drift_detected", label: "Website change detected (monitoring)" },
  { value: "risk_changed", label: "Risk score changed" },
];

const FIELD_OPTIONS = [
  { value: "event", label: "Event" },
  { value: "status", label: "Status" },
  { value: "previous_status", label: "Previous status" },
  { value: "risk_score", label: "Risk score" },
  { value: "risk_band", label: "Risk band" },
];

const OP_OPTIONS = [
  { value: "eq", label: "equals" },
  { value: "neq", label: "does not equal" },
  { value: "gt", label: ">" },
  { value: "gte", label: ">=" },
  { value: "lt", label: "<" },
  { value: "lte", label: "<=" },
];

const ACTION_OPTIONS = [
  { value: "webhook", label: "Send webhook" },
  { value: "slack", label: "Post to Slack" },
  { value: "jira", label: "Create Jira issue" },
];

function IntegrationsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const integrations = useQuery({
    queryKey: ["integrations"],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from("integrations").select("*");
      if (error) throw error;
      return data;
    },
  });

  const save = useServerFn(saveIntegration);
  const test = useServerFn(testIntegration);
  const sync = useServerFn(syncCatalog);

  const saveMutation = useMutation({
    mutationFn: async (payload: {
      provider: ProviderKey;
      connected: boolean;
      endpoint: string;
      config: Record<string, unknown>;
    }) => {
      return save({ data: payload });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      toast.success("Integration saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const testMutation = useMutation({
    mutationFn: async (payload: {
      provider: ProviderKey;
      connected: boolean;
      endpoint: string;
      config: Record<string, unknown>;
    }) => {
      await save({ data: payload });
      return test({ data: { provider: payload.provider } });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["integrations"] });
      if (!data.ok) {
        toast.error(data.error ?? "The connection test failed");
        return;
      }
      toast.success(`Test sent — ${data.status ?? "ok"}`);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const syncMutation = useMutation({
    mutationFn: async (provider: ProviderKey) => sync({ data: { provider } }),
    onSuccess: () => toast.success("Catalog synced"),
    onError: (error: Error) => toast.error(error.message),
  });

  const makeKey = useServerFn(createApiKey);
  const [fresh, setFresh] = useState<{ value: string; kind: string } | null>(null);
  const [keyName, setKeyName] = useState("");
  const [keyKind, setKeyKind] = useState<"secret" | "embed">("secret");
  const [origin, setOrigin] = useState("");
  const [siteOrigin, setSiteOrigin] = useState("");

  useEffect(() => setSiteOrigin(window.location.origin), []);

  const keys = useQuery({
    queryKey: ["api-keys"],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_keys")
        .select("id, name, kind, prefix, allowed_origin, revoked, last_used_at, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const addKey = useMutation({
    mutationFn: async () =>
      makeKey({
        data: {
          name: keyName || (keyKind === "embed" ? "Website widget" : "Server key"),
          kind: keyKind,
          allowedOrigin: origin,
        },
      }),
    onSuccess: (data) => {
      setFresh(data);
      setKeyName("");
      setOrigin("");
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const revokeKey = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("api_keys").update({ revoked: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success("Key revoked");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const rules = useQuery({
    queryKey: ["workflow-rules"],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workflow_rules")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const createRule = useServerFn(createWorkflowRule);
  const updateRule = useServerFn(updateWorkflowRule);
  const deleteRule = useServerFn(deleteWorkflowRule);

  const [ruleForm, setRuleForm] = useState({
    name: "",
    event: "status_changed" as WorkflowEventKind,
    condition_field: "status",
    condition_op: "eq",
    condition_value: "approved",
    action: "slack" as "webhook" | "slack" | "jira",
  });

  const createRuleMutation = useMutation({
    mutationFn: async () => {
      await createRule({ data: ruleForm });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-rules"] });
      setRuleForm({
        name: "",
        event: "status_changed",
        condition_field: "status",
        condition_op: "eq",
        condition_value: "approved",
        action: "slack",
      });
      toast.success("Rule created");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const toggleRuleMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      await updateRule({ data: { id, enabled } });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workflow-rules"] }),
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteRuleMutation = useMutation({
    mutationFn: async (id: string) => deleteRule({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-rules"] });
      toast.success("Rule deleted");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deliveries = useQuery({
    queryKey: ["integration-deliveries"],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("integration_deliveries")
        .select("*, integrations(provider)")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as {
        id: string;
        provider: string;
        event: string;
        response_status: number | null;
        error: string | null;
        created_at: string;
        integrations: { provider: string } | null;
      }[];
    },
  });

  const apiUrl = `${siteOrigin}/api/public/v1/assessments`;
  const curlSample = `curl -X POST ${apiUrl} \\\n  -H "content-type: application/json" \\\n  -H "x-api-key: dpia_sk_your_key" \\\n  -d '{"url":"https://example.com","controls":true}'`;
  const embedSample = `<iframe\n  src="${siteOrigin}/embed?key=dpia_pk_your_token"\n  style="width:100%;height:720px;border:0;border-radius:24px"\n  title="DPIA generator"></iframe>`;

  return (
    <Shell>
      <div className="pb-5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-ink-3 tabular-nums">05</span>
          <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-ink">
            Integrations &amp; Workflows
          </h1>
        </div>
        <p className="mt-0.5 text-[12.5px] text-ink-3">
          Synchronize data with Jira, Slack, external catalogs, and webhooks with HMAC-SHA256 signatures.
        </p>
      </div>

      <section className="grid items-stretch gap-4 lg:grid-cols-2">
        {PROVIDERS.map((provider) => {
          const record = integrations.data?.find((item) => item.provider === provider.key);
          const connected = record?.connected ?? false;
          const cfg = (record?.config ?? {}) as Record<string, unknown>;

          return (
            <form
              key={provider.key}
              className="grid h-full grid-rows-[auto_1fr_auto] rounded-card border border-line bg-surface p-5 shadow-card"

              onSubmit={(event) => {
                event.preventDefault();
                const submitter = (event.nativeEvent as SubmitEvent)
                  .submitter as HTMLButtonElement | null;
                const intent =
                  submitter?.value === "save" || submitter?.value === "test"
                    ? submitter.value
                    : "toggle";
                const nextConnected = intent === "save" || intent === "test" ? true : !connected;
                const form = new FormData(event.currentTarget);
                const endpoint = String(form.get("endpoint") ?? "").trim();
                if (nextConnected && !endpoint) {
                  toast.error("Add an endpoint URL first");
                  return;
                }
                const config: Record<string, unknown> = {};
                const missing: string[] = [];
                for (const field of provider.fields) {
                  if (field.name === "endpoint") continue;
                  const value = String(form.get(field.name) ?? "").trim();
                  if (nextConnected && !value && provider.key === "jira") missing.push(field.label);
                  if (field.name === "headers") {
                    try {
                      config[field.name] = value ? JSON.parse(value) : {};
                    } catch {
                      toast.error("Extra headers must be valid JSON");
                      return;
                    }
                  } else {
                    config[field.name] = value;
                  }
                }
                if (missing.length > 0) {
                  toast.error(`Add your Jira ${missing.join(", ")} before saving`);
                  return;
                }
                const payload = {
                  provider: provider.key,
                  connected: nextConnected,
                  endpoint,
                  config,
                };
                if (intent === "test") {
                  testMutation.mutate(payload);
                  return;
                }
                saveMutation.mutate(payload);
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold leading-snug">
                    {provider.name}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-3">
                    {provider.blurb}
                  </p>
                </div>
                <span
                  className={`mt-0.5 shrink-0 whitespace-nowrap rounded-chip border px-2 py-0.5 text-[10.5px] font-mono font-semibold leading-none ${
                    connected
                      ? "border-green/30 bg-green-tint/20 text-green"
                      : "border-line bg-canvas text-ink-3"
                  }`}
                >
                  {connected ? "Connected" : "Not connected"}
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {provider.fields.map((field) => (
                  <div key={field.name}>
                    <label className="block text-[11px] font-medium text-ink-3 font-mono">
                      {field.label}
                    </label>
                    <input
                      name={field.name}
                      type={field.type ?? "text"}
                      defaultValue={
                        field.name === "endpoint"
                          ? String(record?.endpoint ?? "")
                          : String(cfg[field.name] ?? "")
                      }
                      placeholder={field.placeholder}
                      className="mt-1.5 h-9 w-full rounded-control border border-line bg-canvas px-3 text-xs font-mono text-ink placeholder:text-ink-3 outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3.5">
                {connected && provider.key === "catalog" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shadow-btn inline-flex items-center gap-1.5"
                    disabled={syncMutation.isPending}
                    onClick={() => syncMutation.mutate(provider.key)}
                  >
                    <RefreshCw className="size-3.5" /> Sync
                  </Button>
                )}
                {connected && (
                  <Button
                    type="submit"
                    name="intent"
                    value="test"
                    variant="outline"
                    size="sm"
                    className="shadow-btn gap-1.5"
                    disabled={testMutation.isPending || saveMutation.isPending}
                  >
                    <Zap className="size-3.5 text-accent" />
                    <span>{testMutation.isPending ? "Testing…" : "Test"}</span>
                  </Button>
                )}
                {connected && (
                  <Button
                    type="submit"
                    name="intent"
                    value="save"
                    variant="outline"
                    size="sm"
                    className="shadow-btn gap-1.5"
                    disabled={saveMutation.isPending || testMutation.isPending}
                  >
                    <Check className="size-3.5" />
                    <span>Save changes</span>
                  </Button>
                )}
                <Button
                  type="submit"
                  name="intent"
                  value="toggle"
                  variant={connected ? "outline" : "default"}
                  size="sm"
                  className="shadow-btn gap-1.5"
                  disabled={saveMutation.isPending || testMutation.isPending}
                >
                  {connected ? (
                    <>
                      <Unplug className="size-3.5" />
                      <span>Disconnect</span>
                    </>
                  ) : (
                    <>
                      <Plug className="size-3.5" />
                      <span>Connect</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          );
        })}
      </section>

      <section className="mt-5 rounded-card border border-line bg-surface p-6 sm:p-7 shadow-card">
        <h2 className="font-mono text-xs font-bold text-ink uppercase tracking-wider">
          Use it inside your own web application
        </h2>
        <p className="mt-1 text-xs text-ink-2">
          Create a key, then either call the assessment endpoint from your app or drop the
          ready-made form into any page. Every assessment created this way is saved here so you can
          edit, approve and export it.
        </p>

        <div className="mt-5 grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
          <input
            value={keyName}
            onChange={(event) => setKeyName(event.target.value)}
            placeholder="Key name (e.g. Customer portal)"
            className="h-9 w-full rounded-control border border-field bg-field px-3 font-mono text-xs text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent"
          />
          <div className="inline-flex h-8 items-center gap-1 rounded-full border border-line bg-field/60 p-0.5 shadow-hairline">
            {(["secret", "embed"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setKeyKind(item)}
                className={`h-7 whitespace-nowrap rounded-full px-3 text-[11.5px] font-medium leading-none transition-all cursor-pointer ${
                  keyKind === item
                    ? "bg-surface text-ink font-semibold shadow-btn border border-line"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                {item === "secret" ? "Server key" : "Widget token"}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            className="shadow-btn"
            disabled={addKey.isPending}
            onClick={() => addKey.mutate()}
          >
            {addKey.isPending ? "Creating…" : "Create key"}
          </Button>
        </div>
        {keyKind === "embed" && (
          <input
            value={origin}
            onChange={(event) => setOrigin(event.target.value)}
            placeholder="Allowed website origin, e.g. https://yourcompany.com (optional)"
            className="mt-3 h-9 w-full rounded-control border border-line bg-canvas px-3 text-xs font-mono text-ink placeholder:text-ink-3 outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline"
          />
        )}

        {fresh && (
          <div className="mt-4 rounded-control border border-accent/30 bg-accent-tint/15 p-4 shadow-hairline">
            <div className="text-[11px] font-semibold text-accent font-mono">
              {fresh.kind === "embed"
                ? "Widget token — safe to put in your page"
                : "Server key — copy it now, it is not shown again"}
            </div>
            <code className="mt-2 block break-all rounded-control border border-line bg-field px-3 py-2 text-xs font-mono text-ink">
              {fresh.value}
            </code>
            <div className="mt-3 flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="shadow-btn inline-flex items-center gap-1.5"
                onClick={() => {
                  navigator.clipboard.writeText(fresh.value);
                  toast.success("Copied");
                }}
              >
                <Copy className="size-3.5" /> Copy
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="shadow-btn"
                onClick={() => setFresh(null)}
              >
                Done
              </Button>
            </div>
          </div>
        )}

        <div className="mt-5 space-y-2">
          {(keys.data ?? []).map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas/40 px-3.5 py-2.5 shadow-hairline"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="truncate text-ink">{item.name}</span>
                  <span className="rounded-chip border border-line bg-field px-2 py-0.5 text-[10px] font-mono leading-none text-ink-3">
                    {item.kind === "embed" ? "Widget token" : "Server key"}
                  </span>
                  {item.revoked && (
                    <span className="rounded-chip border border-red/30 bg-red-tint/20 px-2 py-0.5 text-[10px] font-mono font-semibold text-red">Revoked</span>
                  )}
                </div>

                <div className="mt-1 text-[11px] font-mono text-ink-3">
                  {item.prefix}… ·{" "}
                  {item.last_used_at
                    ? `last used ${new Date(item.last_used_at).toLocaleDateString()}`
                    : "never used"}
                  {item.allowed_origin ? ` · ${item.allowed_origin}` : ""}
                </div>
              </div>
              {!item.revoked && (
                <Button
                  variant="outline"
                  size="sm"
                  className="shadow-btn hover:bg-red-tint/20 hover:text-red hover:border-red/30"
                  disabled={revokeKey.isPending}
                  onClick={() => revokeKey.mutate(item.id)}
                >
                  Revoke
                </Button>
              )}
            </div>
          ))}
          {keys.data?.length === 0 && <p className="text-xs text-ink-3">No keys yet.</p>}
        </div>

        <div className="mt-6 grid items-stretch gap-4 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col rounded-control border border-line bg-canvas/40 p-4 shadow-hairline">
            <h3 className="text-xs font-semibold text-ink">Call it from your app</h3>
            <p className="mt-1 text-[11.5px] text-ink-3">
              POST a website link or a description. Add <code>&quot;controls&quot;: true</code> to
              also fill in all 93 controls. The response contains the reference, summary,
              questionnaire answers and scored risks.
            </p>
            <pre className="mt-3 min-h-40 flex-1 overflow-x-auto whitespace-pre-wrap break-all rounded-control border border-line bg-field/60 p-3.5 font-mono text-[11px] leading-relaxed text-ink">
              {curlSample}
            </pre>
          </div>
          <div className="flex min-w-0 flex-col rounded-control border border-line bg-canvas/40 p-4 shadow-hairline">
            <h3 className="text-xs font-semibold text-ink">Or embed the form</h3>
            <p className="mt-1 text-[11.5px] text-ink-3">
              Paste this into any page. Use a widget token here — never a server key.
            </p>
            <pre className="mt-3 min-h-40 flex-1 overflow-x-auto whitespace-pre-wrap break-all rounded-control border border-line bg-field/60 p-3.5 font-mono text-[11px] leading-relaxed text-ink">
              {embedSample}
            </pre>
            <Button asChild variant="outline" size="sm" className="mt-3.5 shadow-btn self-start">
              <a href="/embed" target="_blank" rel="noreferrer">
                Preview the widget
              </a>
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-5 rounded-card border border-line bg-surface p-6 shadow-card">
        <h2 className="font-mono text-xs font-bold text-ink uppercase tracking-wider">Workflow rules</h2>
        <p className="mt-1 text-xs text-ink-2">
          Build rules that react to assessment events. Rules run after the built-in provider
          dispatch and only use connected integrations.
        </p>

        <div className="mt-4 grid items-center gap-3 rounded-control border border-line bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-6 shadow-hairline">
          <input
            value={ruleForm.name}
            onChange={(event) => setRuleForm((prev) => ({ ...prev, name: event.target.value }))}
            placeholder="Rule name"
            className="h-9 w-full rounded-control border border-field bg-field px-3 font-mono text-xs text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent"
          />
          <select
            value={ruleForm.event}
            onChange={(event) =>
              setRuleForm((prev) => ({ ...prev, event: event.target.value as WorkflowEventKind }))
            }
            className="h-9 w-full rounded-control border border-field bg-field px-2.5 font-mono text-xs text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent cursor-pointer"
          >
            {EVENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <select
            value={ruleForm.condition_field}
            onChange={(event) =>
              setRuleForm((prev) => ({ ...prev, condition_field: event.target.value }))
            }
            className="h-9 w-full rounded-control border border-field bg-field px-2.5 font-mono text-xs text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent cursor-pointer"
          >
            {FIELD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <select
            value={ruleForm.condition_op}
            onChange={(event) =>
              setRuleForm((prev) => ({ ...prev, condition_op: event.target.value }))
            }
            className="h-9 w-full rounded-control border border-field bg-field px-2.5 font-mono text-xs text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent cursor-pointer"
          >
            {OP_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <input
            value={ruleForm.condition_value}
            onChange={(event) =>
              setRuleForm((prev) => ({ ...prev, condition_value: event.target.value }))
            }
            placeholder="Value (e.g. approved, 7, high)"
            className="h-9 w-full rounded-control border border-field bg-field px-3 font-mono text-xs text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent"
          />
          <select
            value={ruleForm.action}
            onChange={(event) =>
              setRuleForm((prev) => ({
                ...prev,
                action: event.target.value as typeof ruleForm.action,
              }))
            }
            className="h-9 w-full rounded-control border border-field bg-field px-2.5 font-mono text-xs text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent cursor-pointer"
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            size="sm"
            className="shadow-btn"
            disabled={createRuleMutation.isPending || !ruleForm.name.trim()}
            onClick={() => createRuleMutation.mutate()}
          >
            {createRuleMutation.isPending ? "Creating…" : "Add rule"}
          </Button>
        </div>

        <div className="mt-5 space-y-2">
          {(rules.data ?? []).map((rule) => (
            <div
              key={rule.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas/40 px-3.5 py-2.5 shadow-hairline"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="font-semibold text-ink">{rule.name}</span>
                <span className="text-ink-3 font-mono text-[11.5px]">
                  when {rule.event} → {rule.condition_field} {rule.condition_op}{" "}
                  {rule.condition_value} → {rule.action}
                </span>
                {!rule.enabled && (
                  <span className="rounded-chip border border-red/30 bg-red-tint/20 px-2 py-0.5 text-[10px] font-mono font-semibold text-red">Paused</span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleRuleMutation.mutate({ id: rule.id, enabled: !rule.enabled })}
                  className={`grid size-7 place-items-center rounded-control border text-[10px] transition-colors cursor-pointer shadow-hairline ${
                    rule.enabled
                      ? "border-green/30 bg-green-tint/20 text-green"
                      : "border-line bg-surface text-ink-3 hover:text-ink hover:bg-hover"
                  }`}
                  title={rule.enabled ? "Disable" : "Enable"}
                >
                  <Check className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteRuleMutation.mutate(rule.id)}
                  className="grid size-7 place-items-center rounded-control border border-line bg-surface text-ink-3 transition-colors hover:border-red/30 hover:bg-red-tint/20 hover:text-red shadow-hairline cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
          {rules.data?.length === 0 && (
            <p className="text-xs text-ink-3">No rules yet. Add one above.</p>
          )}
        </div>
      </section>

      <section className="mt-5 rounded-card border border-line bg-surface p-6 sm:p-7 shadow-card">
        <h2 className="font-mono text-xs font-bold text-ink uppercase tracking-wider">Delivery logs</h2>
        <p className="mt-1 text-xs text-ink-2">
          Recent calls to connected integrations.
        </p>
        <div className="mt-4 space-y-2">
          {(deliveries.data ?? []).map((delivery) => {
            const ok =
              delivery.response_status &&
              delivery.response_status >= 200 &&
              delivery.response_status < 300;
            return (
              <div
                key={delivery.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas px-4 py-2.5 shadow-hairline"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs">
                  <span className="font-bold capitalize text-ink">{delivery.provider}</span>
                  <span className="text-ink-3">·</span>
                  <span className="text-ink-2">{delivery.event}</span>
                  <span className="text-[10px] text-ink-3">
                    {new Date(delivery.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-[11px] font-mono leading-none">
                  {delivery.response_status ? (
                    <span
                      className={`rounded-chip border px-2 py-0.5 font-bold ${ok ? "border-green/30 bg-green-tint text-green" : "border-red/30 bg-red-tint text-red"}`}
                    >
                      {delivery.response_status}
                    </span>
                  ) : (
                    <span className="rounded-chip border border-red/30 bg-red-tint px-2 py-0.5 font-bold text-red">
                      Failed
                    </span>
                  )}
                  {delivery.error && (
                    <span
                      className="max-w-xs truncate text-ink-3 font-mono text-[11px]"
                      title={delivery.error}
                    >
                      {delivery.error}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          {deliveries.data?.length === 0 && (
            <p className="text-xs text-ink-3">No deliveries yet.</p>
          )}
        </div>
      </section>
    </Shell>
  );
}
