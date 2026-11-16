import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { RegulationId } from "@/lib/frameworks";
import type { ComplianceEvaluationContext } from "@/lib/compliance-intelligence";

export interface RescanResult {
  ok: boolean;
  targetUrl: string;
  pagesScanned: number;
  questionsUpdated: number;
  controlsUpdated: number;
  complianceUpdated: number;
  vendorsUpdated: number;
  durationMs: number;
}

export const rescanAndResynthesizeAssessment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      assessmentId: string;
      targetUrl?: string;
      depth?: number;
      thorough?: boolean;
    }) => ({
      assessmentId: String(input.assessmentId),
      targetUrl: input.targetUrl ? String(input.targetUrl).trim() : undefined,
      depth: input.depth ? Math.min(Math.max(Number(input.depth), 1), 100) : 30,
      thorough: Boolean(input.thorough),
    }),
  )
  .handler(async ({ data, context }): Promise<RescanResult> => {
    const startTime = Date.now();
    const supabase = context.supabase;
    const userId = context.userId;

    // 1. Fetch current assessment
    const { data: assessment, error: fetchErr } = await supabase
      .from("assessments")
      .select("*")
      .eq("id", data.assessmentId)
      .single();

    if (fetchErr || !assessment) {
      throw new Error(`Assessment not found: ${fetchErr?.message || ""}`);
    }

    // 2. Determine target URL
    let target = data.targetUrl;
    if (!target) {
      const { data: docs } = await supabase
        .from("documents")
        .select("source_url")
        .eq("assessment_id", data.assessmentId)
        .not("source_url", "is", null)
        .limit(1);

      if (docs && docs[0]?.source_url) {
        target = docs[0].source_url;
      }
    }

    if (!target) {
      const match = `${assessment.description ?? ""} ${assessment.purpose ?? ""} ${assessment.title}`.match(
        /https?:\/\/[^\s"'<>]+/i,
      );
      if (match) target = match[0];
    }

    if (!target) {
      if (/\.[a-z]{2,}/i.test(assessment.title)) {
        target = assessment.title.trim();
      } else {
        throw new Error("Please specify a target website URL to scan.");
      }
    }

    const { normalizeUrl, crawlSiteCore } = await import("@/lib/dpia-engine.server");
    const normalized = normalizeUrl(target, data.depth);

    // 3. Re-scan the website
    const crawlResult = await crawlSiteCore({
      url: normalized.url,
      depth: normalized.depth,
      thorough: data.thorough,
    });

    // 4. Update / upsert newly crawled pages in documents table
    const pageRecords = crawlResult.pages.slice(0, 50).map((p) => ({
      assessment_id: data.assessmentId,
      owner_id: userId,
      file_name: p.title || p.url,
      size_bytes: p.chars || 1024,
      mime_type: "text/html",
      source_url: p.url,
    }));

    if (pageRecords.length > 0) {
      await supabase.from("documents").insert(pageRecords).select();
    }

    // 5. Combine technical evidence from crawl
    const combinedSource = [
      `# ${assessment.title}`,
      `URL: ${normalized.url}`,
      crawlResult.text,
      ...crawlResult.pages.map((p) => `## ${p.title}\nURL: ${p.url}\n${p.note || ""}`),
    ].join("\n\n");

    const { parseTechnicalEvidence, extractPrecisionDpia, extractPrecisionControls } = await import(
      "@/lib/dpia-precision-engine"
    );
    const ev = parseTechnicalEvidence(combinedSource, normalized.url);

    // 6. Update Vendors (assessment_vendors)
    const { parseCrawlVendors } = await import("@/lib/vendor-catalog");
    const detectedVendors = parseCrawlVendors({
      hosts: ev.thirdPartyHosts.map((h) => h.host),
      cookies: ev.cookies.map((c) => ({ name: c.name })),
      primaryDomain: normalized.url,
      loadedPreConsentDefault: true,
    });

    if (detectedVendors.length > 0) {
      const vendorRows = detectedVendors.map((v) => ({
        assessment_id: data.assessmentId,
        owner_id: userId,
        name: v.name,
        domain: v.domain,
        category: v.category,
        cookies: (v.cookies ?? []) as any,
        country: v.country || "US",
        loaded_pre_consent: v.loaded_pre_consent ?? true,
        us_transfer_risk: Boolean(v.us_transfer_risk),
        notes: v.notes || null,
      }));

      await supabase.from("assessment_vendors").delete().eq("assessment_id", data.assessmentId);
      await supabase.from("assessment_vendors").insert(vendorRows);
    }

    // 7. Re-synthesize and update Questionnaire Answers (assessment_answers)
    const { isDpdpAssessment } = await import("@/lib/frameworks");
    const { PRESET_DPIA_TEMPLATES } = await import("@/lib/preset-templates");
    const { QUESTIONS } = await import("@/lib/dpia");

    const isDpdp = isDpdpAssessment(assessment);
    const dpdpTpl = PRESET_DPIA_TEMPLATES.find((t) => t.id === "tpl-dpdpa-india-2023");
    const questionsToUse = isDpdp && dpdpTpl?.questions?.length ? dpdpTpl.questions : QUESTIONS;

    const precisionDraft = extractPrecisionDpia(combinedSource, assessment.title, questionsToUse);

    const answerUpdates = Object.entries(precisionDraft.answers).map(([question_id, val]) => ({
      assessment_id: data.assessmentId,
      owner_id: userId,
      question_id,
      answer: typeof val === "string" ? val : val.answer,
      notes: typeof val === "string" ? "" : (val.notes || ""),
      updated_at: new Date().toISOString(),
    }));

    if (answerUpdates.length > 0) {
      await supabase
        .from("assessment_answers")
        .upsert(answerUpdates, { onConflict: "assessment_id,question_id" });
    }

    // 8. Re-synthesize and update 93 Controls (assessment_controls)
    const precisionControls = extractPrecisionControls(combinedSource, assessment.title);
    const controlUpdates = precisionControls.map((c) => ({
      assessment_id: data.assessmentId,
      owner_id: userId,
      control_id: c.control_id,
      observation: c.observation,
      risk: c.risk,
      mitigation: c.mitigation,
      conclusion: c.conclusion,
      updated_at: new Date().toISOString(),
    }));

    if (controlUpdates.length > 0) {
      await supabase
        .from("assessment_controls")
        .upsert(controlUpdates, { onConflict: "assessment_id,control_id" });
    }

    // 9. Re-synthesize and update Compliance across ALL enabled frameworks (assessment_compliance)
    const { detectWebsiteRegulations, evaluateAllFrameworks } = await import(
      "@/lib/compliance-intelligence"
    );
    const detection = detectWebsiteRegulations({
      url: normalized.url,
      title: assessment.title,
      description: assessment.description ?? "",
      purpose: assessment.purpose ?? "",
      data_categories: Array.from(ev.detectedCategories),
      text: combinedSource,
    });

    const rawRegulations = Array.isArray(assessment.regulations) ? assessment.regulations : [];
    const activeRegulations = (rawRegulations.length > 0
      ? Array.from(new Set([...rawRegulations, ...detection.regulations]))
      : detection.regulations.length > 0
      ? detection.regulations
      : ["gdpr", "dpdpa"]) as RegulationId[];

    if (!Array.isArray(assessment.regulations) || assessment.regulations.length === 0) {
      await supabase
        .from("assessments")
        .update({ regulations: activeRegulations })
        .eq("id", data.assessmentId);
    }

    const evalContext: ComplianceEvaluationContext = {
      siteUrl: normalized.url,
      title: assessment.title,
      description: assessment.description,
      purpose: assessment.purpose,
      dataCategories: Array.from(ev.detectedCategories),
      vendors: detectedVendors,
      controls: precisionControls,
      answers: Object.fromEntries(
        Object.entries(precisionDraft.answers).map(([qid, val]) => [
          qid,
          typeof val === "string" ? val : val.answer,
        ]),
      ),
      extractedText: combinedSource,
      forms: ev.forms,
      cookies: ev.cookies,
      thirdPartyHosts: ev.thirdPartyHosts,
      hasHttps: ev.hasHttps,
      hasAuth: ev.hasAuth,
    };

    const complianceUpdates = evaluateAllFrameworks(
      activeRegulations,
      evalContext,
      data.assessmentId,
      userId,
    );

    if (complianceUpdates.length > 0) {
      await supabase
        .from("assessment_compliance")
        .upsert(complianceUpdates, { onConflict: "assessment_id,regulation,requirement_key" });
    }

    // 10. Update discovered risks
    if (precisionDraft.risks && precisionDraft.risks.length > 0) {
      const riskRows = precisionDraft.risks.slice(0, 10).map((r) => ({
        assessment_id: data.assessmentId,
        owner_id: userId,
        title: r.title,
        description: r.description,
        likelihood: r.likelihood,
        severity: r.severity,
        mitigation: r.mitigation,
        residual_likelihood: r.residual_likelihood,
        residual_severity: r.residual_severity,
      }));

      const { data: existingRisks } = await supabase
        .from("assessment_risks")
        .select("title")
        .eq("assessment_id", data.assessmentId);
      const existingTitles = new Set((existingRisks || []).map((er) => er.title.toLowerCase()));

      const newRisks = riskRows.filter((nr) => !existingTitles.has(nr.title.toLowerCase()));
      if (newRisks.length > 0) {
        await supabase.from("assessment_risks").insert(newRisks);
      }
    }

    // 11. Recalculate score and update assessment metadata
    const durationMs = Date.now() - startTime;
    await supabase
      .from("assessments")
      .update({
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.assessmentId);

    // 12. Dispatch activity log
    await supabase.from("activity_log").insert({
      assessment_id: data.assessmentId,
      owner_id: userId,
      action: "Re-scanned website and updated assessment",
      detail: `Scanned ${crawlResult.pages.length} page(s) from ${normalized.url} in ${(durationMs / 1000).toFixed(1)}s. Re-answered ${answerUpdates.length} questions, evaluated ${controlUpdates.length} controls and ${complianceUpdates.length} framework requirements.`,
    });

    return {
      ok: true,
      targetUrl: normalized.url,
      pagesScanned: crawlResult.pages.length,
      questionsUpdated: answerUpdates.length,
      controlsUpdated: controlUpdates.length,
      complianceUpdated: complianceUpdates.length,
      vendorsUpdated: detectedVendors.length,
      durationMs,
    };
  });
