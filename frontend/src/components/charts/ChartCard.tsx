import { Children, cloneElement, createContext, isValidElement, useContext, useState, type ReactNode } from "react";
import {
  AnxChartArea as AreaChart, AnxChartBar as BarChart3, AnxInfo as Info, AnxChartLine as LineChart, AnxExpand as Maximize2,
  AnxChartScatter as ScatterChart,
} from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { BarChip, BarDensity, BarIconButton, CHART_HEIGHT, CHART_TYPE_ORDER, type ChartHeight } from "@/components/bars";
import { CueSwatch, useSeriesCues } from "@/components/charts/cues";
import { CardSeriesContext } from "@/components/charts/seriesContext";
import { cn } from "@/lib/utils";

/**
 * The chart bar: one header for every visualization (components/bars/README.md).
 *
 *   Title · context ⓘ                                [settings…] [chart type ▾]  ⤢
 *
 * The title on the left; everything else is right-aligned: this chart's settings as chips (metrics,
 * frequency, compare…), then the chart type as a dropdown, then Expand, always last. The legend is centred under the
 * plot. Charts draw with the shared theme in ./theme.tsx.
 */

export type ChartKind = (typeof CHART_TYPE_ORDER)[number];

const CHART_KINDS: Record<ChartKind, { label: string; Icon: typeof LineChart }> = {
  line: { label: "Line", Icon: LineChart },
  bar: { label: "Bar", Icon: BarChart3 },
  area: { label: "Area", Icon: AreaChart },
  scatter: { label: "Scatter", Icon: ScatterChart },
};

/** Kept for charts that style Recharts' default tooltip; new charts use ChartTooltip from ./theme. */
export const chartTooltipStyle: React.CSSProperties = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 8,
  fontSize: 11,
  boxShadow: "0 4px 12px rgba(16,24,40,0.08)",
};

interface ChartBarProps {
  title: string;
  /** Keep the title for screen readers only (the chart sits under a section that already names it). */
  hideTitle?: boolean;
  context?: ReactNode;
  info?: string;
  controls?: ReactNode;
  chartType?: ChartKind;
  onChartTypeChange?: (t: ChartKind) => void;
  chartTypes?: ChartKind[];
  onExpand?: () => void;
  /** The card's one page action (Create schedule), just before Expand. */
  action?: ReactNode;
  className?: string;
}

/** The header row of a chart. ChartCard draws it for you; use it on its own only for a chart outside a card. */
export function ChartBar({ title, hideTitle, context, info, controls, chartType, onChartTypeChange, chartTypes, onExpand, action, className }: ChartBarProps) {
  const kinds = (chartTypes ?? []).slice().sort((a, b) => CHART_TYPE_ORDER.indexOf(a) - CHART_TYPE_ORDER.indexOf(b));
  const Current = chartType ? CHART_KINDS[chartType].Icon : null;
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2", className)} data-chart-bar>
      <div className="flex min-w-0 items-baseline gap-1.5">
        <h3 className={cn("truncate font-heading text-sm font-semibold text-foreground", hideTitle && "sr-only")}>{title}</h3>
        {context && <span className="truncate text-xs text-muted-foreground">{!hideTitle && "· "}{context}</span>}
        {info && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-label="About this chart" className="self-center text-muted-foreground hover:text-foreground">
                <Info className="h-3.5 w-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-[260px] text-xs">{info}</TooltipContent>
          </Tooltip>
        )}
      </div>
      <BarDensity value="default">
        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-1">
          {controls}
          {kinds.length > 1 && chartType && onChartTypeChange && Current && (
            <BarChip
              icon={<Current />}
              value={chartType}
              onChange={(v) => onChartTypeChange(v as ChartKind)}
              options={kinds.map((k) => {
                const { label, Icon } = CHART_KINDS[k];
                return { value: k, label, icon: <Icon /> };
              })}
              align="end"
            />
          )}
          {action}
          {onExpand && <BarIconButton icon={Maximize2} label="Expand" onClick={onExpand} />}
        </div>
      </BarDensity>
    </div>
  );
}

/** Every chart popup (a card's Expand, a product's Trends) is this one size. */
export const CHART_POPUP_CLASS = "flex h-[80vh] w-[92vw] max-w-6xl flex-col gap-3";

export interface LegendItem {
  key: string;
  label: string;
  color: string;
  active?: boolean;
}

/** Which series the legend has switched off in the nearest ChartCard, and how to switch one. */
const SeriesVisibility = createContext<{ hidden: string[]; toggle: (key: string) => void } | null>(null);

/** The series keys switched off in this chart's legend (empty outside a ChartCard). For charts drawn inside their own
 *  component, which the card can't prune for them. */
export function useHiddenSeries(): string[] {
  return useContext(SeriesVisibility)?.hidden ?? [];
}

/** Whether a series' dataKey belongs to a hidden legend key: "gmv", "gmv_previous", "gmv_impact", "brands.gmv". */
function isHiddenKey(dataKey: unknown, hidden: string[]) {
  if (typeof dataKey !== "string") return false;
  return hidden.some((k) => dataKey === k || dataKey.startsWith(`${k}_`) || dataKey.endsWith(`.${k}`));
}

