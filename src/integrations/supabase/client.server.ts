import { createServerQueryBuilder } from "@/lib/file-db-server-builder";
import type { Database } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

const mockAdminAuth = {
  admin: {
    deleteUser: async (_id: string) => ({ data: { user: null }, error: null }),
    getUserById: async (id: string) => ({
      data: {
        user: {
          id,
          email: "demo@sentrydpia.internal",
          user_metadata: { full_name: "Demo User" },
        },
      },
      error: null,
    }),
  },
  getUser: async () => ({
    data: {
      user: {
        id: "00000000-0000-0000-0000-000000000001",
        email: "demo@sentrydpia.internal",
        user_metadata: { full_name: "Demo User" },
      },
    },
    error: null,
  }),
  getSession: async () => ({
    data: {
      session: {
        access_token: "demo-guest-token",
        user: {
          id: "00000000-0000-0000-0000-000000000001",
          email: "demo@sentrydpia.internal",
          user_metadata: { full_name: "Demo User" },
        },
      },
    },
    error: null,
  }),
};

const mockStorage = {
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

// Server-side database client backed by data/database.json
export const supabaseAdmin = new Proxy({} as SupabaseClient<Database>, {
  get(_, prop) {
    if (prop === "from") {
      return (tableName: string) => {
        return createServerQueryBuilder(tableName);
      };
    }
    if (prop === "auth") {
      return mockAdminAuth;
    }
    if (prop === "storage") {
      return mockStorage;
    }
    return undefined;
  },
});
