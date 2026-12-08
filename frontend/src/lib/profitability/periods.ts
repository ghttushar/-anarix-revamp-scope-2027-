import {
  addDays, differenceInCalendarDays, endOfMonth, endOfQuarter, endOfWeek, endOfYear, format, isSameDay, isSameMonth,
  isSameYear, startOfMonth, startOfQuarter, startOfWeek, startOfYear, subDays, subMonths, subQuarters, subWeeks, subYears,
} from "date-fns";
import type { ProfitabilitySummary, TrendDataPoint } from "@/types/profitability";

/**
 * The Profitability dashboard's periods and comparisons.
 *
 * A period set is the four cards the dashboard shows (Today / Yesterday / This month / Last month, the last four weeks,
 * quarters…). Compare adds a second window to every card: the previous period or the same period a year earlier.
 * A period that is still running (today, this month so far) is compared like-for-like: against the same stretch of
 * the one before it (Dec 1–6 vs Nov 1–6), never against a whole finished period.
 */

export type PeriodSetId = "standard" | "recent" | "days" | "days-ago" | "weeks" | "months" | "quarters" | "years" | "custom";
export type CompareMode = "off" | "previous" | "year";
type Unit = "day" | "week" | "month" | "quarter" | "year" | "span";

export interface Period {
  key: string;
  label: string;
  from: Date;
  to: Date;
  unit: Unit;
  /** Still running (today, this week/month/quarter/year so far). */
  partial?: boolean;
  /** This card's day or month can be changed from its header. */
  pick?: "day" | "month";
  /** The custom-range card. */
  custom?: boolean;
}

export const PERIOD_SETS: { value: PeriodSetId; label: string; short: string; description?: string }[] = [
  { value: "standard", label: "Today · Yesterday · This month · Last month", short: "Day & month", description: "With this month's forecast" },
  { value: "recent", label: "Today · Yesterday · Last 7 days · Last 14 days", short: "Recent days" },
  { value: "days", label: "Today · Yesterday · 2 days ago · 3 days ago", short: "Last 4 days" },
  { value: "days-ago", label: "Today · Yesterday · 7 days ago · 30 days ago", short: "Days ago" },
  { value: "weeks", label: "This week · Last week · 2 weeks ago · 3 weeks ago", short: "Weeks" },
  { value: "months", label: "This month · Last month · 2 months ago · 3 months ago", short: "Months" },
  { value: "quarters", label: "This quarter · Last quarter · 2 quarters ago · 3 quarters ago", short: "Quarters" },
  { value: "years", label: "This year · Last year · 2 years ago · 3 years ago", short: "Years" },
  { value: "custom", label: "Custom range", short: "Custom range", description: "Pick any range for the first card" },
];

export const COMPARE_MODES: { value: CompareMode; label: string; short: string; description: string }[] = [
  { value: "off", label: "Don't compare", short: "Off", description: "Just this period's figures" },
  { value: "previous", label: "Previous period", short: "Previous period", description: "The period right before, same length" },
  { value: "year", label: "Same period last year", short: "Last year", description: "The same dates a year earlier" },
];

const WEEK = { weekStartsOn: 1 as const };
const ago = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;

function day(d: Date, label: string, key: string, pick = true): Period {
  return { key, label, from: d, to: d, unit: "day", partial: isSameDay(d, new Date()), pick: pick ? "day" : undefined };
}
function month(d: Date, label: string, key: string, today: Date, pick = true): Period {
  const running = isSameMonth(d, today);
  return { key, label, from: startOfMonth(d), to: running ? today : endOfMonth(d), unit: "month", partial: running, pick: pick ? "month" : undefined };
}
function week(d: Date, label: string, key: string, today: Date): Period {
  const from = startOfWeek(d, WEEK);
  const running = from <= today && today <= endOfWeek(d, WEEK);
  return { key, label, from, to: running ? today : endOfWeek(d, WEEK), unit: "week", partial: running };
}
function quarter(d: Date, label: string, key: string, today: Date): Period {
  const from = startOfQuarter(d);
  const running = from <= today && today <= endOfQuarter(d);
  return { key, label, from, to: running ? today : endOfQuarter(d), unit: "quarter", partial: running };
}
function year(d: Date, label: string, key: string, today: Date): Period {
  const running = isSameYear(d, today);
  return { key, label, from: startOfYear(d), to: running ? today : endOfYear(d), unit: "year", partial: running };
}

/**
 * The four cards for a set. `picked` holds a card's own day / month when the user changed it from the card header;
 * `custom` is the custom range (the custom set's first card).
 */
