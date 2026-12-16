import { ArrowDown, ArrowUp, Minus, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCountUp } from "@/hooks/useCountUp";
import { METRIC_CONFIGS } from "@/lib/constants/chartColors";

/** The KPI figure counts up to its value when it arrives or changes (still the real number at rest). */
function CountUpValue({ value, format }: { value: number; format: string }) {
  const shown = useCountUp(value);
  return <>{formatValue(shown, format)}</>;
}
import { MetricPicker } from "./MetricPicker";

interface KPIItem {
  label: string;
  value: number;
  previousValue: number;
  format: "currency" | "number" | "percentage" | "decimal";
  accentColor?: string;
  /** The line key's colour when the metric isn't one of the ad metrics (e.g. a COGS series). */
  color?: string;
  /** Whether a rise is good news. Left out, costs (spend, ACOS, CPC, COGS, returns…) count a rise as bad. */
  goodWhen?: "up" | "down";
}

interface AvailableMetric {
  key: string;
  label: string;
  format: "currency" | "number" | "percentage" | "decimal";
  /** Current value, shown beside the metric in the picker. */
  value?: number;
  /** A few recent points for the picker's tiny trend line. */
  spark?: number[];
}

interface InlineKPIStripProps {
  items: KPIItem[];
  availableMetrics?: AvailableMetric[];
  onMetricChange?: (index: number, metricKey: string) => void;
  /** "cards" (default): one row of cells split by hairlines; each carries its chart line's colour (a short line key by
   *  the label), since the KPIs pick what the chart below them draws. "zone": the dense kit row for a
   *  kit Workspace zone. */
  variant?: "cards" | "zone";
  /** What the delta compares against ("previous 7 days" by default; a page with its own range passes its own). */
  compareLabel?: string;
}

function formatValue(value: number, format: string): string {
  switch (format) {
    case "currency":
      if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
      if (value >= 100000) return `$${(value / 1000).toFixed(0)}K`;
      if (value < 100) return `$${value.toFixed(2)}`; // small money (CPC) keeps its cents
      return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);
    case "percentage":
      return `${value.toFixed(2)}%`;
    case "decimal":
      return value.toFixed(2);
    case "number":
    default:
      if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
      if (value >= 100000) return `${(value / 1000).toFixed(0)}K`;
      return new Intl.NumberFormat("en-US").format(value);
  }
}

function formatPrevValue(value: number, format: string): string {
  switch (format) {
    case "currency":
      return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);
    case "percentage":
      return `${value.toFixed(2)}%`;
    case "decimal":
      return value.toFixed(2);
    case "number":
    default:
      return new Intl.NumberFormat("en-US").format(value);
  }
}

/** Metrics where less is better: a rise shows red. */
const LOWER_IS_BETTER = /acos|tacos|spend|cost|cogs|cpc|cpm|return|refund|shrink|cancel|missing|unpriced|fee|oos|out of stock|bounce/i;

function calculateDelta(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}


/** A KPI's chart series (key + locked colour), found by its label. */
const seriesOf = (label: string) => METRIC_CONFIGS.find((m) => m.label === label);

const keyOf = (metrics: AvailableMetric[] | undefined, label: string) => metrics?.find((m) => m.label === label)?.key;

export function InlineKPIStrip({ items, availableMetrics, onMetricChange, variant = "cards", compareLabel = "previous 7 days" }: InlineKPIStripProps) {
  const isSwappable = !!(availableMetrics && onMetricChange);
  const zone = variant === "zone";

  return (
    <div
      data-inline-kpi-strip
      className={cn("flex overflow-x-auto divide-x divide-border/70", !zone && "bg-card")}
    >
      {items.map((item, index) => {
        const delta = calculateDelta(item.value, item.previousValue);
        const isPositive = delta > 0;
        const isNeutral = delta === 0;
        const rising = (item.goodWhen ?? (LOWER_IS_BETTER.test(item.label) ? "down" : "up")) === "up";
        const tone = isNeutral ? "text-muted-foreground" : isPositive === rising ? "text-success" : "text-destructive";
        const series = seriesOf(item.label);
        const color = item.color ?? series?.color ?? "hsl(var(--primary))";

        const cardContent = (
          <div
            data-kpi-card
            style={{ ["--pf-i" as string]: index }}
            className={cn(
              "flex flex-1 flex-col gap-0.5 min-w-0",
              zone ? "px-4 py-3" : "pf-rise px-4 pb-2.5 pt-3 transition-colors hover:bg-hover/50",
            )}
          >
            <div className="flex items-center gap-2">
              {/* The chart's line for this metric, as a short key: the same colour in the chart below. */}
              {!zone && <span className="h-[3px] w-3 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />}
              {isSwappable ? (
                <MetricPicker
                  current={keyOf(availableMetrics, item.label) ?? ""}
                  metrics={availableMetrics!.map((m) => ({
                    key: m.key,
                    label: m.label,
                    value: m.value === undefined ? undefined : formatValue(m.value, m.format),
                  }))}
                  shownOn={Object.fromEntries(
                    items.flatMap((it, j) => {
                      const k = keyOf(availableMetrics, it.label);
                      return k && j !== index ? [[k, j + 1]] : [];
                    }),
                  )}
                  onPick={(key) => {
                    // Already on another card: swap the two, so no metric ever shows twice.
                    const other = items.findIndex((it, j) => j !== index && keyOf(availableMetrics, it.label) === key);
                    const mine = keyOf(availableMetrics, item.label);
                    onMetricChange!(index, key);
                    if (other >= 0 && mine) onMetricChange!(other, mine);
                  }}
                >
                  <button
                    type="button"
                    className="-mx-1 flex items-center gap-1 rounded px-1 text-2xs font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:bg-hover hover:text-foreground data-[state=open]:bg-selected data-[state=open]:text-foreground"
                  >
                    {item.label}
                    <ChevronDown className="h-4 w-4 text-primary-text" />
                  </button>
                </MetricPicker>
              ) : (
                <span className="flex items-center gap-1 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
                  
                  {item.label}
                </span>
              )}
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-heading text-2xl font-semibold tabular-nums tracking-tight text-foreground leading-tight">
                <CountUpValue value={item.value} format={item.format} />
              </span>
              <div
                className={cn(
                  "flex items-center gap-0.5 text-2xs font-medium tabular-nums shrink-0",
                  tone,
                )}
                title={`${isNeutral ? "No change" : isPositive ? "Up" : "Down"} vs the ${compareLabel}`}
              >
                {isNeutral ? (
                  <Minus className="h-3 w-3" />
                ) : isPositive ? (
                  <ArrowUp className="h-3 w-3" />
                ) : (
                  <ArrowDown className="h-3 w-3" />
                )}
                <span>{Math.abs(delta).toFixed(1)}%</span>
              </div>
            </div>
            <span className="text-2xs text-faint">
              {compareLabel.replace(/^previous/, "Prev")}: {formatPrevValue(item.previousValue, item.format)}
            </span>
          </div>
        );

        return <div key={`${item.label}-${index}`} className="flex flex-1 min-w-0">{cardContent}</div>;
      })}
    </div>
  );
}