import { createServerFn } from "@tanstack/react-start";
import type { QueryParams, QueryResult } from "./file-db.server";

export const executeFileDbQueryFn = createServerFn({ method: "POST" })
  .validator((input: QueryParams) => input)
  .handler(async ({ data }): Promise<QueryResult> => {
    const { executeFileDbQuery } = await import("./file-db.server");
    return executeFileDbQuery(data);
  });
