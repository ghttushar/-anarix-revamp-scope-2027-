import { useState } from "react";
import { matchesFilters, type FilterGetters } from "@/lib/tableFilters";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { IntegrationsBanner } from "@/components/integrations/IntegrationsBanner";
import { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { CampaignTable } from "@/components/tables/CampaignTable";
import { AdGroupsTable } from "@/components/tables/AdGroupsTable";
import { ProductAdsTable } from "@/components/tables/ProductAdsTable";
import { KeywordTargetingTable } from "@/components/tables/KeywordTargetingTable";
import { SearchTermsTable } from "@/components/tables/SearchTermsTable";
import { PageTypeTable } from "@/components/tables/PageTypeTable";
import { PlatformTable } from "@/components/tables/PlatformTable";
import { ProductTargetingTable } from "@/components/tables/ProductTargetingTable";
import { CreateCampaignModal } from "@/components/advertising/CreateCampaignModal";
import { CreateCampaignPanel } from "@/components/panels/CreateCampaignPanel";
import { mockCampaigns, mockChartData, mockKPIData } from "@/data/mockCampaigns";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { useFilter } from "@/contexts/FilterContext";
import { Campaign, type MetricKey } from "@/types/campaign";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check, Plus } from "lucide-react";
import { toast } from "@/lib/toast";
import { useActivePanel } from "@/contexts/ActivePanelContext";
import { TagsProvider, useTags } from "@/contexts/TagsContext";
import { CampaignBulkActions, type CampaignBulkUpdate } from "@/components/advertising/CampaignBulkActionsBar";
import { useCurrency } from "@/contexts/CurrencyContext";
import { MultiSearchPicker } from "@/components/bars";
import { adPickerItems, AD_LEVEL_NOUN, isPicked } from "@/lib/adPickerItems";
type TabValue = "campaigns" | "ad-groups" | "product-ads" | "keywords" | "product-targeting" | "search-terms" | "page-type" | "platform";

interface FilterRule {
  id: string;
  field: string;
  operator: string;
  value: string;
}

const tabs = [
  { value: "campaigns", label: "Campaigns" },
  { value: "ad-groups", label: "Ad Groups" },
  { value: "product-ads", label: "Product Ads" },
  { value: "keywords", label: "Keyword Targeting" },
  { value: "product-targeting", label: "Product Targeting" },
  { value: "search-terms", label: "Search Terms" },
  { value: "page-type", label: "Page Type" },
  { value: "platform", label: "Platform" },
];

const COLUMN_DEFS: Record<string, { id: string; label: string }[]> = {
  campaigns: [
    { id: "active", label: "Active" },
    { id: "name", label: "Campaign Name" },
    { id: "startDate", label: "Start Date" }, { id: "endDate", label: "End Date" },
    { id: "biddingStrategy", label: "Bidding Strategy" }, { id: "dailyBudget", label: "Budget" },
    { id: "totalBudget", label: "Total Budget" }, { id: "spend", label: "Spend" },
    { id: "sales", label: "Sales" }, { id: "roas", label: "ROAS" }, { id: "impressions", label: "Impressions" },
    { id: "clicks", label: "Clicks" }, { id: "ctr", label: "CTR" }, { id: "acos", label: "ACOS" },
  ],
  "ad-groups": [
    { id: "status", label: "Status" }, { id: "name", label: "Ad Group" }, { id: "campaign", label: "Campaign" },
    { id: "bidAuto", label: "Bid Auto" }, { id: "impressions", label: "Impressions" }, { id: "clicks", label: "Clicks" },
    { id: "ctr", label: "CTR" }, { id: "adSpend", label: "Ad Spend" }, { id: "adSales", label: "Ad Sales" },
    { id: "roas", label: "ROAS" }, { id: "acos", label: "ACOS" },
  ],
  "product-ads": [
    { id: "status", label: "Status" }, { id: "productAd", label: "Product Ad" }, { id: "adGroup", label: "Ad Group" },
    { id: "campaign", label: "Campaign" }, { id: "impressions", label: "Impressions" }, { id: "clicks", label: "Clicks" },
    { id: "ctr", label: "CTR" }, { id: "adSpend", label: "Ad Spend" },
  ],
  keywords: [
    { id: "status", label: "Status" }, { id: "keyword", label: "Keyword" }, { id: "matchType", label: "Match Type" },
    { id: "adGroup", label: "Ad Group" }, { id: "campaign", label: "Campaign" }, { id: "impressions", label: "Impressions" },
    { id: "clicks", label: "Clicks" }, { id: "adSpend", label: "Ad Spend" },
  ],
  "product-targeting": [
    { id: "status", label: "Status" }, { id: "target", label: "Target" }, { id: "type", label: "Type" },
    { id: "adGroup", label: "Ad Group" }, { id: "campaign", label: "Campaign" }, { id: "impressions", label: "Impressions" },
    { id: "clicks", label: "Clicks" }, { id: "adSpend", label: "Ad Spend" }, { id: "adSales", label: "Ad Sales" },
    { id: "roas", label: "ROAS" }, { id: "acos", label: "ACOS" },
  ],
  "search-terms": [
    { id: "searchTerm", label: "Search Term" }, { id: "productAd", label: "Product Ad" }, { id: "keyword", label: "Keyword" },
    { id: "matchType", label: "Match Type" }, { id: "impressions", label: "Impressions" }, { id: "clicks", label: "Clicks" },
    { id: "adSpend", label: "Ad Spend" },
  ],
  "page-type": [
    { id: "pageType", label: "Page Type" }, { id: "bidModifier", label: "Bid Modifier" },
    { id: "impressions", label: "Impressions" }, { id: "adSpend", label: "Ad Spend" }, { id: "roas", label: "ROAS" },
  ],
  platform: [
    { id: "platform", label: "Platform" }, { id: "bidModifier", label: "Bid Modifier" },
    { id: "impressions", label: "Impressions" }, { id: "adSpend", label: "Ad Spend" }, { id: "roas", label: "ROAS" },
  ],
};

