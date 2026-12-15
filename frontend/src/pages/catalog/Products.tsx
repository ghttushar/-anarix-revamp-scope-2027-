import { useState } from "react";
import { useLocation } from "react-router-dom";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { CatalogProductsTable } from "@/components/catalog/CatalogProductsTable";
import { catalogProducts } from "@/data/mockCatalog";
import { useSearchPicks } from "@/lib/useSearchPicks";
import { StatusBulkAction } from "@/components/advertising/StatusBulkAction";
import { CogsUploadButton } from "@/components/cogs/CogsActions";
import { useCogs } from "@/components/cogs/CogsStore";
import { cogsSkuOfProduct } from "@/data/mockCogs";
import type { CogsMethod } from "@/types/cogs";
import type { CatalogProduct } from "@/types/catalog";
import { FilterButton, MultiSearchPicker } from "@/components/bars";
import { matchesFilters, type FilterGetters, type FilterRule } from "@/lib/tableFilters";
const COLUMN_DEFS = [
  { id: "reviews", label: "Reviews", visible: true },
  { id: "inventoryCount", label: "Inventory", visible: true },
  { id: "inventoryValueCogs", label: "Value (COGS)", visible: true },
  { id: "inventoryValueRetail", label: "Value (Retail)", visible: true },
  { id: "price", label: "Price", visible: true },
  { id: "cogs", label: "COGS", visible: true },
  { id: "totalSales", label: "Total Sales", visible: true },
  { id: "gmv", label: "GMV", visible: true },
  { id: "totalUnits", label: "Units", visible: true },
  { id: "refundSales", label: "Refund Sales", visible: true },
  { id: "cancelledSales", label: "Cancelled", visible: true },
  { id: "advertised", label: "Advertised", visible: true },
  { id: "adSpend", label: "Ad Spend", visible: true },
];

const SORTABLE_FIELDS = [
  { id: "name", label: "Product Name" },
  { id: "inventoryCount", label: "Inventory" },
  { id: "price", label: "Price" },
  { id: "cogs", label: "COGS" },
  { id: "totalSales", label: "Total Sales" },
  { id: "gmv", label: "GMV" },
  { id: "totalUnits", label: "Units" },
  { id: "adSpend", label: "Ad Spend" },
];

/** The page bar's Filter: each field and how to read it off a product. */
const CATALOG_FILTERS: FilterGetters<CatalogProduct> = {
  "Product Name": (p) => p.name,
  "Item ID": (p) => p.itemId,
  SKU: (p) => p.sku,
  Status: (p) => p.status,
  Price: (p) => p.price,
  COGS: (p) => p.cogs,
  Inventory: (p) => p.inventoryCount,
  "Ad Spend": (p) => p.adSpend,
};


const breadcrumbItems = [
  { label: "Catalog", href: "/catalog/products" },
  { label: "Products" },
];
export default function CatalogProducts() {
  const viewKey = useLocation().pathname; // this view's saved state (§15)
  const [searchQuery, setSearchQuery] = usePersistentState(`${viewKey}:searchQuery`, "");
  const [columns, setColumns] = useState(COLUMN_DEFS);
  const [activeFilters, setActiveFilters] = usePersistentState<FilterRule[]>(`${viewKey}:activeFilters`, []);
  const [showDeltas, setShowDeltas] = usePersistentState(`${viewKey}:showDeltas`, false);
  const [sortField, setSortField] = usePersistentState<string | null>(`${viewKey}:sortField`, null);
  const [sortDirection, setSortDirection] = usePersistentState<"asc" | "desc">(`${viewKey}:sortDirection`, "asc");
  // Edit mode: costs edit in the row (COGS cell), and ticked products can switch cost method together.
  const [viewMode, setViewModeState] = useState<"view" | "edit">("view");
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const setViewMode = (m: "view" | "edit") => { setViewModeState(m); if (m === "view") setTicked(new Set()); };
  const onTick = (ids: string[], on: boolean) => setTicked((p) => { const n = new Set(p); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const { setMethods } = useCogs();
  // The search is multi-select: tick products to keep them (nothing ticked = all).
  const picks = useSearchPicks(catalogProducts, (p) => ({ id: p.id, name: p.name, image: p.image, meta: [{ label: "ID", value: p.itemId }, { label: "SKU", value: p.sku }] }), "products");
  const listed = picks.apply(catalogProducts).filter((p) => activeFilters.length === 0 || matchesFilters(p, activeFilters, CATALOG_FILTERS));
  const tickedHere = listed.filter((p) => ticked.has(p.id));
  const none = tickedHere.length === 0;
  const setMethod = async (m: CogsMethod) => {
    const skus = tickedHere.map((p) => cogsSkuOfProduct(p.id)).filter((x): x is string => !!x);
    await setMethods(skus, m);
    setTicked(new Set());
  };


  return (
    <AppLayout>
      <div className="flex h-full min-h-0 flex-col space-y-6">
        <PageHeader
          title="Products Catalog"
          subtitle="Every product, its price, its cost and what's left in stock"
        />
        {/* Search and Filter belong to the page: they sit in the page bar, and what's applied lists on its second line. */}
        <AppTaskbar
          showDateRange
          showRunButton
          onRun={() => mockRequest()}
          searchSlot={
            <MultiSearchPicker
              items={picks.picker.items}
              selected={picks.picker.selected}
              onChange={picks.picker.onChange}
              noun="products"
              placeholder="Search products…"
            />
          }
        >
          <FilterButton variant="chip" fields={Object.keys(CATALOG_FILTERS)} value={activeFilters} onChange={setActiveFilters} />
        </AppTaskbar>

        <DataTableToolbar
          hideSearch
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          columns={columns}
          onColumnToggle={(id) => setColumns((prev) => prev.map((c) => c.id === id ? { ...c, visible: !c.visible } : c))}
          onSelectAllColumns={() => setColumns((prev) => prev.map((c) => ({ ...c, visible: true })))}
          onClearAllColumns={() => setColumns((prev) => prev.map((c) => ({ ...c, visible: false })))}
          onDownload={() => exportVisibleTable(null, "products.csv", "products")}
          showDeltas={showDeltas}
          onShowDeltasChange={setShowDeltas}
          tools={<CogsUploadButton />}
          showViewToggle
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          selection={{
            count: tickedHere.length,
            total: listed.length,
            onClear: () => setTicked(new Set()),
            onSelectAll: () => setTicked(new Set(listed.map((p) => p.id))),
            actions: (
              <StatusBulkAction<CogsMethod>
                name="Cost method"
                none={none}
                hint={none ? "Tick products first" : `Switches ${tickedHere.length} product${tickedHere.length === 1 ? "" : "s"}; history is repriced`}
                onSelect={setMethod}
                options={[{ value: "PERIOD", label: "Period", tone: "on" }, { value: "FIFO", label: "FIFO", tone: "on" }]}
              />
            ),
          }}
          sortableFields={SORTABLE_FIELDS}
          sortField={sortField}
          sortDirection={sortDirection}
          onSortChange={(field, dir) => { setSortField(field); setSortDirection(dir); }}
        />

        <CatalogProductsTable
          products={listed}
          editing={viewMode === "edit"}
          ticked={ticked}
          onTick={onTick}
          searchQuery=""
          showDeltas={showDeltas}
          sortField={sortField}
          sortDirection={sortDirection}
        />
      </div>
</AppLayout>
  );
}
