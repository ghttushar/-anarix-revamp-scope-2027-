import type { CSSProperties, ReactElement } from "react";
import { Rectangle } from "recharts";
import { usePatterns } from "@/lib/colourMode";

/**
 * Chart cues: a marker shape, dash and bar texture per series, so no series depends on its colour alone. Off by default
 * (Preferences › General › Patterns and markers): then useSeriesCues() hands back undefined and charts draw as usual.
 *
 *   const cue = useSeriesCues();
 *   <Line {...lineSeries(color, cue(i))} />   <Bar {...barSeries(color, cue(i))} />
 *
 * `i` is the series' place in the chart's full list (the same as its legend entry), so switching a series off never
 * changes the others' shapes.
 */
export interface SeriesCue {
  i: number;
  /** Marker only: this chart already uses dashes for "previous period" or "impact". */
  markerOnly?: boolean;
}

export function useSeriesCues(markerOnly = false): (i: number) => SeriesCue | undefined {
  const on = usePatterns();
  return (i) => (on && i >= 0 ? { i, markerOnly } : undefined);
}

const DASHES = [undefined, "9 4", "2 4", "10 3 2 3"];
export const dashOf = (cue?: SeriesCue) => (cue && !cue.markerOnly ? DASHES[cue.i % DASHES.length] : undefined);

/** Circle, square, triangle, diamond, down triangle, cross: drawn around 0,0 with "radius" r. */
const SHAPES: ((r: number) => string)[] = [
  (r) => `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`,
  (r) => `M${-r * 0.9} ${-r * 0.9}H${r * 0.9}V${r * 0.9}H${-r * 0.9}Z`,
  (r) => `M0 ${-r * 1.15}L${r * 1.1} ${r * 0.85}H${-r * 1.1}Z`,
  (r) => `M0 ${-r * 1.25}L${r * 1.25} 0L0 ${r * 1.25}L${-r * 1.25} 0Z`,
  (r) => `M0 ${r * 1.15}L${r * 1.1} ${-r * 0.85}H${-r * 1.1}Z`,
  (r) => `M${-r} ${-r * 0.35}H${-r * 0.35}V${-r}H${r * 0.35}V${-r * 0.35}H${r}V${r * 0.35}H${r * 0.35}V${r}H${-r * 0.35}V${r * 0.35}H${-r}Z`,
];
const shapeOf = (i: number, r: number) => SHAPES[i % SHAPES.length](r);

interface DotProps {
  key?: string;
  cx?: number;
  cy?: number;
  index?: number;
  points?: unknown[];
}

/** A marker on about eight points of the line, staggered per series so two lines' markers don't pile up. */
export function markerDot(color: string, cue: SeriesCue) {
  return ({ key, cx, cy, index = 0, points }: DotProps): ReactElement<SVGElement> => {
    const step = Math.max(1, Math.round((points?.length ?? 0) / 8));
    if (cx == null || cy == null || Number.isNaN(cy) || index % step !== (cue.i * Math.ceil(step / 3)) % step) return <g key={key} />;
    return <path key={key} d={shapeOf(cue.i, 4)} transform={`translate(${cx} ${cy})`} fill={color} stroke="hsl(var(--card))" strokeWidth={1.25} data-cue-marker={cue.i % SHAPES.length} />;
  };
}

/** The bar in its own colour (a <Cell>'s included) with the series' texture over it. */
export function texturedBar(cue: SeriesCue) {
  const n = cue.i % 4;
  return (p: Record<string, unknown>) => (
    <g>
      <Rectangle {...p} />
      {n > 0 && <Rectangle {...p} fill={`url(#cue-texture-${n})`} fillOpacity={0.75} style={{ pointerEvents: "none" }} data-cue-texture={n} />}
    </g>
  );
}

/** The same textures for bars drawn in HTML (share bars, meters). Nothing while cues are off. */
export function textureStyle(cue: SeriesCue | undefined): CSSProperties {
  const ink = "hsl(var(--card) / 0.75)";
  const n = cue ? cue.i % 4 : 0;
  if (n === 1) return { backgroundImage: `repeating-linear-gradient(-45deg, ${ink} 0 1.5px, transparent 1.5px 5px)` };
  if (n === 2) return { backgroundImage: `repeating-linear-gradient(0deg, transparent 0 2px, ${ink} 2px 3.5px)` };
  if (n === 3) return { backgroundImage: `radial-gradient(${ink} 1.2px, transparent 1.5px)`, backgroundSize: "5px 5px" };
  return {};
}

/** What a series looks like in the plot, for legends and tooltips: its line and marker, or its bar texture. */
export function CueSwatch({ color, cue, bar, faded }: { color: string; cue: SeriesCue; bar?: boolean; faded?: boolean }) {
  if (bar) {
    const n = cue.i % 4;
    return (
      <svg aria-hidden width="12" height="12" className="shrink-0" opacity={faded ? 0.4 : 1}>
        <rect width="12" height="12" rx="3" fill={color} />
        {n > 0 && <rect width="12" height="12" rx="3" fill={`url(#cue-texture-${n})`} fillOpacity={0.75} />}
      </svg>
    );
  }
  const dash = dashOf(cue);
  return (
    <svg aria-hidden width="24" height="12" className="shrink-0" opacity={faded ? 0.4 : 1}>
      <path d="M0 6H24" stroke={color} strokeWidth="2" strokeDasharray={dash} />
      <path d={shapeOf(cue.i, 3.8)} transform="translate(12 6)" fill={color} stroke="hsl(var(--card))" strokeWidth="1" />
    </svg>
  );
}
