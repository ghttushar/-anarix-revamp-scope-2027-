import { useState, useEffect } from "react";
import { usePreviewPages } from "@/lib/previewPages";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { useParams, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { IntegrationsBanner } from "@/components/integrations/IntegrationsBanner";
import { ProfitabilityPeriodBoard } from "@/components/profitability/ProfitabilityPeriodBoard";
import { ProductsPnLTable } from "@/components/profitability/ProductsPnLTable";
import { COGSEditModal } from "@/components/profitability/COGSEditModal";
import { BulkCogsUploadModal } from "@/components/profitability/BulkCogsUploadModal";
import { ProductDetailPanel, splitScroll } from "@/components/profitability/ProductDetailPanel";
import { ProductTrendsModal } from "@/components/profitability/ProductTrendsModal";
import { PeriodBreakdownPanel } from "@/components/profitability/PeriodBreakdownPanel";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { BarChip, SectionBar } from "@/components/bars";
import { GitCompareArrows } from "lucide-react";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { profitabilityProducts, profitabilityOrders } from "@/data/mockProfitability";
import { COMPARE_MODES, PERIOD_SETS, type CompareMode, type PeriodSetId } from "@/lib/profitability/periods";
import type { Range } from "@/components/kit/DatePicker";
import { subDays } from "date-fns";
import { ProfitabilityProduct, ProfitabilitySummary } from "@/types/profitability";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { OrderCostBreakdown } from "@/components/cogs/OrderCostBreakdown";


const COLUMN_DEFS = [
  { id: "units", label: "Units", visible: true },
  { id: "refundUnits", label: "Refund Units", visible: true },
  { id: "cancelledUnits", label: "Cancelled Units", visible: true },
  { id: "gmv", label: "GMV", visible: true },
  { id: "authSales", label: "Auth Sales", visible: true },
  { id: "refundSales", label: "Refund Sales", visible: true },
  { id: "cancelledSales", label: "Cancelled Sales", visible: true },
  { id: "adSpend", label: "Ad Spend", visible: true },
  { id: "commissionProduct", label: "Comm. Product", visible: true },
  { id: "commissionShipping", label: "Comm. Shipping", visible: true },
  { id: "wfsFulfillmentFee", label: "WFS Fee", visible: true },
  { id: "shippingFees", label: "Shipping Fees", visible: true },
  { id: "cogs", label: "COGS", visible: true },
  { id: "netProfit", label: "Net Profit", visible: true },
  { id: "additionalFee", label: "Additional Fee", visible: true },
];

const FILTER_FIELDS = ["Product Name", "Item ID", "SKU", "Net Profit", "Ad Spend", "Units"];

const SORTABLE_FIELDS = [
  { id: "name", label: "Product Name" },
  { id: "units", label: "Units" },
  { id: "gmv", label: "GMV" },
  { id: "authSales", label: "Auth Sales" },
  { id: "adSpend", label: "Ad Spend" },
  { id: "netProfit", label: "Net Profit" },
];


const breadcrumbItems = [
  { label: "Profitability", href: "/profitability/dashboard" },
  { label: "Dashboard" },
];
export default function ProfitabilityDashboard() {
  const { tab: routeTab } = useParams<{ tab?: string }>();
  const profNav = useNavigate();
  const validTabs = ["products", "orders"] as const;
  const initialTab = (routeTab && validTabs.includes(routeTab as any)) ? routeTab as "products" | "orders" : "products";
  const [selectedPeriod, setSelectedPeriod] = useState<string>("today");
  // The period board's set of cards and what each card is compared with (page bar chips; they apply at once).
  const [periodSet, setPeriodSet] = useState<PeriodSetId>("standard");
  const [compare, setCompare] = useState<CompareMode>("off");
  // The table toolbar's Deltas toggle: each figure's change under it (always on while Compare is on).
  const [showDeltas, setShowDeltas] = usePersistentState("profitability-dashboard:showDeltas", false);
  const [customRange, setCustomRange] = useState<Range>(() => ({ from: subDays(new Date(), 7), to: subDays(new Date(), 1) }));
  const [tableTab, setTableTab] = useState<"products" | "orders">(initialTab);

  useEffect(() => {
    if (routeTab && validTabs.includes(routeTab as any)) {
      setTableTab(routeTab as "products" | "orders");
    }
  }, [routeTab]);

  const handleTabChange = (tab: "products" | "orders") => {
    setTableTab(tab);
    profNav(`/profitability/dashboard/${tab}`, { replace: true });
  };
  const [searchValue, setSearchValue] = useState("");
  const [columns, setColumns] = useState(COLUMN_DEFS);
  const [activeFilters, setActiveFilters] = useState<any[]>([]);
  const [products, setProducts] = useState(profitabilityProducts);
  const [catalogue, setCatalogue] = useState("all");
  
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const [cogsProduct, setCogsProduct] = useState<ProfitabilityProduct | null>(null);
  // The order cost breakdown belongs to the COGS preview page (Preferences › Developer).
  const previewPages = usePreviewPages();
  const [cogsOrder, setCogsOrder] = useState<{ id: string; returned: boolean } | null>(null);
  const [bulkCogsOpen, setBulkCogsOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState<ProfitabilityProduct | null>(null);
  const [trendsProduct, setTrendsProduct] = useState<ProfitabilityProduct | null>(null);
  const [breakdownSummary, setBreakdownSummary] = useState<ProfitabilitySummary | null>(null);

  const handleOpenDetail = (product: ProfitabilityProduct) => {
    setBreakdownSummary(null);
    setDetailProduct(product);
  };

  const handleOpenBreakdown = (summary: ProfitabilitySummary) => {
    setDetailProduct(null);
    setBreakdownSummary(summary);
  };

  const handleCloseRightPanel = () => {
    setDetailProduct(null);
    setBreakdownSummary(null);
  };

  const handleCogsSave = (productId: string, newCogs: number) => {
    setProducts((prev) => prev.map((p) => p.id === productId ? { ...p, cogs: newCogs } : p));
  };

  const handleColumnToggle = (columnId: string) => {
    setColumns((prev) => prev.map((c) => c.id === columnId ? { ...c, visible: !c.visible } : c));
  };

  const handleDownload = () => {
    exportVisibleTable(null, "dashboard.csv", "rows");
  };

  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(searchValue.toLowerCase()) ||
    p.itemId.toLowerCase().includes(searchValue.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchValue.toLowerCase())
  );

  const filteredOrders = profitabilityOrders.filter((o) =>
    o.orderId.toLowerCase().includes(searchValue.toLowerCase()) ||
    o.country.toLowerCase().includes(searchValue.toLowerCase()) ||
    o.products.some((p) => p.name.toLowerCase().includes(searchValue.toLowerCase()))
  );

  // Details and breakdowns open as in-screen popups beside the click; the page stays fully usable.
  const showProductDetail = !!detailProduct;
  const showBreakdown = !!breakdownSummary;

  return (
    <AppLayout>
      <div className={splitScroll(!!(showProductDetail || showBreakdown)).row}>
        <div data-split-page className={splitScroll(!!(showProductDetail || showBreakdown)).page}>
          <PageHeader
            title="Profitability"
            accent="Dashboard"
            subtitle="Where your money came from — and where it went"
          />
          <IntegrationsBanner />
          {/* The cards bring their own dates (Periods), so the page bar has no date range: just which periods and the compare. */}
          <AppTaskbar showRunButton onRun={() => mockRequest()}>
            <BarChip label="Periods" value={periodSet} onChange={(v) => setPeriodSet(v as PeriodSetId)} options={PERIOD_SETS} heading="Cards to show" align="start" menuWidth={420} />
            <BarChip
              label="Compare"
              icon={<GitCompareArrows />}
              value={compare}
              onChange={(v) => setCompare(v as CompareMode)}
              align="start"
              options={COMPARE_MODES.map((m) => ({
                value: m.value,
                label: m.value === "off" ? "No compare" : m.label,
                short: m.value === "off" ? "Off" : m.short,
                description: m.description,
              }))}
            />
          </AppTaskbar>

          <div className="space-y-3">
          <SectionBar title="Performance by period" />
          <ProfitabilityPeriodBoard
            periodSet={periodSet}
            compare={compare}
            customRange={customRange}
            onCustomRangeChange={setCustomRange}
            onPeriodChange={(p) => setSelectedPeriod(p)}
          />
          </div>

          {/* Products / Orders: the app's numbered browser tabs, right above the table (press 1 or 2). */}
          <UnderlineTabs sticky
            tabs={[
              { value: "products", label: "Products" },
              { value: "orders", label: "Orders" },
            ]}
            value={tableTab}
            onChange={(v) => handleTabChange(v as "products" | "orders")}
          />
          <div className="space-y-3">
            <DataTableToolbar
              searchValue={searchValue}
              onSearchChange={setSearchValue}
              searchPlaceholder={tableTab === "products" ? "Search by Product Name / Item ID / SKU..." : "Search by Order ID / Country / Product..."}
              columns={columns}
              onColumnToggle={handleColumnToggle}
              onReorderColumns={(ids) => setColumns((prev) => ids.map((id) => prev.find((c) => c.id === id)!).filter(Boolean))}
              onSelectAllColumns={() => setColumns((prev) => prev.map((c) => ({ ...c, visible: true })))}
              onClearAllColumns={() => setColumns((prev) => prev.map((c) => ({ ...c, visible: false })))}
              activeFilters={activeFilters}
              onFiltersChange={setActiveFilters}
              filterFields={FILTER_FIELDS}
              showUpload
              onUploadClick={() => setBulkCogsOpen(true)}
              uploadTitle="Upload COGS"
              onDownload={handleDownload}
              sortableFields={SORTABLE_FIELDS}
              sortField={sortField}
              sortDirection={sortDirection}
              onSortChange={(f, d) => { setSortField(f); setSortDirection(d); }}
              showDeltas={showDeltas || compare !== "off"}
              onShowDeltasChange={setShowDeltas}
            />
            <ProductsPnLTable
              products={filteredProducts}
              orders={filteredOrders}
              mode={tableTab}
              visibleColumns={columns.filter((c) => c.visible).map((c) => c.id)}
              showDeltas={showDeltas}
              compare={compare}
              onCogsClick={(product) => setCogsProduct(product)}
              onOrderCogsClick={!previewPages ? undefined : (order) => setCogsOrder({ id: order.orderId, returned: order.status === "returned" || order.refundUnits > 0 })}
              onTrendsClick={(product) => setTrendsProduct(product)}
              onMoreClick={handleOpenDetail}
            />
          </div>
        </div>

        {showProductDetail && (
          <ProductDetailPanel product={detailProduct} isOpen={true} onClose={handleCloseRightPanel} />
        )}
        {showBreakdown && (
          <PeriodBreakdownPanel summary={breakdownSummary} isOpen={true} onClose={handleCloseRightPanel} />
        )}
      </div>

      {cogsOrder && <OrderCostBreakdown orderId={cogsOrder.id} returned={cogsOrder.returned} onClose={() => setCogsOrder(null)} />}
      <COGSEditModal
        product={cogsProduct}
        isOpen={!!cogsProduct}
        onClose={() => setCogsProduct(null)}
        onSave={handleCogsSave}
      />
      <BulkCogsUploadModal isOpen={bulkCogsOpen} onClose={() => setBulkCogsOpen(false)} />
      <ProductTrendsModal
        product={trendsProduct}
        isOpen={!!trendsProduct}
        onClose={() => setTrendsProduct(null)}
      />
</AppLayout>
  );
}
