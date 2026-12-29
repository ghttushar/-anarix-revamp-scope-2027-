import { mockRequest } from "@/lib/mockApi";
import { useState, useEffect, useRef, ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AnxChevronRight as ChevronRight, AnxRun as Play, AnxBell as Bell, AnxInsights as Lightbulb,
  AnxRefresh as RefreshCw,
} from "@/components/icons";
import { AanGlyph } from "@/components/aan/AanGlyph";
import { format } from "date-fns";

import { cn } from "@/lib/utils";
import { BarAppliedSlot } from "@/components/bars/appliedSlot";
import { MorphButton } from "@/components/motion/MorphButton";
import { useFilter } from "@/contexts/FilterContext";
import { useVisualEffects } from "@/contexts/VisualEffectsContext";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { useAccounts } from "@/contexts/AccountContext";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ChevronDown } from "lucide-react";
import { useAan } from "@/components/aan";
import { useInsights } from "@/components/insights";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import amazonLogo from "@/assets/amazon-logo.png";
import walmartLogo from "@/assets/walmart-logo.png";
import { useAanEvents } from "@/components/aan/autonomous/AanEventsContext";
import { BarChip, BarDivider, BarIconButton, type BarChipProps, BarSearch } from "@/components/bars";
import { DateRangePicker, type DatePreset } from "@/components/kit/DatePicker";

import { AanWord } from "@/components/aan/AanWord";
import { useSpecimen } from "@/components/design-system/specimen-context";
// Date presets live in kit/DatePicker (DATE_PRESETS).

const MARKETPLACE_LOGOS: Record<string, string | null> = {
  amazon: amazonLogo,
  walmart: walmartLogo,
  shopify: null,
  tiktok: null,
};

const MARKETPLACE_COLORS: Record<string, string> = {
  amazon: "#FF9900",
  walmart: "#0071CE",
  shopify: "#96BF48",
  tiktok: "#000000",
};

function ShopifyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M15.34 3.03c-.07 0-.13.04-.15.1-.02.05-.46 1.06-.46 1.06s-.93-.19-.93-.19c-.05-.38-.26-.68-.56-.87a3.07 3.07 0 0 0-.47-.24c-.14-.46-.38-.86-.7-1.09-.55-.4-1.22-.4-1.78-.02-.18.12-.34.29-.47.49-.28-.07-.52-.04-.71.09a.96.96 0 0 0-.36.55c-.14.54.09 1.22.53 1.95-.42.13-.71.32-.73.34l.05.2c.03 0 .79-.42 1.71-.42h.11c.56.02 1.01.2 1.34.53.25.25.42.58.5.96l.02.1 4.16 1.01a.17.17 0 0 0 .2-.12L17.09 4a.17.17 0 0 0-.11-.2l-1.64-.77zM9.73 4.13c.09-.19.23-.35.39-.46.39-.27.87-.27 1.28.04.19.14.36.37.48.68-.35-.04-.72 0-1.08.12-.35-.47-.53-.94-.43-1.32a.56.56 0 0 1 .22-.34c.09-.06.19-.07.32-.04-.06.1-.12.21-.18.32zm1.47 1.1c-.35-.32-.78-.5-1.3-.52h-.1c-.46 0-.85.1-1.17.22.05.08.1.17.16.25.27.4.6.73.96.97.47-.23.99-.37 1.53-.37-.02-.18-.05-.37-.08-.55z" />
      <path d="M20.42 6.64l-4.8-1.17-.42 1.63-1.34-.32c-.1-.4-.3-.74-.58-1.01-.4-.38-.93-.59-1.56-.61h-.12c-.76 0-1.39.27-1.87.53l-.29.17 1.04 12.29 6.6 1.85 4.4-1.6-1.06-11.76zm-5.6 2.37l-.66 2.02s-.72-.39-1.6-.32c-1.29.09-1.3.89-1.29 1.1.07 1.14 3.07 1.39 3.24 4.07.13 2.1-1.12 3.54-2.92 3.66-2.17.14-3.36-1.14-3.36-1.14l.46-1.96s1.2.92 2.16.85c.63-.04.85-.55.83-.91-.09-1.49-2.53-1.4-2.69-3.85-.13-2.07 1.23-4.16 4.22-4.35 1.15-.07 1.74.22 1.74.22l-.13.61z" />
    </svg>
  );
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.8.1V9.01a6.27 6.27 0 0 0-1-.08 6.27 6.27 0 0 0-6.27 6.27A6.27 6.27 0 0 0 9.29 21.5a6.27 6.27 0 0 0 6.27-6.27V8.98a8.22 8.22 0 0 0 4.03 1.05V6.69z" />
    </svg>
  );
}

