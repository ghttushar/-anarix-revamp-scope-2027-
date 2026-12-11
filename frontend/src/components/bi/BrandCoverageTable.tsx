import { useState } from "react";
import { Link } from "react-router-dom";
import { GitCompareArrows } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TableEmpty } from "@/components/kit/EmptyState";
import { TablePagination } from "@/components/tables/TablePagination";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { cn } from "@/lib/utils";
import type { BrandSovRow } from "@/data/mockBI";

interface BrandCoverageTableProps {
  rows: BrandSovRow[];
  /** The account's own brand: always the first row, marked. */
  yourBrand: string;
  compared: string | null;
  onCompare: (brand: string) => void;
  /** Where a brand's name links to (its brand analytics page). */
  brandHref: (brand: string) => string;
  onClearFilter?: () => void;
}

const pct = (v: number) => `${v.toFixed(1)}%`;

/**
 * Every brand seen on the keyword's search page, ranked by total SOV. The brand name opens that brand's page; Compare
 * draws the brand's organic, sponsored and total SOV on the chart above.
 */
export function BrandCoverageTable({ rows, yourBrand, compared, onCompare, brandHref, onClearFilter }: BrandCoverageTableProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const t = useTableSortPin(["brand"], { field: "rank", direction: "asc" });

  const own = rows.find((r) => r.brand === yourBrand);
  const sorted = [...(own ? [own] : []), ...t.sort(rows.filter((r) => r.brand !== yourBrand))];
  const visible = sorted.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div data-table-frame className="rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-card hover:bg-card">
            <SortableTableHead field="rank" {...t.sp} className="w-[72px]" isFixed>Rank</SortableTableHead>
            <SortableTableHead field="brand" {...t.sp} {...t.pin("brand", "min-w-[200px]", true)}>Brand</SortableTableHead>
            <SortableTableHead field="productCount" {...t.sp} align="right" className="text-right">Products</SortableTableHead>
            <SortableTableHead field="appearance" {...t.sp} align="right" className="text-right">Appearance</SortableTableHead>
            <SortableTableHead field="organicSov" {...t.sp} align="right" className="text-right">Organic SOV</SortableTableHead>
            <SortableTableHead field="sponsoredSov" {...t.sp} align="right" className="text-right">Sponsored SOV</SortableTableHead>
            <SortableTableHead field="totalSov" {...t.sp} align="right" className="text-right">Total SOV</SortableTableHead>
            <TableHead className="w-[112px] text-center">Compare</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((r) => {
            const mine = r.brand === yourBrand;
            const on = compared === r.brand;
            return (
              <TableRow key={r.brand} className={cn("group", mine && "bg-selected/40")}>
                <TableCell className="tabular-nums text-muted-foreground">#{r.rank}</TableCell>
                <TableCell {...t.pin("brand")}>
                  <span className="flex min-w-0 items-center gap-2">
                    <Link to={brandHref(r.brand)} className="truncate font-medium text-foreground underline-offset-2 hover:text-primary-text hover:underline">
                      {r.brand}
                    </Link>
                    {mine && <span className="shrink-0 rounded bg-control px-1.5 py-px text-2xs text-muted-foreground">Your brand</span>}
                  </span>
                </TableCell>
                <TableCell className="text-right tabular-nums">{r.productCount.toLocaleString()}</TableCell>
                <TableCell className="text-right tabular-nums">{pct(r.appearance)}</TableCell>
                <TableCell className="text-right tabular-nums">{pct(r.organicSov)}</TableCell>
                <TableCell className="text-right tabular-nums">{pct(r.sponsoredSov)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{pct(r.totalSov)}</TableCell>
                <TableCell className="text-center">
                  {!mine && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => onCompare(r.brand)}
                          className={cn(
                            "inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs transition-colors",
                            on ? "bg-selected font-medium text-primary-text" : "text-muted-foreground hover:bg-hover hover:text-foreground",
                          )}
                        >
                          <GitCompareArrows className="h-3.5 w-3.5" />
                          {on ? "Comparing" : "Compare"}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent className="text-xs">{on ? "Stop comparing" : `Draw ${r.brand}'s SOV on the chart`}</TooltipContent>
                    </Tooltip>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
          {rows.length === 0 && (
            <TableEmpty colSpan={8} kind="no-results" action={onClearFilter ? { label: "Show all brands", onClick: onClearFilter } : undefined} />
          )}
        </TableBody>
      </Table>
      <TablePagination page={page} pageSize={pageSize} totalItems={sorted.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
