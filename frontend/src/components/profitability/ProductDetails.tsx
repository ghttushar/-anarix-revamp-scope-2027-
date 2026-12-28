import type { ReactNode } from "react";
import { HoverCardPortal } from "@radix-ui/react-hover-card";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { useMarketplace, type Marketplace } from "@/contexts/MarketplaceContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import type { LucideIcon } from "lucide-react";
import { GlideTooltipGroup } from "@/components/motion/GlideTooltip";
import { cn } from "@/lib/utils";

/** What a Profitability table knows about a product row. */
export interface ProductDetailsInfo {
  name: string;
  itemId: string;
  sku: string;
  price: number;
  cogs?: number;
  units?: number;
}

/** The same screen on every marketplace, in each one's own words (ASIN / FBA on Amazon, Item ID / WFS on Walmart). */
const WORDS: Record<Marketplace, { id: string; fba: string; fbm: string; awd: string }> = {
  amazon: { id: "ASIN", fba: "FBA", fbm: "FBM", awd: "AWD" },
  walmart: { id: "Item ID", fba: "WFS", fbm: "Seller", awd: "Reserve" },
  shopify: { id: "Item ID", fba: "3PL", fbm: "Own", awd: "Reserve" },
  tiktok: { id: "Item ID", fba: "FBT", fbm: "Seller", awd: "Reserve" },
};

const LISTING: Record<Marketplace, (id: string) => string> = {
  amazon: (id) => `https://www.amazon.com/dp/${encodeURIComponent(id)}`,
  walmart: (id) => `https://www.walmart.com/ip/${encodeURIComponent(id)}`,
  shopify: (id) => `https://www.google.com/search?q=${encodeURIComponent(id)}`,
  tiktok: (id) => `https://www.tiktok.com/search?q=${encodeURIComponent(id)}`,
};

/** Stable mock figure from a string, so a product shows the same stock on every table. */
function seeded(key: string, salt: string, min: number, max: number) {
  let h = 0;
  const s = key + salt;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return min + (Math.abs(h) % (max - min + 1));
}

/** Mock fulfilment stock for a product (the API will send these). */
export function stockFor(p: ProductDetailsInfo) {
  const key = p.sku || p.itemId || p.name;
  const fba = seeded(key, "fba", 0, 420);
  const fbm = seeded(key, "fbm", 0, 3) === 0 ? seeded(key, "fbm2", 1, 60) : 0;
  const velocity = Math.max(0.05, (p.units ?? seeded(key, "units", 3, 240)) / 30);
  const reserved = Math.min(fba, seeded(key, "res", 0, 12));
  const sentToFba = seeded(key, "sent", 0, 3) === 0 ? seeded(key, "sentn", 10, 120) : 0;
  const prep = seeded(key, "prep", 0, 4) === 0 ? seeded(key, "prepn", 4, 40) : 0;
  const awd = seeded(key, "awd", 0, 2) === 0 ? seeded(key, "awdn", 20, 600) : 0;
  const sentToAwd = seeded(key, "sawd", 0, 4) === 0 ? seeded(key, "sawdn", 10, 200) : 0;
  const ordered = seeded(key, "ord", 0, 3) === 0 ? seeded(key, "ordn", 20, 300) : 0;
  const daysLeft = Math.floor(fba / velocity);
  // Reorder when stock runs below ~30 days of cover (plus what's already on its way).
  const daysUntilOrder = Math.max(0, Math.floor((fba + sentToFba + ordered) / velocity) - 30);
  return { fba, fbm, velocity, reserved, sentToFba, prep, awd, sentToAwd, ordered, daysLeft, daysUntilOrder, stockValue: fba * (p.cogs ?? p.price * 0.3) };
}

/**
 * A product row's identity in every Profitability table:
 *   Product name (opens the marketplace listing)   [actions]
 *   ASIN B0… · SKU 601BKB
 *   $29.95 · COGS $7.00 · FBA: 31 · FBM: 0      ← hover FBA for the stock panel
 * `actions` are ProductAction buttons: Trends shows its text, Edit COGS is an icon named by its tooltip, so the name keeps the room.
 */
