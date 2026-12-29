import { useState } from "react";
import { Check, Copy, ExternalLink, Star } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMarketplace, type Marketplace } from "@/contexts/MarketplaceContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { catalogProducts } from "@/data/mockCatalog";
import { cn } from "@/lib/utils";
import { DONE_MS } from "@/lib/motion";

export interface ProductThumbInfo {
  name: string;
  sku?: string;
  /** Marketplace id, labelled Item ID on every marketplace. */
  itemId?: string;
  price?: number;
  inventory?: number;
  status?: string;
  rating?: number;
  reviewCount?: number;
  category?: string;
}

const LISTING: Record<Marketplace, (id: string) => string> = {
  amazon: (id) => `https://www.amazon.com/dp/${encodeURIComponent(id)}`,
  walmart: (id) => `https://www.walmart.com/ip/${encodeURIComponent(id)}`,
  shopify: (id) => `https://www.google.com/search?q=${encodeURIComponent(id)}`,
  tiktok: (id) => `https://www.tiktok.com/search?q=${encodeURIComponent(id)}`,
};

/** Stable mock figure from a string, so a product shows the same stock on every table. */
function seeded(key: string, min: number, max: number) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return min + (Math.abs(h) % (max - min));
}

/** Fill what a table row doesn't carry from the catalog (same SKU / id / name), else a stable mock. */
function resolve(info: ProductThumbInfo): Required<Pick<ProductThumbInfo, "name" | "inventory">> & ProductThumbInfo {
  const c = catalogProducts.find((p) => (info.sku && p.sku === info.sku) || (info.itemId && p.itemId === info.itemId) || p.name === info.name);
  const key = info.sku || info.itemId || info.name;
  return {
    ...info,
    sku: info.sku ?? c?.sku,
    itemId: info.itemId ?? c?.itemId,
    price: info.price ?? c?.price,
    inventory: info.inventory ?? c?.inventoryCount ?? seeded(key, 0, 2400),
    status: info.status ?? c?.status,
    rating: info.rating ?? c?.rating,
    reviewCount: info.reviewCount ?? c?.reviewCount,
  };
}

function stockTone(n: number) {
  if (n === 0) return { label: "Out of stock", cls: "text-destructive" };
  if (n < 100) return { label: "Low stock", cls: "text-warning" };
  return { label: "In stock", cls: "text-success" };
}

/** A table's product image. Click (or Enter) opens a popup with the bigger picture and the product's facts:
 *  the name (blue, opens the marketplace listing), SKU, Item ID, price, inventory, status, rating. */
export function ProductThumb({ src, info, className }: { src: string; info: ProductThumbInfo; className?: string }) {
  const { marketplace } = useMarketplace();
  const { formatCurrency } = useCurrency();
  const [copied, setCopied] = useState<string | null>(null);
  const p = resolve(info);
  const idLabel = "Item ID";
  const stock = stockTone(p.inventory);
  const copy = (v: string) => {
    navigator.clipboard?.writeText(v);
    setCopied(v);
    setTimeout(() => setCopied((c) => (c === v ? null : c)), DONE_MS);
  };
  const row = (label: string, value: React.ReactNode, copyValue?: string) => (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1 text-xs font-medium tabular-nums text-foreground">
        <span className="truncate">{value}</span>
        {copyValue && (
          <button
            type="button"
            onClick={() => copy(copyValue)}
            aria-label={`Copy ${label}`}
            title={`Copy ${label}`}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
          >
            {copied === copyValue ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
          </button>
        )}
      </dd>
    </div>
  );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          aria-label={`View ${p.name}`}
          title="View product"
          className={cn(
            "shrink-0 cursor-pointer overflow-hidden rounded-md border border-peri-150 ring-1 ring-peri-150 transition-[border-color,box-shadow,transform] duration-press hover:border-primary hover:ring-0 data-[state=open]:border-primary data-[state=open]:ring-2 data-[state=open]:ring-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]",
            "h-10 w-10",
            className,
          )}
        >
          <img src={src} alt={p.name} className="h-full w-full object-cover" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="right"
        sideOffset={8}
        collisionPadding={12}
        className="w-80 p-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-44 items-center justify-center rounded-t-md border-b border-border bg-muted/40 p-3">
          <img src={src} alt={p.name} className="h-full w-full rounded object-contain" />
        </div>
        <div className="space-y-2 p-3">
          <a
            href={p.itemId ? LISTING[marketplace](p.itemId) : undefined}
            target="_blank"
            rel="noreferrer noopener"
            className="group/name flex items-start gap-1 text-sm font-medium leading-snug text-primary-text hover:underline"
          >
            <span className="line-clamp-2">{p.name}</span>
            <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 opacity-60 group-hover/name:opacity-100" />
          </a>
          {(p.rating !== undefined || p.status) && (
            <div className="flex items-center gap-2 text-2xs text-muted-foreground">
              {p.rating !== undefined && (
                <span className="flex items-center gap-0.5">
                  <Star className="h-3 w-3 fill-current text-warning" />
                  <span className="font-medium text-foreground">{p.rating.toFixed(1)}</span>
                  {p.reviewCount !== undefined && <span>({p.reviewCount.toLocaleString()})</span>}
                </span>
              )}
              {p.status && <span className="capitalize">· {p.status}</span>}
            </div>
          )}
          <dl className="divide-y divide-border/60 border-t border-border/60">
            {p.sku && row("SKU", p.sku, p.sku)}
            {p.itemId && row(idLabel, p.itemId, p.itemId)}
            {p.price !== undefined && row("Price", formatCurrency(p.price))}
            {row(
              "Inventory",
              <>
                {p.inventory.toLocaleString()} units <span className={cn("ml-1 font-normal", stock.cls)}>· {stock.label}</span>
              </>,
            )}
            {p.category && row("Category", p.category)}
          </dl>
        </div>
      </PopoverContent>
    </Popover>
  );
}
