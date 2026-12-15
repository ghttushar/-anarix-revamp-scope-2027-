import { useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { IntegrationsBanner } from "@/components/integrations/IntegrationsBanner";
import { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { CreateCampaignModal } from "@/components/advertising/CreateCampaignModal";
import { CreateCampaignPanel } from "@/components/panels/CreateCampaignPanel";
import { mockChartData, mockKPIData } from "@/data/mockCampaigns";
import { Campaign, type MetricKey } from "@/types/campaign";
import { TagsProvider, useTags } from "@/contexts/TagsContext";
import { MultiSearchPicker } from "@/components/bars";
import { adPickerItems, AD_LEVEL_NOUN } from "@/lib/adPickerItems";
import { AdLevelTable, useAdTableToolbar } from "@/hooks/useAdTableToolbar";
type TabValue = "campaigns" | "ad-groups" | "product-ads" | "keywords" | "product-targeting" | "search-terms";

const tabs = [
  { value: "campaigns", label: "Campaigns" },
  { value: "ad-groups", label: "Ad Groups" },
  { value: "product-ads", label: "Product Ads" },
  { value: "keywords", label: "Keyword Targeting" },
  { value: "product-targeting", label: "Product Targeting" },
  { value: "search-terms", label: "Search Terms" },
];

// Columns, filters and sort for every tab live in lib/adTableConfig (shared with the campaign and ad group pages).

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

export default function CampaignManager() {
  return (
    <TagsProvider>
      <CampaignManagerInner />
    </TagsProvider>
  );
}

function CampaignManagerInner() {
  const navigate = useNavigate();
  // Tab, search, filters, columns and sort survive opening a campaign and coming Back (§15).
  const [storedTab, setActiveTab] = usePersistentState<TabValue>("cm:tab", "campaigns");
  // A tab saved before Page Type / Platform were removed falls back to Campaigns.
  const activeTab: TabValue = tabs.some((t) => t.value === storedTab) ? storedTab : "campaigns";
  const [searchQuery, setSearchQuery] = usePersistentState("cm:search", "");
  // The page bar's multi-select search: what's kept on each tab (empty = everything shows).
  const [pickedByTab, setPickedByTab] = usePersistentState<Record<string, string[]>>("cm:picked", {});
  const picked = pickedByTab[activeTab] ?? [];
  const setPicked = (ids: string[]) => setPickedByTab((prev) => ({ ...prev, [activeTab]: ids }));
  const [selectedKPIs, setSelectedKPIs] = useState<string[]>(
    mockKPIData.slice(0, 5).map((k) => k.label)
  );
  const [showImpact, setShowImpact] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const { commitDrafts, discardDrafts } = useTags();

  // One toolbar for every tab (and the campaign / ad group pages): Edit, Delta, Sort, Filter, Columns, Export.
  const table = useAdTableToolbar({
    storageKey: "cm",
    tab: activeTab,
    pickedIds: picked,
    searchQuery,
    onSearchChange: setSearchQuery,
    exportName: "campaign-manager",
    primaryAction: activeTab === "campaigns"
      ? { label: "Create campaign", write: true, onClick: () => navigate("/advertising/campaign-creator") }
      : undefined,
    // Tags are campaign-level drafts: they commit or drop with the Campaigns tab's edits.
    onSave: activeTab === "campaigns" ? commitDrafts : undefined,
    onDiscard: activeTab === "campaigns" ? discardDrafts : undefined,
  });
  const campaigns = table.rowsByTab.campaigns as unknown as Campaign[];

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
      biddingStrategy: data.biddingStrategy as Campaign["biddingStrategy"], type: data.type as Campaign["type"],
      dailyBudget: data.dailyBudget, totalBudget: data.dailyBudget * 30,
      spend: 0, sales: 0, roas: 0, impressions: 0, clicks: 0, ctr: 0, acos: 0, orders: 0, cpc: 0, units: 0,
      startDate: data.startDate, endDate: data.endDate,
    };
    table.setRows((prev) => [newCampaign as never, ...prev], "campaigns");
  };

  // Rows open their own page where one exists (campaign → its page, ad group → its page).
  const onRowClick = activeTab === "campaigns"
    ? (row: { id: string }) => table.guard(() => navigate(`/advertising/campaigns/${row.id}`))
    : activeTab === "ad-groups"
      ? (row: { id: string; campaignId?: string }) => table.guard(() => navigate(`/advertising/campaigns/${row.campaignId}/${row.id}`))
      : undefined;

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
          <UnderlineTabs sticky tabs={tabs} value={activeTab} onChange={(v) => setActiveTab(v as TabValue)} />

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

          <DataTableToolbar {...table.toolbarProps} />

          <AdLevelTable key={activeTab} tab={activeTab} props={table.tableProps} onRowClick={onRowClick} />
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
