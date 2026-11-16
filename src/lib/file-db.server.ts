import fs from "node:fs";
import path from "node:path";
import { SAMPLE_ASSESSMENTS } from "./samples";
import { riskScore } from "./dpia";
import { portfolioScore } from "./risk";
import { PRESET_DPIA_TEMPLATES } from "./preset-templates";

export type DbRow = Record<string, unknown>;

export type DbFilter =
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

export type QueryParams = {
  table: string;
  operation: "select" | "insert" | "update" | "delete" | "upsert";
  payload?: unknown;
  filters?: DbFilter[];
  singleMode?: "single" | "maybeSingle" | undefined;
  orderCol?: string | undefined;
  orderAsc?: boolean | undefined;
  limit?: number | undefined;
  selectCols?: string | undefined;
};

export type QueryResult = {
  data: any;
  error: { message: string; code?: string } | null;
  status: number;
  statusText: string;
};

const DB_DIR = path.resolve(process.cwd(), "data");
const DB_FILE = path.resolve(DB_DIR, "database.json");

let memoryStore: Record<string, DbRow[]> | null = null;

function ensureDbDirectory() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
}

function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function createSeedData(): Record<string, DbRow[]> {
  const guestId = "00000000-0000-0000-0000-000000000001";
  const now = new Date().toISOString();

  const assessments: DbRow[] = [];
  const assessmentAnswers: DbRow[] = [];
  const assessmentRisks: DbRow[] = [];
  const activityLogs: DbRow[] = [];

  SAMPLE_ASSESSMENTS.forEach((sample, idx) => {
    const id = `00000000-0000-0000-0000-00000000010${idx + 1}`;
    const reference = `DPIA-00${idx + 1}`;
    const score = Math.max(riskScore(sample.answers), portfolioScore(sample.risks));

    assessments.push({
      id,
      owner_id: guestId,
      reference,
      title: sample.title,
      team: sample.team,
      purpose: sample.purpose,
      description: sample.description,
      data_subjects: sample.data_subjects,
      legal_basis: sample.legal_basis,
      status: sample.status,
      data_categories: sample.data_categories,
      risk_score: score,
      automated: false,
      deleted_at: null,
      created_at: new Date(Date.now() - (idx + 1) * 86400000).toISOString(),
      updated_at: now,
    });

    Object.entries(sample.answers).forEach(([question_id, answer]) => {
      assessmentAnswers.push({
        id: generateId(),
        assessment_id: id,
        owner_id: guestId,
        question_id,
        answer,
        notes: "",
        created_at: now,
        updated_at: now,
      });
    });

    sample.risks.forEach((risk) => {
      assessmentRisks.push({
        id: generateId(),
        assessment_id: id,
        owner_id: guestId,
        title: risk.title,
        description: risk.description,
        likelihood: risk.likelihood,
        severity: risk.severity,
        mitigation: risk.mitigation,
        residual_likelihood: risk.residual_likelihood,
        residual_severity: risk.residual_severity,
        created_at: now,
        updated_at: now,
      });
    });

    activityLogs.push({
      id: generateId(),
      assessment_id: id,
      owner_id: guestId,
      action: "Assessment created",
      detail: `Initial draft created for ${sample.title}`,
      created_at: now,
    });
  });

  const profiles: DbRow[] = [
    {
      id: guestId,
      email: "demo@sentrydpia.internal",
      full_name: "Demo User",
      avatar_url: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: now,
    },
  ];

  const aiSettings: DbRow[] = [
    {
      owner_id: guestId,
      provider: "custom",
      base_url: "http://localhost:11434",
      model: "llama3.2",
      api_key: null,
      updated_at: now,
    },
  ];

  return {
    assessments,
    assessment_answers: assessmentAnswers,
    assessment_risks: assessmentRisks,
    assessment_controls: [],
    assessment_versions: [],
    assessment_vendors: [],
    assessment_compliance: [],
    assessment_comments: [],
    assessment_signoffs: [],
    activity_log: activityLogs,
    profiles,
    ai_settings: aiSettings,
    questionnaire_templates: PRESET_DPIA_TEMPLATES as never,
    api_keys: [],
    documents: [],
    monitors: [],
    monitor_snapshots: [],
    integrations: [],
    integration_deliveries: [],
    workflow_rules: [],
  };
}

export function loadDatabase(): Record<string, DbRow[]> {
  if (memoryStore) return memoryStore;

  ensureDbDirectory();
  if (fs.existsSync(DB_FILE)) {
    try {
      const content = fs.readFileSync(DB_FILE, "utf-8");
      memoryStore = JSON.parse(content);
      if (!memoryStore!["profiles"] || memoryStore!["profiles"].length === 0) {
        memoryStore!["profiles"] = [
          {
            id: "00000000-0000-0000-0000-000000000001",
            email: "demo@sentrydpia.internal",
            full_name: "Demo User",
            avatar_url: null,
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: new Date().toISOString(),
          },
        ];
        saveDatabase(memoryStore!);
      }
      return memoryStore!;
    } catch (e) {
      console.error("[FileDb] Error parsing database.json, re-initializing:", e);
    }
  }

  memoryStore = createSeedData();
  saveDatabase(memoryStore);
  return memoryStore;
}

