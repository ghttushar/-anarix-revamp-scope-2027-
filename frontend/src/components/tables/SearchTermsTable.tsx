import { useState } from "react";
import { isPicked } from "@/lib/adPickerItems";
import { useCurrency } from "@/contexts/CurrencyContext";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableTotalsRow, TableFooter } from "@/components/ui/table";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { mockSearchTerms, searchTermsTotals } from "@/data/mockSearchTerms";
import { mockCampaigns } from "@/data/mockCampaigns";
import { cn } from "@/lib/utils";
import { TablePagination } from "./TablePagination";
import { SortableTableHead, sortData, usePinning } from "./SortableTableHead";

interface SearchTermsTableProps {
  searchQuery?: string;
  /** Rows kept in the page bar's multi-select search; empty = all rows. */
  pickedIds?: string[];
  /** The toolbar's applied filters, as a row test (rows failing it are hidden). */
  rowFilter?: (row: any) => boolean;
  showDeltas?: boolean;
}

const matchTypeColors: Record<string, string> = {
  broad: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  exact: "bg-success/10 text-success border-success/20",
  phrase: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
};

const PINNABLE = ["matchType", "keyword", "adGroupName", "campaignName", "impressions", "clicks", "ctr", "adUnits", "cvr", "cpc", "adSpend", "adSales", "roas", "acos"];
const FIXED_OFFSET = 240;

