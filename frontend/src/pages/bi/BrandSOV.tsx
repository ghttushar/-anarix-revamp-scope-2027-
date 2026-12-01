import { useState } from "react";
import { mockRequest } from "@/lib/mockApi";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { SOVChart } from "@/components/bi/SOVChart";
import { SOVKPIStrip } from "@/components/bi/SOVKPIStrip";
import { BrandCoverageTable } from "@/components/bi/BrandCoverageTable";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchField } from "@/components/bars";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { brands, sovTrendData, sovMetrics } from "@/data/mockBrandSOV";
import { toast } from "@/lib/toast";
const breadcrumbItems = [
  { label: "Business Intelligence", href: "/bi/brand-sov" },
  { label: "Brand SOV" },
];
export default function BrandSOV() {
  const [keyword, setKeyword] = useState("memory foam mattress");
  const [dateRange, setDateRange] = useState("today");
  const [position, setPosition] = useState("all");
  const [frequency, setFrequency] = useState("hourly");
  const [searchQuery, setSearchQuery] = useState("");
  const [showDeltas, setShowDeltas] = useState(false);

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Brand Share of Voice"
          subtitle="How often shoppers see your brand — and who's beside you"
        />

        <AppTaskbar
          showDateRange
          filters={[
            { key: "position", label: "Position", value: position, onChange: setPosition, options: [
              { value: "all", label: "All" },
              { value: "1", label: "Position 1" },
              { value: "1-3", label: "Top 3" },
              { value: "1-10", label: "Top 10" },
            ] },
            { key: "frequency", label: "Frequency", value: frequency, onChange: setFrequency, options: [
              { value: "hourly", label: "Hourly" },
              { value: "daily", label: "Daily" },
              { value: "weekly", label: "Weekly" },
            ] },
          ]}
          showRunButton
          onRun={() => mockRequest()}
        >
          <SearchField ariaLabel="Search keyword" placeholder="Search keyword…" value={keyword} onChange={setKeyword} />
        </AppTaskbar>

        <SOVKPIStrip metrics={sovMetrics} />
        <SOVChart data={sovTrendData} title="Share of Voice Trend" subtitle={`Jan 31 (${frequency})`} />

        <div>
          <h2 className="text-base font-semibold mb-4">Brand Coverage</h2>
          <DataTableToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search brands..."
            onDownload={() => exportVisibleTable(null, "brand-sov.csv", "rows")}
            showDeltas={showDeltas}
            onShowDeltasChange={setShowDeltas}
          />
          <BrandCoverageTable brands={brands} showDeltas={showDeltas} onViewTrend={(brandId) => console.log("View trend for brand:", brandId)} />
        </div>
      </div>
</AppLayout>
  );
}
