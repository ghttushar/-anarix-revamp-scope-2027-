import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Calendar as CalendarIcon, Check, Moon, Sun, Trash2, CalendarDays } from "lucide-react";
import { AanMascot } from "@/components/aan/AanMascot";
import { AanLogo } from "@/components/aan/AanLogo";
import { ImpactDateRangePair } from "@/components/advertising/ImpactDateRangePair";
import { BarChipTrigger } from "@/components/bars";
import { DatePicker, DateRangePanel, DateRangePicker, formatRange, type Range } from "@/components/kit/DatePicker";
import { HoldButton } from "@/components/motion/HoldButton";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TooltipProvider } from "@/components/ui/tooltip";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { format, subDays } from "date-fns";

import { AanWord } from "@/components/aan/AanWord";
/*
  System lab: every place the app has more than one version of the same component, side by side.
  Each variant has a code (A1, B2…). The user picks one per section; the pick becomes the only version app-wide.
*/

const today = new Date();
const RANGE: Range = { from: subDays(today, 7), to: today };

/* ───────────── shell ───────────── */

function Section({ id, n, title, note, children }: { id: string; n: number; title: string; note: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-xl border border-border bg-card p-6">
      <div className="mb-1 flex items-baseline gap-3">
        <span className="text-xs font-semibold tabular-nums text-muted-foreground">{String(n).padStart(2, "0")}</span>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
      </div>
      <p className="mb-5 max-w-3xl text-xs text-muted-foreground">{note}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  );
}

function Variant({ code, name, where, children, current }: { code: string; name: string; where: string; children: ReactNode; current?: boolean }) {
  return (
    <div className="flex flex-col rounded-lg border border-border bg-background/40">
      <div className="flex min-h-[120px] flex-1 items-center justify-center p-6">{children}</div>
      <div className="border-t border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="rounded bg-foreground px-1.5 py-0.5 text-2xs font-semibold tabular-nums text-background">{code}</span>
          <span className="text-xs font-medium text-foreground">{name}</span>
          {current && <span className="ml-auto text-2xs text-muted-foreground">most used today</span>}
        </div>
        <p className="mt-1 text-2xs text-muted-foreground">{where}</p>
      </div>
    </div>
  );
}

/* ───────────── hold behaviour shared by the new hold variants ───────────── */

