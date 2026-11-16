import { isRlsError, executeLocalQuery, getLocalTable } from "./local-storage-db";

type Filter =
  | { type: "eq" | "neq" | "is"; col: string; val: unknown }
  | { type: "not_is_null"; col: string }
  | { type: "in"; col: string; vals: unknown[] };

type QueryState = {
  operation: "select" | "insert" | "update" | "delete" | "upsert";
  payload?: unknown;
  filters: Filter[];
  singleMode?: "single" | "maybeSingle" | undefined;
  orderCol?: string | undefined;
  orderAsc?: boolean | undefined;
};

export function wrapQueryBuilder<T extends object>(
  builder: T,
  table: string,
  prevState?: Partial<QueryState>,
): T {
  const state: QueryState = {
    operation: prevState?.operation ?? "select",
    payload: prevState?.payload,
    filters: prevState?.filters ? [...prevState.filters] : [],
    singleMode: prevState?.singleMode,
    orderCol: prevState?.orderCol,
    orderAsc: prevState?.orderAsc,
  };

  const handler: ProxyHandler<T> = {
    get(target, prop, receiver) {
      const record = target as Record<string, unknown>;

      if (prop === "insert") {
        return (values: unknown) => {
          state.operation = "insert";
          state.payload = values;
          const next =
            typeof record["insert"] === "function"
              ? (record["insert"] as (v: unknown) => unknown)(values)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "upsert") {
        return (values: unknown, options?: unknown) => {
          state.operation = "upsert";
          state.payload = values;
          const next =
            typeof record["upsert"] === "function"
              ? (record["upsert"] as (v: unknown, o?: unknown) => unknown)(values, options)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "update") {
        return (values: unknown) => {
          state.operation = "update";
          state.payload = values;
          const next =
            typeof record["update"] === "function"
              ? (record["update"] as (v: unknown) => unknown)(values)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "delete") {
        return () => {
          state.operation = "delete";
          const next =
            typeof record["delete"] === "function" ? (record["delete"] as () => unknown)() : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "select") {
        return (cols?: unknown) => {
          const next =
            typeof record["select"] === "function"
              ? (record["select"] as (c?: unknown) => unknown)(cols)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "eq") {
        return (col: string, val: unknown) => {
          state.filters.push({ type: "eq", col, val });
          const next =
            typeof record["eq"] === "function"
              ? (record["eq"] as (c: string, v: unknown) => unknown)(col, val)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "neq") {
        return (col: string, val: unknown) => {
          state.filters.push({ type: "neq", col, val });
          const next =
            typeof record["neq"] === "function"
              ? (record["neq"] as (c: string, v: unknown) => unknown)(col, val)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "is") {
        return (col: string, val: unknown) => {
          state.filters.push({ type: "is", col, val });
          const next =
            typeof record["is"] === "function"
              ? (record["is"] as (c: string, v: unknown) => unknown)(col, val)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "not") {
        return (col: string, op: string, val: unknown) => {
          if (op === "is" && val === null) {
            state.filters.push({ type: "not_is_null", col });
          }
          const next =
            typeof record["not"] === "function"
              ? (record["not"] as (c: string, o: string, v: unknown) => unknown)(col, op, val)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "in") {
        return (col: string, vals: unknown[]) => {
          state.filters.push({ type: "in", col, vals });
          const next =
            typeof record["in"] === "function"
              ? (record["in"] as (c: string, vs: unknown[]) => unknown)(col, vals)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "order") {
        return (col: string, opts?: { ascending?: boolean }) => {
          state.orderCol = col;
          state.orderAsc = opts?.ascending;
          const next =
            typeof record["order"] === "function"
              ? (record["order"] as (c: string, o?: { ascending?: boolean }) => unknown)(col, opts)
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "single") {
        return () => {
          state.singleMode = "single";
          const next =
            typeof record["single"] === "function" ? (record["single"] as () => unknown)() : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "maybeSingle") {
        return () => {
          state.singleMode = "maybeSingle";
          const next =
            typeof record["maybeSingle"] === "function"
              ? (record["maybeSingle"] as () => unknown)()
              : target;
          return wrapQueryBuilder(next as object, table, state);
        };
      }
      if (prop === "then") {
        return (
          onfulfilled?: (val: unknown) => unknown,
          onrejected?: (reason: unknown) => unknown,
        ) => {
          return Promise.resolve(target).then(
            (rawResult) => {
              const result = rawResult as
                { data?: unknown; error?: { code?: string; message?: string } | null } | undefined;

              if (result && isRlsError(result.error)) {
                const localRes = executeLocalQuery({
                  table,
                  operation: state.operation,
                  payload: state.payload,
                  filters: state.filters,
                  singleMode: state.singleMode,
                  orderCol: state.orderCol,
                  orderAsc: state.orderAsc,
                });
                return onfulfilled ? onfulfilled(localRes) : localRes;
              }

              if (
                state.operation === "select" &&
                result &&
                !result.error &&
                (result.data === null || (Array.isArray(result.data) && result.data.length === 0))
              ) {
                const localRecords = getLocalTable(table);
                if (localRecords.length > 0) {
                  const localRes = executeLocalQuery({
                    table,
                    operation: "select",
                    filters: state.filters,
                    singleMode: state.singleMode,
                    orderCol: state.orderCol,
                    orderAsc: state.orderAsc,
                  });
                  if (
                    localRes.data &&
                    (!Array.isArray(localRes.data) || localRes.data.length > 0)
                  ) {
                    return onfulfilled ? onfulfilled(localRes) : localRes;
                  }
                }
              }

              return onfulfilled ? onfulfilled(result) : result;
            },
            (err: unknown) => {
              if (isRlsError(err)) {
                const localRes = executeLocalQuery({
                  table,
                  operation: state.operation,
                  payload: state.payload,
                  filters: state.filters,
                  singleMode: state.singleMode,
                  orderCol: state.orderCol,
                  orderAsc: state.orderAsc,
                });
                return onfulfilled ? onfulfilled(localRes) : localRes;
              }
              return onrejected ? onrejected(err) : Promise.reject(err);
            },
          );
        };
      }

      const val = Reflect.get(target, prop, receiver);
      if (typeof val === "function") {
        return (...args: unknown[]) => {
          const fn = val as (...a: unknown[]) => unknown;
          const res = fn.apply(target, args);
          if (
            res &&
            typeof res === "object" &&
            "then" in res &&
            typeof (res as PromiseLike<unknown>).then === "function"
          ) {
            return wrapQueryBuilder(res as object, table, state);
          }
          return res;
        };
      }
      return val;
    },
  };

  return new Proxy(builder, handler);
}
