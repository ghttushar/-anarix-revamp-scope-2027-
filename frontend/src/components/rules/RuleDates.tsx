import { X } from "lucide-react";
import { format, isAfter, isBefore, isSameDay, startOfDay } from "date-fns";
import type { DateRange } from "react-day-picker";
import { DateMultiPicker, DateOpenRangePicker } from "@/components/kit/DatePicker";

const fmt = (d: Date) => format(d, "MMM dd, yyyy");

/** The dates the rule is active: a start date and, optionally, an end date (none = runs until you stop it). The kit's
 *  open-ended range picker, so it looks and behaves like every other date field. */
export function RuleDateRange({ value, onChange }: { value: DateRange | undefined; onChange: (r: DateRange | undefined) => void }) {
  return <DateOpenRangePicker value={value} onChange={onChange} placeholder="Pick when the automation is active" disabledDays={{ before: startOfDay(new Date()) }} />;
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
      <DateMultiPicker value={value} onChange={onChange} placeholder="Select date" countLabel={(n) => `${n} date${n === 1 ? "" : "s"} excluded`} disabled={!from} disabledDays={outside} defaultMonth={from} className="max-w-sm" />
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
