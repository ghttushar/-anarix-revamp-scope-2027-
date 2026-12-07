import { useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { MultiSearchPicker } from "@/components/bars";
import { adPickerItems, AD_LEVEL_NOUN, type AdLevel } from "@/lib/adPickerItems";
import { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";
import { PerformanceChart } from "@/components/charts/PerformanceChart";
import { SearchTermsTable } from "@/components/tables/SearchTermsTable";
import { AddProductsDialog } from "@/components/advertising/AddProductsDialog";
import { mockCampaigns, mockChartData, mockKPIData } from "@/data/mockCampaigns";
import { mockAdGroups } from "@/data/mockAdGroups";
import { mockProductAds } from "@/data/mockProductAds";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Play, Pencil, Plus } from "lucide-react";
import { useFilter } from "@/contexts/FilterContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { toast } from "@/lib/toast";
export default function ProductAdDetail() {
  const { campaignId, adGroupId, productAdId } = useParams();
  const navigate = useNavigate();
  const { adType } = useFilter();
  const { formatCurrency } = useCurrency();
  const [addProductsOpen, setAddProductsOpen] = useState(false);
  const viewKey = useLocation().pathname; // this view's saved state (§15)
  const [searchQuery, setSearchQuery] = usePersistentState(`${viewKey}:searchQuery`, "");
  // The page bar's multi-select search: what's kept on each tab (empty = everything shows).
  const [pickedByTab, setPickedByTab] = usePersistentState<Record<string, string[]>>(`${viewKey}:picked`, {});
  const level = "search-terms" as AdLevel;
  const picked = pickedByTab[level] ?? [];
  const setPicked = (ids: string[]) => setPickedByTab((prev) => ({ ...prev, [level]: ids }));
  const [showImpact, setShowImpact] = useState(false);
  const [showDeltas, setShowDeltas] = usePersistentState(`${viewKey}:showDeltas`, false);
  const [activeFilters, setActiveFilters] = usePersistentState<any[]>(`${viewKey}:activeFilters`, []);


  const campaign = mockCampaigns.find((c) => c.id === campaignId);
  const adGroup = mockAdGroups.find((ag) => ag.id === adGroupId);
  const productAd = mockProductAds.find((pa) => pa.id === productAdId);
  const campaignName = campaign?.name || `Campaign ${campaignId}`;
  const adGroupName = adGroup?.name || `Ad Group ${adGroupId}`;
  const productAdName = productAd?.productName || `Product Ad ${productAdId}`;
  const adTypeLabel = adType === "All" ? "SP" : adType;

  const kpiItems = mockKPIData.slice(0, 5).map((kpi, index) => ({
    label: kpi.label,
    value: kpi.value,
    previousValue: kpi.previousValue,
    format: kpi.format as "currency" | "number" | "percentage" | "decimal",
    accentColor: index === 0 ? "primary" : index === 1 ? "success" : index === 2 ? "accent" : index === 3 ? "warning" : "destructive",
  }));

  return (
    <AppLayout>
      <div className="flex flex-1 min-h-0 min-w-0">
        <div className="flex-1 min-w-0 space-y-4">
          <PageHeader title="Advertising" />


          <AppTaskbar
            breadcrumbs={[
              { label: "Campaign Manager", href: "/advertising/campaigns" },
              { label: campaignName, href: `/advertising/campaigns/${campaignId}` },
              { label: adGroupName, href: `/advertising/campaigns/${campaignId}/${adGroupId}` },
              { label: productAdName },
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

          {productAd && (
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <img src={productAd.productImage} alt={productAd.productName} className="h-16 w-16 rounded-lg object-cover border border-border" />
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-semibold text-foreground">{productAd.productName}</h3>
                    <div className="flex items-center gap-3 flex-wrap">
                      <StatusBadge status={productAd.status} />
                      <Badge variant="outline" className="text-xs">{productAd.itemId}</Badge>
                      <Badge variant="outline" className="text-xs">SKU: {productAd.sku}</Badge>
                      <span className="text-xs text-muted-foreground">Bid: {formatCurrency(productAd.productBid)}</span>
                      <span className="text-xs text-muted-foreground">Min: {formatCurrency(productAd.minBid)} · Max: {formatCurrency(productAd.maxBid)}</span>
                    </div>
                  </div>
                </div>
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={() => toast.info("Product Ad settings coming soon")}>
                  <Pencil className="h-3.5 w-3.5" />Edit
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <InlineKPIStrip items={kpiItems} />
            <PerformanceChart data={mockChartData} showImpact={showImpact} onShowImpactChange={setShowImpact} />
          </div>

          <DataTableToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search search terms..."
            hideSearch
            onDownload={() => exportVisibleTable(null, "product-ad-detail.csv", "targets")}
            showDeltas={showDeltas}
            onShowDeltasChange={setShowDeltas}
            activeFilters={activeFilters}
            onFiltersChange={setActiveFilters}
            filterFields={["Search Term", "Impressions", "Clicks", "CTR", "Spend", "Sales", "ACOS", "ROAS"]}
            primaryAction={{ label: "Add product ad", onClick: () => setAddProductsOpen(true) }}
          />


          <SearchTermsTable pickedIds={picked} showDeltas={showDeltas} />
        </div>

        <AddProductsDialog open={addProductsOpen} onOpenChange={setAddProductsOpen} target={adGroup?.name} />
      </div>
</AppLayout>
  );
}
