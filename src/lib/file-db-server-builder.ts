import { executeFileDbQuery, type QueryParams } from "./file-db.server";

export function createServerQueryBuilder(table: string, prevState?: Partial<QueryParams>) {
  const state: QueryParams = {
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
      return createServerQueryBuilder(table, state);
    },
    insert(values: unknown) {
      state.operation = "insert";
      state.payload = values;
      return createServerQueryBuilder(table, state);
    },
    upsert(values: unknown, _options?: unknown) {
      state.operation = "upsert";
      state.payload = values;
      return createServerQueryBuilder(table, state);
    },
    update(values: unknown) {
      state.operation = "update";
      state.payload = values;
      return createServerQueryBuilder(table, state);
    },
    delete() {
      state.operation = "delete";
      return createServerQueryBuilder(table, state);
    },
    eq(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "eq", col, val }];
      return createServerQueryBuilder(table, state);
    },
    neq(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "neq", col, val }];
      return createServerQueryBuilder(table, state);
    },
    is(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "is", col, val }];
      return createServerQueryBuilder(table, state);
    },
    not(col: string, op: string, val: unknown) {
      if (op === "is" && val === null) {
        state.filters = [...(state.filters ?? []), { type: "not_is_null", col }];
      } else {
        state.filters = [...(state.filters ?? []), { type: "neq", col, val }];
      }
      return createServerQueryBuilder(table, state);
    },
    in(col: string, vals: unknown[]) {
      state.filters = [...(state.filters ?? []), { type: "in", col, vals }];
      return createServerQueryBuilder(table, state);
    },
    lte(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "lte", col, val }];
      return createServerQueryBuilder(table, state);
    },
    gte(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "gte", col, val }];
      return createServerQueryBuilder(table, state);
    },
    lt(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "lt", col, val }];
      return createServerQueryBuilder(table, state);
    },
    gt(col: string, val: unknown) {
      state.filters = [...(state.filters ?? []), { type: "gt", col, val }];
      return createServerQueryBuilder(table, state);
    },
    or(expr: string) {
      state.filters = [...(state.filters ?? []), { type: "or", expr }];
      return createServerQueryBuilder(table, state);
    },
    order(col: string, opts?: { ascending?: boolean }) {
      state.orderCol = col;
      state.orderAsc = opts?.ascending !== false;
      return createServerQueryBuilder(table, state);
    },
    limit(n: number) {
      state.limit = n;
      return createServerQueryBuilder(table, state);
    },
    single() {
      state.singleMode = "single";
      return createServerQueryBuilder(table, state);
    },
    maybeSingle() {
      state.singleMode = "maybeSingle";
      return createServerQueryBuilder(table, state);
    },
    then(
      onfulfilled?: (res: {
        data: unknown;
        error: { message: string; code?: string } | null;
        status: number;
        statusText: string;
      }) => unknown,
      onrejected?: (reason: unknown) => unknown,
    ) {
      try {
        const res = executeFileDbQuery(state);
        return Promise.resolve(res).then(onfulfilled, onrejected);
      } catch (err) {
        if (onrejected) return Promise.resolve(onrejected(err));
        return Promise.reject(err);
      }
    },
  };

  return builder;
}
