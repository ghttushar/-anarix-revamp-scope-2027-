import { lazy, Suspense, useEffect, useRef } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { MarketplaceProvider } from "@/contexts/MarketplaceContext";
import { FilterProvider } from "@/contexts/FilterContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { LeaveGuardProvider } from "@/hooks/useLeaveGuard";
import { CurrencyProvider } from "@/contexts/CurrencyContext";
import { AccountProvider, useAccounts } from "@/contexts/AccountContext";
import { SessionProvider, useSession } from "@/contexts/SessionContext";
import { IntegrationsProvider } from "@/contexts/IntegrationsContext";
import { VisualEffectsProvider } from "@/contexts/VisualEffectsContext";
import { BillingFlowProvider } from "@/contexts/BillingFlowContext";
import { BillingProvider } from "@/contexts/BillingContext";
import { TrialProvider } from "@/contexts/TrialContext";
import { MaintenanceProvider, useMaintenance } from "@/contexts/MaintenanceContext";
import { ActivePanelProvider } from "@/contexts/ActivePanelContext";
import { AanProvider } from "@/components/aan";
import { CogsProvider } from "@/components/cogs/CogsStore";
import UnderMaintenance from "./pages/system/UnderMaintenance";
import { InsightsProvider } from "@/components/insights";
import { CreativeFeatures } from "@/features/creative";
import { toast } from "@/lib/toast";
import NotFound from "./pages/NotFound";
import Signals from "./pages/signals/Signals";

// Auth & Onboarding
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import VerifyEmail from "./pages/auth/VerifyEmail";
import ForgotPassword from "./pages/auth/ForgotPassword";
import Onboarding from "./pages/onboarding/Onboarding";

// Advertising
import CampaignManager from "./pages/advertising/CampaignManager";
import CampaignCreator from "./pages/advertising/CampaignCreator";
import ImpactAnalysis from "./pages/advertising/ImpactAnalysis";
import ImpactCampaignDetail from "./pages/advertising/ImpactCampaignDetail";
import ImpactAdGroupDetail from "./pages/advertising/ImpactAdGroupDetail";
import TargetingActions from "./pages/advertising/TargetingActions";
import AdvCampaignDetail from "./pages/advertising/CampaignDetail";
import AdGroupDetail from "./pages/advertising/AdGroupDetail";
import AddProducts from "./pages/advertising/AddProducts";
import ProductAdDetail from "./pages/advertising/ProductAdDetail";
import RuleAgents from "./pages/advertising/RuleAgents";
import RuleCreation from "./pages/advertising/RuleCreation";
import AppliedRules from "./pages/advertising/AppliedRules";
import RulesHistory from "./pages/advertising/RulesHistory";
import RuleCanvas from "./pages/advertising/RuleCanvas";

// Profitability
import ProfitabilityDashboard from "./pages/profitability/Dashboard";
import ProfitabilityTrends from "./pages/profitability/Trends";
import ProfitabilityCogs from "./pages/profitability/Cogs";
import ProfitLoss from "./pages/profitability/ProfitLoss";
import Geographical from "./pages/profitability/Geographical";
import { PreviewGate } from "@/components/routing/PreviewGate";

// Catalog
import CatalogProducts from "./pages/catalog/Products";
import CreativeLab from "./pages/catalog/CreativeLab";

// Business Intelligence
import BrandSOV from "./pages/bi/BrandSOV";
import BrandAnalytics from "./pages/bi/BrandAnalytics";
import KeywordTracker from "./pages/bi/KeywordTracker";
import KeywordSOV from "./pages/bi/KeywordSOV";
import ProductSOV from "./pages/bi/ProductSOV";

// AMC
import AMCQueries from "./pages/amc/Queries";
import AMCExecutedQueries from "./pages/amc/ExecutedQueries";
import AMCSchedules from "./pages/amc/Schedules";
import AMCAudiences from "./pages/amc/Audiences";
import AMCCreatedAudiences from "./pages/amc/CreatedAudiences";
import AMCInstances from "./pages/amc/Instances";
import AMCQueryExecution from "./pages/amc/QueryExecution";
import AMCReport from "./pages/amc/Report";
import AMCAudienceCreation from "./pages/amc/AudienceCreation";

