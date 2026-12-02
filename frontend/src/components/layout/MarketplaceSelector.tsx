import { useState, useRef, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useMarketplace, Marketplace } from "@/contexts/MarketplaceContext";
import { useAccounts } from "@/contexts/AccountContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MarketplaceHoverPopup } from "./MarketplaceHoverPopup";
import { AmazonLogo } from "@phosphor-icons/react";

interface MarketplaceOption {
  id: Marketplace;
  label: string;
  brandColor: string;
  logo: "amazon" | "walmart" | "shopify" | "tiktok";
}

const marketplaceOptions: MarketplaceOption[] = [
  { id: "amazon", label: "Amazon", brandColor: "#FF9900", logo: "amazon" },
  { id: "walmart", label: "Walmart", brandColor: "#0071CE", logo: "walmart" },
  { id: "shopify", label: "Shopify", brandColor: "#96BF48", logo: "shopify" },
  { id: "tiktok", label: "TikTok", brandColor: "#000000", logo: "tiktok" },
];

/** Amazon and Walmart as their bare marks: big and bold, in brand color only when selected (otherwise the muted text color). */
function BrandBadge({ brand, selected }: { brand: "amazon" | "walmart"; selected: boolean }) {
  const size = 20;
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

function ShopifyIcon({ className, color }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={color || "currentColor"}>
      <path d="M15.34 3.04c-.07 0-.13.05-.14.12-.01.05-.29 1.77-.29 1.77s-.58-.12-.58-.12c-.01 0-.03-.01-.05-.01-.36-.28-.8-.41-1.24-.41h-.05c-.36-.43-.8-.64-1.2-.64-2.96.05-4.38 3.7-4.82 5.58l-2.02.62s-.6.19-.69.2c-.09.02-.09.02-.1.1C5.13 10.33 3 26.99 3 26.99L16.38 29.5l.02-26.44c-.34-.01-.72-.02-1.06-.02zm-1.6 2.04c0 .07 0 .16-.01.25-.34-.11-.72-.16-1.12-.12.22-.85.65-1.27 1.02-1.42.06.37.1.82.11 1.29zm-1.06-1.7c.12 0 .24.06.36.16-.49.23-.99.83-1.21 2.01-.32.1-.63.19-.96.3.28-1.33 1.05-2.45 1.77-2.47h.04zm-.63 6.15c.04.59.59 1.02 1.04 1.35.53.39.56.42.53.74-.04.47-.34.77-.79.77-.38 0-.82-.21-1.14-.37l-.35 1.51c.33.15.95.35 1.59.36 1.64.03 2.05-1.15 2.1-1.8.06-.87-.55-1.22-1.04-1.58-.41-.3-.56-.44-.53-.74.02-.24.2-.49.6-.49.26 0 .52.05.52.05l.22-1.36s-.36-.08-.8-.09c-.52-.01-1.23.11-1.7.64-.06.06-.14.17-.21.28l-.04.73z" />
    </svg>
  );
}

function TikTokIcon({ className, color }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={color || "currentColor"}>
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.34-6.34V9.05a8.16 8.16 0 004.76 1.51V7.12a4.84 4.84 0 01-1-.43z" />
    </svg>
  );
}

