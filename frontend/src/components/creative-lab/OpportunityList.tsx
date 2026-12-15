import { Loader2 } from "lucide-react";
import { StatusDot } from "@/components/kit";
import { formatAlertValue } from "@legacy/app/components/signals/alerts/format-money";
import { ListGroupHeader } from "@legacy/app/components/signals/common/list-group-header";
import scrollStyles from "@legacy/app/components/signals/alerts/alerts-scroll.module.scss";
import motion from "@legacy/app/components/signals/alerts/motion.module.scss";
import type { Opportunity } from "@/types/creativeLab";
import type { LabStage } from "./useLabState";
import { OpportunityChip, PriorityChip, productOf, stageMeta } from "./shared";
import { cn } from "@/lib/utils";

/**
 * Creative Lab's left column: one flat list of products, highest priority and most money first. Search and the
 * Stage / Priority / Opportunity filters live in the page level metric bar, so the list is only the cards.
 */
export function OpportunityList({ items, stageOf, selectedId, busyId, onSelect, onClearFilters, marketLabel, width }: {
  items: Opportunity[];
  stageOf: (productId: string) => LabStage;
  selectedId: string | null;
  /** The product whose images are rendering right now. */
  busyId?: string | null;
  onSelect: (productId: string) => void;
  onClearFilters: () => void;
  marketLabel: string;
  width: number;
}) {
  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-col rounded-[18px] border border-border bg-card" style={{ flex: `0 0 ${width}px` }}>
      <div className={cn(scrollStyles.sleekScroll, "min-h-0 flex-1 overflow-y-auto")}>
        {items.length > 0 && <ListGroupHeader label="Products" count={items.length} noun="product" />}
        {items.map((o) => (
          <OpportunityCard key={o.productId} opp={o} stage={stageOf(o.productId)} busy={busyId === o.productId} selected={selectedId === o.productId} marketLabel={marketLabel} onSelect={() => onSelect(o.productId)} />
        ))}
        {items.length === 0 && (
          <div className="px-5 py-10 text-center">
            <div className="text-xs font-semibold text-foreground">No products match</div>
            <div className="mt-1.5 text-2xs text-muted-foreground">Nothing fits the search and filters in the bar.</div>
            <button type="button" onClick={onClearFilters} className="mt-3 text-2xs font-medium text-primary-text hover:underline">Clear search and filters</button>
          </div>
        )}
      </div>
    </div>
  );
}

function OpportunityCard({ opp, stage, busy, selected, marketLabel, onSelect }: {
  opp: Opportunity; stage: LabStage; busy: boolean; selected: boolean; marketLabel: string; onSelect: () => void;
}) {
  const product = productOf(opp.productId);
  const negative = opp.contribution < 0;
  const meta = stageMeta(busy ? "rendering" : stage);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-current={selected || undefined}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }}
      className={cn(motion.cardHover, "relative mx-3 my-2.5 cursor-pointer rounded-[14px] border px-4 py-3.5 shadow-[0_1px_2px_rgba(20,22,33,.03)] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40")}
      style={{
        borderColor: "hsl(var(--line-2))",
        borderLeft: selected ? "3px solid hsl(var(--primary))" : "1px solid hsl(var(--line-2))",
        background: selected ? "hsl(var(--tint))" : "transparent",
      }}
    >
      <div className="flex items-center gap-2">
        <StatusDot tone={meta.tone} label={meta.label} className="text-2xs text-muted-foreground" />
        {busy && <Loader2 className="h-3 w-3 animate-spin text-primary" aria-hidden />}
        {product && <img src={product.image} alt="" className="ml-auto h-7 w-7 rounded-md bg-white object-contain ring-1 ring-border" />}
      </div>
      <div className={cn("mt-2 text-[20px] font-bold leading-none tabular-nums", negative ? "text-destructive" : "text-success")}>{formatAlertValue(opp.contribution)}</div>
      <div className="mt-1 text-2xs text-faint">Contribution after ads · {opp.ctr.toFixed(2)}% CTR</div>
      <div className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-foreground">{product?.name ?? opp.productId}</div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <PriorityChip priority={opp.priority} />
        <OpportunityChip kind={opp.kind} />
        <span className="text-2xs text-muted-foreground">{marketLabel}</span>
      </div>
    </div>
  );
}
