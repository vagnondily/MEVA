import type { DatasetStats, ColumnSchema } from "./stats";

export type CleaningIssueKind =
  | "duplicate_rows"
  | "missing_values"
  | "outliers"
  | "mixed_types"
  | "string_casing"
  | "string_whitespace"
  | "date_inconsistent";

export interface CleaningIssue {
  kind: CleaningIssueKind;
  column?: string;
  count: number;
  severity: "low" | "medium" | "high";
  label: string;
  detail?: string;
}

export interface CleaningAction {
  id: string;
  label: string;
  description: string;
  apply: (rows: Record<string, unknown>[]) => Record<string, unknown>[];
}

const isMissing = (v: unknown) =>
  v === null || v === undefined || (typeof v === "string" && v.trim() === "");

const toNum = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

/** Detect cleaning issues from rows + computed stats. */
export function detectIssues(
  rows: Record<string, unknown>[],
  stats: DatasetStats
): CleaningIssue[] {
  const issues: CleaningIssue[] = [];

  if (stats.duplicateRows > 0) {
    issues.push({
      kind: "duplicate_rows",
      count: stats.duplicateRows,
      severity: stats.duplicateRows > rows.length * 0.05 ? "high" : "medium",
      label: `${stats.duplicateRows} doublons détectés`,
      detail: "Lignes parfaitement identiques sur toutes les colonnes.",
    });
  }

  for (const col of stats.columns) {
    if (col.missing > 0) {
      const pct = (col.missing / Math.max(rows.length, 1)) * 100;
      issues.push({
        kind: "missing_values",
        column: col.name,
        count: col.missing,
        severity: pct > 30 ? "high" : pct > 10 ? "medium" : "low",
        label: `${col.name} — ${col.missing} manquants (${pct.toFixed(1)}%)`,
      });
    }
    if (col.type === "mixed") {
      issues.push({
        kind: "mixed_types",
        column: col.name,
        count: 1,
        severity: "medium",
        label: `${col.name} — types incohérents (mixed)`,
        detail: "Mélange de nombres, dates ou textes.",
      });
    }
    if (col.type === "number") {
      const values = rows.map((r) => toNum(r[col.name])).filter((v): v is number => v !== null);
      const out = detectOutliersIQR(values);
      if (out.count > 0) {
        issues.push({
          kind: "outliers",
          column: col.name,
          count: out.count,
          severity: out.count > values.length * 0.05 ? "medium" : "low",
          label: `${col.name} — ${out.count} outliers (IQR)`,
          detail: `Hors [${out.low.toFixed(2)} ; ${out.high.toFixed(2)}]`,
        });
      }
    }
    if (col.type === "string") {
      let trimIssues = 0;
      let caseIssues = 0;
      const lowered = new Map<string, Set<string>>();
      for (const r of rows) {
        const v = r[col.name];
        if (typeof v !== "string") continue;
        if (v !== v.trim()) trimIssues++;
        const key = v.trim().toLowerCase();
        if (!lowered.has(key)) lowered.set(key, new Set());
        lowered.get(key)!.add(v.trim());
      }
      for (const variants of lowered.values()) {
        if (variants.size > 1) caseIssues += variants.size;
      }
      if (trimIssues > 0) {
        issues.push({
          kind: "string_whitespace",
          column: col.name,
          count: trimIssues,
          severity: "low",
          label: `${col.name} — espaces parasites (${trimIssues})`,
        });
      }
      if (caseIssues > 0) {
        issues.push({
          kind: "string_casing",
          column: col.name,
          count: caseIssues,
          severity: "low",
          label: `${col.name} — variations de casse (${caseIssues})`,
        });
      }
    }
    if (col.type === "date") {
      let bad = 0;
      for (const r of rows) {
        const v = r[col.name];
        if (isMissing(v)) continue;
        if (typeof v === "string" && Number.isNaN(Date.parse(v))) bad++;
      }
      if (bad > 0) {
        issues.push({
          kind: "date_inconsistent",
          column: col.name,
          count: bad,
          severity: bad > rows.length * 0.05 ? "medium" : "low",
          label: `${col.name} — ${bad} dates illisibles`,
        });
      }
    }
  }

  return issues.sort((a, b) => severityRank(b.severity) - severityRank(a.severity));
}

