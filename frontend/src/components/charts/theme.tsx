import { drawing } from "./drawing";
import type { ReactNode } from "react";
import { VIZ } from "@/lib/constants/metrics";
import { CueSwatch, dashOf, markerDot, texturedBar, type SeriesCue } from "@/components/charts/cues";
import { useSeriesCueOf } from "@/components/charts/seriesContext";

/**
 * One look for every chart in the app (Recharts):
 *  - quiet axes: no axis or tick lines, small muted labels
 *  - horizontal-only dashed grid
 *  - smooth 2px lines without dots (a ringed dot only on hover)
 *  - areas filled with a flat, light wash of the series colour (no gradients)
 *  - series draw in once, gently (900ms ease-out)
 *  - rounded, slim bars
 *  - one tooltip card (ChartTooltip) and a dashed hover guide
 * Spread these into the Recharts components: <XAxis {...AXIS} dataKey="date" />, <Line {...lineSeries(color)} … />.
 */

export const AXIS = {
  tick: { fontSize: 11, fill: "hsl(var(--text-faint, var(--muted-foreground)))" },
  axisLine: false,
  tickLine: false,
  tickMargin: 8,
} as const;

/** The value axis: same look, a little narrower. */
export const VALUE_AXIS = { ...AXIS, width: 48 } as const;

export const GRID = {
  vertical: false,
  stroke: "hsl(var(--border))",
  strokeDasharray: "4 4",
} as const;

/** The hover guide for line and area charts (pass to <Tooltip cursor={…} />). */
export const CURSOR_LINE = { stroke: VIZ.slate, strokeOpacity: 0.45, strokeWidth: 1, strokeDasharray: "4 4" };
/** The hover band for bar charts. */
export const CURSOR_BAND = { fill: VIZ.slate, fillOpacity: 0.07 };

/** Every series draws in the same way. */
const DRAW_IN = { get isAnimationActive() { return drawing.on; }, animationDuration: 900, animationEasing: "ease-out" as const };

/** `cue` (useSeriesCues) adds the series' marker and dash; without it the line is plain. */
export const lineSeries = (color: string, cue?: SeriesCue) => ({
  ...DRAW_IN,
  type: "monotone" as const,
  stroke: color,
  strokeWidth: 2,
  dot: cue ? markerDot(color, cue) : (false as const),
  ...(dashOf(cue) ? { strokeDasharray: dashOf(cue) } : null),
  activeDot: { r: 4, strokeWidth: 2, stroke: "hsl(var(--card))", fill: color },
});

/** Pair with <SeriesGradients> (same id). */
export const areaSeries = (color: string, gradientId: string, cue?: SeriesCue) => ({
  ...lineSeries(color, cue),
  fill: `url(#${gradientId})`,
  fillOpacity: 1,
});

export const barSeries = (color: string, cue?: SeriesCue) => ({
  ...DRAW_IN,
  fill: color,
  ...(cue ? { shape: texturedBar(cue) } : null),
  radius: [4, 4, 0, 0] as [number, number, number, number],
  maxBarSize: 22,
});

/** Soft top-to-bottom fills for area series. Call it inside the chart: <AreaChart>{seriesGradients([...])}…</AreaChart>.
 *  (A plain <defs> element: Recharts drops custom child components, so this is a function, not a component.) */
export function seriesGradients(series: { id: string; color: string; cue?: SeriesCue }[]) {
  return (
    <defs>
      {series.map((s) => s.cue ? (
        // cues on: the wash carries the series' texture, in its own colour
        <pattern key={s.id} id={s.id} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill={s.color} fillOpacity={0.12} />
          {s.cue.i % 4 === 1 && <path d="M-2 2 2 -2M0 8 8 0M6 10 10 6" stroke={s.color} strokeOpacity={0.4} fill="none" />}
          {s.cue.i % 4 === 2 && <path d="M0 4H8" stroke={s.color} strokeOpacity={0.4} fill="none" />}
          {s.cue.i % 4 === 3 && <circle cx="4" cy="4" r="1.2" fill={s.color} fillOpacity={0.5} />}
        </pattern>
      ) : (
        <linearGradient key={s.id} id={s.id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={s.color} stopOpacity={0.12} />
          <stop offset="100%" stopColor={s.color} stopOpacity={0.12} />
        </linearGradient>
      ))}
    </defs>
  );
}

/** A safe gradient id from a series key. */
export const gradientId = (scope: string, key: string) => `grad-${scope}-${key}`.replace(/[^a-zA-Z0-9_-]/g, "_");

const compactFmt = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
/** 1.2k, 34k, 1.5M — for value axes. */
export const compactNumber = (v: number) => compactFmt.format(v);
/** $1.2k, $34k — for currency value axes. */
export const compactCurrency = (v: number) => `${v < 0 ? "-" : ""}$${compactFmt.format(Math.abs(v))}`;

interface TooltipEntry {
  dataKey?: string | number;
  name?: string | number;
  value?: number | string;
  color?: string;
  stroke?: string;
  fill?: string;
  payload?: Record<string, unknown>;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: ReactNode;
  /** The series' display name from its key (dataKey or name). */
  nameOf?: (key: string) => string;
  /** The series' display value. */
  valueOf?: (key: string, value: number) => ReactNode;
  /** The header (the x value), e.g. a formatted date. */
  labelOf?: (label: ReactNode) => ReactNode;
  /** A footer line under the rows. */
  footer?: ReactNode;
}

/** The one tooltip card. Pass as <Tooltip content={<ChartTooltip nameOf={…} valueOf={…} />} />. */
export function ChartTooltip({ active, payload, label, nameOf, valueOf, labelOf, footer }: ChartTooltipProps) {
  const cueOf = useSeriesCueOf();
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[160px] rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="mb-1.5 text-2xs font-medium text-muted-foreground">{labelOf ? labelOf(label) : label}</p>
      <div className="space-y-1">
        {payload.map((p, i) => {
          const key = String(p.dataKey ?? p.name ?? i);
          const color = (typeof p.color === "string" && !p.color.startsWith("url(") ? p.color : undefined) ?? p.stroke ?? p.fill;
          const cue = cueOf(key);
          return (
            <div key={key + i} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                {cue && color ? <CueSwatch color={color} cue={cue.cue} bar={cue.bar} /> : <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />}
                {nameOf ? nameOf(String(p.name ?? key)) : String(p.name ?? key)}
              </span>
              <span className="font-medium tabular-nums text-foreground">
                {valueOf && typeof p.value === "number" ? valueOf(key, p.value) : String(p.value ?? "—")}
              </span>
            </div>
          );
        })}
      </div>
      {footer && <div className="mt-1.5 border-t border-border pt-1.5">{footer}</div>}
    </div>
  );
}
