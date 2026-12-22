import { ToneShape, type ToneShapeKind } from "@/components/status/ToneShape";
import { usePatterns } from "@/lib/colourMode";
import { cn } from "@/lib/utils";

export type StatusTone = "positive" | "neutral" | "caution" | "danger" | "info" | "muted";

const DOT: Record<StatusTone, string> = {
  positive: "bg-success",
  neutral: "bg-primary",
  caution: "bg-warning",
  danger: "bg-destructive",
  info: "bg-primary",
  muted: "bg-muted-foreground/50",
};

const SHAPE: Record<StatusTone, [ToneShapeKind, string]> = {
  positive: ["positive", "text-success"],
  neutral: ["primary", "text-primary-text"],
  caution: ["warning", "text-warning"],
  danger: ["danger", "text-destructive"],
  info: ["primary", "text-primary-text"],
  muted: ["faint", "text-muted-foreground"],
};

/** The kit's status mark: a dot and a label, no pill box (dense tables read cleaner without a box per cell). */
export function StatusDot({ tone, label, className }: { tone: StatusTone; label: string; className?: string }) {
  const cues = usePatterns();
  const [shape, ink] = SHAPE[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-foreground", className)}>
      {cues ? <span className={ink}><ToneShape tone={shape} /></span> : <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", DOT[tone])} />}
      {label}
    </span>
  );
}
