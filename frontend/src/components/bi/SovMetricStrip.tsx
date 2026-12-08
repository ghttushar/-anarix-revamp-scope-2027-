import { Info } from "lucide-react";
import { ChangeChip } from "@/components/profitability/ChangeChip";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { BrandMetrics } from "@/data/mockBI";

const pct = (v: number) => `${v.toFixed(1)}%`;
const count = (v: number) => v.toLocaleString();

function Label({ children, tip }: { children: string; tip: string }) {
  return (
    <span className="flex items-center gap-1 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
      {children}
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label={`About ${children}`} className="text-muted-foreground/70 hover:text-foreground">
            <Info className="h-3 w-3" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-60 text-xs">{tip}</TooltipContent>
      </Tooltip>
    </span>
  );
}

/**
 * A brand's share-of-voice figures for the chosen keyword (the old "brand metrics" row): the brand and its total share,
 * then organic, sponsored and total SOV and its unique product count, each against the previous period.
 */
export function SovMetricStrip({ metrics, vs, brandCaption = "Your brand" }: { metrics: BrandMetrics; vs: string; brandCaption?: string }) {
  const cells = [
    { key: "organicSov", label: "Organic SOV", tip: "Share of the organic results on the search page that show this brand.", m: metrics.organicSov, fmt: pct },
    { key: "sponsoredSov", label: "Sponsored SOV", tip: "Share of the sponsored placements on the search page that show this brand.", m: metrics.sponsoredSov, fmt: pct },
    { key: "totalSov", label: "Total SOV", tip: "Organic and sponsored share together.", m: metrics.totalSov, fmt: pct },
    { key: "productCount", label: "Products", tip: "Unique products of this brand seen on the search page.", m: metrics.productCount, fmt: count },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5" data-sov-metrics>
      <div className="flex min-w-0 flex-col justify-between gap-1.5 rounded-lg border border-border bg-card px-4 py-3">
        <span className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">{brandCaption}</span>
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-xl font-semibold text-foreground" title={metrics.brand}>{metrics.brand}</span>
          <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{pct(metrics.totalSov.current)}</span>
        </div>
      </div>
      {cells.map((c) => (
        <div key={c.key} className="flex min-w-0 flex-col justify-between gap-1.5 rounded-lg border border-border bg-card px-4 py-3">
          <Label tip={c.tip}>{c.label}</Label>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-semibold tabular-nums text-foreground">{c.fmt(c.m.current)}</span>
            <ChangeChip metric={c.key} current={c.m.current} previous={c.m.previous} format={c.fmt} vs={vs} size="xs" />
          </div>
        </div>
      ))}
    </div>
  );
}