/** Drops the Line / Bar / Area elements of hidden series from a chart's element tree, so the axes rescale to what's left. */
export function pruneHiddenSeries(node: ReactNode, hidden: string[]): ReactNode {
  if (!hidden.length) return node;
  return Children.map(node, (child) => {
    if (!isValidElement(child)) return child;
    const props = child.props as { dataKey?: unknown; children?: ReactNode };
    if (isHiddenKey(props.dataKey, hidden) && props.children === undefined) return null;
    if (props.children === undefined || typeof props.children === "function") return child;
    return cloneElement(child, undefined, pruneHiddenSeries(props.children, hidden));
  });
}

/**
 * The legend: always under the plot, centred. Each series is a radio-style switch: a filled ring while it's drawn, an
 * empty ring once switched off (its data leaves the plot). Without onToggle it switches the series in its ChartCard.
 */
export function ChartLegend({ items, onToggle, className }: { items: LegendItem[]; onToggle?: (key: string) => void; className?: string }) {
  const vis = useContext(SeriesVisibility);
  const card = useContext(CardSeriesContext);
  const cueAt = useSeriesCues(card?.markerOnly);
  if (!items.length) return null;
  const toggle = onToggle ?? vis?.toggle;
  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-3", className)} data-chart-legend>
      {items.map((it, i) => {
        const cue = cueAt(i);
        const on = it.active ?? !(vis?.hidden.includes(it.key) ?? false);
        const Comp = toggle ? "button" : "span";
        return (
          <Comp
            key={it.key}
            {...(toggle ? { type: "button" as const, role: "switch", "aria-checked": on, onClick: () => toggle(it.key), title: on ? `Hide ${it.label}` : `Show ${it.label}` } : {})}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-1 py-0.5 text-2xs transition-colors",
              // Legend names wear the primary text colour (the swatch carries the series colour); a hidden series fades.
              on ? "text-primary-text" : "text-primary-text/45",
              toggle && "hover:bg-hover",
            )}
          >
            {cue ? <CueSwatch color={it.color} cue={cue} bar={card?.bar} faded={!on} /> : <span
              aria-hidden
              className="flex h-3 w-3 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors"
              style={{ borderColor: on ? it.color : "hsl(var(--muted-foreground) / 0.45)" }}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full transition-transform duration-press", on ? "scale-100" : "scale-0")} style={{ background: it.color }} />
            </span>}
            {it.label}
          </Comp>
        );
      })}
    </div>
  );
}

interface ChartCardProps extends Omit<ChartBarProps, "onExpand"> {
  /** Plot height: a preset, a number of px, "fill" (grow with the card, at least 240px) or "auto" (the content decides). */
  height?: ChartHeight | number | "fill" | "auto";
  /** Series under the plot. */
  legend?: LegendItem[];
  onLegendToggle?: (key: string) => void;
  /** The series keys in legend order, when the legend is drawn in `footer` (so markers match in the plot, legend and tooltip). */
  series?: string[];
  /** This chart's dashes already mean something (previous period, impact): tell series apart by marker only. */
  markerOnly?: boolean;
  /** Anything else under the plot (a gradient scale). Replaces `legend` when both are given. */
  footer?: ReactNode;
  /** Renders the plot. `height` is the px height to draw at ("100%" when the plot fills). */
  children: (size: { height: number | "100%"; expanded: boolean; hidden: string[] }) => ReactNode;
  bodyClassName?: string;
  /** A panel that unfolds inside the card, under everything else (the heatmap's schedule form). Not in the Expand popup. */
  panel?: ReactNode;
}

/** A visualization card: the chart bar, the plot, the legend, and an Expand dialog that repeats the same bar. */
export function ChartCard({ height = "md", legend, onLegendToggle, series, markerOnly, footer, children, className, bodyClassName, action, panel, ...bar }: ChartCardProps) {
  const [expanded, setExpanded] = useState(false);
  const px = typeof height === "number" ? height : height === "fill" || height === "auto" ? null : CHART_HEIGHT[height];
  // Series switched off in the legend (unless the page drives the legend itself with onLegendToggle).
  const [hidden, setHidden] = useState<string[]>([]);
  const toggle = (k: string) => setHidden((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]));
  const under = footer ?? (legend ? <ChartLegend items={legend} onToggle={onLegendToggle} /> : null);
  const plot = (size: { height: number | "100%"; expanded: boolean }) => pruneHiddenSeries(children({ ...size, hidden }), hidden);

  const cardSeries = { keys: series ?? (legend ?? []).map((l) => l.key), bar: bar.chartType === "bar", markerOnly };

  return (
    <SeriesVisibility.Provider value={{ hidden, toggle }}>
    <CardSeriesContext.Provider value={cardSeries}>
    <div className={cn("flex min-w-0 flex-col rounded-lg border border-border bg-card p-4", className)} data-chart-card>
      <ChartBar {...bar} action={action} onExpand={() => setExpanded(true)} />
      <div className={cn("mt-3 min-w-0", height === "fill" && "min-h-[240px] flex-1", bodyClassName)} style={px ? { height: px } : undefined}>
        {plot({ height: px ?? "100%", expanded: false })}
      </div>
      {under}
      {panel}

      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent className={CHART_POPUP_CLASS}>
          <DialogTitle className="sr-only">{bar.title}</DialogTitle>
          <DialogDescription className="sr-only">Expanded chart</DialogDescription>
          <ChartBar {...bar} className="pr-8" />
          <div className="min-h-0 flex-1">{expanded && plot({ height: "100%", expanded: true })}</div>
          {under}
        </DialogContent>
      </Dialog>
    </div>
    </CardSeriesContext.Provider>
    </SeriesVisibility.Provider>
  );
}
