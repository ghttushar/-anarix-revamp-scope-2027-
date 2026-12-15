import { useState } from "react";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableTotalsRow,
} from "@/components/ui/table";
import { ImpactComparison, ImpactMetrics } from "@/types/advertising";
import type { DateRange } from "@/lib/utils/impactSeries";
import { cn } from "@/lib/utils";
import { ArrowDown, ArrowUp } from "lucide-react";
import { TablePagination } from "./TablePagination";
import { SortableTableHead, sortData, usePinning } from "./SortableTableHead";

/** Which Impact Analysis table this is. Headers follow the old design's column definitions for each level. */
export type ImpactLevel = "campaigns" | "ad-groups" | "products" | "keywords" | "search-terms";

interface ImpactTableProps {
  data: ImpactComparison[];
  /** Picks the old design's header set for this level (default: campaigns). */
  level?: ImpactLevel;
  /** The two periods; their date ranges label each metric's sub-columns, as in the old design. */
  previous?: DateRange;
  impact?: DateRange;
  searchQuery?: string;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  onRowClick?: (id: string) => void;
  hideSelection?: boolean;
  /** Show each metric's change (Δ%) next to its previous → impact values. */
  showDeltas?: boolean;
}

type EntityKey = "name" | "productId" | "keywordName" | "adGroupName" | "campaignName";

/** A header group over the entity columns. `label: null` = a loose column (no group above it). */
interface EntityGroup {
  label: string | null;
  cols: { key: EntityKey; label: string }[];
}

// The old design's names, per level (analysis-page-columns.tsx: campaignColumns, adGroupColumns, productsColumns,
// keywordColumns, searchTermColumns). The first group is always the one entity column that carries the impact %.
const ENTITY_GROUPS: Record<ImpactLevel, EntityGroup[]> = {
  campaigns: [{ label: "Impact Campaigns", cols: [{ key: "name", label: "Campaign" }] }],
  "ad-groups": [
    { label: "Impact Ad Groups", cols: [{ key: "name", label: "Ad Group" }] },
    { label: null, cols: [{ key: "campaignName", label: "Campaign" }] },
  ],
  products: [
    { label: "Impact Product Ads", cols: [{ key: "name", label: "Product Name" }] },
    {
      label: "Impact Product Ads Details",
      cols: [
        { key: "productId", label: "Product ID" },
        { key: "adGroupName", label: "Ad Group" },
        { key: "campaignName", label: "Campaign" },
      ],
    },
  ],
  keywords: [
    { label: "Impact Keywords", cols: [{ key: "name", label: "Keyword" }] },
    {
      label: "Impact Keyword Details",
      cols: [
        { key: "adGroupName", label: "Ad Group" },
        { key: "campaignName", label: "Campaign" },
      ],
    },
  ],
  "search-terms": [
    { label: "Impact Search Term", cols: [{ key: "name", label: "Search Term" }] },
    {
      label: "Impact Search Term Details",
      cols: [
        { key: "keywordName", label: "Keyword" },
        { key: "adGroupName", label: "Ad Group" },
        { key: "campaignName", label: "Campaign" },
      ],
    },
  ],
};

type MetricFormat = "number" | "currency" | "percent" | "decimal";
const METRICS: { key: keyof ImpactMetrics; label: string; format: MetricFormat }[] = [
  { key: "impressions", label: "Impressions", format: "number" },
  { key: "clicks", label: "Clicks", format: "number" },
  { key: "ctr", label: "CTR", format: "percent" },
  { key: "cpc", label: "CPC", format: "currency" },
  { key: "adSpend", label: "Ad Spend", format: "currency" },
  { key: "adSales", label: "Ad Sales", format: "currency" },
  { key: "adUnits", label: "Ad Units", format: "number" },
  { key: "cvr", label: "CVR", format: "percent" },
  { key: "roas", label: "ROAS", format: "decimal" },
  { key: "acos", label: "ACOS", format: "percent" },
];
// Products add these after the shared metrics, as in the old productsColumns.
const PRODUCT_METRICS: typeof METRICS = [
  { key: "inventoryCount", label: "Inventory Count", format: "number" },
  { key: "totalSales", label: "Total Sales", format: "currency" },
  { key: "totalUnits", label: "Total Units", format: "number" },
];

