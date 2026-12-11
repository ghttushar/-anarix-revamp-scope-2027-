import { forwardRef } from "react";
import { CalendarDays, ChevronDown, X } from "lucide-react";
import { format, isAfter, isBefore, isSameDay, startOfDay } from "date-fns";
import type { DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const fmt = (d: Date) => format(d, "MMM dd, yyyy");

/** A trigger that looks like the form's other fields. */
const FieldTrigger = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { empty?: boolean }>(function FieldTrigger({ children, empty, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      {...rest}
      className="flex h-8 w-full items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-left text-xs transition-colors hover:border-primary/40 data-[state=open]:border-primary/50 data-[state=open]:ring-2 data-[state=open]:ring-primary/15"
    >
      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <span className={cn("min-w-0 flex-1 truncate", empty && "text-muted-foreground")}>{children}</span>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
    </button>
  );
});

/** The dates the rule is active: a start date and, optionally, an end date (none = runs until you stop it). */
export function RuleDateRange({ value, onChange }: { value: DateRange | undefined; onChange: (r: DateRange | undefined) => void }) {
  const today = startOfDay(new Date());
  const label = value?.from ? `${fmt(value.from)} – ${value.to ? fmt(value.to) : "no end date"}` : null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <FieldTrigger empty={!label}>{label ?? "Pick when the rule is active"}</FieldTrigger>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar mode="range" selected={value} onSelect={onChange} disabled={{ before: today }} defaultMonth={value?.from ?? today} numberOfMonths={2} initialFocus />
        <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2 text-2xs text-muted-foreground">
          <span>Pick a start date, then an end date — or leave the end open.</span>
          {value?.from && (
            <button type="button" className="font-medium text-primary-text hover:underline" onClick={() => onChange(undefined)}>Clear</button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Exclude rule on: dates the rule skips. Only dates inside the rule's date range can be picked; everything else is
 * greyed out. Picked dates show as chips under the field (× removes one).
 */
export function ExcludeDates({ range, value, onChange }: { range: DateRange | undefined; value: Date[]; onChange: (d: Date[]) => void }) {
  const from = range?.from;
  const to = range?.to;
  const outside = (d: Date) => !from || isBefore(d, startOfDay(from)) || (!!to && isAfter(d, startOfDay(to)));
  const sorted = [...value].sort((a, b) => a.getTime() - b.getTime());
  return (
    <div className="space-y-2">
      <Popover>
        <PopoverTrigger asChild disabled={!from}>
          <span className={cn("block max-w-sm", !from && "pointer-events-none opacity-60")}>
            <FieldTrigger empty={!value.length}>
              {value.length ? `${value.length} date${value.length === 1 ? "" : "s"} excluded` : "Select date"}
            </FieldTrigger>
          </span>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar mode="multiple" selected={value} onSelect={(d) => onChange(d ?? [])} disabled={outside} defaultMonth={from} initialFocus />
        </PopoverContent>
      </Popover>
      {sorted.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {sorted.map((d) => (
            <span key={d.toISOString()} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-2xs font-medium text-foreground">
              {fmt(d)}
              <button type="button" aria-label={`Stop excluding ${fmt(d)}`} className="rounded text-muted-foreground hover:text-foreground" onClick={() => onChange(value.filter((x) => !isSameDay(x, d)))}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
