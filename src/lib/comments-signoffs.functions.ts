import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type SignoffStage = "system_owner" | "security_legal" | "dpo";
export type SignoffStatus = "pending" | "approved" | "rejected";

export const STAGE_CONFIG: Record<SignoffStage, { label: string; role: string; order: number }> = {
  system_owner: { label: "System Owner", role: "Product / Engineering Lead", order: 1 },
  security_legal: {
    label: "Security & Legal",
    role: "Information Security / Legal Counsel",
    order: 2,
  },
  dpo: { label: "Data Protection Officer", role: "DPO / Privacy Lead", order: 3 },
};

async function computeAssessmentHash(state: Record<string, unknown>): Promise<string> {
  const jsonStr = JSON.stringify(state);
  const encoder = new TextEncoder();
  const data = encoder.encode(jsonStr);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------------- COMMENTS SERVER FUNCTIONS ----------------

export const getAssessmentComments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: comments, error } = await context.supabase
      .from("assessment_comments")
      .select("*")
      .eq("assessment_id", data.assessmentId)
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    return comments ?? [];
  });

export const createAssessmentComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      assessmentId: string;
      authorName: string;
      targetType: "general" | "question" | "risk" | "control";
      targetId?: string | undefined;
      body: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { data: created, error } = await context.supabase
      .from("assessment_comments")
      .insert({
        assessment_id: data.assessmentId,
        owner_id: context.userId,
        author_name: data.authorName.trim() || "Reviewer",
        target_type: data.targetType,
        target_id: data.targetId || null,
        body: data.body.trim(),
        resolved: false,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);

    await context.supabase.from("activity_log").insert({
      assessment_id: data.assessmentId,
      owner_id: context.userId,
      action: "Review comment posted",
      detail: `${data.authorName}: ${data.body.slice(0, 40)}${data.body.length > 40 ? "…" : ""}`,
    });

    return created;
  });

export const toggleCommentResolved = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { commentId: string; resolved: boolean }) => input)
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase
      .from("assessment_comments")
      .update({ resolved: data.resolved })
      .eq("id", data.commentId)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return updated;
  });

export const deleteAssessmentComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { commentId: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("assessment_comments")
      .delete()
      .eq("id", data.commentId);

    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------------- SIGNOFFS SERVER FUNCTIONS ----------------

export const getAssessmentSignoffs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: signoffs, error } = await context.supabase
      .from("assessment_signoffs")
      .select("*")
      .eq("assessment_id", data.assessmentId);

    if (error) throw new Error(error.message);
    return signoffs ?? [];
  });

export const submitSignoffStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      assessmentId: string;
      stage: SignoffStage;
      status: SignoffStatus;
      signerName: string;
      signerEmail: string;
      comments?: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { assessmentId, stage, status, signerName, signerEmail, comments } = data;

    // Check prerequisites for stage order
    const { data: existingSignoffs } = await context.supabase
      .from("assessment_signoffs")
      .select("*")
      .eq("assessment_id", assessmentId);

    const signoffMap = new Map((existingSignoffs ?? []).map((s) => [s.stage, s]));

    if (stage === "security_legal") {
      const ownerStage = signoffMap.get("system_owner");
      if (!ownerStage || ownerStage.status !== "approved") {
        throw new Error("System Owner must approve before Security & Legal sign-off.");
      }
    } else if (stage === "dpo") {
      const secStage = signoffMap.get("security_legal");
      if (!secStage || secStage.status !== "approved") {
        throw new Error("Security & Legal must approve before final DPO sign-off.");
      }
    }

    // Fetch assessment state for cryptographic seal
    const { data: assessment } = await context.supabase
      .from("assessments")
      .select("id, reference, title, risk_score, status, updated_at")
      .eq("id", assessmentId)
      .single();

    const { data: answers } = await context.supabase
      .from("assessment_answers")
      .select("question_id, answer")
      .eq("assessment_id", assessmentId);

    const { data: risks } = await context.supabase
      .from("assessment_risks")
      .select("title, likelihood, severity, residual_likelihood, residual_severity")
      .eq("assessment_id", assessmentId);

    const contentHash = await computeAssessmentHash({
      assessment,
      answers: answers ?? [],
      risks: risks ?? [],
      signer: { signerName, signerEmail, stage, status },
      timestamp: new Date().toISOString(),
    });

    const now = new Date().toISOString();
    const { data: signoffRecord, error } = await context.supabase
      .from("assessment_signoffs")
      .upsert(
        {
          assessment_id: assessmentId,
          owner_id: context.userId,
          stage,
          status,
          signer_name: signerName.trim(),
          signer_email: signerEmail.trim(),
          comments: comments?.trim() || null,
          content_hash: contentHash,
          signed_at: now,
        },
        { onConflict: "assessment_id,stage" },
      )
      .select()
      .single();

    if (error) throw new Error(error.message);

    // If DPO approves, transition assessment to approved
    if (stage === "dpo" && status === "approved") {
      await context.supabase
        .from("assessments")
        .update({
          status: "approved",
          approved_at: now,
          approved_by: context.userId,
          updated_at: now,
        })
        .eq("id", assessmentId);

      // Also trigger version creation for approved status
      const { createAssessmentVersion } = await import("@/lib/versions.functions");
      try {
        await createAssessmentVersion({
          data: {
            assessmentId,
            isApproved: true,
            label: `Release Approved by DPO (${signerName})`,
            note: comments?.trim() || "Final DPO sign-off achieved.",
          },
        });
      } catch (err) {
        console.warn("Auto version creation warning on signoff:", err);
      }
    } else if (status === "rejected") {
      await context.supabase
        .from("assessments")
        .update({
          status: "rejected",
          updated_at: now,
        })
        .eq("id", assessmentId);
    } else if (stage === "system_owner" && status === "approved") {
      await context.supabase
        .from("assessments")
        .update({
          status: "in_review",
          updated_at: now,
        })
        .eq("id", assessmentId);
    } else if (stage === "security_legal" && status === "approved") {
      await context.supabase
        .from("assessments")
        .update({
          status: "awaiting_approval",
          updated_at: now,
        })
        .eq("id", assessmentId);
    }

    await context.supabase.from("activity_log").insert({
      assessment_id: assessmentId,
      owner_id: context.userId,
      action: `Sign-off stage ${STAGE_CONFIG[stage].label}: ${status.toUpperCase()}`,
      detail: `Signed by ${signerName} (${signerEmail}). Hash: ${contentHash.slice(0, 12)}…`,
    });

    return signoffRecord;
  });
