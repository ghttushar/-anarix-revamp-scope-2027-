import { useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { useParams, useLocation } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { ImpactTable } from "@/components/tables/ImpactTable";
import { Button } from "@/components/ui/button";
import { Download, Maximize2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { ImpactDateRangePair } from "@/components/advertising/ImpactDateRangePair";
import { ImpactLegend, ImpactLineChart } from "@/components/charts/ImpactLineChart";
import { ChartCard } from "@/components/charts/ChartCard";
import { DEFAULT_IMPACT_METRICS, ImpactMetricMultiSelect } from "@/components/advertising/ImpactMetricMultiSelect";
import { DateRange, ImpactMetricKey, addDays } from "@/lib/utils/impactSeries";
import { mockImpactAdGroups, mockImpactCampaigns, mockImpactProducts } from "@/data/mockImpactData";
import { MultiSearchPicker } from "@/components/bars";
import { isPicked } from "@/lib/adPickerItems";

const SORTABLE_FIELDS = [
  { id: "name", label: "Name" },
  { id: "impactPercentage", label: "Impact %" },
  { id: "adSpend", label: "Ad Spend" },
  { id: "adSales", label: "Ad Sales" },
  { id: "roas", label: "ROAS" },
];

function defaultRanges(): { previous: DateRange; impact: DateRange } {
  const today = new Date();
  const impactTo = today;
  const impactFrom = addDays(today, -6);
  const previousTo = addDays(impactFrom, -1);
  const previousFrom = addDays(previousTo, -6);
  return { previous: { from: previousFrom, to: previousTo }, impact: { from: impactFrom, to: impactTo } };
}

export default function ImpactAdGroupDetail() {
  const { campaignId = "", adGroupId = "" } = useParams();
  const campaign = mockImpactCampaigns.find((c) => c.id === campaignId);
  const adGroup = mockImpactAdGroups.find((a) => a.id === adGroupId);
  const allData = useMemo(() => mockImpactProducts.filter((p) => p.adGroupId === adGroupId), [adGroupId]);

  const viewKey = useLocation().pathname; // this view's saved state (§15)
  const [picked, setPicked] = usePersistentState<string[]>(`${viewKey}:picked`, []);
  const data = useMemo(() => allData.filter((d) => isPicked(picked, d.id)), [allData, picked]);
  // The graph-metrics dropdown in the chart bar (old design: Metrics, 1–4, Impressions/Clicks/CTR/CPC first).
  const [selectedMetrics, setSelectedMetrics] = usePersistentState<ImpactMetricKey[]>(`${viewKey}:chartMetrics`, DEFAULT_IMPACT_METRICS);
  const [{ previous, impact }, setRanges] = useState(defaultRanges());
  // Δ% beside each metric — on unless turned off in the toolbar.
  const [showDeltas, setShowDeltas] = usePersistentState(`${viewKey}:showDeltas`, true);
  const [sortField, setSortField] = usePersistentState<string | null>(`${viewKey}:sortField`, null);
  const [sortDirection, setSortDirection] = usePersistentState<"asc" | "desc">(`${viewKey}:sortDirection`, "asc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const selectedItems = selectedIds.size > 0 ? data.filter((d) => selectedIds.has(d.id)) : data;

  const handleDownload = () => exportVisibleTable(null, "impact-ad-group-detail.csv", "rows");

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title={adGroup?.name ?? "Ad Group"}
          subtitle="Products in this ad group — before and after, side by side"
        />
        <AppTaskbar
          showAdType
          breadcrumbs={[
            { label: "Impact Analysis", href: "/advertising/impact" },
            { label: campaign?.name ?? "Campaign", href: `/advertising/impact/campaigns/${campaignId}` },
            { label: adGroup?.name ?? "Ad Group" },
          ]}
          showRunButton
          onRun={() => mockRequest()}
          searchSlot={
            <MultiSearchPicker
              items={allData.map((d) => ({ id: d.id, name: d.name, meta: [{ value: `${d.impactPercentage > 0 ? "+" : ""}${d.impactPercentage.toFixed(1)}% impact` }] }))}
              selected={picked}
              onChange={setPicked}
              noun="products"
              placeholder="Search products…"
            />
          }
        >
          <ImpactDateRangePair previous={previous} impact={impact} onChange={setRanges} />
        </AppTaskbar>

        <ChartCard
          title="Performance Comparison"
          context={selectedIds.size > 0
                  ? `Showing ${selectedIds.size} selected product${selectedIds.size === 1 ? "" : "s"}`
                  : `Showing all ${data.length} products — select rows below to filter`}
          controls={<ImpactMetricMultiSelect selected={selectedMetrics} onChange={setSelectedMetrics} />}
          height={280}
          footer={<ImpactLegend metrics={selectedMetrics} />}
        >
          {({ height }) => <ImpactLineChart items={selectedItems} previous={previous} impact={impact} metrics={selectedMetrics} height={height} />}
        </ChartCard>

        <DataTableToolbar
          searchValue=""
          onSearchChange={() => {}}
          hideSearch
          onDownload={handleDownload}
          showDeltas={showDeltas}
          onShowDeltasChange={setShowDeltas}
          sortableFields={SORTABLE_FIELDS}
          sortField={sortField}
          sortDirection={sortDirection}
          onSortChange={(f, d) => { setSortField(f); setSortDirection(d); }}
        />

        <ImpactTable
          data={data}
          level="products"
          previous={previous}
          impact={impact}
          searchQuery=""
          showDeltas={showDeltas}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
        />
      </div>
    </AppLayout>
  );
}
