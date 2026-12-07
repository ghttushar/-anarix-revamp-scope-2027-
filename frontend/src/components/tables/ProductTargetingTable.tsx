import { useState } from "react";
import { isPicked } from "@/lib/adPickerItems";
import { useCurrency } from "@/contexts/CurrencyContext";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableTotalsRow, TableFooter } from "@/components/ui/table";
import { StatusBadge } from "@/components/status/StatusBadge";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { mockProductTargets, productTargetsTotals } from "@/data/mockProductTargeting";
import { cn } from "@/lib/utils";
import { TablePagination } from "./TablePagination";
import { SortableTableHead, sortData, usePinning } from "./SortableTableHead";

interface ProductTargetingTableProps {
  searchQuery?: string;
  /** Rows kept in the page bar's multi-select search; empty = all rows. */
  pickedIds?: string[];
  /** The toolbar's applied filters, as a row test (rows failing it are hidden). */
  rowFilter?: (row: any) => boolean;
  showDeltas?: boolean;
}

const targetTypeColors: Record<string, string> = {
  asin: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
  category: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
};

const PINNABLE = ["targetType", "adGroupName", "campaignName", "minBid", "maxBid", "targetBid", "impressions", "clicks", "ctr", "adUnits", "cvr", "cpc", "adSpend", "adSales", "roas", "acos"];
const FIXED_OFFSET = 316;

