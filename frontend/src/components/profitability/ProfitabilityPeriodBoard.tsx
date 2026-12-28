import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BreakdownCard, BreakdownShare } from "@/components/kit/BreakdownPanel";
import { addDays, differenceInCalendarDays, endOfMonth, format, isSameDay, startOfMonth, startOfWeek, subDays, subMonths, subWeeks, subYears } from "date-fns";
import { AanOutlineIcon } from "@/components/aan/AanOutlineIcon";
import { ChevronsDown, ChevronsRight, X } from "lucide-react";
import { DatePicker, DateRangePicker, type Range } from "@/components/kit/DatePicker";
import { useCurrency } from "@/contexts/CurrencyContext";
import { usePersistentState } from "@/hooks/usePersistentState";
import { cn } from "@/lib/utils";
import { ProfitabilitySummary, TrendDataPoint } from "@/types/profitability";
import { METRIC_DEFS, MetricFrequencyChart, MetricKey, Frequency } from "./MetricFrequencyChart";
import { ChangeChip } from "./ChangeChip";
import {
  compareWindow, formatSpan, periodsFor, summaryFor, trendFor, type CompareMode, type Period, type PeriodSetId, type TrendUnit,
} from "@/lib/profitability/periods";

/**
 * The Profitability dashboard's first card: the periods of the chosen set stacked like a wallet, the
 * picked one open in front, with its chart on the right. With Compare on, every figure carries how it moved against its
 * compared period and the chart draws that period dashed. "View More" swaps the chart for the period's breakdown.
 */

interface Row {
  period: Period;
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

/** Card moves (px heights, tuck margins) before a new card opens, so the cards can slide to their new sizes. */
type Boxes = Map<string, { height: string; marginLeft: string; marginRight: string; open: boolean }>;
const cardsIn = (root: HTMLElement | null) => [...(root?.querySelectorAll<HTMLElement>("[data-period]") ?? [])];
const measureCards = (root: HTMLElement | null): Boxes =>
  new Map(cardsIn(root).map((n) => {
    const c = getComputedStyle(n);
    return [n.dataset.period!, { height: `${n.offsetHeight}px`, marginLeft: c.marginLeft, marginRight: c.marginRight, open: n.dataset.open === "true" }];
  }));
/** Slides every card from its old size to its new one, then fades the opened card's figures in. */
function slideCards(root: HTMLElement | null, was: Boxes) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const now = measureCards(root);
  cardsIn(root).forEach((n) => {
    const before = was.get(n.dataset.period!);
    const after = now.get(n.dataset.period!);
    if (!before || !after) return;
    const { open: wasOpen, ...from } = before;
    const { open, ...to } = after;
    n.animate([{ ...from, flexGrow: 0, overflow: "hidden" }, { ...to, flexGrow: 0, overflow: "hidden" }], { duration: 300, easing: "cubic-bezier(.2,0,0,1)" });
    if (wasOpen !== open) {
      [...n.children].forEach((c, i) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, delay: open ? 50 + i * 30 : 60, fill: "backwards", easing: "ease-out" }));
    }
  });
}

/**
 * One period in the wallet. Open (up to two at a time; the chart shows the latest): the money figures in one row, the
 * counts in the next. Closed: its name, dates and four figures (GMV, Net Profit, Ad Cost, Orders),
 * tucked behind the nearest open card and narrower the further away it is (profit-kit.css .pf-wallet).
 */
