export type ColumnType = "number" | "string" | "boolean" | "date" | "mixed" | "empty";

export interface ColumnSchema {
  name: string;
  type: ColumnType;
  missing: number;
  unique: number;
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  std?: number;
  topValues?: { value: string; count: number }[];
}

export interface DatasetStats {
  rowCount: number;
  columnCount: number;
  missingTotal: number;
  duplicateRows: number;
  columns: ColumnSchema[];
}

function inferType(values: unknown[]): ColumnType {
  const non = values.filter((v) => v !== null && v !== undefined && v !== "");
  if (non.length === 0) return "empty";
  let nums = 0, bools = 0, dates = 0, strs = 0;
  for (const v of non) {
    if (typeof v === "number" && Number.isFinite(v)) { nums++; continue; }
    if (typeof v === "boolean") { bools++; continue; }
    if (typeof v === "string") {
      const t = v.trim();
      if (!isNaN(Number(t)) && t !== "") { nums++; continue; }
      if (!isNaN(Date.parse(t)) && /\d{4}/.test(t)) { dates++; continue; }
      strs++;
    } else strs++;
  }
  const total = nums + bools + dates + strs;
  if (nums / total > 0.8) return "number";
  if (dates / total > 0.8) return "date";
  if (bools / total > 0.8) return "boolean";
  if (strs / total > 0.8) return "string";
  return "mixed";
}

function toNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function computeStats(rows: Record<string, unknown>[]): DatasetStats {
  if (rows.length === 0) {
    return { rowCount: 0, columnCount: 0, missingTotal: 0, duplicateRows: 0, columns: [] };
  }
  const colNames = Array.from(
    rows.reduce((acc, r) => {
      Object.keys(r).forEach((k) => acc.add(k));
      return acc;
    }, new Set<string>())
  );
  let missingTotal = 0;
  const columns: ColumnSchema[] = colNames.map((name) => {
    const values = rows.map((r) => r[name]);
    const missing = values.filter((v) => v === null || v === undefined || v === "").length;
    missingTotal += missing;
    const type = inferType(values);
    const uniqSet = new Set<string>();
    values.forEach((v) => uniqSet.add(String(v)));
    const col: ColumnSchema = { name, type, missing, unique: uniqSet.size };
    if (type === "number") {
      const nums = values.map(toNum).filter((n): n is number => n !== null);
      if (nums.length) {
        const sorted = [...nums].sort((a, b) => a - b);
        const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length;
        col.min = sorted[0];
        col.max = sorted[sorted.length - 1];
        col.mean = Math.round(mean * 100) / 100;
        col.median = sorted[Math.floor(sorted.length / 2)];
        col.std = Math.round(Math.sqrt(variance) * 100) / 100;
      }
    } else if (type === "string" || type === "boolean") {
      const counts = new Map<string, number>();
      values.forEach((v) => {
        if (v === null || v === undefined || v === "") return;
        const k = String(v);
        counts.set(k, (counts.get(k) ?? 0) + 1);
      });
      col.topValues = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([value, count]) => ({ value, count }));
    }
    return col;
  });

  // duplicates
  const seen = new Set<string>();
  let duplicateRows = 0;
  for (const r of rows) {
    const k = JSON.stringify(colNames.map((c) => r[c] ?? null));
    if (seen.has(k)) duplicateRows++;
    else seen.add(k);
  }

  return {
    rowCount: rows.length,
    columnCount: colNames.length,
    missingTotal,
    duplicateRows,
    columns,
  };
}

export function pickChartCandidates(stats: DatasetStats) {
  const cats = stats.columns.filter((c) => c.type === "string" && c.unique > 1 && c.unique <= 20);
  const nums = stats.columns.filter((c) => c.type === "number");
  return { categoricals: cats, numerics: nums };
}

/** Build a frequency cross-tabulation between two columns. */
export function crosstab(
  rows: Record<string, unknown>[],
  rowCol: string,
  colCol: string
): { rowLabels: string[]; colLabels: string[]; values: number[][] } {
  const rowSet = new Map<string, number>();
  const colSet = new Map<string, number>();
  const cells = new Map<string, number>();
  for (const r of rows) {
    const a = String(r[rowCol] ?? "—");
    const b = String(r[colCol] ?? "—");
    if (!rowSet.has(a)) rowSet.set(a, rowSet.size);
    if (!colSet.has(b)) colSet.set(b, colSet.size);
    const k = a + "\u0000" + b;
    cells.set(k, (cells.get(k) ?? 0) + 1);
  }
  const rowLabels = [...rowSet.keys()].slice(0, 25);
  const colLabels = [...colSet.keys()].slice(0, 25);
  const values = rowLabels.map((a) =>
    colLabels.map((b) => cells.get(a + "\u0000" + b) ?? 0)
  );
  return { rowLabels, colLabels, values };
}

/** Pearson correlation matrix across numeric columns. */
export function correlations(
  rows: Record<string, unknown>[],
  numericCols: string[]
): { cols: string[]; matrix: number[][] } {
  const cols = numericCols.slice(0, 12);
  const series = cols.map((c) =>
    rows.map((r) => (typeof r[c] === "number" ? (r[c] as number) : Number(r[c]))).filter((n) => Number.isFinite(n))
  );
  const matrix: number[][] = cols.map((_, i) =>
    cols.map((__, j) => Math.round(pearson(series[i], series[j]) * 100) / 100)
  );
  return { cols, matrix };
}

function pearson(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 3) return 0;
  let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    const xa = a[i] - ma, xb = b[i] - mb;
    num += xa * xb; da += xa * xa; db += xb * xb;
  }
  const denom = Math.sqrt(da * db);
  return denom === 0 ? 0 : num / denom;
}

/** Aggregate numeric values by a category, with chosen op. */
export type AggOp = "sum" | "avg" | "count" | "min" | "max";
export function aggregateBy(
  rows: Record<string, unknown>[],
  cat: string,
  num: string,
  op: AggOp = "avg"
): { name: string; value: number }[] {
  const map = new Map<string, number[]>();
  for (const r of rows) {
    const k = String(r[cat] ?? "—");
    const v = Number(r[num]);
    if (!Number.isFinite(v) && op !== "count") continue;
    const arr = map.get(k) ?? [];
    arr.push(Number.isFinite(v) ? v : 0);
    map.set(k, arr);
  }
  const out: { name: string; value: number }[] = [];
  for (const [name, arr] of map) {
    let value = 0;
    switch (op) {
      case "sum": value = arr.reduce((a, b) => a + b, 0); break;
      case "avg": value = arr.reduce((a, b) => a + b, 0) / arr.length; break;
      case "count": value = arr.length; break;
      case "min": value = Math.min(...arr); break;
      case "max": value = Math.max(...arr); break;
    }
    out.push({ name, value: Math.round(value * 100) / 100 });
  }
  return out.sort((a, b) => b.value - a.value).slice(0, 30);
}