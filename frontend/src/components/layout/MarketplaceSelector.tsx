import { useState, useRef, useCallback, useEffect } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMarketplace, Marketplace } from "@/contexts/MarketplaceContext";
import { useAccounts } from "@/contexts/AccountContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MarketplaceHoverPopup } from "./MarketplaceHoverPopup";
import { BrandBadge, ShopifyIcon, TikTokIcon } from "./MarketplaceMark";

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

export function MarketplaceSelector({ compact }: { compact?: boolean } = {}) {
  const { marketplace, setMarketplace } = useMarketplace();
  const { accounts, currentAccount, setCurrentAccount } = useAccounts();
  const { resolvedTheme } = useTheme();
  const { state } = useSidebar();
  const collapsed = compact ?? state === "collapsed";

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
            className={cn("h-3 w-3 text-faint transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]", listOpen && "rotate-180")}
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
        {(collapsed ? [...marketplaceOptions].sort((a, b) => Number(b.id === marketplace) - Number(a.id === marketplace)) : marketplaceOptions).map((opt, idx) => {
          // a light cascade: rows open one after another, close together
          const cascade = { transitionDelay: listOpen ? `${idx * 30}ms` : "0ms" };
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
                style={cascade}
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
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
              style={cascade}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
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
                data-brand-ink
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

        {/* Last in the list. It has no destination yet, so a click does nothing. */}
        <div
          aria-hidden={!listOpen || undefined}
          style={{ transitionDelay: listOpen ? `${marketplaceOptions.length * 30}ms` : "0ms" }}
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            listOpen ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            {collapsed ? (
              <div className="py-0.5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Connect marketplace"
                      tabIndex={listOpen ? undefined : -1}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-primary-text transition-colors hover:bg-sidebar-accent"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Connect marketplace</TooltipContent>
                </Tooltip>
              </div>
            ) : (
              <button
                type="button"
                tabIndex={listOpen ? undefined : -1}
                className="flex w-full items-center gap-2.5 whitespace-nowrap rounded-md px-2 py-1.5 text-sm font-medium text-primary-text transition-colors hover:bg-sidebar-accent"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Connect marketplace</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