function StatusDot({ status, className }: { status: "connected" | "syncing" | "error"; className?: string }) {
  const colors = { connected: "bg-success", syncing: "bg-amber-500", error: "bg-destructive" };
  return <div className={cn("h-2 w-2 rounded-full", colors[status], className)} />;
}

/** A page-specific setting in the bar's variable slot, drawn as a BarChip. */
export type BarFilter = BarChipProps<string> & { key: string };

const AD_TYPE_OPTIONS = [
  { value: "All", label: "All types", short: "All" },
  { value: "SP", label: "Sponsored Products", short: "SP" },
  { value: "SB", label: "Sponsored Brands", short: "SB" },
  { value: "SD", label: "Sponsored Display", short: "SD" },
  { value: "SV", label: "Sponsored Video", short: "SV" },
];
const FREQUENCY_OPTIONS = ["Daily", "Weekly", "Monthly"].map((f) => ({ value: f, label: f }));

export interface BarCrumb {
  label: string;
  href?: string;
}

interface AppTaskbarProps {
  /** Squircle (superellipse) corners instead of circular ones, where the browser supports corner-shape. */
  squircle?: boolean;
  /** Where this page sits when it is a level inside another (Campaign Manager › campaign › ad group). Drawn first,
   *  and only when there are at least two levels; top-level pages have none. */
  breadcrumbs?: BarCrumb[];
  /** Fixed slot 1: the app's date range picker (always first). */
  showDateRange?: boolean;
  /** This page's own quick ranges for the date chip (with a "Custom Range" item); the standard list otherwise. */
  datePresets?: DatePreset[];
  /** Built-in settings, in the variable slot right after the date range. */
  showAdType?: boolean;
  showFrequency?: boolean;
  /** Page-specific settings, as chips, after the built-in ones. */
  filters?: BarFilter[];
  /** The Run button: always right after the last setting (it applies them). */
  showRunButton?: boolean;
  /** A page-wide search, at the right end of the settings zone (before the account). */
  search?: { value: string; onChange: (value: string) => void; placeholder?: string };
  /** A richer search in the search slot (e.g. ProductSearchPicker), instead of the plain `search`. */
  searchSlot?: ReactNode;
  /** Refresh / run. Return the request's promise: Run shows Running until it settles, then "Updated" (or Try again). */
  onRun?: () => unknown | Promise<unknown>;
  /** Escape hatch for a control that is not a plain select (a search box, the product picker). Drawn in the variable
   *  slot after the filters; build it on BarChipTrigger so it matches the chips. */
  children?: ReactNode;
  /** When given, the date picker reads and writes these instead of the app's shared date range. */
  dateRangeOverride?: { from: Date; to: Date };
  onDateRangeOverrideChange?: (r: { from: Date; to: Date }) => void;
}

/**
 * The page level metric bar: one row under every page heading, with fixed zones so a control is always in the same
 * place on every page.
 *
 *   [breadcrumb (level pages only)] | [date range] [settings… (variable)] [Run]  ·····  [account · synced] [utilities]
 *
 * Only the middle slot changes from page to page. See components/bars/README.md.
 */