const FIXED_OFFSET = 250;

const DETAIL_SIZE: Record<EntityKey, string> = {
  name: "min-w-[250px]",
  productId: "min-w-[120px]",
  keywordName: "min-w-[160px]",
  adGroupName: "min-w-[180px]",
  campaignName: "min-w-[200px]",
};

/** "Dec 1–7" / "Nov 28–Dec 4" (the year goes in the tooltip). */
function shortRange(r?: DateRange): string | null {
  if (!r) return null;
  const m = (d: Date) => d.toLocaleDateString("en-US", { month: "short" });
  if (m(r.from) === m(r.to)) return `${m(r.from)} ${r.from.getDate()}–${r.to.getDate()}`;
  return `${m(r.from)} ${r.from.getDate()}–${m(r.to)} ${r.to.getDate()}`;
}
function longRange(r?: DateRange): string | undefined {
  if (!r) return undefined;
  const f = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return `${f(r.from)} – ${f(r.to)}`;
}

/** Column totals: counts and money summed, rates worked out from the sums. */
function totalsOf(rows: ImpactComparison[], side: "baseline" | "impact"): ImpactMetrics {
  const sum = (k: keyof ImpactMetrics) => rows.reduce((s, r) => s + (r[side][k] ?? 0), 0);
  const impressions = sum("impressions");
  const clicks = sum("clicks");
  const adSpend = sum("adSpend");
  const adSales = sum("adSales");
  const adUnits = sum("adUnits");
  return {
    impressions, clicks, adSpend, adSales, adUnits,
    ctr: impressions ? (clicks / impressions) * 100 : 0,
    cpc: clicks ? adSpend / clicks : 0,
    cvr: clicks ? (adUnits / clicks) * 100 : 0,
    roas: adSpend ? adSales / adSpend : 0,
    acos: adSales ? (adSpend / adSales) * 100 : 0,
    inventoryCount: sum("inventoryCount"),
    totalSales: sum("totalSales"),
    totalUnits: sum("totalUnits"),
  };
}

