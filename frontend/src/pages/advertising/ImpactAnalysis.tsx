import { useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { useNavigate, useLocation } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { ImpactTable } from "@/components/tables/ImpactTable";
import { Button } from "@/components/ui/button";
import { Download, Maximize2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { ImpactDateRangePair } from "@/components/advertising/ImpactDateRangePair";
import { ImpactMetricMultiSelect } from "@/components/advertising/ImpactMetricMultiSelect";
import { ImpactLegend, ImpactLineChart } from "@/components/charts/ImpactLineChart";
import { ChartCard } from "@/components/charts/ChartCard";
import { DateRange, ImpactMetricKey, addDays } from "@/lib/utils/impactSeries";
import {
  mockImpactCampaigns,
  mockImpactAdGroups,
  mockImpactProducts,
  mockImpactKeywords,
  mockImpactSearchTerms,
} from "@/data/mockImpactData";

type ImpactTab = "campaigns" | "ad-groups" | "products" | "keywords" | "search-terms";

const tabs = [
  { value: "campaigns", label: "Campaigns" },
  { value: "ad-groups", label: "Ad Groups" },
  { value: "products", label: "Products" },
  { value: "keywords", label: "Keywords" },
  { value: "search-terms", label: "Search Terms" },
];

const SORTABLE_FIELDS = [
  { id: "name", label: "Name" },
  { id: "impactPercentage", label: "Impact %" },
  { id: "adSpend", label: "Ad Spend" },
  { id: "adSales", label: "Ad Sales" },
  { id: "roas", label: "ROAS" },
];

const FILTER_FIELDS = ["Name", "Impact %", "Impressions", "Clicks", "CTR", "Ad Spend", "Ad Sales", "ROAS", "ACOS"];

const breadcrumbItems = [
  { label: "Advertising", href: "/advertising/impact" },
  { label: "Impact Analysis" },
];

// Default: last 7 days as impact, prior 7 days as previous
function defaultRanges(): { previous: DateRange; impact: DateRange } {
  const today = new Date();
  const impactTo = today;
  const impactFrom = addDays(today, -6);
  const previousTo = addDays(impactFrom, -1);
  const previousFrom = addDays(previousTo, -6);
  return { previous: { from: previousFrom, to: previousTo }, impact: { from: impactFrom, to: impactTo } };
}

export default function ImpactAnalysis() {
  const navigate = useNavigate();
  const viewKey = useLocation().pathname; // this view's saved state (§15)
  const [activeTab, setActiveTab] = usePersistentState<ImpactTab>(`${viewKey}:activeTab`, "campaigns");
  const [searchQuery, setSearchQuery] = usePersistentState(`${viewKey}:searchQuery`, "");
  const [selectedMetrics, setSelectedMetrics] = useState<ImpactMetricKey[]>(["adSpend", "adSales"]);
  const [{ previous, impact }, setRanges] = useState(defaultRanges());
  const [sortField, setSortField] = usePersistentState<string | null>(`${viewKey}:sortField`, null);
  const [sortDirection, setSortDirection] = usePersistentState<"asc" | "desc">(`${viewKey}:sortDirection`, "asc");
  const [activeFilters, setActiveFilters] = usePersistentState<{ id: string; field: string; operator: string; value: string }[]>(`${viewKey}:activeFilters`, []);

  const data = useMemo(() => {
    switch (activeTab) {
      case "campaigns": return mockImpactCampaigns;
      case "ad-groups": return mockImpactAdGroups;
      case "products": return mockImpactProducts;
      case "keywords": return mockImpactKeywords;
      case "search-terms": return mockImpactSearchTerms;
      default: return mockImpactCampaigns;
    }
  }, [activeTab]);

  const selectedItems = data;

  const handleDownload = () => {
    exportVisibleTable(null, "impact-analysis.csv", "rows");
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Impact Analysis"
          subtitle="Did that change work? Compare before and after, side by side"
        />
        <AppTaskbar
          showRunButton
          onRun={() => mockRequest()}
        >
          <ImpactDateRangePair
            previous={previous}
            impact={impact}
            onChange={setRanges}
          />
        </AppTaskbar>

        <ChartCard
          title="Performance Comparison"
          context={<>Showing all {data.length} items</>}
          controls={<ImpactMetricMultiSelect selected={selectedMetrics} onChange={setSelectedMetrics} />}
          height={280}
          footer={<ImpactLegend metrics={selectedMetrics} />}
        >
          {({ height }) => <ImpactLineChart items={selectedItems} previous={previous} impact={impact} metrics={selectedMetrics} height={height} />}
        </ChartCard>

        <UnderlineTabs tabs={tabs} value={activeTab} onChange={(v) => setActiveTab(v as ImpactTab)} />

        <DataTableToolbar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={`Search ${activeTab.replace("-", " ")}...`}
          onDownload={handleDownload}
          activeFilters={activeFilters}
          onFiltersChange={setActiveFilters}
          filterFields={FILTER_FIELDS}
          sortableFields={SORTABLE_FIELDS}
          sortField={sortField}
          sortDirection={sortDirection}
          onSortChange={(f, d) => { setSortField(f); setSortDirection(d); }}
        />

        <ImpactTable
          data={data}
          searchQuery={searchQuery}
          hideSelection
          onRowClick={activeTab === "campaigns" ? (id) => navigate(`/advertising/impact/campaigns/${id}`) : undefined}
        />
      </div>
    </AppLayout>
  );
}
