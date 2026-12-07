import { cn } from "@/lib/utils";

/**
 * AanOutlineIcon - a line-icon version of the Aan mascot (the rounded diamond with two eyes), drawn in
 * currentColor so it sits beside lucide icons and takes the button's text colour. Size it with h-/w- classes.
 */
export function AanOutlineIcon({ className, strokeWidth = 1.75 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("h-4 w-4 shrink-0", className)}>
      <rect
        x="5" y="5" width="14" height="14" rx="3.2"
        transform="rotate(45 12 12)"
        stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round"
      />
      <circle cx="9.5" cy="12.4" r="1.25" fill="currentColor" />
      <circle cx="14.5" cy="12.4" r="1.25" fill="currentColor" />
    </svg>
  );
}
