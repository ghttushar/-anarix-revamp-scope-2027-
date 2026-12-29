import { mockRequest } from "@/lib/mockApi";
import { useState, useRef, useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AnxRefresh as RefreshCw, AnxInsights as Lightbulb, AnxGrip as GripVertical, AnxBell as Bell, AnxSun as Sun, AnxMoon as Moon,
  AnxInbox as Inbox,
} from "@/components/icons";
import { useTheme } from "@/contexts/ThemeContext";
import { originFromEvent } from "@/lib/theme-transition";

import { AanGlyph } from "@/components/aan/AanGlyph";
import { AanMascot } from "@/components/aan/AanMascot";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { useInsights } from "@/components/insights";
import { toast } from "@/lib/toast";
import { useActivePanel } from "@/contexts/ActivePanelContext";
import { useAan } from "@/components/aan/AanContext";
import { KeyboardShortcutsDialog } from "@/components/shortcuts/KeyboardShortcutsDialog";
import { LegacyNotificationsDrawer, useLegacyUnreadNotifications } from "@legacy/shell/notifications-bridge";
import { IslandBell } from "@/components/notifications/IslandBell";
import { GlideTooltipGroup } from "@/components/motion/GlideTooltip";

import { AanWord } from "@/components/aan/AanWord";
import { SimulationChip } from "@/components/settings/SimulationChip";
import { SecondaryColourButton } from "@/components/settings/SecondaryColourPicker";
import { useColourVision } from "@/lib/cvd/store";
import { useSecondary } from "@/lib/secondaryColour";
interface ActionItem {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: (e?: React.MouseEvent<HTMLElement>) => void;
  highlight?: boolean;
  badge?: number;
  alwaysShowLabel?: boolean;
}

const hiddenRoutes = ["/login", "/signup", "/verify-email", "/forgot-password", "/onboarding", "/settings", "/advertising/campaign-creator", "/advertising/rules/new"];

