import { useState } from "react";
import { removeWithUndo, insertAt } from "@/lib/undo";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { ScheduledJobsTable, recurrenceLabel } from "@/components/dayparting/ScheduledJobsTable";
import { TableEmpty } from "@/components/kit/EmptyState";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { schedules as initialSchedules } from "@/data/mockDayParting";
import { bidAdjustmentLabel } from "@/data/mockDaypartingJobs";
import type { DayPartingSchedule } from "@/types/dayparting";
import { toast } from "@/lib/toast";
import { useNavigate } from "react-router-dom";

/**
 * Day Parting › Scheduled Jobs, its own page like Applied Rules. Layer 1: every schedule; its name opens the jobs it
 * ran (layer 2, /dayparting/scheduled/:id), and a job's View details opens what it changed (layer 3).
 */
export default function ScheduledJobs() {
  const navigate = useNavigate();
  const [schedules, setSchedules] = useState<DayPartingSchedule[]>(initialSchedules);
  // The page bar's search (none = every schedule).
  const [picked, setPicked] = useState<string[]>([]);
  const shown = schedules.filter((j) => !picked.length || picked.includes(j.id));

  const handlePauseResume = (id: string) => {
    const was = schedules.find((s) => s.id === id);
    setSchedules((prev) => prev.map((s) => (s.id === id ? { ...s, status: s.status === "active" ? "paused" : "active", updatedAt: new Date().toISOString() } : s)));
    toast.success(was?.status === "active" ? "Schedule paused" : "Schedule resumed", {
      description: was?.status === "active" ? "Bids stay at their base value until you resume." : "Hourly bid changes start again from the next hour.",
    });
  };

  const handleDelete = (id: string) => {
    const index = schedules.findIndex((s) => s.id === id);
    const item = schedules[index];
    if (!item) return;
    removeWithUndo({
      label: "Schedule deleted",
      detail: item.name,
      remove: () => setSchedules((prev) => prev.filter((s) => s.id !== id)),
      restore: () => setSchedules((prev) => insertAt(prev, index, item)),
      restoredLabel: "Schedule restored",
    });
  };

  return (
    <AppLayout>
      <div className="flex min-h-0 min-w-0 flex-1">
        <div className="min-w-0 flex-1 space-y-4">
          <PageHeader title="Scheduled Jobs" subtitle="Every day parting schedule — and every job it ran" />
          <AppTaskbar
            searchSlot={
              <MultiSearchPicker
                items={schedules.map((j) => ({
                  id: j.id,
                  name: j.name,
                  keywords: [j.id, ...j.campaignNames].join(" "),
                  meta: [{ value: `${bidAdjustmentLabel(j)} · ${recurrenceLabel(j)}` }, { value: `${j.campaignNames.length} campaign${j.campaignNames.length === 1 ? "" : "s"}` }],
                }))}
                selected={picked}
                onChange={setPicked}
                noun="schedules"
                placeholder="Search schedules, IDs or campaigns…"
              />
            }
          />
          <DataTableToolbar
            searchValue=""
            onSearchChange={() => {}}
            hideSearch
            onDownload={() => exportVisibleTable(null, "dayparting-schedules.csv", "schedules")}
            primaryAction={{ label: "Create schedule", write: true, onClick: () => navigate("/dayparting?schedule=new") }}
          />
          <ScheduledJobsTable
            schedules={shown}
            onPauseResume={handlePauseResume}
            onDelete={handleDelete}
            empty={
              picked.length ? (
                <TableEmpty colSpan={9} kind="filtered" title="No schedules match" tip="Clear the search in the page bar to see every schedule." action={{ label: "Clear search", onClick: () => setPicked([]) }} />
              ) : undefined
            }
          />
        </div>
      </div>
    </AppLayout>
  );
}