export function periodsFor(set: PeriodSetId, today: Date, picked: Record<string, Date> = {}, custom?: { from: Date; to: Date }): Period[] {
  const at = (key: string, fallback: Date) => picked[key] ?? fallback;
  const standard = [
    day(at("today", today), "Today", "today"),
    day(at("yesterday", subDays(today, 1)), "Yesterday", "yesterday"),
    month(at("this_month", today), "This month", "this_month", today),
    month(at("last_month", subMonths(today, 1)), "Last month", "last_month", today),
  ];
  // A picked day / month keeps its card's name only while it is still that day; otherwise the card names the date.
  const named = (p: Period): Period => {
    if (!picked[p.key]) return p;
    if (p.unit === "day") return { ...p, label: isSameDay(p.from, today) ? "Today" : isSameDay(p.from, subDays(today, 1)) ? "Yesterday" : format(p.from, "EEE, MMM d") };
    if (p.unit === "month") return { ...p, label: isSameMonth(p.from, today) ? "This month" : isSameMonth(p.from, subMonths(today, 1)) ? "Last month" : format(p.from, "MMMM yyyy") };
    return p;
  };

  switch (set) {
    case "standard":
      return standard.map(named);
    case "recent": {
      const y = subDays(today, 1);
      return [
        standard[0], standard[1],
        { key: "last7", label: "Last 7 days", from: subDays(y, 6), to: y, unit: "span" },
        { key: "last14", label: "Last 14 days", from: subDays(y, 13), to: y, unit: "span" },
      ].map(named);
    }
    case "days":
      return [standard[0], standard[1], day(subDays(today, 2), "2 days ago", "d2", false), day(subDays(today, 3), "3 days ago", "d3", false)].map(named);
    case "days-ago":
      return [standard[0], standard[1], day(subDays(today, 7), "7 days ago", "d7", false), day(subDays(today, 30), "30 days ago", "d30", false)].map(named);
    case "weeks":
      return [0, 1, 2, 3].map((n) => week(subWeeks(today, n), n === 0 ? "This week" : n === 1 ? "Last week" : ago(n, "week"), `w${n}`, today));
    case "months":
      return [0, 1, 2, 3].map((n) => month(subMonths(today, n), n === 0 ? "This month" : n === 1 ? "Last month" : ago(n, "month"), `m${n}`, today, false));
    case "quarters":
      return [0, 1, 2, 3].map((n) => quarter(subQuarters(today, n), n === 0 ? "This quarter" : n === 1 ? "Last quarter" : ago(n, "quarter"), `q${n}`, today));
    case "years":
      return [0, 1, 2, 3].map((n) => year(subYears(today, n), n === 0 ? "This year" : n === 1 ? "Last year" : ago(n, "year"), `y${n}`, today));
    case "custom": {
      const r = custom ?? { from: subDays(today, 7), to: subDays(today, 1) };
      return [
        { key: "custom", label: "Custom range", from: r.from, to: r.to, unit: "span", custom: true, partial: isSameDay(r.to, today) },
        ...standard.slice(1).map(named),
      ];
    }
  }
}

/** The window a card is compared with, or null when Compare is off. */
export function compareWindow(p: Period, mode: CompareMode): { from: Date; to: Date } | null {
  if (mode === "off") return null;
  if (mode === "year") return { from: subYears(p.from, 1), to: subYears(p.to, 1) };
  const length = differenceInCalendarDays(p.to, p.from); // days after the first
  const shift = (start: Date) => ({ from: start, to: addDays(start, length) });
  switch (p.unit) {
    case "week": return p.partial ? shift(subWeeks(p.from, 1)) : { from: subWeeks(p.from, 1), to: subWeeks(p.to, 1) };
    case "month": {
      const start = subMonths(p.from, 1);
      // Like-for-like: the same days of the month before (never past its last day).
      if (p.partial) { const end = addDays(start, length); return { from: start, to: end > endOfMonth(start) ? endOfMonth(start) : end }; }
      return { from: start, to: endOfMonth(start) };
    }
    case "quarter": return p.partial ? shift(subQuarters(p.from, 1)) : { from: subQuarters(p.from, 1), to: endOfQuarter(subQuarters(p.from, 1)) };
    case "year": return p.partial ? shift(subYears(p.from, 1)) : { from: subYears(p.from, 1), to: endOfYear(subYears(p.from, 1)) };
    default: return { from: subDays(p.from, length + 1), to: subDays(p.from, 1) };
  }
}

