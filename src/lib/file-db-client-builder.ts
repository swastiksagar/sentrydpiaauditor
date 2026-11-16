import { executeLocalQuery } from "./local-storage-db";

export type ClientFilter =
  | { type: "eq"; col: string; val: unknown }
  | { type: "neq"; col: string; val: unknown }
  | { type: "is"; col: string; val: unknown }
  | { type: "not_is_null"; col: string }
  | { type: "in"; col: string; vals: unknown[] }
  | { type: "lte"; col: string; val: unknown }
  | { type: "gte"; col: string; val: unknown }
  | { type: "lt"; col: string; val: unknown }
  | { type: "gt"; col: string; val: unknown }
  | { type: "or"; expr: string };

export type ClientQueryParams = {
  table: string;
  operation: "select" | "insert" | "update" | "delete" | "upsert";
  payload?: unknown;
  filters?: ClientFilter[];
  singleMode?: "single" | "maybeSingle" | undefined;
  orderCol?: string | undefined;
  orderAsc?: boolean | undefined;
  limit?: number | undefined;
  selectCols?: string | undefined;
};

export type ClientQueryResult<T = unknown> = {
  data: T;
  error: { message: string; code?: string } | null;
  status: number;
  statusText: string;
};

export function createClientQueryBuilder(table: string, prevState?: Partial<ClientQueryParams>) {
  const state: ClientQueryParams = {
    table,
    operation: prevState?.operation ?? "select",
    payload: prevState?.payload,
    filters: prevState?.filters ? [...prevState.filters] : [],
    singleMode: prevState?.singleMode,
    orderCol: prevState?.orderCol,
    orderAsc: prevState?.orderAsc,
    limit: prevState?.limit,
    selectCols: prevState?.selectCols,
  };

  const builder = {
    select(cols?: string) {
      state.selectCols = cols;
      return createClientQueryBuilder(table, state);
    },
    insert(values: unknown) {
      state.operation = "insert";
      state.payload = values;
      return createClientQueryBuilder(table, state);
    },
    upsert(values: unknown, _options?: unknown) {
      state.operation = "upsert";
      state.payload = values;
      return createClientQueryBuilder(table, state);
    },
    update(values: unknown) {
      state.operation = "update";
      state.payload = values;
      return createClientQueryBuilder(table, state);
    },
    delete() {
      state.operation = "delete";
      return createClientQueryBuilder(table, state);
    },
    eq(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "eq", col, val }];
      return createClientQueryBuilder(table, state);
    },
    neq(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "neq", col, val }];
      return createClientQueryBuilder(table, state);
    },
    is(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "is", col, val }];
      return createClientQueryBuilder(table, state);
    },
    not(col: string, op: string, val: unknown) {
      if (op === "is" && val === null) {
        state.filters = [...(state.filters ?? []), { type: "not_is_null", col }];
      } else {
        state.filters = [...(state.filters ?? []), { type: "neq", col, val }];
      }
      return createClientQueryBuilder(table, state);
    },
    in(col: string, vals: unknown[]) {
      state.filters = [...(state.filters ?? []), { type: "in", col, vals }];
      return createClientQueryBuilder(table, state);
    },
    lte(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "lte", col, val }];
      return createClientQueryBuilder(table, state);
    },
    gte(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "gte", col, val }];
      return createClientQueryBuilder(table, state);
    },
    lt(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "lt", col, val }];
      return createClientQueryBuilder(table, state);
    },
    gt(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "gt", col, val }];
      return createClientQueryBuilder(table, state);
    },
    or(expr: string) {
      state.filters = [...(state.filters ?? []), { type: "or", expr }];
      return createClientQueryBuilder(table, state);
    },
    order(col: string, opts?: { ascending?: boolean }) {
      state.orderCol = col;
      state.orderAsc = opts?.ascending !== false;
      return createClientQueryBuilder(table, state);
    },
    limit(n: number) {
      state.limit = n;
      return createClientQueryBuilder(table, state);
    },
    single() {
      state.singleMode = "single";
      return createClientQueryBuilder(table, state);
    },
    maybeSingle() {
      state.singleMode = "maybeSingle";
      return createClientQueryBuilder(table, state);
    },
    async then(
      onfulfilled?: (res: ClientQueryResult) => unknown,
      onrejected?: (reason: unknown) => unknown,
    ) {
      try {
        let result: ClientQueryResult;

        // On server during SSR, query database directly via file-db.server
        if (typeof window === "undefined") {
          const { executeFileDbQuery } = await import("./file-db.server");
          result = executeFileDbQuery({
            table: state.table,
            operation: state.operation,
            payload: state.payload,
            filters: state.filters ?? [],
            singleMode: state.singleMode,
            orderCol: state.orderCol,
            orderAsc: state.orderAsc,
            limit: state.limit,
            selectCols: state.selectCols,
          }) as ClientQueryResult;
          return onfulfilled ? onfulfilled(result) : result;
        }

        // In browser environment, send query to /api/db which operates on data/database.json
        try {
          const resp = await fetch("/api/db", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(state),
          });

          const jsonBody = (await resp.json().catch(() => null)) as ClientQueryResult | null;
          if (jsonBody && typeof jsonBody === "object" && "data" in jsonBody) {
            result = jsonBody;
            return onfulfilled ? onfulfilled(result) : result;
          }
        } catch {
          // If fetch fails (offline or server restarting), fall back to local storage
        }

        // Fallback local query engine
        result = executeLocalQuery({
          table: state.table,
          operation: state.operation,
          payload: state.payload,
          filters: state.filters ?? [],
          singleMode: state.singleMode,
          orderCol: state.orderCol,
          orderAsc: state.orderAsc,
        });

        return onfulfilled ? onfulfilled(result) : result;
      } catch (err) {
        if (onrejected) return onrejected(err);
        return Promise.reject(err);
      }
    },
  };

  return builder;
}
