import { ProductThumb } from "@/components/kit/ProductThumb";
import { Fragment, useMemo, useState, useEffect } from "react";
import { removeWithUndo } from "@/lib/undo";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { BarChipTrigger, BarFilters, SearchField, ProductSearchPicker } from "@/components/bars";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { ScatterPlotChart } from "@/components/profitability/ScatterPlotChart";
import { ProductTrendsModal } from "@/components/profitability/ProductTrendsModal";
import { ProductDetailPanel, splitScroll } from "@/components/profitability/ProductDetailPanel";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { matchesFilters, type FilterGetters, type FilterRule } from "@/lib/tableFilters";

/** What the Trends table can be filtered by (the toolbar's Filter editor), and how each is read off a product. */
const TRENDS_FILTERS: FilterGetters<ProfitabilityProduct> = {
  "Product name": (p) => p.name,
  "Item ID": (p) => p.itemId,
  SKU: (p) => p.sku,
  Price: (p) => p.price,
  GMV: (p) => p.gmv,
  Units: (p) => p.units,
  "Ad spend": (p) => p.adSpend,
  "Net profit": (p) => p.netProfit,
};
import { TablePagination } from "@/components/tables/TablePagination";
import { scatterData, profitabilityProducts, profitabilityMetrics } from "@/data/mockProfitability";
import { ProfitabilityProduct } from "@/types/profitability";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableTotalsRow, TableFooter } from "@/components/ui/table";
import { SortableTableHead, getSortHandler, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import { cn } from "@/lib/utils";
import { Info, TrendingUp, ChevronDown, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { useCurrency } from "@/contexts/CurrencyContext";



const breadcrumbItems = [
  { label: "Profitability", href: "/profitability/trends" },
  { label: "Trends" },
];

type Frequency = "Daily" | "Weekly" | "Monthly";

const frequencyColumns: Record<Frequency, string[]> = {
  Daily: ["Day-01", "Day-02", "Day-03", "Day-04"],
  Weekly: ["Week-01", "Week-02", "Week-04", "Week-05"],
  Monthly: ["Jan", "Feb", "Mar", "Apr"],
};

export default function ProfitabilityTrends() {
  const { formatCurrency } = useCurrency();
  const [selectedMetric, setSelectedMetric] = useState("Total Sales");
  // Trends reads week by week (no Frequency control on this page).
  const frequency = "Weekly" as Frequency;
  const [searchValue, setSearchValue] = useState("");
  const [trendsProduct, setTrendsProduct] = useState<ProfitabilityProduct | null>(null);
  const [detailProduct, setDetailProduct] = useState<ProfitabilityProduct | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [activeFilters, setActiveFilters] = useState<FilterRule[]>([]);
  // Group by (page bar): each group's rows sit together (no header rows); the table's sort orders rows inside a group.
  const [groupBy, setGroupBy] = useState<"none" | "category" | "profit">("none");


  const columns = frequencyColumns[frequency];

  // Build a numeric key for any column label, falling back to weekly data deterministically.
  const valueForColumn = (p: ProfitabilityProduct, col: string, idx: number) => {
    if (p.weeklyData?.[col] != null) return p.weeklyData[col];
    const weeklyKeys = Object.keys(p.weeklyData ?? {});
    const fallback = weeklyKeys.length ? p.weeklyData![weeklyKeys[idx % weeklyKeys.length]] : 0;
    if (frequency === "Daily") return Math.round(fallback / 7);
    if (frequency === "Monthly") return Math.round(fallback * 4.3);
    return fallback;
  };

  const filteredProducts = useMemo(
    () =>
      profitabilityProducts.filter((p) => {
        if (selectedIds.length > 0 && !selectedIds.includes(p.id)) return false;
        if (activeFilters.length > 0 && !matchesFilters(p, activeFilters, TRENDS_FILTERS)) return false;
        if (!searchValue) return true;
        const q = searchValue.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.itemId.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
        );
      }),
    [searchValue, selectedIds, activeFilters]
  );

  // Header and toolbar share one sort: period columns and Total sort by their values, others by the product field.
  const sortedProducts = sortRows(filteredProducts, sortField, sortDirection, (p, f) => {
    if (f === "total") return columns.reduce((sum, c, idx) => sum + valueForColumn(p, c, idx), 0);
    const idx = columns.indexOf(f);
    if (idx >= 0) return valueForColumn(p, f, idx);
    return (p as unknown as Record<string, unknown>)[f];
  });

  const groupKey = (p: ProfitabilityProduct) =>
    groupBy === "category" ? p.name.split(" ").slice(0, 3).join(" ") : p.netProfit >= 0 ? "Profitable" : "Loss-making";
  const orderedProducts = groupBy === "none" ? sortedProducts : [...sortedProducts].sort((a, b) => groupKey(a).localeCompare(groupKey(b)));
  const paginatedProducts = orderedProducts.slice((page - 1) * pageSize, page * pageSize);

  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning([...columns, "total"]);
  const sp = { sortField, sortDirection, onSort: getSortHandler(sortField, setSortField, sortDirection, setSortDirection), pinnedColumns, onPinToggle: handlePinToggle };
  /** Pinned column: sticky style + opaque background (header or body/footer). */
  const pin = (field: string, className?: string, isHeader = false) => ({ style: ps(field), className: cn(className, pc(field, isHeader)) });

  useEffect(() => { setPage(1); }, [searchValue, selectedIds, frequency, activeFilters, groupBy]);


  // The page bar's product search: every product, with its ID, SKU and price.
  const { isAmazon } = useMarketplace();
  const pickerItems = useMemo(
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
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // Clearing the picked products is reversible: Undo puts them all back (§23).
  const clearSelection = () => {
    const before = selectedIds;
    removeWithUndo({ label: `${before.length} product${before.length === 1 ? "" : "s"} cleared`, remove: () => setSelectedIds([]), restore: () => setSelectedIds(before), restoredLabel: "Products restored" });
  };

  const handleDownload = () => exportVisibleTable(null, "trends.csv", "rows");

  return (
    <AppLayout>
      <div className={splitScroll(!!detailProduct).row}>
        <div data-split-page className={splitScroll(!!detailProduct).page}>
        <PageHeader title="Profitability" accent="Trends" subtitle="Which products are winning, growing or leaking" />

        <AppTaskbar
          showDateRange
          filters={[
            { key: "metric", label: "Metric", value: selectedMetric, onChange: setSelectedMetric,
              options: profitabilityMetrics.map((m) => ({ value: m, label: m })) },
            { key: "group", label: "Group by", value: groupBy, onChange: (v: string) => setGroupBy(v as typeof groupBy),
              options: [
                { value: "none", label: "None" },
                { value: "category", label: "Category" },
                { value: "profit", label: "Profit / loss" },
              ] },
          ]}
          showRunButton
          onRun={() => mockRequest()}
          searchSlot={
            <ProductSearchPicker
              products={pickerItems}
              selected={selectedIds}
              onChange={(ids) => (ids.length === 0 && selectedIds.length > 1 ? clearSelection() : setSelectedIds(ids))}
              codeLabel={isAmazon ? "ASIN" : "Item ID"}
            />
          }
        >
          <BarFilters fields={Object.keys(TRENDS_FILTERS)} value={activeFilters} onChange={setActiveFilters} />
        </AppTaskbar>


        <ScatterPlotChart
          data={scatterData}
          selectedIds={selectedIds}
          onPointToggle={(id) => toggleProduct(id)}
          onPointDetail={(id) => {
            const p = profitabilityProducts.find((x) => x.id === id);
            if (p) setDetailProduct(p);
          }}
        />


        <div className="space-y-3">
          <DataTableToolbar
            searchValue={searchValue}
            onSearchChange={(v) => setSearchValue(v)}
            hideSearch
            onDownload={handleDownload}
          />


          <div data-table-frame className="rounded-lg border border-border bg-card">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-card">
                    <SortableTableHead field="name" {...sp} isFixed className="sticky left-0 z-20 bg-card min-w-[320px]">Product Details</SortableTableHead>
                    {columns.map((c) => (
                      <SortableTableHead key={c} field={c} {...sp} align="right" {...pin(c, "pf-tone-lilac pf-head text-right min-w-[100px] whitespace-nowrap", true)}>
                        {c}
                      </SortableTableHead>
                    ))}
                    <SortableTableHead field="total" {...sp} align="right" {...pin("total", "pf-tone-teal pf-head text-right min-w-[120px] font-semibold whitespace-nowrap", true)}>Total</SortableTableHead>
                    <TableHead className="text-center min-w-[90px]">More Info</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedProducts.map((product) => {
                    const total = columns.reduce(
                      (sum, c, idx) => sum + valueForColumn(product, c, idx),
                      0
                    );
                    return (
                      <Fragment key={product.id}>
                      <TableRow className="hover:bg-hover group">
                        <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-hover transition-colors">
                          <div className="flex items-start gap-3">
                            <ProductThumb src={product.image} info={{ name: product.name, sku: product.sku, itemId: product.itemId, price: product.price }} />
                            <div className="flex flex-col min-w-0">
                              <span className="font-medium text-foreground line-clamp-1">{product.name}</span>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <span>{product.itemId}</span>
                                <span>•</span>
                                <span>{product.sku}</span>
                                <span>•</span>
                                <span>{formatCurrency(product.price)}</span>
                              </div>
                              <button
                                onClick={() => setTrendsProduct(product)}
                                className="mt-1 inline-flex items-center gap-1 self-start text-xs text-primary hover:underline"
                              >
                                <TrendingUp className="h-3 w-3" />
                                Trends
                              </button>
                            </div>
                          </div>
                        </TableCell>
                        {columns.map((c, idx) => {
                          const v = valueForColumn(product, c, idx);
                          return (
                            <TableCell key={c} {...pin(c, "text-right whitespace-nowrap")}>
                              {formatCurrency(v)}
                            </TableCell>
                          );
                        })}
                        <TableCell {...pin("total", "pf-tone-teal text-right font-semibold whitespace-nowrap")}>
                          <span className="pf-text">{formatCurrency(total)}</span>
                        </TableCell>
                        <TableCell className="text-center">
                          <button
                            onClick={() => setDetailProduct(product)}
                            className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                            title="View full breakdown"
                          >
                            More
                          </button>
                        </TableCell>
                      </TableRow>
                      </Fragment>
                    );
                  })}
                </TableBody>
                <TableFooter data-totals-foot>
                    <TableTotalsRow>
                      <TableCell className="sticky left-0 z-10 bg-card">Total</TableCell>
                      {columns.map((c, idx) => (
                        <TableCell key={c} {...pin(c, "text-right whitespace-nowrap")}>
                          {formatCurrency(
                            filteredProducts.reduce((sum, p) => sum + valueForColumn(p, c, idx), 0)
                          )}
                        </TableCell>
                      ))}
                      <TableCell {...pin("total", "text-right whitespace-nowrap")}>
                        {formatCurrency(
                          filteredProducts.reduce(
                            (sum, p) => sum + columns.reduce((s, c, idx) => s + valueForColumn(p, c, idx), 0),
                            0
                          )
                        )}
                      </TableCell>
                      <TableCell />
                    </TableTotalsRow>
                </TableFooter>
              </Table>
            </div>
            <TablePagination
              page={page}
              pageSize={pageSize}
              totalItems={filteredProducts.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>

        </div>
        </div>


        {detailProduct && (
          <ProductDetailPanel
            product={detailProduct}
            isOpen={!!detailProduct}
            onClose={() => setDetailProduct(null)}
          />
        )}
      </div>

      <ProductTrendsModal
        product={trendsProduct}
        isOpen={!!trendsProduct}
        onClose={() => setTrendsProduct(null)}
      />
    </AppLayout>
  );
}
