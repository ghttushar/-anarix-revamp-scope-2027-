import { useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { useNavigate, useParams, useLocation } from "react-router-dom";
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
import { mockImpactAdGroups, mockImpactCampaigns } from "@/data/mockImpactData";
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

export default function ImpactCampaignDetail() {
  const navigate = useNavigate();
  const { campaignId = "" } = useParams();
  const campaign = mockImpactCampaigns.find((c) => c.id === campaignId);
  const allData = useMemo(() => mockImpactAdGroups.filter((ag) => ag.campaignId === campaignId), [campaignId]);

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

  const handleDownload = () => exportVisibleTable(null, "impact-campaign-detail.csv", "rows");

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title={campaign?.name ?? "Campaign"}
          subtitle="Ad groups in this campaign — before and after, side by side"
        />
        <AppTaskbar
          showAdType
          breadcrumbs={[{ label: "Impact Analysis", href: "/advertising/impact" }, { label: campaign?.name ?? "Campaign" }]}
          showRunButton
          onRun={() => mockRequest()}
          searchSlot={
            <MultiSearchPicker
              items={allData.map((d) => ({ id: d.id, name: d.name, meta: [{ value: `${d.impactPercentage > 0 ? "+" : ""}${d.impactPercentage.toFixed(1)}% impact` }] }))}
              selected={picked}
              onChange={setPicked}
              noun="ad groups"
              placeholder="Search ad groups…"
            />
          }
        >
          <ImpactDateRangePair previous={previous} impact={impact} onChange={setRanges} />
        </AppTaskbar>

        <ChartCard
          title="Performance Comparison"
          context={selectedIds.size > 0
                  ? `Showing ${selectedIds.size} selected ad group${selectedIds.size === 1 ? "" : "s"}`
                  : `Showing all ${data.length} ad groups — select rows below to filter`}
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
          level="ad-groups"
          previous={previous}
          impact={impact}
          searchQuery=""
          showDeltas={showDeltas}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onRowClick={(id) => navigate(`/advertising/impact/campaigns/${campaignId}/${id}`)}
        />
      </div>
    </AppLayout>
  );
}
