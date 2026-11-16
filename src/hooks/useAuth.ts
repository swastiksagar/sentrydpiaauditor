import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

export const DEMO_USER: User = {
  id: "00000000-0000-0000-0000-000000000001",
  app_metadata: { provider: "guest" },
  user_metadata: { full_name: "Demo User", name: "Demo User" },
  aud: "authenticated",
  confirmation_sent_at: "2026-01-01T00:00:00.000Z",
  recovery_sent_at: "2026-01-01T00:00:00.000Z",
  email_change_sent_at: "2026-01-01T00:00:00.000Z",
  new_email: "",
  new_phone: "",
  invited_at: "2026-01-01T00:00:00.000Z",
  action_link: "",
  email: "demo@sentrydpia.internal",
  phone: "",
  created_at: "2026-01-01T00:00:00.000Z",
  confirmed_at: "2026-01-01T00:00:00.000Z",
  email_confirmed_at: "2026-01-01T00:00:00.000Z",
  phone_confirmed_at: "2026-01-01T00:00:00.000Z",
  last_sign_in_at: "2026-01-01T00:00:00.000Z",
  role: "authenticated",
  updated_at: "2026-01-01T00:00:00.000Z",
  identities: [],
  factors: [],
  is_anonymous: false,
};

export const DEMO_SESSION: Session = {
  access_token: "demo-guest-token",
  token_type: "bearer",
  expires_in: 31536000,
  refresh_token: "demo-guest-refresh-token",
  user: DEMO_USER,
  expires_at: Math.floor(Date.now() / 1000) + 31536000,
};

export function useAuth() {
  const [session, setSession] = useState<Session | null>(DEMO_SESSION);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? DEMO_SESSION);
      setLoading(false);
    });

    supabase.auth
      .getSession()
      .then(({ data: sessionData }) => {
        if (!active) return;
        setSession(sessionData.session ?? DEMO_SESSION);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSession(DEMO_SESSION);
        setLoading(false);
      });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const activeSession = session ?? DEMO_SESSION;
  const user: User = activeSession.user ?? DEMO_USER;
  return { session: activeSession, user, loading };
}

export function initials(user: User | null) {
  const source = (user?.user_metadata?.["full_name"] as string) || user?.email || "Demo";
  const parts = source
    .replace(/@.*/, "")
    .split(/[.\s_-]+/)
    .filter(Boolean);
  return (parts[0]?.[0] ?? "D").concat(parts[1]?.[0] ?? "U").toUpperCase();
}
