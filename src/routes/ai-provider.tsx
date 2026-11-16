import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Sparkles,
  Server,
  Key,
  Cpu,
  CheckCircle2,
  RefreshCw,
  Zap,
  ShieldCheck,
  ExternalLink,
  Sliders,
  Check,
  Globe,
  Bot,
  Network,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, Shell, inputClass, selectClass } from "@/components/Shell";
import { browserOllamaModels, browserOllamaTest, isLanAddress } from "@/lib/ollama-browser";
import {
  getAiSettings,
  listAiModels,
  saveAiSettings,
  testAiSettings,
} from "@/lib/ai-settings.functions";
import { CrawlerEngineConfig } from "@/components/CrawlerEngineConfig";
import { useCrawlerPreference } from "@/lib/crawler-preference";

export const Route = createFileRoute("/ai-provider")({
  head: () => ({
    meta: [
      { title: "AI & Crawler Engine — Sentry DPIA" },
      {
        name: "description",
        content:
          "Configure local and cloud AI providers (OpenAI, Gemini, Ollama, OpenRouter) and web crawler engines (Sentry, Scrapling, Scrapy, Crawlee, Playwright, Firecrawl, Local) to power automated DPIA risk detection.",
      },
      { property: "og:title", content: "AI & Crawler Engine — Sentry DPIA" },
      { property: "og:description", content: "Configure custom AI models and web crawler engines." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: AiProviderPage,
});

function AiProviderPage() {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: ["ai-settings"], queryFn: () => getAiSettings() });
  const [provider, setProvider] = useState<"lovable" | "custom">("lovable");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"ai" | "crawler">("ai");
  const [currentCrawler] = useCrawlerPreference();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "crawler") {
        setActiveTab("crawler");
      }
    }
  }, []);

  const loadModels = useMutation({
    mutationFn: async (): Promise<{ models: string[]; current?: string | null }> => {
      if (isLanAddress(baseUrl)) {
        try {
          return await browserOllamaModels(baseUrl);
        } catch {
          return await listAiModels({ data: { base_url: baseUrl, api_key: apiKey } });
        }
      }
      return listAiModels({ data: { base_url: baseUrl, api_key: apiKey } });
    },
    onSuccess: (result) => {
      setModels(result.models);
      if (result.current) setModel(result.current);
      else if (isLanAddress(baseUrl) && !result.models.includes(model))
        setModel(result.models[0] ?? "");
      toast.success(
        `Found ${result.models.length} models${result.current ? ` · currently running: ${result.current}` : ""}`,
      );
    },
    onError: (error: Error) => toast.error(error.message),
  });

  useEffect(() => {
    if (!settings.data) return;
    setProvider(settings.data.provider);
    setBaseUrl(settings.data.base_url);
    setModel(settings.data.model);
  }, [settings.data]);

  const save = useMutation({
    mutationFn: () =>
      saveAiSettings({ data: { provider, base_url: baseUrl, model, api_key: apiKey } }),
    onSuccess: () => {
      setApiKey("");
      queryClient.invalidateQueries({ queryKey: ["ai-settings"] });
      toast.success("AI settings saved successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const test = useMutation({
    mutationFn: async () => {
      if (provider === "custom" && isLanAddress(baseUrl)) {
        try {
          return { ok: true, message: await browserOllamaTest(baseUrl, model) };
        } catch {
          return await testAiSettings({
            data: { provider, base_url: baseUrl, model, api_key: apiKey },
          });
        }
      }
      return testAiSettings({ data: { provider, base_url: baseUrl, model, api_key: apiKey } });
    },
    onSuccess: (result) =>
      result.ok ? toast.success(result.message) : toast.error(result.message, { duration: 15000 }),
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Shell>
      <div className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-ink-3 tabular-nums">04</span>
              <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-ink">
                AI &amp; Crawler Engine Configuration
              </h1>
            </div>
            <p className="mt-0.5 text-[12.5px] text-ink-3 max-w-3xl">
              Configure language model inference endpoints and web crawler engines for automated risk detection, anti-bot bypass, and deep privacy scanning.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11.5px] font-medium shadow-hairline text-ink">
              <span className={`size-2 rounded-full ${provider === "lovable" ? "bg-green" : "bg-accent"}`} />
              AI: {provider === "lovable" ? "Managed Cloud" : "BYOK / Ollama"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11.5px] font-medium shadow-hairline text-ink">
              <Globe className="size-3 text-accent" />
              Crawler: {currentCrawler}
            </span>
          </div>
        </div>
      </div>

      {/* Dual Engine Tabs Switcher */}
      <div className="flex items-center gap-1.5 rounded-full bg-field p-1 shadow-hairline border border-line w-fit mb-5">
        <button
          type="button"
          onClick={() => setActiveTab("ai")}
          className={`flex items-center gap-2 rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "ai"
              ? "bg-surface text-ink shadow-btn font-bold"
              : "text-ink-3 hover:text-ink"
          }`}
        >
          <Sparkles className="size-3.5 text-accent" />
          <span>AI Inference Engine</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("crawler")}
          className={`flex items-center gap-2 rounded-full px-4 py-1.5 font-mono text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "crawler"
              ? "bg-surface text-ink shadow-btn font-bold"
              : "text-ink-3 hover:text-ink"
          }`}
        >
          <Globe className="size-3.5 text-accent" />
          <span>Web Crawler Engines</span>
          <span className="rounded-chip border border-accent/30 bg-accent-tint/50 px-1.5 py-0.2 font-mono text-[10px] text-accent">
            7 Engines
          </span>
        </button>
      </div>

      {activeTab === "crawler" ? (
        <CrawlerEngineConfig />
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
        {/* Main Settings Form Card */}
        <div className="lg:col-span-2 space-y-5 rounded-card border border-line bg-surface p-5 shadow-card">
          <div>
            <h2 className="text-[13.5px] font-semibold text-ink">
              Inference Provider
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-3">
              Select whether to use the integrated zero-setup platform AI or connect your own API key (OpenAI, Gemini, OpenRouter) or a local Ollama server.
            </p>
          </div>

          {/* Provider Selection Options */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-card border p-3.5 transition-colors ${
                provider === "lovable"
                  ? "border-accent bg-accent-tint/15 shadow-btn"
                  : "border-line bg-surface hover:bg-hover"
              }`}
            >
              <input
                type="radio"
                name="ai-provider"
                className="mt-0.5"
                checked={provider === "lovable"}
                onChange={() => setProvider("lovable")}
              />
              <div>
                <div className="flex items-center gap-1.5 font-semibold text-[13px] text-ink">
                  <span>Built-in Cloud AI</span>
                  <span className="rounded-chip border border-accent/20 bg-accent-tint px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
                    Zero Setup
                  </span>
                </div>
                <div className="mt-0.5 text-[11.5px] text-ink-3 leading-relaxed">
                  Integrated high-speed privacy-focused model. No API key or server setup required.
                </div>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-card border p-3.5 transition-colors ${
                provider === "custom"
                  ? "border-accent bg-accent-tint/15 shadow-btn"
                  : "border-line bg-surface hover:bg-hover"
              }`}
            >
              <input
                type="radio"
                name="ai-provider"
                className="mt-0.5"
                checked={provider === "custom"}
                onChange={() => setProvider("custom")}
              />
              <div>
                <div className="flex items-center gap-1.5 font-semibold text-[13px] text-ink">
                  <span>Custom / Local API</span>
                  <span className="rounded-chip border border-green/20 bg-green-tint px-1.5 py-0.5 font-mono text-[10px] font-semibold text-green">
                    BYOK / Ollama
                  </span>
                </div>
                <div className="mt-0.5 text-[11.5px] text-ink-3 leading-relaxed">
                  Route prompts through OpenAI, Google Gemini, OpenRouter, or an air-gapped Ollama instance.
                </div>
              </div>
            </label>
          </div>

          {provider === "custom" && (
            <div className="space-y-5 pt-2 border-t border-line">
              {/* Presets Bar */}
              <div>
                <div className="text-[11.5px] font-medium text-ink-3 mb-2 flex items-center gap-1.5">
                  <Zap className="size-3.5 text-accent" />
                  <span>Quick Setup Presets:</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    {
                      name: "Ollama (local)",
                      url: "http://localhost:11434/v1",
                      model: "llama3.1",
                      icon: Server,
                      color: "text-amber-400",
                    },
                    {
                      name: "Google Gemini",
                      url: "https://generativelanguage.googleapis.com/v1beta/openai",
                      model: "gemini-2.5-flash",
                      icon: Sparkles,
                      color: "text-blue-400",
                    },
                    {
                      name: "OpenAI",
                      url: "https://api.openai.com/v1",
                      model: "gpt-4o-mini",
                      icon: Bot,
                      color: "text-emerald-400",
                    },
                    {
                      name: "OpenRouter",
                      url: "https://openrouter.ai/api/v1",
                      model: "google/gemini-2.5-flash",
                      icon: Network,
                      color: "text-purple-400",
                    },
                    {
                      name: "Groq Cloud",
                      url: "https://api.groq.com/openai/v1",
                      model: "llama-3.3-70b-versatile",
                      icon: Zap,
                      color: "text-orange",
                    },
                  ].map((preset) => {
                    const PresetIcon = preset.icon;
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setBaseUrl(preset.url);
                          setModel(preset.model);
                          toast.info(`Configured for ${preset.name}`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-control border border-line bg-field/60 px-2.5 py-1 text-[11.5px] font-medium text-ink hover:bg-surface hover:border-ink/20 transition-all shadow-hairline cursor-pointer"
                      >
                        <PresetIcon className={`size-3.5 ${preset.color} shrink-0`} />
                        <span>{preset.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Endpoint Address */}
              <Field
                label="Provider Endpoint (Base URL)"
                hint="OpenAI-compatible URL (e.g. http://localhost:11434/v1 or https://api.openai.com/v1)"
              >
                <input
                  value={baseUrl}
                  onChange={(event) => setBaseUrl(event.target.value)}
                  className={inputClass}
                  placeholder="https://api.openai.com/v1"
                />
              </Field>

              {/* Ollama helper instructions */}
              {/:11434|ollama|192\.168|10\.|172\.|localhost/i.test(baseUrl) && (
                <div className="rounded-control border border-accent/20 bg-accent-tint/15 p-4 text-[12px] leading-relaxed text-ink-2">
                  <div className="font-semibold text-ink flex items-center gap-1.5">
                    <Server className="size-4 text-accent" />
                    Connecting to local Ollama server
                  </div>
                  <p className="mt-1">
                    When connecting to Ollama running locally or on a LAN PC (e.g.{" "}
                    <span className="font-mono text-ink font-semibold">http://192.168.x.x:11434</span>), make sure CORS origins and external interface binding are enabled:
                  </p>
                  <code className="mt-2 block whitespace-pre-wrap rounded-control bg-field p-2.5 font-mono text-[11px] text-ink border border-line">
                    {"OLLAMA_HOST=0.0.0.0 OLLAMA_ORIGINS=* ollama serve"}
                  </code>
                  <p className="mt-2">
                    Click <strong>Load models</strong> below to inspect all locally installed models on your machine.
                  </p>
                </div>
              )}

              {/* Model selection */}
              <Field
                label="Model Identifier"
                hint="Specify the model or click Load models to fetch installed / available models."
              >
                <div className="flex flex-wrap gap-2">
                  <input
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    className={`${inputClass} flex-1 min-w-[14rem]`}
                    placeholder="gemini-2.5-flash or llama3.1"
                    list="ai-model-options"
                  />
                  <datalist id="ai-model-options">
                    {models.map((id) => (
                      <option key={id} value={id} />
                    ))}
                  </datalist>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shadow-btn"
                    onClick={() => loadModels.mutate()}
                    disabled={loadModels.isPending}
                  >
                    <RefreshCw className={`size-3.5 ${loadModels.isPending ? "animate-spin" : ""}`} />
                    {loadModels.isPending ? "Loading…" : "Load models"}
                  </Button>
                </div>
                {models.length > 0 && (
                  <select
                    value={models.includes(model) ? model : ""}
                    onChange={(event) => setModel(event.target.value)}
                    className={`${selectClass} mt-2 w-full`}
                  >
                    <option value="">Choose from {models.length} fetched models…</option>
                    {models.map((id) => (
                      <option key={id} value={id}>
                        {id}
                      </option>
                    ))}
                  </select>
                )}
              </Field>

              {/* API Key */}
              <Field
                label="API Key (Secret)"
                hint={
                  settings.data?.key_hint
                    ? `Encrypted & saved (${settings.data.key_hint}) · leave blank to preserve`
                    : "Optional for local providers like Ollama"
                }
              >
                <input
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  className={inputClass}
                  type="password"
                  autoComplete="off"
                  placeholder={settings.data?.key_hint ? "Leave blank to keep saved key" : "sk-…"}
                />
              </Field>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-line">
            <Button
              variant="outline"
              size="sm"
              className="shadow-btn"
              onClick={() => test.mutate()}
              disabled={test.isPending}
            >
              <Cpu className="size-3.5" />
              {test.isPending ? "Testing connection…" : "Test connection"}
            </Button>
            <Button
              size="sm"
              className="shadow-btn font-semibold"
              onClick={() => save.mutate()}
              disabled={save.isPending}
            >
              <Check className="size-3.5" />
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>

        {/* Security & Architecture Side Info */}
        <div className="space-y-4">
          <div className="rounded-card border border-line bg-surface p-6 shadow-card space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-control border border-accent/20 bg-accent-tint text-accent">
                <ShieldCheck className="size-4" />
              </div>
              <h3 className="font-mono text-xs font-bold text-ink uppercase tracking-wider">Zero Retention &amp; Privacy</h3>
            </div>
            <p className="text-xs text-ink-2 leading-relaxed">
              When processing privacy assessments, your proprietary data is transmitted using encrypted TLS 1.3
              channels. API keys are kept encrypted in your private workspace vault and never shared.
            </p>
            <ul className="space-y-2 font-mono text-xs text-ink-2 pt-1">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="size-3.5 text-green shrink-0 mt-0.5" />
                <span>Zero model training on your DPIA inputs or evidence files.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="size-3.5 text-green shrink-0 mt-0.5" />
                <span>Supports air-gapped on-premise execution with local Ollama.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="size-3.5 text-green shrink-0 mt-0.5" />
                <span>Compatible with EU sovereign cloud AI endpoints.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-card border border-line bg-surface p-6 shadow-card space-y-3">
            <h3 className="font-mono text-xs font-bold text-ink uppercase tracking-wider">Supported Providers</h3>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              <div className="rounded-control border border-line bg-canvas p-2.5 font-medium text-ink shadow-hairline flex items-center gap-2">
                <Sparkles className="size-3.5 text-blue-400 shrink-0" />
                <span>Google Gemini</span>
              </div>
              <div className="rounded-control border border-line bg-canvas p-2.5 font-medium text-ink shadow-hairline flex items-center gap-2">
                <Bot className="size-3.5 text-emerald-400 shrink-0" />
                <span>OpenAI (GPT-4o)</span>
              </div>
              <div className="rounded-control border border-line bg-canvas p-2.5 font-medium text-ink shadow-hairline flex items-center gap-2">
                <Server className="size-3.5 text-amber-400 shrink-0" />
                <span>Ollama (Local/LAN)</span>
              </div>
              <div className="rounded-control border border-line bg-canvas p-2.5 font-medium text-ink shadow-hairline flex items-center gap-2">
                <Network className="size-3.5 text-purple-400 shrink-0" />
                <span>OpenRouter</span>
              </div>
              <div className="rounded-control border border-line bg-canvas p-2.5 font-medium text-ink shadow-hairline flex items-center gap-2">
                <Zap className="size-3.5 text-orange shrink-0" />
                <span>Groq Cloud</span>
              </div>
              <div className="rounded-control border border-line bg-canvas p-2.5 font-medium text-ink shadow-hairline flex items-center gap-2">
                <Cpu className="size-3.5 text-accent shrink-0" />
                <span>Custom OpenAI API</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
    </Shell>
  );
}
