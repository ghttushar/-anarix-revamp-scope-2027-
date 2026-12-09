import { endOfMonth, endOfWeek, startOfMonth, startOfWeek, startOfYear, subDays, subMonths, subWeeks } from "date-fns";
import type { DatePreset, Range } from "@/components/kit/DatePicker";

const today = () => new Date();

/** Trends and Profit & Loss: each quick range says the grain its table reads at; "Custom Range" follows them. */
export const PNL_DATE_PRESETS: DatePreset[] = [
  { label: "Last 7 Days (by days)", frequency: "Daily", get: () => ({ from: subDays(today(), 6), to: today() }) },
  { label: "Last 30 Days (by days)", frequency: "Daily", get: () => ({ from: subDays(today(), 29), to: today() }) },
  { label: "Last Week (by days)", frequency: "Daily", get: () => { const s = startOfWeek(subWeeks(today(), 1)); return { from: s, to: endOfWeek(s) }; } },
  { label: "Last Month (by days)", frequency: "Daily", get: () => { const s = startOfMonth(subMonths(today(), 1)); return { from: s, to: endOfMonth(s) }; } },
  { label: "This Year (by months)", frequency: "Monthly", get: () => ({ from: startOfYear(today()), to: today() }) },
];

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** The grain of the preset a range matches ("Daily" / "Monthly"), or null for a custom range. */
export function presetFrequency(range: Range | undefined | null): string | null {
  if (!range?.from || !range?.to) return null;
  const hit = PNL_DATE_PRESETS.find((p) => { const r = p.get(); return sameDay(r.from, range.from) && sameDay(r.to, range.to); });
  return hit?.frequency ?? null;
}
