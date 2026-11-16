import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { riskLabel } from "@/lib/dpia";
import type { VersionSnapshot } from "@/lib/versions.functions";

/**
 * Server function to fetch the complete snapshot of an assessment from the register
 * for side-by-side duplicate comparison and diff inspection.
 */
export const getAssessmentComparisonSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string }) => input)
  .handler(async ({ data, context }) => {
    const { assessmentId } = data;

    // 1. Fetch the assessment record
    const { data: assessment, error: aErr } = await context.supabase
      .from("assessments")
      .select("*")
      .eq("id", assessmentId)
      .single();
    if (aErr || !assessment) throw new Error("Assessment not found");

    // 2. Fetch live answers, controls, and risks
    const [{ data: answers }, { data: controls }, { data: risks }] = await Promise.all([
      context.supabase.from("assessment_answers").select("*").eq("assessment_id", assessmentId),
      context.supabase.from("assessment_controls").select("*").eq("assessment_id", assessmentId),
      context.supabase.from("assessment_risks").select("*").eq("assessment_id", assessmentId),
    ]);

    // 3. Fetch latest version record if exists
    const { data: latestVersion } = await context.supabase
      .from("assessment_versions")
      .select("id, version_number, label, note, created_at")
      .eq("assessment_id", assessmentId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const snapshot: VersionSnapshot = {
      assessment: {
        reference: assessment.reference,
        title: assessment.title,
        team: assessment.team,
        status: assessment.status,
        purpose: assessment.purpose ?? "",
        description: assessment.description ?? "",
        data_subjects: assessment.data_subjects ?? "",
        legal_basis: assessment.legal_basis ?? "",
        data_categories: assessment.data_categories ?? [],
        risk_score: assessment.risk_score ?? 0,
      },
      answers: (answers ?? []).map((a) => ({
        question_id: a.question_id,
        answer: a.answer,
        notes: a.notes ?? "",
      })),
      controls: (controls ?? []).map((c) => ({
        control_id: c.control_id,
        observation: c.observation ?? "",
        risk: c.risk ?? "",
        mitigation: c.mitigation ?? "",
        conclusion: c.conclusion ?? "Not applicable",
      })),
      risks: (risks ?? []).map((r) => ({
        title: r.title,
        description: r.description ?? "",
        likelihood: r.likelihood,
        severity: r.severity,
        mitigation: r.mitigation ?? "",
        residual_likelihood: r.residual_likelihood,
        residual_severity: r.residual_severity,
      })),
      score: assessment.risk_score,
      risk_level: riskLabel(assessment.risk_score),
      status: assessment.status,
    };

    return {
      assessment,
      snapshot,
      versionNumber: latestVersion?.version_number ?? "v1.0",
      versionLabel: latestVersion?.label ?? "Live Baseline",
      hasVersions: Boolean(latestVersion),
    };
  });

/**
 * Server function to append a newly completed scan draft as a new version checkpoint
 * on an existing assessment in the register (e.g. updating v1.0 -> v2.0 with the scan diff).
 */
export const appendVersionFromDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      existingAssessmentId: string;
      label?: string;
      note?: string;
      riskScore: number;
      answers: Record<string, { answer: string; notes?: string }>;
      risks: Array<{
        title: string;
        description: string;
        likelihood: number;
        severity: number;
        mitigation: string;
        residual_likelihood: number;
        residual_severity: number;
      }>;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { existingAssessmentId, label, note, riskScore, answers, risks } = data;

    // 1. Fetch existing assessment
    const { data: assessment, error: aErr } = await context.supabase
      .from("assessments")
      .select("*")
      .eq("id", existingAssessmentId)
      .single();
    if (aErr || !assessment) throw new Error("Existing assessment not found");

    // 2. Fetch version count to calculate next version tag
    const { data: versions } = await context.supabase
      .from("assessment_versions")
      .select("version_number")
      .eq("assessment_id", existingAssessmentId)
      .order("created_at", { ascending: false });

    let nextVersionNumber = "v2.0";
    if (versions && versions.length > 0) {
      const latest = versions[0]?.version_number ?? "v1.0";
      const match = latest.match(/v?(\d+)\.(\d+)/);
      if (match && match[1]) {
        const major = parseInt(match[1], 10);
        nextVersionNumber = `v${major + 1}.0`;
      } else {
        nextVersionNumber = `v${versions.length + 1}.0`;
      }
    }

    const versionSnapshot: VersionSnapshot = {
      assessment: {
        reference: assessment.reference,
        title: assessment.title,
        team: assessment.team,
        status: assessment.status,
        purpose: assessment.purpose ?? "",
        description: assessment.description ?? "",
        data_subjects: assessment.data_subjects ?? "",
        legal_basis: assessment.legal_basis ?? "",
        data_categories: assessment.data_categories ?? [],
        risk_score: riskScore,
      },
      answers: Object.entries(answers).map(([qId, val]) => ({
        question_id: qId,
        answer: val.answer,
        notes: val.notes ?? "",
      })),
      controls: [],
      risks: risks.map((r) => ({
        title: r.title,
        description: r.description,
        likelihood: r.likelihood,
        severity: r.severity,
        mitigation: r.mitigation,
        residual_likelihood: r.residual_likelihood,
        residual_severity: r.residual_severity,
      })),
      score: riskScore,
      risk_level: riskLabel(riskScore),
      status: assessment.status,
    };

    // 3. Insert new version record
    const { data: createdVersion, error: vErr } = await context.supabase
      .from("assessment_versions")
      .insert({
        assessment_id: existingAssessmentId,
        owner_id: context.userId,
        version_number: nextVersionNumber,
        label: label || `Re-scan Checkpoint (${nextVersionNumber})`,
        note: note || "Automated re-scan diff appended as new audit version",
        snapshot: JSON.parse(JSON.stringify(versionSnapshot)),
      })
      .select()
      .single();

    if (vErr) throw new Error(vErr.message);

    // 4. Update the assessment risk score and timestamp
    await context.supabase
      .from("assessments")
      .update({
        risk_score: riskScore,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingAssessmentId);

    // 5. Update assessment answers with new findings
    for (const [qId, val] of Object.entries(answers)) {
      await context.supabase
        .from("assessment_answers")
        .upsert(
          {
            assessment_id: existingAssessmentId,
            question_id: qId,
            answer: val.answer,
            notes: val.notes ?? "",
          },
          { onConflict: "assessment_id,question_id" },
        );
    }

    // 6. Log activity
    await context.supabase.from("activity_log").insert({
      assessment_id: existingAssessmentId,
      owner_id: context.userId,
      action: `Appended version ${nextVersionNumber}`,
      detail: label || "Automated scan diff appended",
    });

    return {
      version: createdVersion,
      versionNumber: nextVersionNumber,
      assessmentId: existingAssessmentId,
    };
  });
