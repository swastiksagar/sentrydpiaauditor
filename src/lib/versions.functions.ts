import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { riskLabel } from "@/lib/dpia";

export interface VersionSnapshot {
  assessment: {
    reference: string;
    title: string;
    team: string;
    status: string;
    purpose: string;
    description: string;
    data_subjects: string;
    legal_basis: string;
    data_categories: string[];
    risk_score: number;
  };
  answers: Array<{ question_id: string; answer: string; notes: string }>;
  controls: Array<{
    control_id: string;
    observation: string;
    risk: string;
    mitigation: string;
    conclusion: string;
  }>;
  risks: Array<{
    title: string;
    description: string;
    likelihood: number;
    severity: number;
    mitigation: string;
    residual_likelihood: number;
    residual_severity: number;
  }>;
  score: number;
  risk_level: string;
  status: string;
}

export function normalizeSnapshotAnswers(
  raw: unknown,
): Array<{ question_id: string; answer: string; notes: string }> {
  if (!raw) return [];
  let data = raw;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return [];
    }
  }
  if (Array.isArray(data)) {
    return data
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((item) => ({
        question_id: String(item["question_id"] ?? item["id"] ?? ""),
        answer: String(item["answer"] ?? ""),
        notes: String(item["notes"] ?? ""),
      }))
      .filter((item) => Boolean(item.question_id));
  }
  if (typeof data === "object" && data !== null) {
    return Object.entries(data).map(([question_id, val]) => {
      if (typeof val === "object" && val !== null) {
        const v = val as Record<string, unknown>;
        return {
          question_id,
          answer: String(v["answer"] ?? ""),
          notes: String(v["notes"] ?? ""),
        };
      }
      return {
        question_id,
        answer: String(val ?? ""),
        notes: "",
      };
    });
  }
  return [];
}

export function normalizeSnapshotRisks(raw: unknown): Array<{
  title: string;
  description: string;
  likelihood: number;
  severity: number;
  mitigation: string;
  residual_likelihood: number;
  residual_severity: number;
}> {
  if (!raw) return [];
  let data = raw;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return [];
    }
  }
  if (Array.isArray(data)) {
    return data
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((r) => ({
        title: String(r["title"] ?? "Untitled Risk"),
        description: String(r["description"] ?? ""),
        likelihood: typeof r["likelihood"] === "number" ? r["likelihood"] : 3,
        severity: typeof r["severity"] === "number" ? r["severity"] : 3,
        mitigation: String(r["mitigation"] ?? ""),
        residual_likelihood: typeof r["residual_likelihood"] === "number" ? r["residual_likelihood"] : 2,
        residual_severity: typeof r["residual_severity"] === "number" ? r["residual_severity"] : 2,
      }));
  }
  if (typeof data === "object" && data !== null) {
    return Object.values(data)
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((r) => ({
        title: String(r["title"] ?? "Untitled Risk"),
        description: String(r["description"] ?? ""),
        likelihood: typeof r["likelihood"] === "number" ? r["likelihood"] : 3,
        severity: typeof r["severity"] === "number" ? r["severity"] : 3,
        mitigation: String(r["mitigation"] ?? ""),
        residual_likelihood: typeof r["residual_likelihood"] === "number" ? r["residual_likelihood"] : 2,
        residual_severity: typeof r["residual_severity"] === "number" ? r["residual_severity"] : 2,
      }));
  }
  return [];
}

export function normalizeSnapshotControls(raw: unknown): Array<{
  control_id: string;
  observation: string;
  risk: string;
  mitigation: string;
  conclusion: string;
}> {
  if (!raw) return [];
  let data = raw;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return [];
    }
  }
  if (Array.isArray(data)) {
    return data
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((c) => ({
        control_id: String(c["control_id"] ?? c["id"] ?? ""),
        observation: String(c["observation"] ?? ""),
        risk: String(c["risk"] ?? ""),
        mitigation: String(c["mitigation"] ?? ""),
        conclusion: String(c["conclusion"] ?? "Not applicable"),
      }))
      .filter((c) => Boolean(c.control_id));
  }
  if (typeof data === "object" && data !== null) {
    return Object.entries(data).map(([control_id, val]) => {
      if (typeof val === "object" && val !== null) {
        const v = val as Record<string, unknown>;
        return {
          control_id,
          observation: String(v["observation"] ?? ""),
          risk: String(v["risk"] ?? ""),
          mitigation: String(v["mitigation"] ?? ""),
          conclusion: String(v["conclusion"] ?? "Not applicable"),
        };
      }
      return {
        control_id,
        observation: String(val ?? ""),
        risk: "",
        mitigation: "",
        conclusion: "Not applicable",
      };
    });
  }
  return [];
}

