import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { BillingOverview, type BillingActions } from "@/components/billing/BillingOverview";
import { BillingPlans } from "@/components/billing/BillingPlans";
import { BillingUsage } from "@/components/billing/BillingUsage";
import { BillingInvoices } from "@/components/billing/BillingInvoices";
import { BillingPayment } from "@/components/billing/BillingPayment";
import { PlanCheckout } from "@/components/billing/PlanCheckout";
import { BuyCreditsDialog } from "@/components/billing/BuyCreditsDialog";
import { InvoiceView } from "@/components/billing/InvoiceView";
import { useBilling, type ChangeTarget } from "@/contexts/BillingContext";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "plans", label: "Plans" },
  { value: "usage", label: "Usage & credits" },
  { value: "invoices", label: "Invoices" },
  { value: "payment", label: "Payment & details" },
] as const;
type Tab = (typeof TABS)[number]["value"];

/** Old tab names from before the redo, still in links and bookmarks. */
const LEGACY: Record<string, Tab> = { "manage-plans": "plans", "change-plan": "plans", downgrade: "plans" };

/**
 * Billing, entirely in the app: Overview (both plans, credits, next invoice, one nudge), Plans (App tiers, Enterprise,
 * Ann Plus), Usage & credits, Invoices and Payment & details. Checkout, top-ups and invoices open as dialogs here;
 * cancelling is its own page (/settings/billing/cancel).
 */
export default function Billing() {
  const navigate = useNavigate();
  const { tab: routeTab } = useParams<{ tab?: string }>();
  const { invoices } = useBilling();
  const [checkout, setCheckout] = useState<ChangeTarget | null>(null);
  const [buying, setBuying] = useState(false);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);

  const tab: Tab | null = !routeTab ? "overview" : (TABS.some((t) => t.value === routeTab) ? (routeTab as Tab) : LEGACY[routeTab] ?? null);
  if (routeTab && tab && tab !== routeTab) return <Navigate to={`/settings/billing/${tab}`} replace />;
  if (!tab) return <Navigate to="/settings/billing/overview" replace />;

  const goTab = (t: Tab) => navigate(`/settings/billing/${t}`);
  const actions: BillingActions = {
    checkout: setCheckout,
    buyCredits: () => setBuying(true),
    goTab,
    openInvoice: setInvoiceId,
  };
  const invoice = invoices.find((i) => i.id === invoiceId) ?? null;

  return (
    <AppLayout showWhenLapsed>
      <div className="w-full space-y-4">
        <UnderlineTabs tabs={TABS.map((t) => ({ value: t.value, label: t.label }))} value={tab} onChange={(v) => goTab(v as Tab)} sticky />

        {tab === "overview" && <BillingOverview a={actions} />}
        {tab === "plans" && <BillingPlans a={actions} />}
        {tab === "usage" && <BillingUsage a={actions} />}
        {tab === "invoices" && <BillingInvoices a={actions} />}
        {tab === "payment" && <BillingPayment />}
      </div>

      <PlanCheckout target={checkout} onClose={() => setCheckout(null)} />
      <BuyCreditsDialog open={buying} onOpenChange={setBuying} onUpgradeInstead={() => goTab("plans")} />
      <InvoiceView key={invoiceId ?? "none"} invoice={invoice} onClose={() => setInvoiceId(null)} />
    </AppLayout>
  );
}
