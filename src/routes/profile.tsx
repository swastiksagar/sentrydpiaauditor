import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Trash2, Upload, User, ShieldCheck, Mail, Calendar } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, Shell, inputClass } from "@/components/Shell";
import { initials, useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { supabase } from "@/integrations/supabase/client";
import { deleteAccount } from "@/lib/account.functions";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Account Profile — Sentry DPIA" },
      {
        name: "description",
        content: "Manage your personal profile, display name, avatar, and workspace credentials.",
      },
      { property: "og:title", content: "Account Profile — Sentry DPIA" },
      { property: "og:description", content: "Manage your account profile." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ProfilePage,
});

function createOptimizedAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Failed to load image"));
      img.onload = () => {
        const maxSize = 384;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function ProfilePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const profile = useProfile();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (profile.data) setName(profile.data.full_name ?? "");
  }, [profile.data]);

  const avatar = profile.data?.avatarSrc ?? null;

  useEffect(() => {
    setImgError(false);
  }, [avatar]);

  const save = useMutation({
    mutationFn: async () => {
      if (!user) return;
      const { error } = await (supabase.from("profiles") as any)
        .upsert({
          id: user.id,
          email: user.email ?? "demo@sentrydpia.internal",
          full_name: name.trim(),
          updated_at: new Date().toISOString(),
        });
      if (error) throw error;
      if (typeof supabase?.auth?.updateUser === "function") {
        try {
          await supabase.auth.updateUser({ data: { full_name: name.trim() } });
        } catch {
          // ignore
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removeAccount = useMutation({
    mutationFn: async () => {
      await deleteAccount();
    },
    onSuccess: async () => {
      queryClient.clear();
      await supabase.auth.signOut();
      toast.success("Account deleted");
      navigate({ to: "/register", replace: true });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function uploadAvatar(file: File) {
    if (!user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose a valid image file");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Pictures must be under 10 MB");
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await createOptimizedAvatarDataUrl(file);
      const { error: profileError } = await (supabase.from("profiles") as any)
        .upsert({
          id: user.id,
          email: user.email ?? "demo@sentrydpia.internal",
          full_name: name.trim() || profile.data?.full_name || "Demo User",
          avatar_url: dataUrl,
          updated_at: new Date().toISOString(),
        });
      if (profileError) throw profileError;

      if (typeof supabase?.auth?.updateUser === "function") {
        try {
          await supabase.auth.updateUser({
            data: { avatar_url: dataUrl },
          });
        } catch {
          // ignore
        }
      }

      setImgError(false);
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile picture updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function removeAvatar() {
    if (!user) return;
    setUploading(true);
    try {
      const { error } = await (supabase.from("profiles") as any)
        .upsert({
          id: user.id,
          email: user.email ?? "demo@sentrydpia.internal",
          full_name: name.trim() || profile.data?.full_name || "Demo User",
          avatar_url: null,
          updated_at: new Date().toISOString(),
        });
      if (error) throw error;

      if (typeof supabase?.auth?.updateUser === "function") {
        try {
          await supabase.auth.updateUser({
            data: { avatar_url: null },
          });
        } catch {
          // ignore
        }
      }

      setImgError(false);
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile picture removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove picture");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Shell>
      <div className="pb-6">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-control bg-accent-tint text-accent border border-line shadow-hairline">
            <User className="size-4.5" />
          </div>
          <div>
            <div className="text-[11px] font-mono tracking-wider text-ink-3 uppercase flex items-center gap-2">
              <span className="text-accent font-semibold">07</span>
              <span>/</span>
              <span>Workspace Profile</span>
            </div>
            <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              Account Profile
            </h1>
          </div>
        </div>
        <p className="mt-2 text-xs sm:text-[13px] text-ink-2 leading-relaxed max-w-2xl">
          Manage your personal identity, avatar image, display name, and workspace login credentials.
        </p>
      </div>

      <div className="max-w-2xl space-y-6">
        {/* Profile Card */}
        <div className="space-y-6 rounded-card border border-line bg-surface p-6 sm:p-7 shadow-card">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            {avatar && !imgError ? (
              <img
                src={avatar}
                alt="Your profile picture"
                onError={() => setImgError(true)}
                className="size-18 rounded-full object-cover ring-1 ring-line shadow-card"
              />
            ) : (
              <span className="grid size-18 place-items-center rounded-full bg-accent text-lg font-semibold text-white shadow-card">
                {initials(user)}
              </span>
            )}
            <div>
              <div className="font-semibold text-xs text-ink uppercase tracking-wider font-mono">Profile Picture</div>
              <p className="text-[11.5px] text-ink-3 mt-0.5 mb-3">
                Supported formats: JPG, PNG, WebP or SVG up to 10 MB.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="shadow-btn"
                  onClick={() => fileInput.current?.click()}
                  disabled={uploading}
                >
                  <Upload className="size-3.5" />
                  {uploading ? "Updating…" : avatar ? "Change picture" : "Upload picture"}
                </Button>
                {avatar && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-ink-3 hover:text-red hover:bg-red-tint/20"
                    onClick={removeAvatar}
                    disabled={uploading}
                  >
                    <Trash2 className="size-3.5" />
                    Remove photo
                  </Button>
                )}
              </div>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadAvatar(file);
                  event.target.value = "";
                }}
              />
            </div>
          </div>

          <Field label="Display name" hint="Appears on assessment sign-offs and audit logs">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
              placeholder="e.g. Alex Morgan"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2 pt-4 border-t border-line">
            <div className="rounded-control border border-line bg-canvas/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-ink-3">
                <Mail className="size-3.5 text-accent" />
                <span>Primary Email</span>
              </div>
              <div className="mt-1 text-xs font-semibold text-ink truncate">
                {user?.email || "—"}
              </div>
            </div>

            <div className="rounded-control border border-line bg-canvas/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-ink-3">
                <Calendar className="size-3.5 text-accent" />
                <span>Member Since</span>
              </div>
              <div className="mt-1 text-xs font-semibold text-ink">
                {profile.data?.created_at
                  ? new Date(profile.data.created_at).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "Active Member"}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-line">
            <Button
              size="sm"
              className="shadow-btn font-semibold"
              onClick={() => save.mutate()}
              disabled={save.isPending || !name.trim()}
            >
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>

        {/* Danger Zone: Delete Account */}
        <div className="rounded-card border border-red/30 bg-red-tint/10 p-6 shadow-card">
          <div className="flex items-center gap-2">
            <Trash2 className="size-4 text-red" />
            <h2 className="font-display text-sm font-semibold text-red">Delete Account</h2>
          </div>
          <p className="mt-1.5 text-xs text-ink-2 leading-relaxed">
            Permanently delete your account, saved preferences, and individual workspace membership.
            Active assessments and immutable audit sign-offs will be archived in the workspace recycle bin.
          </p>
          <div className="mt-4 flex justify-end">
            <Button
              variant="outline"
              size="sm"
              className="border-red/40 text-red hover:bg-red-tint/20 shadow-btn font-semibold"
              disabled={removeAccount.isPending}
              onClick={() => {
                if (
                  !confirm(
                    "Are you sure you want to permanently delete your account? This action cannot be undone.",
                  )
                )
                  return;
                removeAccount.mutate();
              }}
            >
              <Trash2 className="size-3.5" />
              {removeAccount.isPending ? "Deleting…" : "Delete account"}
            </Button>
          </div>
        </div>
      </div>
    </Shell>
  );
}
