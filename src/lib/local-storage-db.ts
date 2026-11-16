/**
 * Local fallback database for browser client when Supabase RLS rejects unauthenticated requests.
 * Automatically saves assessments, answers, risks, controls, and activity logs to localStorage.
 */

export type DbRow = Record<string, unknown>;

export function getLocalTable(table: string): DbRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`sentry_tbl_${table}`);
    return raw ? (JSON.parse(raw) as DbRow[]) : [];
  } catch {
    return [];
  }
}

export function setLocalTable(table: string, rows: DbRow[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`sentry_tbl_${table}`, JSON.stringify(rows));
  } catch {
    // storage quota or blocked
  }
}

export type Filter =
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

export function isRlsError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const errObj = error as { message?: string; code?: string };
  const msg = String(errObj.message || "").toLowerCase();
  const code = String(errObj.code || "");
  return (
    code === "42501" ||
    msg.includes("violates row-level security policy") ||
    msg.includes("permission denied") ||
    msg.includes("not allowed")
  );
}

export function executeLocalQuery(options: {
  table: string;
  operation: "select" | "insert" | "update" | "delete" | "upsert";
  payload?: unknown;
  filters?: Filter[];
  singleMode?: "single" | "maybeSingle" | undefined;
  orderCol?: string | undefined;
  orderAsc?: boolean | undefined;
}): { data: any; error: { message: string; code?: string } | null; status: number; statusText: string } {
  const { table, operation, payload, filters = [], singleMode, orderCol, orderAsc } = options;
  const rows = getLocalTable(table);

  const matches = (row: DbRow) => {
    for (const f of filters) {
      if (f.type === "eq" && row[f.col] !== f.val) return false;
      if (f.type === "neq" && row[f.col] === f.val) return false;
      if (f.type === "is") {
        if (f.val === null && row[f.col] != null) return false;
        if (f.val !== null && row[f.col] !== f.val) return false;
      }
      if (f.type === "not_is_null" && row[f.col] == null) return false;
      if (f.type === "in" && !f.vals.includes(row[f.col])) return false;
      if (f.type === "lte") {
        const val = row[f.col];
        if (typeof val === "string" || typeof val === "number") {
          if (val > (f.val as string | number)) return false;
        }
      }
      if (f.type === "gte") {
        const val = row[f.col];
        if (typeof val === "string" || typeof val === "number") {
          if (val < (f.val as string | number)) return false;
        }
      }
      if (f.type === "lt") {
        const val = row[f.col];
        if (typeof val === "string" || typeof val === "number") {
          if (val >= (f.val as string | number)) return false;
        }
      }
      if (f.type === "gt") {
        const val = row[f.col];
        if (typeof val === "string" || typeof val === "number") {
          if (val <= (f.val as string | number)) return false;
        }
      }
    }
    return true;
  };

  const now = new Date().toISOString();

  if (operation === "insert") {
    const rawItems: DbRow[] = Array.isArray(payload)
      ? (payload as DbRow[])
      : ([payload] as DbRow[]);
    const inserted: DbRow[] = rawItems.map((item) => {
      const id =
        item["id"] ||
        (typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `item-${Date.now()}-${Math.random().toString(36).slice(2)}`);
      return {
        ...item,
        id,
        created_at: item["created_at"] || now,
        updated_at: item["updated_at"] || now,
      };
    });

    const newRows = [...rows, ...inserted];
    setLocalTable(table, newRows);

    if (singleMode) {
      return { data: inserted[0] ?? null, error: null, status: 201, statusText: "Created" };
    }
    return {
      data: Array.isArray(payload) ? inserted : inserted[0],
      error: null,
      status: 201,
      statusText: "Created",
    };
  }

  if (operation === "upsert") {
    const rawItems: DbRow[] = Array.isArray(payload)
      ? (payload as DbRow[])
      : ([payload] as DbRow[]);
    const updatedRows = [...rows];
    const upserted: DbRow[] = [];

    for (const item of rawItems) {
      const existingIdx = updatedRows.findIndex((r) => {
        if (item["id"] && r["id"] === item["id"]) return true;
        if (
          item["assessment_id"] &&
          item["question_id"] &&
          r["assessment_id"] === item["assessment_id"] &&
          r["question_id"] === item["question_id"]
        )
          return true;
        if (
          item["assessment_id"] &&
          item["control_id"] &&
          r["assessment_id"] === item["assessment_id"] &&
          r["control_id"] === item["control_id"]
        )
          return true;
        if (
          item["assessment_id"] &&
          item["regulation"] &&
          item["requirement_key"] &&
          r["assessment_id"] === item["assessment_id"] &&
          r["regulation"] === item["regulation"] &&
          r["requirement_key"] === item["requirement_key"]
        )
          return true;
        if (table === "ai_settings" && item["owner_id"] && r["owner_id"] === item["owner_id"])
          return true;
        return false;
      });

      if (existingIdx >= 0) {
        updatedRows[existingIdx] = { ...updatedRows[existingIdx], ...item, updated_at: now };
        upserted.push(updatedRows[existingIdx]!);
      } else {
        const id =
          item["id"] ||
          (typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `item-${Date.now()}-${Math.random().toString(36).slice(2)}`);
        const created: DbRow = {
          ...item,
          id,
          created_at: item["created_at"] || now,
          updated_at: now,
        };
        updatedRows.push(created);
        upserted.push(created);
      }
    }

    setLocalTable(table, updatedRows);
    return {
      data: Array.isArray(payload) ? upserted : upserted[0],
      error: null,
      status: 200,
      statusText: "OK",
    };
  }

  if (operation === "update") {
    const patch = (payload && typeof payload === "object" ? payload : {}) as DbRow;
    let matched = false;
    const updatedRows = rows.map((r) => {
      if (matches(r)) {
        matched = true;
        return { ...r, ...patch, updated_at: now };
      }
      return r;
    });

    if (!matched && table === "profiles") {
      const idFilter = filters.find((f) => f.type === "eq" && f.col === "id") as
        | { type: "eq"; col: string; val: unknown }
        | undefined;
      const targetId =
        (idFilter?.val as string) || (patch["id"] as string) || "00000000-0000-0000-0000-000000000001";
      updatedRows.push({
        id: targetId,
        email: "demo@sentrydpia.internal",
        full_name: "Demo User",
        avatar_url: null,
        created_at: now,
        ...patch,
        updated_at: now,
      });
    }

    setLocalTable(table, updatedRows);
    return { data: null, error: null, status: 200, statusText: "OK" };
  }

  if (operation === "delete") {
    const remaining = rows.filter((r) => !matches(r));
    setLocalTable(table, remaining);
    return { data: null, error: null, status: 200, statusText: "OK" };
  }

  // select operation
  const filtered = rows.filter(matches);
  if (orderCol) {
    filtered.sort((a, b) => {
      const va = a[orderCol];
      const vb = b[orderCol];
      if (va === vb) return 0;
      if (orderAsc !== false) return (va as string) > (vb as string) ? 1 : -1;
      return (va as string) < (vb as string) ? 1 : -1;
    });
  }

  if (singleMode === "single") {
    return {
      data: filtered[0] ?? null,
      error: filtered[0]
        ? null
        : { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116" },
      status: filtered[0] ? 200 : 406,
      statusText: filtered[0] ? "OK" : "Not Acceptable",
    };
  }

  if (singleMode === "maybeSingle") {
    return {
      data: filtered[0] ?? null,
      error: null,
      status: 200,
      statusText: "OK",
    };
  }

  return { data: filtered, error: null, status: 200, statusText: "OK" };
}
