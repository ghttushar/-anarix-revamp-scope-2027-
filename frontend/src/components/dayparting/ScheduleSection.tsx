import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Megaphone, Plus, X } from "lucide-react";
import { HoldButton } from "@/components/motion/HoldButton";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateField } from "@/components/kit/DatePicker";
import { AppliedChip, AppliedRow } from "@/components/kit/AppliedRow";
import { ReasonMark, WithReason } from "@/components/kit/DisabledHint";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { BarSegmented } from "@/components/bars/BarSegmented";
import { Group, Label } from "@/components/advertising/CampaignInfoCard";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { dayPartingCampaigns } from "@/data/mockDayParting";
import { hourRuns } from "@/data/mockDaypartingJobs";
import { mockRequest } from "@/lib/mockApi";
import { ui } from "@/lib/motion";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { DayPartingSchedule } from "@/types/dayparting";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));

const MAX_WINDOWS = 6;
/** Hours a window covers (end exclusive; a window may run past midnight, e.g. 22 → 02). */
function windowHours(r: { start: string; end: string }): number[] {
  const a = Number(r.start), b = Number(r.end);
  const out: number[] = [];
  for (let h = a; h !== b; h = (h + 1) % 24) out.push(h);
  return out;
}
/** A new window: the first free hours after the latest window, up to 2 hours long, never overlapping another. */
function nextFreeWindow(ranges: { start: string; end: string }[]): { start: string; end: string } | null {
  const used = new Set(ranges.flatMap(windowHours));
  if (used.size >= 24) return null;
  const from = ranges.length ? Number(ranges[ranges.length - 1].end) : 0;
  for (let k = 0; k < 24; k++) {
    const st = (from + k) % 24;
    if (used.has(st)) continue;
    let len = 1;
    while (len < 2 && !used.has((st + len) % 24) && len < 24 - used.size) len++;
    return { start: HOURS[st], end: HOURS[(st + len) % 24] };
  }
  return null;
}

type BidAction = "increase" | "decrease" | "pause";
type Draft = {
  campaigns: string[];
  name: string;
  startDate: string;
  endDate: string;
  recurrence: "daily" | "weekly";
  days: number[];
  bidAction: BidAction;
  bidPercent: string;
  hourMode: "all" | "range";
  ranges: { start: string; end: string }[];
};

const today = () => new Date().toISOString().slice(0, 10);
const blank = (): Draft => ({
  campaigns: [],
  name: "",
  startDate: today(),
  endDate: "",
  recurrence: "daily",
  days: [1, 2, 3, 4, 5],
  bidAction: "decrease",
  bidPercent: "30",
  hourMode: "range",
  ranges: [{ start: "00", end: "06" }],
});
const fromSchedule = (s: DayPartingSchedule): Draft => {
  const runs = hourRuns(s.hours);
  const allDay = runs.length === 1 && runs[0][1] === 24;
  return {
    campaigns: s.campaignIds,
    name: s.name,
    startDate: s.startDate,
    endDate: s.endDate ?? "",
    recurrence: s.daysOfWeek.length === 7 && s.repeatType !== "weekly" ? "daily" : "weekly",
    days: s.daysOfWeek,
    bidAction: s.actionType === "pause" ? "pause" : (s.budgetModifier ?? 0) >= 0 ? "increase" : "decrease",
    bidPercent: String(Math.abs(s.budgetModifier ?? 0) || 30),
    hourMode: allDay ? "all" : "range",
    ranges: allDay ? [{ start: "00", end: "06" }] : runs.map(([st, len]) => ({ start: HOURS[st], end: HOURS[(st + len) % 24] })),
  };
};

/**
 * Create / edit a day parting schedule in place, under the heatmap (like Campaign Detail's campaign settings), instead
 * of a popup. Campaigns are picked with the multi-select search; the picks show as a filter-style chip row under it.
 */
