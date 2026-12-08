import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AmcPage } from "@/components/amc/AmcPage";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { HoldButton } from "@/components/motion/HoldButton";
import { Trash2 } from "lucide-react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { amcActions, useAmc } from "@/lib/amc/store";
import { amcHour, amcTimezoneLabel } from "@/lib/amc/format";
import { removeWithUndo, insertAt } from "@/lib/undo";
import { toast } from "@/lib/toast";
import type { AmcSchedule } from "@/data/mockAMC";

const timeDay = (s: AmcSchedule) => {
  const time = `${amcHour(s.scheduleTime)} ${amcTimezoneLabel(s.scheduleTimezone)}`;
  return s.scheduleFrequency === "Daily" ? time : `${s.scheduleStartDay} · ${time}`;
};

/** AMC › Schedules: queries that run on a repeat. Switch one on or off, delete it, or open it to run it again. */
export default function AMCSchedules() {
  const amc = useAmc();
  const navigate = useNavigate();
  const [search, setSearch] = usePersistentState("amc:schedules:search", "");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const t = useTableSortPin(["scheduleName", "scheduleFrequency", "timeDay", "scheduleStatus"]);

  const s = search.trim().toLowerCase();
  const rows = amc.schedules.filter((x) => x.instanceId === amc.instanceId && (!s || x.scheduleName.toLowerCase().includes(s) || x.workflowId.toLowerCase().includes(s)));
  const sorted = t.sort(rows, (r, f) => (f === "timeDay" ? r.scheduleTime : (r as unknown as Record<string, unknown>)[f]));
  const paged = sorted.slice((page - 1) * pageSize, page * pageSize);

  // Switching a schedule on or off is reversible, so it happens at once with an Undo.
  const setStatus = (row: AmcSchedule, on: boolean) => {
    amcActions.updateSchedule(row.id, { scheduleStatus: on });
    toast.success(on ? "Schedule switched on" : "Schedule switched off", {
      description: row.scheduleName,
      action: { label: "Undo", onClick: () => amcActions.updateSchedule(row.id, { scheduleStatus: !on }) },
    });
  };

  const remove = (row: AmcSchedule) => {
    const all = amc.schedules;
    const index = all.findIndex((x) => x.id === row.id);
    removeWithUndo({
      label: "Schedule deleted",
      detail: row.scheduleName,
      remove: () => amcActions.setSchedules(all.filter((x) => x.id !== row.id)),
      restore: () => amcActions.setSchedules(insertAt(all.filter((x) => x.id !== row.id), index, row)),
      restoredLabel: "Schedule restored",
    });
  };

  return (
    <AmcPage layout="fill">
      <DataTableToolbar searchValue={search} onSearchChange={(v) => { setSearch(v); setPage(1); }} searchPlaceholder="Search by schedule name or workflow ID" />
      <div data-table-frame data-table-fill className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <SortableTableHead field="workflowId" {...t.sp} isFixed className="sticky left-0 z-10 min-w-[260px] bg-card">Workflow ID</SortableTableHead>
              <SortableTableHead field="scheduleName" {...t.sp} {...t.pin("scheduleName", "min-w-[220px]", true)}>Schedule name</SortableTableHead>
              <SortableTableHead field="scheduleFrequency" {...t.sp} {...t.pin("scheduleFrequency", undefined, true)}>Frequency</SortableTableHead>
              <SortableTableHead field="timeDay" {...t.sp} {...t.pin("timeDay", "min-w-[160px]", true)}>Time / day</SortableTableHead>
              <SortableTableHead field="scheduleStatus" {...t.sp} {...t.pin("scheduleStatus", undefined, true)}>Status</SortableTableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((r) => (
              <TableRow key={r.id} className="group hover:bg-hover">
                <TableCell className="sticky left-0 z-10 bg-card font-mono text-xs text-muted-foreground transition-colors group-hover:bg-hover">{r.workflowId}</TableCell>
                <TableCell {...t.pin("scheduleName")}>
                  <button
                    type="button"
                    className="text-left font-medium text-foreground hover:text-primary hover:underline"
                    title="Open its settings to run it again"
                    onClick={() => navigate(`/amc/query-execution/${r.instanceId}/${r.workflowId}?executionId=${r.id}&executionType=Schedule`)}
                  >
                    {r.scheduleName}
                  </button>
                </TableCell>
                <TableCell {...t.pin("scheduleFrequency", "text-muted-foreground")}>{r.scheduleFrequency}</TableCell>
                <TableCell {...t.pin("timeDay", "tabular-nums text-muted-foreground")}>{timeDay(r)}</TableCell>
                <TableCell {...t.pin("scheduleStatus")}>
                  <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch checked={r.scheduleStatus} onCheckedChange={(v) => setStatus(r, v)} aria-label={`${r.scheduleName} on or off`} />
                    {r.scheduleStatus ? "On" : "Off"}
                  </label>
                </TableCell>
                <TableCell className="text-right">
                  <HoldButton variant="icon" hint="Hold to delete" aria-label={`Hold to delete ${r.scheduleName}`} onConfirm={() => remove(r)}>
                    <Trash2 className="h-4 w-4" />
                  </HoldButton>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 &&
              (search ? (
                <TableEmpty colSpan={6} kind="no-results" query={search} action={{ label: "Clear search", onClick: () => setSearch("") }} />
              ) : (
                <TableEmpty colSpan={6} title="No schedules yet" tip="Pick Schedule when you run a query and it repeats from here." action={{ label: "Go to queries", onClick: () => navigate("/amc/queries") }} />
              ))}
          </TableBody>
        </Table>
        <TablePagination page={page} pageSize={pageSize} totalItems={rows.length} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} />
      </div>
    </AmcPage>
  );
}