function severityRank(s: "low" | "medium" | "high"): number {
  return s === "high" ? 3 : s === "medium" ? 2 : 1;
}

function detectOutliersIQR(values: number[]): { count: number; low: number; high: number } {
  if (values.length < 4) return { count: 0, low: 0, high: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  const q1 = q(0.25);
  const q3 = q(0.75);
  const iqr = q3 - q1;
  const low = q1 - 1.5 * iqr;
  const high = q3 + 1.5 * iqr;
  const count = values.filter((v) => v < low || v > high).length;
  return { count, low, high };
}

// ===== Cleaning actions =====

export function removeDuplicates(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  const seen = new Set<string>();
  const out: Record<string, unknown>[] = [];
  for (const r of rows) {
    const k = JSON.stringify(r);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}

export function dropRowsWithMissing(
  rows: Record<string, unknown>[],
  cols?: string[]
): Record<string, unknown>[] {
  return rows.filter((r) => {
    const target = cols ?? Object.keys(r);
    return target.every((c) => !isMissing(r[c]));
  });
}

export function imputeColumn(
  rows: Record<string, unknown>[],
  col: ColumnSchema,
  strategy: "mean" | "median" | "mode" | "zero" | "empty"
): Record<string, unknown>[] {
  let fill: unknown = "";
  if (col.type === "number") {
    const nums = rows.map((r) => toNum(r[col.name])).filter((v): v is number => v !== null);
    if (strategy === "mean") fill = nums.reduce((a, b) => a + b, 0) / Math.max(nums.length, 1);
    else if (strategy === "median") {
      const sorted = [...nums].sort((a, b) => a - b);
      fill = sorted[Math.floor(sorted.length / 2)] ?? 0;
    } else if (strategy === "zero") fill = 0;
    else if (strategy === "empty") fill = null;
    else fill = nums[0] ?? 0;
  } else {
    if (strategy === "mode") {
      const counts = new Map<string, number>();
      for (const r of rows) {
        const v = r[col.name];
        if (isMissing(v)) continue;
        const k = String(v);
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      fill = top ? top[0] : "";
    } else if (strategy === "empty") fill = null;
    else fill = "N/A";
  }
  return rows.map((r) =>
    isMissing(r[col.name]) ? { ...r, [col.name]: fill } : r
  );
}

export function trimStrings(rows: Record<string, unknown>[], col: string): Record<string, unknown>[] {
  return rows.map((r) => {
    const v = r[col];
    return typeof v === "string" ? { ...r, [col]: v.trim() } : r;
  });
}

export function normalizeCase(
  rows: Record<string, unknown>[],
  col: string,
  mode: "lower" | "upper" | "title"
): Record<string, unknown>[] {
  return rows.map((r) => {
    const v = r[col];
    if (typeof v !== "string") return r;
    let out = v.trim();
    if (mode === "lower") out = out.toLowerCase();
    else if (mode === "upper") out = out.toUpperCase();
    else
      out = out
        .toLowerCase()
        .replace(/\b\w/g, (m) => m.toUpperCase());
    return { ...r, [col]: out };
  });
}

export function removeOutliers(
  rows: Record<string, unknown>[],
  col: string
): Record<string, unknown>[] {
  const values = rows.map((r) => toNum(r[col])).filter((v): v is number => v !== null);
  const { low, high } = detectOutliersIQR(values);
  if (low === 0 && high === 0) return rows;
  return rows.filter((r) => {
    const v = toNum(r[col]);
    if (v === null) return true;
    return v >= low && v <= high;
  });
}

export function coerceTypes(
  rows: Record<string, unknown>[],
  col: ColumnSchema
): Record<string, unknown>[] {
  if (col.type === "number") {
    return rows.map((r) => {
      const n = toNum(r[col.name]);
      return n !== null ? { ...r, [col.name]: n } : r;
    });
  }
  if (col.type === "date") {
    return rows.map((r) => {
      const v = r[col.name];
      if (typeof v !== "string") return r;
      const t = Date.parse(v);
      return Number.isFinite(t) ? { ...r, [col.name]: new Date(t).toISOString().slice(0, 10) } : r;
    });
  }
  return rows;
}