export function MarketplaceSelector() {
  const { marketplace, setMarketplace } = useMarketplace();
  const { accounts, currentAccount, setCurrentAccount } = useAccounts();
  const { resolvedTheme } = useTheme();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  const [hoveredMp, setHoveredMp] = useState<Marketplace | null>(null);
  const [pinnedMp, setPinnedMp] = useState<Marketplace | null>(null);
  // The list rests collapsed to the selected marketplace; hovering (or focusing) the section opens the rest.
  // It stays open while an account popup is showing, so the row you came from doesn't vanish under it.
  const [sectionHover, setSectionHover] = useState(false);
  const [sectionFocus, setSectionFocus] = useState(false);
  const listOpen = sectionHover || sectionFocus || hoveredMp !== null || pinnedMp !== null;
  const [triggerRects, setTriggerRects] = useState<Record<string, DOMRect | null>>({});
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const isTabletView = typeof document !== "undefined" && document.documentElement.getAttribute("data-view") === "tablet";

  const updateRect = useCallback((id: Marketplace) => {
    const trigger = triggerRefs.current[id];
    if (trigger) setTriggerRects(prev => ({ ...prev, [id]: trigger.getBoundingClientRect() }));
  }, []);

  const handleMouseEnter = useCallback((id: Marketplace) => {
    if (isTabletView) return;
    if (hoverTimeoutRef.current) { clearTimeout(hoverTimeoutRef.current); hoverTimeoutRef.current = null; }
    updateRect(id);
    setHoveredMp(id);
  }, [isTabletView, updateRect]);

  const handleMouseLeave = useCallback(() => {
    if (isTabletView) return;
    hoverTimeoutRef.current = setTimeout(() => setHoveredMp(null), 200);
  }, [isTabletView]);

  const handleTriggerClick = useCallback((id: Marketplace) => {
    setMarketplace(id);
    // Switching marketplace moves to its first account (and that account's first store).
    if (currentAccount?.marketplace !== id) {
      const first = accounts.find((a) => a.marketplace === id);
      if (first) setCurrentAccount(first.id);
    }
    if (isTabletView) {
      updateRect(id);
      setPinnedMp((prev) => (prev === id ? null : id));
    }
  }, [isTabletView, setMarketplace, updateRect, accounts, currentAccount, setCurrentAccount]);

  // Dismiss pinned popup on outside tap (tablet only).
  useEffect(() => {
    if (!isTabletView || !pinnedMp) return;
    const onDown = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-mp-popup]")) return;
      if (target.closest("[data-mp-trigger]")) return;
      setPinnedMp(null);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [isTabletView, pinnedMp]);

  useEffect(() => {
    return () => { if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current); };
  }, []);

  const renderLogo = (opt: MarketplaceOption, isSelected: boolean, size: string) => {
    const color = isSelected ? opt.brandColor : undefined;
    switch (opt.logo) {
      case "amazon":
        return <BrandBadge brand="amazon" selected={isSelected} />;
      case "walmart":
        return <BrandBadge brand="walmart" selected={isSelected} />;
      case "shopify":
        return <ShopifyIcon className={size} color={isSelected ? opt.brandColor : "currentColor"} />;
      case "tiktok": {
        const tikTokColor = isSelected
          ? (resolvedTheme === "dark" ? "#FFFFFF" : "#000000")
          : undefined;
        return <TikTokIcon className={size} color={tikTokColor} />;
      }
    }
  };

  return (
    <div
      className={cn("shrink-0", collapsed ? "px-1 py-2" : "px-3 py-2")}
      onMouseEnter={() => setSectionHover(true)}
      onMouseLeave={() => setSectionHover(false)}
      onFocus={() => setSectionFocus(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSectionFocus(false); }}
    >
      {!collapsed && (
        <div className="mb-1.5 flex items-center justify-between px-2 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span>Marketplace</span>
          <svg
            aria-hidden
            viewBox="0 0 16 16"
            className={cn("h-3 w-3 text-faint transition-transform duration-200 ease-out", listOpen && "rotate-180")}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 6l4 4 4-4" />
          </svg>
        </div>
      )}

      <div className={cn("flex flex-col", collapsed ? "items-center" : "gap-0.5")}>
        {/* Collapsed, the selected marketplace leads, so revealing the rest never moves it from under the pointer. */}
        {(collapsed ? [...marketplaceOptions].sort((a, b) => Number(b.id === marketplace) - Number(a.id === marketplace)) : marketplaceOptions).map((opt) => {
          const isSelected = marketplace === opt.id;
          const popupOpen = hoveredMp === opt.id || pinnedMp === opt.id;

          const handleAccountPick = (id: string) => {
            setCurrentAccount(id);
            setMarketplace(opt.id);
            setPinnedMp(null);
          };

          if (collapsed) {
            // Collapsed: only the selected marketplace shows; the others slide out below it while you hover or focus
            // the section, the same way the expanded list opens.
            const shownCollapsed = isSelected || listOpen;
            return (
              <div
                key={opt.id}
                aria-hidden={!shownCollapsed || undefined}
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
                  shownCollapsed ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="min-h-0 overflow-hidden">
                <div className="py-0.5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      tabIndex={shownCollapsed ? undefined : -1}
                      ref={(el) => { triggerRefs.current[opt.id] = el; }}
                      data-mp-trigger
                      onClick={() => handleTriggerClick(opt.id)}
                      onMouseEnter={() => handleMouseEnter(opt.id)}
                      onMouseLeave={handleMouseLeave}
                      className={cn(
                        "flex items-center justify-center rounded-md h-8 w-8 transition-colors",
                        isSelected
                          ? "hover:bg-sidebar-accent"
                          : "text-muted-foreground hover:bg-sidebar-accent"
                      )}
                    >
                      {renderLogo(opt, isSelected, "h-4 w-4")}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">{opt.label}</TooltipContent>
                </Tooltip>
                </div>
                </div>

                <MarketplaceHoverPopup
                  marketplace={opt.id}
                  label={opt.label}
                  isVisible={popupOpen}
                  triggerRect={triggerRects[opt.id] || null}
                  onMouseEnter={() => handleMouseEnter(opt.id)}
                  onMouseLeave={handleMouseLeave}
                  currentAccountId={currentAccount?.id}
                  onSelectAccount={handleAccountPick}
                />
              </div>
            );
          }

          const shown = isSelected || listOpen;
          return (
            <div
              key={opt.id}
              aria-hidden={!shown || undefined}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
                shown ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              )}
            >
              <div className="min-h-0 overflow-hidden">
              <button
                tabIndex={shown ? undefined : -1}
                ref={(el) => { triggerRefs.current[opt.id] = el; }}
                data-mp-trigger
                onClick={() => handleTriggerClick(opt.id)}
                onMouseEnter={() => handleMouseEnter(opt.id)}
                onMouseLeave={handleMouseLeave}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2 py-1.5 w-full text-sm transition-colors",
                  isSelected
                    ? "font-medium hover:bg-sidebar-accent"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                )}
                style={isSelected ? { color: opt.id === "tiktok" ? (resolvedTheme === "dark" ? "#FFFFFF" : "#000000") : opt.brandColor } : undefined}
              >
                {renderLogo(opt, isSelected, "h-4 w-4")}
                <span>{opt.label}</span>
              </button>
              </div>

              <MarketplaceHoverPopup
                marketplace={opt.id}
                label={opt.label}
                isVisible={popupOpen}
                triggerRect={triggerRects[opt.id] || null}
                onMouseEnter={() => handleMouseEnter(opt.id)}
                onMouseLeave={handleMouseLeave}
                currentAccountId={currentAccount?.id}
                onSelectAccount={handleAccountPick}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
