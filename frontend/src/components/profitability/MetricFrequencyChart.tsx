import { useState, useMemo } from "react";
import {
  ComposedChart, Area, Bar, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { ProfitabilitySummary, TrendDataPoint } from "@/types/profitability";
import { cn } from "@/lib/utils";
import { METRIC_COLORS } from "@/lib/constants/metrics";
import { BarChip } from "@/components/bars";
import { ChartCard, ChartLegend } from "@/components/charts/ChartCard";
import { AXIS, CURSOR_BAND, CURSOR_LINE, ChartTooltip, GRID, seriesGradients, VALUE_AXIS, areaSeries, barSeries, compactCurrency, compactNumber, gradientId, lineSeries } from "@/components/charts/theme";

export type MetricKey =
  | "gmv" | "authSales" | "orders" | "units"
  | "adCost" | "netProfit" | "cogs" | "estPayout"
  | "returns" | "cancelled";

export const METRIC_DEFS: { key: MetricKey; label: string; format: "currency" | "number"; color: string }[] = [
  { key: "gmv",        label: "GMV",          format: "currency", color: METRIC_COLORS.gmv },
  { key: "authSales",  label: "Auth Sales",   format: "currency", color: METRIC_COLORS.authSales },
  { key: "netProfit",  label: "Net Profit",   format: "currency", color: METRIC_COLORS.netProfit },
  { key: "adCost",     label: "Ad Cost",      format: "currency", color: METRIC_COLORS.adCost },
  { key: "cogs",       label: "COGS",         format: "currency", color: METRIC_COLORS.cogs },
  { key: "estPayout",  label: "Est. Payout",  format: "currency", color: METRIC_COLORS.estPayout },
  { key: "orders",     label: "Orders",       format: "number",   color: METRIC_COLORS.orders },
  { key: "units",      label: "Units",        format: "number",   color: METRIC_COLORS.units },
  { key: "returns",    label: "Returns",      format: "number",   color: METRIC_COLORS.returns },
  { key: "cancelled",  label: "Cancelled",    format: "number",   color: METRIC_COLORS.cancelled },
];

/** Profitability's mood colours (profit-kit.css): net profit mint, sales lilac, costs peach, fees/ads rose. */
const PF_COLORS: Record<MetricKey, string> = {
  gmv: "hsl(229, 65%, 57%)",
  authSales: "hsl(214, 80%, 58%)",
  netProfit: "hsl(162, 52%, 38%)",
  adCost: "hsl(350, 58%, 56%)",
  cogs: "hsl(33, 80%, 52%)",
  estPayout: "hsl(262, 52%, 62%)",
  orders: "hsl(199, 70%, 50%)",
  units: "hsl(173, 58%, 39%)",
  returns: "hsl(20, 78%, 55%)",
  cancelled: "hsl(330, 52%, 58%)",
};
const colorOf = (m: MetricKey) => PF_COLORS[m];
/** Series draw in one after another. */
const drawIn = (i: number) => ({ isAnimationActive: true, animationDuration: 900, animationBegin: i * 140, animationEasing: "ease-out" as const });

export type Frequency = "daily" | "weekly" | "monthly";

const MAX_METRICS = 4;

const FREQUENCY_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

function getValue(s: ProfitabilitySummary, key: MetricKey): number {
  if (key === "cogs") return s.breakdown.cogs;
  return (s as any)[key] ?? 0;
}

interface Props {
  summary: ProfitabilitySummary;
  trendData: TrendDataPoint[];
  /** Compare on: the compared period, drawn dashed behind the current one. */
  previous?: { summary: ProfitabilitySummary; trend: TrendDataPoint[]; range: string };
  selectedMetrics: MetricKey[];
  onSelectedMetricsChange: (next: MetricKey[]) => void;
  frequency: Frequency;
  onFrequencyChange: (f: Frequency) => void;
  formatCurrency: (v: number) => string;
  contextLabel?: string;
}

export function MetricFrequencyChart({
  summary, trendData, previous, selectedMetrics, onSelectedMetricsChange,
  frequency, onFrequencyChange, formatCurrency, contextLabel,
}: Props) {
  const [chartView, setChartView] = useState<"area" | "bar" | "line">("area");

  // Re-bucket the trend points based on frequency.
  // Source data has weekly-ish points. We approximate buckets by group size.
  const groupSize = frequency === "daily" ? 1 : frequency === "weekly" ? 1 : 4;
  const xLabel = frequency === "daily" ? "Day" : frequency === "weekly" ? "Week" : "Month";

  // Synthesize per-metric series by scaling the trend's order distribution
  // against the summary's actual metric total.
  const chartData = useMemo(() => {
    if (!trendData.length) return [];

    // Group trend data into buckets
    const buckets: { label: string; weight: number }[] = [];
    for (let i = 0; i < trendData.length; i += groupSize) {
      const slice = trendData.slice(i, i + groupSize);
      const weight = slice.reduce((sum, p) => sum + (p.orders || 0), 0);
      const label = frequency === "monthly"
        ? `${xLabel} ${buckets.length + 1}`
        : (slice[0]?.week ?? `${xLabel} ${buckets.length + 1}`);
      buckets.push({ label, weight });
    }

    const totalWeight = buckets.reduce((s, b) => s + b.weight, 0) || 1;
    const prevBuckets: number[] = [];
    if (previous) {
      for (let i = 0; i < previous.trend.length; i += groupSize) {
        prevBuckets.push(previous.trend.slice(i, i + groupSize).reduce((sum, p) => sum + (p.orders || 0), 0));
      }
    }
    const prevWeight = prevBuckets.reduce((s, w) => s + w, 0) || 1;

    return buckets.map((b, idx) => {
      const row: Record<string, any> = { label: b.label };
      const share = b.weight / totalWeight;
      selectedMetrics.forEach((m) => {
        const total = getValue(summary, m);
        row[m] = +(total * share).toFixed(2);
        if (previous && idx < prevBuckets.length) row[`prev_${m}`] = +(getValue(previous.summary, m) * (prevBuckets[idx] / prevWeight)).toFixed(2);
      });
      return row;
    });
  }, [trendData, groupSize, frequency, selectedMetrics, summary, xLabel, previous]);

  const formatValue = (key: MetricKey, val: number) => {
    const def = METRIC_DEFS.find((d) => d.key === key);
    if (def?.format === "currency") return formatCurrency(val);
    return val.toLocaleString();
  };

  const nameOf = (k: string) => {
    const prev = k.startsWith("prev_");
    const label = METRIC_DEFS.find((d) => d.key === (prev ? k.slice(5) : k))?.label ?? k;
    return prev && previous ? `${label} · ${previous.range}` : label;
  };
  const currencyAxis = selectedMetrics.every((m) => METRIC_DEFS.find((d) => d.key === m)?.format === "currency");

  const renderChart = (height: number | string) => {
    const common = (
      <>
        <CartesianGrid {...GRID} />
        <XAxis {...AXIS} dataKey="label" minTickGap={16} />
        <YAxis {...VALUE_AXIS} tickFormatter={currencyAxis ? compactCurrency : compactNumber} />
        <Tooltip
          cursor={chartView === "bar" ? CURSOR_BAND : CURSOR_LINE}
          content={<ChartTooltip nameOf={nameOf} valueOf={(k, v) => formatValue((k.startsWith("prev_") ? k.slice(5) : k) as MetricKey, v)} />}
        />
      </>
    );
    const margin = { top: 8, right: 8, left: 0, bottom: 0 };
    return (
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={chartData} margin={margin} barGap={2}>
          {common}
          {selectedMetrics.map((m, i) =>
            chartView === "bar" ? <Bar key={m} dataKey={m} {...barSeries(colorOf(m))} {...drawIn(i)} />
            : chartView === "line" ? <Line key={m} dataKey={m} {...lineSeries(colorOf(m))} {...drawIn(i)} />
            : <Area key={m} dataKey={m} {...areaSeries(colorOf(m), gradientId("mfc", m))} fill={colorOf(m)} fillOpacity={0.12} {...drawIn(i)} />,
          )}
          {previous && selectedMetrics.map((m, i) => (
            <Line
              key={`prev_${m}`}
              dataKey={`prev_${m}`}
              {...lineSeries(colorOf(m))}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              strokeOpacity={0.55}
              activeDot={{ r: 3, strokeWidth: 0, fill: colorOf(m), fillOpacity: 0.6 }}
              {...drawIn(i + selectedMetrics.length)}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    );
  };

  return (
    <ChartCard
      title="How the money moved"
      context={contextLabel}
      height="fill"
      className="pf-rise h-full"
      controls={
        <>
          <BarChip
            multiple
            label="Metrics"
            value={selectedMetrics}
            onChange={(v) => onSelectedMetricsChange(v as MetricKey[])}
            options={METRIC_DEFS.map((d) => ({ value: d.key, label: d.label, color: colorOf(d.key) }))}
            max={MAX_METRICS}
            align="end"
          />
          <BarChip value={frequency} onChange={(v) => onFrequencyChange(v as Frequency)} options={FREQUENCY_OPTIONS} align="end" />
        </>
      }
      chartType={chartView}
      onChartTypeChange={(t) => setChartView(t as typeof chartView)}
      chartTypes={["line", "bar", "area"]}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-x-4">
          <ChartLegend items={selectedMetrics.map((m) => ({ key: m, label: METRIC_DEFS.find((d) => d.key === m)!.label, color: colorOf(m) }))} />
          {previous && (
            <span className="inline-flex items-center gap-1.5 pt-3 text-2xs text-muted-foreground" data-legend-previous>
              <svg width="16" height="2" aria-hidden><line x1="0" y1="1" x2="16" y2="1" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" /></svg>
              {previous.range}
            </span>
          )}
        </div>
      }
    >
      {({ height }) =>
        selectedMetrics.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            Select at least one metric to display the chart.
          </div>
        ) : (
          renderChart(height)
        )
      }
    </ChartCard>
  );
}
