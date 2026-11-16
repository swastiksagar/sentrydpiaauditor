import { useState } from "react";
import { ArrowUp, Mic, Sparkles } from "lucide-react";

export function PromptBar({
  placeholder = "Ask or prompt Sentry AI to audit, crawl, or mitigate…",
  onSend,
  loading = false,
  models = ["Sentry Precision Engine", "Claude 3.5 Sonnet", "GPT-4o", "Ollama Local"],
}: {
  placeholder?: string;
  onSend?: (prompt: string, model: string) => void;
  loading?: boolean;
  models?: string[];
}) {
  const [value, setValue] = useState("");
  const [selectedModel, setSelectedModel] = useState(models[0] || "AI Engine");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim() || loading) return;
    onSend?.(value.trim(), selectedModel);
    setValue("");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex flex-col rounded-[16px] border border-line bg-surface p-2 shadow-card transition-all focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/10"
    >
      <textarea
        rows={2}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e);
          }
        }}
        placeholder={placeholder}
        className="w-full resize-none bg-transparent px-2.5 py-1 text-[13px] text-ink outline-none placeholder:text-ink-3"
      />

      <div className="flex items-center justify-between border-t border-line/60 pt-2 px-1">
        {/* Model Selector & Chips */}
        <div className="flex items-center gap-1.5">
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="h-6 rounded-full border border-line bg-field px-2 text-[11px] font-medium text-ink outline-none cursor-pointer hover:bg-hover"
          >
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-ink-3">
            <span className="rounded bg-hover px-1 py-0.5 font-mono text-[10px]">@</span> sources
            <span className="rounded bg-hover px-1 py-0.5 font-mono text-[10px]">/</span> commands
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Voice input"
            className="flex size-7 items-center justify-center rounded-full text-ink-3 hover:bg-hover hover:text-ink transition-colors cursor-pointer"
          >
            <Mic className="size-3.5" />
          </button>
          <button
            type="submit"
            disabled={!value.trim() || loading}
            aria-label="Send prompt"
            className="flex size-7 items-center justify-center rounded-full bg-accent text-white shadow-btn transition-transform hover:bg-accent-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed active:scale-95"
          >
            {loading ? (
              <Sparkles className="size-3.5 animate-spin" />
            ) : (
              <ArrowUp className="size-3.5 stroke-[2.5]" />
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
