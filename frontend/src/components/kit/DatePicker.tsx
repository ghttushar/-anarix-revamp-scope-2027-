import { forwardRef, useEffect, useState, type ReactNode } from "react";
import { useGroupFit } from "@/components/bars/groupFit";
import {
  differenceInCalendarDays, endOfMonth, endOfQuarter, endOfWeek, format, isSameDay, isSameYear, isValid, parseISO, startOfMonth, startOfQuarter,
  startOfWeek, subDays, subMonths, subQuarters, subWeeks,
} from "date-fns";
import type { DateRange as RDRange, Matcher } from "react-day-picker";
import { AnxCalendar } from "@/components/icons";
import { BarChipTrigger } from "@/components/bars";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/*
  The app's date pickers, compact: one month (28px days), a short preset rail for ranges, and the choice spelled out
  in the footer. ONE date picker for the whole app — pick the variant, never build another:
   - DateRangePicker                 — range with the preset rail (page bars, dashboards); chip or field.
   - DateRangePicker presets={false} — range, calendar only.
   - DateComparePicker               — compare: Current / Previous ranges (DateComparePicker.tsx).
   - DatePicker / DateField          — one date (Date, or a "yyyy-MM-dd" string as a drop-in for <input type="date">).
   - DateOpenRangePicker             — range whose end can stay open.
   - DateMultiPicker                 — several separate dates.
  DateRangePanel is the range popover body shared by the range and compare variants.
*/

export type Range = { from: Date; to: Date };

const today = () => new Date();
/** A quick range for the preset rail. Pages with their own definitions (legacy presets ending yesterday, the
 *  creator's 90-day option) pass their own list. */
export type DatePreset = { label: string; group?: string; get: () => Range; /** The table grain this range reads at ("Daily", "Monthly"). */ frequency?: string };

export const DATE_PRESETS: DatePreset[] = [
  { group: "Days", label: "Today", get: () => ({ from: today(), to: today() }) },
  { group: "Days", label: "Yesterday", get: () => { const d = subDays(today(), 1); return { from: d, to: d }; } },
  { group: "Days", label: "Last 7 days", get: () => ({ from: subDays(today(), 6), to: today() }) },
  { group: "Days", label: "Last 14 days", get: () => ({ from: subDays(today(), 13), to: today() }) },
  { group: "Days", label: "Last 30 days", get: () => ({ from: subDays(today(), 29), to: today() }) },
  { group: "Days", label: "Last 60 days", get: () => ({ from: subDays(today(), 59), to: today() }) },
  { group: "Weeks", label: "This week", get: () => ({ from: startOfWeek(today()), to: today() }) },
  { group: "Weeks", label: "Last week", get: () => { const s = startOfWeek(subWeeks(today(), 1)); return { from: s, to: endOfWeek(s) }; } },
  { group: "Months", label: "This month", get: () => ({ from: startOfMonth(today()), to: today() }) },
  { group: "Months", label: "Last month", get: () => { const s = startOfMonth(subMonths(today(), 1)); return { from: s, to: endOfMonth(s) }; } },
  { group: "Months", label: "Last 3 months", get: () => ({ from: subMonths(today(), 3), to: today() }) },
  { group: "Quarters", label: "This quarter", get: () => ({ from: startOfQuarter(today()), to: today() }) },
  { group: "Quarters", label: "Last quarter", get: () => { const s = startOfQuarter(subQuarters(today(), 1)); return { from: s, to: endOfQuarter(s) }; } },
];

/** A page's own presets (kept first, as they are) followed by the standard weeks / months / quarters, so every range
 *  picker offers "This week" … "Last quarter" like the page bar does. Labels the page already has aren't repeated. */
export function withStandardPresets(own: DatePreset[]): DatePreset[] {
  const have = new Set(own.map((p) => p.label.toLowerCase()));
  return [
    ...own.map((p) => ({ group: "Days", ...p })),
    ...DATE_PRESETS.filter((p) => p.group !== "Days" && !have.has(p.label.toLowerCase())),
  ];
}

