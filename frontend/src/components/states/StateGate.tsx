import { useEffect, useRef, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useTrial } from "@/contexts/TrialContext";
import { useBillingFlow } from "@/contexts/BillingFlowContext";
import { useMaintenance } from "@/contexts/MaintenanceContext";
import { readPageMock, startBoot, useEffectivePageMock } from "@/lib/mockStates";
import { toast } from "@/lib/toast";
import { AanMascot } from "@/components/aan/AanMascot";
import { BrandBadge, ShopifyIcon } from "@/components/layout/MarketplaceMark";
import { cn } from "@/lib/utils";
import { EASE, PRESS_SCALE } from "@/lib/motion";
import { SyncingStage, TikTokMark } from "./SyncingStage";
import { PlanExpiredStage } from "./PlanExpiredStage";
import { MaintenanceStage } from "./MaintenanceStage";
import { NotFoundStage } from "./NotFoundStage";
import { DataVeil } from "./DataVeil";
import { DotCanvas } from "./DotCanvas";
import { Ink } from "./parts";
import { useSpecimen } from "@/components/design-system/specimen-context";

const LOADING_TOAST = "page-mock-loading";

/** Preferences is where the mock states are switched off, so nothing may ever cover it. */
export function useOnPreferences() {
  return useLocation().pathname.startsWith("/settings/appearance");
}

/**
 * What the content area shows, in order: data syncing → plan expired → maintenance → loading / empty → the page.
 *  - syncing, expired, maintenance: the page is replaced on every route (the sidebar and profile stay usable).
 *  - error 404 (mock): the page is replaced by the not-found screen.
 *  - partial: some data regions keep their data, the others say nothing was found for this range.
 *  - loading, empty: the page renders and works; only its data regions are veiled (DataVeil). Loading also plays for a
 *    moment on every full page load (see lib/mockStates boot), then the data rises in.
 */
export function StateGate(props: StateGateProps) {
  // on the design system page the page is always shown as it is; its states have samples of their own
  if (useSpecimen()) return <>{props.children}</>;
  return <Gate {...props} />;
}

interface StateGateProps { children: ReactNode; fullBleed?: boolean; lapsedOk?: boolean }

