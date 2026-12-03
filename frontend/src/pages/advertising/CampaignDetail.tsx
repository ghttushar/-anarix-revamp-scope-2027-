import { useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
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
import { AdGroupsTable } from "@/components/tables/AdGroupsTable";
import { ProductAdsTable } from "@/components/tables/ProductAdsTable";
import { KeywordTargetingTable } from "@/components/tables/KeywordTargetingTable";
import { SearchTermsTable } from "@/components/tables/SearchTermsTable";
import { mockCampaigns, mockChartData, mockKPIData } from "@/data/mockCampaigns";
import { Button } from "@/components/ui/button";
import { Play } from "lucide-react";
import { useFilter } from "@/contexts/FilterContext";
import { toast } from "@/lib/toast";
import type { Campaign } from "@/types/campaign";
type TabValue = "ad-groups" | "product-ads" | "keywords" | "search-terms";

const tabs = [
  { value: "ad-groups", label: "Ad Groups" },
  { value: "product-ads", label: "Product Ads" },
  { value: "keywords", label: "Keywords" },
  { value: "search-terms", label: "Search Terms" },
];


const staticBreadcrumbItems = [
  { label: "Advertising", href: "/advertising/campaigns" },
  { label: "Campaign Detail" },
];
export default function CampaignDetail() {
  const { campaignId } = useParams();
  const navigate = useNavigate();
  const { adType } = useFilter();
  const viewKey = useLocation().pathname; // this view's saved state (§15)
  const [activeTab, setActiveTab] = usePersistentState<TabValue>(`${viewKey}:activeTab`, "ad-groups");
  const [searchQuery, setSearchQuery] = usePersistentState(`${viewKey}:searchQuery`, "");
  // The page bar's multi-select search: what's kept on each tab (empty = everything shows).
  const [pickedByTab, setPickedByTab] = usePersistentState<Record<string, string[]>>(`${viewKey}:picked`, {});
  const level = activeTab as AdLevel;
  const picked = pickedByTab[level] ?? [];
  const setPicked = (ids: string[]) => setPickedByTab((prev) => ({ ...prev, [level]: ids }));
  const [showImpact, setShowImpact] = useState(false);
  const [showDeltas, setShowDeltas] = usePersistentState(`${viewKey}:showDeltas`, false);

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

  const renderTable = () => {
    switch (activeTab) {
      case "ad-groups": return <AdGroupsTable pickedIds={picked} showDeltas={showDeltas} onRowClick={(ag) => navigate(`/advertising/campaigns/${campaignId}/${ag.id}`)} />;
      case "product-ads": return <ProductAdsTable pickedIds={picked} showAddButton showDeltas={showDeltas} onRowClick={(pa) => navigate(`/advertising/campaigns/${campaignId}/${pa.adGroupId}/${pa.id}`)} />;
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
            breadcrumbs={[{ label: "Campaign Manager", href: "/advertising/campaigns" }, { label: campaignName }]}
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

          {campaign && <CampaignInfoCard campaign={campaign} onUpdate={(u) => setEdits((e) => ({ ...e, ...u }))} />}

          <div className="space-y-3">
            <InlineKPIStrip items={kpiItems} />
            <PerformanceChart data={mockChartData} showImpact={showImpact} onShowImpactChange={setShowImpact} />
          </div>


          <DataTableToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={`Search ${activeTab.replace("-", " ")}...`}
            hideSearch
            onDownload={() => exportVisibleTable(null, "campaign-detail.csv", "ad groups")}
            showDeltas={showDeltas}
            onShowDeltasChange={setShowDeltas}
          />

          {renderTable()}
        </div>

      </div>
</AppLayout>
  );
}