let saveTimer: NodeJS.Timeout | null = null;
let pendingSaveData: Record<string, DbRow[]> | null = null;

function flushSaveSync(): void {
  if (!pendingSaveData) return;
  try {
    ensureDbDirectory();
    fs.writeFileSync(DB_FILE, JSON.stringify(pendingSaveData), "utf-8");
    pendingSaveData = null;
  } catch (err) {
    console.error("[FileDb] Error saving database:", err);
  }
}

export function saveDatabase(data: Record<string, DbRow[]>, immediate = false): void {
  ensureDbDirectory();
  memoryStore = data;
  pendingSaveData = data;

  if (immediate) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    flushSaveSync();
    return;
  }

  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushSaveSync();
  }, 250);
}

if (typeof process !== "undefined" && process.on) {
  process.on("beforeExit", flushSaveSync);
}

function matchFilter(row: DbRow, f: DbFilter): boolean {
  if (f.type === "eq") return row[f.col] === f.val;
  if (f.type === "neq") return row[f.col] !== f.val;
  if (f.type === "is") {
    if (f.val === null) return row[f.col] == null;
    return row[f.col] === f.val;
  }
  if (f.type === "not_is_null") return row[f.col] != null;
  if (f.type === "in") return Array.isArray(f.vals) && f.vals.includes(row[f.col]);
  if (f.type === "lte") {
    const val = row[f.col];
    return typeof val === "string" || typeof val === "number" ? val <= (f.val as string | number) : false;
  }
  if (f.type === "gte") {
    const val = row[f.col];
    return typeof val === "string" || typeof val === "number" ? val >= (f.val as string | number) : false;
  }
  if (f.type === "lt") {
    const val = row[f.col];
    return typeof val === "string" || typeof val === "number" ? val < (f.val as string | number) : false;
  }
  if (f.type === "gt") {
    const val = row[f.col];
    return typeof val === "string" || typeof val === "number" ? val > (f.val as string | number) : false;
  }
  if (f.type === "or") {
    // e.g. "lease_until.is.null,lease_until.lt.2026-10-15..."
    const clauses = f.expr.split(",");
    return clauses.some((clause) => {
      const parts = clause.split(".");
      const col = parts[0] ?? "";
      const op = parts[1] ?? "";
      const val = parts.slice(2).join(".");
      if (op === "is" && val === "null") return row[col] == null;
      if (op === "lt") return (row[col] as string) < val;
      if (op === "gt") return (row[col] as string) > val;
      if (op === "eq") return row[col] === val;
      return false;
    });
  }
  return true;
}