function Gate({ children, fullBleed = false, lapsedOk = false }: StateGateProps) {
  const { trial } = useTrial();
  const { billingFlowEnabled } = useBillingFlow();
  const { maintenanceMode } = useMaintenance();
  const pageMock = useEffectivePageMock();
  const exempt = useOnPreferences();
  const pageRef = useRef<HTMLDivElement>(null);
  // the boot clock starts when the first data region is veiled (DataVeil); this is the fallback for pages without one
  useEffect(() => { const t = window.setTimeout(startBoot, 1500); return () => window.clearTimeout(t); }, []);

  // accounts stay reachable while data syncs, so gaps found at onboarding can be fixed straight away
  const onAccounts = useLocation().pathname.startsWith("/settings/accounts");
  const syncing = !exempt && !onAccounts && !lapsedOk && billingFlowEnabled && trial === "syncing";
  const expired = !exempt && !lapsedOk && billingFlowEnabled && trial === "expired";
  const maintenance = !exempt && maintenanceMode;
  const notFound = !exempt && pageMock === "notFound";
  const blocking = syncing || expired || maintenance || notFound;
  const veil = !exempt && !blocking && pageMock !== "notFound" ? pageMock : null;

  // Loading: one constant toast while it's on (also on Preferences when the switch is on, but not for the boot there).
  const loadingOn = pageMock === "loading" && !blocking && !(exempt && readPageMock() === null);
  const wasLoading = useRef(false);
  useEffect(() => {
    if (loadingOn) {
      wasLoading.current = true;
      toast.loading("Your data is loading", { id: LOADING_TOAST, description: "Explore freely; numbers drop in as they land." });
    } else if (wasLoading.current) {
      wasLoading.current = false;
      if (blocking) toast.dismiss(LOADING_TOAST);
      else toast.success("Data's in", { id: LOADING_TOAST, description: "Fresh numbers, right where you'd expect them.", duration: 2400 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingOn]);
  useEffect(() => () => { if (wasLoading.current) toast.dismiss(LOADING_TOAST); }, []);

  const pad = !fullBleed ? "-mx-6 -mt-6 -mb-24 min-h-[calc(100%+7.5rem)] p-6" : "min-h-full p-6";

  if (blocking)
    return (
      <div className={cn("flex", pad)}>
        {syncing ? <SyncingStage /> : expired ? <PlanExpiredStage /> : maintenance ? <MaintenanceStage /> : <NotFoundStage />}
      </div>
    );

  return (
    <div ref={pageRef} className="contents" data-st-mode={veil ?? undefined}>
      {veil === "empty" && <EmptyBanner />}
      {children}
      {veil && <DataVeil root={pageRef} mode={veil} />}
    </div>
  );
}

const MARKETS = [
  { key: "amazon", name: "Amazon", icon: <BrandBadge brand="amazon" selected size={18} /> },
  { key: "walmart", name: "Walmart", icon: <BrandBadge brand="walmart" selected size={16} /> },
  { key: "shopify", name: "Shopify", icon: <ShopifyIcon size={18} color="#95BF47" /> },
  { key: "tiktok", name: "TikTok Shop", icon: <span className="text-foreground"><TikTokMark size={16} /></span> },
];

/** Empty: one hero strip at the top of every page, with a tile per marketplace. */
export function EmptyBanner() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  return (
    <motion.section
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="relative isolate mb-4 flex flex-wrap items-center gap-x-6 gap-y-4 overflow-hidden rounded-2xl border border-border bg-card px-6 pb-5 pt-5"
      aria-label="No account connected"
    >
      <DotCanvas mode="drift" tone="primary" className="-z-10" />
      <div aria-hidden className="absolute -left-16 -top-24 -z-10 h-64 w-64 rounded-full bg-[radial-gradient(circle,hsl(var(--primary)/0.14),transparent_65%)]" />
      {/* Ann peeking up from the bottom edge, in its own column */}
      <div aria-hidden className="relative -mb-5 hidden w-14 shrink-0 self-stretch sm:block">
      <motion.span
        aria-hidden
        className="absolute bottom-0 left-0"
        initial={reduce ? false : { y: "100%" }}
        animate={{ y: "34%" }}
        transition={{ duration: 0.6, delay: 0.25, ease: EASE }}
      >
        <AanMascot state="idle" size={54} />
      </motion.span>
      </div>
      <div className="min-w-[240px] flex-1">
        <p className="text-2xs font-medium uppercase tracking-wide text-muted-foreground">No account connected yet</p>
        <h2 className="mt-1 font-heading text-2xl font-semibold tracking-tight text-foreground">
          All dressed up, <Ink>no data</Ink> to go.
        </h2>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">
          Connect a marketplace and this page fills itself in. Until then, look around; everything's where it'll be.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MARKETS.map((m, i) => (
          <motion.button
            key={m.key}
            type="button"
            onClick={() => navigate("/settings/accounts")}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.15 + i * 0.06, ease: EASE }}
            whileHover={reduce ? undefined : { y: -3 }}
            whileTap={{ scale: PRESS_SCALE }}
            className="group flex w-[118px] flex-col items-start gap-3 rounded-xl border border-border bg-background/70 p-3 text-left shadow-sm backdrop-blur transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-[0_10px_24px_-14px_hsl(var(--primary)/0.5)]"
          >
            <span className="flex w-full items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card">{m.icon}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover:text-primary-text" />
            </span>
            <span>
              <span className="block text-xs font-medium text-foreground">{m.name}</span>
              <span className="block text-2xs text-primary-text">Connect</span>
            </span>
          </motion.button>
        ))}
      </div>
    </motion.section>
  );
}
