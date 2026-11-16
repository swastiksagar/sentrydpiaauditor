import { useState, useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  MessageSquare,
  CheckCircle2,
  Circle,
  Trash2,
  Send,
  Plus,
  Clock,
  User,
  Filter,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getAssessmentComments,
  createAssessmentComment,
  toggleCommentResolved,
  deleteAssessmentComment,
} from "@/lib/comments-signoffs.functions";

interface ReviewCommentsProps {
  assessmentId: string;
  defaultAuthor?: string | undefined;
  targetType?: ("general" | "question" | "risk" | "control") | undefined;
  targetId?: string | undefined;
  targetTitle?: string | undefined;
  isInline?: boolean | undefined;
}

export function ReviewComments({
  assessmentId,
  defaultAuthor = "Reviewer",
  targetType = "general",
  targetId,
  targetTitle,
  isInline = false,
}: ReviewCommentsProps) {
  const queryClient = useQueryClient();
  const getComments = useServerFn(getAssessmentComments);
  const addComment = useServerFn(createAssessmentComment);
  const toggleResolved = useServerFn(toggleCommentResolved);
  const deleteComment = useServerFn(deleteAssessmentComment);

  const [body, setBody] = useState("");
  const [authorName, setAuthorName] = useState(defaultAuthor);
  const [showResolved, setShowResolved] = useState(true);

  const commentsQuery = useQuery({
    queryKey: ["assessment-comments", assessmentId],
    queryFn: async () => {
      return await getComments({ data: { assessmentId } });
    },
  });

  const allComments = useMemo(() => commentsQuery.data ?? [], [commentsQuery.data]);

  // Filter comments for this target
  const relevantComments = useMemo(() => {
    return allComments.filter((c) => {
      if (targetType === "general" && !targetId) {
        return showResolved || !c.resolved;
      }
      const matchTarget = c.target_type === targetType && c.target_id === targetId;
      return matchTarget && (showResolved || !c.resolved);
    });
  }, [allComments, targetType, targetId, showResolved]);

  const unresolvedCount = useMemo(() => {
    return allComments.filter((c) => {
      if (targetType === "general" && !targetId) {
        return !c.resolved;
      }
      return c.target_type === targetType && c.target_id === targetId && !c.resolved;
    }).length;
  }, [allComments, targetType, targetId]);

  const addMutation = useMutation({
    mutationFn: async () => {
      if (!body.trim()) throw new Error("Comment cannot be empty");
      return await addComment({
        data: {
          assessmentId,
          authorName: authorName.trim() || defaultAuthor,
          targetType,
          targetId: targetId ?? undefined,
          body: body.trim(),
        },
      });
    },
    onSuccess: () => {
      setBody("");
      queryClient.invalidateQueries({ queryKey: ["assessment-comments", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["activity", assessmentId] });
      toast.success("Comment posted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ commentId, resolved }: { commentId: string; resolved: boolean }) => {
      return await toggleResolved({ data: { commentId, resolved } });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessment-comments", assessmentId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (commentId: string) => {
      return await deleteComment({ data: { commentId } });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessment-comments", assessmentId] });
      toast.success("Comment deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div
      className={`space-y-4 ${isInline ? "pt-2" : "rounded-card border border-line bg-surface p-4 shadow-card"}`}
    >
      {!isInline && (
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <MessageSquare className="size-3.5 text-accent" />
            <h3 className="text-xs font-semibold text-ink uppercase tracking-wider font-mono">Review Notes & Discussions</h3>
            {unresolvedCount > 0 && (
              <span className="rounded-chip bg-orange-tint/40 text-orange border border-orange/30 px-1.5 py-0.5 text-[9.5px] font-mono font-bold tabular-nums">
                {unresolvedCount} open
              </span>
            )}
          </div>

          <label className="flex items-center gap-1.5 text-[11px] font-mono text-ink-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showResolved}
              onChange={(e) => setShowResolved(e.target.checked)}
              className="rounded border-line text-accent focus:ring-accent size-3"
            />
            Show resolved
          </label>
        </div>
      )}

      {/* Comment Thread List */}
      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {relevantComments.length === 0 ? (
          <p className="text-xs text-ink-3 py-2 italic text-center font-mono">
            No comments yet. Leave a note or inquiry below.
          </p>
        ) : (
          relevantComments.map((comment) => (
            <div
              key={comment.id}
              className={`rounded-control border p-3 text-xs space-y-1.5 transition-all shadow-hairline ${
                comment.resolved
                  ? "border-line/60 bg-canvas/30 opacity-60"
                  : "border-line bg-surface"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-ink text-xs">{comment.author_name}</span>
                  {comment.target_type && comment.target_type !== "general" && (
                    <span className="rounded-chip bg-field px-1.5 py-0.5 text-[9px] font-mono text-ink-3 uppercase border border-line">
                      {comment.target_type}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-ink-3">
                  <span className="text-[10px] font-mono">
                    {new Date(comment.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>

                  <button
                    onClick={() =>
                      toggleMutation.mutate({
                        commentId: comment.id,
                        resolved: !comment.resolved,
                      })
                    }
                    title={comment.resolved ? "Reopen comment" : "Mark resolved"}
                    className="hover:text-ink transition-colors"
                  >
                    {comment.resolved ? (
                      <CheckCircle2 className="size-3.5 text-green" />
                    ) : (
                      <Circle className="size-3.5" />
                    )}
                  </button>

                  <button
                    onClick={() => deleteMutation.mutate(comment.id)}
                    title="Delete comment"
                    className="hover:text-red transition-colors"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              </div>

              <p
                className={`text-xs ${comment.resolved ? "line-through text-ink-3" : "text-ink-2"}`}
              >
                {comment.body}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Post comment input */}
      <div className="pt-2 border-t border-line flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Your name"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            className="w-32 rounded-control border border-field bg-field/60 px-2.5 py-1 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <span className="text-[11px] font-mono text-ink-3">
            {targetTitle ? `Commenting on: ${targetTitle}` : "Assessment review comment"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Type comment or mitigation question…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (body.trim()) addMutation.mutate();
              }
            }}
            className="flex-1 rounded-control border border-field bg-field/60 px-3 py-1.5 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <Button
            size="sm"
            disabled={addMutation.isPending || !body.trim()}
            onClick={() => addMutation.mutate()}
            className="rounded-control shadow-btn text-xs active:scale-[0.97]"
          >
            <Send className="size-3.5" />
            Post
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Trigger button showing a comment bubble with an open/unresolved count.
 */
export function CommentTriggerButton({
  assessmentId,
  targetType,
  targetId,
  onClick,
  isOpen,
}: {
  assessmentId: string;
  targetType: "question" | "risk" | "control";
  targetId: string;
  onClick: () => void;
  isOpen: boolean;
}) {
  const getComments = useServerFn(getAssessmentComments);

  const commentsQuery = useQuery({
    queryKey: ["assessment-comments", assessmentId],
    queryFn: async () => {
      return await getComments({ data: { assessmentId } });
    },
  });

  const relevant = (commentsQuery.data ?? []).filter(
    (c) => c.target_type === targetType && c.target_id === targetId,
  );
  const openCount = relevant.filter((c) => !c.resolved).length;

  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-chip px-1.5 py-0.5 text-[10px] font-mono font-medium transition-all ${
        isOpen
          ? "bg-accent text-white shadow-btn"
          : openCount > 0
            ? "bg-orange-tint/40 text-orange border border-orange/30 hover:bg-orange-tint/60"
            : "text-ink-3 hover:bg-hover hover:text-ink"
      }`}
      title="Open discussion comments"
    >
      <MessageSquare className="size-3" />
      {openCount > 0 && <span className="font-bold tabular-nums">{openCount}</span>}
    </button>
  );
}