export function AppTaskbar({ breadcrumbs, squircle, showAdType = false, showFrequency = false, showDateRange = false, datePresets, showRunButton = false, onRun, children, filters, search, searchSlot, dateRangeOverride, onDateRangeOverrideChange }: AppTaskbarProps) {
  const { adType, setAdType, frequency, setFrequency, dateRange: ctxDateRange, setDateRange: setCtxDateRange } = useFilter();
  const dateRange = dateRangeOverride ?? ctxDateRange;
  const setDateRange = onDateRangeOverrideChange ?? setCtxDateRange;
  const { effects } = useVisualEffects();
  const { marketplace } = useMarketplace();
  const { currentAccount, stores, currentStore, setCurrentStore } = useAccounts();
  const { openPanel: openAan } = useAan();
  const { openPanel: openInsights } = useInsights();
  const { pendingCount: aanPendingCount } = useAanEvents();
  const navigate = useNavigate();
  const islandOff = !effects.floatingIsland;
  const [appliedEl, setAppliedEl] = useState<HTMLDivElement | null>(null);

  const marketplaceLogo = MARKETPLACE_LOGOS[marketplace];
  const marketplaceColor = MARKETPLACE_COLORS[marketplace];
  const accountName = currentAccount?.merchantName || "No Account";
  const storeName = currentStore?.name || accountName;
  const accountStatus = currentStore?.status || currentAccount?.status || "connected";
  const parsedSync = currentAccount?.lastSync ? new Date(currentAccount.lastSync) : null;
  const syncedAt = parsedSync && !isNaN(parsedSync.getTime()) ? parsedSync : new Date();

  const renderMarketplaceLogo = () => {
    if (marketplaceLogo) return <img src={marketplaceLogo} alt={marketplace} className="h-3.5 w-auto object-contain" />;
    if (marketplace === "shopify") return <ShopifyIcon className="h-3.5 w-3.5" />;
    if (marketplace === "tiktok") return <TikTokIcon className="h-3.5 w-3.5" />;
    return null;
  };

  const barRef = useRef<HTMLDivElement>(null);
  const sample = !!useSpecimen();
  const [stuck, setStuck] = useState(false);
  // The bar's height, for the page tabs that pin right under it ([data-sticky-tabs] in index.css).
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || sample) return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty("--page-bar-h", `${bar.offsetHeight}px`));
    ro.observe(bar);
    return () => { ro.disconnect(); root.style.removeProperty("--page-bar-h"); };
  }, [sample]);
  // "Stuck" = the page has scrolled and the bar is pinned at the top of its scroller.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    let scroller: HTMLElement | null = bar.parentElement;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const target: HTMLElement | Window = scroller ?? window;
    // scroll events already arrive at most once a frame; setStuck bails out when the value doesn't change
    const check = () => {
      // Pinned = held below where normal flow would put it (right after the previous sibling, or the parent's top).
      const prev = bar.previousElementSibling as HTMLElement | null;
      const parent = bar.parentElement!;
      const natural = prev
        ? prev.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(bar).marginTop) || 0)
        : parent.getBoundingClientRect().top + (parseFloat(getComputedStyle(parent).paddingTop) || 0);
      // only once the page has actually scrolled: the bar's entrance animation (a 6px fade-up) mustn't read as pinned
      const scrolled = scroller ? scroller.scrollTop > 0 : window.scrollY > 0;
      setStuck(scrolled && bar.getBoundingClientRect().top > natural + 1);
    };
    check();
    target.addEventListener("scroll", check, { passive: true });
    bar.addEventListener("animationend", check);
    return () => {
      target.removeEventListener("scroll", check);
      bar.removeEventListener("animationend", check);
    };
  }, []);

  return (
    <BarAppliedSlot.Provider value={appliedEl}>
    <div
      ref={barRef}
      data-app-taskbar
      data-squircle={squircle || undefined}
      data-tour-id="taskbar"
      data-stuck={stuck || undefined}
      className={cn(
        "sticky top-0 z-30 flex min-h-12 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border bg-card px-2 py-2",
        "transition-[box-shadow,border-color,background-color,top] duration-press ease-ui",
        // level pages: lift the bar so the rule under the breadcrumb lines up with the rule under the sidebar logo
        breadcrumbs && breadcrumbs.length > 1 && "pt-1",
        // pinned over scrolling content it lifts off the page: inset, a clear edge and a real shadow, so it never
        // reads as part of the card sliding under it
        stuck
          ? "top-2 bg-card" // edge + shadow: index.css [data-app-taskbar][data-stuck] (beats the kit card shadow)
          : "border-border shadow-[0_1px_2px_rgba(16,24,40,0.04)]",
      )}
    >
      {/* Level pages: where you are, as a small caption line above the controls (basis-full = its own line). */}
      {breadcrumbs && breadcrumbs.length > 1 && (
        <>
          <nav aria-label="Breadcrumb" className="flex min-w-0 basis-full items-center gap-0.5 px-1 text-2xs leading-normal">
            {breadcrumbs.map((c, i) => {
              const last = i === breadcrumbs.length - 1;
              return (
                <span key={i} className="flex min-w-0 items-center gap-1">
                  {i > 0 && <ChevronRight className="h-2.5 w-2.5 shrink-0 text-faint" />}
                  {c.href && !last ? (
                    <Link to={c.href} title={c.label} className="min-w-0 max-w-[12rem] truncate rounded px-0.5 text-primary-text transition-colors hover:underline hover:underline-offset-2">{c.label}</Link>
                  ) : (
                    <span title={c.label} aria-current={last ? "page" : undefined} className={cn("min-w-0 max-w-[20rem] truncate px-0.5", last ? "font-medium text-muted-foreground" : "text-primary-text")}>{c.label}</span>
                  )}
                </span>
              );
            })}
          </nav>
          {/* A full-width rule in the page background colour, edge to edge across the bar, between where you are and the options. */}
          <div aria-hidden className="-mx-2 -mt-[2px] basis-[calc(100%+1rem)]" data-bar-crumb-rule>
            <div className="h-[3px] w-full bg-background" />
          </div>
        </>
      )}

      {/* Variable zone: search always first (the bar's far left), then the date range, then this page's settings.
          There's no Run button: settings apply as soon as they change. */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {search && !searchSlot && <BarSearch value={search.value} onChange={search.onChange} placeholder={search.placeholder} />}
        {searchSlot}
        {/* The page's options, joined into one segmented control (date first, tinted). */}
        <div data-bar-seg>
        {showDateRange && (
          <DateRangePicker value={dateRange} onChange={setDateRange} presets={datePresets ?? true} custom={!!datePresets} />
        )}
        {showFrequency && <BarChip label="Frequency" value={frequency} options={FREQUENCY_OPTIONS} onChange={(v) => setFrequency(v as typeof frequency)} />}
        {filters?.filter((f) => f.key !== "adType").map(({ key, ...f }) => <BarChip key={key} {...(f as BarChipProps<string>)} />)}
        </div>
        {children}
        {/* (showRunButton / onRun are accepted but no longer draw a button: the user removed Run everywhere.) */}
      </div>

      {/* Fixed zone: account and sync, then (island off) the utilities. */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Ad type sits on its own, just left of the store switcher. */}
        {showAdType && <BarChip label="Ad type" value={adType} options={AD_TYPE_OPTIONS} onChange={(v) => setAdType(v as typeof adType)} />}
        {filters?.filter((f) => f.key === "adType").map(({ key, ...f }) => <BarChip key={key} {...(f as BarChipProps<string>)} />)}
        {/* The store switcher: stores (sub-accounts) of the account picked in the left nav's marketplace menu. */}
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="primary-ghost" size="xs" className="gap-1.5 px-2" aria-label={`Store: ${storeName}. Change store`} disabled={!currentAccount}>
                  <MarketplaceMark marketplace={marketplace} size={14} />
                  <span className="taskbar-account-name max-w-[140px] truncate font-medium">{storeName}</span>
                  <ChevronDown className="!size-3 opacity-70" />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              <p className="font-medium">{storeName}</p>
              <p className="text-muted-foreground">{accountName} · synced {format(syncedAt, "MMM d, h:mm a")}</p>
            </TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="flex items-baseline justify-between gap-2 text-2xs font-normal text-muted-foreground">
              <span className="truncate font-medium uppercase tracking-wider">{accountName}</span>
              <span className="shrink-0">Synced {format(syncedAt, "h:mm a")}</span>
            </DropdownMenuLabel>
            {stores.map((st) => (
              <DropdownMenuItem key={st.id} onSelect={() => setCurrentStore(st.id)} className="gap-2 text-xs">
                <MarketplaceMark marketplace={marketplace} size={13} />
                <span className={cn("min-w-0 flex-1 truncate", currentStore?.id === st.id && "font-medium text-primary-text")}>{st.name}</span>
                {st.status !== "connected" && (
                  <span className="text-2xs text-muted-foreground">{st.status === "syncing" ? "Syncing…" : "Needs attention"}</span>
                )}
                <span className="text-2xs text-muted-foreground">{st.region}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate("/settings/accounts")} className="text-xs text-muted-foreground">
              Manage stores
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {islandOff && (
          <>
            <BarDivider />
            <BarIconButton icon={Lightbulb} label="Insights" onClick={() => openInsights()} />
            <BarIconButton
              icon={Bell}
              label="Signals"
              hint={aanPendingCount > 0 ? `${aanPendingCount} pending` : undefined}
              badge={aanPendingCount}
              onClick={() => navigate("/signals")}
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Ask Ann" onClick={() => openAan()}>
                  <AanGlyph className="h-4 w-4 text-primary-text" staticEyes />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">Ask <AanWord /></TooltipContent>
            </Tooltip>
            <BarIconButton icon={RefreshCw} label="Refresh" onClick={() => void mockRequest().then(() => toast.success("Data refreshed", { description: "Showing the latest numbers." }))} />
          </>
        )}
      </div>
      {/* Second line: picks from a multi-select search in this bar, shown as the applied row (empty = hidden). */}
      <div ref={setAppliedEl} data-bar-applied className="-mx-2 -mb-2 min-w-0 max-w-[calc(100%+1rem)] basis-[calc(100%+1rem)] overflow-hidden border-t border-border/70 px-2 empty:hidden" />
    </div>
    </BarAppliedSlot.Provider>
  );
}

/** The page level metric bar (same component; the name the bars README uses). */
export const PageBar = AppTaskbar;