export const createAssessmentVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: { assessmentId: string; label?: string; note?: string; isApproved?: boolean }) => input,
  )
  .handler(async ({ data, context }) => {
    const { assessmentId, label, note, isApproved } = data;

    // Fetch assessment
    const { data: assessment, error: aErr } = await context.supabase
      .from("assessments")
      .select("*")
      .eq("id", assessmentId)
      .single();
    if (aErr || !assessment) throw new Error("Assessment not found");

    // Fetch answers, controls, risks
    const [{ data: answers }, { data: controls }, { data: risks }] = await Promise.all([
      context.supabase.from("assessment_answers").select("*").eq("assessment_id", assessmentId),
      context.supabase.from("assessment_controls").select("*").eq("assessment_id", assessmentId),
      context.supabase.from("assessment_risks").select("*").eq("assessment_id", assessmentId),
    ]);

    // Fetch existing versions to determine next version number
    const { data: existingVersions } = await context.supabase
      .from("assessment_versions")
      .select("version_number, created_at")
      .eq("assessment_id", assessmentId)
      .order("created_at", { ascending: false });

    let nextVersion = "v1.0";
    if (existingVersions && existingVersions.length > 0) {
      const latest = existingVersions[0]?.version_number ?? "v1.0";
      const match = latest.match(/v?(\d+)\.(\d+)/);
      if (match && match[1] && match[2]) {
        const major = parseInt(match[1], 10);
        const minor = parseInt(match[2], 10);
        if (isApproved) {
          nextVersion = `v${major + 1}.0`;
        } else {
          nextVersion = `v${major}.${minor + 1}`;
        }
      } else {
        nextVersion = `v${existingVersions.length + 1}.0`;
      }
    } else if (isApproved) {
      nextVersion = "v1.0";
    }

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
        notes: a.notes,
      })),
      controls: (controls ?? []).map((c) => ({
        control_id: c.control_id,
        observation: c.observation,
        risk: c.risk,
        mitigation: c.mitigation,
        conclusion: c.conclusion,
      })),
      risks: (risks ?? []).map((r) => ({
        title: r.title,
        description: r.description,
        likelihood: r.likelihood,
        severity: r.severity,
        mitigation: r.mitigation,
        residual_likelihood: r.residual_likelihood,
        residual_severity: r.residual_severity,
      })),
      score: assessment.risk_score,
      risk_level: riskLabel(assessment.risk_score),
      status: assessment.status,
    };

    const { data: created, error: vErr } = await context.supabase
      .from("assessment_versions")
      .insert({
        assessment_id: assessmentId,
        owner_id: context.userId,
        version_number: nextVersion,
        label:
          label || (isApproved ? `Approved Release ${nextVersion}` : `Snapshot ${nextVersion}`),
        note: note || (isApproved ? "Automated snapshot triggered on approval" : ""),
        snapshot: JSON.parse(JSON.stringify(snapshot)),
      })
      .select()
      .single();

    if (vErr) throw new Error(vErr.message);

    await context.supabase.from("activity_log").insert({
      assessment_id: assessmentId,
      owner_id: context.userId,
      action: `Created version ${nextVersion}`,
      detail: label || "",
    });

    return created;
  });

export const getAssessmentVersions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: versions, error } = await context.supabase
      .from("assessment_versions")
      .select("*")
      .eq("assessment_id", data.assessmentId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return versions ?? [];
  });

