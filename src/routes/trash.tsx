import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { STATUS_LABEL, statusClasses } from "@/lib/dpia";

export const Route = createFileRoute("/trash")({
  head: () => ({
    meta: [
      { title: "Recycle bin — Sentry DPIA" },
      {
        name: "description",
        content:
          "Restore deleted data protection impact assessments or remove them permanently from your Sentry DPIA workspace.",
      },
      { property: "og:title", content: "Recycle bin — Sentry DPIA" },
      {
        property: "og:description",
        content: "Restore deleted assessments or remove them permanently.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TrashPage,
});

function TrashPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const trash = useQuery({
    queryKey: ["trash"],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("assessments")
        .select("*")
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const restore = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("assessments")
        .update({ deleted_at: null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trash"] });
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment restored");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const purge = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("assessment_answers").delete().eq("assessment_id", id);
      await supabase.from("assessment_controls").delete().eq("assessment_id", id);
      await supabase.from("assessment_risks").delete().eq("assessment_id", id);
      await supabase.from("documents").delete().eq("assessment_id", id);
      const { error } = await supabase.from("assessments").delete().eq("id", id);
      if (error) throw error;
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trash"] });
      toast.success("Deleted permanently");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const rows = trash.data ?? [];

  return (
    <Shell>
      <div className="pb-6">
        <div className="text-[11px] font-mono tracking-wider text-ink-3 uppercase flex items-center gap-2">
          <span className="text-accent font-semibold">08</span>
          <span>/</span>
          <span>Recycle Bin</span>
        </div>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">Recycle Bin</h1>
        <p className="mt-2 text-xs sm:text-[13px] text-ink-2">
          Deleted assessments stay here until you restore them or remove them permanently.
        </p>
      </div>

      {trash.isLoading && <p className="text-xs text-ink-3">Loading…</p>}

      {!trash.isLoading && rows.length === 0 && (
        <div className="rounded-card border border-dashed border-line bg-surface p-12 text-center shadow-card">
          <div className="mx-auto flex size-12 items-center justify-center rounded-control bg-accent-tint text-accent mb-3 border border-line shadow-hairline">
            <RotateCcw className="size-5" />
          </div>
          <h2 className="font-display text-base font-semibold tracking-tight text-ink">Recycle bin is empty</h2>
          <p className="mt-1 text-xs text-ink-2 max-w-md mx-auto">
            Assessments removed from the register will appear here for recovery or permanent deletion.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {rows.map((item) => (
          <article
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-surface p-4 sm:p-5 shadow-card transition-all hover:border-accent/40"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h2 className="truncate font-semibold text-ink text-sm sm:text-base">{item.title}</h2>
                <span
                  className={`shrink-0 rounded-chip px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider ${statusClasses(item.status)}`}
                >
                  {STATUS_LABEL[item.status] ?? item.status}
                </span>
              </div>
              <p className="mt-1 text-[11px] font-mono text-ink-3">
                {item.reference} · {item.team} · Removed{" "}
                {item.deleted_at ? new Date(item.deleted_at).toLocaleString() : "—"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-control shadow-btn text-xs active:scale-[0.97]"
                onClick={() => restore.mutate(item.id)}
              >
                <RotateCcw className="size-3.5" />
                Restore
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="rounded-control shadow-btn text-xs active:scale-[0.97] bg-red text-white hover:bg-red/90"
                onClick={() => {
                  if (confirm(`Permanently delete ${item.reference}? This cannot be undone.`))
                    purge.mutate(item.id);
                }}
              >
                <Trash2 className="size-3.5 mr-1" />
                Delete permanently
              </Button>
            </div>
          </article>
        ))}
      </div>
    </Shell>
  );
}
