import { useState, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  Trash2,
  ChevronRight,
  Sparkles,
  Sliders,
  HelpCircle,
  Shield,
  Layers,
  Search,
  Globe,
  ArrowRight,
  Filter,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getQuestionnaireTemplates,
  saveQuestionnaireTemplate,
  deleteQuestionnaireTemplate,
  duplicateQuestionnaireTemplate,
  type QuestionnaireTemplateRecord,
} from "@/lib/templates.functions";
import type { Question } from "@/lib/dpia";

export function TemplateManager() {
  const queryClient = useQueryClient();
  const getTemplates = useServerFn(getQuestionnaireTemplates);
  const saveTemplate = useServerFn(saveQuestionnaireTemplate);
  const deleteTemplate = useServerFn(deleteQuestionnaireTemplate);
  const duplicateTemplate = useServerFn(duplicateQuestionnaireTemplate);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Edit / Create Form state
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editQuestions, setEditQuestions] = useState<Question[]>([]);

  const templatesQuery = useQuery({
    queryKey: ["questionnaire-templates"],
    queryFn: async () => {
      return await getTemplates();
    },
  });

  const templates = templatesQuery.data ?? [];

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const t of templates) {
      const cat = (t as any).category;
      if (cat) set.add(cat);
    }
    return ["all", ...Array.from(set), "Custom"];
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        tpl.title.toLowerCase().includes(q) ||
        (tpl.description ?? "").toLowerCase().includes(q) ||
        ((tpl as any).jurisdiction ?? "").toLowerCase().includes(q);

      const cat = (tpl as any).category || (tpl.owner_id ? "Custom" : "General & Regulatory");
      const matchCat =
        categoryFilter === "all" ||
        (categoryFilter === "Custom" && Boolean(tpl.owner_id)) ||
        cat.toLowerCase() === categoryFilter.toLowerCase();

      return matchSearch && matchCat;
    });
  }, [templates, searchQuery, categoryFilter]);

  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId) ??
    filteredTemplates[0] ??
    templates[0] ??
    null;

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!editTitle.trim()) throw new Error("Template title is required");
      if (editQuestions.length === 0) throw new Error("At least one question is required");
      return await saveTemplate({
        data: {
          id: editId,
          title: editTitle.trim(),
          description: editDescription.trim(),
          questions: editQuestions,
        },
      });
    },
    onSuccess: (saved) => {
      toast.success("Questionnaire template saved");
      setIsEditing(false);
      setSelectedTemplateId(saved.id);
      queryClient.invalidateQueries({ queryKey: ["questionnaire-templates"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const duplicateMutation = useMutation({
    mutationFn: async (templateId: string) => {
      return await duplicateTemplate({ data: { templateId } });
    },
    onSuccess: (cloned) => {
      toast.success(`Duplicated as "${cloned.title}"`);
      setSelectedTemplateId(cloned.id);
      queryClient.invalidateQueries({ queryKey: ["questionnaire-templates"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (templateId: string) => {
      return await deleteTemplate({ data: { templateId } });
    },
    onSuccess: () => {
      toast.success("Custom template deleted");
      setSelectedTemplateId(null);
      queryClient.invalidateQueries({ queryKey: ["questionnaire-templates"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function startCreateNew() {
    setEditId(undefined);
    setEditTitle("Custom Privacy Assessment");
    setEditDescription("Tailored evaluation questions for internal infrastructure.");
    setEditQuestions([
      {
        id: "c1",
        section: "System Architecture",
        prompt: "What categories of personal data are stored in this database?",
        type: "text",
      },
      {
        id: "c2",
        section: "System Architecture",
        prompt: "Is access restricted by multi-factor authentication (MFA)?",
        type: "yesno",
        weight: 2,
      },
      {
        id: "c3",
        section: "Data Governance",
        prompt: "Is an automatic 30-day retention purge scheduled?",
        type: "yesno",
        weight: 1,
      },
    ]);
    setIsEditing(true);
  }

  function startEdit(template: QuestionnaireTemplateRecord) {
    setEditId(template.id);
    setEditTitle(template.title);
    setEditDescription(template.description ?? "");
    setEditQuestions([...template.questions]);
    setIsEditing(true);
  }

  function addQuestionToDraft() {
    const nextNum = editQuestions.length + 1;
    setEditQuestions([
      ...editQuestions,
      {
        id: `q_${Date.now().toString().slice(-4)}`,
        section: editQuestions[editQuestions.length - 1]?.section || "General Assessment",
        prompt: `New question item #${nextNum}`,
        type: "yesno",
        weight: 1,
      },
    ]);
  }

  function removeQuestionFromDraft(index: number) {
    setEditQuestions(editQuestions.filter((_, i) => i !== index));
  }

  function updateQuestion(index: number, patch: Partial<Question>) {
    setEditQuestions(editQuestions.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-card border border-line bg-surface p-5 sm:p-6 shadow-card">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Standard Library</div>
          <h2 className="text-sm sm:text-base font-semibold text-ink flex items-center gap-2 mt-0.5">
            <Layers className="size-4 text-accent" />
            Global DPIA Frameworks & Preset Templates
          </h2>
          <p className="text-xs text-ink-2 mt-0.5">
            12 authoritative regulatory templates sourced from international data protection authorities (UK ICO, CNIL, EU AI Act, India DPDP, CCPA, ISO 27701, HIPAA) and custom questionnaires.
          </p>
        </div>

        {!isEditing && (
          <Button size="sm" onClick={startCreateNew} className="shadow-btn inline-flex items-center gap-2 shrink-0">
            <Plus className="size-3.5" />
            New Custom Template
          </Button>
        )}
      </div>

      {isEditing ? (
        /* Edit Template Mode */
        <div className="rounded-card border border-accent/40 bg-surface p-5 sm:p-6 space-y-4 shadow-card">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-ink flex items-center gap-2">
              <Sparkles className="size-3.5 text-accent" />
              {editId ? `Edit Template: ${editTitle}` : "Create New Custom Template"}
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(false)}
            >
              <X className="size-3.5 mr-1" />
              Cancel
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Template Title *</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="mt-1 w-full rounded-control border border-line bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-ink-3 outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent/20 shadow-hairline"
              />
            </div>
            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Description</label>
              <input
                type="text"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="mt-1 w-full rounded-control border border-line bg-canvas px-3 py-1.5 text-xs text-ink placeholder:text-ink-3 outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent/20 shadow-hairline"
              />
            </div>
          </div>

          {/* Question Items Editor */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
                Questions ({editQuestions.length})
              </span>
              <Button size="sm" variant="outline" onClick={addQuestionToDraft} className="shadow-btn inline-flex items-center gap-1.5">
                <Plus className="size-3" />
                Add Question
              </Button>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {editQuestions.map((q, idx) => (
                <div
                  key={idx}
                  className="rounded-control border border-line bg-canvas/40 p-3 text-xs space-y-2 shadow-hairline"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-semibold text-ink-3">#{idx + 1}</span>
                    <input
                      type="text"
                      placeholder="Section name (e.g. Data Scope, Security)"
                      value={q.section}
                      onChange={(e) => updateQuestion(idx, { section: e.target.value })}
                      className="w-44 rounded-control border border-field bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent/20"
                    />
                    <select
                      value={q.type}
                      onChange={(e) =>
                        updateQuestion(idx, { type: e.target.value as "yesno" | "text" })
                      }
                      className="rounded-control border border-field bg-surface px-2.5 py-1 text-[11px] font-medium text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent/20 cursor-pointer"
                    >
                      <option value="yesno">Yes / No</option>
                      <option value="text">Free Text</option>
                    </select>

                    {q.type === "yesno" && (
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-ink-3">
                        <span>Weight:</span>
                        <input
                          type="number"
                          min={0}
                          max={5}
                          value={q.weight ?? 0}
                          onChange={(e) =>
                            updateQuestion(idx, { weight: parseInt(e.target.value, 10) || 0 })
                          }
                          className="w-10 rounded-control border border-field bg-surface px-1 py-0.5 text-center font-bold text-ink"
                        />
                      </div>
                    )}

                    <div className="flex-1" />
                    <button
                      type="button"
                      onClick={() => removeQuestionFromDraft(idx)}
                      className="inline-flex size-6 items-center justify-center rounded-control border border-transparent text-ink-3 hover:border-red/30 hover:bg-red-tint/20 hover:text-red transition-all cursor-pointer shadow-hairline"
                      title="Remove question"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>

                  <input
                    type="text"
                    placeholder="Question prompt statement…"
                    value={q.prompt}
                    onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                    className="w-full rounded-control border border-line bg-surface px-3 py-1.5 text-xs text-ink outline-none focus:border-accent"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button variant="outline" size="sm" onClick={() => setIsEditing(false)} className="shadow-btn">
              <X className="size-3.5 mr-1" />
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={saveMutation.isPending || !editTitle.trim()}
              onClick={() => saveMutation.mutate()}
              className="shadow-btn"
            >
              <Check className="size-3.5 mr-1" />
              {saveMutation.isPending ? "Saving…" : "Save Template"}
            </Button>
          </div>
        </div>
      ) : (
        /* List & Inspect Mode */
        <div className="space-y-4">
          {/* Filters & Search */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-ink-3" />
                <input
                  type="text"
                  placeholder="Search templates by keyword, country, or law…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 w-72 sm:w-80 rounded-control border border-line bg-canvas pl-8 pr-3 text-xs text-ink placeholder:text-ink-3 outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline"
                />
              </div>

              <span className="font-mono text-[11px] text-ink-3">
                {filteredTemplates.length} template{filteredTemplates.length === 1 ? "" : "s"} found
              </span>
            </div>

            {/* Category Filter Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => {
                const active = categoryFilter.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`inline-flex items-center rounded-chip px-2.5 py-1 text-[11px] font-medium transition-all capitalize cursor-pointer shadow-hairline ${
                      active
                        ? "border border-accent/40 bg-accent-tint text-accent font-semibold shadow-btn"
                        : "border border-line bg-surface text-ink-3 hover:text-ink hover:bg-hover hover:border-line-strong"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Templates list */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
                <span>Available Templates ({filteredTemplates.length})</span>
                {templatesQuery.isLoading && <span>Loading…</span>}
              </div>

              <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
                {filteredTemplates.length === 0 ? (
                  <div className="rounded-card border border-dashed border-line bg-surface p-6 text-center text-xs text-ink-3">
                    No templates match your search criteria.
                  </div>
                ) : (
                  filteredTemplates.map((tpl) => {
                    const isSelected = selectedTemplate?.id === tpl.id;
                    const isGlobal = !tpl.owner_id;
                    const jurisdiction = (tpl as any).jurisdiction;
                    const category = (tpl as any).category;

                    return (
                      <div
                        key={tpl.id}
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className={`cursor-pointer rounded-control border p-3.5 transition-all shadow-hairline ${
                          isSelected
                            ? "border-accent bg-accent-tint/15 shadow-btn"
                            : "border-line bg-surface hover:border-line-strong hover:bg-hover/50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                            <FileText className="size-3 text-accent shrink-0" />
                            {tpl.title}
                          </span>
                          {isGlobal ? (
                            <span className="rounded-chip bg-accent-tint text-accent border border-accent/20 px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase shrink-0">
                              Preset
                            </span>
                          ) : (
                            <span className="rounded-chip bg-field px-1.5 py-0.5 text-[9px] font-mono font-bold text-ink-3 uppercase border border-line shrink-0">
                              Custom
                            </span>
                          )}
                        </div>

                        {tpl.description && (
                          <p className="mt-1 text-[11px] text-ink-2 line-clamp-2">
                            {tpl.description}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-ink-3 pt-2 border-t border-line/60">
                          {jurisdiction && (
                            <span className="rounded-chip bg-canvas px-1.5 py-0.5 border border-line font-medium flex items-center gap-1">
                              <Globe className="size-2 text-accent" />
                              {jurisdiction}
                            </span>
                          )}
                          {category && (
                            <span className="rounded-chip bg-canvas px-1.5 py-0.5 border border-line font-medium">
                              {category}
                            </span>
                          )}
                          <span className="font-semibold text-ink">
                            {tpl.questions.length} questions
                          </span>
                          {tpl.is_default && (
                            <span className="text-green font-semibold ml-auto">
                              Default
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Template Details & Questions Inspector */}
            <div className="lg:col-span-7">
              {selectedTemplate ? (
                <div className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4 shadow-card">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-line">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        {!selectedTemplate.owner_id ? (
                          <span className="rounded-chip bg-accent-tint text-accent border border-line px-2 py-0.5 text-[9.5px] font-mono font-bold">
                            Global Regulatory Standard
                          </span>
                        ) : (
                          <span className="rounded-chip bg-field text-ink-3 border border-line px-2 py-0.5 text-[9.5px] font-mono font-bold">
                            Custom Workspace Template
                          </span>
                        )}
                        {(selectedTemplate as any).jurisdiction && (
                          <span className="rounded-chip bg-canvas text-ink-3 px-2 py-0.5 text-[9.5px] font-mono font-medium flex items-center gap-1 border border-line">
                            <Globe className="size-2.5 text-accent" />
                            {(selectedTemplate as any).jurisdiction}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-ink">
                        {selectedTemplate.title}
                      </h3>
                      <p className="text-xs text-ink-2 mt-0.5">
                        {selectedTemplate.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button asChild size="sm" className="shadow-btn gap-1.5 font-medium">
                        <Link to="/generate">
                          <Sparkles className="size-3.5 text-white" />
                          <span>Use in DPIA</span>
                        </Link>
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        className="shadow-btn gap-1.5"
                        onClick={() => duplicateMutation.mutate(selectedTemplate.id)}
                        disabled={duplicateMutation.isPending}
                      >
                        <Copy className="size-3.5" />
                        <span>Customize</span>
                      </Button>

                      {selectedTemplate.owner_id && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            className="shadow-btn gap-1.5"
                            onClick={() => startEdit(selectedTemplate)}
                          >
                            <FileText className="size-3.5 mr-1" />
                            <span>Edit</span>
                          </Button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Delete custom template "${selectedTemplate.title}"?`)) {
                                deleteMutation.mutate(selectedTemplate.id);
                              }
                            }}
                            className="flex size-8 items-center justify-center rounded-control border border-line bg-surface text-ink-3 hover:border-red/40 hover:bg-red-tint/20 hover:text-red transition-all shadow-hairline cursor-pointer"
                            title="Delete custom template"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Question List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[10px] font-mono text-ink-3 font-semibold uppercase tracking-wider">
                      <span>Template Questions ({selectedTemplate.questions.length})</span>
                      <span>Sections: {new Set(selectedTemplate.questions.map((q) => q.section)).size}</span>
                    </div>

                    <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                      {selectedTemplate.questions.map((q, idx) => (
                        <div
                          key={idx}
                          className="rounded-control border border-line bg-canvas/40 p-3 text-xs space-y-1.5 shadow-hairline"
                        >
                          <div className="flex items-center justify-between text-ink-3">
                            <span className="text-[10px] font-mono font-semibold text-accent uppercase tracking-wider">
                              {q.section}
                            </span>
                            <span className="text-[10px] uppercase font-mono font-medium">
                              Type: {q.type === "yesno" ? "Yes / No" : "Free Text"}
                              {q.weight ? ` (+${q.weight} Risk)` : ""}
                            </span>
                          </div>
                          <div className="font-medium text-ink leading-relaxed">{q.prompt}</div>
                          {q.help && (
                            <div className="text-[11px] text-ink-3 italic bg-canvas p-2 rounded-control border border-line font-mono">
                              Guidance: {q.help}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-card border border-dashed border-line bg-surface p-10 text-center text-xs text-ink-3 shadow-card">
                  Select a template to view details and questions.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