/** "Nov 12 – 30", "Nov 12 – Dec 3", "Dec 28, 2025 – Jan 4, 2026", or one day — the year only when it isn't this one. */
export function formatRange(r: Range) {
  const now = today();
  const y = (d: Date) => (isSameYear(d, now) ? "" : `, ${format(d, "yyyy")}`);
  if (isSameDay(r.from, r.to)) return `${format(r.from, "MMM d")}${y(r.from)}`;
  if (isSameYear(r.from, r.to) && r.from.getMonth() === r.to.getMonth()) return `${format(r.from, "MMM d")} – ${format(r.to, "d")}${y(r.to)}`;
  if (isSameYear(r.from, r.to)) return `${format(r.from, "MMM d")} – ${format(r.to, "MMM d")}${y(r.to)}`;
  return `${format(r.from, "MMM d, yyyy")} – ${format(r.to, "MMM d, yyyy")}`;
}
export const formatDay = (d: Date) => format(d, isSameYear(d, today()) ? "MMM d" : "MMM d, yyyy");

const sameRange = (a: Range, b: Range) => isSameDay(a.from, b.from) && isSameDay(a.to, b.to);

/** The range panel's month: days share the pane's full width, so the pane never grows or shrinks. */
const PANE_DAYS = {
  month: "w-full space-y-1",
  head_cell: "flex-1 text-muted-foreground font-medium text-2xs",
  cell: "relative h-[30px] flex-1 p-0 text-center text-xs focus-within:z-20 [&:has([aria-selected])]:bg-primary/10 [&:has(>.day-range-start)]:rounded-l-md [&:has(>.day-range-end)]:rounded-r-md first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md",
  day: "inline-flex h-[30px] w-full items-center justify-center rounded-md p-0 text-xs font-normal transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none",
};

/**
 * The range picker's body, one fixed size whatever is picked: presets on the left; on the right the start and end date
 * (the outlined one is what the next click sets), one month, and the length and Apply underneath.
 */
