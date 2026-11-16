import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  avatarSrc: string | null;
};

export async function signedAvatar(path: string | null): Promise<string | null> {
  if (!path) return null;
  if (
    path.startsWith("data:") ||
    path.startsWith("blob:") ||
    path.startsWith("http://") ||
    path.startsWith("https://")
  ) {
    return path;
  }
  try {
    const { data } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60);
    const signed = data?.signedUrl ?? null;
    if (signed && (signed.startsWith("http://") || signed.startsWith("https://") || signed.startsWith("data:"))) {
      return signed;
    }
    return null;
  } catch {
    return null;
  }
}

export function useProfile() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["profile", user?.id],
    enabled: Boolean(user),
    queryFn: async (): Promise<Profile | null> => {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, email, full_name, avatar_url, created_at")
          .eq("id", user!.id)
          .maybeSingle();
        if (error) throw error;
        if (data) {
          return { ...data, avatarSrc: await signedAvatar(data.avatar_url) };
        }
      } catch {
        // Fall back gracefully for guest/demo user
      }
      return {
        id: user?.id ?? "00000000-0000-0000-0000-000000000001",
        email: user?.email ?? "demo@sentrydpia.internal",
        full_name: (user?.user_metadata?.["full_name"] as string) ?? "Demo User",
        avatar_url: (user?.user_metadata?.["avatar_url"] as string) ?? null,
        created_at: new Date(0).toISOString(),
        avatarSrc: (user?.user_metadata?.["avatar_url"] as string) ?? null,
      };
    },
  });
}