export function ProductTargetingTable({ searchQuery = "", pickedIds, rowFilter, showDeltas = false }: ProductTargetingTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE, FIXED_OFFSET);

  const filteredTargets = mockProductTargets.filter((pt) => isPicked(pickedIds, pt.id) && (!rowFilter || rowFilter(pt)) && (
    pt.targetLabel.toLowerCase().includes(searchQuery.toLowerCase()) ||
    pt.targetValue.toLowerCase().includes(searchQuery.toLowerCase()) ||
    pt.adGroupName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    pt.campaignName.toLowerCase().includes(searchQuery.toLowerCase())
  ));

  const handleSort = (field: string) => {
    if (sortField === field) {
      if (sortDirection === "desc") { setSortField(null); setSortDirection("asc"); }
      else setSortDirection("desc");
    } else { setSortField(field); setSortDirection("asc"); }
  };

  const sorted = sortData(filteredTargets, sortField, sortDirection);
  const paginatedTargets = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const { formatCurrency } = useCurrency();
  const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);
  const formatPercent = (value: number) => `${value.toFixed(2)}%`;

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
              <SortableTableHead field="status" {...sp} isFixed className="w-24 sticky left-0 z-10 bg-card">Status</SortableTableHead>
              <SortableTableHead field="targetLabel" {...sp} isFixed className="min-w-[220px] sticky left-[96px] z-10 bg-card">Target</SortableTableHead>
              <SortableTableHead field="targetType" {...sp} className={cn("w-24", pc("targetType", true))} style={ps("targetType")}>Type</SortableTableHead>
              <SortableTableHead field="adGroupName" {...sp} className={cn("min-w-[150px]", pc("adGroupName", true))} style={ps("adGroupName")}>Ad Group</SortableTableHead>
              <SortableTableHead field="campaignName" {...sp} className={cn("min-w-[180px]", pc("campaignName", true))} style={ps("campaignName")}>Campaign</SortableTableHead>
              <TableHead className="text-center">Bid Auto</TableHead>
              <SortableTableHead field="minBid" {...sp} className={cn("text-right", pc("minBid", true))} style={ps("minBid")} align="right">Min Bid</SortableTableHead>
              <SortableTableHead field="maxBid" {...sp} className={cn("text-right", pc("maxBid", true))} style={ps("maxBid")} align="right">Max Bid</SortableTableHead>
              <SortableTableHead field="targetBid" {...sp} className={cn("text-right", pc("targetBid", true))} style={ps("targetBid")} align="right">Bid</SortableTableHead>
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
            {paginatedTargets.map((target) => (
              <TableRow key={target.id} className="group cursor-pointer hover:bg-hover transition-colors">
                <TableCell className="sticky left-0 z-10 bg-card group-hover:bg-hover transition-colors"><StatusBadge status={target.status} /></TableCell>
                <TableCell className="sticky left-[96px] z-10 bg-card group-hover:bg-hover transition-colors">
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground">{target.targetLabel}</span>
                    <span className="text-xs text-muted-foreground">{target.targetValue}</span>
                  </div>
                </TableCell>
                <TableCell style={ps("targetType")} className={cn(pc("targetType"))}><Badge variant="outline" className={cn("text-xs uppercase", targetTypeColors[target.targetType])}>{target.targetType}</Badge></TableCell>
                <TableCell style={ps("adGroupName")} className={cn("text-foreground", pc("adGroupName"))}>{target.adGroupName}</TableCell>
                <TableCell style={ps("campaignName")} className={cn(pc("campaignName"))}>
                  <div className="flex items-center gap-2">
                    <CampaignTypeMark type={target.campaignType} />
                    <span className="text-foreground">{target.campaignName}</span>
                  </div>
                </TableCell>
                <TableCell className="text-center"><Switch checked={target.bidAutomation} disabled /></TableCell>
                <TableCell style={ps("minBid")} className={cn("text-right text-foreground", pc("minBid"))}>{formatCurrency(target.minBid)}</TableCell>
                <TableCell style={ps("maxBid")} className={cn("text-right text-foreground", pc("maxBid"))}>{formatCurrency(target.maxBid)}</TableCell>
                <TableCell style={ps("targetBid")} className={cn("text-right font-medium text-foreground", pc("targetBid"))}>{formatCurrency(target.targetBid)}</TableCell>
                <TableCell style={ps("impressions")} className={cn("text-right", pc("impressions"))}><NumCell formatted={formatNumber(target.impressions)} id={target.id} metric="impressions" /></TableCell>
                <TableCell style={ps("clicks")} className={cn("text-right", pc("clicks"))}><NumCell formatted={formatNumber(target.clicks)} id={target.id} metric="clicks" /></TableCell>
                <TableCell style={ps("ctr")} className={cn("text-right", pc("ctr"))}><NumCell formatted={formatPercent(target.ctr)} id={target.id} metric="ctr" /></TableCell>
                <TableCell style={ps("adUnits")} className={cn("text-right", pc("adUnits"))}><NumCell formatted={formatNumber(target.adUnits)} id={target.id} metric="adUnits" /></TableCell>
                <TableCell style={ps("cvr")} className={cn("text-right", pc("cvr"))}><NumCell formatted={formatPercent(target.cvr)} id={target.id} metric="cvr" /></TableCell>
                <TableCell style={ps("cpc")} className={cn("text-right", pc("cpc"))}><NumCell formatted={formatCurrency(target.cpc)} id={target.id} metric="cpc" /></TableCell>
                <TableCell style={ps("adSpend")} className={cn("text-right", pc("adSpend"))}><NumCell formatted={formatCurrency(target.adSpend)} id={target.id} metric="adSpend" /></TableCell>
                <TableCell style={ps("adSales")} className={cn("text-right", pc("adSales"))}><NumCell formatted={formatCurrency(target.adSales)} id={target.id} metric="adSales" /></TableCell>
                <TableCell style={ps("roas")} className={cn("text-right", pc("roas"))}><NumCell formatted={target.roas.toFixed(2)} id={target.id} metric="roas" /></TableCell>
                <TableCell style={ps("acos")} className={cn("text-right", pc("acos"))}><NumCell formatted={formatPercent(target.acos)} id={target.id} metric="acos" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter data-totals-foot>
              <TableTotalsRow>
                <TableCell colSpan={2} className="sticky z-10 bg-card">Total ({filteredTargets.length} targets)</TableCell>
                <TableCell colSpan={7} />
                <TableCell className="text-right"><TotalCell value={formatNumber(productTargetsTotals.impressions)} metric="impressions" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatNumber(productTargetsTotals.clicks)} metric="clicks" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatPercent(productTargetsTotals.ctr)} metric="ctr" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatNumber(productTargetsTotals.adUnits)} metric="adUnits" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatPercent(productTargetsTotals.cvr)} metric="cvr" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatCurrency(productTargetsTotals.cpc)} metric="cpc" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatCurrency(productTargetsTotals.adSpend)} metric="adSpend" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatCurrency(productTargetsTotals.adSales)} metric="adSales" /></TableCell>
                <TableCell className="text-right"><TotalCell value={productTargetsTotals.roas.toFixed(2)} metric="roas" /></TableCell>
                <TableCell className="text-right"><TotalCell value={formatPercent(productTargetsTotals.acos)} metric="acos" /></TableCell>
              </TableTotalsRow>
          </TableFooter>
        </Table>
      </div>
      <TablePagination page={currentPage} pageSize={pageSize} totalItems={filteredTargets.length} onPageChange={setCurrentPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
