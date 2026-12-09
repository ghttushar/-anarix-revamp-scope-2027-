import { useState, useEffect } from "react";
import { removeWithUndo, insertAt } from "@/lib/undo";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { useLocation, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { HourlyHeatmap } from "@/components/dayparting/HourlyHeatmap";
import { HistoryTable } from "@/components/dayparting/HistoryTable";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { CreateSchedulePanel } from "@/components/panels/CreateSchedulePanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { HoldButton } from "@/components/motion/HoldButton";
import { StatusMarks } from "@/components/status/StatusBadge";
import { Calendar, Clock, Plus, Pause, Play, Trash2 } from "lucide-react";
import { hourlyData, dayPartingCampaigns, schedules as initialSchedules, executionHistory } from "@/data/mockDayParting";
import { MetricType, DayPartingSchedule } from "@/types/dayparting";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { useActivePanel } from "@/contexts/ActivePanelContext";
import { useFilter } from "@/contexts/FilterContext";
import { SortableTableHead, usePinning, sortData, getSortHandler } from "@/components/tables/SortableTableHead";
import { TablePagination } from "@/components/tables/TablePagination";
import { format } from "date-fns";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";

const NumCell = ({ formatted, id, metric, show, className }: { formatted: string; id: string; metric: string; show: boolean; className?: string }) => (
  <div className="flex flex-col items-end">
    <span className={className}>{formatted}</span>
    {show && <DeltaBadge value={getDelta(id, metric)} />}
  </div>
);

const PINNABLE_FIELDS = ["name", "budget", "spend", "revenue", "roas", "nextRun"];

const ACTION_LABELS: Record<string, string> = {
  pause: "Pause",
  reduce_budget: "Reduce Budget",
  increase_budget: "Increase Budget",
};

const breadcrumbItems = [{ label: "Day Parting" }];

export default function HourlyData() {
  const { adType, setAdType } = useFilter();
  const { setDataPanel } = useActivePanel();
  const location = useLocation();
  const nav = useNavigate();
  const initialTab = location.pathname === "/dayparting/history" ? "history" : "dayparting";
  const [activeTab, setActiveTab] = useState(initialTab);
  
  useEffect(() => {
    const tab = location.pathname === "/dayparting/history" ? "history" : "dayparting";
    setActiveTab(tab);
  }, [location.pathname]);
  const [selectedCampaigns, setSelectedCampaigns] = useState<string[]>(["camp-1"]);
  const [metric, setMetric] = useState<MetricType>("roas");
  // The page bar's search: campaigns kept (none = all). Filters the campaigns table and the run history.
  const [picked, setPicked] = useState<string[]>([]);
  const [showDeltas, setShowDeltas] = useState(false);
  // Row actions (pause / resume / delete / add) only show in edit mode, as the first column.
  const [viewMode, setViewMode] = useState<"view" | "edit">("view");

  // Table sort/pin
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE_FIELDS, 300);
  const handleSort = getSortHandler(sortField, setSortField, sortDirection, setSortDirection);

  // Schedules state
  const [schedules, setSchedules] = useState<DayPartingSchedule[]>(initialSchedules);

  // History state
  const [historyStatusFilter, setHistoryStatusFilter] = useState("all");

  const formatCurrency = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);

  // Build unified rows: each campaign merged with its schedule info
  type UnifiedRow = {
    id: string;
    name: string;
    status: string;
    budget: number;
    spend: number;
    revenue: number;
    roas: number;
    action: string;
    scheduleStatus: string;
    nextRun: string;
    scheduleId: string | null;
  };

  const unifiedRows: UnifiedRow[] = dayPartingCampaigns.map((campaign) => {
    const campSchedules = schedules.filter((s) => s.campaignIds.includes(campaign.id));
    const activeSchedule = campSchedules.find((s) => s.status === "active") || campSchedules[0];
    return {
      id: campaign.id,
      name: campaign.name,
      status: campaign.status,
      budget: campaign.budget,
      spend: campaign.spend,
      revenue: campaign.revenue,
      roas: campaign.roas,
      action: activeSchedule ? ACTION_LABELS[activeSchedule.actionType] || activeSchedule.actionType : "—",
      scheduleStatus: activeSchedule?.status || "none",
      nextRun: activeSchedule?.nextRun || "",
      scheduleId: activeSchedule?.id || null,
    };
  });

  const pickedNames = new Set(dayPartingCampaigns.filter((c) => picked.includes(c.id)).map((c) => c.name));
  const filteredRows = unifiedRows.filter((r) => !picked.length || picked.includes(r.id));
  const sorted = sortData(filteredRows, sortField, sortDirection);
  const paginatedRows = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const sp = { sortField, sortDirection, onSort: handleSort, pinnedColumns, onPinToggle: handlePinToggle };

  const handlePauseResume = (scheduleId: string) => {
    const was = schedules.find((s) => s.id === scheduleId);
    setSchedules((prev) =>
      prev.map((s) => s.id === scheduleId ? { ...s, status: s.status === "active" ? "paused" : "active", updatedAt: new Date().toISOString() } : s)
    );
    toast.success(was?.status === "active" ? "Schedule paused" : "Schedule resumed", { description: was?.status === "active" ? "Bids stay at their base value until you resume." : "Hourly bid changes start again from the next hour." });
  };

  const handleDeleteClick = (scheduleId: string) => {
    const index = schedules.findIndex((s) => s.id === scheduleId);
    const item = schedules[index];
    if (!item) return;
    removeWithUndo({
      label: "Schedule deleted",
      detail: (item as { name?: string }).name,
      remove: () => setSchedules((prev) => prev.filter((s) => s.id !== scheduleId)),
      restore: () => setSchedules((prev) => insertAt(prev, index, item)),
      restoredLabel: "Schedule restored",
    });
  };


  // History filtering
  const filteredHistory = executionHistory.filter((h) => {
    const matchesSearch = !picked.length || pickedNames.has(h.campaignName);
    if (historyStatusFilter === "all") return matchesSearch;
    return matchesSearch && h.status === historyStatusFilter;
  });

  const pickedRuns = executionHistory.filter((h) => !picked.length || pickedNames.has(h.campaignName));
  const statusCounts = {
    all: pickedRuns.length,
    success: pickedRuns.filter((h) => h.status === "success").length,
    failed: pickedRuns.filter((h) => h.status === "failed").length,
  };

  const SCHEDULE_TONE: Record<string, string> = {
    active: "text-success",
    paused: "text-warning",
    draft: "text-primary",
  };

  return (
    <AppLayout>
      <div className="flex flex-1 min-h-0 min-w-0">
        <div className="flex-1 min-w-0 space-y-6 overflow-auto">
          <PageHeader
            title="Day Parting"
            subtitle="When your shoppers buy — and when your ads should be awake"
          />
          <AppTaskbar
            showDateRange
            filters={[
              { key: "adType", label: "Ad type", value: adType, onChange: (v) => setAdType(v as typeof adType), options: [
                { value: "All", label: "All types", short: "All" },
                { value: "SP", label: "Sponsored Products", short: "SP" },
                { value: "SB", label: "Sponsored Brands", short: "SB" },
                { value: "SD", label: "Sponsored Display", short: "SD" },
              ] },
              { key: "metric", label: "Metric", value: metric, onChange: (v) => setMetric(v as MetricType), options: [
                { value: "spend", label: "Spend" },
                { value: "revenue", label: "Revenue" },
                { value: "roas", label: "ROAS" },
                { value: "acos", label: "ACOS" },
                { value: "orders", label: "Orders" },
                { value: "ctr", label: "CTR" },
              ] },
            ]}
            searchSlot={
              <MultiSearchPicker
                items={dayPartingCampaigns.map((c) => ({ id: c.id, name: c.name, meta: [{ value: c.status === "enabled" ? "Live" : "Paused" }] }))}
                selected={picked}
                onChange={(ids) => { setPicked(ids); setCurrentPage(1); if (ids[0]) setSelectedCampaigns([ids[0]]); }}
                noun="campaigns"
                placeholder="Search campaigns…"
              />
            }
          />

          <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); nav(v === "history" ? "/dayparting/history" : "/dayparting", { replace: true }); }}>
            <div className="flex items-center justify-between gap-3">
              <TabsList>
                <TabsTrigger value="dayparting">Day Parting</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>
              <Button size="sm" data-write-action className="gap-1.5" onClick={() => setDataPanel("createSchedule")}>
                <Plus className="h-3.5 w-3.5" />Create schedule
              </Button>
            </div>

            {/* Tab 1: Day Parting — the heatmap only */}
            <TabsContent value="dayparting" className="mt-4 space-y-6">
              {/* Heatmap */}
              <div>
                <div className="overflow-auto">
                  <HourlyHeatmap data={hourlyData} metric={metric} />
                </div>
              </div>
            </TabsContent>

            {/* Tab 2: History — campaigns and their schedules, then every run */}
            <TabsContent value="history" className="mt-4 space-y-6">
              {/* Unified Campaigns & Schedules Table */}
              <div className="space-y-3">
                <DataTableToolbar
                  searchValue=""
                  onSearchChange={() => {}}
                  hideSearch
                  onDownload={() => exportVisibleTable(null, "hourly-data.csv", "rows")}
                  showDeltas={showDeltas}
                  onShowDeltasChange={setShowDeltas}
                  showViewToggle
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                />
                <div data-table-frame className="rounded-lg border border-border bg-card overflow-auto">
                  <Table>
                    <TableHeader>
                      <tr className="bg-card hover:bg-card">
                        {viewMode === "edit" && <TableHead className="w-[96px] text-center">Actions</TableHead>}
                        <SortableTableHead field="name" {...sp} style={ps("name")} className={cn("min-w-[260px]", pc("name", true))}>Campaign</SortableTableHead>
                        <SortableTableHead field="budget" align="right" {...sp} style={ps("budget")} className={cn(pc("budget", true))}>Budget</SortableTableHead>
                        <SortableTableHead field="spend" align="right" {...sp} style={ps("spend")} className={cn(pc("spend", true))}>Spend</SortableTableHead>
                        <SortableTableHead field="revenue" align="right" {...sp} style={ps("revenue")} className={cn(pc("revenue", true))}>Revenue</SortableTableHead>
                        <SortableTableHead field="roas" align="right" {...sp} style={ps("roas")} className={cn(pc("roas", true))}>ROAS</SortableTableHead>
                        <SortableTableHead field="nextRun" align="center" {...sp} style={ps("nextRun")} className={cn(pc("nextRun", true))}>Next Run</SortableTableHead>
                      </tr>
                    </TableHeader>
                    <TableBody>
                      {paginatedRows.map((row) => (
                        <TableRow
                          key={row.id}
                          className={cn(
                            "group hover:bg-hover cursor-pointer",
                            selectedCampaigns.includes(row.id) && "bg-primary/[0.08]"
                          )}
                          onClick={() => setSelectedCampaigns([row.id])}
                        >
                          {viewMode === "edit" && (
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                              {row.scheduleId && row.scheduleStatus !== "draft" && (
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handlePauseResume(row.scheduleId!)} aria-label={row.scheduleStatus === "active" ? "Pause schedule" : "Resume schedule"}>
                                  {row.scheduleStatus === "active" ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                </Button>
                              )}
                              {row.scheduleId && (
                                <HoldButton variant="icon" className="ml-2" onConfirm={() => handleDeleteClick(row.scheduleId!)} aria-label="Hold to delete this schedule">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </HoldButton>
                              )}
                              {!row.scheduleId && (
                                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setDataPanel("createSchedule")}>
                                  <Plus className="h-3 w-3" />Add
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          )}
                          <TableCell style={ps("name")} className={pc("name")}>
                            <div className="flex min-w-0 flex-col gap-0.5">
                              <span className="truncate font-medium">{row.name}</span>
                              {/* The campaign's own state, then (apart) its day-parting schedule. */}
                              <div className="flex items-center gap-2 font-normal">
                                <StatusMarks status={row.status === "enabled" ? "live" : row.status} />
                                <span aria-hidden className="h-3 w-px bg-border" />
                                {row.scheduleId ? (
                                  <span className="flex items-center gap-1 whitespace-nowrap text-2xs leading-none text-muted-foreground" title={`Schedule ${row.scheduleStatus}`}>
                                    <Clock className="h-3 w-3 text-faint" aria-hidden />
                                    <span className="text-foreground/80">{row.action}</span>
                                    <span aria-hidden className="text-faint">·</span>
                                    <span className={cn("capitalize", SCHEDULE_TONE[row.scheduleStatus])}>{row.scheduleStatus}</span>
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1 whitespace-nowrap text-2xs leading-none text-faint">
                                    <Clock className="h-3 w-3" aria-hidden />No schedule
                                  </span>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell style={ps("budget")} className={cn("text-right", pc("budget"))}><NumCell formatted={formatCurrency(row.budget)} id={row.id} metric="budget" show={showDeltas} /></TableCell>
                          <TableCell style={ps("spend")} className={cn("text-right", pc("spend"))}><NumCell formatted={formatCurrency(row.spend)} id={row.id} metric="spend" show={showDeltas} /></TableCell>
                          <TableCell style={ps("revenue")} className={cn("text-right", pc("revenue"))}><NumCell formatted={formatCurrency(row.revenue)} id={row.id} metric="revenue" show={showDeltas} /></TableCell>
                          <TableCell style={ps("roas")} className={cn("text-right", pc("roas"))}>
                            <NumCell formatted={`${row.roas.toFixed(2)}x`} id={row.id} metric="roas" show={showDeltas} className={row.roas >= 3 ? "text-success" : "text-foreground"} />
                          </TableCell>
                          <TableCell style={ps("nextRun")} className={cn("text-center text-sm", pc("nextRun"))}>
                            {row.nextRun ? format(new Date(row.nextRun), "MMM dd, HH:mm") : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <TablePagination
                    page={currentPage}
                    pageSize={pageSize}
                    totalItems={filteredRows.length}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                  />
                </div>
              </div>
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground">Runs</h3>
                <Tabs value={historyStatusFilter} onValueChange={setHistoryStatusFilter}>
                  <TabsList>
                    <TabsTrigger value="all">All ({statusCounts.all})</TabsTrigger>
                    <TabsTrigger value="success">Completed ({statusCounts.success})</TabsTrigger>
                    <TabsTrigger value="failed">Failed ({statusCounts.failed})</TabsTrigger>
                  </TabsList>
                </Tabs>
                {filteredHistory.length > 0 ? (
                  <HistoryTable history={filteredHistory} editing={viewMode === "edit"} onRetry={() => toast.info("Retrying execution...")} />
                ) : (
                  <div className="text-center py-12 text-muted-foreground border border-border rounded-lg bg-card">
                    <p>No execution history found</p>
                    {picked.length > 0 && <p className="text-sm mt-1">Clear the search in the page bar to see every run</p>}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
</div>
        <CreateSchedulePanel />
      </div>

    </AppLayout>
  );
}
