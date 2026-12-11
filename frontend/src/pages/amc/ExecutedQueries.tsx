import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AmcPage } from "@/components/amc/AmcPage";
import { AmcStatus } from "@/components/amc/AmcStatus";
import { NameCell } from "@/components/status/StatusBadge";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { AnxInfo, AnxTrends } from "@/components/icons";
import { usePersistentState } from "@/hooks/usePersistentState";
import { amcQueryDefs, type AmcExecution } from "@/data/mockAMC";
import { useAmc } from "@/lib/amc/store";
import { amcDateRange, amcDateTime, amcIsDone } from "@/lib/amc/format";

const CATEGORY: Record<AmcExecution["executionCategory"], { label: string; tip: string }> = {
  AD_HOC: { label: "Ad hoc", tip: "Run once, by hand" },
  SCHEDULED: { label: "Scheduled", tip: "Run by a schedule" },
};
/** AmcStatus sized down for a name cell meta line. */
const AMC_META = "inline-flex [&_span]:text-2xs [&_span]:leading-none [&_svg]:h-3 [&_svg]:w-3";
const queryTitle = (workflowId: string) => amcQueryDefs.find((q) => q.workflowId === workflowId)?.title ?? workflowId;

/** AMC › Executed Queries: every run on this instance. A name re-opens the run's settings; View report opens the results. */
export default function AMCExecutedQueries() {
  const amc = useAmc();
  const navigate = useNavigate();
  const [search, setSearch] = usePersistentState("amc:executed:search", "");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  // Row actions (View report) only show in edit mode, as the first column.
  const [viewMode, setViewMode] = useState<"view" | "edit">("view");
  const editing = viewMode === "edit";
  const t = useTableSortPin(["query", "dateRange", "creationTime", "executionCategory"], { field: "creationTime", direction: "desc" });

  const rows = amc.executions.filter((e) => e.instanceId === amc.instanceId && (!search.trim() || e.executionName.toLowerCase().includes(search.trim().toLowerCase())));
  const sorted = t.sort(rows, (r, f) => (f === "query" ? queryTitle(r.workflowId) : f === "dateRange" ? r.timeWindowStart : (r as unknown as Record<string, unknown>)[f]));
  const paged = sorted.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AmcPage layout="fill">
      <DataTableToolbar searchValue={search} onSearchChange={(v) => { setSearch(v); setPage(1); }} searchPlaceholder="Search by execution name" showViewToggle viewMode={viewMode} onViewModeChange={setViewMode} />
      <div data-table-frame data-table-fill className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              {editing && <TableHead className="w-[120px] text-center">Actions</TableHead>}
              <SortableTableHead field="executionName" {...t.sp} isFixed className="sticky left-0 z-10 min-w-[200px] bg-card">Execution name</SortableTableHead>
              <SortableTableHead field="query" {...t.sp} {...t.pin("query", undefined, true)}>Query name</SortableTableHead>
              <SortableTableHead field="dateRange" {...t.sp} {...t.pin("dateRange", undefined, true)}>Date range</SortableTableHead>
              <SortableTableHead field="creationTime" {...t.sp} {...t.pin("creationTime", undefined, true)}>Submitted</SortableTableHead>
              <SortableTableHead field="executionCategory" {...t.sp} {...t.pin("executionCategory", undefined, true)}>Category</SortableTableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((e) => {
              const done = amcIsDone(e.status);
              return (
                <TableRow key={e.executionId} className="group hover:bg-hover">
                  {editing && (
                  <TableCell className="text-center">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="inline-flex">
                          <Button size="xs" variant="outline" className="gap-1.5" disabled={!done} onClick={() => navigate(`/amc/executed/report/${e.executionId}`)}>
                            <AnxTrends /> View report
                          </Button>
                        </span>
                      </TooltipTrigger>
                      {!done && <TooltipContent>The report opens once the run has succeeded</TooltipContent>}
                    </Tooltip>
                  </TableCell>
                  )}
                  <TableCell className="sticky left-0 z-10 bg-card transition-colors group-hover:bg-hover">
                    <NameCell
                      name={
                        <button
                          type="button"
                          className="text-left font-medium text-foreground hover:text-primary-text hover:underline"
                          title="Run again with these settings"
                          onClick={() => navigate(`/amc/query-execution/${e.instanceId}/${e.workflowId}?executionId=${e.executionId}&executionType=Once`)}
                        >
                          {e.executionName}
                        </button>
                      }
                      extra={[<span className={AMC_META}><AmcStatus status={e.status} reason={e.statusReason} /></span>]}
                    />
                  </TableCell>
                  <TableCell {...t.pin("query", "text-foreground")}>{queryTitle(e.workflowId)}</TableCell>
                  <TableCell {...t.pin("dateRange", "tabular-nums text-muted-foreground")}>{amcDateRange(e.timeWindowStart, e.timeWindowEnd)}</TableCell>
                  <TableCell {...t.pin("creationTime", "tabular-nums text-muted-foreground")}>{amcDateTime(e.creationTime)}</TableCell>
                  <TableCell {...t.pin("executionCategory", "text-muted-foreground")}>
                    <span className="inline-flex items-center gap-1">
                      {CATEGORY[e.executionCategory].label}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button type="button" className="text-faint hover:text-muted-foreground" aria-label={CATEGORY[e.executionCategory].tip}><AnxInfo className="h-3 w-3" /></button>
                        </TooltipTrigger>
                        <TooltipContent>{CATEGORY[e.executionCategory].tip}</TooltipContent>
                      </Tooltip>
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 &&
              (search ? (
                <TableEmpty colSpan={editing ? 6 : 5} kind="no-results" query={search} action={{ label: "Clear search", onClick: () => setSearch("") }} />
              ) : (
                <TableEmpty colSpan={editing ? 6 : 5} title="No queries run yet" tip="Run a query from Queries and it shows up here." action={{ label: "Go to queries", onClick: () => navigate("/amc/queries") }} />
              ))}
          </TableBody>
        </Table>
        <TablePagination page={page} pageSize={pageSize} totalItems={rows.length} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
      </div>
    </AmcPage>
  );
}
