import { useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars";
import { adPickerItems, AD_LEVEL_NOUN, type AdLevel } from "@/lib/adPickerItems";
import { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { CampaignInfoCard } from "@/components/advertising/CampaignInfoCard";
import { AdLevelTable, useAdTableToolbar } from "@/hooks/useAdTableToolbar";
import { mockCampaigns, mockChartData, mockKPIData } from "@/data/mockCampaigns";
import { Button } from "@/components/ui/button";
import { Play } from "lucide-react";
import { useFilter } from "@/contexts/FilterContext";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { CampaignAutomation, CampaignHistory } from "@/components/advertising/CampaignAutomation";
import { toast } from "@/lib/toast";
import type { Campaign } from "@/types/campaign";
type TabValue = "ad-groups" | "product-ads" | "keywords" | "search-terms" | "negative-targeting" | "placements" | "automation" | "history";

const tabs = [
  { value: "ad-groups", label: "Ad Groups" },
  { value: "product-ads", label: "Product Ads" },
  { value: "keywords", label: "Targeting" },
  { value: "search-terms", label: "Search Terms" },
  { value: "negative-targeting", label: "Negative Targeting (Ad Group)" },
  { value: "placements", label: "Placement Percentage" },
  { value: "automation", label: "Automation" },
  { value: "history", label: "History" },
];
const TAB_VALUES = tabs.map((t) => t.value);
/** Automation and History aren't ad tables: they bring their own table and toolbar. */
const OWN_TABLE: TabValue[] = ["automation", "history"];


const staticBreadcrumbItems = [
  { label: "Advertising", href: "/advertising/campaigns" },
  { label: "Campaign Detail" },
];
export default function CampaignDetail() {
  const { campaignId } = useParams();
  const navigate = useNavigate();
  const { adType } = useFilter();
  const viewKey = useLocation().pathname; // this view's saved state (§15)
  const [savedTab, setActiveTab] = usePersistentState<TabValue>(`${viewKey}:activeTab`, "ad-groups");
  const activeTab: TabValue = TAB_VALUES.includes(savedTab) ? savedTab : "ad-groups";
  const { marketplace } = useMarketplace();
  const ownTable = OWN_TABLE.includes(activeTab);
  const [searchQuery, setSearchQuery] = usePersistentState(`${viewKey}:searchQuery`, "");
  // The page bar's multi-select search: what's kept on each tab (empty = everything shows).
  const [pickedByTab, setPickedByTab] = usePersistentState<Record<string, string[]>>(`${viewKey}:picked`, {});
  // Placement Percentage is placements on Amazon and page types on Walmart; Automation/History fall back to ad groups for the (hidden) ad toolbar.
  const level: AdLevel = activeTab === "placements" ? (marketplace === "walmart" ? "page-type" : "placements") : ownTable ? "ad-groups" : (activeTab as AdLevel);
  const picked = pickedByTab[level] ?? [];
  const setPicked = (ids: string[]) => setPickedByTab((prev) => ({ ...prev, [level]: ids }));
  const [showImpact, setShowImpact] = useState(false);
  // The same toolbar as Campaign Manager: Edit, Delta, Sort, Filter, Columns, Export, per tab.
  const table = useAdTableToolbar({
    storageKey: viewKey,
    tab: level,
    pickedIds: picked,
    searchQuery,
    onSearchChange: setSearchQuery,
    exportName: "campaign-detail",
  });

  const [edits, setEdits] = useState<Partial<Campaign>>({});
  const found = mockCampaigns.find((c) => c.id === campaignId);
  const campaign = found ? { ...found, ...edits } : undefined;
  const campaignName = campaign?.name || `Campaign ${campaignId}`;
  const adTypeLabel = adType === "All" ? "SP" : adType;

  const kpiItems = mockKPIData.slice(0, 5).map((kpi, index) => ({
    label: kpi.label,
    value: kpi.value,
    previousValue: kpi.previousValue,
    format: kpi.format as "currency" | "number" | "percentage" | "decimal",
    accentColor: index === 0 ? "primary" : index === 1 ? "success" : index === 2 ? "accent" : index === 3 ? "warning" : "destructive",
  }));

  // Ad groups and product ads open their own page (through the leave guard while edits are unsaved).
  const onRowClick =
    activeTab === "ad-groups" ? (row: { id: string }) => table.guard(() => navigate(`/advertising/campaigns/${campaignId}/${row.id}`))
    : activeTab === "product-ads" ? (row: { id: string; adGroupId?: string }) => table.guard(() => navigate(`/advertising/campaigns/${campaignId}/${row.adGroupId}/${row.id}`))
    : undefined;

  return (
    <AppLayout>
      <div className="flex flex-1 min-h-0 min-w-0">
        <div className="flex-1 min-w-0 space-y-4">
          <PageHeader title="Advertising" />

          <AppTaskbar
            breadcrumbs={[{ label: "Campaign Manager", href: "/advertising/campaigns" }, { label: campaignName }]}
            showDateRange showFrequency
            searchSlot={ownTable ? undefined : (
              <MultiSearchPicker
                key={level}
                items={adPickerItems(level)}
                selected={picked}
                onChange={setPicked}
                noun={AD_LEVEL_NOUN[level]}
                placeholder={`Search ${AD_LEVEL_NOUN[level]}…`}
              />
            )}
          />
          <UnderlineTabs sticky tabs={tabs} value={activeTab} onChange={(v) => setActiveTab(v as TabValue)} />

          {campaign && <CampaignInfoCard campaign={campaign} onUpdate={(u) => setEdits((e) => ({ ...e, ...u }))} />}

          <div className="space-y-3">
            <InlineKPIStrip items={kpiItems} />
            <PerformanceChart data={mockChartData} showImpact={showImpact} onShowImpactChange={setShowImpact} />
          </div>


          {activeTab === "automation" ? <CampaignAutomation />
            : activeTab === "history" ? <CampaignHistory campaignName={campaignName} />
            : (
              <>
                <DataTableToolbar {...table.toolbarProps} />
                <AdLevelTable key={`${activeTab}-${level}`} tab={level} props={table.tableProps} onRowClick={onRowClick} />
              </>
            )}

        </div>

      </div>
</AppLayout>
  );
}
