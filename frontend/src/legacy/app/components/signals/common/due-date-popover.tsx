import { DatePicker } from '@/components/kit/DatePicker';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Parses a "3 Nov" style due-date label into a Date. Null when the label isn't a recognizable date (e.g. "No due date"). */
export function parseDueLabel(due: string): Date | null {
  const m = due.match(/^(\d{1,2})\s+([A-Za-z]{3,})/);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  const monthIdx = MONTHS_SHORT.findIndex((name) => name.toLowerCase() === m[2].slice(0, 3).toLowerCase());
  if (monthIdx === -1) return null;
  return new Date(new Date().getFullYear(), monthIdx, day);
}

/** The stored due-date format Signals uses: "3 Nov". */
export function formatDueLabel(d: Date): string {
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

interface Props {
  /** The task's due label, e.g. "3 Nov" ("" = none). */
  value: string;
  onChange: (dueLabel: string) => void;
  /** Shown when there's no parseable date. */
  placeholder?: string;
  clearable?: boolean;
  'aria-label'?: string;
}

/**
 * Signals' due date: the kit single-date picker (standard field trigger, Today/Clear footer), kept on Signals' "3 Nov"
 * labels — the label is converted to a Date at this boundary and back again on pick. Past days can't be picked.
 */
export function DueDateField({ value, onChange, placeholder, clearable = false, 'aria-label': ariaLabel = 'Due date' }: Props) {
  const selected = parseDueLabel(value) ?? undefined;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return (
    <DatePicker
      value={selected}
      onChange={(d) => onChange(d ? formatDueLabel(d) : '')}
      formatValue={formatDueLabel}
      placeholder={value || placeholder || 'No due date'}
      disabledDays={{ before: todayStart }}
      clearable={clearable}
      aria-label={ariaLabel}
    />
  );
}