export function executeFileDbQuery(params: QueryParams): QueryResult {
  const db = loadDatabase();
  const table = params.table;
  if (!db[table]) {
    db[table] = [];
  }
  const rows = db[table];
  const now = new Date().toISOString();
  const filters = params.filters ?? [];

  const filterRow = (row: DbRow) => filters.every((f) => matchFilter(row, f));

  if (params.operation === "select") {
    let result = rows.filter(filterRow);

    if (params.selectCols && params.selectCols.includes("(")) {
      const joinMatches = [...params.selectCols.matchAll(/([a-zA-Z0-9_]+)\(([^)]*)\)/g)];
      for (const jm of joinMatches) {
        const foreignTable = jm[1]!;
        const foreignRows = db[foreignTable] ?? [];
        const foreignCols = jm[2]
          ? jm[2]
              .split(",")
              .map((c) => c.trim())
              .filter(Boolean)
          : [];
        result = result.map((r) => {
          const rowCopy = { ...r };
          const fk = (rowCopy[`${foreignTable.replace(/s$/, "")}_id`] ??
            rowCopy[`${foreignTable}_id`] ??
            rowCopy["assessment_id"]) as string;
          const match = foreignRows.find(
            (fr) =>
              (fk && fr["id"] === fk) ||
              fr[`${table.replace(/s$/, "")}_id`] === rowCopy["id"] ||
              fr[`${table}_id`] === rowCopy["id"],
          );
          if (match) {
            const joinedObj: DbRow = {};
            if (foreignCols.length === 0 || foreignCols.includes("*")) {
              Object.assign(joinedObj, match);
            } else {
              for (const col of foreignCols) {
                joinedObj[col] = match[col];
              }
            }
            rowCopy[foreignTable] = joinedObj;
          } else {
            rowCopy[foreignTable] = null;
          }
          return rowCopy;
        });
      }
    }

    if (params.orderCol) {
      const col = params.orderCol;
      const asc = params.orderAsc !== false;
      result = [...result].sort((a, b) => {
        const valA = a[col];
        const valB = b[col];
        if (valA == null && valB == null) return 0;
        if (valA == null) return asc ? 1 : -1;
        if (valB == null) return asc ? -1 : 1;
        if (typeof valA === "number" && typeof valB === "number") {
          return asc ? valA - valB : valB - valA;
        }
        return asc
          ? String(valA).localeCompare(String(valB))
          : String(valB).localeCompare(String(valA));
      });
    }

    if (params.limit && params.limit > 0) {
      result = result.slice(0, params.limit);
    }

    if (params.singleMode === "single") {
      if (result.length === 0) {
        return {
          data: null,
          error: { message: `No rows found in table ${table}`, code: "PGRST116" },
          status: 406,
          statusText: "Not Acceptable",
        };
      }
      return { data: result[0], error: null, status: 200, statusText: "OK" };
    }

    if (params.singleMode === "maybeSingle") {
      return { data: result[0] ?? null, error: null, status: 200, statusText: "OK" };
    }

    return { data: result, error: null, status: 200, statusText: "OK" };
  }

  if (params.operation === "insert") {
    const rawItems: DbRow[] = Array.isArray(params.payload)
      ? (params.payload as DbRow[])
      : ([params.payload] as DbRow[]);

    const inserted: DbRow[] = rawItems.map((item) => ({
      ...item,
      id: item["id"] || generateId(),
      owner_id: item["owner_id"] || "00000000-0000-0000-0000-000000000001",
      created_at: item["created_at"] || now,
      updated_at: item["updated_at"] || now,
    }));

    db[table] = [...rows, ...inserted];
    saveDatabase(db);

    if (params.singleMode) {
      return { data: inserted[0] ?? null, error: null, status: 201, statusText: "Created" };
    }
    return {
      data: Array.isArray(params.payload) ? inserted : inserted[0],
      error: null,
      status: 201,
      statusText: "Created",
    };
  }

  if (params.operation === "upsert") {
    const rawItems: DbRow[] = Array.isArray(params.payload)
      ? (params.payload as DbRow[])
      : ([params.payload] as DbRow[]);

    const updatedRows = [...rows];
    const upserted: DbRow[] = [];

    for (const item of rawItems) {
      const idx = updatedRows.findIndex((r) => {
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

      if (idx >= 0) {
        updatedRows[idx] = { ...updatedRows[idx], ...item, updated_at: now };
        upserted.push(updatedRows[idx]!);
      } else {
        const created: DbRow = {
          ...item,
          id: item["id"] || generateId(),
          owner_id: item["owner_id"] || "00000000-0000-0000-0000-000000000001",
          created_at: item["created_at"] || now,
          updated_at: item["updated_at"] || now,
        };
        updatedRows.push(created);
        upserted.push(created);
      }
    }

    db[table] = updatedRows;
    saveDatabase(db);

    return {
      data: Array.isArray(params.payload) ? upserted : upserted[0],
      error: null,
      status: 200,
      statusText: "OK",
    };
  }

  if (params.operation === "update") {
    const patch = (
      params.payload && typeof params.payload === "object" ? params.payload : {}
    ) as DbRow;
    const updated: DbRow[] = [];

    db[table] = rows.map((r) => {
      if (filterRow(r)) {
        const newRow = { ...r, ...patch, updated_at: now };
        updated.push(newRow);
        return newRow;
      }
      return r;
    });

    if (updated.length === 0 && table === "profiles") {
      const idFilter = filters.find((f) => f.type === "eq" && f.col === "id") as
        | { type: "eq"; col: string; val: unknown }
        | undefined;
      const targetId =
        (idFilter?.val as string) || (patch["id"] as string) || "00000000-0000-0000-0000-000000000001";
      const createdRow: DbRow = {
        id: targetId,
        email: "demo@sentrydpia.internal",
        full_name: "Demo User",
        avatar_url: null,
        created_at: now,
        ...patch,
        updated_at: now,
      };
      db[table].push(createdRow);
      updated.push(createdRow);
    }

    saveDatabase(db);

    if (params.singleMode) {
      return { data: updated[0] ?? null, error: null, status: 200, statusText: "OK" };
    }
    return { data: updated, error: null, status: 200, statusText: "OK" };
  }

  if (params.operation === "delete") {
    const remaining: DbRow[] = [];
    const deleted: DbRow[] = [];

    for (const r of rows) {
      if (filterRow(r)) {
        deleted.push(r);
      } else {
        remaining.push(r);
      }
    }

    db[table] = remaining;
    saveDatabase(db);

    return { data: deleted, error: null, status: 200, statusText: "OK" };
  }

  return {
    data: null,
    error: { message: `Unknown operation: ${params.operation}` },
    status: 400,
    statusText: "Bad Request",
  };
}
