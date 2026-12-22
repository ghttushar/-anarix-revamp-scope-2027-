import { useState } from "react";
import { Area, Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useSeriesCues } from "@/components/charts/cues";
import { ChartCard, type ChartKind } from "@/components/charts/ChartCard";
import {
  AXIS, CURSOR_BAND, CURSOR_LINE, ChartTooltip, GRID, VALUE_AXIS, areaSeries, barSeries, compactCurrency, gradientId, lineSeries, seriesGradients,
} from "@/components/charts/theme";
import { useCurrency } from "@/contexts/CurrencyContext";
import { fmtDate, type DailyRow } from "@/lib/cogs";
import { VIZ } from "@/lib/constants/metrics";

/*
  Profitability › COGS: the trend chart under the KPI strip (metrics, frequency and chart type in its chart bar).
  The smaller COGS views (by product, cost mix, inventory age) are Glance nuggets: CogsViews.tsx.
*/

// ── Trend ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type TrendKey = "cogs" | "shrinkage" | "returns" | "net";
export const TREND_SERIES: { key: TrendKey; label: string; color: string }[] = [
  { key: "net", label: "Net COGS", color: VIZ.violet },
  { key: "cogs", label: "COGS", color: VIZ.orange },
  { key: "returns", label: "Returns credited", color: VIZ.teal },
  { key: "shrinkage", label: "Shrinkage", color: VIZ.magenta },
];
const seriesOf = (k: TrendKey) => TREND_SERIES.find((s) => s.key === k)!;

type Freq = "day" | "week" | "month";

/** Monday of the date's week (yyyy-mm-dd, no timezone drift). */
function weekOf(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
  return dt.toISOString().slice(0, 10);
}

function bucket(rows: DailyRow[], freq: Freq) {
  if (freq === "day") return rows.map((r) => ({ ...r, label: fmtDate(r.date, false) }));
  const by = new Map<string, DailyRow & { label: string }>();
  for (const r of rows) {
    const key = freq === "week" ? weekOf(r.date) : r.date.slice(0, 7);
    const label = freq === "week" ? `Wk of ${fmtDate(key, false)}` : fmtDate(`${key}-01`, true).replace(/ 1,/, "");
    const b = by.get(key) ?? { date: key, label, cogs: 0, returns: 0, shrinkage: 0, net: 0, hasEvents: false };
    b.cogs += r.cogs; b.returns += r.returns; b.shrinkage += r.shrinkage; b.net += r.net; b.hasEvents ||= r.hasEvents;
    by.set(key, b);
  }
  return [...by.values()];
}

export function CogsTrendChart({ rows, context, className }: { rows: DailyRow[]; context: string; className?: string }) {
  const { formatCurrency } = useCurrency();
  // Every series shows; long ranges group by week so the bars stay readable (no Metrics / Frequency chips).
  const metrics: TrendKey[] = ["net", "cogs", "returns", "shrinkage"];
  const freq: Freq = rows.length > 120 ? "week" : "day";
  const [kind, setKind] = useState<ChartKind>("bar");
  // Returns credit cost back: below zero in the bar view, so the bars stack into Net.
  const data = bucket(rows, freq).map((r) => ({ ...r, returnsNeg: -r.returns }));
  const shown = TREND_SERIES.filter((s) => metrics.includes(s.key));
  const scope = "cogs-trend";
  const cueAt = useSeriesCues();
  const cueOf = (k: TrendKey) => cueAt(shown.findIndex((s) => s.key === k));

  return (
    <ChartCard
      title="COGS over time"
      context={context}
      info="Net COGS = COGS − returns credited + shrinkage. Days without a sale or return are 0."
      className={className}
      height={260}
      chartType={kind}
      chartTypes={["bar", "line", "area"]}
      onChartTypeChange={setKind}
      legend={shown.map((s) => ({ key: s.key === "returns" && kind === "bar" ? "returnsNeg" : s.key, label: s.label, color: s.color }))}
    >
      {({ height }) => (
        <ResponsiveContainer width="100%" height={height}>
          <ComposedChart data={data} stackOffset="sign" margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            {kind === "area" && seriesGradients(shown.map((s) => ({ id: gradientId(scope, s.key), color: s.color, cue: cueOf(s.key) })))}
            <CartesianGrid {...GRID} />
            <XAxis {...AXIS} dataKey="label" minTickGap={24} />
            <YAxis {...VALUE_AXIS} tickFormatter={compactCurrency} />
            <Tooltip
              cursor={kind === "bar" ? CURSOR_BAND : CURSOR_LINE}
              content={
                <ChartTooltip
                  nameOf={(k: string) => seriesOf((k === "returnsNeg" ? "returns" : k) as TrendKey)?.label ?? k}
                  valueOf={(_k: string, v: number) => formatCurrency(Math.abs(v))}
                />
              }
            />
            {kind === "bar" ? (
              <>
                {metrics.includes("cogs") && <Bar dataKey="cogs" stackId="c" {...barSeries(seriesOf("cogs").color, cueOf("cogs"))} />}
                {metrics.includes("shrinkage") && <Bar dataKey="shrinkage" stackId="c" {...barSeries(seriesOf("shrinkage").color, cueOf("shrinkage"))} />}
                {metrics.includes("returns") && <Bar dataKey="returnsNeg" stackId="c" {...barSeries(seriesOf("returns").color, cueOf("returns"))} />}
                {metrics.includes("net") && <Line dataKey="net" {...lineSeries(seriesOf("net").color, cueOf("net"))} />}
              </>
            ) : kind === "area" ? (
              shown.map((s) => <Area key={s.key} dataKey={s.key} {...areaSeries(s.color, gradientId(scope, s.key), cueOf(s.key))} />)
            ) : (
              shown.map((s) => <Line key={s.key} dataKey={s.key} {...lineSeries(s.color, cueOf(s.key))} />)
            )}
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
