import { useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";

export interface ApprovalQuestion {
  id: string;
  title: string;
  options: { id: string; label: string }[];
  allowCustom?: boolean;
}

export function ApprovalCard({
  questions,
  onComplete,
  onDismiss,
}: {
  questions: ApprovalQuestion[];
  onComplete?: (answers: Record<string, string>) => void;
  onDismiss?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [customText, setCustomText] = useState("");

  const currentQ = questions[index];
  if (!currentQ) return null;

  const currentSelected = answers[currentQ.id] || "";

  const qId = currentQ.id;
  function handleSelect(val: string) {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  }

  function handleNext() {
    if (index < questions.length - 1) {
      setIndex(index + 1);
      setCustomText("");
    } else {
      onComplete?.(answers);
    }
  }

  function handlePrev() {
    if (index > 0) {
      setIndex(index - 1);
      setCustomText("");
    }
  }

  return (
    <div className="relative overflow-hidden rounded-card bg-surface p-4 shadow-card text-ink animate-fade-up border border-line">
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="absolute right-3 top-3 text-ink-3 hover:text-ink transition-colors cursor-pointer"
        >
          <X className="size-3.5" />
        </button>
      )}

      {/* Question Title */}
      <div className="pr-6 text-[13.5px] font-semibold text-ink">
        {currentQ.title}
      </div>

      {/* Options List */}
      <div className="mt-3 flex flex-col gap-1">
        {currentQ.options.map((opt) => {
          const isSelected = currentSelected === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelect(opt.id)}
              className={`flex items-center gap-2 rounded-control px-2.5 py-1.5 text-left text-[12.5px] transition-colors cursor-pointer ${
                isSelected
                  ? "bg-hover text-ink font-medium"
                  : "text-ink-2 hover:bg-hover/60 hover:text-ink"
              }`}
            >
              <span
                className={`flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                  isSelected
                    ? "border-accent bg-accent text-white"
                    : "border-line-strong bg-canvas"
                }`}
              >
                {isSelected && <span className="size-1.5 rounded-full bg-white" />}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}

        {currentQ.allowCustom !== false && (
          <label className="flex items-center gap-2 rounded-control px-2.5 py-1 bg-field/40 text-[12.5px] focus-within:bg-surface focus-within:ring-1 focus-within:ring-accent">
            <span className="size-4 shrink-0 rounded-full border border-line-strong bg-canvas" />
            <input
              type="text"
              placeholder="Something else…"
              value={customText}
              onChange={(e) => {
                setCustomText(e.target.value);
                handleSelect(e.target.value);
              }}
              className="min-w-0 flex-1 bg-transparent py-0.5 text-ink outline-none placeholder:text-ink-3"
            />
          </label>
        )}
      </div>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
        {/* Pagination arrows */}
        <div className="flex items-center gap-1.5 text-ink-3">
          <button
            type="button"
            disabled={index === 0}
            onClick={handlePrev}
            className="flex size-5 items-center justify-center rounded-[5px] transition-colors hover:text-ink disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronUp className="size-3.5" />
          </button>
          <span className="font-mono text-[11.5px] tabular-nums text-ink-3">
            {index + 1} / {questions.length}
          </span>
          <button
            type="button"
            disabled={index === questions.length - 1}
            onClick={handleNext}
            className="flex size-5 items-center justify-center rounded-[5px] transition-colors hover:text-ink disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronDown className="size-3.5" />
          </button>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleNext}
            className="h-7 rounded-full bg-hover-2 px-3 text-[12px] font-medium text-ink hover:bg-line-strong transition-colors cursor-pointer"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={!currentSelected}
            className="h-7 rounded-full bg-accent px-3 text-[12px] font-medium text-white shadow-btn transition-colors hover:bg-accent-ink disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {index === questions.length - 1 ? "Complete" : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
