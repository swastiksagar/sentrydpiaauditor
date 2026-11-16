import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Question } from "@/lib/dpia";

export interface QuestionnaireTemplateRecord {
  id: string;
  owner_id: string | null;
  title: string;
  description: string | null;
  is_default: boolean;
  questions: Question[];
  created_at: string;
}

export const getQuestionnaireTemplates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("questionnaire_templates")
      .select("*")
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    const dbRows = (data ?? []) as unknown as QuestionnaireTemplateRecord[];

    const { PRESET_DPIA_TEMPLATES } = await import("./preset-templates");
    const dbPresetIds = new Set(dbRows.map((r) => r.id));

    // Combine preset templates (that aren't already overridden in DB) with user templates
    const presetsToAdd = (PRESET_DPIA_TEMPLATES as unknown as QuestionnaireTemplateRecord[]).filter(
      (p) => !dbPresetIds.has(p.id),
    );

    return [...presetsToAdd, ...dbRows];
  });

export const saveQuestionnaireTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      id?: string | undefined;
      title: string;
      description?: string | undefined;
      questions: Question[];
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const payload = {
      title: data.title.trim(),
      description: data.description?.trim() || null,
      questions: JSON.parse(JSON.stringify(data.questions)),
      owner_id: context.userId,
    };

    if (data.id) {
      // Ensure only user's own template can be updated
      const { data: updated, error } = await context.supabase
        .from("questionnaire_templates")
        .update(payload)
        .eq("id", data.id)
        .eq("owner_id", context.userId)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return updated as unknown as QuestionnaireTemplateRecord;
    } else {
      const { data: created, error } = await context.supabase
        .from("questionnaire_templates")
        .insert(payload)
        .select()
        .single();

      if (error) throw new Error(error.message);
      return created as unknown as QuestionnaireTemplateRecord;
    }
  });

export const deleteQuestionnaireTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { templateId: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("questionnaire_templates")
      .delete()
      .eq("id", data.templateId)
      .eq("owner_id", context.userId);

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const duplicateQuestionnaireTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { templateId: string; newTitle?: string }) => input)
  .handler(async ({ data, context }) => {
    const { PRESET_DPIA_TEMPLATES } = await import("./preset-templates");
    let source: any = PRESET_DPIA_TEMPLATES.find((p) => p.id === data.templateId);

    if (!source) {
      const { data: dbSource, error: sErr } = await context.supabase
        .from("questionnaire_templates")
        .select("*")
        .eq("id", data.templateId)
        .single();

      if (sErr || !dbSource) throw new Error("Template not found");
      source = dbSource;
    }

    const newTitle = data.newTitle || `${source.title} (Customized Copy)`;
    const { data: cloned, error } = await context.supabase
      .from("questionnaire_templates")
      .insert({
        owner_id: context.userId,
        title: newTitle,
        description: source.description,
        is_default: false,
        questions: source.questions,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return cloned as unknown as QuestionnaireTemplateRecord;
  });
