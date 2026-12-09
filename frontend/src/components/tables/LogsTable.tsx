import { useMemo, useState } from "react";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead, getSortHandler, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { LogViewLink } from "@/components/logs/LogViewLink";
import { LOG_COLUMN_TIPS, logActionLabel } from "@legacy/constants/table-columns/logs-table-colmns.constant";
import { DATE_FORMAT_17 } from "@legacy/constants/datetime.constants";
import { LOG_ENTITY_TYPES, LOG_SOURCE_LABELS } from "@legacy/constants/logs.constants";
import type { ILogsData } from "@legacy/interfaces/logs/logs.interface";
import { getTitleCaseString } from "@legacy/utils";
import { convertUtcToTimezoneDate } from "@legacy/utils/datetime.utils";
import { cn } from "@/lib/utils";
import { NameCell } from "@/components/status/StatusBadge";
import { TableEmpty } from "@/components/kit/EmptyState";

interface LogsTableProps {
  rows: ILogsData[];
  isLoading?: boolean;
  /** What to show when no row matches (a filtered empty state with a way out). */
  empty?: React.ReactNode;
}

const dash = (value?: string | null) => (value ? value : "-");
/** Long values stay on one line, cut with "…"; the full text is on hover. */
const ONE_LINE = "block truncate";
const timeOf = (r: ILogsData) => r.timestamp || r.changedAt;

const PINNABLE = ["service", "changes", "from", "to", "through", "user", "timestamp"];

/** The value each column sorts by — what the cell shows, not the raw field. */
function sortValue(r: ILogsData, field: string): unknown {
  switch (field) {
    case "entity": return r.entityName || r.entityId;
    case "service": return r.service;
    case "changes": return logActionLabel(r);
    case "from": return r.action !== "DELETE" ? r.previousValue || r.from : null;
    case "to": return r.action !== "DELETE" ? r.value || r.to : null;
    case "through": return r.editSource ? LOG_SOURCE_LABELS[r.editSource] ?? r.editSource : null;
    case "user": return r.userName || r.userId;
    case "timestamp": { const t = timeOf(r); return t ? new Date(t).getTime() : null; }
    default: return null;
  }
}

const typeOf = (r: ILogsData) => (r.entityType ? LOG_ENTITY_TYPES[r.entityType] ?? getTitleCaseString(r.entityType) : null);

/**
 * The change log in the app's one table: the entity's type and id clubbed under its name (like every name cell),
 * one line per value with the full text on hover, the shared footer. Labels and View links come from anarix-ui.
 */
