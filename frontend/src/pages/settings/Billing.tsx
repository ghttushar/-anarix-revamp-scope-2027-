import { useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TablePagination } from "@/components/tables/TablePagination";
import { NameCell } from "@/components/status/StatusBadge";
import { CreditCard, Download, Eye, ExternalLink, Pencil, Plus } from "lucide-react";
import { mockInvoices, Invoice } from "@/data/mockInvoices";
import { AddCardModal } from "@/components/billing/AddCardModal";
import { useBillingFlow } from "@/contexts/BillingFlowContext";
import { toast } from "@/lib/toast";

const TABS = ["invoices", "manage-plans"] as const;
type Tab = typeof TABS[number];

const breadcrumbItems = [
  { label: "Settings" },
  { label: "Billing" },
];

export default function Billing() {
  const navigate = useNavigate();
  const { tab: routeTab } = useParams<{ tab?: string }>();
  const initialTab: Tab = (routeTab && (TABS as readonly string[]).includes(routeTab)) ? (routeTab as Tab) : "invoices";
  const [tab, setTab] = useState<Tab>(initialTab);
  const { billingFlowEnabled } = useBillingFlow();

  const [card, setCard] = useState({ last4: "4242", brand: "Visa", exp: "12/27", name: "Jane Doe" });
  const [autoRenew, setAutoRenew] = useState(true);
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [invPage, setInvPage] = useState(1);
  const [invSize, setInvSize] = useState(10);

  const handleTabChange = (t: Tab) => {
    setTab(t);
    navigate(`/settings/billing/${t}`, { replace: true });
  };

  if (!billingFlowEnabled) {
    return (
      <AppLayout>
        <div className="flex flex-1 h-full min-h-0 min-w-0">
          <div className="flex-1 min-w-0 space-y-6">
            <PageHeader title="Billing" subtitle="Enable Billing Flow in Preferences to access this section." />
            <AppTaskbar />
            <div className="rounded-lg border border-border bg-card p-12 text-center">
              <p className="prose-ui text-sm text-muted-foreground mb-4">
                The Billing Flow toggle is currently off. Turn it on to manage invoices, payment methods, and plans.
              </p>
              <Button onClick={() => navigate("/settings/appearance")}>Open Preferences</Button>
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="flex flex-1 h-full min-h-0 min-w-0">
        <div className="flex-1 min-w-0 space-y-6">
          <PageHeader title="Billing" subtitle="Your plan, your invoices and how you pay" />
          <div className="inline-flex items-center gap-1 border-b border-border">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => handleTabChange(t)}
                className={`px-3 py-1.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                  tab === t
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t === "invoices" ? "Invoices" : "Manage Plans"}
              </button>
            ))}
          </div>

          {tab === "invoices" && (
            <div data-table-frame className="rounded-lg border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow className="bg-card hover:bg-card">
                    <TableHead>Invoice</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mockInvoices.slice((invPage - 1) * invSize, invPage * invSize).map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell>
                        <NameCell name={<span className="font-mono text-xs font-medium text-foreground">{inv.number}</span>} status={inv.status} />
                      </TableCell>
                      <TableCell className="text-foreground">{new Date(inv.date).toLocaleDateString()}</TableCell>
                      <TableCell className="text-foreground">{inv.plan}</TableCell>
                      <TableCell className="text-right text-foreground">${inv.amount.toLocaleString()}</TableCell>
                      <TableCell className="text-right">
                        <Button size="xs" variant="ghost" onClick={() => toast.info(`Opening invoice ${inv.number}`)}>
                          <Eye className="h-3.5 w-3.5 mr-1" /> View
                        </Button>
                        <Button size="xs" variant="ghost" onClick={() => toast.success(`Downloaded ${inv.number}.pdf`, { description: "Check your downloads folder." })}>
                          <Download className="h-3.5 w-3.5 mr-1" /> Download
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePagination page={invPage} pageSize={invSize} totalItems={mockInvoices.length} onPageChange={setInvPage} onPageSizeChange={setInvSize} />
            </div>
          )}

          {tab === "manage-plans" && (
            <div className="grid lg:grid-cols-2 gap-4">
              {/* Current plan */}
              <div className="rounded-lg border border-border bg-card p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Current Plan</p>
                    <h3 className="text-xl font-bold text-foreground mt-1">Profitability Pro</h3>
                    <p className="text-sm text-muted-foreground">Yearly • $639/mo • Renews May 1, 2027</p>
                  </div>
                  <Badge>Active</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" onClick={() => navigate("/settings/billing/change-plan")}>
                    <Pencil className="h-3.5 w-3.5 mr-1" /> Edit Plan
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      navigate("/settings/billing/cancel");
                    }}
                  >
                    Cancel Plan
                  </Button>
                </div>
              </div>

              {/* Payment method */}
              <div className="rounded-lg border border-border bg-card p-6">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-4">Payment Method</p>
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-10 w-14 rounded-md bg-muted flex items-center justify-center">
                    <CreditCard className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{card.brand} •••• {card.last4}</p>
                    <p className="text-xs text-muted-foreground">Exp {card.exp} · {card.name}</p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => setAddCardOpen(true)}>
                    <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                  </Button>
                </div>
                <Button variant="outline" size="sm" className="mb-4" onClick={() => setAddCardOpen(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add new card
                </Button>
                <div className="flex items-center justify-between pt-4 border-t border-border">
                  <div>
                    <p className="text-sm font-medium text-foreground">Auto-renew</p>
                    <p className="text-xs text-muted-foreground">Automatically renew your plan when it expires.</p>
                  </div>
                  <Switch checked={autoRenew} onCheckedChange={(v) => { setAutoRenew(v); toast.success(v ? "Auto-renew is on" : "Auto-renew is off", { description: v ? "Your plan renews automatically at the end of the period." : "Your plan ends at the end of this period unless you renew." }); }} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <AddCardModal
        open={addCardOpen}
        onClose={() => setAddCardOpen(false)}
        onSave={(c) => { setCard(c); toast.success("Card updated", { description: `Future invoices go to the card ending ${c.last4 ?? ""}`.trim() }); }}
      />
    </AppLayout>
  );
}
