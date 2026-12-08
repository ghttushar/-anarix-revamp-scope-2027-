import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * A chart-shaped sketch used by the data veil.
 *  - loading: a line that keeps drawing itself across faint dotted gridlines, with a soft area under it.
 *  - empty:   the same shape, dashed and still, as a preview of what will live here.
 */
const PTS = [62, 54, 58, 44, 49, 36, 41, 30, 35, 24, 29, 18];

export function GhostChart({ variant, className }: { variant: "loading" | "empty"; className?: string }) {
  const id = useId().replace(/:/g, "");
  const step = 100 / (PTS.length - 1);
  const line = PTS.map((y, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(2)} ${y}`).join(" ");
  const area = `${line} L100 80 L0 80 Z`;
  const loading = variant === "loading";
  return (
    <svg viewBox="0 0 100 80" preserveAspectRatio="none" className={cn("absolute inset-0 h-full w-full", className)} aria-hidden>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={loading ? 0.16 : 0.07} />
          <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[20, 40, 60].map((y) => (
        <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="hsl(var(--foreground))" strokeOpacity="0.07" strokeDasharray="0.6 1.6" vectorEffect="non-scaling-stroke" />
      ))}
      <path d={area} fill={`url(#g${id})`} className={loading ? "st-area" : undefined} />
      <path
        d={line}
        fill="none"
        stroke="hsl(var(--primary))"
        strokeOpacity={loading ? 0.75 : 0.35}
        strokeWidth={loading ? 2 : 1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        pathLength={1}
        strokeDasharray={loading ? "1 1" : "0.012 0.012"}
        className={loading ? "st-draw" : undefined}
      />
    </svg>
  );
}
