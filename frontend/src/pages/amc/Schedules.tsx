import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AmcPage } from "@/components/amc/AmcPage";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusBulkAction } from "@/components/advertising/StatusBulkAction";
import { AnxPause, AnxPlay } from "@/components/icons";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { HoldButton } from "@/components/motion/HoldButton";
import { Trash2 } from "lucide-react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { amcActions, useAmc } from "@/lib/amc/store";
import { amcHour, amcTimezoneLabel } from "@/lib/amc/format";
import { removeWithUndo } from "@/lib/undo";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { NameCell, ToneMark } from "@/components/status/StatusBadge";
import type { AmcSchedule } from "@/data/mockAMC";

const timeDay = (s: AmcSchedule) => {
  const time = `${amcHour(s.scheduleTime)} ${amcTimezoneLabel(s.scheduleTimezone)}`;
  return s.scheduleFrequency === "Daily" ? time : `${s.scheduleStartDay} · ${time}`;
};

/**
 * AMC › Schedules: queries that run on a repeat. Open one to run it again. Switching on/off and deleting happen in edit
 * mode only: tick schedules, then Status (On / Off) or Delete in the Bulk actions strip.
 */
export default function AMCSchedules() {
  const amc = useAmc();
  const navigate = useNavigate();
  const [search, setSearch] = usePersistentState("amc:schedules:search", "");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  // Nothing changes outside edit mode; edit mode adds tick boxes and the bulk actions.
  const [viewMode, setViewModeState] = useState<"view" | "edit">("view");
  const editing = viewMode === "edit";
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const setViewMode = (m: "view" | "edit") => { setViewModeState(m); if (m === "view") setTicked(new Set()); };
  const t = useTableSortPin(["scheduleName", "scheduleFrequency", "timeDay"]);

  const s = search.trim().toLowerCase();
  const rows = amc.schedules.filter((x) => x.instanceId === amc.instanceId && (!s || x.scheduleName.toLowerCase().includes(s) || x.workflowId.toLowerCase().includes(s)));
  const sorted = t.sort(rows, (r, f) => (f === "timeDay" ? r.scheduleTime : (r as unknown as Record<string, unknown>)[f]));
  const paged = sorted.slice((page - 1) * pageSize, page * pageSize);

  // Switching schedules on or off is reversible, so it happens at once with an Undo.
  const setStatus = (ids: string[], on: boolean) => {
    const before = new Map(amc.schedules.filter((x) => ids.includes(x.id)).map((x) => [x.id, x.scheduleStatus]));
    ids.forEach((id) => amcActions.updateSchedule(id, { scheduleStatus: on }));
    toast.success(`${ids.length} schedule${ids.length === 1 ? "" : "s"} switched ${on ? "on" : "off"}`, {
      action: { label: "Undo", onClick: () => before.forEach((v, id) => amcActions.updateSchedule(id, { scheduleStatus: v })) },
    });
  };

  const removeTicked = () => {
    const all = amc.schedules;
    const ids = new Set(ticked);
    removeWithUndo({
      label: `${ids.size} schedule${ids.size === 1 ? "" : "s"} deleted`,
      remove: () => { amcActions.setSchedules(all.filter((x) => !ids.has(x.id))); setTicked(new Set()); },
      restore: () => amcActions.setSchedules(all),
      restoredLabel: "Schedules restored",
    });
  };
  const tick = (id: string, on: boolean) => setTicked((p) => { const n = new Set(p); if (on) n.add(id); else n.delete(id); return n; });
  const pageAll = paged.length > 0 && paged.every((r) => ticked.has(r.id));
  const pageSome = paged.some((r) => ticked.has(r.id));
  const none = ticked.size === 0;
  const hint = none ? "Tick schedules first" : `Applies to ${ticked.size} schedule${ticked.size === 1 ? "" : "s"}`;

  return (
    <AmcPage layout="fill">
      <DataTableToolbar searchValue={search} onSearchChange={(v) => { setSearch(v); setPage(1); }} searchPlaceholder="Search by schedule name or workflow ID" showViewToggle viewMode={viewMode} onViewModeChange={setViewMode}
        selection={{
          count: ticked.size,
          total: rows.length,
          onClear: () => setTicked(new Set()),
          onSelectAll: () => setTicked(new Set(rows.map((r) => r.id))),
          actions: (
            <>
              <StatusBulkAction<"on" | "off">
                none={none}
                hint={hint}
                onSelect={(v) => setStatus([...ticked], v === "on")}
                options={[{ value: "on", label: "On", icon: AnxPlay, tone: "on" }, { value: "off", label: "Off", icon: AnxPause, tone: "off" }]}
              />
              <HoldButton aria-label="Hold to delete the ticked schedules" disabled={none} onConfirm={removeTicked}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </HoldButton>
            </>
          ),
        }}
      />
      <div data-table-frame data-table-fill className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              {editing && (
                <TableHead className="w-10">
                  <Checkbox checked={pageAll ? true : pageSome ? "indeterminate" : false} onCheckedChange={(v) => setTicked((p) => { const n = new Set(p); paged.forEach((r) => (v ? n.add(r.id) : n.delete(r.id))); return n; })} aria-label="Tick every schedule on this page" />
                </TableHead>
              )}
              <SortableTableHead field="workflowId" {...t.sp} isFixed className="sticky left-0 z-10 min-w-[260px] bg-card">Workflow ID</SortableTableHead>
              <SortableTableHead field="scheduleName" {...t.sp} {...t.pin("scheduleName", "min-w-[220px]", true)}>Schedule name</SortableTableHead>
              <SortableTableHead field="scheduleFrequency" {...t.sp} {...t.pin("scheduleFrequency", undefined, true)}>Frequency</SortableTableHead>
              <SortableTableHead field="timeDay" {...t.sp} {...t.pin("timeDay", "min-w-[160px]", true)}>Time / day</SortableTableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((r) => (
              <TableRow key={r.id} data-state={ticked.has(r.id) ? "selected" : undefined} className="group hover:bg-hover data-[state=selected]:bg-selected">
                {editing && (
                <TableCell>
                  <Checkbox checked={ticked.has(r.id)} onCheckedChange={(v) => tick(r.id, !!v)} aria-label={`Tick ${r.scheduleName}`} />
                </TableCell>
                )}
                <TableCell className="sticky left-0 z-10 bg-card font-mono text-xs text-muted-foreground transition-colors group-hover:bg-hover">{r.workflowId}</TableCell>
                <TableCell {...t.pin("scheduleName")}>
                  <NameCell
                    name={
                      <button
                        type="button"
                        className="text-left font-medium text-foreground hover:text-primary-text hover:underline"
                        title="Open its settings to run it again"
                        onClick={() => navigate(`/amc/query-execution/${r.instanceId}/${r.workflowId}?executionId=${r.id}&executionType=Schedule`)}
                      >
                        {r.scheduleName}
                      </button>
                    }
                    extra={[
                      // The switch is drawn at half size, the height of the meta line (it animates in rem, so it is scaled rather than resized).
                      <label className={cn("inline-flex items-center gap-1.5", editing ? "cursor-pointer" : "cursor-default")} title={editing ? undefined : "Click Edit on the table toolbar to switch it on or off"}>
                        <span className="relative inline-block h-3 w-[1.4rem]">
                          <Switch
                            checked={r.scheduleStatus}
                            onCheckedChange={(v) => setStatus([r.id], v)}
                            disabled={!editing}
                            aria-label={`${r.scheduleName} on or off`}
                            className="absolute left-0 top-0 origin-top-left scale-50 disabled:cursor-default disabled:opacity-100"
                          />
                        </span>
                        <ToneMark status={r.scheduleStatus ? "on" : "off"} label={r.scheduleStatus ? "On" : "Off"} tone={r.scheduleStatus ? "positive" : "faint"} />
                      </label>,
                    ]}
                  />
                </TableCell>
                <TableCell {...t.pin("scheduleFrequency", "text-muted-foreground")}>{r.scheduleFrequency}</TableCell>
                <TableCell {...t.pin("timeDay", "tabular-nums text-muted-foreground")}>{timeDay(r)}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 &&
              (search ? (
                <TableEmpty colSpan={editing ? 5 : 4} kind="no-results" query={search} action={{ label: "Clear search", onClick: () => setSearch("") }} />
              ) : (
                <TableEmpty colSpan={editing ? 5 : 4} title="No schedules yet" tip="Pick Schedule when you run a query and it repeats from here." action={{ label: "Go to queries", onClick: () => navigate("/amc/queries") }} />
              ))}
          </TableBody>
        </Table>
        <TablePagination page={page} pageSize={pageSize} totalItems={rows.length} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} />
      </div>
    </AmcPage>
  );
}
