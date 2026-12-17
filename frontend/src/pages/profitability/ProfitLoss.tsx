import { PNL_DATE_PRESETS, presetFrequency } from "@/lib/profitability/datePresets";
import { AppliedChip, AppliedRow } from "@/components/kit/AppliedRow";
import { removeWithUndo } from "@/lib/undo";
import { useEffect, useMemo, useState } from "react";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProductSearchPicker, BarApplied, BarChipTrigger, BarChip } from "@/components/bars";
import { GitCompareArrows } from "lucide-react";
import { COMPARE_MODES, type CompareMode } from "@/lib/profitability/periods";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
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
import { useFilter } from "@/contexts/FilterContext";
import { endOfMonth, format, isSameMonth, startOfMonth, subDays, subMonths } from "date-fns";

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

/**
 * The table's four columns as dates, newest first, ending on the page's date range: days ("Dec 8"), weeks
 * ("Dec 2 – 8", "Nov 25 – Dec 1") or months ("Nov 1 – 30").
 */
function periodLabels(frequency: Frequency, end: Date): string[] {
  const span = (a: Date, b: Date) =>
    isSameMonth(a, b) ? `${format(a, "MMM d")} – ${format(b, "d")}` : `${format(a, "MMM d")} – ${format(b, "MMM d")}`;
  return [0, 1, 2, 3].map((i) => {
    if (frequency === "Daily") return format(subDays(end, i), "MMM d");
    if (frequency === "Weekly") {
      const to = subDays(end, i * 7);
      return span(subDays(to, 6), to);
    }
    const m = subMonths(end, i + 1);
    return span(startOfMonth(m), endOfMonth(m));
  });
}

const WEEK_KEYS = ["Week-05", "Week-04", "Week-02", "Week-01"];

// Recursively project a PnLRow so its weeklyValues are keyed by the active period labels.
function projectRow(row: PnLRow, frequency: Frequency, periods: string[]): PnLRow {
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
    children: row.children?.map((c) => projectRow(c, frequency, periods)),
  };
}

export default function ProfitLoss() {
  const [tableTab, setTableTab] = useState<"products" | "orders">("products");
  const [searchValue, setSearchValue] = useState("");
  const [columns, setColumns] = useState(COLUMN_DEFS);
  const [activeFilters, setActiveFilters] = useState<any[]>([]);
  const [detailProduct, setDetailProduct] = useState<ProfitabilityProduct | null>(null);
  const [showDeltas, setShowDeltas] = useState(false);
  // Page bar Compare (as on the Dashboard): drives both the P&L table and the products/orders table under it.
  const [compare, setCompare] = useState<CompareMode>("off");
  const [pnlFrequency, setPnlFrequency] = useState<Frequency>("Weekly");
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [productSearch, setProductSearch] = useState("");

  const { dateRange } = useFilter();
  // A quick range sets the grain it names: "(by days)" reads daily, "This Year (by months)" monthly.
  const rangeFrequency = presetFrequency(dateRange);
  useEffect(() => {
    if (rangeFrequency) setPnlFrequency(rangeFrequency as Frequency);
  }, [rangeFrequency]);
  const rangeEnd = dateRange?.to ?? dateRange?.from ?? new Date();
  const endKey = format(rangeEnd, "yyyy-MM-dd");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the day, not the Date object
  const periods = useMemo(() => periodLabels(pnlFrequency, rangeEnd), [pnlFrequency, endKey]);
  const projectedPnlData = useMemo(
    () => pnlData.map((row) => projectRow(row, pnlFrequency, periods)),
    [pnlFrequency, periods]
  );

  const filteredOrders = useMemo(() => {
    const q = searchValue.toLowerCase();
    return profitabilityOrders.filter((o) => {
      // the page bar's product search narrows Orders too: orders containing a picked product
      if (selectedProductIds.length > 0 && !o.products.some((p) => selectedProductIds.includes(p.id))) return false;
      return !q || o.orderId.toLowerCase().includes(q) || o.country.toLowerCase().includes(q) || o.products.some((p) => p.name.toLowerCase().includes(q));
    });
  }, [searchValue, selectedProductIds]);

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
  };

  const handleCloseDetail = () => {
    setDetailProduct(null);
  };

  const handleDownload = () => exportVisibleTable(null, "profit-loss.csv", "rows");

  const showDetail = !!detailProduct;

  return (
    <AppLayout>
      <div className={splitScroll(!!showDetail).row}>
        <div data-split-page className={splitScroll(!!showDetail).page}>
          <PageHeader title="Profit" accent="& Loss" subtitle="Every line of the story, from first sale to net profit" />

          <AppTaskbar
            showDateRange
            datePresets={PNL_DATE_PRESETS}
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
              />
            }
          >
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


          <PnLParameterTable data={projectedPnlData} weeks={periods} showDeltas={showDeltas} compare={compare} />

          {/* Products / Orders: the same tabs as the Dashboard, right above the table (press 1 or 2). */}
          <UnderlineTabs sticky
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
              hideSearch // one search on this page: the page bar's product search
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
              showDeltas={showDeltas || compare !== "off"}
              compare={compare}
              onMoreClick={handleOpenDetail}
              rows={10}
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