function useHold(onDone: () => void, ms = 900) {
  const [p, setP] = useState(0);
  const raf = useRef(0);
  const holding = useRef(false);
  const t0 = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const begin = () => {
    if (holding.current) return;
    holding.current = true;
    t0.current = performance.now() - p * ms;
    const tick = (now: number) => {
      if (!holding.current) return;
      const v = Math.min(1, (now - t0.current) / ms);
      setP(v);
      if (v >= 1) {
        holding.current = false;
        onDone();
        window.setTimeout(() => setP(0), 700);
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const end = () => {
    if (!holding.current) return;
    holding.current = false;
    cancelAnimationFrame(raf.current);
    const from = p;
    const s = performance.now();
    const drain = (now: number) => {
      const v = Math.max(0, from - (now - s) / 250);
      setP(v);
      if (v > 0) raf.current = requestAnimationFrame(drain);
    };
    raf.current = requestAnimationFrame(drain);
  };
  const handlers = {
    onPointerDown: begin,
    onPointerUp: end,
    onPointerLeave: end,
    onKeyDown: (e: React.KeyboardEvent) => {
      if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
        e.preventDefault();
        begin();
      }
    },
    onKeyUp: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && end(),
  };
  return { p, handlers };
}

const saved = () => toast.success("Saved");
const deleted = () => toast.success("Deleted");

/** E1: outline primary that fills from left to right. */
function HoldSaveSweep() {
  const { p, handlers } = useHold(saved);
  return (
    <button type="button" {...handlers} className={cn("relative isolate inline-flex h-9 select-none items-center gap-1.5 overflow-hidden rounded-md border border-primary/50 px-4 text-sm font-medium text-primary-text", p > 0.5 && "text-primary-foreground")}>
      <span aria-hidden className="absolute inset-y-0 left-0 -z-10 bg-primary" style={{ width: `${p * 100}%` }} />
      {p >= 1 ? <Check className="h-4 w-4" /> : null}
      {p >= 1 ? "Saved" : "Save"}
    </button>
  );
}

/** E2: the normal solid Save, with a small ring that fills beside the label. */
function HoldSaveRing() {
  const { p, handlers } = useHold(saved);
  const c = 2 * Math.PI * 7;
  return (
    <button type="button" {...handlers} className="k-primary inline-flex h-9 select-none items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
      <svg viewBox="0 0 18 18" className="h-4 w-4 -rotate-90">
        <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeOpacity={0.3} strokeWidth="2" />
        <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={c} strokeDashoffset={c * (1 - p)} strokeLinecap="round" />
      </svg>
      {p >= 1 ? "Saved" : "Save"}
    </button>
  );
}

/** E3: the normal solid Save; a darker band sweeps under the label and the label says what's happening. */
function HoldSaveLabel() {
  const { p, handlers } = useHold(saved);
  return (
    <button type="button" {...handlers} className="k-primary relative isolate inline-flex h-9 min-w-[124px] select-none items-center justify-center overflow-hidden rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
      <span aria-hidden className="absolute inset-y-0 left-0 -z-10 bg-black/20" style={{ width: `${p * 100}%` }} />
      {p >= 1 ? "Saved" : p > 0 ? "Hold to save…" : "Save"}
    </button>
  );
}

/** F2: quiet red text with a thin bar that fills underneath. */
function HoldDeleteUnderline() {
  const { p, handlers } = useHold(deleted);
  return (
    <button type="button" {...handlers} className="relative inline-flex h-8 select-none items-center gap-1.5 px-2 text-xs font-medium text-destructive">
      <Trash2 className="h-3.5 w-3.5" />
      {p > 0 && p < 1 ? "Keep holding…" : "Delete"}
      <span aria-hidden className="absolute bottom-0.5 left-2 right-2 h-0.5 rounded-full bg-destructive/15">
        <span className="block h-full rounded-full bg-destructive" style={{ width: `${p * 100}%` }} />
      </span>
    </button>
  );
}

/* ───────────── single-date trigger variants (same calendar, different trigger) ───────────── */

function DayPop({ trigger, value, onChange, footer = "today-clear" }: { trigger: ReactNode; value?: Date; onChange: (d?: Date) => void; footer?: "today-clear" | "apply" }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date | undefined>(value);
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); setDraft(value); }}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={footer === "apply" ? draft : value} onSelect={(d) => (footer === "apply" ? setDraft(d) : (onChange(d), setOpen(false)))} initialFocus />
        <div className="flex items-center justify-end gap-1 border-t border-border p-2">
          {footer === "today-clear" ? (
            <>
              <Button variant="text" size="xs" onClick={() => { onChange(undefined); setOpen(false); }}>Clear</Button>
              <Button variant="outline" size="xs" onClick={() => { onChange(new Date()); setOpen(false); }}>Today</Button>
            </>
          ) : (
            <>
              <Button variant="text" size="xs" onClick={() => setOpen(false)}>Cancel</Button>
              <Button size="xs" onClick={() => { onChange(draft); setOpen(false); }}>Apply</Button>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ───────────── comparison D2: one trigger, both ranges inside ───────────── */

function CompareOneTrigger() {
  const [prev, setPrev] = useState<Range>({ from: subDays(today, 15), to: subDays(today, 8) });
  const [cur, setCur] = useState<Range>(RANGE);
  const [side, setSide] = useState<"prev" | "cur">("cur");
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <BarChipTrigger icon={<CalendarIcon />} value={`${formatRange(cur)}  vs  ${formatRange(prev)}`} aria-label="Compare periods" />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="flex gap-1 border-b border-border p-2">
          {(["cur", "prev"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setSide(s)} className={cn("rounded-md px-3 py-1.5 text-xs", side === s ? "bg-selected font-medium text-primary-text" : "text-muted-foreground hover:bg-hover")}>
              {s === "cur" ? "Impact" : "Previous"} · {formatRange(s === "cur" ? cur : prev)}
            </button>
          ))}
        </div>
        <DateRangePanel
          key={side}
          value={side === "cur" ? cur : prev}
          onCancel={() => setOpen(false)}
          onApply={(r) => {
            if (side === "cur") setCur(r);
            else setPrev(r);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/* ───────────── page ───────────── */

const SECTIONS = [
  ["aan", "Ask Aan button"],
  ["range", "Date range"],
  ["single", "Single date"],
  ["footer", "Date picker footer"],
  ["compare", "Date comparison"],
  ["save", "Hold to save"],
  ["delete", "Hold to delete / archive"],
  ["text", "Cancel & Back"],
] as const;

export default function SystemLab() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const [r1, setR1] = useState(RANGE);
  const [r2, setR2] = useState(RANGE);
  const [r3, setR3] = useState(RANGE);
  const [d, setD] = useState<Date | undefined>(today);
  const [impact, setImpact] = useState({
    previous: { from: subDays(today, 15), to: subDays(today, 8) },
    impact: { from: subDays(today, 7), to: today },
  });

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background text-foreground">
        <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-6 py-3">
            <h1 className="mr-3 text-sm font-semibold">System lab</h1>
            {SECTIONS.map(([id, label], i) => (
              <a key={id} href={`#${id}`} className="rounded-full border border-border px-2.5 py-1 text-2xs text-muted-foreground hover:bg-hover hover:text-foreground">
                {i + 1} {label}
              </a>
            ))}
            <Button variant="ghost" size="icon-sm" className="ml-auto" onClick={() => setDark((v) => !v)} aria-label="Toggle dark mode">
              {dark ? <Sun /> : <Moon />}
            </Button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
          <p className="max-w-3xl text-sm text-muted-foreground">
            Every place the app has more than one version of the same thing. Pick one code per section (e.g. “A2, B1, C1, CF2, D1, E3, F1, G1 + G3”) and it becomes the only version everywhere.
          </p>

          <Section
            id="aan"
            n={1}
            title="Ask Aan button (inside pages)"
            note="Every one of these will open the same minimized Aan side panel with the page's context. The island pill and the left-nav pill stay as they are (the left nav is the only way, besides the panel's expand button, into the full Aan page). Pick the look for in-page Ask Aan buttons: Signals alerts, Work-station, Meetings, Campaign Creator, Rule Canvas, Insights, chart tooltips."
          >
            <Variant code="A1" name="Mini island pill" where="Same as the island's Ask Aan, smaller" current>
              <button type="button" className="k-inset flex h-8 items-center gap-1.5 rounded-full border border-border bg-card pl-0.5 pr-3 shadow-sm transition-all hover:border-primary/40 hover:shadow-md">
                <AanMascot size={26} state="idle" interactive={false} />
                <span className="text-xs font-medium text-foreground">Ask <AanWord /></span>
              </button>
            </Variant>
            <Variant code="A2" name="Outline button + mascot" where="Like a normal secondary button">
              <Button variant="outline" size="sm" className="gap-1.5 pl-1.5">
                <AanMascot size={20} state="idle" interactive={false} />
                Ask <AanWord />
              </Button>
            </Variant>
            <Variant code="A3" name="Text button + mascot" where="Quiet; sits in a sentence or a footer">
              <Button variant="text" size="sm" className="gap-1.5 px-1 text-primary-text hover:text-primary-text">
                <AanMascot size={18} state="idle" interactive={false} />
                Ask <AanWord />
              </Button>
            </Variant>
            <Variant code="A4" name="Aan wordmark chip" where="Uses the panel's Aan logo">
              <button type="button" className="inline-flex h-8 items-center rounded-full border border-primary/25 bg-primary/[0.06] px-3 transition-colors hover:bg-primary/10">
                <AanLogo showByAnarix={false} className="[&_span]:text-sm" />
              </button>
            </Variant>
          </Section>

          <Section
            id="range"
            n={2}
            title="Date range"
            note="One panel (presets on the left, one month, Cancel / Apply) everywhere. Pick the trigger. If you want the bar chip in page bars and the field in forms, pick both: “B1 bars + B2 forms”."
          >
            <Variant code="B1" name="Bar chip" where="Page-level metric bar, 14 pages" current>
              <DateRangePicker value={r1} onChange={setR1} />
            </Variant>
            <Variant code="B2" name="Form field" where="Forms and dialogs">
              <div className="w-60">
                <DateRangePicker value={r2} onChange={setR2} variant="field" />
              </div>
            </Variant>
            <Variant code="B3" name="Captioned box" where="Campaign Creator (Products step)">
              <DateRangePicker
                value={r3}
                onChange={setR3}
                trigger={
                  <button type="button" className="flex w-60 flex-col items-start rounded-lg border border-border bg-card px-3 py-2 text-left hover:border-primary/40">
                    <span className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">Date range</span>
                    <span className="text-sm font-medium tabular-nums text-foreground">{formatRange(r3)}</span>
                  </button>
                }
              />
            </Variant>
          </Section>

          <Section id="single" n={3} title="Single date" note="One calendar everywhere. Pick the trigger. Again, one for forms and one for tight spots is fine (“C1 forms + C2 tables”).">
            <Variant code="C1" name="Form field" where="Campaign settings, schedules, AMC, create campaign" current>
              <div className="w-52">
                <DatePicker value={d} onChange={setD} clearable />
              </div>
            </Variant>
            <Variant code="C2" name="Table cell button" where="Campaign table start / end cells">
              <DayPop
                value={d}
                onChange={setD}
                trigger={
                  <Button variant="outline" size="sm" className="w-[130px] justify-start gap-2 text-xs font-normal">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {d ? format(d, "MMM dd, yyyy") : "Pick a date"}
                  </Button>
                }
              />
            </Variant>
            <Variant code="C3" name="Ghost text" where="Profitability period board">
              <DayPop
                value={d}
                onChange={setD}
                trigger={
                  <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs font-medium text-foreground">
                    {d ? format(d, "d MMM yyyy") : "Pick a day"}
                  </Button>
                }
              />
            </Variant>
            <Variant code="C4" name="Icon only" where="Notifications drawer, bulk end-date">
              <DayPop value={d} onChange={setD} trigger={<Button variant="ghost" size="icon-sm" aria-label="Pick a date"><CalendarDays /></Button>} />
            </Variant>
            <Variant code="C5" name="Due-date chip" where="Signals Work-station tasks, alert actions">
              <DayPop
                value={d}
                onChange={setD}
                trigger={
                  <button type="button" className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-xs text-foreground hover:bg-hover">
                    <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                    Due {d ? format(d, "d MMM") : "—"}
                  </button>
                }
              />
            </Variant>
          </Section>

          <Section id="footer" n={4} title="Single date footer" note="What sits under the calendar. Open each to try it.">
            <Variant code="CF1" name="Today / Clear — picks on click" where="Kit date picker today" current>
              <DayPop value={d} onChange={setD} footer="today-clear" trigger={<Button variant="outline" size="sm">{d ? format(d, "d MMM yyyy") : "Pick"}</Button>} />
            </Variant>
            <Variant code="CF2" name="Cancel / Apply — confirm first" where="Bulk end-date today">
              <DayPop value={d} onChange={setD} footer="apply" trigger={<Button variant="outline" size="sm">{d ? format(d, "d MMM yyyy") : "Pick"}</Button>} />
            </Variant>
          </Section>

          <Section id="compare" n={5} title="Date comparison" note="Only Impact Analysis compares two periods today. Pick how the two ranges are picked.">
            <Variant code="D1" name="Two joined chips with “vs”" where="Impact Analysis (and its campaign / ad group pages)" current>
              <ImpactDateRangePair previous={impact.previous} impact={impact.impact} onChange={setImpact} />
            </Variant>
            <Variant code="D2" name="One chip, both ranges inside" where="New: switch Impact / Previous inside one popover">
              <CompareOneTrigger />
            </Variant>
          </Section>

          <Section id="save" n={6} title="Hold to save" note="Every Save button (Save, Save changes, Save draft, Save COGS, Save card, Save targeting, Save action). Press and hold; let go early and nothing happens.">
            <Variant code="E1" name="Outline that fills" where="Primary edge; the fill sweeps across">
              <HoldSaveSweep />
            </Variant>
            <Variant code="E2" name="Solid with a ring" where="Looks like today's Save; a ring fills beside the label">
              <HoldSaveRing />
            </Variant>
            <Variant code="E3" name="Solid, label guides you" where="Looks like today's Save; says “Hold to save…” while held">
              <HoldSaveLabel />
            </Variant>
          </Section>

          <Section id="delete" n={7} title="Hold to delete / archive" note="Every Delete, Remove (of saved things), Disconnect and Archive. Chip and unsaved-row “×” stay one click.">
            <Variant code="F1" name="Red outline that fills + burst" where="Today: Targeting Actions archive, Rule campaigns remove" current>
              <HoldButton onConfirm={deleted}>
                <Trash2 /> Delete
              </HoldButton>
            </Variant>
            <Variant code="F2" name="Red text with a bar underneath" where="Quieter; good in menus and rows">
              <HoldDeleteUnderline />
            </Variant>
            <Variant code="F3" name="Icon only (in table rows)" where="Today: keyword tracker, scheduled jobs, rule criteria">
              <HoldButton variant="icon" onConfirm={deleted} aria-label="Delete">
                <Trash2 />
              </HoldButton>
            </Variant>
          </Section>

          <Section id="text" n={8} title="Cancel & Back" note="All Cancel and Back are text buttons. Pick the ink for Cancel and the shape of Back.">
            <Variant code="G1" name="Cancel in grey ink" where="Today, app-wide" current>
              <div className="flex items-center gap-2">
                <Button variant="text" size="sm">Cancel</Button>
                <Button size="sm">Save</Button>
              </div>
            </Variant>
            <Variant code="G2" name="Cancel in primary ink" where="Text in brand colour">
              <div className="flex items-center gap-2">
                <Button variant="text" size="sm" className="text-primary-text hover:text-primary/80">Cancel</Button>
                <Button size="sm">Save</Button>
              </div>
            </Variant>
            <Variant code="G3" name="Back with an arrow" where="Step footers, detail pages">
              <Button variant="text" size="sm" className="gap-1.5">
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Button>
            </Variant>
            <Variant code="G4" name="Back, word only" where="Plain">
              <Button variant="text" size="sm">Back</Button>
            </Variant>
          </Section>
        </main>
      </div>
    </TooltipProvider>
  );
}
