import { ListGroupHeader } from "@legacy/app/components/signals/common/list-group-header";
import scrollStyles from "@legacy/app/components/signals/alerts/alerts-scroll.module.scss";
import motion from "@legacy/app/components/signals/alerts/motion.module.scss";
import { flagsOf, settingsOf } from "@/lib/cogs";
import type { CogsSku } from "@/types/cogs";
import { useCogs } from "./CogsStore";
import { FlagTag, MethodChip, RecalcMark, useUnitMoney } from "./shared";
import { cn } from "@/lib/utils";

/**
 * COGS › Costs, left column: every SKU with its method and the cost the next unit sells at. Search and the Method /
 * Flag / Cost source filters live in the page level metric bar.
 */
export function SkuList({ items, selected, onSelect, onClearFilters, width }: {
  items: CogsSku[];
  selected: string | null;
  onSelect: (sku: string) => void;
  onClearFilters: () => void;
  width: number;
}) {
  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-col rounded-[18px] border border-border bg-card" style={{ flex: `0 0 ${width}px` }}>
      <div className={cn(scrollStyles.sleekScroll, "min-h-0 flex-1 overflow-y-auto")}>
        {items.length > 0 && <ListGroupHeader label="SKUs" count={items.length} noun="SKU" />}
        {items.map((s) => <SkuCard key={s.sku} item={s} selected={selected === s.sku} onSelect={() => onSelect(s.sku)} />)}
        {items.length === 0 && (
          <div className="px-5 py-10 text-center">
            <div className="text-xs font-semibold text-foreground">No SKUs match</div>
            <div className="mt-1.5 text-2xs text-muted-foreground">Nothing fits the search and filters in the bar.</div>
            <button type="button" onClick={onClearFilters} className="mt-3 text-2xs font-medium text-primary-text hover:underline">Clear search and filters</button>
          </div>
        )}
      </div>
    </div>
  );
}

function SkuCard({ item, selected, onSelect }: { item: CogsSku; selected: boolean; onSelect: () => void }) {
  const { data, pricing, recalcOf } = useCogs();
  const money = useUnitMoney();
  const s = settingsOf(data, item.sku);
  const p = pricing[item.sku];
  const flags = flagsOf(p);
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
        <MethodChip method={s.method} />
        <RecalcMark state={recalcOf(item.sku)} />
        <img src={item.image} alt="" className="ml-auto h-7 w-7 rounded-md bg-white object-contain ring-1 ring-border" />
      </div>
      <div className={cn("mt-2 text-[20px] font-bold leading-none tabular-nums", p.currentCost == null ? "text-destructive" : "text-foreground")}>
        {p.currentCost == null ? "No cost" : money(p.currentCost)}
      </div>
      <div className="mt-1 text-2xs text-faint">{p.currentCost == null ? "COGS counts as 0" : "Unit cost today"}</div>
      <div className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-foreground">{item.name}</div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-2xs text-muted-foreground">{item.sku}</span>
        {flags.map((f) => <FlagTag key={f} flag={f} />)}
      </div>
    </div>
  );
}
