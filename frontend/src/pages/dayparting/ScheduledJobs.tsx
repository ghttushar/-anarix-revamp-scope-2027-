import { useState } from "react";
import { Pause, Play, Trash2 } from "lucide-react";
import { removeWithUndo } from "@/lib/undo";
import { HoldButton } from "@/components/motion/HoldButton";
import { StatusBulkAction } from "@/components/advertising/StatusBulkAction";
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

  // Pausing, resuming and deleting happen in edit mode only, on the ticked schedules.
  const [viewMode, setViewModeState] = useState<"view" | "edit">("view");
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const setViewMode = (m: "view" | "edit") => { setViewModeState(m); if (m === "view") setTicked(new Set()); };
  const onTick = (ids: string[], on: boolean) => setTicked((p) => { const n = new Set(p); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const none = ticked.size === 0;
  const noun = `${ticked.size} schedule${ticked.size === 1 ? "" : "s"}`;
  const hint = none ? "Tick schedules first" : `Applies to ${noun}`;

  /** Active / Pause the ticked schedules. Drafts and completed schedules can't run, so they're skipped. */
  const setStatus = (to: "active" | "paused") => {
    const before = schedules;
    const ids = schedules.filter((s) => ticked.has(s.id) && s.status !== to && (s.status === "active" || s.status === "paused")).map((s) => s.id);
    if (ids.length === 0) {
      toast.info("Nothing to change", { description: `The ticked schedules are already ${to} or can't run (draft or completed).` });
      return;
    }
    const now = new Date().toISOString();
    setSchedules((prev) => prev.map((s) => (ids.includes(s.id) ? { ...s, status: to, updatedAt: now } : s)));
    toast.success(`${ids.length} schedule${ids.length === 1 ? "" : "s"} ${to === "active" ? "resumed" : "paused"}`, {
      description: to === "active" ? "Hourly bid changes start again from the next hour." : "Bids stay at their base value until you resume.",
      action: { label: "Undo", onClick: () => setSchedules(before) },
    });
  };

  const deleteTicked = () => {
    const before = schedules;
    const ids = new Set(ticked);
    removeWithUndo({
      label: `${noun} deleted`,
      remove: () => { setSchedules((prev) => prev.filter((s) => !ids.has(s.id))); setTicked(new Set()); },
      restore: () => setSchedules(before),
      restoredLabel: "Schedules restored",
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
            showViewToggle
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            selection={{
              count: ticked.size,
              total: shown.length,
              onClear: () => setTicked(new Set()),
              onSelectAll: () => setTicked(new Set(shown.map((s) => s.id))),
              actions: (
                <>
                  <StatusBulkAction<"active" | "paused">
                    none={none}
                    hint={hint}
                    onSelect={setStatus}
                    options={[{ value: "active", label: "Active", icon: Play, tone: "on" }, { value: "paused", label: "Pause", icon: Pause, tone: "off" }]}
                  />
                  <HoldButton aria-label="Hold to delete the ticked schedules" disabled={none} onConfirm={deleteTicked}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </HoldButton>
                </>
              ),
            }}
          />
          <ScheduledJobsTable
            schedules={shown}
            editing={viewMode === "edit"}
            ticked={ticked}
            onTick={onTick}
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
