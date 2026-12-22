import { useState, useRef, useCallback, useEffect } from "react";
import { isPreviewUrl, usePreviewPages } from "@/lib/previewPages";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  AnxGlance, AnxSignals, AnxProfitLoss, AnxUploadCogs, AnxDashboard, AnxTrends, AnxGeo, AnxAdvertising, AnxCampaignManager,
  AnxCampaignCreator, AnxImpact, AnxTargeting, AnxRules, AnxRuleAgents, AnxHistory, AnxCatalog, AnxInsights, AnxAmc, AnxLogs, AnxSchedule,
  AnxTeam, AnxBi, AnxSearch, AnxDayParting,
  AnxPin, AnxPinSolid, AnxChevronDown as ChevronDown, AnxChevronRight as ChevronRight, AnxSettings as Settings,
  AnxLink as Link, AnxIntegrations as Plug, AnxTeam as Users, AnxBilling as CreditCard, AnxLogs as ScrollText,
  AnxUser as User, AnxLogout as LogOut, AnxConfiguration as SlidersHorizontal,
} from "@/components/icons";
import { cn } from "@/lib/utils";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  useSidebar
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MarketplaceSelector } from "./MarketplaceSelector";

import { AanOutlineIcon } from "@/components/aan/AanOutlineIcon";
import { useTheme } from "@/contexts/ThemeContext";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { AnarixLogo } from "@/components/branding/AnarixLogo";
import { useSession } from "@/contexts/SessionContext";
import { useMarketplace } from "@/contexts/MarketplaceContext";

import { AanWord } from "@/components/aan/AanWord";
interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
}
interface NavGroup {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
}

/** Pages that stand on their own at the top of the nav, outside any group. */
const standaloneItems: NavItem[] = [
  { title: "Glance", url: "/glance", icon: AnxGlance },
  { title: "Signals", url: "/signals", icon: AnxSignals },
];

// Order: Profitability, Catalog, Advertising, Automation, Day Parting, Business Intelligence, AMC. AMC is Amazon-only
// (navGroupsFor drops it on other marketplaces).
const navigationGroups: NavGroup[] = [{
  label: "Profitability",
  icon: AnxProfitLoss,
  items: [
    { title: "Dashboard", url: "/profitability/dashboard", icon: AnxDashboard },
    { title: "Trends", url: "/profitability/trends", icon: AnxTrends },
    { title: "Profit & Loss", url: "/profitability/pnl", icon: AnxProfitLoss },
    { title: "COGS", url: "/profitability/cogs", icon: AnxUploadCogs },
    { title: "Geographical Data", url: "/profitability/geo", icon: AnxGeo },
  ]
}, {
  label: "Catalog",
  icon: AnxCatalog,
  items: [
    { title: "Products", url: "/catalog/products", icon: AnxCatalog },
    { title: "Creative Lab", url: "/catalog/creative-lab", icon: AnxInsights },
  ]
}, {
  label: "Advertising",
  icon: AnxAdvertising,
  items: [
    { title: "Campaign Manager", url: "/advertising/campaigns", icon: AnxCampaignManager },
    { title: "Campaign Creator", url: "/advertising/campaign-creator", icon: AnxCampaignCreator },
    { title: "Impact Analysis", url: "/advertising/impact", icon: AnxImpact },
    { title: "Targeting Actions", url: "/advertising/targeting", icon: AnxTargeting },
  ]
}, {
  label: "Automation",
  icon: AnxRules,
  items: [
    { title: "Rule Agents", url: "/advertising/rules/agents", icon: AnxRuleAgents },
    { title: "Applied Rules", url: "/advertising/rules/applied", icon: AnxRules },
    { title: "Rules History", url: "/advertising/rules/history", icon: AnxHistory },
  ]
}, {
  label: "Day Parting",
  icon: AnxDayParting,
  items: [
    { title: "Day Parting", url: "/dayparting", icon: AnxDayParting },
    { title: "Scheduled Jobs", url: "/dayparting/scheduled", icon: AnxSchedule },
  ]
}, {
  label: "Business Intelligence",
  icon: AnxBi,
  items: [
    { title: "Brand SOV", url: "/bi/brand-sov", icon: AnxBi },
    { title: "Keyword Tracker", url: "/bi/keyword-tracker", icon: AnxSearch },
    { title: "Keyword SOV", url: "/bi/keyword-sov", icon: AnxBi },
    { title: "Product SOV", url: "/bi/product-sov", icon: AnxCatalog },
  ]
}, {
  label: "AMC",
  icon: AnxAmc,
  items: [
    { title: "Queries", url: "/amc/queries", icon: AnxAmc },
    { title: "Executed Queries", url: "/amc/executed", icon: AnxLogs },
    { title: "Schedules", url: "/amc/schedules", icon: AnxSchedule },
    { title: "Audiences", url: "/amc/audiences", icon: AnxTeam },
    { title: "Created Audiences", url: "/amc/created-audiences", icon: AnxTeam },
    { title: "Instances", url: "/amc/instances", icon: AnxDashboard },
  ]
}];

