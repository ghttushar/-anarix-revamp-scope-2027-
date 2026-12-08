import { useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { AddProductsDialog } from "@/components/advertising/AddProductsDialog";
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
import type { AdGroup } from "@/types/advertising";
import { AdLevelTable, useAdTableToolbar } from "@/hooks/useAdTableToolbar";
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
  // The same toolbar as Campaign Manager: Edit, Delta, Sort, Filter, Columns, Export, per tab.
  const table = useAdTableToolbar({
    storageKey: viewKey,
    tab: level,
    pickedIds: picked,
    searchQuery,
    onSearchChange: setSearchQuery,
    exportName: "ad-group-detail",
    primaryAction: activeTab === "product-ads" ? { label: "Add product ad", write: true, onClick: () => setAddProductsOpen(true) } : undefined,
  });

  const campaign = mockCampaigns.find((c) => c.id === campaignId);
  const [adGroupEdits, setAdGroupEdits] = useState<Partial<AdGroup>>({});
  const foundAdGroup = mockAdGroups.find((ag) => ag.id === adGroupId);
  const adGroup = foundAdGroup ? { ...foundAdGroup, ...adGroupEdits } : undefined;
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

  // Product ads open their own page (through the leave guard while edits are unsaved).
  const onRowClick = activeTab === "product-ads"
    ? (row: { id: string }) => table.guard(() => navigate(`/advertising/campaigns/${campaignId}/${adGroupId}/${row.id}`))
    : undefined;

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

          {adGroup && <AdGroupInfoCard adGroup={adGroup} onUpdate={(u) => setAdGroupEdits((e) => ({ ...e, ...u }))} />}

          <div className="space-y-3">
            <InlineKPIStrip items={kpiItems} />
            <PerformanceChart data={mockChartData} showImpact={showImpact} onShowImpactChange={setShowImpact} />
          </div>


          <DataTableToolbar {...table.toolbarProps} />

          <AdLevelTable key={activeTab} tab={level} props={table.tableProps} onRowClick={onRowClick} />

        </div>

        <AddProductsDialog open={addProductsOpen} onOpenChange={setAddProductsOpen} target={adGroupName} />
      </div>
</AppLayout>
  );
}