export function DateRangePanel({
  value,
  onApply,
  onCancel,
  presets = true,
  disabled,
  maxDays,
  hint,
  custom,
  snug,
}: {
  /** Tighter padding, for a panel squeezed to a page bar group's width. */
  snug?: boolean;
  value: Range;
  onApply: (r: Range) => void;
  onCancel?: () => void;
  /** true = the standard list, false = none, or this page's own list. */
  presets?: boolean | DatePreset[];
  disabled?: Matcher | Matcher[];
  /** Longest allowed range (both ends counted); a longer pick says so and can't be applied. */
  maxDays?: number;
  /** A quiet note under the footer ("Inventory is always today's stock…"). */
  hint?: ReactNode;
  /** End the preset rail with "Custom Range", marked when the range isn't one of the presets. */
  custom?: boolean;
}) {
  const list = presets === true ? DATE_PRESETS : presets === false ? [] : presets;
  const [draft, setDraft] = useState<RDRange | undefined>({ from: value.from, to: value.to });
  const [month, setMonth] = useState<Date>(value.to);
  // Which end the next click sets. A fresh start clears the end; picking Start yourself keeps it.
  const [edge, setEdge] = useState<"from" | "to">("from");
  const [keepEnd, setKeepEnd] = useState(false);
  const aim = (e: "from" | "to", keep = false) => { setEdge(e); setKeepEnd(keep); };
  const pickDay = (d: Date) => {
    if (edge === "to" && draft?.from) {
      if (d < draft.from && !isSameDay(d, draft.from)) { setDraft({ from: d, to: undefined }); return; }
      setDraft({ from: draft.from, to: d });
      aim("from");
      return;
    }
    const keep = keepEnd && draft?.to && d <= draft.to;
    setDraft({ from: d, to: keep ? draft.to : undefined });
    aim(keep ? "from" : "to");
  };
  useEffect(() => {
    setEdge("from");
    setKeepEnd(false);
    setDraft({ from: value.from, to: value.to });
    setMonth(value.to);
  }, [value.from, value.to]);
  const complete = draft?.from && draft?.to ? { from: draft.from, to: draft.to } : draft?.from ? { from: draft.from, to: draft.from } : null;
  const span = complete ? differenceInCalendarDays(complete.to, complete.from) + 1 : 0;
  const tooLong = !!maxDays && span > maxDays;
  let lastGroup = "";
  return (
    <div className="flex" data-date-range-panel>
      {list.length > 0 && (
        <div className={cn("min-w-0 border-r border-border", snug ? "p-0.5" : "p-1", custom ? "w-max min-w-[144px] flex-1" : "w-[144px] shrink-0")} role="listbox" aria-label="Quick ranges">
          {list.map((p) => {
            const on = complete ? sameRange(complete, p.get()) : false;
            const divider = !!p.group && !!lastGroup && lastGroup !== p.group;
            lastGroup = p.group ?? lastGroup;
            return (
              <div key={p.label}>
                {divider && <div aria-hidden className="mx-1.5 my-1 h-px bg-border" />}
                <button
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => {
                    const r = p.get();
                    setDraft(r);
                    aim("from");
                    setMonth(r.to);
                  }}
                  title={p.label}
                  className={cn(
                    "flex h-6 w-full items-center rounded text-left text-xs transition-colors duration-press",
                    // Squeezed to a bar group, a long preset wraps to a second line rather than being cut off.
                    snug ? "h-auto min-h-6 px-1.5 py-1 leading-tight" : "px-2",
                    custom && !snug && "block truncate whitespace-nowrap leading-6",
                    on ? "bg-tint font-medium text-primary-text" : "text-foreground hover:bg-hover",
                  )}
                >
                  {p.label}
                </button>
              </div>
            );
          })}
          {custom && (() => {
            // Marked whenever the range isn't one of the presets; picking it clears the range for a fresh pick.
            const on = !!complete && !list.some((p) => sameRange(complete, p.get()));
            return (
              <button
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => { setDraft(undefined); aim("from"); }}
                className={cn(
                  "flex h-6 w-full items-center whitespace-nowrap rounded px-2 text-left text-xs transition-colors duration-press",
                  on ? "bg-tint font-medium text-primary-text" : "text-foreground hover:bg-hover",
                )}
              >
                Custom Range
              </button>
            );
          })()}
        </div>
      )}
      <div className="flex w-[264px] shrink-0 flex-col">
        <div className={cn("grid grid-cols-2 gap-1.5", snug ? "px-1.5 pt-1.5" : "px-2.5 pt-2.5")}>
          {(["from", "to"] as const).map((e) => {
            const d = draft?.[e];
            return (
              <button
                key={e}
                type="button"
                aria-pressed={edge === e}
                onClick={() => { aim(e, true); if (d) setMonth(d); }}
                className={cn(
                  "min-w-0 rounded-md border px-2 py-1 text-left transition-colors duration-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  edge === e ? "border-primary/60 bg-tint" : "border-border hover:bg-hover",
                )}
              >
                <span className="block text-2xs leading-4 text-muted-foreground">{e === "from" ? "Start" : "End"}</span>
                <span className={cn("block truncate text-xs font-medium leading-4 tabular-nums", d ? "text-foreground" : "text-muted-foreground")}>{d ? format(d, "MMM d, yyyy") : "Pick a date"}</span>
              </button>
            );
          })}
        </div>
        <Calendar
          mode="range"
          fixedWeeks
          classNames={PANE_DAYS}
          month={month}
          onMonthChange={setMonth}
          selected={draft}
          onSelect={(_, day) => pickDay(day)}
          disabled={disabled}
          numberOfMonths={1}
          className={cn("pointer-events-auto pb-2 pt-1.5", snug && "p-1.5")}
        />
        {/* Pinned to the bottom: the preset rail is often taller than the month. */}
        <div className="mt-auto flex items-center gap-2 border-t border-border px-2.5 py-2">
          <span className={cn("min-w-0 flex-1 truncate text-xs tabular-nums", tooLong ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
            {!complete ? "Pick a start date" : tooLong ? `${span} days, up to ${maxDays}` : `${span.toLocaleString()} day${span === 1 ? "" : "s"}`}
          </span>
          {onCancel && (
            <Button variant="text" size="xs" onClick={onCancel}>Cancel</Button>
          )}
          <Button size="xs" disabled={!complete || tooLong} onClick={() => complete && !tooLong && onApply(complete)}>Apply</Button>
        </div>
        {hint && <p className="border-t border-border px-2.5 py-1.5 text-2xs leading-snug text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

/** A range picker. `variant="chip"` for page bars (BarChipTrigger), `"field"` for forms. */
export function DateRangePicker({
  value,
  onChange,
  label,
  variant = "chip",
  presets = true,
  align = "start",
  disabled,
  maxDays,
  hint,
  className,
  trigger,
  readOnly,
  custom,
  icon,
}: {
  /** The trigger's icon (default the line calendar). */
  icon?: ReactNode;
  value: Range;
  onChange: (r: Range) => void;
  label?: string;
  variant?: "chip" | "field";
  presets?: boolean | DatePreset[];
  align?: "start" | "center" | "end";
  disabled?: Matcher | Matcher[];
  maxDays?: number;
  hint?: ReactNode;
  className?: string;
  /** Replace the trigger entirely (it must forward a ref, e.g. a Button). */
  trigger?: ReactNode;
  /** Shows the range but can't be opened (a widget preview, a locked form). */
  readOnly?: boolean;
  /** End the preset rail with "Custom Range". */
  custom?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // In a page bar group the menu starts at the group's edge (groupFit) but keeps its own, universal width: squeezed to a
  // short group (Day Parting's date + Metric) the presets and calendar overlapped.
  const { ref: triggerRef, fit, measure } = useGroupFit();
  const onOpenChange = (next: boolean) => {
    if (next) measure();
    setOpen(next);
  };
  const text = formatRange(value);
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild ref={triggerRef}>
        {trigger ??
          (variant === "chip" ? (
            <BarChipTrigger icon={icon ?? <AnxCalendar />} label={label} value={text} aria-label={label ?? "Date range"} className={className} disabled={readOnly} />
          ) : (
            <FieldTrigger className={className} aria-label={label ?? "Date range"} disabled={readOnly}>{text}</FieldTrigger>
          ))}
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-0"
        align={fit ? "start" : align}
        alignOffset={fit?.offset}
        side="bottom"
      >
        <DateRangePanel
          value={value}
          presets={presets}
          custom={custom}
          disabled={disabled}
          maxDays={maxDays}
          hint={hint}
          onCancel={() => setOpen(false)}
          onApply={(r) => {
            onChange(r);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

// forwardRef so Radix's PopoverTrigger asChild can hand it a ref (positioning + focus return).
const FieldTrigger = forwardRef<HTMLButtonElement, { children?: ReactNode; className?: string; placeholder?: boolean; icon?: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>>(function FieldTrigger({ children, className, placeholder, icon, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      data-date-field=""
      {...rest}
      className={cn(
        "flex h-8 w-full items-center gap-2 rounded-md border border-input bg-field px-2.5 text-left text-xs transition-colors duration-press hover:bg-hover",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
        "data-[state=open]:border-primary/50 data-[state=open]:ring-2 data-[state=open]:ring-primary/15",
        className,
      )}
    >
      {icon ?? <AnxCalendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
      <span className={cn("min-w-0 flex-1 truncate tabular-nums", placeholder ? "text-muted-foreground" : "text-foreground")}>{children}</span>
    </button>
  );
});

/** One date. */
export function DatePicker({
  value,
  onChange,
  placeholder = "Pick a date",
  clearable = false,
  disabled,
  disabledDays,
  className,
  id,
  align = "start",
  formatValue = formatDay,
  popoverClassName,
  icon,
  variant = "field",
  "aria-label": ariaLabel,
}: {
  /** The trigger's icon (default the line calendar). */
  icon?: ReactNode;
  /** "chip": the page level metric bar's date chip face (calendar, value in primary, caret) instead of a form field. */
  variant?: "field" | "chip";
  value?: Date;
  onChange: (d: Date | undefined) => void;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  disabledDays?: Matcher | Matcher[];
  className?: string;
  id?: string;
  align?: "start" | "center" | "end";
  /** The face text for a picked date (default "Dec 3"); e.g. the whole month a picked day stands for. */
  formatValue?: (d: Date) => string;
  /** Extra classes for the popover (e.g. a z-index above a drawer). */
  popoverClassName?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {variant === "chip" ? (
          // Empty: just the placeholder as the chip's name; picked: the day in primary, like the page bar's date range.
          <BarChipTrigger data-bar-outline="" id={id} className={className} disabled={disabled} aria-label={ariaLabel} icon={icon ?? <AnxCalendar />} label={value ? undefined : placeholder} value={value ? formatValue(value) : undefined} />
        ) : (
          <FieldTrigger id={id} className={className} disabled={disabled} placeholder={!value} aria-label={ariaLabel} icon={icon}>
            {value ? formatValue(value) : placeholder}
          </FieldTrigger>
        )}
      </PopoverTrigger>
      <PopoverContent className={cn("w-auto p-0", popoverClassName)} align={align}>
        <Calendar
          mode="single"
          selected={value}
          defaultMonth={value}
          disabled={disabledDays}
          onSelect={(d) => {
            onChange(d ?? undefined);
            setOpen(false);
          }}
          initialFocus
          className="pointer-events-auto"
        />
        <div className="flex items-center justify-between border-t border-border px-2 py-1.5">
          <Button variant="ghost" size="xs" onClick={() => { onChange(today()); setOpen(false); }}>Today</Button>
          {clearable && value && (
            <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={() => { onChange(undefined); setOpen(false); }}>Clear</Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** A drop-in for <input type="date">: value and onChange use "yyyy-MM-dd" strings ("" = empty). */
export function DateField({
  value,
  onChange,
  ...rest
}: Omit<Parameters<typeof DatePicker>[0], "value" | "onChange"> & { value: string; onChange: (iso: string) => void }) {
  const d = value ? parseISO(value) : undefined;
  return <DatePicker value={d && isValid(d) ? d : undefined} onChange={(n) => onChange(n ? format(n, "yyyy-MM-dd") : "")} {...rest} />;
}

/** A range whose end can stay open ("runs until you stop it"): a start date, then optionally an end date. */
export function DateOpenRangePicker({
  value,
  onChange,
  placeholder = "Pick a start date",
  disabledDays,
  className,
  align = "start",
}: {
  value: { from?: Date; to?: Date } | undefined;
  onChange: (r: { from: Date; to?: Date } | undefined) => void;
  placeholder?: string;
  disabledDays?: Matcher | Matcher[];
  className?: string;
  align?: "start" | "center" | "end";
}) {
  const text = value?.from ? `${formatDay(value.from)} – ${value.to ? formatDay(value.to) : "no end date"}` : null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <FieldTrigger className={className} placeholder={!text} aria-label="Date range">{text ?? placeholder}</FieldTrigger>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align={align}>
        <Calendar
          mode="range"
          selected={value?.from ? { from: value.from, to: value.to } : undefined}
          onSelect={(r) => onChange(r?.from ? { from: r.from, to: r.to } : undefined)}
          disabled={disabledDays}
          defaultMonth={value?.from}
          initialFocus
          className="pointer-events-auto"
        />
        <div className="flex items-center gap-2 border-t border-border px-2.5 py-2">
          <span className="min-w-0 flex-1 text-2xs text-muted-foreground">Pick a start, then an end — or leave the end open.</span>
          {value?.from && <Button variant="text" size="xs" onClick={() => onChange(undefined)}>Clear</Button>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Several separate dates (e.g. days a rule skips). The face counts them; the page lists them. */
export function DateMultiPicker({
  value,
  onChange,
  placeholder = "Select dates",
  countLabel = (n: number) => `${n} date${n === 1 ? "" : "s"}`,
  disabled,
  disabledDays,
  defaultMonth,
  className,
  align = "start",
}: {
  value: Date[];
  onChange: (d: Date[]) => void;
  placeholder?: string;
  /** The face once dates are picked ("3 dates excluded"). */
  countLabel?: (n: number) => string;
  disabled?: boolean;
  disabledDays?: Matcher | Matcher[];
  defaultMonth?: Date;
  className?: string;
  align?: "start" | "center" | "end";
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <FieldTrigger className={className} disabled={disabled} placeholder={!value.length}>
          {value.length ? countLabel(value.length) : placeholder}
        </FieldTrigger>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align={align}>
        <Calendar mode="multiple" selected={value} onSelect={(d) => onChange(d ?? [])} disabled={disabledDays} defaultMonth={defaultMonth} initialFocus className="pointer-events-auto" />
        {value.length > 0 && (
          <div className="flex justify-end border-t border-border px-2.5 py-1.5">
            <Button variant="text" size="xs" onClick={() => onChange([])}>Clear</Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
