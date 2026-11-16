import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Key,
  ShieldCheck,
  UserCheck,
  FileCheck,
  PenTool,
  AlertCircle,
  Hash,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  STAGE_CONFIG,
  getAssessmentSignoffs,
  submitSignoffStage,
  type SignoffStage,
  type SignoffStatus,
} from "@/lib/comments-signoffs.functions";

interface SignoffWorkflowProps {
  assessmentId: string;
  currentStatus: string;
  onRefreshAssessment: () => void;
}

export function SignoffWorkflow({
  assessmentId,
  currentStatus,
  onRefreshAssessment,
}: SignoffWorkflowProps) {
  const queryClient = useQueryClient();
  const getSignoffs = useServerFn(getAssessmentSignoffs);
  const submitSignoff = useServerFn(submitSignoffStage);

  const [activeSigningStage, setActiveSigningStage] = useState<SignoffStage | null>(null);
  const [signerName, setSignerName] = useState("");
  const [signerEmail, setSignerEmail] = useState("");
  const [decision, setDecision] = useState<SignoffStatus>("approved");
  const [comments, setComments] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const signoffsQuery = useQuery({
    queryKey: ["assessment-signoffs", assessmentId],
    queryFn: async () => {
      return await getSignoffs({ data: { assessmentId } });
    },
  });

  const signoffs = signoffsQuery.data ?? [];
  const signoffMap = new Map(signoffs.map((s) => [s.stage, s]));

  const stages: SignoffStage[] = ["system_owner", "security_legal", "dpo"];

  const signMutation = useMutation({
    mutationFn: async () => {
      if (!activeSigningStage) return;
      if (!signerName.trim() || !signerEmail.trim()) {
        throw new Error("Signer name and professional email are required");
      }
      if (!confirmed) {
        throw new Error("You must confirm digital certification");
      }
      return await submitSignoff({
        data: {
          assessmentId,
          stage: activeSigningStage,
          status: decision,
          signerName: signerName.trim(),
          signerEmail: signerEmail.trim(),
          comments: comments.trim(),
        },
      });
    },
    onSuccess: (record) => {
      if (record) {
        toast.success(
          `Stage ${STAGE_CONFIG[record.stage as SignoffStage]?.label} signed as ${record.status.toUpperCase()}!`,
        );
      }
      setActiveSigningStage(null);
      setSignerName("");
      setSignerEmail("");
      setComments("");
      setConfirmed(false);
      queryClient.invalidateQueries({ queryKey: ["assessment-signoffs", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["assessment", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["activity", assessmentId] });
      onRefreshAssessment();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      {/* 3-Stage Visual Stepper */}
      <div className="rounded-card border border-line bg-surface p-5 space-y-4 shadow-card">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Governance Chain</div>
          <h3 className="text-sm sm:text-base font-semibold text-ink flex items-center gap-2 mt-0.5">
            <ShieldCheck className="size-4 text-accent" />
            3-Stage Formal Sign-Off Chain & Tamper-Evident Seal
          </h3>
          <p className="text-xs text-ink-2 mt-0.5">
            Sequential approval hierarchy requiring explicit digital endorsement. Final DPO approval
            releases the assessment to Approved status.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 pt-3 border-t border-line">
          {stages.map((stageKey, idx) => {
            const config = STAGE_CONFIG[stageKey];
            const record = signoffMap.get(stageKey);
            const isApproved = record?.status === "approved";
            const isRejected = record?.status === "rejected";
            const isPending = !record || record.status === "pending";

            // Determine if prior stage is complete
            const prevStage = idx > 0 ? stages[idx - 1] : null;
            const prevApproved = !prevStage || signoffMap.get(prevStage)?.status === "approved";

            return (
              <div
                key={stageKey}
                className={`relative rounded-control border p-4 space-y-3 transition-all ${
                  isApproved
                    ? "border-green/40 bg-green-tint/10 shadow-hairline"
                    : isRejected
                      ? "border-red/40 bg-red-tint/10"
                      : prevApproved
                        ? "border-line bg-canvas/60 hover:border-accent/40"
                        : "border-line/60 bg-field/30 opacity-60"
                }`}
              >
                {/* Step indicator */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex size-5 items-center justify-center rounded-full text-[10px] font-mono font-bold ${
                        isApproved
                          ? "bg-green text-white"
                          : isRejected
                            ? "bg-red text-white"
                            : "bg-field text-ink-3"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-xs font-semibold text-ink">{config.label}</span>
                  </div>

                  {isApproved && (
                    <span className="inline-flex items-center gap-1 rounded-chip bg-green-tint/40 border border-green/30 px-2 py-0.5 text-[9.5px] font-mono font-bold text-green">
                      <CheckCircle2 className="size-3" />
                      Approved
                    </span>
                  )}
                  {isRejected && (
                    <span className="inline-flex items-center gap-1 rounded-chip bg-red-tint/40 border border-red/30 px-2 py-0.5 text-[9.5px] font-mono font-bold text-red">
                      <XCircle className="size-3" />
                      Rejected
                    </span>
                  )}
                  {isPending && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-ink-3">
                      <Clock className="size-3" />
                      Pending
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-ink-2">
                  <span className="font-medium text-ink block font-mono text-[10px] uppercase">{config.role}</span>
                  {record ? (
                    <div className="mt-1.5 space-y-1">
                      <div className="font-semibold text-xs text-ink">
                        {record.signer_name}
                      </div>
                      <div className="text-[10px] text-ink-3 font-mono">
                        {record.signer_email} · {new Date(record.signed_at ?? record.created_at).toLocaleString()}
                      </div>
                      {record.comments && (
                        <div className="text-[11px] italic text-ink bg-surface p-2 rounded-control border border-line mt-1">
                          &quot;{record.comments}&quot;
                        </div>
                      )}
                      <div className="flex items-center gap-1 font-mono text-[9px] text-accent pt-1">
                        <Hash className="size-2.5 shrink-0" />
                        <span className="truncate bg-field px-1.5 py-0.5 rounded-chip border border-line">{record.content_hash}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-ink-3">Awaiting review and digital signature.</p>
                  )}
                </div>

                {/* Sign Action Button */}
                {!isApproved && (
                  <div className="pt-2">
                    <Button
                      variant={prevApproved ? "default" : "outline"}
                      size="sm"
                      className="w-full text-xs rounded-control shadow-btn active:scale-[0.97]"
                      disabled={!prevApproved}
                      onClick={() => {
                        setActiveSigningStage(stageKey);
                        setDecision("approved");
                        setConfirmed(false);
                      }}
                    >
                      <PenTool className="size-3.5" />
                      {record?.status === "rejected"
                        ? "Re-evaluate & Sign"
                        : `Sign as ${config.label}`}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Signing Modal / Popover */}
      {activeSigningStage && (
        <div className="rounded-card border border-accent/40 bg-surface p-5 space-y-4 shadow-overlay ring-1 ring-accent/20">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div className="flex items-center gap-2">
              <PenTool className="size-4 text-accent" />
              <h4 className="text-sm font-semibold text-ink">
                Digital Sign-Off: {STAGE_CONFIG[activeSigningStage].label}
              </h4>
            </div>
            <button
              onClick={() => setActiveSigningStage(null)}
              className="text-xs text-ink-3 hover:text-ink"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
                Full Legal / Signer Name *
              </label>
              <input
                type="text"
                placeholder="e.g. Jane Doe"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                className="mt-1 w-full rounded-control border border-field bg-field/60 px-3 py-1.5 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Signer Email *</label>
              <input
                type="email"
                placeholder="e.g. jane.doe@company.com"
                value={signerEmail}
                onChange={(e) => setSignerEmail(e.target.value)}
                className="mt-1 w-full rounded-control border border-field bg-field/60 px-3 py-1.5 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Endorsement Decision</label>
            <div className="mt-1.5 flex items-center gap-3">
              <label className="flex items-center gap-2 rounded-control border border-green/30 bg-green-tint/10 px-3 py-1.5 text-xs font-semibold text-green cursor-pointer">
                <input
                  type="radio"
                  name="decision"
                  checked={decision === "approved"}
                  onChange={() => setDecision("approved")}
                  className="accent-green"
                />
                Approve Assessment
              </label>

              <label className="flex items-center gap-2 rounded-control border border-red/30 bg-red-tint/10 px-3 py-1.5 text-xs font-semibold text-red cursor-pointer">
                <input
                  type="radio"
                  name="decision"
                  checked={decision === "rejected"}
                  onChange={() => setDecision("rejected")}
                  className="accent-red"
                />
                Reject / Request Mitigations
              </label>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
              Signer Comments / Conditions
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Approved subject to annual review of US vendor transfer mechanisms."
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              className="mt-1 w-full rounded-control border border-field bg-field/60 px-3 py-1.5 text-xs text-ink font-mono placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          {/* Cryptographic acknowledgment */}
          <div className="rounded-control bg-canvas p-3 border border-line">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-line text-accent focus:ring-accent size-3.5"
              />
              <span className="text-[11px] text-ink-2 leading-snug font-mono">
                I digitally attest that I have reviewed the assessment data, questionnaire
                responses, risk scores, and technical controls. I understand this action generates a
                permanent SHA-256 digital integrity seal recorded in the audit trail.
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button variant="ghost" size="sm" onClick={() => setActiveSigningStage(null)} className="rounded-control shadow-btn text-xs active:scale-[0.97]">
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={
                signMutation.isPending || !signerName.trim() || !signerEmail.trim() || !confirmed
              }
              onClick={() => signMutation.mutate()}
              className="rounded-control shadow-btn text-xs active:scale-[0.97]"
            >
              {signMutation.isPending ? "Hashing & Signing…" : "Affix Digital Seal"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