export function ScheduleSection({ open, schedule, onClose }: { open: boolean; schedule?: DayPartingSchedule; onClose: () => void }) {
  const reduce = useReducedMotion();
  const base = useMemo(() => (schedule ? fromSchedule(schedule) : blank()), [schedule]);
  const [draft, setDraft] = useState<Draft>(base);
  const [tried, setTried] = useState(false);
  // It opens under the heatmap: bring it into view once it has unfolded.
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => document.getElementById("schedule-section")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" }), 340);
    return () => window.clearTimeout(t);
  }, [open, reduce]);
  useEffect(() => {
    if (open) {
      setDraft(base);
      setTried(false);
    }
  }, [open, base]);

  const dirty = open && JSON.stringify(draft) !== JSON.stringify(base);
  useLeaveGuard(dirty, "This schedule hasn't been saved.");
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const windowsRef = useRef<HTMLDivElement>(null);
  const needsCampaign = !schedule && draft.campaigns.length === 0;

  const pct = Number(draft.bidPercent);
  const errors = {
    campaigns: draft.campaigns.length ? null : "Pick at least one campaign",
    name: draft.name.trim() ? null : "Give the schedule a name",
    endDate: draft.endDate && draft.endDate < draft.startDate ? "End date must be after the start date" : null,
    days: draft.recurrence === "weekly" && draft.days.length === 0 ? "Pick at least one day" : null,
    bid: draft.bidAction === "pause" || (Number.isFinite(pct) && pct > 0 && pct <= 900) ? null : "Use 1–900%",
    hours:
      draft.hourMode !== "range"
        ? null
        : draft.ranges.some((r) => r.start === r.end)
          ? "A window needs a different start and end hour"
          : new Set(draft.ranges.flatMap(windowHours)).size < draft.ranges.reduce((n, r) => n + windowHours(r).length, 0)
            ? "Windows can't overlap"
            : null,
  };
  const show = (e: string | null) => (tried ? e : null);
  const err = (e: string | null) => e && <p className="mt-1 text-2xs text-destructive">{e}</p>;

  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) {
      toast.error("Check the highlighted fields", { id: "schedule-invalid" });
      return;
    }
    await mockRequest();
    toast.success(schedule ? `"${draft.name.trim()}" updated` : `"${draft.name.trim()}" scheduled`, {
      description: `${draft.campaigns.length} campaign${draft.campaigns.length === 1 ? "" : "s"} · bids change from the next hour window.`,
    });
    onClose();
  };

  const campaignName = (id: string) => dayPartingCampaigns.find((c) => c.id === id)?.name ?? id;
  const fade = reduce ? { duration: 0 } : ui(0.18);

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.form
          key="schedule-section"
          id="schedule-section"
          className="overflow-hidden rounded-lg border border-primary/30 bg-card ring-2 ring-primary/10 [&_.bg-field]:bg-card"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={reduce ? { duration: 0 } : { height: ui(0.32), opacity: ui(0.24, 0.06) }}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          onKeyDown={(e) => e.key === "Escape" && onClose()}
          aria-label={schedule ? `Edit ${schedule.name}` : "New schedule"}
        >
          {/* Head: the actions stay on the left, where the Create schedule button was before it opened; then what's being edited. */}
          <motion.div className="flex min-h-[3.25rem] items-center gap-3 px-4 py-2.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={fade}>
            {/* A new schedule can't be created until at least one campaign is selected below. */}
            <WithReason
              reason={needsCampaign ? "Select at least one campaign to create the schedule" : null}
              side="bottom"
              onPoint={() => document.querySelector<HTMLInputElement>('#schedule-section input[type="search"]')?.focus()}
            >
              <HoldButton tone="primary" size="sm" className="min-w-16" disabled={schedule ? !dirty : needsCampaign} onConfirm={save}>
                <ReasonMark show={needsCampaign} />
                {schedule ? "Save" : "Create schedule"}
              </HoldButton>
            </WithReason>
            <Button type="button" variant="text" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
            <h2 className="text-sm font-semibold text-foreground">{schedule ? "Schedule settings" : "New schedule"}</h2>
            {schedule && <span className="truncate text-2xs text-muted-foreground">{schedule.id} · {schedule.name}</span>}
            {dirty && <span className="shrink-0 text-2xs text-primary-text">Unsaved changes</span>}
          </motion.div>

          {/* Campaigns: search to pick, picks in a filter-style row. */}
          <Group title="Campaigns" className="border-t border-border">
            <Label tip="The campaigns whose bids this schedule moves.">Campaigns</Label>
            <MultiSearchPicker
              items={dayPartingCampaigns.map((c) => ({ id: c.id, name: c.name, meta: [{ value: c.status === "enabled" ? "Live" : "Paused" }, { label: "Budget", value: `$${c.budget}` }] }))}
              selected={draft.campaigns}
              onChange={(ids) => set("campaigns", ids)}
              noun="campaigns"
              placeholder="Select campaign"
              restingPlaceholder="Select campaign"
              ariaLabel="Select campaign"
              className="max-w-md"
            />
            <AppliedRow label={`${draft.campaigns.length} selected`} icon={Megaphone} onClearAll={draft.campaigns.length ? () => set("campaigns", []) : undefined} className="mt-1.5">
              {draft.campaigns.length ? (
                draft.campaigns.map((id) => <AppliedChip key={id} value={campaignName(id)} onRemove={() => set("campaigns", draft.campaigns.filter((c) => c !== id))} />)
              ) : (
                <span className="flex h-6 items-center text-2xs text-muted-foreground">No campaigns yet: select at least one above to create the schedule.</span>
              )}
            </AppliedRow>
            {err(show(errors.campaigns))}
          </Group>

          <div className="grid border-t border-border lg:grid-cols-2">
            <Group title="Schedule">
              <div className="grid grid-cols-[minmax(0,1fr)_150px_150px] gap-3">
                <div className="min-w-0">
                  <Label htmlFor="ds-name" tip="The name you see in Scheduled Jobs.">Schedule name</Label>
                  <Input id="ds-name" value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Pause overnight" className="h-8 text-sm" aria-invalid={!!show(errors.name)} />
                  {err(show(errors.name))}
                </div>
                <div>
                  <Label tip="The first day the schedule runs.">Start date</Label>
                  <DateField value={draft.startDate} onChange={(v) => set("startDate", v)} className="h-8 w-full" />
                </div>
                <div>
                  <Label
                    tip="Tick No end date to keep it running until you pause it."
                    aside={
                      <label className="flex cursor-pointer items-center gap-1 text-2xs text-muted-foreground hover:text-foreground">
                        <Checkbox checked={!draft.endDate} onCheckedChange={(on) => set("endDate", on ? "" : draft.startDate)} className="h-3.5 w-3.5" />
                        None
                      </label>
                    }
                  >
                    End date
                  </Label>
                  <DateField value={draft.endDate} onChange={(v) => set("endDate", v)} className="h-8 w-full" placeholder="No end date" disabled={!draft.endDate} />
                  {err(show(errors.endDate))}
                </div>
              </div>
            </Group>

            <Group title="Recurrence">
              <Label tip="Daily runs every day; Weekly runs on the days you pick.">Recurrence</Label>
              <div className="flex flex-wrap items-center gap-3">
                <BarSegmented<"daily" | "weekly">
                  value={draft.recurrence}
                  onChange={(v) => set("recurrence", v)}
                  aria-label="Recurrence"
                  items={[
                    { value: "daily", label: "Daily" },
                    { value: "weekly", label: "Weekly" },
                  ]}
                />
                {draft.recurrence === "weekly" && (
                  <div className="flex gap-1" role="group" aria-label="Days">
                    {DAYS.map((d, i) => {
                      const on = draft.days.includes(i);
                      return (
                        <button
                          key={d}
                          type="button"
                          aria-pressed={on}
                          onClick={() => set("days", on ? draft.days.filter((x) => x !== i) : [...draft.days, i].sort())}
                          className={cn("h-8 w-10 rounded-md border text-xs font-medium transition-colors", on ? "border-primary/40 bg-selected text-primary-text" : "border-border text-muted-foreground hover:bg-hover")}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              {err(show(errors.days))}
            </Group>

            <Group title="Bid adjustment" className="border-t border-border">
              <Label tip="What happens to the campaigns' bids while a window is open. They go back to their original value when it closes.">Bid adjustment</Label>
              <div className="flex items-center gap-2">
                <Select value={draft.bidAction} onValueChange={(v) => set("bidAction", v as BidAction)}>
                  <SelectTrigger className="h-8 w-[184px] text-sm" aria-label="Bid action">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="increase">Increase bids by</SelectItem>
                    <SelectItem value="decrease">Decrease bids by</SelectItem>
                    <SelectItem value="pause">Pause ads</SelectItem>
                  </SelectContent>
                </Select>
                {draft.bidAction !== "pause" && (
                  <div className="relative w-24">
                    <Input type="number" min="1" max="900" inputMode="numeric" value={draft.bidPercent} onChange={(e) => set("bidPercent", e.target.value)} className="h-8 pr-7 text-sm tabular-nums" aria-label="Bid change, percent" aria-invalid={!!show(errors.bid)} />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                  </div>
                )}
              </div>
              {err(show(errors.bid))}
            </Group>

            <Group title="Hours of day" className="border-t border-border">
              <Label tip="The hour windows the adjustment applies to, in the marketplace's time zone.">Hours of day</Label>
              {/* Fixed height (toggle + three window rows + Add window), whatever the mode or the number of windows: the
                  card never grows; more windows scroll inside the list. */}
              <div className="h-[178px] space-y-2">
                <BarSegmented<"all" | "range">
                  value={draft.hourMode}
                  onChange={(v) => set("hourMode", v)}
                  aria-label="Hours"
                  items={[
                    { value: "all", label: "All day" },
                    { value: "range", label: "Time windows" },
                  ]}
                />
                {draft.hourMode === "range" && (
                  <div className="space-y-2">
                    {/* One window per row, every row the same size: label, from, to, remove. Past three rows the list
                        scrolls on its own, so adding windows never makes the card taller. */}
                    <div ref={windowsRef} className="max-h-[106px] w-fit space-y-2 overflow-y-auto overscroll-contain pr-1">
                    {draft.ranges.map((r, idx) => (
                      <div key={idx} className="flex h-[var(--k-control-h)] w-fit items-center gap-1 rounded-md border border-border bg-surface pl-2.5 pr-1">
                        <span className="w-[62px] shrink-0 text-2xs font-medium text-muted-foreground">Window {idx + 1}</span>
                        {(["start", "end"] as const).map((k, j) => (
                          <span key={k} className="contents">
                            {j === 1 && <span className="px-1 text-2xs text-muted-foreground">to</span>}
                            <Select value={r[k]} onValueChange={(v) => set("ranges", draft.ranges.map((x, i) => (i === idx ? { ...x, [k]: v } : x)))}>
                              <SelectTrigger className="h-[calc(var(--k-control-h)-8px)] w-[84px] px-2 text-xs tabular-nums" aria-label={`Window ${idx + 1} ${k === "start" ? "from" : "to"}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {HOURS.map((h) => (
                                  <SelectItem key={h} value={h} className="text-xs tabular-nums">
                                    {h}:00
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </span>
                        ))}
                        <button
                          type="button"
                          disabled={draft.ranges.length < 2}
                          onClick={() => set("ranges", draft.ranges.filter((_, i) => i !== idx))}
                          className="ml-1 flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                          aria-label={`Remove window ${idx + 1}`}
                          title={draft.ranges.length < 2 ? "At least one window" : "Remove window"}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    </div>
                    {(() => {
                      const next = nextFreeWindow(draft.ranges);
                      const full = draft.ranges.length >= MAX_WINDOWS || !next;
                      return (
                        <Button
                          type="button"
                          variant="text"
                          size="xs"
                          className="gap-1"
                          disabled={full}
                          title={full ? (next ? `Up to ${MAX_WINDOWS} windows` : "Every hour is already covered") : `Adds ${next!.start}:00 to ${next!.end}:00`}
                          onClick={() => {
                            if (!next) return;
                            set("ranges", [...draft.ranges, next]);
                            // bring the new window into view inside the list
                            window.setTimeout(() => windowsRef.current?.scrollTo({ top: windowsRef.current.scrollHeight, behavior: reduce ? "auto" : "smooth" }), 0);
                          }}
                        >
                          <Plus className="h-3 w-3" /> Add window
                        </Button>
                      );
                    })()}
                  </div>
                )}
              </div>
              {err(show(errors.hours))}
            </Group>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