// Day Parting
import HourlyData from "./pages/dayparting/HourlyData";
import ScheduleJobs from "./pages/dayparting/ScheduleJobs";
import ScheduledJobs from "./pages/dayparting/ScheduledJobs";
import Glance from "./pages/glance/Glance";
import TabsLab from "./pages/lab/TabsLab";
import TabsLab2 from "./pages/lab/TabsLab2";
import FiltersLab from "./pages/lab/FiltersLab";
import SystemLab from "./pages/lab/SystemLab";

// Ann
import AanWorkspacePage from "./pages/aan/Workspace";
import AanFeedPage from "./pages/aan/Feed";
import AanPoliciesPage from "./pages/aan/Policies";
import { AanEventsProvider } from "@/components/aan/autonomous/AanEventsContext";
import PanelIndex, {
  AanInboxPanelRoute,
  AanInboxMorningRoute,
  AanInboxMeetingActionsRoute,
  AanInboxCardRoute,
  AanArtifactRoute,
  InsightsPanelRoute,
  NotificationsPanelRoute,
} from "./pages/panels/PanelRoute";

// Settings
import Preferences from "./pages/settings/Preferences";
import Accounts from "./pages/settings/Accounts";
import ConnectMarketplace from "./pages/settings/ConnectMarketplace";
import SettingsTeam from "./pages/settings/Team";
import Integrations from "./pages/settings/Integrations";
import IntegrationDetail from "./pages/settings/IntegrationDetail";
import Billing from "./pages/settings/Billing";
import Logs from "./pages/settings/Logs";
import Configuration from "./pages/settings/Configuration";
import CancelPlan from "./pages/settings/CancelPlan";

// Brand


/** Loaded only when it is opened: it draws every component in the app. */
const DesignSystem = lazy(() => import("./pages/design-system/DesignSystem"));

/** A rule's runs used to be a page under Applied Rules; old links open Rules History with that rule picked. */
function RuleRunsRedirect() {
  const { ruleId } = useParams<{ ruleId: string }>();
  return <Navigate to={`/advertising/rules/history?rule=${encodeURIComponent(ruleId ?? "")}`} replace />;
}

const queryClient = new QueryClient();

/** The welcome toasts play once, right after onboarding adds the first accounts (not on every load). */
function WelcomeToasts() {
  const { hasAccounts } = useAccounts();
  const had = useRef(hasAccounts);

  useEffect(() => {
    if (had.current || !hasAccounts) {
      had.current = hasAccounts;
      return;
    }
    had.current = true;
    const timer1 = setTimeout(() => {
      toast.success("Welcome to Anarix! Your data is syncing...");
    }, 2000);
    const timer2 = setTimeout(() => {
      toast.info("💡 Tip: Press ⌘K to open the command palette", { duration: 5000 });
    }, 8000);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [hasAccounts]);

  return null;
}

/** Screens that work signed out; everything else sends you to /login. */
const PUBLIC = ["/login", "/signup", "/verify-email", "/forgot-password", "/maintenance", "/design-system", "/kit", "/lab"];

function SessionGate() {
  const { signedIn } = useSession();
  const { pathname } = useLocation();
  if (!signedIn && !PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))) return <Navigate to="/login" replace />;
  return <AppRoutes />;
}

/** Maintenance mode no longer takes over the whole window: AppLayout shows it in the content area, so the sidebar,
 *  the profile menu and Preferences (where it is turned off) always stay reachable. */
function MaintenanceGate() {
  return <SessionGate />;
}

