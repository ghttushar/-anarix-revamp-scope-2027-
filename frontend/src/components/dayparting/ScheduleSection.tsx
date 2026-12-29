import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Megaphone, Plus, X } from "lucide-react";
import { SaveButton } from "@/components/motion/SaveButton";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateField } from "@/components/kit/DatePicker";
import { AppliedChip, AppliedRow } from "@/components/kit/AppliedRow";
import { ReasonMark, WithReason } from "@/components/kit/DisabledHint";
import { MultiSearchPicker } from "@/components/bars/MultiSearchPicker";
import { BarSegmented } from "@/components/bars/BarSegmented";
import { Label } from "@/components/advertising/CampaignInfoCard";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { dayPartingCampaigns } from "@/data/mockDayParting";
import { hourRuns, hoursLabel } from "@/data/mockDaypartingJobs";
import { mockRequest } from "@/lib/mockApi";
import { PANEL, ui } from "@/lib/motion";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { DayPartingSchedule } from "@/types/dayparting";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));

/** Six, so they always fit on the form's six tracks: one line, whatever the number. */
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

/** The hours (0–23) and days (0 = Sun) a draft covers. */
export interface ScheduleCoverage {
  hours: number[];
  days: number[];
}
const ALL_DAYS = DAYS.map((_, i) => i);
const coverageOf = (d: Draft): ScheduleCoverage => ({
  hours: d.hourMode === "all" ? HOURS.map(Number) : [...new Set(d.ranges.flatMap(windowHours))],
  days: d.recurrence === "daily" ? ALL_DAYS : d.days,
});

function daysLabel(days: number[]): string {
  const key = [...days].sort().join("");
  if (key === "0123456") return "Every day";
  if (key === "12345") return "Weekdays";
  if (key === "06") return "Weekends";
  return days.map((i) => DAYS[i]).join(", ") || "No days yet";
}

/** The draft in one line: "Decrease bids by 30% · Every day · 00:00–06:00 · 2 campaigns". */
function describe(d: Draft): string {
  const { hours, days } = coverageOf(d);
  const n = d.campaigns.length;
  return [
    d.bidAction === "pause" ? "Pause ads" : `${d.bidAction === "increase" ? "Increase" : "Decrease"} bids by ${d.bidPercent || 0}%`,
    daysLabel(days),
    hours.length ? hoursLabel(hours) : "No hours yet",
    n ? `${n} campaign${n === 1 ? "" : "s"}` : "No campaigns yet",
  ].join(" · ");
}

/** Six equal tracks (four, then two, in a narrower card). Every field starts and ends on a track, so all edges line up. */
const TRACKS = "grid grid-cols-2 gap-x-4 gap-y-4 [@container(min-width:640px)_and_(max-width:1079.9px)]:grid-cols-4 [@container(min-width:1080px)]:grid-cols-6";

/**
 * Create / edit a day parting schedule in place: it unfolds inside the heatmap card, under the hours. Who and when it
 * starts on the first row, what it does and on which days on the second, the hour windows on the third, and the actions
 * at the end beside a one-line summary. The hours it covers go to `onCoverageChange`, which outlines them above.
 */