export const restoreAssessmentVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { versionId: string; mode: "rollback" | "fork" }) => input)
  .handler(async ({ data, context }) => {
    const { versionId, mode } = data;

    const { data: versionRow, error: vErr } = await context.supabase
      .from("assessment_versions")
      .select("*")
      .eq("id", versionId)
      .single();
    if (vErr || !versionRow) throw new Error("Version not found");

    const snapshot = versionRow.snapshot as unknown as VersionSnapshot;
    if (!snapshot || !snapshot.assessment) throw new Error("Invalid snapshot format");

    if (mode === "rollback") {
      const assessmentId = versionRow.assessment_id;

      // Update assessment details
      await context.supabase
        .from("assessments")
        .update({
          title: snapshot.assessment.title,
          team: snapshot.assessment.team,
          status: snapshot.status,
          purpose: snapshot.assessment.purpose,
          description: snapshot.assessment.description,
          data_subjects: snapshot.assessment.data_subjects,
          legal_basis: snapshot.assessment.legal_basis,
          data_categories: snapshot.assessment.data_categories,
          risk_score: snapshot.score,
          updated_at: new Date().toISOString(),
        })
        .eq("id", assessmentId);

      // Replace answers
      await context.supabase.from("assessment_answers").delete().eq("assessment_id", assessmentId);
      const answersList = normalizeSnapshotAnswers(snapshot.answers);
      if (answersList.length > 0) {
        await context.supabase.from("assessment_answers").insert(
          answersList.map((a) => ({
            assessment_id: assessmentId,
            owner_id: context.userId,
            question_id: a.question_id,
            answer: a.answer,
            notes: a.notes,
          })),
        );
      }

      // Replace controls
      await context.supabase.from("assessment_controls").delete().eq("assessment_id", assessmentId);
      const controlsList = normalizeSnapshotControls(snapshot.controls);
      if (controlsList.length > 0) {
        await context.supabase.from("assessment_controls").insert(
          controlsList.map((c) => ({
            assessment_id: assessmentId,
            owner_id: context.userId,
            control_id: c.control_id,
            observation: c.observation,
            risk: c.risk,
            mitigation: c.mitigation,
            conclusion: c.conclusion,
          })),
        );
      }

      // Replace risks
      await context.supabase.from("assessment_risks").delete().eq("assessment_id", assessmentId);
      const risksList = normalizeSnapshotRisks(snapshot.risks);
      if (risksList.length > 0) {
        await context.supabase.from("assessment_risks").insert(
          risksList.map((r) => ({
            assessment_id: assessmentId,
            owner_id: context.userId,
            title: r.title,
            description: r.description,
            likelihood: r.likelihood,
            severity: r.severity,
            mitigation: r.mitigation,
            residual_likelihood: r.residual_likelihood,
            residual_severity: r.residual_severity,
          })),
        );
      }

      await context.supabase.from("activity_log").insert({
        assessment_id: assessmentId,
        owner_id: context.userId,
        action: `Rolled back to ${versionRow.version_number}`,
        detail: versionRow.label ?? "",
      });

      return { ok: true, assessmentId, mode: "rollback" };
    } else {
      // Fork mode
      const { data: forked, error: forkErr } = await context.supabase
        .from("assessments")
        .insert({
          owner_id: context.userId,
          reference: `${snapshot.assessment.reference}-v${versionRow.version_number.replace(/^v/, "")}`,
          title: `${snapshot.assessment.title} (Fork from ${versionRow.version_number})`,
          team: snapshot.assessment.team,
          status: "draft",
          purpose: snapshot.assessment.purpose,
          description: snapshot.assessment.description,
          data_subjects: snapshot.assessment.data_subjects,
          legal_basis: snapshot.assessment.legal_basis,
          data_categories: snapshot.assessment.data_categories,
          risk_score: snapshot.score,
        })
        .select()
        .single();

      if (forkErr || !forked) throw new Error(forkErr?.message ?? "Fork failed");

      if (snapshot.answers?.length > 0) {
        await context.supabase.from("assessment_answers").insert(
          snapshot.answers.map((a) => ({
            assessment_id: forked.id,
            owner_id: context.userId,
            question_id: a.question_id,
            answer: a.answer,
            notes: a.notes,
          })),
        );
      }

      if (snapshot.controls?.length > 0) {
        await context.supabase.from("assessment_controls").insert(
          snapshot.controls.map((c) => ({
            assessment_id: forked.id,
            owner_id: context.userId,
            control_id: c.control_id,
            observation: c.observation,
            risk: c.risk,
            mitigation: c.mitigation,
            conclusion: c.conclusion,
          })),
        );
      }

      if (snapshot.risks?.length > 0) {
        await context.supabase.from("assessment_risks").insert(
          snapshot.risks.map((r) => ({
            assessment_id: forked.id,
            owner_id: context.userId,
            title: r.title,
            description: r.description,
            likelihood: r.likelihood,
            severity: r.severity,
            mitigation: r.mitigation,
            residual_likelihood: r.residual_likelihood,
            residual_severity: r.residual_severity,
          })),
        );
      }

      await context.supabase.from("activity_log").insert({
        assessment_id: forked.id,
        owner_id: context.userId,
        action: `Forked from assessment ${versionRow.assessment_id} (${versionRow.version_number})`,
      });

      return { ok: true, assessmentId: forked.id, mode: "fork" };
    }
  });