export function FloatingActionIsland() {
  const { onIsland: secondaryOnIsland } = useSecondary();
  const { profile: simulating } = useColourVision();
  const isTabletView = false;
  const [isExpanded, setIsExpanded] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  // While the island is dragged the whole page shows the grabbing hand (index.css html[data-dragging]). A flag on <html>,
  // not "body:has([data-dragging])": that :has made every DOM change anywhere restyle the entire page.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-dragging", isDragging);
    return () => document.documentElement.removeAttribute("data-dragging");
  }, [isDragging]);
  const dragRef = useRef<{ startX: number; startY: number; startPosX: number; startPosY: number; pointerId: number; el: HTMLElement } | null>(null);
  const tabletIdleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { openCopilot, mode } = useAan();
  const { criticalCount: insightsCriticalCount } = useInsights();
  const unreadNotifications = useLegacyUnreadNotifications();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const { setDataPanel } = useActivePanel();
  const isDark = resolvedTheme === "dark";
  

  const scheduleTabletCollapse = useCallback(() => {
    if (!isTabletView) return;
    if (tabletIdleTimer.current) clearTimeout(tabletIdleTimer.current);
    tabletIdleTimer.current = setTimeout(() => setIsExpanded(false), 4000);
  }, [isTabletView]);

  const handleDragStart = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget.closest("[data-island]") as HTMLElement)?.getBoundingClientRect();
    if (!rect) return;
    const target = e.currentTarget;
    try { target.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPosX: rect.left + rect.width / 2,
      startPosY: rect.top,
      pointerId: e.pointerId,
      el: target,
    };
    const handleMove = (ev: PointerEvent) => {
      if (!dragRef.current || ev.pointerId !== dragRef.current.pointerId) return;
      setPosition({
        x: dragRef.current.startPosX + (ev.clientX - dragRef.current.startX),
        y: dragRef.current.startPosY + (ev.clientY - dragRef.current.startY),
      });
    };
    const handleUp = (ev: PointerEvent) => {
      if (!dragRef.current || ev.pointerId !== dragRef.current.pointerId) return;
      try { dragRef.current.el.releasePointerCapture(dragRef.current.pointerId); } catch { /* ignore */ }
      setIsDragging(false);
      dragRef.current = null;
      target.removeEventListener("pointermove", handleMove);
      target.removeEventListener("pointerup", handleUp);
      target.removeEventListener("pointercancel", handleUp);
    };
    target.addEventListener("pointermove", handleMove);
    target.addEventListener("pointerup", handleUp);
    target.addEventListener("pointercancel", handleUp);
  }, []);

  // Preferences keeps the island: its Developer tab fires toasts and notifications, which come out of the island.
  const shouldHide = location.pathname !== "/settings/appearance" && hiddenRoutes.some((route) => location.pathname.startsWith(route));
  // the developer tools (secondary colour, colour vision simulation) follow the person everywhere, so they get a small pill of their own
  if (shouldHide) {
    if (!secondaryOnIsland && !simulating) return null;
    return (
      <div className="fixed left-1/2 z-[60] -translate-x-1/2" style={{ bottom: location.pathname.startsWith("/advertising/") ? "80px" : "var(--island-bottom, 24px)" }}>
        {/* data-island: toasts rise from behind this pill, as they do from the action island. On an inner element, because
            the toaster animates its transform. */}
        <div data-island className="flex items-center rounded-full border-2 border-primary/40 bg-card px-1.5 py-1 shadow-lg">
          {secondaryOnIsland && <GlideTooltipGroup side="top" className="flex items-center"><SecondaryColourButton island /></GlideTooltipGroup>}
          <SimulationChip />
        </div>
      </div>
    );
  }


  const toggleTabletExpand = () => {
    setIsExpanded((v) => {
      const next = !v;
      if (next) scheduleTabletCollapse();
      return next;
    });
  };

  const themeAction: ActionItem = {
    icon: isDark ? Sun : Moon,
    label: isDark ? "Light mode" : "Dark mode",
    onClick: (e) => setTheme(isDark ? "light" : "dark", originFromEvent(e)),
  };

  // anarix-ui's notification centre (Signals has its own place in the sidebar).
  const notificationsAction: ActionItem = {
    icon: Bell,
    label: "Notifications",
    onClick: () => setNotificationsOpen((v) => !v),
    badge: unreadNotifications,
  };

  // The notification bell is its own component (IslandBell): it plays the incoming-notification animation and toast.
  void notificationsAction;
  const appActions: ActionItem[] = [
    { icon: RefreshCw, label: "Refresh", onClick: () => { window.dispatchEvent(new Event("anx:app-refresh")); void mockRequest().then(() => toast.success("Data refreshed", { description: "Showing the latest numbers." })); } },
    themeAction,
  ];



  const actions = appActions;

  const style: React.CSSProperties = position
    ? { left: `${position.x}px`, top: `${position.y}px`, transform: "translateX(-50%)" }
    // a flow's step footer raises --island-bottom so the island floats just above it, clear of the step counter
    : { left: "50%", bottom: "var(--island-bottom, 24px)", transform: "translateX(-50%)" };

  return (
    <>
    <div
      className="fixed z-[60]" /* app < toasts (55) < island: toasts rise from behind it */
      style={style}
    >
      {/* Invisible expanded hit area */}
      <div className={cn("relative", isExpanded ? "p-4 -m-4" : "")}>
        <div
          data-island
          data-dragging={isDragging || undefined}
          data-tour-id="island"
          className={cn(
            // hover doesn't expand the island, it glows
            "k-island bg-card/95 backdrop-blur-md border-2 border-primary/40 rounded-full shadow-lg transition-[box-shadow,border-color] duration-300 ease-out",
            "hover:border-primary/70 hover:shadow-[0_0_0_4px_hsl(var(--primary)/0.12),0_0_22px_4px_hsl(var(--primary)/0.35)]",
            isExpanded ? "px-1.5 py-1" : "px-1.5 py-1",
            isDragging && "cursor-grabbing"
          )}
        >
          <div className="flex items-center gap-1">
            <button
              onPointerDown={handleDragStart}
              style={{ touchAction: "none" }}
              className="h-6 w-5 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-hover transition-colors cursor-grab active:cursor-grabbing shrink-0"
              title="Drag to reposition"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
            {isTabletView && (
              <button
                type="button"
                onClick={toggleTabletExpand}
                className="h-6 w-6 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-hover transition-colors shrink-0"
                title={isExpanded ? "Collapse" : "Expand"}
                aria-label={isExpanded ? "Collapse action island" : "Expand action island"}
              >
                <span className={cn("inline-block transition-transform duration-turn", isExpanded ? "rotate-180" : "")}>
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>
                </span>
              </button>
            )}
            <div className="h-4 w-px bg-border" />
            {/* On Rule Agents, Ann lives in the page's own composer instead (the mascot flies there via layoutId). */}
            {mode !== "copilot" && !location.pathname.startsWith("/advertising/rules/agents") && (
              <button
                type="button"
                onClick={openCopilot}
                className="k-inset group flex items-center gap-2.5 h-8 pl-0.5 pr-2.5 rounded-full bg-card border border-border shadow-sm hover:shadow-md hover:border-primary/40 transition-all"
                title="Ask Ann"
              >
                <span className="-my-1 flex shrink-0">{/* bigger mascot overflows the pill a touch instead of making it taller */}<AanMascot size={38} state="idle" interactive floating layoutId="aan-island-mascot" /></span>
                <span className="text-xs font-medium text-primary-text whitespace-nowrap">Ask <AanWord /></span>
              </button>
            )}
            <GlideTooltipGroup side="top" className="flex items-center gap-0.5">
              <IslandBell
                unread={unreadNotifications}
                open={notificationsOpen}
                onToggle={() => { setNotificationsOpen((v) => !v); scheduleTabletCollapse(); }}
                onOpen={() => setNotificationsOpen(true)}
                showLabel={isExpanded}
              />
              {actions.map((action, index) => {
                return (
                <Button
                  key={index}
                  variant="ghost"
                  size="sm"
                  onClick={(e) => { action.onClick(e); scheduleTabletCollapse(); }}
                  data-glide-tip={action.label}
                  className={cn(
                    "rounded-full transition-all duration-200 relative h-8",
                    (isExpanded || action.alwaysShowLabel) ? "px-2.5 gap-1.5" : "px-1.5",
                    action.highlight && "text-destructive"
                  )}
                >
                  <action.icon className="!h-[22px] !w-[22px] shrink-0" />
                  {(isExpanded || action.alwaysShowLabel) && (
                    <span className="text-xs whitespace-nowrap animate-in fade-in duration-200">{action.label}</span>
                  )}
                  {action.badge && action.badge > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-2xs font-bold text-destructive-foreground">
                      {action.badge}
                    </span>
                  )}
                </Button>
                );
              })}
            </GlideTooltipGroup>

            {secondaryOnIsland && <GlideTooltipGroup side="top" className="flex items-center"><SecondaryColourButton island /></GlideTooltipGroup>}
            <SimulationChip />

            {/* shortcuts stay on the island at all times */}
            {(
              <GlideTooltipGroup side="top" className="flex h-8 items-center border-l border-border pl-1.5">
                <button
                  type="button"
                  data-tour-id="island-shortcuts"
                  onClick={() => setShortcutsOpen(true)}
                  data-glide-tip="Keyboard shortcuts"
                  aria-label="Keyboard shortcuts"
                  className="flex h-7 cursor-pointer items-center justify-center rounded-full bg-muted px-2.5 text-muted-foreground transition-colors hover:bg-hover hover:text-primary-text"
                >
                  <kbd className="font-sans text-2xs font-medium leading-none">⌘K</kbd>
                </button>
              </GlideTooltipGroup>
            )}
          </div>
        </div>
      </div>
    </div>
    <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    <LegacyNotificationsDrawer open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
    </>
  );
}
