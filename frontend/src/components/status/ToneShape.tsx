import { cn } from "@/lib/utils";
import { usePatterns } from "@/lib/colourMode";

export type ToneShapeKind = "positive" | "neutral" | "warning" | "danger" | "primary" | "faint";

/** 10×10 shapes in the text colour: check, pause, triangle, cross, clock, dash. */
const SHAPE: Record<ToneShapeKind, JSX.Element> = {
  positive: <path d="M1.5 5.4 4 7.9 8.6 2.4" />,
  neutral: <path d="M3.3 1.8V8.2M6.7 1.8V8.2" />,
  warning: <path d="M5 1.2 9.2 8.7H.8ZM5 4.2V6.1" strokeWidth={1.4} />,
  danger: <path d="M2 2 8 8M8 2 2 8" />,
  primary: <path d="M5 .9A4.1 4.1 0 1 0 5 9.1 4.1 4.1 0 1 0 5 .9ZM5 2.8V5.2L6.6 6.2" strokeWidth={1.3} />,
  faint: <path d="M2 5H8" />,
};

/**
 * The mark in front of a status label: the app's 6px dot, or a shape per status while "Patterns and markers" is on
 * (Preferences › General), so a status can be spotted without its colour. `className` styles the dot only.
 */
export function ToneShape({ tone, className }: { tone: ToneShapeKind; className?: string }) {
  const cues = usePatterns();
  if (!cues) return <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full bg-current", className)} />;
  return (
    <svg aria-hidden viewBox="0 0 10 10" className="h-2.5 w-2.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" data-tone-shape={tone}>
      {SHAPE[tone]}
    </svg>
  );
}
