import { useState } from "react";
import { getSortHandler, usePinning } from "./SortableTableHead";
import { cn } from "@/lib/utils";

// Value-aware row sorting for tables whose cells hold display strings ("$1,234", "12.5%", "Mar 4, 2026",
// "1.2K") as well as plain numbers/text. Pairs with SortableTableHead's sort state (sortField + sortDirection).

const NUMERIC = /^[-+]?[$€£₹]?\s*[-+]?[\d,]*\.?\d+\s*(%|x|[kKmMbB])?$/;

/** Turns a cell value into something comparable: a number when it reads as one, else a timestamp, else text. */
export function sortKey(value: unknown): number | string | null {
  if (value == null || value === "" || value === "—" || value === "-") return null;
  if (typeof value === "number") return Number.isNaN(value) ? null : value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value instanceof Date) return value.getTime();
  const s = String(value).trim();
  if (NUMERIC.test(s)) {
    const neg = s.includes("-");
    const num = parseFloat(s.replace(/[^\d.]/g, ""));
    if (!Number.isNaN(num)) {
      const suffix = s.slice(-1).toLowerCase();
      const mult = suffix === "k" ? 1e3 : suffix === "m" ? 1e6 : suffix === "b" ? 1e9 : 1;
      return (neg ? -num : num) * mult;
    }
  }
  // Dates ("2026-03-04", "Mar 4, 2026", "Mar 4, 2026 10:30 AM") — only when the string has a digit
  if (/\d/.test(s) && /[a-z]{3}|\d{4}-\d{2}/i.test(s)) {
    const t = Date.parse(s);
    if (!Number.isNaN(t)) return t;
  }
  return s.toLowerCase();
}

export function compareValues(a: unknown, b: unknown): number {
  const ka = sortKey(a);
  const kb = sortKey(b);
  if (ka == null && kb == null) return 0;
  if (ka == null) return 1;
  if (kb == null) return -1;
  if (typeof ka === "number" && typeof kb === "number") return ka - kb;
  return String(ka).localeCompare(String(kb), undefined, { numeric: true });
}

/**
 * Returns a sorted copy of `rows`. `getValue` maps a row + field to the value to compare
 * (defaults to `row[field]`). Empty values always sink to the bottom.
 */
export function sortRows<T>(
  rows: T[],
  sortField: string | null,
  sortDirection: "asc" | "desc",
  getValue: (row: T, field: string) => unknown = (row, field) => (row as unknown as Record<string, unknown>)[field],
): T[] {
  if (!sortField) return rows;
  const dir = sortDirection === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = getValue(a, sortField);
    const vb = getValue(b, sortField);
    const ka = sortKey(va);
    const kb = sortKey(vb);
    if (ka == null || kb == null) return compareValues(va, vb); // nulls last regardless of direction
    return compareValues(va, vb) * dir;
  });
}

/**
 * Sort + pin state for a table, wired for SortableTableHead:
 *   const t = useTableSortPin(["size", "createdAt"]);
 *   <SortableTableHead field="size" {...t.sp} {...t.pin("size", "text-right", true)}>Size</SortableTableHead>
 *   <TableCell {...t.pin("size", "text-right")}>…</TableCell>
 *   const rows = t.sort(filtered, (row, field) => …);
 * Sorting cycles asc → desc → off. Fields not in `pinnable` (fixed identity columns) sort but never pin.
 */
export function useTableSortPin(pinnable: string[], defaultSort: { field: string | null; direction?: "asc" | "desc" } = { field: null }) {
  const [sortField, setSortField] = useState<string | null>(defaultSort.field);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">(defaultSort.direction ?? "asc");
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(pinnable);
  const onSort = getSortHandler(sortField, setSortField, sortDirection, setSortDirection);
  const sp = { sortField, sortDirection, onSort, pinnedColumns, onPinToggle: handlePinToggle };
  /** Sticky style + opaque background for a pinned column's header (isHeader) or body/footer cell. */
  const pin = (field: string, className?: string, isHeader = false) => ({
    style: ps(field),
    className: cn(className, pc(field, isHeader)) || undefined,
  });
  const sort = <T,>(rows: T[], getValue?: (row: T, field: string) => unknown) => sortRows(rows, sortField, sortDirection, getValue);
  return { sortField, sortDirection, sp, pin, sort, pinnedColumns };
}
