import { useState, type ReactNode } from "react";
import { isPicked } from "@/lib/adPickerItems";
import { SortableTableHead, usePinning } from "@/components/tables/SortableTableHead";
import { applyOrder } from "@/components/tables/columnOrder";
import { sortRows } from "@/components/tables/sortRows";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableTotalsRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { cn } from "@/lib/utils";
import { AD_COLUMNS, isActiveStatus, isLockedStatus, type AdTab } from "@/lib/adTableConfig";
import { TablePagination } from "./TablePagination";

/**
 * The props every Campaign Manager table takes (CampaignTable has the same set): the page owns the rows, edit mode,
 * selection, edits, hidden columns and sort, so one toolbar (useAdTableToolbar) drives every level and tab alike.
 */
export interface AdTableProps<T extends { id: string }> {
  /** The rows (the page owns them so edits stick); defaults to the level's mock rows. */
  rows?: T[];
  searchQuery?: string;
  /** Rows kept in the page bar's multi-select search; empty = all rows. */
  pickedIds?: string[];
  /** The toolbar's applied filters, as a row test (rows failing it are hidden). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rowFilter?: (row: any) => boolean;
  showDeltas?: boolean;
  viewMode?: "view" | "edit";
  hiddenColumns?: Set<string>;
  /** Every column id in the order the Columns menu set. */
  columnOrder?: string[];
  /** Edit-mode selection. */
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  /** Edit mode: rows with unsaved changes. */
  editedIds?: Set<string>;
  onRowUpdate?: (id: string, updates: Partial<T>) => void;
  onRowClick?: (row: T) => void;
  /** Sort, shared with the toolbar's Sort menu (header clicks and the menu move the same state). */
  sortField?: string | null;
  sortDirection?: "asc" | "desc";
  onSortChange?: (field: string | null, direction: "asc" | "desc") => void;
}

export interface CellCtx<T> {
  isEdit: boolean;
  /** Edit a field of this row (marks it edited). */
  update: (updates: Partial<T>) => void;
  /** A right-aligned figure with its delta under it (when deltas are on). */
  num: (formatted: string, metric: string) => ReactNode;
}

export interface AdCell<T> {
  cell: (row: T, ctx: CellCtx<T>) => ReactNode;
  /** The figure in the totals row (formatted); its delta always shows. */
  total?: string;
  /** What sorting by this column compares (default: row[columnId]). */
  sortValue?: (row: T) => unknown;
  cellClassName?: string;
}

interface AdEntityTableProps<T extends { id: string; status?: string }> extends AdTableProps<T> {
  tab: AdTab;
  rows: T[];
  /** How to draw each column of AD_COLUMNS[tab] (the Active column is drawn here). */
  cells: Record<string, AdCell<T>>;
  /** Text the search matches against. */
  searchText: (row: T) => string;
  /** "ad groups", for the totals label. */
  noun: string;
  defaultPageSize?: number;
}

/** A number field for edit mode, in CampaignTable's look; commits on blur only when the value changed. */
export function EditNumber({ value, onCommit, step = 0.01, suffix, label, className }: { value: number; onCommit: (v: number) => void; step?: number; suffix?: string; label: string; className?: string }) {
  return (
    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <Input
        key={value}
        type="number"
        step={step}
        min={0}
        defaultValue={value}
        aria-label={label}
        className={cn("h-8 w-[90px] text-right text-xs", className)}
        onBlur={(e) => {
          const next = parseFloat(e.target.value);
          if (Number.isFinite(next) && next !== value) onCommit(Math.max(0, next));
        }}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
      />
      {suffix && <span className="text-muted-foreground">{suffix}</span>}
    </div>
  );
}

/** A switch cell: read-only in view mode, live in edit mode. */
export function EditSwitch({ checked, isEdit, onChange, label }: { checked: boolean; isEdit: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <span className="inline-flex" onClick={(e) => isEdit && e.stopPropagation()}>
      <Switch checked={checked} disabled={!isEdit} onCheckedChange={onChange} aria-label={label} />
    </span>
  );
}

/**
 * The one table every Campaign Manager level below Campaigns uses (ad groups, product ads, keywords, product targets,
 * search terms, page types, platforms). It follows CampaignTable exactly: in edit mode a selection column and (for
 * rows with a status) an Active switch lead the row, the frame carries data-edit-mode, changed rows data-edited.
 */
