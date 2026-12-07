import { ReactNode, useEffect, useRef, lazy, Suspense, useCallback } from "react";
import { useScrollRestore } from "@/hooks/useScrollRestore";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { AanInboxPanel } from "@/components/aan/autonomous/AanInboxPanel";
import { useActivePanel } from "@/contexts/ActivePanelContext";
import { useTrial } from "@/contexts/TrialContext";
import { useBillingFlow } from "@/contexts/BillingFlowContext";
import { DataSyncingState } from "@/components/billing/DataSyncingState";
import { TrialExpiredState } from "@/components/billing/TrialExpiredState";
import { useMaintenance } from "@/contexts/MaintenanceContext";
import { useLocation } from "react-router-dom";
import UnderMaintenance from "@/pages/system/UnderMaintenance";
import { usePageMock } from "@/lib/mockStates";
import { MetricSkeleton, ChartSkeleton, TableSkeleton } from "@/components/ui/loading-skeletons";
import { EmptyState } from "@/components/kit/EmptyState";
import { cn } from "@/lib/utils";


const AanCopilotPanel = lazy(() => import("@/components/aan/AanCopilotPanel").then(m => ({ default: m.AanCopilotPanel })));

function LayoutInner({ children, fullBleed = false, showWhenLapsed = false }: { children: ReactNode; fullBleed?: boolean; showWhenLapsed?: boolean }) {
  const { dataPanel, aiPanel, hasAnyPanel, closeDataPanel } = useActivePanel();

  const { open, setOpen } = useSidebar();
  const { trial } = useTrial();
  const { billingFlowEnabled } = useBillingFlow();
  const { maintenanceMode } = useMaintenance();
  // Preferences is where these mock states are switched off, so no state may ever cover it.
  const onPreferences = useLocation().pathname.startsWith("/settings/appearance");
  const blockable = !showWhenLapsed && !onPreferences;
  const showMaintenance = maintenanceMode && !onPreferences;
  const pageMock = usePageMock();
  const showLoading = pageMock === "loading" && !onPreferences;
  const showEmpty = pageMock === "empty" && !onPreferences;
  const showSyncOverlay = billingFlowEnabled && trial === "syncing" && blockable;
  const showExpiredOverlay = billingFlowEnabled && trial === "expired" && blockable;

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
      <AppSidebar />
      <div data-panel-host className="relative flex flex-1 min-w-0 h-screen overflow-hidden">
        <main
          ref={mainRef}
          className={cn(
            "flex-1 overflow-auto bg-background min-h-0 min-w-0",
            !fullBleed && "p-6"
          )}
          onClick={handleMainClick}
        >
          {showMaintenance ? (
            <div className={cn("h-full", !fullBleed && "-m-6 h-[calc(100%+3rem)]")}><UnderMaintenance embedded /></div>
          ) : showSyncOverlay ? (
            <DataSyncingState />
          ) : showExpiredOverlay ? (
            <TrialExpiredState />
          ) : showLoading ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <MetricSkeleton key={i} />)}</div>
              <ChartSkeleton />
              <TableSkeleton rows={6} />
            </div>
          ) : showEmpty ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-border bg-card"><EmptyState /></div>
          ) : (
            children
          )}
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

export function AppLayout({ children, fullBleed, showWhenLapsed }: AppLayoutProps) {
  return (
    <SidebarProvider defaultOpen={true}>
      <LayoutInner fullBleed={fullBleed} showWhenLapsed={showWhenLapsed}>{children}</LayoutInner>
    </SidebarProvider>
  );
}

