import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createServerQueryBuilder } from "@/lib/file-db-server-builder";
import type { Database } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

export const requireSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const guestId = "00000000-0000-0000-0000-000000000001";

    const fileDbClient = new Proxy({} as SupabaseClient<Database>, {
      get(_, prop) {
        if (prop === "from") {
          return (tableName: string) => createServerQueryBuilder(tableName);
        }
        return undefined;
      },
    });

    const guestClaims = {
      sub: guestId,
      role: "authenticated",
      email: "demo@sentrydpia.internal",
    } as unknown as Record<string, unknown>;

    const guestContext = {
      supabase: fileDbClient,
      userId: guestId,
      claims: guestClaims,
    };

    const request = getRequest();
    const authHeader = request?.headers?.get("authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next({ context: guestContext });
    }

    const token = authHeader.replace("Bearer ", "").trim();
    if (!token || token === "demo-guest-token" || token.split(".").length !== 3) {
      return next({ context: guestContext });
    }

    // Default to file DB client for all requests
    return next({ context: guestContext });
  },
);