export function AdEntityTable<T extends { id: string; status?: string }>({
  tab, rows, cells, searchText, noun, defaultPageSize = 25,
  searchQuery = "", pickedIds, rowFilter, showDeltas = false,
  viewMode = "view", hiddenColumns, columnOrder, selectedIds, onSelectionChange, editedIds, onRowUpdate, onRowClick,
  sortField: sortFieldProp, sortDirection: sortDirectionProp, onSortChange,
}: AdEntityTableProps<T>) {
  const isEdit = viewMode === "edit";
  const columns = applyOrder(AD_COLUMNS[tab], columnOrder).filter((c) => !hiddenColumns?.has(c.id) && (!c.editOnly || isEdit) && (c.id === "active" ? isEdit : !!cells[c.id]));
  const pinnable = AD_COLUMNS[tab].filter((c) => !c.fixed && !c.editOnly).map((c) => c.id);
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(pinnable);

  // Sort: controlled by the page (shared with the toolbar) when given, else local.
  const [localSort, setLocalSort] = useState<{ field: string | null; dir: "asc" | "desc" }>({ field: null, dir: "asc" });
  const controlled = onSortChange !== undefined;
  const sortField = controlled ? sortFieldProp ?? null : localSort.field;
  const sortDirection = controlled ? sortDirectionProp ?? "asc" : localSort.dir;
  const setSort = (field: string | null, dir: "asc" | "desc") => (controlled ? onSortChange!(field, dir) : setLocalSort({ field, dir }));
  const handleSort = (field: string) => {
    if (sortField === field) {
      if (sortDirection === "desc") setSort(null, "asc");
      else setSort(field, "desc");
    } else setSort(field, "asc");
  };

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const q = searchQuery.toLowerCase();
  const filtered = rows.filter((row) => isPicked(pickedIds, row.id) && (!rowFilter || rowFilter(row)) && searchText(row).toLowerCase().includes(q));
  const sorted = sortRows(filtered, sortField, sortDirection, (row, field) => {
    const get = cells[field]?.sortValue;
    return get ? get(row) : (row as unknown as Record<string, unknown>)[field];
  });
  const paginated = sorted.slice((page - 1) * pageSize, page * pageSize);

  const sp = { sortField, sortDirection, onSort: handleSort, pinnedColumns, onPinToggle: handlePinToggle };
  const selectable = isEdit && !!onSelectionChange;
  const stickyBody = "sticky z-10 bg-card transition-colors group-hover:bg-hover";

  const num = (id: string) => (formatted: string, metric: string) => (
    <div className="flex flex-col items-end">
      <span className="text-foreground">{formatted}</span>
      {showDeltas && <DeltaBadge value={getDelta(id, metric)} />}
    </div>
  );

  const firstDataColumn = columns.find((c) => c.id !== "active");

  return (
    <div data-table-frame data-edit-mode={isEdit || undefined} className="rounded-lg border border-border bg-card">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              {selectable && (
                <TableHead className="sticky z-10 w-10 bg-card">
                  <Checkbox
                    aria-label="Select every row on this page"
                    checked={paginated.length > 0 && paginated.every((r) => selectedIds?.has(r.id))}
                    onCheckedChange={(checked) => {
                      const next = new Set(selectedIds);
                      paginated.forEach((r) => (checked ? next.add(r.id) : next.delete(r.id)));
                      onSelectionChange!(next);
                    }}
                  />
                </TableHead>
              )}
              {columns.map((c) => {
                if (c.id === "active") return <TableHead key={c.id} className="sticky z-10 w-16 bg-card">Active</TableHead>;
                const align = c.align ?? "left";
                const alignClass = align === "right" ? "text-right" : align === "center" ? "text-center" : undefined;
                if (c.noSort) return <TableHead key={c.id} className={cn(alignClass, c.width)}>{c.label}</TableHead>;
                return c.fixed ? (
                  <SortableTableHead key={c.id} field={c.id} {...sp} isFixed align={align} className={cn(c.width, "sticky z-10 bg-card")}>{c.label}</SortableTableHead>
                ) : (
                  <SortableTableHead key={c.id} field={c.id} {...sp} align={align} className={cn(alignClass, c.width, pc(c.id, true))} style={ps(c.id)}>{c.label}</SortableTableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.map((row) => {
              const ctx: CellCtx<T> = { isEdit, update: (u) => onRowUpdate?.(row.id, u), num: num(row.id) };
              return (
                <TableRow
                  key={row.id}
                  data-edited={isEdit && editedIds?.has(row.id) ? "" : undefined}
                  className={cn("group transition-colors", onRowClick && "cursor-pointer hover:bg-hover")}
                  onClick={() => onRowClick?.(row)}
                >
                  {selectable && (
                    <TableCell className={stickyBody} onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        aria-label="Select row"
                        checked={selectedIds?.has(row.id) || false}
                        onCheckedChange={(checked) => {
                          const next = new Set(selectedIds);
                          if (checked) next.add(row.id); else next.delete(row.id);
                          onSelectionChange!(next);
                        }}
                      />
                    </TableCell>
                  )}
                  {columns.map((c) => {
                    if (c.id === "active") {
                      const status = row.status ?? "live";
                      return (
                        <TableCell key={c.id} className={stickyBody} onClick={(e) => e.stopPropagation()}>
                          <Switch
                            aria-label="Active"
                            checked={isActiveStatus(status)}
                            disabled={isLockedStatus(status)}
                            onCheckedChange={(on) => onRowUpdate?.(row.id, { status: on ? "live" : "paused" } as Partial<T>)}
                          />
                        </TableCell>
                      );
                    }
                    const def = cells[c.id];
                    const alignClass = c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : undefined;
                    return c.fixed ? (
                      <TableCell key={c.id} className={cn(stickyBody, "font-medium", def.cellClassName)}>{def.cell(row, ctx)}</TableCell>
                    ) : (
                      <TableCell key={c.id} style={ps(c.id)} className={cn(alignClass, def.cellClassName, pc(c.id))}>{def.cell(row, ctx)}</TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter data-totals-foot>
            <TableTotalsRow>
              {selectable && <TableCell className="sticky z-10 bg-card" />}
              {columns.map((c) => {
                if (c.id === "active") return <TableCell key={c.id} className="sticky z-10 bg-card" />;
                if (c === firstDataColumn) {
                  return <TableCell key={c.id} className={cn(c.fixed && "sticky z-10 bg-card", "whitespace-nowrap")}>Total ({filtered.length} {noun})</TableCell>;
                }
                const total = cells[c.id]?.total;
                return (
                  <TableCell key={c.id} style={ps(c.id)} className={cn(c.align === "right" && "text-right", pc(c.id))}>
                    {total !== undefined && (
                      <div className="flex flex-col items-end">
                        <span className="text-foreground">{total}</span>
                        <DeltaBadge value={getDelta("total", c.id)} />
                      </div>
                    )}
                  </TableCell>
                );
              })}
            </TableTotalsRow>
          </TableFooter>
        </Table>
      </div>
      <TablePagination page={page} pageSize={pageSize} totalItems={filtered.length} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
    </div>
  );
}

export const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);
export const formatPercent = (value: number) => `${value.toFixed(2)}%`;

/** The performance figures a row carries (some levels derive sales / ROAS / ACOS). */
export interface PerfFigures {
  impressions?: number; clicks?: number; ctr?: number; adUnits?: number; cvr?: number; cpc?: number;
  adSpend?: number; adSales?: number; roas?: number; acos?: number;
}
const PERF_FORMAT: Record<keyof PerfFigures, "number" | "percent" | "currency" | "decimal"> = {
  impressions: "number", clicks: "number", adUnits: "number", ctr: "percent", cvr: "percent", acos: "percent",
  cpc: "currency", adSpend: "currency", adSales: "currency", roas: "decimal",
};

/** The metric columns (Impressions … ACOS) for a level: the figure with its delta, the total, and the sort value. */
export function perfCells<T extends { id: string }>(
  formatCurrency: (n: number) => string,
  totals: PerfFigures,
  read: (row: T) => PerfFigures = (row) => row as unknown as PerfFigures,
): Record<string, AdCell<T>> {
  const fmt = (key: keyof PerfFigures, v: number | undefined) => {
    if (v === undefined) return "—";
    const f = PERF_FORMAT[key];
    return f === "number" ? formatNumber(v) : f === "percent" ? formatPercent(v) : f === "currency" ? formatCurrency(v) : v.toFixed(2);
  };
  return Object.fromEntries(
    (Object.keys(PERF_FORMAT) as (keyof PerfFigures)[]).map((key) => [
      key,
      {
        cell: (row: T, ctx: CellCtx<T>) => ctx.num(fmt(key, read(row)[key]), key),
        total: totals[key] === undefined ? undefined : fmt(key, totals[key]),
        sortValue: (row: T) => read(row)[key],
      } satisfies AdCell<T>,
    ]),
  );
}
