import { AppliedChip, AppliedRow } from "@/components/kit/AppliedRow";
import { removeWithUndo } from "@/lib/undo";
import { useMemo, useState } from "react";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProductSearchPicker, BarApplied, BarChipTrigger, SearchField } from "@/components/bars";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { PnLParameterTable } from "@/components/profitability/PnLParameterTable";
import { ProductsPnLTable } from "@/components/profitability/ProductsPnLTable";
import { ProductDetailPanel, splitScroll } from "@/components/profitability/ProductDetailPanel";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { ChevronDown, Package } from "lucide-react";
import { pnlData, profitabilityOrders, profitabilityProducts } from "@/data/mockProfitability";
import { PnLRow, ProfitabilityProduct } from "@/types/profitability";
import { toast } from "@/lib/toast";
import { useActivePanel } from "@/contexts/ActivePanelContext";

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
];

const FILTER_FIELDS = ["Product Name", "Item ID", "SKU", "Net Profit", "Units"];

const SORTABLE_FIELDS = [
  { id: "name", label: "Product Name" },
  { id: "units", label: "Units" },
  { id: "gmv", label: "GMV" },
  { id: "authSales", label: "Auth Sales" },
  { id: "adSpend", label: "Ad Spend" },
  { id: "netProfit", label: "Net Profit" },
];

const breadcrumbItems = [
  { label: "Profitability", href: "/profitability/pnl" },
  { label: "Profit & Loss" },
];

type Frequency = "Daily" | "Weekly" | "Monthly";

const frequencyPeriods: Record<Frequency, string[]> = {
  Daily: ["Day-01", "Day-02", "Day-03", "Day-04"],
  Weekly: ["Week-05", "Week-04", "Week-02", "Week-01"],
  Monthly: ["Jan", "Feb", "Mar", "Apr"],
};

const WEEK_KEYS = ["Week-05", "Week-04", "Week-02", "Week-01"];

// Recursively project a PnLRow so its weeklyValues are keyed by the active frequency labels.
function projectRow(row: PnLRow, frequency: Frequency): PnLRow {
  const periods = frequencyPeriods[frequency];
  const projected: Record<string, number | null> = {};
  periods.forEach((label, idx) => {
    const sourceKey = WEEK_KEYS[idx % WEEK_KEYS.length];
    const sourceVal = row.weeklyValues[sourceKey];
    if (sourceVal == null) {
      projected[label] = sourceVal ?? null;
      return;
    }
    const factor = frequency === "Daily" ? 1 / 7 : frequency === "Monthly" ? 4.3 : 1;
    projected[label] = Number((sourceVal * factor).toFixed(2));
  });
  return {
    ...row,
    weeklyValues: projected,
    children: row.children?.map((c) => projectRow(c, frequency)),
  };
}

