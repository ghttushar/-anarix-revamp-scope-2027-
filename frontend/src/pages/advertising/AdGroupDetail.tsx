import { useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { AddProductsDialog } from "@/components/advertising/AddProductsDialog";
import { AdGroupSettingsPanel } from "@/components/advertising/AdGroupSettingsPanel";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars";
import { adPickerItems, AD_LEVEL_NOUN, type AdLevel } from "@/lib/adPickerItems";
import { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { AdGroupInfoCard } from "@/components/advertising/AdGroupInfoCard";
import { ProductAdsTable } from "@/components/tables/ProductAdsTable";
import { KeywordTargetingTable } from "@/components/tables/KeywordTargetingTable";
import { SearchTermsTable } from "@/components/tables/SearchTermsTable";
import { mockCampaigns, mockChartData, mockKPIData } from "@/data/mockCampaigns";
import { mockAdGroups } from "@/data/mockAdGroups";
import { Button } from "@/components/ui/button";
import { Play, Plus } from "lucide-react";
import { useFilter } from "@/contexts/FilterContext";
import { toast } from "@/lib/toast";
type TabValue = "product-ads" | "keywords" | "search-terms";

const tabs = [
  { value: "product-ads", label: "Product Ads" },
  { value: "keywords", label: "Keywords" },
  { value: "search-terms", label: "Search Terms" },
];


export default function AdGroupDetail() {
  const { campaignId, adGroupId } = useParams();
  const navigate = useNavigate();
  const { adType } = useFilter();
  const [addProductsOpen, setAddProductsOpen] = useState(false);
  const viewKey = useLocation().pathname; // this view's saved state (§15)
  const [activeTab, setActiveTab] = usePersistentState<TabValue>(`${viewKey}:activeTab`, "product-ads");
  const [searchQuery, setSearchQuery] = usePersistentState(`${viewKey}:searchQuery`, "");
  // The page bar's multi-select search: what's kept on each tab (empty = everything shows).
  const [pickedByTab, setPickedByTab] = usePersistentState<Record<string, string[]>>(`${viewKey}:picked`, {});
  const level = activeTab as AdLevel;
  const picked = pickedByTab[level] ?? [];
  const setPicked = (ids: string[]) => setPickedByTab((prev) => ({ ...prev, [level]: ids }));
  const [showImpact, setShowImpact] = useState(false);
  const [showDeltas, setShowDeltas] = usePersistentState(`${viewKey}:showDeltas`, false);

  const campaign = mockCampaigns.find((c) => c.id === campaignId);
  const adGroup = mockAdGroups.find((ag) => ag.id === adGroupId);
  const campaignName = campaign?.name || `Campaign ${campaignId}`;
  const adGroupName = adGroup?.name || `Ad Group ${adGroupId}`;
  const adTypeLabel = adType === "All" ? "SP" : adType;

  const kpiItems = mockKPIData.slice(0, 5).map((kpi, index) => ({
    label: kpi.label,
    value: kpi.value,
    previousValue: kpi.previousValue,
    format: kpi.format as "currency" | "number" | "percentage" | "decimal",
    accentColor: index === 0 ? "primary" : index === 1 ? "success" : index === 2 ? "accent" : index === 3 ? "warning" : "destructive",
  }));

  const renderTable = () => {
    switch (activeTab) {
      case "product-ads": return <ProductAdsTable pickedIds={picked} showAddButton showDeltas={showDeltas} onRowClick={(pa) => navigate(`/advertising/campaigns/${campaignId}/${adGroupId}/${pa.id}`)} />;
      case "keywords": return <KeywordTargetingTable pickedIds={picked} showDeltas={showDeltas} />;
      case "search-terms": return <SearchTermsTable pickedIds={picked} showDeltas={showDeltas} />;
      default: return null;
    }
  };

  return (
    <AppLayout>
      <div className="flex flex-1 min-h-0 min-w-0">
        <div className="flex-1 min-w-0 space-y-4">
          <PageHeader title="Advertising" />

          <AppTaskbar
            breadcrumbs={[
              { label: "Campaign Manager", href: "/advertising/campaigns" },
              { label: campaignName, href: `/advertising/campaigns/${campaignId}` },
              { label: adGroupName },
            ]}
            showDateRange showFrequency
            searchSlot={
              <MultiSearchPicker
                key={level}
                items={adPickerItems(level)}
                selected={picked}
                onChange={setPicked}
                noun={AD_LEVEL_NOUN[level]}
                placeholder={`Search ${AD_LEVEL_NOUN[level]}…`}
              />
            }
          />
          <UnderlineTabs tabs={tabs} value={activeTab} onChange={(v) => setActiveTab(v as TabValue)} />

          {adGroup && <AdGroupInfoCard adGroup={adGroup} />}

          <div className="space-y-3">
            <InlineKPIStrip items={kpiItems} />
            <PerformanceChart data={mockChartData} showImpact={showImpact} onShowImpactChange={setShowImpact} />
          </div>


          <DataTableToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={`Search ${activeTab.replace("-", " ")}...`}
            hideSearch
            onDownload={() => exportVisibleTable(null, "ad-group-detail.csv", "product ads")}
            showDeltas={showDeltas}
            onShowDeltasChange={setShowDeltas}
            primaryAction={activeTab === "product-ads" ? { label: "Add product ad", onClick: () => setAddProductsOpen(true) } : undefined}
          />

          {renderTable()}
        </div>

        {adGroup && <AdGroupSettingsPanel adGroup={adGroup} />}
        <AddProductsDialog open={addProductsOpen} onOpenChange={setAddProductsOpen} target={adGroupName} />
      </div>
</AppLayout>
  );
}