/** The groups a marketplace shows: AMC (Amazon Marketing Cloud) exists only on Amazon. */
export function navGroupsFor(isAmazon: boolean): NavGroup[] {
  return isAmazon ? navigationGroups : navigationGroups.filter((g) => g.label !== "AMC");
}

export { navigationGroups, standaloneItems };
export type { NavItem, NavGroup };

export function AppSidebar() {
  const { state, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useSession();
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : "Guest";
  const initials = user ? `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() || "?" : "?";
  const logout = () => {
    signOut();
    navigate("/login", { replace: true });
  };
  const currentPath = location.pathname;
  // (the Ann pill navigates to /aan via react-router; "Ask Ann" is only the minimized Ann)
  // theme toggle moved to Floating Action Island
  // Collapsed, hovering the rail opens the whole nav over the page ("peek"); leaving folds it back.
  const [peek, setPeek] = useState(false);
  // The pin's press-in plays only when the user pins (clicks the pin), not every time the nav mounts on a page change.
  const [justPinned, setJustPinned] = useState(false);
  const peekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuOpen = useRef(false); // a profile menu portals outside the rail: don't fold while it's open
  const clearPeekTimer = () => { if (peekTimer.current) { clearTimeout(peekTimer.current); peekTimer.current = null; } };
  const onRailEnter = useCallback(() => {
    if (!collapsed) return;
    clearPeekTimer();
    peekTimer.current = setTimeout(() => setPeek(true), 120);
  }, [collapsed]);
  const onRailLeave = useCallback(() => {
    clearPeekTimer();
    if (menuOpen.current) return;
    peekTimer.current = setTimeout(() => setPeek(false), 200);
  }, []);
  useEffect(() => () => clearPeekTimer(), []);
  useEffect(() => { if (!collapsed) setPeek(false); }, [collapsed]);
  useEffect(() => { setPeek(false); }, [currentPath]);
  const compact = collapsed && !peek;
  const onMenuOpenChange = (open: boolean) => {
    menuOpen.current = open;
    if (!open) onRailLeave();
  };

  // Up to two sections open at a time: opening a third closes the one opened longest ago. The page's own group opens.
  const groupFor = (path: string) => navigationGroups.find(g => g.items.some(item => path.startsWith(item.url)))?.label ?? null;
  const MAX_OPEN = 2;
  const withOpen = (list: string[], label: string) => [...list.filter(l => l !== label), label].slice(-MAX_OPEN);
  const [openSections, setOpenSections] = useState<string[]>(() => [groupFor(currentPath) ?? "Profitability"]);

  useEffect(() => {
    const g = groupFor(currentPath);
    if (g) setOpenSections(prev => (prev.includes(g) ? prev : withOpen(prev, g)));
  }, [currentPath]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSection = (label: string) => setOpenSections(prev => (prev.includes(label) ? prev.filter(l => l !== label) : withOpen(prev, label)));
  const isOpen = (label: string) => openSections.includes(label);

  const isActive = (path: string) => currentPath.startsWith(path);

  // Geographical Data and Creative Lab only show while preview pages are on (Preferences › Developer).
  const previewPages = usePreviewPages();
  const { isAmazon } = useMarketplace();
  const shownGroups = navGroupsFor(isAmazon);
  const filteredGroups = previewPages ? shownGroups : shownGroups.map((g) => ({ ...g, items: g.items.filter((i) => !isPreviewUrl(i.url)) }));

  return (
    <Sidebar
      data-app-sidebar=""
      data-peek={peek ? "" : undefined}
      peek={peek}
      onMouseEnter={onRailEnter}
      onMouseLeave={onRailLeave}
      className={cn(
        "overflow-hidden rounded-r-2xl border-r border-sidebar-border bg-sidebar transition-all duration-200",
        compact ? "w-14" : "w-[--sidebar-width]",
        peek && "!w-[--sidebar-width] z-40 shadow-[var(--k-shadow-e3,0_12px_32px_rgba(0,0,0,0.12))]",
      )}
      collapsible="icon"
    >
      {/* overflow-hidden defeats shadcn SidebarContent's default overflow-auto so
          header/Ann/marketplace/footer stay pinned and only the nav-groups
          section scrolls (critical for tablet portrait viewports). */}
      <SidebarContent className="flex flex-col h-full overflow-hidden">
        {/* Header: logo left + toggle right; compact, a bigger symbol with the toggle under it (like Ann's rail) */}
        <div className={cn(
          "flex border-b border-border/30 shrink-0",
          compact ? "flex-col items-center gap-1 px-0 pb-2 pt-2.5" : "h-14 items-center justify-between pl-4 pr-2.5"
        )}>
          {compact ? (
            <>
              {/* No expand icon on the rail: hovering opens the nav, and the (bigger) logo pins it open. */}
              <button onClick={toggleSidebar} aria-label="Expand sidebar" className="flex items-center justify-center rounded-md">
                <AnarixLogo variant="symbol" className="h-auto w-[50px] max-w-none" />
              </button>
            </>
          ) : (
            <>
              <AnarixLogo variant="full" className="h-9 w-auto" />
              <button
                onClick={() => { if (peek) setJustPinned(true); toggleSidebar(); }}
                aria-label={peek ? "Pin sidebar open" : "Unpin sidebar"}
                aria-pressed={!peek}
                title={peek ? "Pin sidebar open" : "Unpin sidebar"}
                className={cn(
                  "flex items-center justify-center h-8 w-8 rounded-md hover:bg-sidebar-accent transition-colors",
                  // Pinned open: the pin shows in primary; while the rail is only hover-peeking it's a quiet pin to keep it open.
                  peek ? "text-muted-foreground hover:text-foreground" : "text-primary-text",
                )}
              >
                {/* Pinned: a solid pin that presses in (keyed, so the motion replays on each pin); peeking: the outline pin. */}
                {peek ? <AnxPin key="pin-out" className="h-4 w-4" /> : <AnxPinSolid key="pin-in" className={cn("h-4 w-4", justPinned && "nav-pin-in")} onAnimationEnd={() => setJustPinned(false)} />}
              </button>
            </>
          )}
        </div>

        {/* Marketplace Selector */}
        <MarketplaceSelector compact={compact} />

        <div className="mx-3 border-t border-border/30" />

        {/* Ann Button — slim pill */}
        <div className={cn("shrink-0", compact ? "px-1 py-2" : "px-3 py-2")}>
          {!compact ? (
            <button
              onClick={e => { e.stopPropagation(); e.preventDefault(); navigate("/aan"); }}
              className="k-inset group relative w-full flex items-center gap-2.5 h-10 rounded-full border border-border/60 bg-surface pl-2 pr-3 text-sm font-semibold text-foreground hover:border-primary/40 transition-all"
            >
              <div className="absolute inset-0 rounded-full aan-gradient opacity-0 group-hover:opacity-[0.06] transition-opacity" />
              <AanOutlineIcon className="h-6 w-6" />
              <span><AanWord /></span>
            </button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={e => { e.stopPropagation(); e.preventDefault(); navigate("/aan"); }}
                  className="group relative flex items-center justify-center rounded-md h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors"
                >
                  <AanOutlineIcon className="h-[22px] w-[22px]" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right"><AanWord /></TooltipContent>
            </Tooltip>
          )}
        </div>

        <div className="mx-3 border-t border-border/30" />

        {/* Standalone pages */}
        <div className={cn("shrink-0 py-1", compact ? "px-1 space-y-1" : "")}>
          {standaloneItems.map(item =>
            !compact ? (
              <NavLink
                key={item.url}
                to={item.url}
                className={cn(
                  "flex items-center gap-2.5 rounded-md mx-1 px-3 py-2 text-sm font-semibold transition-colors",
                  isActive(item.url)
                    ? "k-nav-active bg-selected text-primary-text font-semibold cursor-default hover:!bg-selected hover:!text-primary-text"
                    : "text-foreground hover:bg-sidebar-accent"
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.title}</span>
              </NavLink>
            ) : (
              <Tooltip key={item.url}>
                <TooltipTrigger asChild>
                  <NavLink
                    to={item.url}
                    className={cn(
                      "flex items-center justify-center rounded-md p-2 transition-colors",
                      isActive(item.url) ? "bg-primary/10 text-primary-text cursor-default hover:!bg-primary/10 hover:!text-primary-text" : "text-sidebar-foreground hover:bg-sidebar-accent"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                  </NavLink>
                </TooltipTrigger>
                <TooltipContent side="right">{item.title}</TooltipContent>
              </Tooltip>
            )
          )}
        </div>

        <div className="mx-3 border-t border-border/30" />

        {/* Navigation Groups */}
        <div className="flex-1 overflow-auto py-1 [mask-image:linear-gradient(to_bottom,black_calc(100%-20px),transparent)]">
          {filteredGroups.map(group => (
            <SidebarGroup key={group.label} className="py-0.5">
              {!compact ? (
                <Collapsible open={isOpen(group.label)} onOpenChange={() => toggleSection(group.label)}>
                  <CollapsibleTrigger asChild>
                    <SidebarGroupLabel className={cn(
                      "mx-1 flex h-9 cursor-pointer items-center justify-between rounded-md px-3 text-sm font-semibold text-foreground transition-colors hover:bg-sidebar-accent",
                      group.items.some((item) => isActive(item.url)) && !isOpen(group.label) && "text-primary-text",
                    )}>
                      <span className="flex items-center gap-2.5"><group.icon className="h-4 w-4 shrink-0" />{group.label}</span>
                      <ChevronRight className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]", isOpen(group.label) && "rotate-90")} />
                    </SidebarGroupLabel>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
                    <SidebarGroupContent>
                      <SidebarMenu className="space-y-px">
                        {group.items.map(item => (
                          <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton asChild>
                              <NavLink
                                to={item.url}
                                className={cn(
                                  "flex items-center gap-2.5 rounded-md pl-[47px] pr-2 py-1.5 text-sm transition-colors",
                                  isActive(item.url)
                                    ? "bg-selected text-primary-text font-semibold border-l-2 border-primary ml-0 pl-[45px] cursor-default hover:!bg-selected hover:!text-primary-text active:!bg-selected active:!text-primary-text"
                                    : "text-foreground hover:bg-sidebar-accent hover:text-foreground"
                                )}
                              >
                                <span>{item.title}</span>
                              </NavLink>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        ))}
                      </SidebarMenu>
                    </SidebarGroupContent>
                  </CollapsibleContent>
                </Collapsible>
              ) : (
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild>
                        <button
                          className={cn(
                            "flex items-center justify-center rounded-md p-2 transition-colors text-sidebar-foreground hover:bg-sidebar-accent",
                            group.items.some(item => isActive(item.url)) && "bg-primary/10 text-primary-text"
                          )}
                          aria-label={group.label}
                          onClick={() => { setOpenSections(prev => withOpen(prev, group.label)); setPeek(true); }}
                        >
                          <group.icon className="h-4 w-4" />
                        </button>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              )}
            </SidebarGroup>
          ))}
        </div>

        {/* Footer: Theme + Profile in single row */}
        <div data-sidebar-foot className="shrink-0 border-t border-border/30 px-2 py-2">
          {!compact ? (
            <div className="flex items-center gap-2">
              {/* Profile dropdown */}
              <DropdownMenu onOpenChange={onMenuOpenChange}>
                <DropdownMenuTrigger asChild>
                  <button className="flex flex-1 items-center gap-2 rounded-md px-1.5 py-1.5 text-sm hover:bg-sidebar-accent transition-colors min-w-0">
                    <Avatar className="h-7 w-7 shrink-0">
                      <AvatarFallback className="bg-primary/10 text-primary-text text-2xs font-semibold">{initials}</AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium text-foreground truncate">{fullName}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" className="w-[220px]">
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/appearance")}>
                    <Settings className="h-4 w-4" /><span>Preferences</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/accounts")}>
                    <Link className="h-4 w-4" /><span>Accounts</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/configuration")}>
                    <SlidersHorizontal className="h-4 w-4" /><span>Configuration</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/integrations")}>
                    <Plug className="h-4 w-4" /><span>Integrations</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/team")}>
                    <Users className="h-4 w-4" /><span>Team</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/billing")}>
                    <CreditCard className="h-4 w-4" /><span>Billing</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/logs")}>
                    <ScrollText className="h-4 w-4" /><span>Logs</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer">
                    <User className="h-4 w-4" /><span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer text-destructive" onClick={logout}>
                    <LogOut className="h-4 w-4" /><span>Logout</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <DropdownMenu onOpenChange={onMenuOpenChange}>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center justify-center rounded-md p-1.5 hover:bg-sidebar-accent transition-colors">
                    <Avatar className="h-7 w-7">
                      <AvatarFallback className="bg-primary/10 text-primary-text text-2xs font-semibold">{initials}</AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="right" align="end" className="w-[220px]">
                  <div className="px-2 py-1.5">
                    <p className="text-sm font-medium">{fullName}</p>
                    <p className="text-xs text-muted-foreground">{user?.email}</p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/appearance")}>
                    <Settings className="h-4 w-4" /><span>Preferences</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/accounts")}>
                    <Link className="h-4 w-4" /><span>Accounts</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/configuration")}>
                    <SlidersHorizontal className="h-4 w-4" /><span>Configuration</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/integrations")}>
                    <Plug className="h-4 w-4" /><span>Integrations</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/team")}>
                    <Users className="h-4 w-4" /><span>Team</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/billing")}>
                    <CreditCard className="h-4 w-4" /><span>Billing</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer" onClick={() => navigate("/settings/logs")}>
                    <ScrollText className="h-4 w-4" /><span>Logs</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer">
                    <User className="h-4 w-4" /><span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="flex items-center gap-2 cursor-pointer text-destructive" onClick={logout}>
                    <LogOut className="h-4 w-4" /><span>Logout</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>

      </SidebarContent>
    </Sidebar>
  );
}