const FILTER_FIELDS: Record<string, string[]> = {
  campaigns: ["Campaign Status", "Campaign Name", "Campaign Type", "Daily Budget", "Spend", "ROAS", "ACOS", "Bidding Strategy"],
  "ad-groups": ["Status", "Ad Group Name", "Campaign Name", "Impressions", "ROAS"],
  "product-ads": ["Status", "Product Name", "SKU", "Ad Group", "Campaign"],
  keywords: ["Status", "Keyword", "Match Type", "Ad Group", "Campaign"],
  "product-targeting": ["Status", "Target", "Type", "Ad Group", "Campaign"],
  "search-terms": ["Search Term", "Keyword", "Match Type", "Campaign"],
  "page-type": ["Page Type", "Bid Modifier", "ROAS"],
  platform: ["Platform", "Bid Modifier", "ROAS"],
};

/** How each filter field (FILTER_FIELDS) reads its value off a row, per tab. */
const FILTER_GETTERS: Record<string, FilterGetters<any>> = {
  campaigns: {
    "Campaign Status": (r) => r.status, "Campaign Name": (r) => r.name, "Campaign Type": (r) => r.type,
    "Daily Budget": (r) => r.dailyBudget, Spend: (r) => r.spend, ROAS: (r) => r.roas, ACOS: (r) => r.acos,
    "Bidding Strategy": (r) => r.biddingStrategy,
  },
  "ad-groups": {
    Status: (r) => r.status, "Ad Group Name": (r) => r.name, "Campaign Name": (r) => r.campaignName,
    Impressions: (r) => r.impressions, ROAS: (r) => r.roas,
  },
  "product-ads": {
    Status: (r) => r.status, "Product Name": (r) => r.productName, SKU: (r) => r.sku,
    "Ad Group": (r) => r.adGroupName, Campaign: (r) => r.campaignName,
  },
  keywords: {
    Status: (r) => r.status, Keyword: (r) => r.keyword, "Match Type": (r) => r.matchType,
    "Ad Group": (r) => r.adGroupName, Campaign: (r) => r.campaignName,
  },
  "product-targeting": {
    Status: (r) => r.status, Target: (r) => `${r.targetValue} ${r.targetLabel ?? ""}`, Type: (r) => r.targetType,
    "Ad Group": (r) => r.adGroupName, Campaign: (r) => r.campaignName,
  },
  "search-terms": {
    "Search Term": (r) => r.searchTerm, Keyword: (r) => r.keyword, "Match Type": (r) => r.matchType,
    Campaign: (r) => r.campaignName,
  },
  "page-type": { "Page Type": (r) => r.pageType, "Bid Modifier": (r) => r.bidModifier, ROAS: (r) => r.roas },
  platform: { Platform: (r) => r.platform, "Bid Modifier": (r) => r.bidModifier, ROAS: (r) => r.roas },
};

