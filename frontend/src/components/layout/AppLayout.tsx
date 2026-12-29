import { ReactNode, useEffect, useRef, lazy, Suspense, useCallback, memo } from "react";
import { useScrollRestore } from "@/hooks/useScrollRestore";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { AanInboxPanel } from "@/components/aan/autonomous/AanInboxPanel";
import { useActivePanel } from "@/contexts/ActivePanelContext";
import { cn } from "@/lib/utils";
import { StateGate } from "@/components/states/StateGate";
import { useSpecimen } from "@/components/design-system/specimen-context";


/** The nav takes no props: memo keeps a page's own state changes (a KPI pick, ticking rows) from re-rendering the whole
 *  nav. It still updates from its own contexts (route, sidebar, marketplace). */
const Nav = memo(AppSidebar);

const AanCopilotPanel = lazy(() => import("@/components/aan/AanCopilotPanel").then(m => ({ default: m.AanCopilotPanel })));

function LayoutInner({ children, fullBleed = false, showWhenLapsed = false }: { children: ReactNode; fullBleed?: boolean; showWhenLapsed?: boolean }) {
  const { dataPanel, aiPanel, hasAnyPanel, closeDataPanel } = useActivePanel();

  const { open, setOpen } = useSidebar();
  const autoCollapsedRef = useRef(false);
  const prevHasPanelRef = useRef(hasAnyPanel);

  const showInboxPanel = dataPanel === "aan-inbox";
  const showCopilot = aiPanel === "copilot";

  // Close data panels (productDetail, periodBreakdown) when clicking main content
  const isClosableDataPanel = dataPanel === "productDetail" || dataPanel === "periodBreakdown";

  const handleMainClick = useCallback(() => {
    if (isClosableDataPanel) {
      closeDataPanel();
    }
  }, [isClosableDataPanel, closeDataPanel]);

  useEffect(() => {
    const panelJustOpened = hasAnyPanel && !prevHasPanelRef.current;
    const panelJustClosed = !hasAnyPanel && prevHasPanelRef.current;

    if (panelJustOpened && open) {
      autoCollapsedRef.current = true;
      setOpen(false);
    } else if (panelJustClosed && autoCollapsedRef.current) {
      autoCollapsedRef.current = false;
      setOpen(true);
    }

    prevHasPanelRef.current = hasAnyPanel;
  }, [hasAnyPanel, open, setOpen]);

  // Tablet portrait: auto-collapse sidebar to icon rail once on first entry
  // into portrait. After that, user toggles win — we don't clobber them.
  const portraitAppliedRef = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (document.documentElement.getAttribute("data-view") !== "tablet") return;
    const mq = window.matchMedia("(orientation: portrait)");
    const apply = () => {
      if (mq.matches && !portraitAppliedRef.current) {
        portraitAppliedRef.current = true;
        setOpen(false);
      } else if (!mq.matches) {
        // Reset so re-entering portrait collapses again.
        portraitAppliedRef.current = false;
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [setOpen]);

  const showAnyPanel = showInboxPanel || showCopilot;

  const handleBackdropClick = useCallback(() => {
    if (isClosableDataPanel || showInboxPanel) {
      closeDataPanel();
    }
  }, [isClosableDataPanel, showInboxPanel, closeDataPanel]);

  // Back returns to where you were in the page (§15).
  const mainRef = useRef<HTMLElement>(null);
  useScrollRestore(mainRef);

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden">
      <Nav />
      <div data-panel-host className="relative flex flex-1 min-w-0 h-screen overflow-hidden">
        <main
          ref={mainRef}
          className={cn(
            // the scrollbar's space is always kept, so nothing shifts when a page grows long enough to scroll
            "flex-1 overflow-auto bg-background min-h-0 min-w-0 [scrollbar-gutter:stable]",
            // the page ends level with the line above the profile in the left nav (its footer is 64px)
            !fullBleed && "p-6 pb-[64px]"
          )}
          onClick={handleMainClick}
        >
          <StateGate fullBleed={fullBleed} lapsedOk={showWhenLapsed}>{children}</StateGate>
        </main>
        {showAnyPanel && (
          <div
            data-panel-backdrop
            className="absolute inset-0 z-20 bg-foreground/20 hidden"
            onClick={handleBackdropClick}
            aria-hidden="true"
          />
        )}
        {showInboxPanel && <AanInboxPanel />}
        {showCopilot && <Suspense fallback={null}><AanCopilotPanel /></Suspense>}
      </div>
    </div>
  );
}

interface AppLayoutProps {
  children: ReactNode;
  /** Drop the content padding so the page fills the content area edge to edge (the pages ported from anarix-ui). */
  fullBleed?: boolean;
  /** Keep showing the page while the trial is syncing or expired (the billing pages, which are how you get out of it). */
  showWhenLapsed?: boolean;
}

/** Every page mounts its own layout, so the collapsed nav is read back from the cookie the sidebar writes. */
const sidebarStartsOpen = () => typeof document === "undefined" || !document.cookie.includes("sidebar:state=false");

export function AppLayout({ children, fullBleed, showWhenLapsed }: AppLayoutProps) {
  // on the design system page a page is shown on its own, without the app around it
  if (useSpecimen()) return <>{children}</>;
  return (
    <SidebarProvider defaultOpen={sidebarStartsOpen()}>
      <LayoutInner fullBleed={fullBleed} showWhenLapsed={showWhenLapsed}>{children}</LayoutInner>
    </SidebarProvider>
  );
}

