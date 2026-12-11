import { cn } from "@/lib/utils";

interface DeltaBadgeProps {
  value: number; // percentage change
  className?: string;
}

/**
 * A period change: plain coloured text (gain / risk), no chip, sitting quietly under the value it describes.
 * Same size and form as the Profitability dashboard's KPI changes (ChangeChip xs plain): 12px semibold, a signed
 * number ("+6.4%", "−2.1%") and no arrow, so every delta in the app reads the same.
 */
export function DeltaBadge({ value, className }: DeltaBadgeProps) {
  if (value === 0) return null;

  const isPositive = value > 0;

  return (
    <span
      className={cn(
        "mt-0.5 inline-flex items-center whitespace-nowrap text-[12px] font-semibold leading-4 tabular-nums",
        isPositive ? "text-success" : "text-destructive",
        className
      )}
    >
      {isPositive ? "+" : "−"}
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}