export function LogsTable({ rows, isLoading = false, empty }: LogsTableProps) {
  const [sortField, setSortField] = useState<string | null>("timestamp");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE);

  const sorted = useMemo(() => sortRows(rows, sortField, sortDirection, sortValue), [rows, sortField, sortDirection]);

  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);
  const onSort = getSortHandler(sortField, setSortField, sortDirection, (d) => { setSortDirection(d); setPage(1); });
  const head = (label: string) => <span title={LOG_COLUMN_TIPS[label]}>{label}</span>;
  const sp = { sortField, sortDirection, onSort, pinnedColumns, onPinToggle: handlePinToggle };
  /** Pinned column: sticky style + opaque background (header or body). */
  const pin = (field: string, className?: string, isHeader = false) => ({ style: ps(field), className: cn(className, pc(field, isHeader)) });

  return (
    <div data-table-frame className="rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <tr className="bg-card hover:bg-card">
            <SortableTableHead field="entity" isFixed className="min-w-[260px]" {...sp}>{head("Entity")}</SortableTableHead>
            <SortableTableHead field="service" {...sp} {...pin("service", "min-w-[110px]", true)}>{head("Service")}</SortableTableHead>
            <SortableTableHead field="changes" {...sp} {...pin("changes", "min-w-[260px]", true)}>{head("Changes")}</SortableTableHead>
            <SortableTableHead field="from" {...sp} {...pin("from", "min-w-[180px]", true)}>{head("From")}</SortableTableHead>
            <SortableTableHead field="to" {...sp} {...pin("to", "min-w-[180px]", true)}>{head("To")}</SortableTableHead>
            <SortableTableHead field="through" {...sp} {...pin("through", "min-w-[180px]", true)}>{head("Through")}</SortableTableHead>
            <SortableTableHead field="user" {...sp} {...pin("user", "min-w-[140px]", true)}>{head("User")}</SortableTableHead>
            <SortableTableHead field="timestamp" {...sp} {...pin("timestamp", "min-w-[150px]", true)}>
              {head("Date & Time")}
            </SortableTableHead>
          </tr>
        </TableHeader>
        <TableBody empty={empty}>
          {isLoading ? (
            Array.from({ length: 6 }, (_, i) => (
              <TableRow key={i} className="hover:bg-transparent">
                <TableCell colSpan={8}><div className="h-4 w-full animate-pulse rounded bg-muted" /></TableCell>
              </TableRow>
            ))
          ) : pageRows.length === 0 ? null : (
            pageRows.map((r, i) => {
              const name = r.entityName || r.entityId;
              const label = logActionLabel(r);
              const showValues = r.action !== "DELETE";
              const from = r.previousValue || r.from;
              const to = r.value || r.to;
              const time = timeOf(r);
              const [date, clock] = time
                ? convertUtcToTimezoneDate(time, DATE_FORMAT_17).split("|").map((part: string) => part.trim())
                : [null, null];
              return (
                <TableRow key={`${(page - 1) * pageSize + i}-${time ?? ""}`} className="group">
                  <TableCell>
                    <NameCell
                      className="w-[260px]"
                      name={<span className="font-medium text-foreground" title={name ?? undefined}>{dash(name)}</span>}
                      extra={[typeOf(r), r.entityId && r.entityId !== name ? <span title={r.entityId}>{r.entityId}</span> : null]}
                    />
                  </TableCell>
                  <TableCell {...pin("service", "text-muted-foreground")}>{r.service ? getTitleCaseString(r.service) : "-"}</TableCell>
                  <TableCell {...pin("changes")}>
                    <div className="flex w-[260px] min-w-0 flex-col gap-1">
                      <span className={cn(ONE_LINE, "text-foreground")} title={label}>{label}</span>
                      <span className="text-2xs leading-none empty:hidden">
                        <LogViewLink data={r} />
                      </span>
                    </div>
                  </TableCell>
                  <TableCell {...pin("from", showValues && from ? "font-medium text-foreground" : "text-muted-foreground")}>
                    <span className={cn(ONE_LINE, "w-[200px]")} title={showValues && from ? String(from) : undefined}>{showValues && from ? String(from) : "-"}</span>
                  </TableCell>
                  <TableCell {...pin("to", showValues && to ? "font-medium text-foreground" : "text-muted-foreground")}>
                    <span className={cn(ONE_LINE, "w-[200px]")} title={showValues && to ? String(to) : undefined}>{showValues && to ? String(to) : "-"}</span>
                  </TableCell>
                  <TableCell {...pin("through", "text-muted-foreground")}>
                    {r.editSource ? LOG_SOURCE_LABELS[r.editSource] ?? getTitleCaseString(r.editSource) : "-"}
                  </TableCell>
                  <TableCell {...pin("user", "text-muted-foreground")}>{dash(r.userName || r.userId)}</TableCell>
                  <TableCell {...pin("timestamp")}>
                    {date ? (
                      <div className="flex flex-col gap-1">
                        <span className="tabular-nums text-foreground">{date}</span>
                        {clock && <span className="text-2xs leading-none tabular-nums text-muted-foreground">{clock}</span>}
                      </div>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
      <TablePagination
        page={page}
        pageSize={pageSize}
        totalItems={sorted.length}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}