function WalletCard({
  row, names, index, depth, tuckTop, tuckBottom, open, shown, expanded, onSelect, onCollapse, onViewMore, formatCurrency, onPick, onCustom,
}: {
  row: Row;
  /** Every card's name (the forecast's comes with its mark). */
  names: { label: string; mark: boolean }[];
  index: number;
  /** Steps to the nearest open card (0 when every card is closed: one plain stack, all the same width). */
  depth: number;
  /** This edge sits behind the neighbouring card. */
  tuckTop: boolean;
  tuckBottom: boolean;
  open: boolean;
  /** The chart shows this period (true of one card even when every card is closed). */
  shown: boolean;
  expanded: boolean;
  onSelect: () => void;
  onCollapse: () => void;
  onViewMore: () => void;
  formatCurrency: (v: number, o?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) => string;
  onPick: (d: Date) => void;
  onCustom: (r: Range) => void;
}) {
  const { period } = row;
  const s = row.summary as unknown as Record<string, number>;
  const p = row.previous?.summary as unknown as Record<string, number> | undefined;
  const far = Math.min(depth, 3);

  const figure = (key: MetricKey) => {
    const def = METRIC_DEFS.find((d) => d.key === key)!;
    // the cards drop the cents on larger amounts, so their figures fit (View More shows them)
    const whole = open ? 1000 : 10000;
    const text = (v: number) => (def.format === "currency" ? formatCurrency(v, Math.abs(v) >= whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : undefined) : v ? Math.round(v).toLocaleString() : "-");
    const v = s[key] ?? 0;
    const was = p?.[key] ?? 0;
    return (
      <div key={key} className="pf-fig" data-metric={key}>
        <span className="pf-fig-label">
          <span className="truncate">{row.forecast && key === "netProfit" ? "Est. Net Profit" : def.label}</span>
        </span>
        {/* the change sits beside the number; the compared value goes under it */}
        <span className="pf-fig-line">
          <span className={cn("pf-fig-value", key === "netProfit" && (v < 0 ? "text-destructive" : "text-success"))}>{text(v)}</span>
          {row.previous && <ChangeChip metric={key} current={v} previous={was} format={text} vs={row.previous.range} size="xs" />}
        </span>
        {/* the line is kept without Compare too, so turning it on moves nothing */}
        {open && <span className="pf-fig-was" aria-hidden={!row.previous || undefined}>{row.previous ? `vs ${text(was)}` : "\u00a0"}</span>}
      </div>
    );
  };

  // The page bar's date chip, a size smaller: outline, calendar and caret, so it reads as a control.
  const dateClass = "h-6 max-w-full gap-1 border-2 !border-[hsl(var(--secondary-line))] bg-card px-1.5 hover:!border-primary/50 data-[state=open]:!border-primary/50 [&_svg]:!h-3 [&_svg]:!w-3";
  const who = (
    <div className="pf-who">
      <span className="pf-who-name">
        {/* every card reserves the longest name's width, so the date pickers start on one line */}
        {names.map((n) => <span key={n.label} aria-hidden className="pf-who-size" data-mark={n.mark}>{n.label}</span>)}
        <span className="flex min-w-0 items-center gap-1.5">
        {/* The forecast is Ann's projection: Ann's outline mark and the word, in the accent coral. */}
        {row.forecast && <AanOutlineIcon className="h-[18px] w-[18px] shrink-0" />}
        <span className={cn("truncate font-semibold", open ? "text-xl leading-6" : "text-base", row.forecast ? "text-accent" : shown ? "text-primary-text" : "text-foreground")}>{period.label}</span>
        </span>
      </span>
      <span className="flex min-w-0 max-w-full text-xs text-muted-foreground" onClick={(e) => e.stopPropagation()}>
        {period.custom ? (
          <DateRangePicker value={{ from: period.from, to: period.to }} onChange={onCustom} disabled={{ after: new Date() }} className={dateClass} />
        ) : period.pick ? (
          <DatePicker
            value={period.from}
            onChange={(d) => d && onPick(d)}
            formatValue={() => row.range}
            disabledDays={{ after: new Date() }}
            variant="chip"
            className={dateClass}
            aria-label={`${period.label} ${period.pick === "month" ? "month" : "date"}`}
          />
        ) : (
          <span className="truncate leading-5">{row.range}</span>
        )}
      </span>
      {row.forecast && (
        <span className="-ml-0.5 shrink-0 text-2xs font-semibold text-accent" title={`${FORECAST_CONFIDENCE}% confidence · ${FORECAST_MULTIPLIER}x the run rate so far`}>{FORECAST_CONFIDENCE}%</span>
      )}
      {row.previous && <span className="pf-who-vs truncate text-xs text-muted-foreground" title={`vs ${row.previous.range}`}>vs {row.previous.range}</span>}
    </div>
  );
  const viewMore = (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onViewMore(); }}
      title={expanded ? "Show the chart" : "View More"}
      aria-label={`${expanded ? "Show the chart" : "View more"}: ${period.label}`}
      className="flex h-6 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded text-xs font-medium text-muted-foreground transition-colors hover:bg-hover hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring px-1.5"
    >
      {expanded ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsDown className="h-3.5 w-3.5" />}
      {expanded ? "Show chart" : "View More"}
    </button>
  );

  return (
    <div
      role="button"
      tabIndex={0}
      aria-expanded={open}
      aria-label={`${period.label}, ${row.range}`}
      data-period={period.key}
      data-open={open}
      data-shown={shown}
      data-tuck-top={tuckTop}
      data-tuck-bottom={tuckBottom}
      onClick={onSelect}
      onKeyDown={(e) => {
        // the date picker and View More inside the card keep their own keys
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onSelect(); }
      }}
      style={{ ["--far" as string]: far, zIndex: 100 - depth * 10 - index }}
      className="pf-wallet-card"
    >
      {open ? (
        <>
          <header className="flex items-start justify-between gap-2">
            {who}
            <span className="-mr-1.5 flex shrink-0 items-center gap-0.5">
              {viewMore}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onCollapse(); }}
                title="Collapse"
                aria-label={`Collapse ${period.label}`}
                className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-hover hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" />
              </button>
            </span>
          </header>
          <div className="pf-wallet-money">{(["gmv", "netProfit", "authSales", "adCost", "estPayout"] as const).map(figure)}</div>
          <div className="pf-wallet-low">{(["orders", "units", "returns", "cancelled"] as const).map(figure)}</div>
        </>
      ) : (
        <>{who}<div className="pf-wallet-peek">{(["gmv", "netProfit", "adCost", "orders"] as const).map(figure)}</div>{viewMore}</>
      )}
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
  const groups: (Line & { children?: Line[] })[] = [
    {
      key: "sales", metric: "gmv", label: "Sales", get: (x) => x.gmv, f: formatCurrency,
      children: [
        { key: "organic", metric: "organic", label: "Organic", get: (x) => x.breakdown.organic, f: formatCurrency },
        { key: "sp", metric: "sponsoredProducts", label: "Sponsored Products", get: (x) => x.breakdown.sponsoredProducts, f: formatCurrency },
        { key: "sb", metric: "sponsoredBrands", label: "Sponsored Brands", get: (x) => x.breakdown.sponsoredBrands, f: formatCurrency },
        { key: "sv", metric: "sponsoredVideo", label: "Sponsored Video", get: (x) => x.breakdown.sponsoredVideo, f: formatCurrency },
      ],
    },
    {
      key: "orders", metric: "orders", label: "Orders", get: (x) => x.orders, f: n,
      children: [
        { key: "auth", metric: "authSales", label: "Auth Sales", get: (x) => x.authSales, f: formatCurrency },
        { key: "returns", metric: "returns", label: "Returns", get: (x) => x.returns, f: n },
        { key: "cancelled", metric: "cancelled", label: "Cancelled", get: (x) => x.cancelled, f: n },
      ],
    },
    { key: "units", metric: "units", label: "Total Units", get: (x) => x.units, f: n },
    {
      key: "expenses", metric: "totalExpenses", label: "Total Expenses", get: (x) => x.breakdown.totalExpenses, f: formatCurrency,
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
  const share = (l: Line) => (l.f === formatCurrency && s.gmv ? <BreakdownShare value={(l.get(s) / s.gmv) * 100} /> : null);
  const line = (l: Line) => ({
    key: l.key, label: l.label, value: l.f(l.get(s)), previous: p ? l.f(l.get(p)) : undefined,
    extra: p ? <ChangeChip metric={l.metric} current={l.get(s)} previous={l.get(p)} format={l.f} vs={row.previous!.range} size="xs" /> : share(l),
  });

  return (
    <BreakdownCard
      title={row.period.label}
      subtitle={`${row.range}${row.previous ? ` · vs ${row.previous.range}` : ""}`}
      onClose={onClose}
      defaultOpen={["sales", "expenses"]}
      // "Nov 1 – 28 · to 3 AM" heads its column as "Nov 1 – 28"; the full span is in the title
      compare={row.previous ? { current: row.range, previous: row.previous.range.split(" · ")[0] } : undefined}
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
  // The other open card, when two are open: `selected` is the latest one, which the chart shows.
  const [second, setSecond] = useState<string | null>(null);
  // View More: the breakdown takes the chart's place and follows whichever card is open.
  const [expanded, setExpanded] = useState(false);
  const [chartMetrics, setChartMetrics] = useState<MetricKey[]>(["gmv", "netProfit"]);
  const [chartFrequency, setChartFrequency] = useState<Frequency>("daily");
  // A card's own day / month, picked from its header.
  const [picked, setPicked] = useState<Record<string, Date>>({});

  // A new set starts from its first card, with no picked dates.
  useEffect(() => {
    setPicked({});
    setExpanded(false);
    setSelected("");
    setSecond(null);
  }, [periodSet]);

  const rows: Row[] = useMemo(() => {
    const today = new Date();
    const periods = periodsFor(periodSet, today, picked, customRange);
    const built: Row[] = periods.map((p) => {
      const w = compareWindow(p, compare);
      return {
        period: p,
        range: formatSpan(p.from, p.to, today),
        summary: summaryFor(p.from, p.to, p.label, today),
        trend: trendFor(p.from, p.to, today),
        // A running period is compared up to the same time of day (today so far vs yesterday until now).
        previous: w ? { summary: summaryFor(w.from, w.to, "Compared", today, p.partial), trend: trendFor(w.from, w.to, today, p.partial), range: formatSpan(w.from, w.to, today) + (p.partial && isSameDay(p.to, today) ? ` · to ${format(today, "h a")}` : "") } : undefined,
      };
    });
    // The standard set ends with this month's forecast. It stays with Compare on (without changes: there is nothing to
    // compare it with yet), so the cards keep their places.
    if (periodSet === "standard") {
      const month = built[2];
      built.push({
        period: { key: "forecast", label: "Forecast", from: month.period.from, to: endOfMonth(today), unit: "month" },
        range: `To ${format(endOfMonth(today), "MMM d")}`,
        summary: projected(month.summary),
        trend: month.trend.map((d) => ({ ...d, orders: d.orders * FORECAST_MULTIPLIER, units: d.units * FORECAST_MULTIPLIER })),
        forecast: true,
      });
    }
    return built;
  }, [periodSet, compare, picked, customRange]);

  const selectedRow = rows.find((r) => r.period.key === selected) ?? rows[0];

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

  // Opening another card: remember every card's size first, then slide from there once the new one is laid out.
  const wallet = useRef<HTMLDivElement>(null);
  const before = useRef<Boxes | null>(null);
  // Every card can be closed; the chart keeps showing the last one opened. Remembered for the next visit.
  const [collapsed, setCollapsed] = usePersistentState("profitability-dashboard:cardsCollapsed", false);
  const shownKey = selectedRow.period.key;
  const secondKey = second !== shownKey && rows.some((r) => r.period.key === second) ? second : null;
  const isOpen = (k: string) => !collapsed && (k === shownKey || k === secondKey);
  const openKey = rows.filter((r) => isOpen(r.period.key)).map((r) => r.period.key).join();
  useLayoutEffect(() => {
    if (before.current) slideCards(wallet.current, before.current);
    before.current = null;
  }, [openKey]);
  const show = (k: string) => {
    setSelected(k);
    if (k !== "forecast") onPeriodChange?.(k);
  };
  /** Opens a card beside the one already open (a third takes the older one's place), or points the chart at an open one. */
  const select = (k: string) => {
    if (!isOpen(k)) before.current = measureCards(wallet.current);
    if (collapsed) setSecond(null);
    else if (k !== shownKey) setSecond(shownKey);
    setCollapsed(false);
    show(k);
  };
  const collapse = (k: string) => {
    before.current = measureCards(wallet.current);
    if (!secondKey) setCollapsed(true);
    else if (k === shownKey) show(secondKey);
    setSecond(null);
  };
  const openAt = rows.flatMap((r, i) => (isOpen(r.period.key) ? [i] : []));
  const names = rows.map((r) => ({ label: r.period.label, mark: !!r.forecast }));
  const depths = rows.map((_, i) => (openAt.length ? Math.min(...openAt.map((o) => Math.abs(o - i))) : 0));

  return (
    <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-2">
      <div ref={wallet} className="pf-wallet" data-stacked={collapsed} role="group" aria-label="Periods">
        {rows.map((r, i) => (
          <WalletCard
            key={r.period.key}
            row={r}
            names={names}
            index={i}
            depth={depths[i]}
            // of two neighbours the one nearer an open card is in front; the upper one when they tie
            tuckTop={i > 0 && !isOpen(r.period.key) && depths[i - 1] <= depths[i]}
            tuckBottom={i < rows.length - 1 && depths[i + 1] < depths[i]}
            open={isOpen(r.period.key)}
            shown={r === selectedRow}
            onCollapse={() => collapse(r.period.key)}
            expanded={expanded && r === selectedRow}
            onSelect={() => select(r.period.key)}
            onViewMore={() => {
              select(r.period.key);
              setExpanded(r === selectedRow ? !expanded : true);
            }}
            formatCurrency={formatCurrency}
            onPick={(d) => setPicked((prev) => ({ ...prev, [r.period.key]: d }))}
            onCustom={(range) => onCustomRangeChange?.(range)}
          />
        ))}
      </div>
      {/* The cards set the row's height; the chart (or breakdown) fills exactly that, whichever card is selected.
          On xl it is taken out of the flow (absolute) so its own content can never make the row taller. */}
      <div className="relative h-[440px] min-w-0 xl:h-auto">
        <div className="h-full xl:absolute xl:inset-0">
          {expanded ? (
            <PeriodBreakdown row={selectedRow} onClose={() => setExpanded(false)} formatCurrency={formatCurrency} />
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
