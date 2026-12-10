import type { ReactNode } from "react";
import { TableCell, TableRow } from "@/components/ui/table";

/**
 * Group by (page bar): rows of a group sit together, groups in `order` (others after, A→Z); the table's own sort still
 * orders the rows inside a group. Returns the reordered rows and each group's size (for its header row).
 */
export function groupSort<T>(rows: T[], keyOf: ((r: T) => string) | null, order: string[] = []) {
  const counts = new Map<string, number>();
  if (!keyOf) return { rows, counts };
  rows.forEach((r) => counts.set(keyOf(r), (counts.get(keyOf(r)) ?? 0) + 1));
  const rank = (k: string) => {
    const i = order.indexOf(k);
    return i < 0 ? order.length : i;
  };
  const sorted = rows
    .map((r, i) => ({ r, i, k: keyOf(r) }))
    .sort((a, b) => rank(a.k) - rank(b.k) || a.k.localeCompare(b.k) || a.i - b.i)
    .map((x) => x.r);
  return { rows: sorted, counts };
}

/** A thin row that opens a group: its label and how many rows it has (across every page). */
export function GroupHeaderRow({ label, count, colSpan, noun = "row" }: { label: ReactNode; count: number; colSpan: number; noun?: string }) {
  return (
    <TableRow className="bg-muted/40 hover:bg-muted/40" data-group-row>
      <TableCell colSpan={colSpan} className="py-1.5">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        <span className="ml-2 text-2xs tabular-nums text-muted-foreground">
          {count} {noun}
          {count === 1 ? "" : "s"}
        </span>
      </TableCell>
    </TableRow>
  );
}

/** Interleave group header rows into a page of rows: a header before the first row of each group on the page. */
export function withGroupHeaders<T>(pageRows: T[], keyOf: ((r: T) => string) | null, render: (r: T) => ReactNode, header: (key: string) => ReactNode): ReactNode[] {
  if (!keyOf) return pageRows.map(render);
  const out: ReactNode[] = [];
  let last: string | null = null;
  pageRows.forEach((r) => {
    const k = keyOf(r);
    if (k !== last) {
      out.push(header(k));
      last = k;
    }
    out.push(render(r));
  });
  return out;
}