export function formatSpan(from: Date, to: Date, today = new Date()): string {
  const y = (d: Date) => (isSameYear(d, today) ? "" : `, ${format(d, "yyyy")}`);
  if (isSameDay(from, to)) return `${format(from, "MMM d")}${y(from)}`;
  if (isSameMonth(from, to)) return `${format(from, "MMM d")} – ${format(to, "d")}${y(to)}`;
  if (isSameYear(from, to)) return `${format(from, "MMM d")} – ${format(to, "MMM d")}${y(to)}`;
  return `${format(from, "MMM d, yyyy")} – ${format(to, "MMM d, yyyy")}`;
}

// ── Sample figures ─────────────────────────────────────────────────────────────────────────────────────────────────
// Until the dashboard reads real data, every range is the sum of deterministic daily figures, so a period and the one
// it is compared with always agree, whatever range is picked.

function noise(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x); // 0..1
}
const dayIndex = (d: Date) => Math.floor(d.getTime() / 86_400_000);

interface Day { gmv: number; orders: number; units: number; returns: number; cancelled: number; adCost: number; cogs: number; fees: number; organic: number; sp: number; sb: number; sv: number }

function dayFigures(d: Date, today: Date): Day {
  const i = dayIndex(d);
  const weekday = d.getDay();
  const weekend = weekday === 0 || weekday === 6 ? 1.14 : 1;
  const growth = 1 + (i - dayIndex(today)) / 365 * 0.22; // ~22% a year, so last year runs lower
  const season = 1 + 0.12 * Math.sin(((d.getMonth() + 1) / 12) * Math.PI * 2 - 1.2);
  const wobble = 0.82 + noise(i) * 0.36;
  // Today has only run part of the day.
  const share = isSameDay(d, today) ? shareOfToday(today) : 1;
  const gmv = Math.max(0, 3200 * weekend * growth * season * wobble * share);
  const aov = 150 + noise(i + 7) * 22;
  const orders = gmv / aov;
  const adShare = 0.055 + noise(i + 3) * 0.03;
  const sponsored = 0.34 + noise(i + 5) * 0.1;
  return {
    gmv,
    orders,
    units: orders * (1.45 + noise(i + 11) * 0.2),
    returns: orders * (0.035 + noise(i + 13) * 0.03),
    cancelled: orders * (0.01 + noise(i + 17) * 0.015),
    adCost: gmv * adShare,
    cogs: gmv * (0.19 + noise(i + 19) * 0.03),
    fees: gmv * (0.15 + noise(i + 23) * 0.02),
    organic: gmv * (1 - sponsored),
    sp: gmv * sponsored * 0.72,
    sb: gmv * sponsored * 0.2,
    sv: gmv * sponsored * 0.08,
  };
}

/** Today has only run part of the day. */
const shareOfToday = (today: Date) => Math.max(0.18, (today.getHours() + today.getMinutes() / 60) / 24);

/** `cutLast`: the window is compared with a period that is still running, so its last day stops at the same time of day. */
function sumDays(from: Date, to: Date, today: Date, cutLast = false): Day & { days: Day[]; dates: Date[] } {
  const total: Day = { gmv: 0, orders: 0, units: 0, returns: 0, cancelled: 0, adCost: 0, cogs: 0, fees: 0, organic: 0, sp: 0, sb: 0, sv: 0 };
  const days: Day[] = [];
  const dates: Date[] = [];
  const last = to > today ? today : to;
  for (let d = from; d <= last; d = addDays(d, 1)) {
    let f = dayFigures(d, today);
    if (cutLast && isSameDay(d, last) && !isSameDay(d, today)) {
      const k = shareOfToday(today);
      f = Object.fromEntries(Object.entries(f).map(([key, v]) => [key, v * k])) as unknown as Day;
    }
    days.push(f);
    dates.push(d);
    (Object.keys(total) as (keyof Day)[]).forEach((k) => (total[k] += f[k]));
  }
  return { ...total, days, dates };
}

export function summaryFor(from: Date, to: Date, label: string, today = new Date(), cutLast = false): ProfitabilitySummary {
  const t = sumDays(from, to, today, cutLast);
  const totalExpenses = t.adCost + t.cogs + t.fees;
  const estPayout = t.gmv - t.fees - t.adCost;
  const sponsoredSales = t.sp + t.sb + t.sv;
  return {
    period: "this_month",
    dateLabel: label,
    dateRange: formatSpan(from, to, today),
    gmv: t.gmv,
    authSales: t.gmv * 0.9,
    orders: Math.round(t.orders),
    units: Math.round(t.units),
    returns: Math.round(t.returns),
    cancelled: Math.round(t.cancelled),
    adCost: t.adCost,
    estPayout,
    netProfit: estPayout - t.cogs,
    breakdown: {
      organic: t.organic,
      sponsoredProducts: t.sp,
      sponsoredBrands: t.sb,
      sponsoredVideo: t.sv,
      cogs: t.cogs,
      totalExpenses,
      tacos: t.gmv ? (t.adCost / t.gmv) * 100 : 0,
      roas: t.adCost ? sponsoredSales / t.adCost : 0,
    },
  };
}

