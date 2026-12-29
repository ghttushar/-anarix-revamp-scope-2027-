import { Loader2, Check, ChevronDown } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useCurrency } from "@/contexts/CurrencyContext";
import { FLAG_LABEL, FLAG_TIP, METHOD_LABEL } from "@/lib/cogs";
import { cogsSkus } from "@/data/mockCogs";
import type { CogsFlag, CogsMethod } from "@/types/cogs";
import type { RecalcState } from "./CogsStore";
import { cn } from "@/lib/utils";

export const skuOf = (sku: string) => cogsSkus.find((s) => s.sku === sku);

/** Money per unit: two decimals, more only when the seller entered more (up to 6). */
export function useUnitMoney() {
  const { formatCurrency } = useCurrency();
  return (n: number) => {
    const decimals = Math.min(6, Math.max(2, (String(n).split(".")[1] ?? "").length));
    return formatCurrency(n, { minimumFractionDigits: 2, maximumFractionDigits: decimals });
  };
}

const METHOD_TONE: Record<CogsMethod, string> = {
  PERIOD: "bg-primary/10 text-primary-text",
  FIFO: "bg-success-tint text-foreground",
};
export function MethodChip({ method, className }: { method: CogsMethod; className?: string }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-md px-1.5 py-0.5 text-2xs font-medium", METHOD_TONE[method], className)}>{METHOD_LABEL[method]}</span>;
}

const FLAG_TONE: Record<CogsFlag, string> = {
  NO_COST: "bg-destructive-tint text-destructive-text",
  OVERSOLD: "bg-warning-tint text-foreground",
  UNMATCHED_RETURN: "bg-muted text-foreground",
};
/** A flag as a calm tag, with its meaning on hover. */
export function FlagTag({ flag, count }: { flag: CogsFlag; count?: number }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className={cn("inline-flex cursor-help items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-2xs font-medium outline-none", FLAG_TONE[flag])}>
          {FLAG_LABEL[flag]}{count != null && count > 1 && <span className="tabular-nums opacity-70">· {count}</span>}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-[240px] text-xs">{FLAG_TIP[flag]}</TooltipContent>
    </Tooltip>
  );
}

/** A save's background recalculation: a spinner while it runs, a tick for a while once it lands. */
export function RecalcMark({ state, className }: { state: RecalcState; className?: string }) {
  if (!state) return null;
  return state === "recalculating" ? (
    <span className={cn("inline-flex items-center gap-1 text-2xs text-primary-text", className)} role="status">
      <Loader2 className="h-3 w-3 animate-spin" aria-hidden />Recalculating
    </span>
  ) : (
    <span className={cn("inline-flex items-center gap-1 text-2xs text-success", className)} role="status">
      <Check className="h-3 w-3" aria-hidden />Updated
    </span>
  );
}

/**
 * A SKU's cost as one chip, like a targeting match type and its bid: the method on the left (read only, it's changed
 * inside the editor), the cost on the right. With onClick it's the button that unfolds the cost editor under the row.
 */
export function CostMethodChip({ method, value, open, onClick, label, alert }: {
  method: CogsMethod; value: string; open?: boolean; onClick?: () => void; label?: string;
  /** Needs attention: the whole chip (method and value) turns red instead of a separate dot. */
  alert?: string;
}) {
  // Fixed-width method part and a minimum value width, so every chip in a column lines up whatever the method.
  const box = cn(
    "ml-auto inline-flex h-7 items-stretch overflow-hidden rounded-md border text-xs tabular-nums transition-colors",
    alert
      ? cn("border-destructive/50", onClick && "hover:border-destructive", open && "ring-2 ring-destructive/15")
      : open ? "border-primary/60 ring-2 ring-primary/10" : onClick ? "border-primary/40 hover:border-primary/60" : "border-border",
  );
  const inner = (
    <>
      <span className={cn("flex w-[58px] shrink-0 items-center justify-center text-2xs font-semibold uppercase tracking-wide", alert ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary-text")}>{METHOD_LABEL[method]}</span>
      <span className={cn("flex w-[112px] shrink-0 items-center justify-end gap-1 whitespace-nowrap border-l bg-surface px-2", alert ? "border-destructive/40 text-destructive" : cn("text-foreground", onClick ? "border-primary/30" : "border-border"))}>
        {value}
        {onClick && <ChevronDown aria-hidden className={cn("h-3.5 w-3.5 transition-transform duration-turn", alert ? "text-destructive/70" : "text-muted-foreground", open && "rotate-180")} />}
      </span>
    </>
  );
  const chip = !onClick ? (
    <span className={box} tabIndex={alert ? 0 : undefined} aria-label={alert ? `${value}. Needs attention: ${alert}` : undefined}>{inner}</span>
  ) : (
    <button type="button" aria-expanded={open} aria-label={alert ? `${label}. Needs attention: ${alert}` : label} onClick={(e) => { e.stopPropagation(); onClick(); }} className={cn(box, "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}>
      {inner}
    </button>
  );
  if (!alert) return chip;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{chip}</TooltipTrigger>
      <TooltipContent className="text-xs">Needs attention: {alert}</TooltipContent>
    </Tooltip>
  );
}
