import { AmazonLogo } from "@phosphor-icons/react";
import type { Marketplace } from "@/contexts/MarketplaceContext";

/*
  The marketplace marks, one set for the whole app: the left nav, Signals and the page bar's store switcher all draw
  the same ones (moved here from MarketplaceSelector).
*/

/** Amazon and Walmart as their bare marks: big and bold, in brand color only when selected (otherwise the muted text color). */
export function BrandBadge({ brand, selected, size = 20 }: { brand: "amazon" | "walmart"; selected: boolean; size?: number }) {
  const color = selected ? (brand === "amazon" ? "#FF9900" : "#0071CE") : "currentColor";
  return brand === "amazon" ? (
    <AmazonLogo size={size} color={color} weight="bold" className="shrink-0" />
  ) : (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden className="shrink-0">
      <g stroke={color} strokeWidth="2.1" strokeLinecap="round">
        <path d="M8 1.2v4.6M8 10.2v4.6M2.3 4l4 2.3M9.7 9.7l4 2.3M2.3 12l4-2.3M9.7 6.3l4-2.3" />
      </g>
    </svg>
  );
}

export function ShopifyIcon({ className, color, size }: { className?: string; color?: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} width={size} height={size} fill={color || "currentColor"}>
      <path d="M15.34 3.04c-.07 0-.13.05-.14.12-.01.05-.29 1.77-.29 1.77s-.58-.12-.58-.12c-.01 0-.03-.01-.05-.01-.36-.28-.8-.41-1.24-.41h-.05c-.36-.43-.8-.64-1.2-.64-2.96.05-4.38 3.7-4.82 5.58l-2.02.62s-.6.19-.69.2c-.09.02-.09.02-.1.1C5.13 10.33 3 26.99 3 26.99L16.38 29.5l.02-26.44c-.34-.01-.72-.02-1.06-.02zm-1.6 2.04c0 .07 0 .16-.01.25-.34-.11-.72-.16-1.12-.12.22-.85.65-1.27 1.02-1.42.06.37.1.82.11 1.29zm-1.06-1.7c.12 0 .24.06.36.16-.49.23-.99.83-1.21 2.01-.32.1-.63.19-.96.3.28-1.33 1.05-2.45 1.77-2.47h.04zm-.63 6.15c.04.59.59 1.02 1.04 1.35.53.39.56.42.53.74-.04.47-.34.77-.79.77-.38 0-.82-.21-1.14-.37l-.35 1.51c.33.15.95.35 1.59.36 1.64.03 2.05-1.15 2.1-1.8.06-.87-.55-1.22-1.04-1.58-.41-.3-.56-.44-.53-.74.02-.24.2-.49.6-.49.26 0 .52.05.52.05l.22-1.36s-.36-.08-.8-.09c-.52-.01-1.23.11-1.7.64-.06.06-.14.17-.21.28l-.04.73z" />
    </svg>
  );
}

export function TikTokIcon({ className, color, size }: { className?: string; color?: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} width={size} height={size} fill={color || "currentColor"}>
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.34-6.34V9.05a8.16 8.16 0 004.76 1.51V7.12a4.84 4.84 0 01-1-.43z" />
    </svg>
  );
}

export const MARKETPLACE_BRAND: Record<Marketplace, string> = { amazon: "#FF9900", walmart: "#0071CE", shopify: "#96BF48", tiktok: "#000000" };

/** One marketplace's mark, in its brand colour (TikTok follows the text colour so it reads in both themes). */
export function MarketplaceMark({ marketplace, size = 16, className }: { marketplace: Marketplace; size?: number; className?: string }) {
  if (marketplace === "amazon" || marketplace === "walmart") {
    return (
      <span className={className} style={{ display: "inline-flex", width: size, height: size }}>
        <BrandBadge brand={marketplace} selected size={size} />
      </span>
    );
  }
  if (marketplace === "shopify") return <ShopifyIcon className={className} color={MARKETPLACE_BRAND.shopify} size={size} />;
  return <TikTokIcon className={className} size={size} />;
}
