import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { dashOf, useSeriesCues } from "@/components/charts/cues";
import { AXIS, CURSOR_BAND, CURSOR_LINE, ChartTooltip, GRID, VALUE_AXIS, barSeries, lineSeries } from "@/components/charts/theme";
import type { SeriesPoint } from "@/data/mockBI";

export interface SovSeries {
  key: string;
  label: string;
  color: string;
  /** Dashed line (a compared brand's parts). */
  dashed?: boolean;
}

/**
 * The plot inside a BI ChartCard: lines (SOV or rank over time) or bars (stacked SOV, appearance). Draws with the shared
 * chart theme; the card's legend switches series off.
 */
export function SovSeriesChart({
  data, series, kind = "line", height, format, reversed = false, stacked = false,
}: {
  data: SeriesPoint[];
  series: SovSeries[];
  kind?: "line" | "bar";
  height: number | "100%";
  format: (v: number) => string;
  /** Rank charts: 1 at the top. */
  reversed?: boolean;
  stacked?: boolean;
}) {
  const cueAt = useSeriesCues(series.some((s) => s.dashed));
  const nameOf = (k: string) => series.find((s) => s.key === k)?.label ?? k;
  const axes = (
    <>
      <CartesianGrid {...GRID} />
      <XAxis {...AXIS} dataKey="label" minTickGap={16} />
      <YAxis {...VALUE_AXIS} reversed={reversed} allowDecimals={!reversed} domain={reversed ? [1, "auto"] : [0, "auto"]} tickFormatter={(v) => format(Number(v))} />
    </>
  );
  const tip = <Tooltip cursor={kind === "bar" ? CURSOR_BAND : CURSOR_LINE} content={<ChartTooltip nameOf={nameOf} valueOf={(_, v) => format(v)} />} />;

  return (
    <ResponsiveContainer width="100%" height={height}>
      {kind === "bar" ? (
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          {axes}
          {tip}
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              {...barSeries(s.color, cueAt(i))}
              stackId={stacked ? "sov" : undefined}
              radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
            />
          ))}
        </BarChart>
      ) : (
        <LineChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          {axes}
          {tip}
          {series.map((s, i) => (
            <Line key={s.key} dataKey={s.key} name={s.label} {...lineSeries(s.color, cueAt(i))} strokeDasharray={s.dashed ? "5 4" : dashOf(cueAt(i))} connectNulls />
          ))}
        </LineChart>
      )}
    </ResponsiveContainer>
  );
}
