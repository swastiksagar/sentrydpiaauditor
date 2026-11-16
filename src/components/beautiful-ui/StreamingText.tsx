import { useState } from "react";
import { Check, Copy, Globe, RefreshCw, ThumbsDown, ThumbsUp } from "lucide-react";

export function StreamingText({
  text,
  isStreaming = false,
  sources = [],
  onRetry,
}: {
  text: string;
  isStreaming?: boolean;
  sources?: { title: string; url?: string }[];
  onRetry?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [liked, setLiked] = useState<boolean | null>(null);

  function handleCopy() {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex w-full flex-col text-ink">
      <div className="text-[13px] leading-relaxed whitespace-pre-wrap font-sans text-ink">
        {text}
        {isStreaming && (
          <span
            aria-hidden="true"
            className="ml-1 inline-block h-3.5 w-1 translate-y-0.5 rounded-full bg-ink"
            style={{ animation: "caret-blink 800ms infinite" }}
          />
        )}
      </div>

      {/* Action Bar & Source Pill */}
      <div className="mt-2.5 flex items-center justify-between border-t border-line/60 pt-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            title="Copy text"
            className="flex size-6 items-center justify-center rounded-[6px] text-ink-3 hover:bg-hover hover:text-ink transition-colors cursor-pointer"
          >
            {copied ? <Check className="size-3 text-green" /> : <Copy className="size-3" />}
          </button>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              title="Regenerate"
              className="flex size-6 items-center justify-center rounded-[6px] text-ink-3 hover:bg-hover hover:text-ink transition-colors cursor-pointer"
            >
              <RefreshCw className="size-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setLiked(liked === true ? null : true)}
            title="Good response"
            className={`flex size-6 items-center justify-center rounded-[6px] transition-colors cursor-pointer ${
              liked === true ? "text-accent bg-accent-tint" : "text-ink-3 hover:bg-hover hover:text-ink"
            }`}
          >
            <ThumbsUp className="size-3" />
          </button>
          <button
            type="button"
            onClick={() => setLiked(liked === false ? null : false)}
            title="Poor response"
            className={`flex size-6 items-center justify-center rounded-[6px] transition-colors cursor-pointer ${
              liked === false ? "text-red bg-red-tint" : "text-ink-3 hover:bg-hover hover:text-ink"
            }`}
          >
            <ThumbsDown className="size-3" />
          </button>
        </div>

        {sources.length > 0 && (
          <div className="flex items-center gap-1.5 rounded-full bg-field px-2 py-0.5 text-[11px] font-medium text-ink-2 shadow-hairline">
            <Globe className="size-3 text-ink-3" />
            <span>
              {sources.length} {sources.length === 1 ? "source" : "sources"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
