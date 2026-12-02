import { useMemo, useState } from "react";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead, getSortHandler, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import LogViewLink, { breakable } from "@legacy/app/components/page-components/logs-details/logs-change-cell";
import { LOG_COLUMN_TIPS, logActionLabel } from "@legacy/constants/table-columns/logs-table-colmns.constant";
import { DATE_FORMAT_17 } from "@legacy/constants/datetime.constants";
import { LOG_ENTITY_TYPES, LOG_SOURCE_LABELS } from "@legacy/constants/logs.constants";
import type { ILogsData } from "@legacy/interfaces/logs/logs.interface";
import { getTitleCaseString } from "@legacy/utils";
import { convertUtcToTimezoneDate } from "@legacy/utils/datetime.utils";
import { cn } from "@/lib/utils";

interface LogsTableProps {
  rows: ILogsData[];
  isLoading?: boolean;
}

const dash = (value?: string | null) => (value ? value : "-");
/**
 * Long names like Anarix_B07XK2_SP_Broad_Match_US_Q4_Scale have no spaces. Table columns ignore max-width, so these
 * cells wrap inside a fixed-width box that may break anywhere (after an underscore first, see `breakable`).
 */
const WRAP = "whitespace-normal [overflow-wrap:anywhere]";
const timeOf = (r: ILogsData) => r.timestamp || r.changedAt;

const PINNABLE = ["entityType", "service", "changes", "from", "to", "through", "user", "timestamp"];

/** The value each column sorts by — what the cell shows, not the raw field. */
function sortValue(r: ILogsData, field: string): unknown {
  switch (field) {
    case "entity": return r.entityName || r.entityId;
    case "entityType": return r.entityType ? LOG_ENTITY_TYPES[r.entityType] ?? r.entityType : null;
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

/**
 * The change log, drawn like the rest of this app's tables (bordered card, muted header row, sortable head,
 * shared pagination). Its content comes from anarix-ui's Logs page: the same columns, labels and View links.
 */
export function LogsTable({ rows, isLoading = false }: LogsTableProps) {
  const [sortField, setSortField] = useState<string | null>("timestamp");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE);

  const sorted = useMemo(() => sortRows(rows, sortField, sortDirection, sortValue), [rows, sortField, sortDirection]);

  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);
  const onSort = getSortHandler(sortField, setSortField, sortDirection, (d) => { setSortDirection(d); setPage(1); });
  const head = (label: string) => <span title={LOG_COLUMN_TIPS[label]}>{label}</span>;
  const sp = { sortField, sortDirection, onSort, pinnedColumns, onPinToggle: handlePinToggle };
  /** Pinned column: sticky style + opaque background (header or body). */
  const pin = (field: string, className?: string, isHeader = false) => ({ style: ps(field), className: cn(className, pc(field, isHeader)) });

  return (
    <div className="np-app rounded-lg border border-border bg-card overflow-hidden">
      <Table>
        <TableHeader>
          <tr className="bg-card hover:bg-card">
            <SortableTableHead field="entity" isFixed className="min-w-[220px]" {...sp}>{head("Entity")}</SortableTableHead>
            <SortableTableHead field="entityType" {...sp} {...pin("entityType", "min-w-[130px]", true)}>{head("Entity Type")}</SortableTableHead>
            <SortableTableHead field="service" {...sp} {...pin("service", "min-w-[110px]", true)}>{head("Service")}</SortableTableHead>
            <SortableTableHead field="changes" {...sp} {...pin("changes", "min-w-[240px]", true)}>{head("Changes")}</SortableTableHead>
            <SortableTableHead field="from" {...sp} {...pin("from", "min-w-[180px]", true)}>{head("From")}</SortableTableHead>
            <SortableTableHead field="to" {...sp} {...pin("to", "min-w-[180px]", true)}>{head("To")}</SortableTableHead>
            <SortableTableHead field="through" {...sp} {...pin("through", "min-w-[180px]", true)}>{head("Through")}</SortableTableHead>
            <SortableTableHead field="user" {...sp} {...pin("user", "min-w-[140px]", true)}>{head("User")}</SortableTableHead>
            <SortableTableHead field="timestamp" {...sp} {...pin("timestamp", "min-w-[150px]", true)}>
              {head("Date & Time")}
            </SortableTableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 6 }, (_, i) => (
              <TableRow key={i} className="hover:bg-transparent">
                <TableCell colSpan={9}><div className="h-4 w-full animate-pulse rounded bg-muted" /></TableCell>
              </TableRow>
            ))
          ) : pageRows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={9} className="py-12 text-center text-muted-foreground">No logs for this period.</TableCell>
            </TableRow>
          ) : (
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
                <TableRow key={`${(page - 1) * pageSize + i}-${time ?? ""}`} className="group align-top">
                  <TableCell>
                    <div className={cn(WRAP, "w-[220px] font-medium text-foreground")}>{dash(name)}</div>
                    {r.entityId && r.entityId !== name && <div className={cn(WRAP, "w-[220px] mt-0.5 text-xs text-muted-foreground")}>{r.entityId}</div>}
                  </TableCell>
                  <TableCell {...pin("entityType", "text-muted-foreground")}>
                    {r.entityType ? LOG_ENTITY_TYPES[r.entityType] ?? getTitleCaseString(r.entityType) : "-"}
                  </TableCell>
                  <TableCell {...pin("service", "text-muted-foreground")}>{r.service ? getTitleCaseString(r.service) : "-"}</TableCell>
                  <TableCell {...pin("changes")}>
                    <div className={cn(WRAP, "w-[240px] text-foreground")} title={label}>{label}</div>
                    <div className="mt-0.5 empty:hidden">
                      <LogViewLink data={r} className="text-xs font-medium text-primary hover:underline cursor-pointer" />
                    </div>
                  </TableCell>
                  <TableCell {...pin("from", showValues && from ? "font-medium text-foreground" : "text-muted-foreground")}>
                    <div className={cn(WRAP, "w-[200px]")}>{showValues && from ? breakable(String(from)) : "-"}</div>
                  </TableCell>
                  <TableCell {...pin("to", showValues && to ? "font-medium text-foreground" : "text-muted-foreground")}>
                    <div className={cn(WRAP, "w-[200px]")}>{showValues && to ? breakable(String(to)) : "-"}</div>
                  </TableCell>
                  <TableCell {...pin("through", "text-muted-foreground")}>
                    {r.editSource ? LOG_SOURCE_LABELS[r.editSource] ?? getTitleCaseString(r.editSource) : "-"}
                  </TableCell>
                  <TableCell {...pin("user", "text-muted-foreground")}>{dash(r.userName || r.userId)}</TableCell>
                  <TableCell {...pin("timestamp", "whitespace-nowrap")}>
                    {date ? (
                      <>
                        <div className="tabular-nums text-foreground">{date}</div>
                        {clock && <div className="mt-0.5 text-xs tabular-nums text-muted-foreground">{clock}</div>}
                      </>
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