const SORTABLE_FIELDS: Record<string, { id: string; label: string }[]> = {
  campaigns: [
    { id: "name", label: "Campaign Name" }, { id: "dailyBudget", label: "Budget" },
    { id: "spend", label: "Spend" }, { id: "sales", label: "Sales" }, { id: "roas", label: "ROAS" },
    { id: "impressions", label: "Impressions" }, { id: "clicks", label: "Clicks" },
    { id: "ctr", label: "CTR" }, { id: "acos", label: "ACOS" },
  ],
  "ad-groups": [
    { id: "name", label: "Ad Group" }, { id: "campaignName", label: "Campaign" },
    { id: "impressions", label: "Impressions" }, { id: "clicks", label: "Clicks" },
    { id: "adSpend", label: "Ad Spend" }, { id: "adSales", label: "Ad Sales" },
    { id: "roas", label: "ROAS" }, { id: "acos", label: "ACOS" },
  ],
  "product-ads": [
    { id: "productName", label: "Product" }, { id: "impressions", label: "Impressions" },
    { id: "clicks", label: "Clicks" }, { id: "adSpend", label: "Ad Spend" },
    { id: "roas", label: "ROAS" }, { id: "acos", label: "ACOS" },
  ],
  keywords: [
    { id: "keyword", label: "Keyword" }, { id: "impressions", label: "Impressions" },
    { id: "clicks", label: "Clicks" }, { id: "adSpend", label: "Ad Spend" },
    { id: "roas", label: "ROAS" }, { id: "acos", label: "ACOS" },
  ],
  "product-targeting": [
    { id: "targetLabel", label: "Target" }, { id: "impressions", label: "Impressions" },
    { id: "clicks", label: "Clicks" }, { id: "adSpend", label: "Ad Spend" },
    { id: "roas", label: "ROAS" }, { id: "acos", label: "ACOS" },
  ],
  "search-terms": [
    { id: "searchTerm", label: "Search Term" }, { id: "impressions", label: "Impressions" },
    { id: "clicks", label: "Clicks" }, { id: "adSpend", label: "Ad Spend" },
  ],
  "page-type": [
    { id: "pageType", label: "Page Type" }, { id: "impressions", label: "Impressions" },
    { id: "adSpend", label: "Ad Spend" }, { id: "roas", label: "ROAS" },
  ],
  platform: [
    { id: "platform", label: "Platform" }, { id: "impressions", label: "Impressions" },
    { id: "adSpend", label: "Ad Spend" }, { id: "roas", label: "ROAS" },
  ],
};

const AVAILABLE_METRICS = [
  { key: "impressions", label: "Impressions", format: "number" as const },
  { key: "clicks", label: "Clicks", format: "number" as const },
  { key: "spend", label: "Ad Spend", format: "currency" as const },
  { key: "sales", label: "Ad Sales", format: "currency" as const },
  { key: "orders", label: "Ad Orders", format: "number" as const },
  { key: "roas", label: "ROAS", format: "decimal" as const },
  { key: "acos", label: "ACOS", format: "percentage" as const },
  { key: "ctr", label: "CTR", format: "percentage" as const },
  { key: "cpc", label: "CPC", format: "currency" as const },
];

/** Figures for every metric the KPI picker offers (current, previous period). */
const METRIC_FIGURES: Record<string, { value: number; previousValue: number }> = {
  ...Object.fromEntries(mockKPIData.map((k) => [k.label, { value: k.value, previousValue: k.previousValue }])),
  Clicks: { value: 18432, previousValue: 16910 },
  "Ad Orders": { value: 1104, previousValue: 1012 },
  ACOS: { value: 22.12, previousValue: 22.29 },
  CTR: { value: 1.48, previousValue: 1.54 },
  CPC: { value: 0.46, previousValue: 0.43 },
};
/** KPI label → chart series. Every metric a KPI card can show has a line in the chart. */
const KPI_CHART_KEY: Record<string, MetricKey> = {
  "Ad Spend": "adSpend", "Ad Sales": "adSales", "Ad Units": "units", "Ad Orders": "orders",
  ROAS: "roas", Impressions: "impressions", Clicks: "clicks", CTR: "ctr", CPC: "cpc", ACOS: "acos",
};
/** The daily series, with orders and units filled in (mock: derived from clicks) so those KPIs chart too. */
const KPI_CHART_DATA = mockChartData.map((p) => ({
  ...p,
  orders: p.orders ?? Math.round((p.clicks ?? 0) * 0.11),
  units: p.units ?? Math.round((p.clicks ?? 0) * 0.125),
}));

