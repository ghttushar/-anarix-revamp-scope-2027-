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
import { CreateSchedulePanel } from "@/components/panels/CreateSchedulePanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Calendar, Plus, Pause, Play, Trash2 } from "lucide-react";
import { hourlyData, calculateHourlySummary, dayPartingCampaigns, schedules as initialSchedules, executionHistory } from "@/data/mockDayParting";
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

const AVAILABLE_METRICS = [
  { key: "spend", label: "Spend", format: (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2 })}` },
  { key: "revenue", label: "Revenue", format: (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2 })}` },
  { key: "roas", label: "ROAS", format: (v: number) => `${v.toFixed(2)}x` },
  { key: "acos", label: "ACOS", format: (v: number) => `${v.toFixed(1)}%` },
  { key: "orders", label: "Orders", format: (v: number) => v.toString() },
  { key: "units", label: "Units", format: (v: number) => v.toString() },
  { key: "clicks", label: "Clicks", format: (v: number) => v.toLocaleString() },
  { key: "impressions", label: "Impressions", format: (v: number) => v.toLocaleString() },
  { key: "ctr", label: "CTR", format: (v: number) => `${v.toFixed(2)}%` },
  { key: "cpc", label: "CPC", format: (v: number) => `$${v.toFixed(2)}` },
  { key: "cvr", label: "CVR", format: (v: number) => `${v.toFixed(2)}%` },
  { key: "adSales", label: "Ad Sales", format: (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2 })}` },
];

const METRIC_VALUES: Record<string, number> = {
  spend: 0, revenue: 0, roas: 0, acos: 0, orders: 0, units: 0,
  clicks: 12450, impressions: 345000, ctr: 3.61, cpc: 0.82, cvr: 4.2, adSales: 0,
};

const PINNABLE_FIELDS = ["name", "status", "budget", "spend", "revenue", "roas", "action", "nextRun"];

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
  const [searchQuery, setSearchQuery] = useState("");
  const [showDeltas, setShowDeltas] = useState(false);
  const [boxMetrics, setBoxMetrics] = useState<string[]>(["spend", "revenue", "roas", "acos", "orders", "units"]);

  // Table sort/pin
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE_FIELDS, 300);
  const handleSort = getSortHandler(sortField, setSortField, sortDirection, setSortDirection);

  // Schedules state
  const [schedules, setSchedules] = useState<DayPartingSchedule[]>(initialSchedules);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [scheduleToDelete, setScheduleToDelete] = useState<string | null>(null);

  // History state
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatusFilter, setHistoryStatusFilter] = useState("all");

  const summary = calculateHourlySummary(hourlyData);
  const formatCurrency = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);

  const getMetricValue = (key: string): number => {
    const map: Record<string, number> = {
      spend: summary.totalSpend, revenue: summary.totalRevenue,
      roas: summary.avgRoas, acos: summary.avgAcos,
      orders: summary.totalOrders, units: summary.totalUnits,
      ...METRIC_VALUES,
    };
    map.adSales = summary.totalRevenue;
    return map[key] ?? 0;
  };

  const handleBoxMetricChange = (index: number, newMetric: string) => {
    setBoxMetrics(prev => { const next = [...prev]; next[index] = newMetric; return next; });
  };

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

  const filteredRows = unifiedRows.filter((r) =>
    r.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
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

  const handleConfirmDelete = () => {
    if (scheduleToDelete) {
      setSchedules((prev) => prev.filter((s) => s.id !== scheduleToDelete));
      toast.success("Schedule deleted successfully");
      setScheduleToDelete(null);
    }
    setDeleteDialogOpen(false);
  };

  // History filtering
  const filteredHistory = executionHistory.filter((h) => {
    const matchesSearch =
      h.scheduleName.toLowerCase().includes(historySearch.toLowerCase()) ||
      h.campaignName.toLowerCase().includes(historySearch.toLowerCase());
    if (historyStatusFilter === "all") return matchesSearch;
    return matchesSearch && h.status === historyStatusFilter;
  });

  const statusCounts = {
    all: executionHistory.length,
    success: executionHistory.filter((h) => h.status === "success").length,
    failed: executionHistory.filter((h) => h.status === "failed").length,
  };

  const SCHEDULE_STATUS_STYLES: Record<string, string> = {
    active: "bg-success/10 text-success border-success/30",
    paused: "bg-warning/10 text-warning border-warning/30",
    draft: "bg-primary/10 text-primary border-primary/30",
    none: "bg-muted text-muted-foreground",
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
              { key: "campaign", label: "Campaign", value: selectedCampaigns[0], onChange: (v) => setSelectedCampaigns([v]),
                options: dayPartingCampaigns.map((c) => ({ value: c.id, label: c.name })) },
              { key: "metric", label: "Metric", value: metric, onChange: (v) => setMetric(v as MetricType), options: [
                { value: "spend", label: "Spend" },
                { value: "revenue", label: "Revenue" },
                { value: "roas", label: "ROAS" },
                { value: "acos", label: "ACOS" },
                { value: "orders", label: "Orders" },
                { value: "ctr", label: "CTR" },
              ] },
            ]}
            showRunButton
            onRun={() => mockRequest()}
          />

          <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); nav(v === "history" ? "/dayparting/history" : "/dayparting", { replace: true }); }}>
            <TabsList>
              <TabsTrigger value="dayparting">Day Parting</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>

            {/* Tab 1: Day Parting — Hero + Heatmap + Unified Table */}
            <TabsContent value="dayparting" className="mt-4 space-y-6">
              {/* Hero Metrics */}
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-foreground">Hourly Trends</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
                  {boxMetrics.map((metricKey, index) => {
                    const metricDef = AVAILABLE_METRICS.find(m => m.key === metricKey) || AVAILABLE_METRICS[0];
                    const value = getMetricValue(metricKey);
                    return (
                      <div key={index} className="rounded-md border border-border bg-card px-3 py-2">
                        <div className="flex items-center justify-between mb-0.5">
                          <Select value={metricKey} onValueChange={(v) => handleBoxMetricChange(index, v)}>
                            <SelectTrigger className="h-5 w-auto border-0 bg-transparent shadow-none p-0 text-2xs font-medium text-muted-foreground uppercase gap-0.5 cursor-pointer">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {AVAILABLE_METRICS.map((m) => (
                                <SelectItem key={m.key} value={m.key} className="text-xs">{m.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <p className="text-xl font-semibold text-foreground">{metricDef.format(value)}</p>
                      </div>
                    );
                  })}
                </div>
                <div className="overflow-auto">
                  <HourlyHeatmap data={hourlyData} metric={metric} />
                </div>
              </div>

              {/* Unified Campaigns & Schedules Table */}
              <div className="space-y-3">
                <DataTableToolbar
                  searchValue={searchQuery}
                  onSearchChange={setSearchQuery}
                  searchPlaceholder="Search campaigns..."
                  onDownload={() => exportVisibleTable(null, "hourly-data.csv", "rows")}
                  showDeltas={showDeltas}
                  onShowDeltasChange={setShowDeltas}
                  primaryAction={{ label: "Create schedule", write: true, onClick: () => setDataPanel("createSchedule") }}
                />
                <div data-table-frame className="rounded-lg border border-border bg-card overflow-auto">
                  <Table>
                    <TableHeader>
                      <tr className="bg-card hover:bg-card">
                        <SortableTableHead field="name" {...sp} style={ps("name")} className={cn("min-w-[260px]", pc("name", true))}>Campaign</SortableTableHead>
                        <SortableTableHead field="status" align="center" {...sp} style={ps("status")} className={cn("text-center", pc("status", true))}>Status</SortableTableHead>
                        <SortableTableHead field="budget" align="right" {...sp} style={ps("budget")} className={cn(pc("budget", true))}>Budget</SortableTableHead>
                        <SortableTableHead field="spend" align="right" {...sp} style={ps("spend")} className={cn(pc("spend", true))}>Spend</SortableTableHead>
                        <SortableTableHead field="revenue" align="right" {...sp} style={ps("revenue")} className={cn(pc("revenue", true))}>Revenue</SortableTableHead>
                        <SortableTableHead field="roas" align="right" {...sp} style={ps("roas")} className={cn(pc("roas", true))}>ROAS</SortableTableHead>
                        <SortableTableHead field="action" align="center" {...sp} style={ps("action")} className={cn(pc("action", true))}>Schedule Action</SortableTableHead>
                        <SortableTableHead field="nextRun" align="center" {...sp} style={ps("nextRun")} className={cn(pc("nextRun", true))}>Next Run</SortableTableHead>
                        <SortableTableHead field="actions" isFixed align="center" sortField={null} sortDirection="asc" onSort={undefined} pinnedColumns={pinnedColumns} onPinToggle={undefined}>Actions</SortableTableHead>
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
                          <TableCell style={ps("name")} className={cn("font-medium", pc("name"))}>{row.name}</TableCell>
                          <TableCell style={ps("status")} className={cn("text-center", pc("status"))}>
                            <Badge variant="outline" className={cn("capitalize", row.status === "enabled" ? "bg-success/10 text-success border-success/30" : "bg-muted text-muted-foreground")}>
                              {row.status}
                            </Badge>
                          </TableCell>
                          <TableCell style={ps("budget")} className={cn("text-right", pc("budget"))}><NumCell formatted={formatCurrency(row.budget)} id={row.id} metric="budget" show={showDeltas} /></TableCell>
                          <TableCell style={ps("spend")} className={cn("text-right", pc("spend"))}><NumCell formatted={formatCurrency(row.spend)} id={row.id} metric="spend" show={showDeltas} /></TableCell>
                          <TableCell style={ps("revenue")} className={cn("text-right", pc("revenue"))}><NumCell formatted={formatCurrency(row.revenue)} id={row.id} metric="revenue" show={showDeltas} /></TableCell>
                          <TableCell style={ps("roas")} className={cn("text-right", pc("roas"))}>
                            <NumCell formatted={`${row.roas.toFixed(2)}x`} id={row.id} metric="roas" show={showDeltas} className={row.roas >= 3 ? "text-success" : "text-foreground"} />
                          </TableCell>
                          <TableCell style={ps("action")} className={cn("text-center", pc("action"))}>
                            {row.scheduleId ? (
                              <div className="flex flex-col items-center gap-0.5">
                                <span className="text-sm">{row.action}</span>
                                <Badge variant="outline" className={cn("capitalize text-2xs px-1.5 py-0", SCHEDULE_STATUS_STYLES[row.scheduleStatus])}>
                                  {row.scheduleStatus}
                                </Badge>
                              </div>
                            ) : (
                              <span className="text-muted-foreground text-sm">No schedule</span>
                            )}
                          </TableCell>
                          <TableCell style={ps("nextRun")} className={cn("text-center text-sm", pc("nextRun"))}>
                            {row.nextRun ? format(new Date(row.nextRun), "MMM dd, HH:mm") : "—"}
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                              {row.scheduleId && row.scheduleStatus !== "draft" && (
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handlePauseResume(row.scheduleId!)} aria-label={row.scheduleStatus === "active" ? "Pause schedule" : "Resume schedule"}>
                                  {row.scheduleStatus === "active" ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                </Button>
                              )}
                              {row.scheduleId && (
                                <Button variant="ghost" size="icon" className="ml-2 h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10" onClick={() => handleDeleteClick(row.scheduleId!)} aria-label="Delete schedule">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {!row.scheduleId && (
                                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setDataPanel("createSchedule")}>
                                  <Plus className="h-3 w-3" />Add
                                </Button>
                              )}
                            </div>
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
            </TabsContent>

            {/* Tab 2: History */}
            <TabsContent value="history" className="mt-4 space-y-4">
              <DataTableToolbar
                searchValue={historySearch}
                onSearchChange={setHistorySearch}
                searchPlaceholder="Search by schedule or campaign..."
                onDownload={() => exportVisibleTable(null, "hourly-data.csv", "rows")}
              />
              <Tabs value={historyStatusFilter} onValueChange={setHistoryStatusFilter}>
                <TabsList>
                  <TabsTrigger value="all">All ({statusCounts.all})</TabsTrigger>
                  <TabsTrigger value="success">Completed ({statusCounts.success})</TabsTrigger>
                  <TabsTrigger value="failed">Failed ({statusCounts.failed})</TabsTrigger>
                </TabsList>
              </Tabs>
              {filteredHistory.length > 0 ? (
                <HistoryTable history={filteredHistory} onRetry={() => toast.info("Retrying execution...")} />
              ) : (
                <div className="text-center py-12 text-muted-foreground border border-border rounded-lg bg-card">
                  <p>No execution history found</p>
                  {historySearch && <p className="text-sm mt-1">Try adjusting your search query</p>}
                </div>
              )}
            </TabsContent>
          </Tabs>
</div>
        <CreateSchedulePanel />
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Schedule</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete this schedule? This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