export function ScheduleSection({ open, schedule, onClose, onCoverageChange }: {
  open: boolean;
  schedule?: DayPartingSchedule;
  onClose: () => void;
  onCoverageChange?: (c: ScheduleCoverage | null) => void;
}) {
  const reduce = useReducedMotion();
  const base = useMemo(() => (schedule ? fromSchedule(schedule) : blank()), [schedule]);
  const [draft, setDraft] = useState<Draft>(base);
  const [tried, setTried] = useState(false);
  useEffect(() => onCoverageChange?.(open ? coverageOf(draft) : null), [open, draft, onCoverageChange]);
  // It opens under the hours: bring it into view once it has unfolded.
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

  /** False when a field still needs fixing: nothing is saved. */
  const save = () => {
    setTried(true);
    if (!Object.values(errors).some(Boolean)) return send();
    toast.error("Check the highlighted fields", { id: "schedule-invalid" });
    return false;
  };
  const send = async () => {
    await mockRequest();
    toast.success(schedule ? `"${draft.name.trim()}" updated` : `"${draft.name.trim()}" scheduled`, {
      description: `${draft.campaigns.length} campaign${draft.campaigns.length === 1 ? "" : "s"} · bids change from the next hour window.`,
    });
    onClose();
  };

  const campaignName = (id: string) => dayPartingCampaigns.find((c) => c.id === id)?.name ?? id;
  const nextWindow = nextFreeWindow(draft.ranges);
  const windowsFull = draft.ranges.length >= MAX_WINDOWS || !nextWindow;

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.form
          key="schedule-section"
          id="schedule-section"
          // Runs to the card's edges. Every control inside is one height (2rem), the bar controls included.
          className="-mx-4 -mb-4 overflow-hidden [--k-control-h:2rem] [container-type:inline-size] [&_.bg-field]:bg-card"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={reduce ? { duration: 0 } : { height: ui(PANEL), opacity: ui(0.24, 0.06) }}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          // Esc in an open menu or date picker only closes that menu.
          onKeyDown={(e) => e.key === "Escape" && !e.defaultPrevented && onClose()}
          aria-label={schedule ? `Edit ${schedule.name}` : "New schedule"}
        >
          <div className="mt-4 space-y-4 border-t border-border px-4 pb-5 pt-4">
            <div className="flex min-w-0 items-baseline gap-2">
              <h3 className="shrink-0 font-heading text-sm font-semibold text-foreground">{schedule ? "Edit schedule" : "New schedule"}</h3>
              {schedule && <span className="truncate text-xs text-muted-foreground">· {schedule.name}</span>}
            </div>

            {/* Who, and from when to when */}
            <div className={TRACKS}>
              <div className="col-span-2 min-w-0">
                <Label tip="The campaigns whose bids this schedule moves.">Campaigns</Label>
                <MultiSearchPicker
                  items={dayPartingCampaigns.map((c) => ({ id: c.id, name: c.name, meta: [{ value: c.status === "enabled" ? "Live" : "Paused" }, { label: "Budget", value: `$${c.budget}` }] }))}
                  selected={draft.campaigns}
                  onChange={(ids) => set("campaigns", ids)}
                  noun="campaigns"
                  placeholder="Select campaigns"
                  restingPlaceholder="Select campaigns"
                  ariaLabel="Select campaigns"
                  className="w-full min-w-[var(--radix-popover-trigger-width)]" // the menu takes the field's width
                />
                {err(show(errors.campaigns))}
              </div>
              <div className="col-span-2 min-w-0">
                <Label htmlFor="ds-name" tip="The name you see in Scheduled Jobs.">Schedule name</Label>
                <Input id="ds-name" value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Pause overnight" className="h-8 text-sm" aria-invalid={!!show(errors.name)} />
                {err(show(errors.name))}
              </div>
              <div className="min-w-0">
                <Label tip="The first day the schedule runs.">Start date</Label>
                <DateField value={draft.startDate} onChange={(v) => set("startDate", v)} className="h-8 w-full" />
              </div>
              <div className="min-w-0">
                <Label
                  tip="Tick None to keep it running until you pause it."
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
              {draft.campaigns.length > 0 && (
                <AppliedRow label={`${draft.campaigns.length} selected`} icon={Megaphone} onClearAll={() => set("campaigns", [])} className="col-span-full -my-2">
                  {draft.campaigns.map((id) => <AppliedChip key={id} value={campaignName(id)} onRemove={() => set("campaigns", draft.campaigns.filter((c) => c !== id))} />)}
                </AppliedRow>
              )}
            </div>

            {/* What it does, on which days */}
            <div className={TRACKS}>
              <div className="col-span-2 min-w-0">
                <Label tip="What happens to the campaigns' bids while a window is open. They go back to their original value when it closes.">Bid adjustment</Label>
                <div className="grid grid-cols-2 gap-x-4">
                  <Select value={draft.bidAction} onValueChange={(v) => set("bidAction", v as BidAction)}>
                    <SelectTrigger className={cn("h-8 text-sm", draft.bidAction === "pause" && "col-span-2")} aria-label="Bid action">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="increase">Increase bids by</SelectItem>
                      <SelectItem value="decrease">Decrease bids by</SelectItem>
                      <SelectItem value="pause">Pause ads</SelectItem>
                    </SelectContent>
                  </Select>
                  {draft.bidAction !== "pause" && (
                    <div className="relative">
                      <Input type="number" min="1" max="900" inputMode="numeric" value={draft.bidPercent} onChange={(e) => set("bidPercent", e.target.value)} className="h-8 pr-7 text-sm tabular-nums" aria-label="Bid change, percent" aria-invalid={!!show(errors.bid)} />
                      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                    </div>
                  )}
                </div>
                {err(show(errors.bid))}
              </div>
              <div className="col-span-2 min-w-0 [@container(min-width:1080px)]:col-span-4">
                <Label tip="Daily runs every day; Weekly runs on the days you pick.">Repeats</Label>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <BarSegmented<"daily" | "weekly">
                    value={draft.recurrence}
                    onChange={(v) => set("recurrence", v)}
                    aria-label="Repeats"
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
              </div>
            </div>

            {/* The hours: the switch, then one line of windows, a track each. Switching to All day keeps the line's height. */}
            <div>
              <Label tip="The hour windows the adjustment applies to, in the marketplace's time zone.">Hours of day</Label>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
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
                  <Button
                    type="button"
                    variant="text"
                    size="xs"
                    className="gap-1"
                    disabled={windowsFull}
                    title={windowsFull ? (nextWindow ? `Up to ${MAX_WINDOWS} windows` : "Every hour is already covered") : `Adds ${nextWindow!.start}:00 to ${nextWindow!.end}:00`}
                    onClick={() => nextWindow && set("ranges", [...draft.ranges, nextWindow])}
                  >
                    <Plus className="h-3 w-3" /> Add window
                  </Button>
                )}
              </div>
              <div className={cn(TRACKS, "mt-2 gap-y-2")}>
                {draft.hourMode === "all" ? (
                  <p className="col-span-full flex h-8 items-center text-xs text-muted-foreground">Runs around the clock, 00:00 to 24:00.</p>
                ) : (
                  draft.ranges.map((r, idx) => (
                    <div key={idx} role="group" aria-label={`Window ${idx + 1}`} className="flex h-8 min-w-0 items-center rounded-md border border-input bg-field pr-0.5 focus-within:border-primary/50">
                      {(["start", "end"] as const).map((k, j) => (
                        <span key={k} className="contents">
                          {j === 1 && <span className="shrink-0 text-2xs text-muted-foreground">to</span>}
                          <Select value={r[k]} onValueChange={(v) => set("ranges", draft.ranges.map((x, i) => (i === idx ? { ...x, [k]: v } : x)))}>
                            <SelectTrigger className="h-full min-w-0 flex-1 gap-0.5 border-0 bg-transparent pl-2 pr-1 text-xs [&>svg]:h-3 [&>svg]:w-3 tabular-nums shadow-none" aria-label={`Window ${idx + 1} ${k === "start" ? "from" : "to"}`}>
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
                      {draft.ranges.length > 1 && (
                        <button
                          type="button"
                          onClick={() => set("ranges", draft.ranges.filter((_, i) => i !== idx))}
                          className="flex h-6 w-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground"
                          aria-label={`Remove window ${idx + 1}`}
                          title="Remove window"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
              {err(show(errors.hours))}
            </div>
          </div>

          {/* What it will do, in words, then the actions. */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-4 py-3">
            <p className="min-w-0 flex-1 basis-60 text-xs text-muted-foreground" aria-live="polite">{describe(draft)}</p>
            <div className="flex shrink-0 items-center gap-2">
              <Button type="button" variant="text" size="sm" onClick={onClose}>
                Cancel
              </Button>
              {/* A new schedule can't be created until at least one campaign is selected. */}
              <WithReason
                reason={needsCampaign ? "Select at least one campaign to create the schedule" : null}
                onPoint={() => document.querySelector<HTMLInputElement>('#schedule-section input[type="search"]')?.focus()}
              >
                <SaveButton size="sm" className="min-w-16" disabled={schedule ? !dirty : needsCampaign} onSave={save}>
                  <ReasonMark show={needsCampaign} />
                  {schedule ? "Save" : "Create schedule"}
                </SaveButton>
              </WithReason>
            </div>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
