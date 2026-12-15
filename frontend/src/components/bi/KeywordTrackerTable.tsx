import { useState } from "react";
import { format } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { COUNTRIES, type TrackerKeyword } from "@/data/mockBI";

interface KeywordTrackerTableProps {
  keywords: TrackerKeyword[];
  onActiveChange: (id: string, active: boolean) => void;
  /** Edit mode: the Tracking switches work and a tick column shows first (for the bulk actions). */
  editing?: boolean;
  ticked?: Set<string>;
  onTick?: (ids: string[], on: boolean) => void;
  empty: React.ReactNode;
}

const when = (iso: string) => format(new Date(iso), "MMM d, yyyy · HH:mm");

/** The tracked keywords: when each was added and changed, where and on which marketplaces it's tracked, and on/off (editable in edit mode). */
export function KeywordTrackerTable({ keywords, onActiveChange, editing = false, ticked, onTick, empty }: KeywordTrackerTableProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const t = useTableSortPin(["keyword"], { field: "createdAt", direction: "desc" });
  const rows = t.sort(keywords, (k, f) => (f === "channels" ? k.channels.length : (k as unknown as Record<string, unknown>)[f]));
  const visible = rows.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div data-table-frame className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
      <div data-table-fill className="flex min-h-0 flex-1 flex-col overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="bg-card hover:bg-card">
            {editing && (
              <TableHead className="w-10">
                <Checkbox
                  checked={visible.length > 0 && visible.every((k) => ticked?.has(k.id)) ? true : visible.some((k) => ticked?.has(k.id)) ? "indeterminate" : false}
                  onCheckedChange={(v) => onTick?.(visible.map((k) => k.id), !!v)}
                  aria-label="Tick every keyword on this page"
                />
              </TableHead>
            )}
            <SortableTableHead field="keyword" {...t.sp} {...t.pin("keyword", "min-w-[240px]", true)}>Keyword</SortableTableHead>
            <SortableTableHead field="createdAt" {...t.sp}>Added</SortableTableHead>
            <SortableTableHead field="updatedAt" {...t.sp}>Updated</SortableTableHead>
            <TableHead>Region</TableHead>
            <SortableTableHead field="channels" {...t.sp}>Marketplaces</SortableTableHead>
            <TableHead className="w-[96px] text-center">Tracking</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((k) => (
            <TableRow key={k.id} data-state={ticked?.has(k.id) ? "selected" : undefined} className="group data-[state=selected]:bg-selected">
              {editing && (
                <TableCell><Checkbox checked={!!ticked?.has(k.id)} onCheckedChange={(v) => onTick?.([k.id], !!v)} aria-label={`Tick ${k.keyword}`} /></TableCell>
              )}
              <TableCell {...t.pin("keyword", "font-medium")}>{k.keyword}</TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{when(k.createdAt)}</TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{when(k.updatedAt)}</TableCell>
              <TableCell>
                <span className="flex items-center gap-1">
                  {k.countries.map((c) => (
                    <span key={c} className="rounded bg-control px-1.5 py-px text-2xs font-medium text-muted-foreground" title={COUNTRIES[c]?.name ?? c}>
                      {c}
                    </span>
                  ))}
                </span>
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  {k.channels.map((c) => (
                    <span key={c} className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={c === "amazon" ? "Amazon" : "Walmart"}>
                      <MarketplaceMark marketplace={c} size={14} />
                      {c === "amazon" ? "Amazon" : "Walmart"}
                    </span>
                  ))}
                </span>
              </TableCell>
              <TableCell className="text-center">
                <Switch checked={k.isActive} onCheckedChange={(on) => onActiveChange(k.id, on)} disabled={!editing} className="disabled:cursor-default disabled:opacity-100" title={editing ? undefined : "Click Edit on the table toolbar to change tracking"} aria-label={`${k.isActive ? "Stop" : "Start"} tracking ${k.keyword}`} />
              </TableCell>
            </TableRow>
          ))}
          {keywords.length === 0 && empty}
        </TableBody>
      </Table>
      </div>
      <TablePagination page={page} pageSize={pageSize} totalItems={keywords.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
