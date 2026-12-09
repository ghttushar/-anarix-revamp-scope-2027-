import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AmcPage } from "@/components/amc/AmcPage";
import { AmcStatus } from "@/components/amc/AmcStatus";
import { NameCell } from "@/components/status/StatusBadge";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { usePersistentState } from "@/hooks/usePersistentState";
import { amcQueryDefs } from "@/data/mockAMC";
import { useAmc } from "@/lib/amc/store";
import { amcDateRange, amcDateTime } from "@/lib/amc/format";

const queryTitle = (id: string) => amcQueryDefs.find((q) => q.id === id)?.title ?? "—";
const sizeFmt = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** AmcStatus sized down for a name cell meta line. */
const AMC_META = "inline-flex [&_span]:text-2xs [&_span]:leading-none [&_svg]:h-3 [&_svg]:w-3";

/** AMC › Created Audiences: the audiences built on this instance, how big they are, and when they last refreshed. */
export default function AMCCreatedAudiences() {
  const amc = useAmc();
  const navigate = useNavigate();
  const [search, setSearch] = usePersistentState("amc:created-audiences:search", "");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const t = useTableSortPin(["audienceExecutionName", "dateRange", "creationTime", "audienceCount", "updatedAt"], { field: "creationTime", direction: "desc" });

  const s = search.trim().toLowerCase();
  const rows = amc.audiences.filter((a) => a.instanceId === amc.instanceId && (!s || a.audienceExecutionName.toLowerCase().includes(s)));
  const sorted = t.sort(rows, (r, f) => (f === "query" ? queryTitle(r.queryId) : f === "dateRange" ? r.timeWindowStart : (r as unknown as Record<string, unknown>)[f]));
  const paged = sorted.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AmcPage layout="fill">
      <DataTableToolbar searchValue={search} onSearchChange={(v) => { setSearch(v); setPage(1); }} searchPlaceholder="Search by audience name" />
      <div data-table-frame data-table-fill className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <SortableTableHead field="query" {...t.sp} isFixed className="sticky left-0 z-10 min-w-[220px] bg-card">Audience query</SortableTableHead>
              <SortableTableHead field="audienceExecutionName" {...t.sp} {...t.pin("audienceExecutionName", "min-w-[200px]", true)}>Audience name</SortableTableHead>
              <SortableTableHead field="dateRange" {...t.sp} {...t.pin("dateRange", "min-w-[220px]", true)}>Date range</SortableTableHead>
              <SortableTableHead field="creationTime" {...t.sp} {...t.pin("creationTime", "min-w-[160px]", true)}>Submitted</SortableTableHead>
              <SortableTableHead field="audienceCount" {...t.sp} {...t.pin("audienceCount", "text-right", true)} align="right">Audience size</SortableTableHead>
              <SortableTableHead field="updatedAt" {...t.sp} {...t.pin("updatedAt", "min-w-[160px]", true)}>Last refreshed</SortableTableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((a) => (
              <TableRow key={a.id} className="group hover:bg-hover">
                <TableCell className="sticky left-0 z-10 bg-card font-medium text-foreground transition-colors group-hover:bg-hover">{queryTitle(a.queryId)}</TableCell>
                <TableCell {...t.pin("audienceExecutionName", "text-foreground")}>
                  <NameCell name={a.audienceExecutionName} extra={[<span className={AMC_META}><AmcStatus status={a.audienceExecutionStatus} /></span>]} />
                </TableCell>
                <TableCell {...t.pin("dateRange", "tabular-nums text-muted-foreground")}>{amcDateRange(a.timeWindowStart, a.timeWindowEnd)}</TableCell>
                <TableCell {...t.pin("creationTime", "tabular-nums text-muted-foreground")}>{amcDateTime(a.creationTime)}</TableCell>
                <TableCell {...t.pin("audienceCount", "text-right tabular-nums text-foreground")} title={a.audienceCount ? a.audienceCount.toLocaleString() : "Not counted yet"}>
                  {a.audienceCount ? `~${sizeFmt.format(a.audienceCount)}` : "~"}
                </TableCell>
                <TableCell {...t.pin("updatedAt", "tabular-nums text-muted-foreground")}>{amcDateTime(a.updatedAt)}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 &&
              (search ? (
                <TableEmpty colSpan={6} kind="no-results" query={search} action={{ label: "Clear search", onClick: () => setSearch("") }} />
              ) : (
                <TableEmpty colSpan={6} title="No audiences created yet" tip="Create one from an audience query and it shows up here." action={{ label: "Go to audiences", onClick: () => navigate("/amc/audiences") }} />
              ))}
          </TableBody>
        </Table>
        <TablePagination page={page} pageSize={pageSize} totalItems={rows.length} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} />
      </div>
    </AmcPage>
  );
}
