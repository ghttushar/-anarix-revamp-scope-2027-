import { DateRangePicker, withStandardPresets } from '@/components/kit/DatePicker';
import { ChevronRightIcon } from '../campaign-creator-ui';

// One date range for the Products step: both tables show their metrics for it.
// The trigger keeps the creator's own button; the popover is the app's compact range picker (kit DateRangePicker).

export interface DateRange { preset: '7' | '14' | '30' | '60' | '90' | 'custom'; from: string; to: string }

const PRESETS: { id: DateRange['preset']; label: string; days: number }[] = [
  { id: '7', label: 'Last 7 days', days: 7 },
  { id: '14', label: 'Last 14 days', days: 14 },
  { id: '30', label: 'Last 30 days', days: 30 },
  { id: '60', label: 'Last 60 days', days: 60 },
  { id: '90', label: 'Last 90 days', days: 90 },
];

const DAY = 86_400_000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const MAX_DAYS = 365;

export function rangeFor(preset: Exclude<DateRange['preset'], 'custom'>): DateRange {
  const days = PRESETS.find((p) => p.id === preset)?.days ?? 30;
  const to = today();
  return { preset, from: iso(new Date(to.getTime() - (days - 1) * DAY)), to: iso(to) };
}

export const DEFAULT_RANGE: DateRange = rangeFor('30');

/** How many days the range covers, both ends included. */
export const daysIn = (r: DateRange): number => Math.max(1, Math.round((parse(r.to).getTime() - parse(r.from).getTime()) / DAY) + 1);

const fmt = (s: string) => parse(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const label = (r: DateRange) => (r.preset === 'custom' ? 'Custom range' : PRESETS.find((p) => p.id === r.preset)?.label ?? 'Date range');

/** A picked kit range -> DateRange, named after a preset when it is one (the panel already blocks > MAX_DAYS). */
function fromPicked(r: { from: Date; to: Date }): DateRange {
  const to = iso(r.to);
  const from = iso(r.from);
  const days = Math.round((parse(to).getTime() - parse(from).getTime()) / DAY) + 1;
  const preset = to === iso(today()) ? PRESETS.find((p) => p.days === days)?.id : undefined;
  return { preset: preset ?? 'custom', from, to };
}

const CalendarIcon = () => <svg width={15} height={15} viewBox="0 0 16 16" fill="none" aria-hidden><rect x="2" y="3" width="12" height="10.5" rx="2" stroke="currentColor" strokeWidth="1.5" /><path d="M2 6.5h12M5.5 1.8v2.6M10.5 1.8v2.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>;

export default function DateRangeSelect({ value, onChange }: { value: DateRange; onChange: (next: DateRange) => void }) {
  return (
    <DateRangePicker
      value={{ from: parse(value.from), to: parse(value.to) }}
      onChange={(r) => onChange(fromPicked(r))}
      align="end"
      disabled={{ after: today() }}
      presets={withStandardPresets(PRESETS.map((p) => ({ label: p.label, get: () => { const r = rangeFor(p.id as Exclude<DateRange['preset'], 'custom'>); return { from: parse(r.from), to: parse(r.to) }; } })))}
      maxDays={MAX_DAYS}
      hint="Inventory is always today's stock; the other columns follow this range."
      trigger={
        <button
          type="button" className="ccd-dr-trigger" aria-haspopup="dialog" aria-label="Choose a date range"
        >
          <CalendarIcon />
          <span className="ccd-dr-label">{label(value)}</span>
          <span className="ccd-dr-dates ccd-num">{fmt(value.from)} to {fmt(value.to)}</span>
          <span className="ccd-dr-chev" aria-hidden><ChevronRightIcon size={11} /></span>
        </button>
      }
    />
  );
}