export function SearchTermsTable({ searchQuery = "", pickedIds, rowFilter, showDeltas = false }: SearchTermsTableProps) {
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE, FIXED_OFFSET);

  const filteredTerms = mockSearchTerms.filter((term) => isPicked(pickedIds, term.id) && (!rowFilter || rowFilter(term)) && (
    term.searchTerm.toLowerCase().includes(searchQuery.toLowerCase()) ||
    term.productName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    term.keyword.toLowerCase().includes(searchQuery.toLowerCase())
  ));

  const handleSort = (field: string) => {
    if (sortField === field) {
      if (sortDirection === "desc") { setSortField(null); setSortDirection("asc"); }
      else setSortDirection("desc");
    } else { setSortField(field); setSortDirection("asc"); }
  };

  const sorted = sortData(filteredTerms, sortField, sortDirection);
  const paginatedTerms = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const { formatCurrency } = useCurrency();
  const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);
  const formatPercent = (value: number) => `${value.toFixed(2)}%`;

  const toggleRow = (id: string) => {
    setSelectedRows((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  };
  const toggleAll = () => {
    if (selectedRows.size === paginatedTerms.length) setSelectedRows(new Set());
    else setSelectedRows(new Set(paginatedTerms.map((t) => t.id)));
  };

  const NumCell = ({ formatted, id, metric }: { formatted: string; id: string; metric: string }) => (
    <div className="flex flex-col items-end">
      <span className="text-foreground">{formatted}</span>
      {showDeltas && <DeltaBadge value={getDelta(id, metric)} />}
    </div>
  );

  const TotalCell = ({ value, metric }: { value: string; metric: string }) => (
    <div className="flex flex-col items-end">
      <span className="text-foreground">{value}</span>
      <DeltaBadge value={getDelta("total", metric)} />
    </div>
  );

  const sp = { sortField, sortDirection, onSort: handleSort, pinnedColumns, onPinToggle: handlePinToggle };

  return (
    <div data-table-frame className="rounded-lg border border-border bg-card">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <TableHead className="w-10 sticky left-0 z-10 bg-card">
                <Checkbox checked={selectedRows.size === paginatedTerms.length && paginatedTerms.length > 0} onCheckedChange={toggleAll} />
              </TableHead>
              <SortableTableHead field="searchTerm" {...sp} isFixed className="min-w-[200px] sticky left-[40px] z-10 bg-card">Search Term</SortableTableHead>
              <SortableTableHead field="keyword" {...sp} className={cn("min-w-[150px]", pc("keyword", true))} style={ps("keyword")}>Keyword</SortableTableHead>
              <SortableTableHead field="matchType" {...sp} className={cn("w-24", pc("matchType", true))} style={ps("matchType")}>Match Type</SortableTableHead>
              <SortableTableHead field="adGroupName" {...sp} className={cn("min-w-[150px]", pc("adGroupName", true))} style={ps("adGroupName")}>Ad Group</SortableTableHead>
              <SortableTableHead field="campaignName" {...sp} className={cn("min-w-[180px]", pc("campaignName", true))} style={ps("campaignName")}>Campaign</SortableTableHead>
              <SortableTableHead field="impressions" {...sp} className={cn("text-right", pc("impressions", true))} style={ps("impressions")} align="right">Impressions</SortableTableHead>
              <SortableTableHead field="clicks" {...sp} className={cn("text-right", pc("clicks", true))} style={ps("clicks")} align="right">Clicks</SortableTableHead>
              <SortableTableHead field="ctr" {...sp} className={cn("text-right", pc("ctr", true))} style={ps("ctr")} align="right">CTR</SortableTableHead>
              <SortableTableHead field="adUnits" {...sp} className={cn("text-right", pc("adUnits", true))} style={ps("adUnits")} align="right">Ad Units</SortableTableHead>
              <SortableTableHead field="cvr" {...sp} className={cn("text-right", pc("cvr", true))} style={ps("cvr")} align="right">CVR</SortableTableHead>
              <SortableTableHead field="cpc" {...sp} className={cn("text-right", pc("cpc", true))} style={ps("cpc")} align="right">CPC</SortableTableHead>
              <SortableTableHead field="adSpend" {...sp} className={cn("text-right", pc("adSpend", true))} style={ps("adSpend")} align="right">Ad Spend</SortableTableHead>
              <SortableTableHead field="adSales" {...sp} className={cn("text-right", pc("adSales", true))} style={ps("adSales")} align="right">Ad Sales</SortableTableHead>
              <SortableTableHead field="roas" {...sp} className={cn("text-right", pc("roas", true))} style={ps("roas")} align="right">ROAS</SortableTableHead>
              <SortableTableHead field="acos" {...sp} className={cn("text-right", pc("acos", true))} style={ps("acos")} align="right">ACOS</SortableTableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedTerms.map((term) => (
              <TableRow key={term.id} className="group cursor-pointer hover:bg-hover transition-colors">
                <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-hover transition-colors">
                  <Checkbox checked={selectedRows.has(term.id)} onCheckedChange={() => toggleRow(term.id)} />
                </TableCell>
                <TableCell className="font-medium text-foreground sticky left-[40px] z-10 bg-card group-hover:bg-hover transition-colors">{term.searchTerm}</TableCell>
                <TableCell style={ps("keyword")} className={cn("text-foreground", pc("keyword"))}>{term.keyword}</TableCell>
                <TableCell style={ps("matchType")} className={cn(pc("matchType"))}><Badge variant="outline" className={cn("text-xs uppercase", matchTypeColors[term.matchType])}>{term.matchType}</Badge></TableCell>
                <TableCell style={ps("adGroupName")} className={cn("text-foreground", pc("adGroupName"))}>{term.adGroupName}</TableCell>
                <TableCell style={ps("campaignName")} className={cn(pc("campaignName"))}>
                  {(() => {
                    const ct = mockCampaigns.find((c) => c.name === term.campaignName)?.type;
                    return (
                      <div className="flex items-center gap-2">
                        {ct && (
                          <CampaignTypeMark type={ct} />
                        )}
                        <span className="text-foreground">{term.campaignName}</span>
                      </div>
                    );
                  })()}
                </TableCell>
                <TableCell style={ps("impressions")} className={cn("text-right", pc("impressions"))}><NumCell formatted={formatNumber(term.impressions)} id={term.id} metric="impressions" /></TableCell>
                <TableCell style={ps("clicks")} className={cn("text-right", pc("clicks"))}><NumCell formatted={formatNumber(term.clicks)} id={term.id} metric="clicks" /></TableCell>
                <TableCell style={ps("ctr")} className={cn("text-right", pc("ctr"))}><NumCell formatted={formatPercent(term.ctr)} id={term.id} metric="ctr" /></TableCell>
                <TableCell style={ps("adUnits")} className={cn("text-right", pc("adUnits"))}><NumCell formatted={formatNumber(term.adUnits)} id={term.id} metric="adUnits" /></TableCell>
                <TableCell style={ps("cvr")} className={cn("text-right", pc("cvr"))}><NumCell formatted={formatPercent(term.cvr)} id={term.id} metric="cvr" /></TableCell>
                <TableCell style={ps("cpc")} className={cn("text-right", pc("cpc"))}><NumCell formatted={formatCurrency(term.cpc)} id={term.id} metric="cpc" /></TableCell>
                <TableCell style={ps("adSpend")} className={cn("text-right", pc("adSpend"))}><NumCell formatted={formatCurrency(term.adSpend)} id={term.id} metric="adSpend" /></TableCell>
                <TableCell style={ps("adSales")} className={cn("text-right", pc("adSales"))}><NumCell formatted={formatCurrency(term.adSpend * 3.8)} id={term.id} metric="adSales" /></TableCell>
                <TableCell style={ps("roas")} className={cn("text-right", pc("roas"))}><NumCell formatted={(3.8).toFixed(2)} id={term.id} metric="roas" /></TableCell>
                <TableCell style={ps("acos")} className={cn("text-right", pc("acos"))}><NumCell formatted={formatPercent(26.3)} id={term.id} metric="acos" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter data-totals-foot>
              <TableTotalsRow>
                <TableCell colSpan={2} className="sticky z-10 bg-card">Total ({filteredTerms.length} search terms)</TableCell>
                <TableCell colSpan={4} />
                <TableCell className="text-right"><TotalCell value={formatNumber(searchTermsTotals.impressions)} metric="impressions" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatNumber(searchTermsTotals.clicks)} metric="clicks" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatPercent(searchTermsTotals.ctr)} metric="ctr" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatNumber(searchTermsTotals.adUnits)} metric="adUnits" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatPercent(searchTermsTotals.cvr)} metric="cvr" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatCurrency(searchTermsTotals.cpc)} metric="cpc" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatCurrency(searchTermsTotals.adSpend)} metric="adSpend" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatCurrency(searchTermsTotals.adSpend * 3.8)} metric="adSales" /></TableCell>
                <TableCell className="text-right"><TotalCell value={(3.8).toFixed(2)} metric="roas" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatPercent(26.3)} metric="acos" /></TableCell>
              </TableTotalsRow>
          </TableFooter>
        </Table>
      </div>
      <TablePagination page={currentPage} pageSize={pageSize} totalItems={filteredTerms.length} onPageChange={setCurrentPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