const PICKER_METRICS = AVAILABLE_METRICS.map((m) => ({
  ...m,
  value: METRIC_FIGURES[m.label]?.value,
}));

const breadcrumbItems = [
  { label: "Advertising", href: "/advertising/campaigns" },
  { label: "Campaign Manager" },
];
export default function CampaignManager() {
  return (
    <TagsProvider>
      <CampaignManagerInner />
    </TagsProvider>
  );
}

function CampaignManagerInner() {
  const navigate = useNavigate();
  const { isWalmart } = useMarketplace();
  const { adType, setAdType } = useFilter();
  const { setDataPanel } = useActivePanel();
  const [campaigns, setCampaigns] = useState<Campaign[]>(mockCampaigns);
  // Tab, search, filters, columns and sort survive opening a campaign and coming Back (§15).
  const [activeTab, setActiveTab] = usePersistentState<TabValue>("cm:tab", "campaigns");
  const [searchQuery, setSearchQuery] = usePersistentState("cm:search", "");
  // The page bar's multi-select search: what's kept on each tab (empty = everything shows).
  const [pickedByTab, setPickedByTab] = usePersistentState<Record<string, string[]>>("cm:picked", {});
  const picked = pickedByTab[activeTab] ?? [];
  const setPicked = (ids: string[]) => setPickedByTab((prev) => ({ ...prev, [activeTab]: ids }));
  const [viewMode, setViewMode] = useState<"view" | "edit">("view");
  const [activeFilters, setActiveFilters] = usePersistentState<FilterRule[]>("cm:filters", []);
  const [hiddenColumns, setHiddenColumns] = usePersistentState<Set<string>>("cm:hidden", new Set());
  const [selectedKPIs, setSelectedKPIs] = useState<string[]>(
    mockKPIData.slice(0, 5).map((k) => k.label)
  );
  const [showImpact, setShowImpact] = useState(false);
  const [showDeltas, setShowDeltas] = usePersistentState("cm:deltas", false);
  const [sortField, setSortField] = usePersistentState<string | null>("cm:sortField", null);
  const [sortDirection, setSortDirection] = usePersistentState<"asc" | "desc">("cm:sortDir", "asc");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const { commitDrafts, discardDrafts } = useTags();
  // Campaigns changed in this edit session: drives the leave guard and the "what was saved" message.
  const [edited, setEdited] = useState<Set<string>>(new Set());
  const markEdited = (ids: string[]) => viewMode === "edit" && setEdited((prev) => new Set([...prev, ...ids]));
  const guard = useLeaveGuard(viewMode === "edit" && edited.size > 0, `Your edits to ${edited.size} campaign${edited.size === 1 ? "" : "s"} haven't been saved and will be lost.`);
  // Leaving edit mode: Save changes (the toolbar's primary action) or the Edit toggle's Save / Discard dialog.
  const saveEdits = async () => {
    await mockRequest();
    commitDrafts();
    const n = edited.size;
    setSelectedIds(new Set());
    setEdited(new Set());
    toast.success(n ? `Changes saved · ${n} campaign${n === 1 ? "" : "s"} updated` : "Nothing changed", { description: n ? "They're live on Amazon within a few minutes." : undefined });
  };
  const discardEdits = () => { discardDrafts(); setSelectedIds(new Set()); setEdited(new Set()); };
  const { formatCurrency } = useCurrency();

  // Cards follow the chosen order, and any metric in the picker can go on a card (not only the first five).
  const kpiItems = selectedKPIs
    .map((label) => METRIC_FIGURES[label] && { label, ...METRIC_FIGURES[label] })
    .filter(Boolean)
    .map((kpi, index) => ({
      label: kpi!.label,
      value: kpi!.value,
      previousValue: kpi!.previousValue,
      format: (AVAILABLE_METRICS.find((m) => m.label === kpi!.label)?.format ?? "number") as "currency" | "number" | "percentage" | "decimal",
      accentColor: index === 0 ? "primary" : index === 1 ? "success" : index === 2 ? "accent" : index === 3 ? "warning" : "destructive",
    }));

  const currentColumnDefs = COLUMN_DEFS[activeTab] || [];
  const columns = currentColumnDefs.map((c) => ({ ...c, visible: !hiddenColumns.has(c.id) }));

  const handleColumnToggle = (columnId: string) => {
    setHiddenColumns((prev) => {
      const next = new Set(prev);
      if (next.has(columnId)) next.delete(columnId); else next.add(columnId);
      return next;
    });
  };

  const handleSelectAllColumns = () => setHiddenColumns(new Set());
  const handleClearAllColumns = () => setHiddenColumns(new Set(currentColumnDefs.map((c) => c.id)));

  const handleActiveToggle = (id: string, isActive: boolean) => {
    markEdited([id]);
    setCampaigns((prev) =>
      prev.map((c) => c.id === id ? { ...c, isActive, status: isActive ? "live" : "paused" } : c)
    );
  };

  const handleCampaignUpdate = (id: string, updates: Partial<Campaign>) => {
    markEdited([id]);
    setCampaigns((prev) =>
      prev.map((c) => c.id === id ? { ...c, ...updates } : c)
    );
  };

  const handleBulkUpdate = (update: CampaignBulkUpdate) => {
    markEdited(Array.from(selectedIds));
    setCampaigns((prev) =>
      prev.map((c) => (selectedIds.has(c.id) ? { ...c, ...(typeof update === "function" ? update(c) : update) } : c))
    );
  };

  const handleKPISwap = (index: number, newMetricKey: string) => {
    const metric = AVAILABLE_METRICS.find((m) => m.key === newMetricKey);
    if (!metric) return;
    setSelectedKPIs((prev) => {
      const next = [...prev];
      next[index] = metric.label;
      return next;
    });
  };

  const handleCreateCampaign = (data: { name: string; type: string; biddingStrategy: string; dailyBudget: number; startDate: string; endDate?: string }) => {
    const newCampaign: Campaign = {
      id: `camp-new-${Date.now()}`, name: data.name, status: "live", isActive: true,
      biddingStrategy: data.biddingStrategy as any, type: data.type as any,
      dailyBudget: data.dailyBudget, totalBudget: data.dailyBudget * 30,
      spend: 0, sales: 0, roas: 0, impressions: 0, clicks: 0, ctr: 0, acos: 0, orders: 0, cpc: 0, units: 0,
      startDate: data.startDate, endDate: data.endDate,
    };
    setCampaigns((prev) => [newCampaign, ...prev]);
  };

  // Every campaign the table holds across all its pages (it filters by the search the same way).
  const matchingCampaignIds = campaigns.filter((c) => isPicked(picked, c.id)).map((c) => c.id);

  // The toolbar's applied filters, as a row test for the current tab's table.
  const rowFilter = activeFilters.length
    ? (row: unknown) => matchesFilters(row, activeFilters, FILTER_GETTERS[activeTab] ?? {})
    : undefined;

  const renderTable = () => {
    // Mobile uses the same desktop tables — CSS handles the horizontal
    // scroll + sticky first column. Drill-down detail screens keep their
    switch (activeTab) {
      case "campaigns": return <CampaignTable campaigns={campaigns} onActiveToggle={handleActiveToggle} onCampaignUpdate={handleCampaignUpdate} showTotalBudget={isWalmart} pickedIds={picked} rowFilter={rowFilter} viewMode={viewMode} onRowClick={(id) => guard(() => navigate(`/advertising/campaigns/${id}`))} hiddenColumns={hiddenColumns} showDeltas={showDeltas} selectedIds={selectedIds} onSelectionChange={setSelectedIds} editedIds={edited} />;
      case "ad-groups": return <AdGroupsTable pickedIds={picked} rowFilter={rowFilter} showDeltas={showDeltas} />;
      case "product-ads": return <ProductAdsTable pickedIds={picked} rowFilter={rowFilter} showDeltas={showDeltas} />;
      case "keywords": return <KeywordTargetingTable pickedIds={picked} rowFilter={rowFilter} showDeltas={showDeltas} />;
      case "product-targeting": return <ProductTargetingTable pickedIds={picked} rowFilter={rowFilter} showDeltas={showDeltas} />;
      case "search-terms": return <SearchTermsTable pickedIds={picked} rowFilter={rowFilter} showDeltas={showDeltas} />;
      case "page-type": return <PageTypeTable pickedIds={picked} rowFilter={rowFilter} showDeltas={showDeltas} />;
      case "platform": return <PlatformTable pickedIds={picked} rowFilter={rowFilter} showDeltas={showDeltas} />;
      default: return null;
    }
  };

  return (
    <AppLayout>
      <div className="flex flex-1 min-h-0 min-w-0">
        <div className="flex-1 min-w-0 space-y-6">
        <PageHeader
            title="Campaign Manager"
            subtitle="Every campaign in one place — what it spends, what it earns"
          />
          <IntegrationsBanner />
          <AppTaskbar
            squircle
            showDateRange
            showAdType
            showFrequency
            showRunButton
            onRun={() => mockRequest()}
            searchSlot={
              <MultiSearchPicker
                key={activeTab}
                items={adPickerItems(activeTab, campaigns)}
                selected={picked}
                onChange={setPicked}
                noun={AD_LEVEL_NOUN[activeTab]}
                placeholder={`Search ${AD_LEVEL_NOUN[activeTab]}…`}
              />
            }
          />
          {/* The table views sit right under the page bar, above the KPIs and chart they drive. */}
          <UnderlineTabs tabs={tabs} value={activeTab} onChange={(v) => setActiveTab(v as TabValue)} />

          {/* KPIs and chart are one card: whatever metric a KPI shows is drawn in the chart below it. */}
          <div data-kpi-chart className="overflow-hidden rounded-lg border border-border bg-card">
            <InlineKPIStrip items={kpiItems} availableMetrics={PICKER_METRICS} onMetricChange={handleKPISwap} />
            <PerformanceChart
              data={KPI_CHART_DATA}
              showImpact={showImpact}
              onShowImpactChange={setShowImpact}
              selectedMetrics={selectedKPIs.map((l) => KPI_CHART_KEY[l]).filter((k): k is MetricKey => !!k)}
              className="rounded-none border-0 border-t"
            />
          </div>

          <DataTableToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={`Search ${activeTab.replace("-", " ")}...`}
            hideSearch
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            showViewToggle={activeTab === "campaigns" || activeTab === "ad-groups" || activeTab === "keywords"}
            columns={columns}
            onColumnToggle={handleColumnToggle}
            onSelectAllColumns={handleSelectAllColumns}
            onClearAllColumns={handleClearAllColumns}
            activeFilters={activeFilters}
            onFiltersChange={setActiveFilters}
            filterFields={FILTER_FIELDS[activeTab] || []}
            onDownload={() => exportVisibleTable(null, "campaign-manager.csv", "campaigns")}
            showDeltas={showDeltas}
            onShowDeltasChange={setShowDeltas}
            sortableFields={SORTABLE_FIELDS[activeTab] || []}
            sortField={sortField}
            sortDirection={sortDirection}
            onSortChange={(field, dir) => { setSortField(field); setSortDirection(dir); }}
            onEditSave={saveEdits}
            onEditDiscard={discardEdits}
            selection={viewMode === "edit" && activeTab === "campaigns" ? {
              count: selectedIds.size,
              total: matchingCampaignIds.length,
              onClear: () => setSelectedIds(new Set()),
              onSelectAll: () => setSelectedIds(new Set(matchingCampaignIds)),
            } : undefined}
            editActions={activeTab === "campaigns" ? (
              <CampaignBulkActions selectedIds={Array.from(selectedIds)} onBulkUpdate={handleBulkUpdate} />
            ) : undefined}
            primaryAction={viewMode === "edit"
              ? { label: "Save changes", icon: Check, write: true, onClick: saveEdits, hold: { onDone: () => setViewMode("view") } }
              : { label: "Create campaign", write: true, onClick: () => navigate("/advertising/campaign-creator") }}
          />



          {renderTable()}
        </div>

        <CreateCampaignPanel onSubmit={handleCreateCampaign} />
      </div>

      <CreateCampaignModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={handleCreateCampaign}
      />
</AppLayout>
  );
}
