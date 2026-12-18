import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { HourlyHeatmap } from "@/components/dayparting/HourlyHeatmap";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { ScheduleSection } from "@/components/dayparting/ScheduleSection";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { hourlyData, dayPartingCampaigns, schedules } from "@/data/mockDayParting";
import { MetricType } from "@/types/dayparting";
import { useFilter } from "@/contexts/FilterContext";

/** Day Parting: when shoppers buy, hour by hour (the heatmap). Schedules and their jobs live on Scheduled Jobs. */
export default function HourlyData() {
  const { adType, setAdType } = useFilter();
  // ?schedule=new opens the new-schedule section above the heatmap; ?schedule=<id> opens that schedule's settings.
  const [params, setParams] = useSearchParams();
  const scheduleParam = params.get("schedule");
  const editing = schedules.find((s) => s.id === scheduleParam);
  const sectionOpen = scheduleParam === "new" || !!editing;
  const openSection = () => setParams((p) => { p.set("schedule", "new"); return p; }, { replace: true });
  const closeSection = () => setParams((p) => { p.delete("schedule"); return p; }, { replace: true });
  const [metric, setMetric] = useState<MetricType>("roas");
  // The page bar's campaign search (none = all).
  const [picked, setPicked] = useState<string[]>([]);

  return (
    <AppLayout>
      <div className="flex flex-1 min-h-0 min-w-0">
        <div className="flex-1 min-w-0 space-y-6">
          <PageHeader title="Day Parting" subtitle="When your shoppers buy — and when your ads should be awake" />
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
            // While the schedule form is open it has its own campaign picker, so the bar's search steps aside.
            searchSlot={sectionOpen ? undefined :
              <MultiSearchPicker
                items={dayPartingCampaigns.map((c) => ({ id: c.id, name: c.name, meta: [{ value: c.status === "enabled" ? "Live" : "Paused" }] }))}
                selected={picked}
                onChange={setPicked}
                noun="campaigns"
                placeholder="Select campaign…"
                restingPlaceholder="Select campaign"
              />
            }
          />

          <HourlyHeatmap data={hourlyData} metric={metric} />
          {!sectionOpen && (
            <div className="flex justify-start">
              <Button size="sm" data-write-action className="gap-1.5" onClick={openSection}>
                <Plus className="h-3.5 w-3.5" />Create schedule
              </Button>
            </div>
          )}
          {/* The schedule form opens here, under the heatmap, so you can read the hours while you set them. */}
          <ScheduleSection open={sectionOpen} schedule={editing} onClose={closeSection} />
        </div>
      </div>
    </AppLayout>
  );
}
