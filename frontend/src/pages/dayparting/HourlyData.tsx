import { useState, useEffect } from "react";
import { removeWithUndo, insertAt } from "@/lib/undo";
import { exportVisibleTable } from "@/lib/exportCsv";
import { useLocation, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { HourlyHeatmap } from "@/components/dayparting/HourlyHeatmap";
import { JobsTable, jobTypeOf } from "@/components/dayparting/JobsTable";
import { TableEmpty } from "@/components/kit/EmptyState";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { CreateSchedulePanel } from "@/components/panels/CreateSchedulePanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { hourlyData, dayPartingCampaigns, schedules as initialSchedules } from "@/data/mockDayParting";
import { MetricType, DayPartingSchedule } from "@/types/dayparting";
import { toast } from "@/lib/toast";
import { useActivePanel } from "@/contexts/ActivePanelContext";
import { useFilter } from "@/contexts/FilterContext";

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
  const [metric, setMetric] = useState<MetricType>("roas");
  // Day Parting tab: the page bar's campaign search (none = all).
  const [picked, setPicked] = useState<string[]>([]);
  // History: row actions (pause / resume / delete) only show in edit mode, as the first column.
  const [viewMode, setViewMode] = useState<"view" | "edit">("view");

  // Schedules state
  const [schedules, setSchedules] = useState<DayPartingSchedule[]>(initialSchedules);

  // History: the jobs the page bar's search keeps (none = all).
  const [pickedJobs, setPickedJobs] = useState<string[]>([]);
  const jobs = schedules.filter((j) => !pickedJobs.length || pickedJobs.includes(j.id));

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


  return (
    <AppLayout>
      <div className="flex flex-1 min-h-0 min-w-0">
        <div className="flex-1 min-w-0 space-y-6 overflow-auto">
          <PageHeader
            title="Day Parting"
            subtitle="When your shoppers buy — and when your ads should be awake"
          />
          {activeTab === "history" ? (
            <AppTaskbar
              searchSlot={
                <MultiSearchPicker
                  items={schedules.map((j) => ({ id: j.id, name: j.name, keywords: [j.id, ...j.campaignNames].join(" "), meta: [{ value: jobTypeOf(j) }, { value: `${j.campaignNames.length} campaign${j.campaignNames.length === 1 ? "" : "s"}` }] }))}
                  selected={pickedJobs}
                  onChange={setPickedJobs}
                  noun="jobs"
                  placeholder="Search jobs, IDs or campaigns…"
                />
              }
            />
          ) : (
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
                  onChange={setPicked}
                  noun="campaigns"
                  placeholder="Search campaigns…"
                />
              }
            />
          )}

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

            {/* Tab 2: History — one table: every dayparting job */}
            <TabsContent value="history" className="mt-4">
              <DataTableToolbar
                searchValue=""
                onSearchChange={() => {}}
                hideSearch
                onDownload={() => exportVisibleTable(null, "dayparting-jobs.csv", "jobs")}
                showViewToggle
                viewMode={viewMode}
                onViewModeChange={setViewMode}
              />
              <JobsTable
                jobs={jobs}
                editing={viewMode === "edit"}
                onPauseResume={handlePauseResume}
                onDelete={handleDeleteClick}
                empty={
                  pickedJobs.length ? (
                    <TableEmpty colSpan={viewMode === "edit" ? 8 : 7} kind="filtered" title="No jobs match" tip="Clear the search in the page bar to see every job." action={{ label: "Clear search", onClick: () => setPickedJobs([]) }} />
                  ) : undefined
                }
              />
            </TabsContent>
          </Tabs>
        </div>
        <CreateSchedulePanel />
      </div>

    </AppLayout>
  );
}
