import { useEffect, useMemo, useState } from "react";
import { BreakdownCard } from "@/components/kit/BreakdownPanel";
import { addDays, differenceInCalendarDays, endOfMonth, format, isSameDay, startOfMonth, startOfWeek, subDays, subMonths, subWeeks, subYears } from "date-fns";
import { AnimatePresence, motion } from "framer-motion";
import { AnxCalendarSolid } from "@/components/icons";
import { AanOutlineIcon } from "@/components/aan/AanOutlineIcon";
import { ChevronsDown, ChevronsRight } from "lucide-react";
import { DatePicker, DateRangePicker, type Range } from "@/components/kit/DatePicker";
import { useCurrency } from "@/contexts/CurrencyContext";
import { cn } from "@/lib/utils";
import { ProfitabilitySummary, TrendDataPoint } from "@/types/profitability";
import { MetricFrequencyChart, MetricKey, Frequency } from "./MetricFrequencyChart";
import { ChangeChip } from "./ChangeChip";
import { getCountryFlagIcon } from "@legacy/utils";
import { useCountUp } from "@/hooks/useCountUp";
import { ui } from "@/lib/motion";
import {
  compareWindow, formatSpan, periodsFor, summaryFor, trendFor, type CompareMode, type Period, type PeriodSetId, type TrendUnit,
} from "@/lib/profitability/periods";

/** Each card has its own mood (profit-kit.css): a dot, and when selected a side bar and ring. */
const TONES = ["pf-tone-lilac", "pf-tone-sky", "pf-tone-teal", "pf-tone-peach"];

/** A figure that counts up to its value when it arrives or changes. */
function Count({ value, format }: { value: number; format: (v: number) => string }) {
  const v = useCountUp(value, 700);
  return <>{format(v)}</>;
}

/**
 * The Profitability dashboard's first card: one row per period of the chosen set, each a header bar over six metrics,
 * with the chart for the selected row on the right. With Compare on, every figure carries how it moved against its
 * compared period and the chart draws that period dashed. "View More" swaps the chart for the period's breakdown.
 */

interface Row {
  period: Period;
  tone: string;
  range: string;
  summary: ProfitabilitySummary;
  trend: TrendDataPoint[];
  /** The compared period (Compare on). */
  previous?: { summary: ProfitabilitySummary; trend: TrendDataPoint[]; range: string };
  forecast?: boolean;
}

const FORECAST_MULTIPLIER = 1.67;
/** The chart's frequency picks how each period's days are bucketed. */
const UNIT: Record<Frequency, TrendUnit> = { daily: "day", weekly: "week", monthly: "month" };

/** The chart reads a trailing window ending with the selected card: 30 days, 12 weeks or 12 months. */
function chartWindow(end: Date, frequency: Frequency): { from: Date; to: Date } {
  if (frequency === "daily") return { from: subDays(end, 29), to: end };
  if (frequency === "weekly") return { from: subWeeks(startOfWeek(end), 11), to: end };
  return { from: subMonths(startOfMonth(end), 11), to: end };
}
const WINDOW_LABEL: Record<Frequency, string> = { daily: "Last 30 days", weekly: "Last 12 weeks", monthly: "Last 12 months" };
const FORECAST_CONFIDENCE = 78;

function projected(s: ProfitabilitySummary, m = FORECAST_MULTIPLIER): ProfitabilitySummary {
  return {
    ...s,
    dateLabel: "Forecast",
    gmv: s.gmv * m,
    authSales: s.authSales * m,
    orders: Math.round(s.orders * m),
    units: Math.round(s.units * m),
    returns: Math.round(s.returns * m),
    cancelled: Math.round(s.cancelled * m),
    adCost: s.adCost * m,
    estPayout: s.estPayout * m,
    netProfit: s.netProfit * m,
    breakdown: {
      ...s.breakdown,
      organic: s.breakdown.organic * m,
      sponsoredProducts: s.breakdown.sponsoredProducts * m,
      sponsoredBrands: s.breakdown.sponsoredBrands * m,
      sponsoredVideo: s.breakdown.sponsoredVideo * m,
      cogs: s.breakdown.cogs * m,
      totalExpenses: s.breakdown.totalExpenses * m,
    },
  };
}

