import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { HourlyDataPoint, MetricType } from "@/types/dayparting";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ChartCard } from "@/components/charts/ChartCard";

const METRIC_LABEL: Record<string, string> = { spend: "Spend", revenue: "Revenue", roas: "ROAS", acos: "ACOS", orders: "Orders", ctr: "CTR", units: "Units", clicks: "Clicks", cvr: "CVR", impressions: "Impressions" };

interface HourlyHeatmapProps {
  data: HourlyDataPoint[];
  metric: MetricType;
  onCellClick?: (hour: number, dayOfWeek: number) => void;
  /** "day-hour" cells to outline: the hours the open schedule form covers. */
  selectedCells?: Set<string>;
  /** The card's action (Create schedule) and what it unfolds inside the card. */
  action?: ReactNode;
  panel?: ReactNode;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const formatValue = (value: number, metric: MetricType): string => {
  switch (metric) {
    case "spend":
    case "revenue":
      return `$${value.toFixed(0)}`;
    case "roas":
      return `${value.toFixed(1)}x`;
    case "acos":
    case "ctr":
    case "cvr":
      return `${value.toFixed(0)}%`;
    case "orders":
    case "units":
    case "impressions":
    case "clicks":
      return value.toFixed(0);
    default:
      return value.toFixed(1);
  }
};

const formatCellValue = (value: number, metric: MetricType): string => {
  switch (metric) {
    case "spend":
    case "revenue":
      return value >= 1000 ? `${(value / 1000).toFixed(0)}k` : `${value.toFixed(0)}`;
    case "roas":
      return value.toFixed(1);
    case "acos":
    case "ctr":
    case "cvr":
      return `${value.toFixed(0)}`;
    case "orders":
    case "units":
    case "impressions":
    case "clicks":
      return value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value.toFixed(0);
    default:
      return value.toFixed(0);
  }
};

const getMetricValue = (point: HourlyDataPoint, metric: MetricType): number => {
  return point[metric] as number;
};

/**
 * One outline around each block of covered hours: every covered cell draws only the sides that face an uncovered one,
 * half a gap outside itself, so neighbours' lines meet.
 */
function coverEdge(cells: Set<string>, day: number, hour: number): CSSProperties {
  const has = (d: number, h: number) => cells.has(`${d}-${h}`);
  const [t, r, b, l] = [!has(day - 1, hour), !has(day, hour + 1), !has(day + 1, hour), !has(day, hour - 1)];
  const side = (on: boolean) => (on ? "2px" : "0");
  const corner = (on: boolean) => (on ? "6px" : "0");
  return {
    inset: "-0.125rem",
    borderWidth: [t, r, b, l].map(side).join(" "),
    borderRadius: [t && l, t && r, b && r, b && l].map(corner).join(" "),
  };
}

export function HourlyHeatmap({ data, metric, onCellClick, selectedCells, action, panel }: HourlyHeatmapProps) {
  const grid: Record<string, HourlyDataPoint> = {};
  data.forEach((point) => {
    const key = `${point.dayOfWeek}-${point.hour}`;
    if (!grid[key]) {
      grid[key] = point;
    } else {
      const existing = grid[key];
      grid[key] = {
        ...existing,
        spend: (existing.spend + point.spend) / 2,
        revenue: (existing.revenue + point.revenue) / 2,
        orders: Math.round((existing.orders + point.orders) / 2),
        units: Math.round((existing.units + point.units) / 2),
        roas: (existing.roas + point.roas) / 2,
        acos: (existing.acos + point.acos) / 2,
        ctr: (existing.ctr + point.ctr) / 2,
        cvr: (existing.cvr + point.cvr) / 2,
      };
    }
  });

  const values = Object.values(grid).map((p) => getMetricValue(p, metric));
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const range = maxValue - minValue || 1;

  const getIntensity = (value: number): number => {
    return (value - minValue) / range;
  };

  const getColor = (intensity: number, isGoodHigher: boolean): string => {
    const effectiveIntensity = isGoodHigher ? intensity : 1 - intensity;
    if (effectiveIntensity < 0.2) return "bg-primary/[0.08]";
    if (effectiveIntensity < 0.4) return "bg-primary/15";
    if (effectiveIntensity < 0.6) return "bg-primary/30";
    if (effectiveIntensity < 0.8) return "heat-mid bg-primary/50";
    return "heat-top bg-primary/70";
  };

  const getTextColor = (intensity: number, isGoodHigher: boolean): string => {
    const effectiveIntensity = isGoodHigher ? intensity : 1 - intensity;
    return effectiveIntensity >= 0.6 ? "text-primary-foreground" : "text-foreground";
  };

  const isHigherBetter = ["revenue", "roas", "orders", "units", "clicks", "ctr", "cvr"].includes(metric);

  // Compute daily totals (sum per day across all hours)
  const dayTotals: Record<number, number> = {};
  DAYS.forEach((_, dayIndex) => {
    let total = 0;
    HOURS.forEach((hour) => {
      const point = grid[`${dayIndex}-${hour}`];
      if (point) total += getMetricValue(point, metric);
    });
    dayTotals[dayIndex] = total;
  });

  // Compute hourly totals (sum per hour across all days)
  const hourTotals: Record<number, number> = {};
  HOURS.forEach((hour) => {
    let total = 0;
    DAYS.forEach((_, dayIndex) => {
      const point = grid[`${dayIndex}-${hour}`];
      if (point) total += getMetricValue(point, metric);
    });
    hourTotals[hour] = total;
  });

  return (
    <ChartCard
      title="Hourly heatmap"
      context={METRIC_LABEL[metric] ?? metric}
      height="auto"
      action={action}
      panel={panel}
      footer={
            <div className="flex items-center justify-center gap-2 pt-3">
              <span className="text-xs text-muted-foreground">
                {isHigherBetter ? "Low" : "High"}
              </span>
              <div className="flex rounded overflow-hidden">
                <div className="h-4 w-8 bg-primary/[0.08]" />
                <div className="h-4 w-8 bg-primary/15" />
                <div className="h-4 w-8 bg-primary/30" />
                <div className="h-4 w-8 bg-primary/50" />
                <div className="h-4 w-8 bg-primary/70" />
              </div>
              <span className="text-xs text-muted-foreground">
                {isHigherBetter ? "High" : "Low"}
              </span>
              {!!selectedCells?.size && (
                <span className="ml-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span aria-hidden className="h-4 w-4 rounded border-2 border-primary" />
                  In this schedule
                </span>
              )}
            </div>
      }
    >
      {() => (
    <div className="overflow-x-auto">
      <div className="min-w-[850px]">
        {/* Header row with hours + Daily Total */}
        <div className="grid grid-cols-[60px_repeat(24,1fr)_60px] gap-1 mb-1">
          <div className="text-xs font-medium text-muted-foreground"></div>
          {HOURS.map((hour) => (
            <div key={hour} className="text-2xs font-medium text-muted-foreground text-center py-1">
              {hour.toString().padStart(2, "0")}
            </div>
          ))}
          <div className="text-2xs font-medium text-muted-foreground text-center py-1">Total</div>
        </div>

        {/* Data rows */}
        {DAYS.map((day, dayIndex) => (
          <div key={day} className="grid grid-cols-[60px_repeat(24,1fr)_60px] gap-1 mb-1">
            <div className="text-xs font-medium text-muted-foreground flex items-center">
              {day}
            </div>
            {HOURS.map((hour) => {
              const key = `${dayIndex}-${hour}`;
              const point = grid[key];
              const value = point ? getMetricValue(point, metric) : 0;
              const intensity = point ? getIntensity(value) : 0;
              const isSelected = selectedCells?.has(key);

              return (
                <Tooltip key={key}>
                  <TooltipTrigger asChild>
                    <button
                      className={cn(
                        "relative h-8 rounded transition-all duration-press flex items-center justify-center",
                        point ? getColor(intensity, isHigherBetter) : "bg-muted/30",
                        onCellClick ? "cursor-pointer hover:opacity-80" : "cursor-default"
                      )}
                      onClick={() => onCellClick?.(hour, dayIndex)}
                    >
                      {isSelected && <span aria-hidden className="pointer-events-none absolute border-primary" style={coverEdge(selectedCells!, dayIndex, hour)} />}
                      {point && (
                        <span className={cn(
                          "text-2xs font-medium leading-none select-none",
                          getTextColor(intensity, isHigherBetter)
                        )}>
                          {formatCellValue(value, metric)}
                        </span>
                      )}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    <div className="font-medium">{day} {hour.toString().padStart(2, "0")}:00</div>
                    {point ? (
                      <div className="text-muted-foreground">
                        {metric}: {formatValue(value, metric)}
                      </div>
                    ) : (
                      <div className="text-muted-foreground">No activity recorded this hour</div>
                    )}
                    {onCellClick && <div className="text-muted-foreground mt-0.5">Click to select</div>}
                  </TooltipContent>
                </Tooltip>
              );
            })}
            {/* Daily Total */}
            <div className="h-8 rounded bg-muted/70 flex items-center justify-center">
              <span className="text-2xs font-semibold text-foreground">{formatCellValue(dayTotals[dayIndex], metric)}</span>
            </div>
          </div>
        ))}

        {/* Hourly Total Row */}
        <div className="grid grid-cols-[60px_repeat(24,1fr)_60px] gap-1 mt-1">
          <div className="text-xs font-medium text-muted-foreground flex items-center">Total</div>
          {HOURS.map((hour) => (
            <div key={hour} className="h-8 rounded bg-muted/70 flex items-center justify-center">
              <span className="text-2xs font-semibold text-foreground">{formatCellValue(hourTotals[hour], metric)}</span>
            </div>
          ))}
          <div className="h-8 rounded bg-muted flex items-center justify-center">
            <span className="text-2xs font-bold text-foreground">
              {formatCellValue(Object.values(hourTotals).reduce((a, b) => a + b, 0), metric)}
            </span>
          </div>
        </div>

      </div>
    </div>
      )}
    </ChartCard>
  );
}