/** The chart's points for a range: hours for one day, days up to two months, then weeks, then months. */
/** How the chart buckets a period's days. "auto" picks days, weeks or months from the period's length. */
export type TrendUnit = "auto" | "day" | "week" | "month" | "year";

export function trendFor(from: Date, to: Date, today = new Date(), cutLast = false, unit: TrendUnit = "auto"): TrendDataPoint[] {
  const t = sumDays(from, to, today, cutLast);
  if (t.days.length <= 1) {
    const hours = ["12 AM", "3 AM", "6 AM", "9 AM", "12 PM", "3 PM", "6 PM", "9 PM"];
    const curve = [0.03, 0.02, 0.07, 0.15, 0.2, 0.2, 0.19, 0.14];
    const seed = dayIndex(from);
    return hours.map((h, i) => ({ week: h, orders: Math.max(0, t.orders * curve[i] * (0.85 + noise(seed + i) * 0.3)), units: t.units * curve[i] }));
  }
  const n = t.days.length;
  if (unit === "month" || unit === "year") {
    // calendar buckets: every month (or year) the period touches
    const fmtKey = unit === "month" ? "yyyy-MM" : "yyyy";
    const byKey = new Map<string, TrendDataPoint>();
    t.days.forEach((d, i) => {
      const k = format(t.dates[i], fmtKey);
      const p = byKey.get(k) ?? { week: format(t.dates[i], unit === "month" ? "MMM yy" : "yyyy"), orders: 0, units: 0 };
      p.orders += d.orders;
      p.units += d.units;
      byKey.set(k, p);
    });
    return Array.from(byKey.values());
  }
  const size = unit === "day" ? 1 : unit === "week" ? 7 : n <= 62 ? 1 : n <= 190 ? 7 : 30;
  const points: TrendDataPoint[] = [];
  for (let i = 0; i < n; i += size) {
    const slice = t.days.slice(i, i + size);
    points.push({
      week: size === 30 ? format(t.dates[i], "MMM yy") : format(t.dates[i], "MMM d"),
      orders: slice.reduce((s, d) => s + d.orders, 0),
      units: slice.reduce((s, d) => s + d.units, 0),
    });
  }
  return points;
}

// ── Change ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** +1: up is good (sales, profit). -1: down is good (costs, returns). */
export const POLARITY: Record<string, 1 | -1> = {
  gmv: 1, authSales: 1, orders: 1, units: 1, estPayout: 1, netProfit: 1, organic: 1, sponsoredProducts: 1,
  sponsoredBrands: 1, sponsoredVideo: 1, roas: 1,
  returns: -1, cancelled: -1, adCost: -1, cogs: -1, totalExpenses: -1, tacos: -1,
};

export interface Change {
  /** What the chip says: "12.4%", "3.1×", "New", "Positive" (crossed zero), "0%". */
  text: string;
  direction: "up" | "down" | "flat";
  /** Good for the business (green), bad (red) or neither (grey). */
  tone: "good" | "bad" | "neutral";
}

export function changeOf(current: number, previous: number, polarity: 1 | -1 = 1): Change {
  const tone = (up: boolean): Change["tone"] => ((up ? 1 : -1) === polarity ? "good" : "bad");
  const near = (v: number) => Math.abs(v) < 0.005;
  if (near(current) && near(previous)) return { text: "0%", direction: "flat", tone: "neutral" };
  if (near(previous)) return { text: "New", direction: current > 0 ? "up" : "down", tone: tone(current > 0) };
  if (near(current)) return { text: "100%", direction: previous > 0 ? "down" : "up", tone: tone(previous < 0) };
  // Crossing zero: a percentage would mislead, so say what happened.
  if (Math.sign(current) !== Math.sign(previous)) {
    const up = current > previous;
    return { text: up ? "Positive" : "Negative", direction: up ? "up" : "down", tone: tone(up) };
  }
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  if (Math.abs(pct) < 0.05) return { text: "0%", direction: "flat", tone: "neutral" };
  const up = pct > 0;
  const text = Math.abs(pct) >= 1000 ? `${(current / previous).toFixed(current / previous >= 100 ? 0 : 1)}×` : `${Math.abs(pct) >= 100 ? Math.round(Math.abs(pct)) : Math.abs(pct).toFixed(1)}%`;
  return { text, direction: up ? "up" : "down", tone: tone(up) };
}
