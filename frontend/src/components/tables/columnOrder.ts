import { Children, isValidElement, type ReactNode } from "react";

/** The column a cell belongs to: its `data-col`, or a sortable head's `field`. Fixed heads never move. */
function columnOf(node: ReactNode): string | null {
  if (!isValidElement(node)) return null;
  const p = node.props as { "data-col"?: string; field?: string; isFixed?: boolean };
  return p.isFixed ? null : p["data-col"] ?? p.field ?? null;
}

/**
 * A row's cells in the order the Columns menu set (TableRow / TableTotalsRow `columns`): the visible columns' ids, in
 * order. Cells of a column that isn't listed are left out; cells with no column of their own (tick box, name, actions)
 * keep their place. The head, body and totals rows all take the same list, so they always line up.
 */
export function orderCells(children: ReactNode, columns: string[]): ReactNode {
  const cells = Children.toArray(children);
  const byColumn = new Map<string, ReactNode>();
  cells.forEach((c) => { const id = columnOf(c); if (id) byColumn.set(id, c); });
  const next = columns.map((id) => byColumn.get(id)).filter((c) => c !== undefined);
  const out: ReactNode[] = [];
  let placed = false;
  for (const c of cells) {
    if (!columnOf(c)) out.push(c);
    else if (!placed) { out.push(...next); placed = true; }
  }
  return out;
}

/** Put `id` before `before` (null = at the end). */
export function moveColumn(ids: string[], id: string, before: string | null): string[] {
  if (id === before) return ids;
  const rest = ids.filter((x) => x !== id);
  const at = before === null ? rest.length : rest.indexOf(before);
  return at < 0 ? ids : [...rest.slice(0, at), id, ...rest.slice(at)];
}

/** A saved order against today's columns: ones it doesn't know keep their usual place at the end. */
export function applyOrder<T extends { id: string }>(defs: T[], order: string[] | undefined): T[] {
  if (!order?.length) return defs;
  const rank = new Map(order.map((id, i) => [id, i]));
  return defs.map((d, i) => ({ d, k: rank.get(d.id) ?? order.length + i })).sort((a, b) => a.k - b.k).map((x) => x.d);
}
