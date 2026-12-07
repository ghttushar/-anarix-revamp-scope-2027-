import { useState } from "react";
import { TableEmpty } from "@/components/kit/EmptyState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { SOVChart } from "@/components/bi/SOVChart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { keywordSOVData, sovTrendData } from "@/data/mockBrandSOV";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { cn } from "@/lib/utils";
import { useSearchPicks } from "@/lib/useSearchPicks";
import { toast } from "@/lib/toast";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";

const NumCell = ({ formatted, id, metric, show }: { formatted: string; id: string; metric: string; show: boolean }) => (
  <div className="flex flex-col items-end">
    <span>{formatted}</span>
    {show && <DeltaBadge value={getDelta(id, metric)} />}
  </div>
);

const breadcrumbItems = [
  { label: "Business Intelligence", href: "/bi/keyword-sov" },
  { label: "Keyword SOV" },
];
export default function KeywordSOV() {
  // The search is multi-select: tick keywords to keep them (nothing ticked = all).
  const picks = useSearchPicks(keywordSOVData, (k) => ({ id: k.id, name: k.keyword, meta: [{ label: "Volume", value: k.searchVolume.toLocaleString() }] }), "keywords");
  const [showDeltas, setShowDeltas] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const filteredKeywords = picks.apply(keywordSOVData);

  const t = useTableSortPin(["keyword", "searchVolume", "organicSOV", "sponsoredSOV", "totalSOV", "trendValue"]);
  const paginatedKeywords = t.sort(filteredKeywords).slice((page - 1) * pageSize, page * pageSize);

  const getTrendIcon = (trend: "up" | "down" | "stable") => {
    switch (trend) {
      case "up": return <TrendingUp className="h-4 w-4 text-success" />;
      case "down": return <TrendingDown className="h-4 w-4 text-destructive" />;
      default: return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Keyword Share of Voice"
          subtitle="Where you show up for the searches that matter"
        />
        <AppTaskbar />

        <SOVChart data={sovTrendData} title="Keyword SOV Trend" subtitle="Hourly breakdown" />

        <div className="space-y-2">
          <DataTableToolbar
            searchValue=""
            onSearchChange={() => {}}
            picker={picks.picker}
            onDownload={() => exportVisibleTable(null, "keyword-sov.csv", "rows")}
            showDeltas={showDeltas}
            onShowDeltasChange={setShowDeltas}
          />
          <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-card hover:bg-card">
                <SortableTableHead field="keyword" {...t.sp} {...t.pin("keyword", undefined, true)}>Keyword</SortableTableHead>
                <SortableTableHead field="searchVolume" {...t.sp} align="right" {...t.pin("searchVolume", "text-right", true)}>Search Volume</SortableTableHead>
                <SortableTableHead field="organicSOV" {...t.sp} align="right" {...t.pin("organicSOV", "text-right", true)}>Organic SOV</SortableTableHead>
                <SortableTableHead field="sponsoredSOV" {...t.sp} align="right" {...t.pin("sponsoredSOV", "text-right", true)}>Sponsored SOV</SortableTableHead>
                <SortableTableHead field="totalSOV" {...t.sp} align="right" {...t.pin("totalSOV", "text-right", true)}>Total SOV</SortableTableHead>
                <SortableTableHead field="trendValue" {...t.sp} align="center" {...t.pin("trendValue", "text-center", true)}>Trend</SortableTableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedKeywords.map((kw) => (
                <TableRow key={kw.id} className="group">
                  <TableCell {...t.pin("keyword", "font-medium")}>{kw.keyword}</TableCell>
                  <TableCell {...t.pin("searchVolume", "text-right")}><NumCell formatted={kw.searchVolume.toLocaleString()} id={kw.id} metric="searchVolume" show={showDeltas} /></TableCell>
                  <TableCell {...t.pin("organicSOV", "text-right")}><NumCell formatted={`${kw.organicSOV.toFixed(1)}%`} id={kw.id} metric="organicSOV" show={showDeltas} /></TableCell>
                  <TableCell {...t.pin("sponsoredSOV", "text-right")}><NumCell formatted={`${kw.sponsoredSOV.toFixed(1)}%`} id={kw.id} metric="sponsoredSOV" show={showDeltas} /></TableCell>
                  <TableCell {...t.pin("totalSOV", "text-right font-medium")}><NumCell formatted={`${kw.totalSOV.toFixed(1)}%`} id={kw.id} metric="totalSOV" show={showDeltas} /></TableCell>
                  <TableCell {...t.pin("trendValue", "text-center")}>
                    <div className="flex items-center justify-center gap-1">
                      {getTrendIcon(kw.trend)}
                      <span className={cn("text-sm", kw.trend === "up" && "text-success", kw.trend === "down" && "text-destructive", kw.trend === "stable" && "text-muted-foreground")}>
                        {kw.trendValue > 0 ? "+" : ""}{kw.trendValue.toFixed(1)}%
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filteredKeywords.length === 0 && (
                (picks.selected.length ? (
                  <TableEmpty colSpan={6} kind="no-results" action={{ label: "Clear search", onClick: () => picks.setSelected([]) }} />
                ) : (
                  <TableEmpty colSpan={6} title="No keywords tracked yet" tip="Add keywords in Keyword Tracker to see their share of voice here." />
                ))
              )}
            </TableBody>
          </Table>
          <TablePagination page={page} pageSize={pageSize} totalItems={filteredKeywords.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
        </div>
        </div>
      </div>
</AppLayout>
  );
}