function AppRoutes() {
  const { hasAccounts, isOnboarding } = useAccounts();

  return (
    <Routes>
      <Route
        path="/"
        element={
          isOnboarding && !hasAccounts ? (
            <Navigate to="/onboarding" replace />
          ) : (
            <Navigate to="/glance" replace />
          )
        }
      />

      {/* Auth & Onboarding */}
      <Route path="/maintenance" element={<UnderMaintenance />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/onboarding/connect" element={<Navigate to="/onboarding" replace />} />

      {/* Sandbox */}
      <Route path="/glance" element={<Glance />} />
      <Route path="/workspace" element={<Navigate to="/glance" replace />} />
      <Route path="/workspace/*" element={<Navigate to="/glance" replace />} />
      <Route path="/dashboard" element={<Navigate to="/glance" replace />} />
      {/* Every component and its states, on one public page (Figma imports read it). /kit was its first version. */}
      <Route path="/design-system" element={<Suspense fallback={null}><DesignSystem /></Suspense>} />
      <Route path="/design-system/:section" element={<Suspense fallback={null}><DesignSystem /></Suspense>} />
      <Route path="/kit" element={<Navigate to="/design-system" replace />} />
      <Route path="/lab/tabs" element={<TabsLab />} />
      <Route path="/lab/tabs-2" element={<TabsLab2 />} />
      <Route path="/lab/filters" element={<FiltersLab />} />
      <Route path="/lab/system" element={<SystemLab />} />

      {/* Profitability */}
      <Route path="/profitability/dashboard" element={<ProfitabilityDashboard />} />
      <Route path="/profitability/dashboard/:tab" element={<ProfitabilityDashboard />} />
      <Route path="/profitability/trends" element={<ProfitabilityTrends />} />
      <Route path="/profitability/pnl" element={<ProfitLoss />} />
      <Route path="/profitability/cogs" element={<ProfitabilityCogs />} />
      <Route path="/profitability/geo" element={<PreviewGate fallback="/profitability/dashboard"><Geographical /></PreviewGate>} />

      {/* Advertising */}
      <Route path="/advertising/campaigns" element={<CampaignManager />} />
      <Route path="/advertising/campaign-creator/*" element={<CampaignCreator />} />
      <Route path="/advertising/campaigns/:campaignId" element={<AdvCampaignDetail />} />
      <Route path="/advertising/campaigns/:campaignId/:adGroupId" element={<AdGroupDetail />} />
      <Route path="/advertising/campaigns/:campaignId/:adGroupId/add-products" element={<AddProducts />} />
      <Route path="/advertising/campaigns/:campaignId/:adGroupId/:productAdId" element={<ProductAdDetail />} />
      <Route path="/advertising/impact" element={<ImpactAnalysis />} />
      <Route path="/advertising/impact/campaigns/:campaignId" element={<ImpactCampaignDetail />} />
      <Route path="/advertising/impact/campaigns/:campaignId/:adGroupId" element={<ImpactAdGroupDetail />} />
      <Route path="/advertising/targeting" element={<TargetingActions />} />
      <Route path="/advertising/targeting/add-products" element={<AddProducts />} />
      <Route path="/advertising/rules/agents" element={<RuleAgents />} />
      <Route path="/advertising/rules/applied" element={<AppliedRules />} />
      <Route path="/advertising/rules/applied/:ruleId" element={<RuleRunsRedirect />} />
      <Route path="/advertising/rules/history" element={<RulesHistory />} />
      <Route path="/advertising/rules/new" element={<RuleCanvas />} />
      <Route path="/advertising/rules/create" element={<RuleCreation />} />
      <Route path="/advertising/rules/create/:templateId" element={<RuleCreation />} />
      <Route path="/advertising/rules/edit/:ruleId" element={<RuleCreation />} />

      {/* Catalog */}
      <Route path="/catalog/products" element={<CatalogProducts />} />
      <Route path="/catalog/creative-lab/:productId?" element={<PreviewGate fallback="/catalog/products"><CreativeLab /></PreviewGate>} />

      {/* Business Intelligence */}
      <Route path="/bi/brand-sov" element={<BrandSOV />} />
      <Route path="/bi/brand-sov/:brand" element={<BrandAnalytics />} />
      <Route path="/bi/keyword-tracker" element={<KeywordTracker />} />
      <Route path="/bi/keyword-sov" element={<KeywordSOV />} />
      <Route path="/bi/product-sov" element={<ProductSOV />} />

      {/* AMC */}
      <Route path="/amc/queries" element={<AMCQueries />} />
      <Route path="/amc/executed" element={<AMCExecutedQueries />} />
      <Route path="/amc/schedules" element={<AMCSchedules />} />
      <Route path="/amc/audiences" element={<AMCAudiences />} />
      <Route path="/amc/created-audiences" element={<AMCCreatedAudiences />} />
      <Route path="/amc/instances" element={<AMCInstances />} />
      <Route path="/amc" element={<Navigate to="/amc/queries" replace />} />
      <Route path="/amc/query-execution/:instanceId/:workflowId" element={<AMCQueryExecution />} />
      <Route path="/amc/executed/report/:executionId" element={<AMCReport />} />
      <Route path="/amc/create-audience/:queryId" element={<AMCAudienceCreation />} />

      {/* Day Parting */}
      <Route path="/dayparting" element={<HourlyData />} />
      <Route path="/dayparting/hourly" element={<Navigate to="/dayparting" replace />} />
      <Route path="/dayparting/campaigns" element={<Navigate to="/dayparting" replace />} />
      <Route path="/dayparting/campaigns/:campaignId" element={<Navigate to="/dayparting" replace />} />
      <Route path="/dayparting/history" element={<Navigate to="/dayparting/scheduled" replace />} />
      <Route path="/dayparting/scheduled" element={<ScheduledJobs />} />
      <Route path="/dayparting/scheduled/:scheduleId" element={<ScheduleJobs />} />

      {/* Ann */}
      <Route path="/aan" element={<AanWorkspacePage />} />
      <Route path="/aan/feed" element={<AanFeedPage />} />
      <Route path="/aan/policies" element={<AanPoliciesPage />} />

      {/* Reports */}

      {/* Signals (Alerts, Meetings, Work-station), ported from anarix-ui. The old /alerts addresses open it. */}
      <Route path="/signals" element={<Signals />} />
      <Route path="/alerts" element={<Navigate to="/signals" replace />} />
      <Route path="/alerts/*" element={<Navigate to="/signals" replace />} />

      {/* Standalone panel routes — for figma export and shareable deep links */}
      <Route path="/panels" element={<PanelIndex />} />
      <Route path="/panels/aan-inbox" element={<AanInboxPanelRoute />} />
      <Route path="/panels/aan-inbox/morning" element={<AanInboxMorningRoute />} />
      <Route path="/panels/aan-inbox/meeting-actions" element={<AanInboxMeetingActionsRoute />} />
      <Route path="/panels/aan-inbox/card/:scenarioId" element={<AanInboxCardRoute />} />
      <Route path="/panels/aan-inbox/details/:scenarioId" element={<AanArtifactRoute />} />
      <Route path="/panels/insights" element={<InsightsPanelRoute />} />
      <Route path="/panels/notifications" element={<NotificationsPanelRoute />} />

      {/* Settings */}
      <Route path="/settings/appearance" element={<Preferences />} />
      <Route path="/settings/accounts" element={<Accounts />} />
      <Route path="/settings/integrations" element={<Integrations />} />
      <Route path="/settings/integrations/:id" element={<IntegrationDetail />} />
      <Route path="/settings/accounts/connect/:marketplace" element={<ConnectMarketplace />} />
      <Route path="/settings/team" element={<SettingsTeam />} />
      {/* The old plan pages now live in Billing › Plans. */}
      <Route path="/settings/billing/change-plan" element={<Navigate to="/settings/billing/plans" replace />} />
      <Route path="/settings/billing/downgrade" element={<Navigate to="/settings/billing/plans" replace />} />
      <Route path="/settings/billing/cancel" element={<CancelPlan />} />
      <Route path="/settings/logs" element={<Logs />} />
      <Route path="/settings/configuration" element={<Configuration />} />
      <Route path="/settings/configuration/:tab" element={<Configuration />} />
      <Route path="/settings/billing" element={<Billing />} />
      <Route path="/settings/billing/:tab" element={<Billing />} />


      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
        <CurrencyProvider>
        <SessionProvider>
        <AccountProvider>
          <IntegrationsProvider>
          <BillingProvider>
          <MarketplaceProvider defaultMarketplace="walmart">
            <FilterProvider>
              <ActivePanelProvider>
                <AanProvider>
                  <AanEventsProvider>
                  <InsightsProvider>
                    <VisualEffectsProvider>
                    <BillingFlowProvider>
                    <TrialProvider>
                    <MaintenanceProvider>
                    <TooltipProvider>
                      {/* every toast grows out of the action island (components/toast/LiquidToaster) */}
                      <Sonner />
                      <BrowserRouter>
                          <LeaveGuardProvider>
                            <CogsProvider>
                            <CreativeFeatures>
                              <WelcomeToasts />
                              <MaintenanceGate />
                            </CreativeFeatures>
                            </CogsProvider>
                          </LeaveGuardProvider>
                      </BrowserRouter>
                    </TooltipProvider>
                    </MaintenanceProvider>
                    </TrialProvider>
                    </BillingFlowProvider>
                    </VisualEffectsProvider>
                  </InsightsProvider>
                  </AanEventsProvider>
                </AanProvider>
              </ActivePanelProvider>
            </FilterProvider>
          </MarketplaceProvider>
          </BillingProvider>
          </IntegrationsProvider>
        </AccountProvider>
        </SessionProvider>
        </CurrencyProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
