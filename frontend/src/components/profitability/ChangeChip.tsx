import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { changeOf, POLARITY } from "@/lib/profitability/periods";
import { cn } from "@/lib/utils";

/**
 * How a figure moved against the compared period. Green or red follows what is good for that metric (costs and returns
 * going down are green). Hover shows the compared value and dates.
 */
export function ChangeChip({
  metric, current, previous, format, vs, size = "sm", variant = "pill", className,
}: {
  /** pill: plain coloured text (no pill behind it any more). ticker: a tiny coloured "+5.3%" raised after a figure, like a stock ticker; it
   *  takes no line height, so a card never grows when compare turns on. */
  variant?: "pill" | "ticker";
  metric: string;
  current: number;
  previous: number;
  format: (v: number) => string;
  /** The compared dates, e.g. "Nov 1 – 6". */
  vs: string;
  size?: "xs" | "sm";
  className?: string;
}) {
  const c = changeOf(current, previous, POLARITY[metric] ?? 1);
  const Icon = c.direction === "up" ? ArrowUpRight : c.direction === "down" ? ArrowDownRight : Minus;
  const tip = (
    <TooltipContent side="bottom" className="text-xs">
      <span className="text-muted-foreground">Was </span>
      <span className="font-semibold tabular-nums">{format(previous)}</span>
      <span className="text-muted-foreground"> · {vs}</span>
    </TooltipContent>
  );
  if (variant === "ticker") {
    const sign = !c.text.endsWith("%") ? "" : c.direction === "up" ? "+" : c.direction === "down" ? "−" : "±";
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <sup
            data-change={c.tone}
            className={cn(
              "relative -top-[0.6em] ml-0.5 cursor-default whitespace-nowrap align-baseline text-[11.5px] font-semibold leading-[0] tabular-nums",
              c.tone === "good" && "text-success",
              c.tone === "bad" && "text-destructive",
              c.tone === "neutral" && "text-muted-foreground",
              className,
            )}
          >
            {sign}{c.text}
          </sup>
        </TooltipTrigger>
        {tip}
      </Tooltip>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          data-change={c.tone}
          className={cn(
            "inline-flex cursor-default items-center gap-0.5 whitespace-nowrap font-semibold tabular-nums",
            size === "xs" ? "text-[12px] leading-4" : "text-xs",
            c.tone === "good" && "text-success",
            c.tone === "bad" && "text-destructive",
            c.tone === "neutral" && "text-muted-foreground",
            className,
          )}
        >
          {/* xs: a signed number ("+6.4%") instead of an arrow, so it fits beside a label. */}
          {size === "xs" ? (
            <>{c.text.endsWith("%") ? (c.direction === "up" ? "+" : c.direction === "down" ? "−" : "±") : ""}{c.text}</>
          ) : (
            <>
              <Icon className="h-3 w-3" aria-hidden />
              {c.text}
            </>
          )}
        </span>
      </TooltipTrigger>
      {tip}
    </Tooltip>
  );
}