export function ProductDetails({ product, actions, className }: { product: ProductDetailsInfo; actions?: ReactNode; className?: string }) {
  const { marketplace } = useMarketplace();
  const { formatCurrency } = useCurrency();
  const w = WORDS[marketplace];
  const s = stockFor(product);
  const dot = <span aria-hidden className="shrink-0 text-faint">·</span>;
  const label = (t: string) => <span className="text-faint">{t}</span>;

  // Three lines, so the column stays narrow and nothing drops out: the title (and any action beside it), its IDs, then
  // price, COGS and stock. Every line is no-wrap on its own (not relying on the cell).
  return (
    <div data-pd className={cn("flex min-w-0 flex-1 flex-col gap-0.5 whitespace-nowrap", className)}>
      <div className="flex min-w-0 items-center gap-2 whitespace-nowrap">
        <a
          href={LISTING[marketplace](product.itemId)}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          title={product.name}
          className="block min-w-0 flex-1 truncate whitespace-nowrap text-xs font-medium text-primary-text hover:underline"
        >
          {product.name}
        </a>
        {actions && <GlideTooltipGroup side="top" className="flex shrink-0 items-center gap-0.5">{actions}</GlideTooltipGroup>}
      </div>
      <div className="flex min-w-0 items-center gap-1 overflow-hidden whitespace-nowrap text-2xs tabular-nums text-muted-foreground">
        <span className="shrink-0">{label(w.id)} {product.itemId}</span>
        {dot}
        <span className="min-w-0 truncate">{label("SKU")} {product.sku}</span>
      </div>
      <div className="flex min-w-0 items-center gap-1 overflow-hidden whitespace-nowrap text-2xs tabular-nums text-muted-foreground">
        <span className="shrink-0 font-medium text-foreground">{formatCurrency(product.price)}</span>
        {product.cogs != null && (
          <>
            {dot}
            <span className="shrink-0">{label("COGS")} {formatCurrency(product.cogs)}</span>
          </>
        )}
        {dot}
        <HoverCard openDelay={120} closeDelay={80}>
          <HoverCardTrigger asChild>
            <button
              type="button"
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 cursor-default whitespace-nowrap rounded-sm font-medium text-primary-text underline decoration-primary/50 underline-offset-2 hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:decoration-primary"
            >
              {w.fba}: {s.fba.toLocaleString()}
            </button>
          </HoverCardTrigger>
          <HoverCardPortal>
          <HoverCardContent align="start" side="bottom" className="w-[440px] overflow-hidden p-0" style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }} onClick={(e) => e.stopPropagation()}>
            <StockPanel s={s} w={w} formatCurrency={formatCurrency} />
          </HoverCardContent>
          </HoverCardPortal>
        </HoverCard>
        {dot}
        <span className="shrink-0">{w.fbm}: {s.fbm.toLocaleString()}</span>
      </div>
    </div>
  );
}

/** A small action beside a product's name: its icon and its text, or `iconOnly` with the text as its tooltip. */
export function ProductAction({ icon: Icon, label, iconOnly, onClick }: { icon: LucideIcon; label: string; iconOnly?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={iconOnly ? label : undefined}
      data-glide-tip={iconOnly ? label : undefined}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="flex h-5 items-center gap-1 rounded px-1 text-2xs font-medium text-primary-text transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon aria-hidden className="h-3.5 w-3.5" />
      {!iconOnly && label}
    </button>
  );
}

function StockPanel({ s, w, formatCurrency }: { s: ReturnType<typeof stockFor>; w: (typeof WORDS)[Marketplace]; formatCurrency: (v: number) => string }) {
  const cells: { label: string; value: string; tone?: string }[] = [
    { label: `Days of stock left (${w.fba})`, value: s.daysLeft.toLocaleString(), tone: s.daysLeft < 14 ? "text-warning" : undefined },
    { label: "Ordered", value: s.ordered.toLocaleString() },
    { label: "Days until next order", value: s.daysUntilOrder.toLocaleString(), tone: s.daysUntilOrder === 0 ? "text-warning" : undefined },
    { label: "Reserved", value: s.reserved.toLocaleString() },
    { label: "Sales velocity (units/day)", value: s.velocity.toFixed(2) },
    { label: `Sent to ${w.fba}`, value: s.sentToFba.toLocaleString() },
    { label: `${w.fba} prep. stock`, value: s.prep.toLocaleString() },
    { label: "Stock value", value: formatCurrency(s.stockValue) },
    { label: `${w.awd} stock`, value: s.awd.toLocaleString() },
    { label: `Sent to ${w.awd}`, value: s.sentToAwd.toLocaleString() },
  ];
  return (
    <div>
      <div className="flex items-baseline justify-between border-b border-border px-3 py-2">
        <span className="text-xs font-semibold text-foreground">{w.fba} stock</span>
        <span className="text-2xs tabular-nums text-muted-foreground">{s.fba.toLocaleString()} units available</span>
      </div>
      <dl className="grid grid-cols-5 gap-px bg-border">
        {cells.map((c) => (
          <div key={c.label} className="flex flex-col justify-between gap-1 bg-popover px-2.5 py-2">
            <dt className="text-2xs leading-tight text-muted-foreground">{c.label}</dt>
            <dd className={cn("text-sm font-semibold tabular-nums text-foreground", c.tone)}>{c.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
