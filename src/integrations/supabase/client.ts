import type { SupabaseClient, Session, User } from "@supabase/supabase-js";
import type { Database } from "./types";
import { createClientQueryBuilder } from "@/lib/file-db-client-builder";

const DEMO_USER: User = {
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

const DEMO_SESSION: Session = {
  access_token: "demo-guest-token",
  token_type: "bearer",
  expires_in: 31536000,
  refresh_token: "demo-guest-refresh-token",
  user: DEMO_USER,
  expires_at: Math.floor(Date.now() / 1000) + 31536000,
};

const localAuth = {
  getSession: async () => ({
    data: { session: DEMO_SESSION },
    error: null,
  }),
  getUser: async () => ({
    data: { user: DEMO_USER },
    error: null,
  }),
  onAuthStateChange: (callback: (event: string, session: Session | null) => void) => {
    try {
      callback("SIGNED_IN", DEMO_SESSION);
    } catch {
      // ignore
    }
    return {
      data: {
        subscription: {
          unsubscribe: () => {},
        },
      },
    };
  },
  signOut: async () => ({ error: null }),
  signInWithPassword: async () => ({
    data: { user: DEMO_USER, session: DEMO_SESSION },
    error: null,
  }),
  signUp: async () => ({
    data: { user: DEMO_USER, session: DEMO_SESSION },
    error: null,
  }),
  updateUser: async (attributes: { data?: Record<string, unknown>; email?: string; password?: string }) => {
    if (attributes?.data) {
      DEMO_USER.user_metadata = {
        ...(DEMO_USER.user_metadata ?? {}),
        ...attributes.data,
      };
    }
    if (attributes?.email) {
      DEMO_USER.email = attributes.email;
    }
    return {
      data: { user: DEMO_USER },
      error: null,
    };
  },
};

const localStorageClient = {
  from: (_bucket: string) => ({
    createSignedUrl: async (path: string, _expiresIn: number) => ({
      data: { signedUrl: path },
      error: null,
    }),
    upload: async (path: string, _file: unknown) => ({
      data: { path },
      error: null,
    }),
    getPublicUrl: (path: string) => ({
      data: { publicUrl: path },
    }),
  }),
};

// Unified database client backed by data/database.json and /api/db
export const supabase = new Proxy({} as SupabaseClient<Database>, {
  get(_, prop) {
    if (prop === "from") {
      return (tableName: string) => {
        return createClientQueryBuilder(tableName);
      };
    }
    if (prop === "auth") {
      return localAuth;
    }
    if (prop === "storage") {
      return localStorageClient;
    }
    return undefined;
  },
});