export default function ProfitLoss() {
  const { dataPanel, setDataPanel, closeDataPanel } = useActivePanel();
  const [tableTab, setTableTab] = useState<"products" | "orders">("products");
  const [searchValue, setSearchValue] = useState("");
  const [columns, setColumns] = useState(COLUMN_DEFS);
  const [activeFilters, setActiveFilters] = useState<any[]>([]);
  const [detailProduct, setDetailProduct] = useState<ProfitabilityProduct | null>(null);
  const [showDeltas, setShowDeltas] = useState(false);
  const [pnlFrequency, setPnlFrequency] = useState<Frequency>("Weekly");
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [productSearch, setProductSearch] = useState("");

  const periods = frequencyPeriods[pnlFrequency];
  const projectedPnlData = useMemo(
    () => pnlData.map((row) => projectRow(row, pnlFrequency)),
    [pnlFrequency]
  );

  const filteredOrders = useMemo(() => {
    const q = searchValue.toLowerCase();
    return profitabilityOrders.filter((o) =>
      !q || o.orderId.toLowerCase().includes(q) || o.country.toLowerCase().includes(q) || o.products.some((p) => p.name.toLowerCase().includes(q)),
    );
  }, [searchValue]);

  const filteredProducts = useMemo(
    () =>
      profitabilityProducts.filter((p) => {
        if (selectedProductIds.length > 0 && !selectedProductIds.includes(p.id)) return false;
        if (!searchValue) return true;
        const q = searchValue.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.itemId.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
        );
      }),
    [searchValue, selectedProductIds]
  );

  // The page bar's product search (the same multi-select as Trends): every product with its ID, SKU and price.
  const { isAmazon } = useMarketplace();
  const pnlPickerItems = useMemo(
    () => profitabilityProducts.map((p) => ({ id: p.id, name: p.name, image: p.image, code: p.itemId, sku: p.sku, price: p.price })),
    []
  );

  const pickerProducts = useMemo(
    () =>
      profitabilityProducts.filter((p) =>
        productSearch ? p.name.toLowerCase().includes(productSearch.toLowerCase()) : true
      ),
    [productSearch]
  );

  const toggleProduct = (id: string) =>
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  const handleOpenDetail = (product: ProfitabilityProduct) => {
    setDetailProduct(product);
    setDataPanel("productDetail");
  };

  const handleCloseDetail = () => {
    setDetailProduct(null);
    closeDataPanel();
  };

  const handleDownload = () => exportVisibleTable(null, "profit-loss.csv", "rows");

  const showDetail = dataPanel === "productDetail" && detailProduct;

  return (
    <AppLayout>
      <div className={splitScroll(!!showDetail).row}>
        <div data-split-page className={splitScroll(!!showDetail).page}>
          <PageHeader title="Profit" accent="& Loss" subtitle="Every line of the story, from first sale to net profit" />

          <AppTaskbar
            showDateRange
            filters={[
              { key: "frequency", label: "Frequency", value: pnlFrequency, onChange: (v) => setPnlFrequency(v as Frequency), options: [
              { value: "Daily", label: "Daily" },
              { value: "Weekly", label: "Weekly" },
              { value: "Monthly", label: "Monthly" },
            ] },
            ]}
            showRunButton
            onRun={() => mockRequest()}
            searchSlot={
              <ProductSearchPicker
                products={pnlPickerItems}
                selected={selectedProductIds}
                onChange={(ids) => {
                  // clearing several picked products at once can be undone
                  if (ids.length === 0 && selectedProductIds.length > 1) {
                    const before = selectedProductIds;
                    removeWithUndo({ label: `${before.length} products cleared`, remove: () => setSelectedProductIds([]), restore: () => setSelectedProductIds(before), restoredLabel: "Products restored" });
                  } else setSelectedProductIds(ids);
                }}
                codeLabel={isAmazon ? "ASIN" : "Item ID"}
              />
            }
          />


          <PnLParameterTable data={projectedPnlData} weeks={periods} showDeltas={showDeltas} />

          {/* Products / Orders: the same tabs as the Dashboard, right above the table (press 1 or 2). */}
          <UnderlineTabs
            tabs={[
              { value: "products", label: "Products" },
              { value: "orders", label: "Orders" },
            ]}
            value={tableTab}
            onChange={(v) => setTableTab(v as "products" | "orders")}
          />
          <div className="space-y-3">
            <DataTableToolbar
              searchValue={searchValue}
              onSearchChange={setSearchValue}
              searchPlaceholder={tableTab === "products" ? "Search by Product Name / Item ID / SKU..." : "Search by Order ID / Country / Product..."}
              columns={columns}
              onReorderColumns={(ids) => setColumns((prev) => ids.map((id) => prev.find((c) => c.id === id)!).filter(Boolean))}
              onColumnToggle={(id) =>
                setColumns((prev) => prev.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c)))
              }
              onSelectAllColumns={() => setColumns((prev) => prev.map((c) => ({ ...c, visible: true })))}
              onClearAllColumns={() => setColumns((prev) => prev.map((c) => ({ ...c, visible: false })))}
              activeFilters={activeFilters}
              onFiltersChange={setActiveFilters}
              filterFields={FILTER_FIELDS}
              onDownload={handleDownload}
              showDeltas={showDeltas}
              onShowDeltasChange={setShowDeltas}
              sortableFields={SORTABLE_FIELDS}
              sortField={sortField}
              sortDirection={sortDirection}
              onSortChange={(f, d) => {
                setSortField(f);
                setSortDirection(d);
              }}
            />
            <ProductsPnLTable
              products={filteredProducts}
              orders={filteredOrders}
              mode={tableTab}
              visibleColumns={columns.filter((c) => c.visible).map((c) => c.id)}
              showDeltas={showDeltas}
              onMoreClick={handleOpenDetail}
            />
          </div>
        </div>

        {showDetail && (
          <ProductDetailPanel product={detailProduct} isOpen={true} onClose={handleCloseDetail} />
        )}
      </div>
    </AppLayout>
  );
}