type Fig = { key: string; v: number; f: (x: number) => string };

function PeriodRow({
  row, index, selected, expanded, onSelect, onViewMore, formatCurrency, onPick, onCustom, square = false,
}: {
  row: Row;
  /** A square card in the 2 × 2 grid (Today, Yesterday, the months); the forecast keeps the wide row. */
  square?: boolean;
  index: number;
  selected: boolean;
  expanded: boolean;
  onSelect: () => void;
  onViewMore: () => void;
  formatCurrency: (v: number, o?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) => string;
  onPick: (d: Date) => void;
  onCustom: (r: Range) => void;
}) {
  const s = row.summary;
  const p = row.previous?.summary;
  const n = (v: number) => (v ? Math.round(v).toLocaleString() : "-");
  const money = (key: string, v: number): Fig => ({ key, v, f: formatCurrency });
  const count = (key: string, v: number): Fig => ({ key, v, f: n });
  const prevOf = (key: string) => (p ? ((p as unknown as Record<string, number>)[key] ?? 0) : 0);
  /** The compared value as shown: whole units once it's in the thousands, so the line stays readable. */
  const prevText = (v: Fig) => v.f(prevOf(v.key));
  /** Compare on: the change as a tinted pill (sits at the right of a label line). Hover for the compared value. */
  const pill = (v: Fig) =>
    row.previous ? (
      <motion.span key={row.previous.range} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={ui(0.2)} className="ml-auto flex shrink-0">
        <ChangeChip metric={v.key} current={v.v} previous={prevOf(v.key)} format={v.f} vs={row.previous.range} size="xs" plain />
      </motion.span>
    ) : null;
  /** Compare on: "vs $18,149.97" under the value, the compared figure in darker ink. Its slot is kept with compare
   *  off (empty), so the card never grows. */
  const was = (v: Fig, size = "text-base leading-5") =>
    row.previous ? (
      <motion.span key={row.previous.range} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={ui(0.2)} className={cn("block truncate whitespace-nowrap", size)}>
        <span className="text-muted-foreground">vs </span>
        <span className="font-medium tabular-nums text-foreground/75">{prevText(v)}</span>
      </motion.span>
    ) : null;
  const tiles: { label: string; fig: Fig }[] = [
    { label: "GMV", fig: money("gmv", s.gmv) },
    { label: "Auth Sales", fig: money("authSales", s.authSales) },
    { label: "Ad Cost", fig: money("adCost", s.adCost) },
    { label: "Est. Payout", fig: money("estPayout", s.estPayout) },
    { label: "Orders", fig: count("orders", s.orders) },
    { label: "Units", fig: count("units", s.units) },
    { label: "Returns", fig: count("returns", s.returns) },
    { label: "Cancelled", fig: count("cancelled", s.cancelled) },
  ];
  const net = { label: row.forecast ? "Est. Net Profit" : "Net Profit", fig: money("netProfit", s.netProfit) };
  const fig = (v: Fig) => <Count value={v.v} format={v.f} />;
  const { period } = row;

  const shell = {
    role: "button",
    tabIndex: 0,
    "aria-pressed": selected,
    onClick: onSelect,
    onKeyDown: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect()),
    style: { ["--pf-i" as string]: index },
    "data-period": period.key,
    className: cn(
      row.tone,
      "pf-rise pf-lift relative rounded-lg border bg-card overflow-hidden cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
      // Selected = the card the chart shows: a solid primary header band with white text and dot, a 2.5px blue outline
      // (border + ring, no layout shift) and a blue glow. The body stays white so its grid lines keep reading.
      selected
        ? "border-primary ring-[1.5px] ring-primary shadow-[0_12px_28px_-12px_hsl(var(--primary)/0.55)] [&_[data-card-head]]:border-primary [&_[data-card-head]]:bg-primary [&_[data-card-head]]:text-primary-foreground [&_[data-card-head]_*]:!text-primary-foreground [&_[data-card-head]_button]:!rounded-md [&_[data-card-head]_button]:!h-6 [&_[data-card-head]_button]:!py-0 [&_[data-card-head]_button]:!border-0 [&_[data-card-head]_button]:!shadow-none [&_[data-card-head]_button]:!bg-white/[0.16] [&_[data-card-head]_button:hover]:!bg-white/[0.26]"
        : "border-border shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-[hsl(var(--input))] [&:hover_[data-card-head]]:bg-hover",
      row.forecast && !selected && "border-dashed border-primary/40",
      // The forecast stays dashed when selected: a 1px dashed outline (short dashes) over the border instead of the solid ring.
      row.forecast && selected && "border-transparent ring-0 outline-dashed outline-1 -outline-offset-1 outline-primary",
    ),
  } as const;

  const dateControl = period.custom ? (
            <DateRangePicker
              value={{ from: period.from, to: period.to }}
              onChange={onCustom}
              disabled={{ after: new Date() }}
              align="center"
              className="h-5 text-xs font-medium border-0 bg-transparent px-1.5 text-primary-text shadow-none hover:bg-primary/10 hover:text-primary-text [&_svg]:text-primary-text [&_span]:!text-primary-text"
              label="Range"
              icon={<AnxCalendarSolid className="h-3.5 w-3.5 shrink-0 text-primary" />}
            />
          ) : period.pick ? (
            <DatePicker
              value={period.from}
              onChange={(d) => d && onPick(d)}
              formatValue={() => row.range}
              disabledDays={{ after: new Date() }}
              align="center"
              className="h-5 w-auto text-xs font-medium border-0 bg-transparent px-1.5 text-primary-text shadow-none hover:bg-primary/10 hover:text-primary-text [&_svg]:text-primary-text [&_span]:!text-primary-text"
              icon={<AnxCalendarSolid className="h-3.5 w-3.5 shrink-0 text-primary" />}
              aria-label={`${period.label} ${period.pick === "month" ? "month" : "date"}`}
            />
          ) : (
            <span className="flex min-w-0 items-center gap-1.5 truncate whitespace-nowrap font-medium text-primary-text">
              <AnxCalendarSolid className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">{row.range}</span>
            </span>
          );
  const vsLabel = (
    <AnimatePresence initial={false}>
      {row.previous && (
        <motion.span
          key={row.previous.range}
          initial={{ opacity: 0, x: -4 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={ui(0.2)}
          className="min-w-0 truncate whitespace-nowrap text-xs font-medium text-muted-foreground"
          data-vs
          title={`vs ${row.previous.range}`}
        >
          vs {row.previous.range}
        </motion.span>
      )}
    </AnimatePresence>
  );
  const viewMore = (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onViewMore();
      }}
      title="View More"
      className={cn("flex h-6 min-w-6 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded px-1.5 font-medium transition-colors hover:bg-hover hover:text-primary-text", !selected && "text-muted-foreground")}
    >
      {expanded ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsDown className="h-3.5 w-3.5" />}
      <span>View More</span>
    </button>
  );

  if (square) {
    /** Compare on: the value with the compared one beside it ("$2,010.34 vs $1,980"). Thousands drop the cents. */
    const vsSide = (v: Fig) => {
      if (!row.previous) return null;
      const prev = prevOf(v.key);
      const text = v.f === formatCurrency && Math.abs(prev) >= 1000 ? formatCurrency(prev, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : v.f(prev);
      return (
        <motion.span key={`vs-${row.previous.range}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={ui(0.2)} className="min-w-0 truncate whitespace-nowrap text-xs">
          <span className="text-2xs text-muted-foreground">vs </span>
          <span className="font-medium tabular-nums text-foreground/75">{text}</span>
        </motion.span>
      );
    };
    /** One figure: label (· change) over value (· compared value). */
    const cell = (label: string, v: Fig, className: string, valueClass = "text-base") => (
      <div key={v.key} className={cn("flex min-w-0 flex-col justify-center gap-1", row.previous ? "px-2" : "px-3", className)}>
        <div className="flex h-4 min-w-0 items-center gap-1.5">
          <span className="truncate text-xs text-muted-foreground">{label}</span>
          {pill(v)}
        </div>
        <div className="flex min-w-0 items-baseline gap-1">
          <span className={cn("shrink-0 whitespace-nowrap font-semibold tabular-nums text-foreground", valueClass)}>{fig(v)}</span>
          {vsSide(v)}
        </div>
      </div>
    );
    /** Compare off, every figure (money and counts alike) is one compact line: label, value. */
    const countLine = (label: string, v: Fig, className: string) => (
      <div key={v.key} className={cn("flex min-w-0 items-center gap-1.5 px-2", className)}>
        <span className="min-w-0 truncate text-xs text-muted-foreground">{label}</span>
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">
          {/* $10k and up drop the cents on one line, so the label beside it still fits ("Auth Sales $27,918"). */}
          {v.f === formatCurrency && Math.abs(v.v) >= 10000 ? (
            <Count value={v.v} format={(x: number) => formatCurrency(x, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} />
          ) : (
            fig(v)
          )}
        </span>
      </div>
    );
    return (
      <div {...shell} className={cn(shell.className, "flex min-h-0 flex-col")}>
        <div data-card-head className="flex h-9 shrink-0 items-center gap-2 border-b border-border px-3 text-xs font-semibold text-foreground transition-colors">
          {selected && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary-foreground" />}
          <span className="shrink-0 truncate text-primary-text">{period.label}</span>
          <span className="flex min-w-0 flex-1 items-center gap-1.5 [&>button]:-ml-1" onClick={(e) => e.stopPropagation()}>
            {dateControl}
            {vsLabel}
          </span>
          {viewMore}
        </div>
        {/* Three bands: money (2 × 2), counts (2 × 2), then Net Profit on one line across the card, as tall as the head (36px). With Compare on, the
            money rows (label over value, vs value) get the most room; with it off every figure is one line, rows alike. */}
        <div className={cn("grid min-h-0 flex-1 grid-cols-2", row.previous ? "grid-rows-[minmax(0,1.45fr)_minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)_2.25rem]" : "grid-rows-[repeat(4,minmax(0,1fr))_2.25rem]")}>
          {tiles.map((t, i) => {
            const cls = cn("border-b border-border", i % 2 === 0 && "border-r");
            return row.previous ? cell(t.label, t.fig, cls, "text-sm") : countLine(t.label, t.fig, cls);
          })}
          {/* Net Profit on one line, in the same text as every other figure, green for a profit and red for a loss: label, value, compared value, change. */}
          <div className="col-span-2 flex min-w-0 items-center gap-1.5 px-2">
            <span className="shrink-0 text-xs text-muted-foreground">{net.label}</span>
            <span className={cn("shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums", net.fig.v < 0 ? "text-destructive" : "text-success")}>
              {fig(net.fig)}
            </span>
            {vsSide(net.fig)}
            {pill(net.fig)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div {...shell}>
      {/* Header on the same column grid as the figures: the period over GMV · Auth Sales, the date starting where Ad Cost
          does (so every card's date lines up), View More over Net Profit. */}
      <div data-card-head className="grid h-7 grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.35fr)] items-center border-b border-border bg-card text-xs font-semibold text-foreground transition-colors">
        <span className="col-span-2 flex min-w-0 items-center gap-2 truncate px-3">
          {selected && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary-foreground" />}
          {/* The forecast is Ann's projection: Ann's outline mark and the word, all in the accent coral. */}
          {row.forecast && <AanOutlineIcon className="h-[18px] w-[18px]" />}
          <span className={cn("truncate", row.forecast ? "text-accent" : "text-primary-text")}>{period.label}</span>
        </span>
        <span className={cn("col-span-2 flex min-w-0 items-center gap-2 px-3 [&>button]:-ml-1.5 justify-start")} onClick={(e) => e.stopPropagation()}>
          {period.custom ? (
            <DateRangePicker
              value={{ from: period.from, to: period.to }}
              onChange={onCustom}
              disabled={{ after: new Date() }}
              align="center"
              className="h-5 text-xs font-medium border-0 bg-transparent px-1.5 text-primary-text shadow-none hover:bg-primary/10 hover:text-primary-text [&_svg]:text-primary-text [&_span]:!text-primary-text"
              label="Range"
              icon={<AnxCalendarSolid className="h-3.5 w-3.5 shrink-0 text-primary" />}
            />
          ) : period.pick ? (
            <DatePicker
              value={period.from}
              onChange={(d) => d && onPick(d)}
              formatValue={() => row.range}
              disabledDays={{ after: new Date() }}
              align="center"
              className="h-5 w-auto text-xs font-medium border-0 bg-transparent px-1.5 text-primary-text shadow-none hover:bg-primary/10 hover:text-primary-text [&_svg]:text-primary-text [&_span]:!text-primary-text"
              icon={<AnxCalendarSolid className="h-3.5 w-3.5 shrink-0 text-primary" />}
              aria-label={`${period.label} ${period.pick === "month" ? "month" : "date"}`}
            />
          ) : (
            <span className={cn("flex min-w-0 items-center gap-1.5 truncate whitespace-nowrap font-medium", row.forecast ? "text-accent" : "text-primary-text")}>
              {row.forecast ? null : <AnxCalendarSolid className="h-3.5 w-3.5 shrink-0 text-primary" />}
              <span className="truncate">{row.range}</span>
              {row.forecast && (
                <span className="shrink-0 rounded-full bg-accent/15 px-1.5 py-px text-2xs font-medium text-accent" title={`${FORECAST_CONFIDENCE}% confidence · ${FORECAST_MULTIPLIER}x the run rate so far`}>{FORECAST_CONFIDENCE}%</span>
              )}
            </span>
          )}
          <AnimatePresence initial={false}>
            {row.previous && (
              <motion.span
                key={row.previous.range}
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={ui(0.2)}
                className="whitespace-nowrap text-xs font-medium text-muted-foreground"
                data-vs
              >
                vs {row.previous.range}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        <span className="flex justify-end px-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewMore();
            }}
            className={cn("flex items-center gap-1 rounded px-1.5 py-px font-medium transition-colors hover:bg-hover hover:text-primary-text", !selected && "text-muted-foreground")}
          >
            {expanded ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsDown className="h-3.5 w-3.5" />}
            View More
          </button>
        </span>
      </div>
      {/* Money figures on top, counts on one compact line under them, and Net profit as its own tile on the
          right. Compare on fills a line under each value with its change and the compared value. That line is kept
          (empty) with compare off, so the card never grows. */}
      <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.35fr)]">
        {/* Net profit: the same three lines as the other figures (label · change, value, vs), in the same text, green or red by sign. */}
        <div className="col-start-5 row-span-2 row-start-1 flex min-w-0 flex-col justify-center border-l border-border px-3 py-1">
          <span className="flex h-4 min-w-0 items-center gap-1.5">
            <span className="truncate text-xs text-muted-foreground">{net.label}</span>
            {pill(net.fig)}
          </span>
          <span className={cn("truncate whitespace-nowrap text-base font-semibold leading-5 tabular-nums", net.fig.v < 0 ? "text-destructive" : "text-success")}>
            {fig(net.fig)}
          </span>
          {row.previous && <span className="h-5 min-w-0">{was(net.fig)}</span>}
        </div>
        {/* Money figures: label over value. */}
        {tiles.slice(0, 4).map((t, i) => (
          <div key={t.fig.key} className={cn("min-w-0 border-b border-border px-3 py-1", i < 3 && "border-r")}>
            <div className="flex h-4 min-w-0 items-center gap-1.5">
              <span className="truncate text-xs text-muted-foreground">{t.label}</span>
              {pill(t.fig)}
            </div>
            <div className="truncate text-base font-semibold leading-5 tabular-nums text-foreground">{fig(t.fig)}</div>
            {row.previous && <div className="h-5 min-w-0">{was(t.fig)}</div>}
          </div>
        ))}
        {/* Counts: one compact line (label, value). With compare on: label · change over value · "vs 114". */}
        {tiles.slice(4).map((t, i) =>
          row.previous ? (
            <div key={t.fig.key} className={cn("min-w-0 border-border px-3 py-1", i < 3 && "border-r")}>
              <div className="flex h-4 min-w-0 items-center gap-1.5">
                <span className="truncate text-xs text-muted-foreground">{t.label}</span>
                {pill(t.fig)}
              </div>
              <div className="flex h-5 min-w-0 items-baseline gap-1.5">
                <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">{fig(t.fig)}</span>
                <span className="min-w-0">{was(t.fig, "text-sm leading-5")}</span>
              </div>
            </div>
          ) : (
            <div key={t.fig.key} className={cn("flex h-7 min-w-0 items-center gap-2 border-border px-3", i < 3 && "border-r")}>
              <span className="min-w-0 truncate text-xs text-muted-foreground">{t.label}</span>
              <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">{fig(t.fig)}</span>
            </div>
          ),
        )}
      </div>
    </div>
  );
}

/** The breakdown that replaces the chart when a row's View More is open; with Compare on, every line has its change. */
function PeriodBreakdown({ row, onClose, formatCurrency }: { row: Row; onClose: () => void; formatCurrency: (v: number) => string }) {
  const s = row.summary;
  const b = s.breakdown;
  const p = row.previous?.summary;
  const n = (v: number) => (v ? Math.round(v).toLocaleString() : "-");
  const fees = (x: ProfitabilitySummary) => Math.max(0, x.breakdown.totalExpenses - x.adCost - x.breakdown.cogs);
  const pct = (v: number) => `${v.toFixed(1)}%`;
  const times = (v: number) => `${v.toFixed(2)}x`;

  type Line = { key: string; metric: string; label: string; get: (x: ProfitabilitySummary) => number; f: (v: number) => string };
  const groups: (Line & { tone: string; children?: Line[] })[] = [
    {
      key: "sales", metric: "gmv", label: "Sales", tone: "pf-tone-lilac", get: (x) => x.gmv, f: formatCurrency,
      children: [
        { key: "organic", metric: "organic", label: "Organic", get: (x) => x.breakdown.organic, f: formatCurrency },
        { key: "sp", metric: "sponsoredProducts", label: "Sponsored Products", get: (x) => x.breakdown.sponsoredProducts, f: formatCurrency },
        { key: "sb", metric: "sponsoredBrands", label: "Sponsored Brands", get: (x) => x.breakdown.sponsoredBrands, f: formatCurrency },
        { key: "sv", metric: "sponsoredVideo", label: "Sponsored Video", get: (x) => x.breakdown.sponsoredVideo, f: formatCurrency },
      ],
    },
    {
      key: "orders", metric: "orders", label: "Orders", tone: "pf-tone-sky", get: (x) => x.orders, f: n,
      children: [
        { key: "auth", metric: "authSales", label: "Auth Sales", get: (x) => x.authSales, f: formatCurrency },
        { key: "returns", metric: "returns", label: "Returns", get: (x) => x.returns, f: n },
        { key: "cancelled", metric: "cancelled", label: "Cancelled", get: (x) => x.cancelled, f: n },
      ],
    },
    { key: "units", metric: "units", label: "Total Units", tone: "pf-tone-sky", get: (x) => x.units, f: n },
    { key: "cogs", metric: "cogs", label: "COGS", tone: "pf-tone-peach", get: (x) => x.breakdown.cogs, f: formatCurrency },
    {
      key: "expenses", metric: "totalExpenses", label: "Total Expenses", tone: "pf-tone-plum", get: (x) => x.breakdown.totalExpenses, f: formatCurrency,
      children: [
        { key: "ad", metric: "adCost", label: "Ad Cost", get: (x) => x.adCost, f: formatCurrency },
        { key: "cogs2", metric: "cogs", label: "COGS", get: (x) => x.breakdown.cogs, f: formatCurrency },
        { key: "fees", metric: "totalExpenses", label: "Fees & other", get: fees, f: formatCurrency },
      ],
    },
  ];
  const calculated: Line[] = [
    { key: "net", metric: "netProfit", label: "Net Profit", get: (x) => x.netProfit, f: formatCurrency },
    { key: "tacos", metric: "tacos", label: "TACOS", get: (x) => x.breakdown.tacos, f: pct },
    { key: "roas", metric: "roas", label: "ROAS", get: (x) => x.breakdown.roas, f: times },
  ];
  const change = (l: Line) =>
    p ? <ChangeChip metric={l.metric} current={l.get(s)} previous={l.get(p)} format={l.f} vs={row.previous!.range} size="xs" /> : null;
  const line = (l: Line) => ({ key: l.key, label: l.label, value: l.f(l.get(s)), extra: change(l) });

  return (
    <BreakdownCard
      leading={<img src={getCountryFlagIcon("US")} alt="" className="h-4 w-6 rounded-[2px] object-cover" />}
      title={(() => {
        // The period itself is the heading (no "Where every dollar went"): "Today · Dec 11 · vs Dec 10 · to 7 PM".
        const when = `${row.range}${row.previous ? ` · vs ${row.previous.range}` : ""}`;
        return <span title={`${row.period.label} · ${when}`}>{row.period.label}<span className="font-medium"> · {when}</span></span>;
      })()}
      onClose={onClose}
      defaultOpen={["sales"]}
      groups={groups.map((g) => ({ ...line(g), children: g.children?.map(line) }))}
      footer={calculated.map((c, i) => ({ ...line(c), tone: i === 0 ? (s.netProfit < 0 ? ("negative" as const) : ("positive" as const)) : undefined }))}
    />
  );
}

interface Props {
  /** Which four periods the cards show (the page bar's Periods chip). */
  periodSet: PeriodSetId;
  /** What every card is compared with (the page bar's Compare chip). */
  compare: CompareMode;
  /** The custom set's first card. */
  customRange?: Range;
  onCustomRangeChange?: (r: Range) => void;
  onPeriodChange?: (period: string) => void;
}

export function ProfitabilityPeriodBoard({ periodSet, compare, customRange, onCustomRangeChange, onPeriodChange }: Props) {
  const { formatCurrency } = useCurrency();
  const [selected, setSelected] = useState<string>("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [chartMetrics, setChartMetrics] = useState<MetricKey[]>(["gmv", "netProfit"]);
  const [chartFrequency, setChartFrequency] = useState<Frequency>("daily");
  // A card's own day / month, picked from its header.
  const [picked, setPicked] = useState<Record<string, Date>>({});

  // A new set starts from its first card, with no picked dates.
  useEffect(() => {
    setPicked({});
    setExpanded(null);
    setSelected("");
  }, [periodSet]);

  const rows: Row[] = useMemo(() => {
    const today = new Date();
    const periods = periodsFor(periodSet, today, picked, customRange);
    const built: Row[] = periods.map((p, i) => {
      const w = compareWindow(p, compare);
      return {
        period: p,
        tone: TONES[i % TONES.length],
        range: formatSpan(p.from, p.to, today),
        summary: summaryFor(p.from, p.to, p.label, today),
        trend: trendFor(p.from, p.to, today),
        // A running period is compared up to the same time of day (today so far vs yesterday until now).
        previous: w ? { summary: summaryFor(w.from, w.to, "Compared", today, p.partial), trend: trendFor(w.from, w.to, today, p.partial), range: formatSpan(w.from, w.to, today) + (p.partial && isSameDay(p.to, today) ? ` · to ${format(today, "h a")}` : "") } : undefined,
      };
    });
    // The standard set ends with this month's forecast; with Compare on it drops out (nothing to compare it with yet).
    if (periodSet === "standard" && compare === "off") {
      const month = built[2];
      built.push({
        period: { key: "forecast", label: "Forecast", from: month.period.from, to: endOfMonth(today), unit: "month" },
        tone: "pf-tone-lilac",
        range: `Projected to ${format(endOfMonth(today), "MMM d")}`,
        summary: projected(month.summary),
        trend: month.trend.map((d) => ({ ...d, orders: d.orders * FORECAST_MULTIPLIER, units: d.units * FORECAST_MULTIPLIER })),
        forecast: true,
      });
    }
    return built;
  }, [periodSet, compare, picked, customRange]);

  const selectedRow = rows.find((r) => r.period.key === selected) ?? rows[0];
  const expandedRow = expanded ? rows.find((r) => r.period.key === expanded) : null;

  // The chart follows Daily / Weekly / Monthly: a trailing window ending with the selected card, bucketed by that unit,
  // so every frequency shows its own numbers (the cards keep their own period's totals).
  const chart = useMemo(() => {
    const today = new Date();
    const row = selectedRow;
    const end = row.forecast || row.period.to > today ? today : row.period.to;
    const win = chartWindow(end, chartFrequency);
    const unit = UNIT[chartFrequency];
    const partial = isSameDay(end, today);
    let summary = summaryFor(win.from, win.to, row.period.label, today);
    let trend = trendFor(win.from, win.to, today, false, unit);
    if (row.forecast) {
      // Forecast: the latest bucket is stretched to where this month is heading.
      const last = trend.length - 1;
      const before = trend.reduce((s, d) => s + d.orders, 0) || 1;
      const lastOrders = trend[last]?.orders ?? 0;
      trend = trend.map((d, i) => (i === last ? { ...d, orders: d.orders * FORECAST_MULTIPLIER, units: d.units * FORECAST_MULTIPLIER } : d));
      // grow the window total by what the stretched bucket adds, so the earlier buckets keep their size
      summary = projected(summary, 1 + (lastOrders * (FORECAST_MULTIPLIER - 1)) / before);
    }
    let previous: { summary: ProfitabilitySummary; trend: TrendDataPoint[]; range: string } | undefined;
    if (row.previous && compare !== "off") {
      const shiftBack = (d: Date) =>
        compare === "year" ? subYears(d, 1) : chartFrequency === "monthly" ? subMonths(d, 12) : chartFrequency === "weekly" ? subWeeks(d, 12) : subDays(d, 30);
      const pFrom = shiftBack(win.from);
      const pTo = compare === "year" ? subYears(win.to, 1) : addDays(pFrom, differenceInCalendarDays(win.to, win.from));
      previous = {
        summary: summaryFor(pFrom, pTo, "Compared", today, partial),
        trend: trendFor(pFrom, pTo, today, partial, unit),
        range: formatSpan(pFrom, pTo, today),
      };
    }
    return { summary, trend, previous, label: `${WINDOW_LABEL[chartFrequency]} · to ${format(end, "MMM d")}` };
  }, [selectedRow, chartFrequency, compare]);

  const select = (k: string) => {
    setSelected(k);
    if (k !== "forecast") onPeriodChange?.(k);
  };

  const card = (r: Row, i: number, square: boolean) => (
    <PeriodRow
      key={r.period.key}
      row={r}
      index={i}
      square={square}
      selected={selectedRow.period.key === r.period.key}
      expanded={expanded === r.period.key}
      onSelect={() => select(r.period.key)}
      onViewMore={() => {
        select(r.period.key);
        setExpanded((e) => (e === r.period.key ? null : r.period.key));
      }}
      formatCurrency={formatCurrency}
      onPick={(d) => setPicked((prev) => ({ ...prev, [r.period.key]: d }))}
      onCustom={(range) => onCustomRangeChange?.(range)}
    />
  );

  return (
    <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      {/* The four periods as square cards (2 × 2), the forecast as the wide card under them. On xl the column keeps one
          height (the chart's), so with Compare on, when the forecast drops out, the squares grow into its space. */}
      <div className="flex min-w-0 flex-col gap-2 xl:h-[34rem]">
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 auto-rows-[minmax(13rem,auto)] xl:auto-rows-fr">
          {rows.filter((r) => !r.forecast).map((r, i) => card(r, i, true))}
        </div>
        {rows.filter((r) => r.forecast).map((r, i) => card(r, 4 + i, false))}
      </div>
      {/* The cards set the row's height; the chart (or breakdown) fills exactly that, whichever card is selected.
          On xl it is taken out of the flow (absolute) so its own content can never make the row taller. */}
      <div className="relative h-[440px] min-w-0 xl:h-auto">
        <div className="h-full xl:absolute xl:inset-0">
          {expandedRow ? (
            <PeriodBreakdown row={expandedRow} onClose={() => setExpanded(null)} formatCurrency={formatCurrency} />
          ) : (
            <MetricFrequencyChart
              summary={chart.summary}
              trendData={chart.trend}
              previous={chart.previous}
              selectedMetrics={chartMetrics}
              onSelectedMetricsChange={setChartMetrics}
              frequency={chartFrequency}
              onFrequencyChange={setChartFrequency}
              formatCurrency={formatCurrency}
              contextLabel={`${selectedRow.period.label} · ${chart.label}`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
