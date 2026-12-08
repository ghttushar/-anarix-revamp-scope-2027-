import { format, parseISO } from "date-fns";
import type { StatusTone } from "@/components/kit/StatusDot";
import { AMC_TIMEZONES } from "@/data/mockAMC";

const d = (iso: string) => parseISO(iso);

/** "Nov 1, 2026 – Nov 30, 2026" */
export const amcDateRange = (start: string, end: string) => `${format(d(start), "MMM d, yyyy")} – ${format(d(end), "MMM d, yyyy")}`;
/** "Dec 2, 2026" */
export const amcDate = (iso: string) => format(d(iso), "MMM d, yyyy");
/** "Dec 2, 2026 · 09:14" */
export const amcDateTime = (iso: string) => format(d(iso), "MMM d, yyyy · HH:mm");
/** 6 → "06:00" */
export const amcHour = (h: number) => `${String(h).padStart(2, "0")}:00`;
export const amcTimezoneLabel = (tz: string) => AMC_TIMEZONES.find((t) => t.value === tz)?.label ?? tz;

/** AMC run statuses → the kit's status tones (old amc-executed-status-box: done filled, in flight outlined, else grey). */
export function amcStatusTone(status: string): StatusTone {
  const s = status.toLowerCase();
  if (s === "completed" || s === "success" || s === "succeeded") return "positive";
  if (s === "progress" || s === "pending" || s === "running" || s === "in progress" || s === "initiated") return "info";
  if (s === "failed" || s === "rejected") return "danger";
  return "muted";
}
export const amcStatusLabel = (status: string) => status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
export const amcIsDone = (status: string) => amcStatusTone(status) === "positive";

/** "Only letters & numbers": letters, digits, space, _ and - (the old EXECUTION_NAME rule). */
export const AMC_NAME_RE = /^[A-Za-z0-9_ -]*$/;