export function ImpactTable({
  data, level = "campaigns", previous, impact, searchQuery = "", selectedIds, onSelectionChange, onRowClick,
  hideSelection = false, showDeltas = true,
}: ImpactTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortField, setSortField] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const metrics = level === "products" ? [...METRICS, ...PRODUCT_METRICS] : METRICS;
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(metrics.map((m) => m.key), FIXED_OFFSET);
  const { marketplace } = useMarketplace();
  const groups = ENTITY_GROUPS[level];
  const detailCols = groups.flatMap((g) => g.cols).slice(1); // every entity column after the first

  const filteredData = data.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSort = (field: string) => {
    if (sortField === field) {
      if (sortDirection === "desc") { setSortField(null); setSortDirection("asc"); }
      else setSortDirection("desc");
    } else { setSortField(field); setSortDirection("asc"); }
  };

  const sorted = sortData(filteredData, sortField, sortDirection);
  const paginatedData = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const { formatCurrency } = useCurrency();
  const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(Math.round(value));
  const formatPercent = (value: number) => `${value.toFixed(2)}%`;

  const calculateDelta = (baseline: number, impactValue: number) => {
    if (baseline === 0) return impactValue > 0 ? 100 : 0;
    return ((impactValue - baseline) / baseline) * 100;
  };

  const fmtVal = (value: number, format: MetricFormat) =>
    format === "currency" ? formatCurrency(value) : format === "percent" ? formatPercent(value) : format === "decimal" ? value.toFixed(2) : formatNumber(value);

  // Every metric cell (and its date-range sub-head) uses the same fixed sub-columns, so the numbers line up
  // down each column: previous | → | impact | Δ%.
  const grid = cn("grid items-center gap-x-1.5 tabular-nums", showDeltas ? "grid-cols-[minmax(0,1fr)_10px_minmax(0,1fr)_52px]" : "grid-cols-[minmax(0,1fr)_10px_minmax(0,1fr)]");

  const DeltaCell = ({ baseline, impact: impactValue, format = "number" }: { baseline: number; impact: number; format?: MetricFormat }) => {
    const delta = calculateDelta(baseline, impactValue);
    const isPositive = delta > 0;
    const isNeutral = delta === 0;
    return (
      <div className={grid}>
        <span className="truncate text-right text-muted-foreground">{fmtVal(baseline, format)}</span>
        <span className="text-center text-2xs text-muted-foreground/40">→</span>
        <span className="truncate text-right font-medium text-foreground">{fmtVal(impactValue, format)}</span>
        {showDeltas && (
          <span className={cn(
            "inline-flex items-center justify-end whitespace-nowrap text-[12px] font-semibold leading-4 tabular-nums",
            isNeutral ? "text-muted-foreground" : isPositive ? "text-success" : "text-destructive"
          )}>
            {isNeutral ? "±" : isPositive ? "+" : "−"}
            {Math.abs(delta).toFixed(1)}%
          </span>
        )}
      </div>
    );
  };

  const sp = { sortField, sortDirection, onSort: handleSort, pinnedColumns, onPinToggle: handlePinToggle };

  const pageIds = paginatedData.map((d) => d.id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds?.has(id));
  const someOnPageSelected = pageIds.some((id) => selectedIds?.has(id));

  const toggleAllOnPage = () => {
    if (!onSelectionChange) return;
    const next = new Set(selectedIds ?? []);
    if (allOnPageSelected) pageIds.forEach((id) => next.delete(id));
    else pageIds.forEach((id) => next.add(id));
    onSelectionChange(next);
  };

  const toggleOne = (id: string) => {
    if (!onSelectionChange) return;
    const next = new Set(selectedIds ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  };

  const stickyName = cn("sticky z-10 bg-card", hideSelection ? "left-0" : "left-10");
  const prevLabel = shortRange(previous) ?? "Previous";
  const impactLabel = shortRange(impact) ?? "Impact";
  const totalBase = totalsOf(filteredData, "baseline");
  const totalImpact = totalsOf(filteredData, "impact");

  const listingUrl = (id: string) =>
    marketplace === "walmart" ? `https://www.walmart.com/ip/${encodeURIComponent(id)}` : `https://www.amazon.com/dp/${encodeURIComponent(id)}`;

  const detailValue = (item: ImpactComparison, key: EntityKey) => {
    if (key === "productId") {
      const id = marketplace === "walmart" ? item.walmartItemId : item.productId;
      if (!id) return <span className="text-muted-foreground">-</span>;
      return (
        <a href={listingUrl(id)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="font-mono text-xs text-primary-text hover:underline">
          {id}
        </a>
      );
    }
    const v = item[key];
    return v ? <span className="block max-w-[260px] truncate" title={v}>{v}</span> : <span className="text-muted-foreground">-</span>;
  };

  return (
    <div data-table-frame className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            {/* Row 1: the old design's group headers (Impact Campaigns, … Details) and metric names. */}
            <TableRow className="bg-card hover:bg-card">
              {!hideSelection && (
                <TableHead className="w-10 sticky left-0 z-10 bg-card">
                  <Checkbox
                    checked={allOnPageSelected ? true : someOnPageSelected ? "indeterminate" : false}
                    onCheckedChange={toggleAllOnPage}
                    aria-label="Select all rows on this page"
                  />
                </TableHead>
              )}
              {groups.map((g, i) => (
                <TableHead key={i} colSpan={g.cols.length} className={cn(i === 0 && cn("min-w-[250px]", stickyName))}>
                  {g.label ?? ""}
                </TableHead>
              ))}
              {metrics.map((m) => (
                <SortableTableHead key={m.key} field={m.key} {...sp} className={cn("min-w-[230px] text-right", pc(m.key, true))} style={ps(m.key)} align="right">{m.label}</SortableTableHead>
              ))}
            </TableRow>
            {/* Row 2: the entity columns, and each metric's two periods. */}
            <TableRow className="bg-card hover:bg-card border-b border-border">
              {!hideSelection && <TableHead className="sticky left-0 z-10 bg-card h-6 w-10" />}
              <SortableTableHead field="name" {...sp} isFixed className={cn("h-8 min-w-[250px]", stickyName)}>{groups[0].cols[0].label}</SortableTableHead>
              {detailCols.map((c) => (
                <SortableTableHead key={c.key} field={c.key} {...sp} isFixed className={cn("h-8", DETAIL_SIZE[c.key])}>{c.label}</SortableTableHead>
              ))}
              {metrics.map((m) => (
                <TableHead key={m.key} className={cn("h-6", pc(m.key, true))} style={ps(m.key)}>
                  <div className={cn(grid, "text-2xs font-normal normal-case tracking-normal")}>
                    <span className="truncate text-right text-muted-foreground" title={longRange(previous) ?? "Previous period"}>{prevLabel}</span>
                    <span className="text-center text-muted-foreground/40">→</span>
                    <span className="truncate text-right text-foreground" title={longRange(impact) ?? "Impact period"}>{impactLabel}</span>
                    {showDeltas && <span className="text-right text-muted-foreground">Δ</span>}
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedData.map((item) => {
              const isPositive = item.impactPercentage > 0;
              const isNeutral = item.impactPercentage === 0;
              const isSelected = selectedIds?.has(item.id) ?? false;
              return (
                <TableRow
                  key={item.id}
                  data-state={isSelected ? "selected" : undefined}
                  onClick={onRowClick ? () => onRowClick(item.id) : undefined}
                  className={cn(
                    "group hover:bg-hover transition-colors data-[state=selected]:bg-selected",
                    onRowClick && "cursor-pointer"
                  )}
                >
                  {!hideSelection && (
                    <TableCell
                      className="sticky left-0 z-10 bg-card group-hover:bg-hover group-data-[state=selected]:bg-selected transition-colors"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleOne(item.id)}
                        aria-label={`Select ${item.name}`}
                      />
                    </TableCell>
                  )}
                  {/* The first entity column carries the impact %, as the old design's name cell did. */}
                  <TableCell className={cn("sticky z-10 bg-card group-hover:bg-hover group-data-[state=selected]:bg-selected transition-colors", hideSelection ? "left-0" : "left-10")}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className={cn("block truncate font-medium", onRowClick && "text-primary-text hover:underline")} title={item.name}>{item.name}</span>
                        {item.matchType && <span className="block text-2xs uppercase tracking-wide text-muted-foreground">{item.matchType}</span>}
                      </span>
                      <Badge variant="outline" className={cn("shrink-0 gap-1", isNeutral ? "border-muted bg-muted text-muted-foreground" : isPositive ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive")}>
                        {isPositive ? <ArrowUp className="h-3 w-3" /> : !isNeutral ? <ArrowDown className="h-3 w-3" /> : null}
                        {Math.abs(item.impactPercentage).toFixed(1)}%
                      </Badge>
                    </div>
                  </TableCell>
                  {detailCols.map((c) => (
                    <TableCell key={c.key}>{detailValue(item, c.key)}</TableCell>
                  ))}
                  {metrics.map((m) => (
                    <TableCell key={m.key} style={ps(m.key)} className={cn(pc(m.key))}>
                      <DeltaCell baseline={item.baseline[m.key] ?? 0} impact={item.impact[m.key] ?? 0} format={m.format} />
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
          {filteredData.length > 0 && (
            <TableFooter data-totals-foot>
              <TableTotalsRow>
                {!hideSelection && <TableCell className="sticky left-0 z-10" />}
                <TableCell className={cn("sticky z-10", hideSelection ? "left-0" : "left-10")}>Total</TableCell>
                {detailCols.map((c) => <TableCell key={c.key} />)}
                {metrics.map((m) => (
                  <TableCell key={m.key} style={ps(m.key)}>
                    <DeltaCell baseline={totalBase[m.key] ?? 0} impact={totalImpact[m.key] ?? 0} format={m.format} />
                  </TableCell>
                ))}
              </TableTotalsRow>
            </TableFooter>
          )}
        </Table>
      <TablePagination page={currentPage} pageSize={pageSize} totalItems={filteredData.length} onPageChange={setCurrentPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
