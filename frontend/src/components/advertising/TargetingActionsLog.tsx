import { useState } from "react";
import { format } from "date-fns";
import { ArchiveRestore, Info, Star } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ProductThumb } from "@/components/kit/ProductThumb";
import { StatusDot, type StatusTone } from "@/components/kit/StatusDot";
import { TableEmpty } from "@/components/kit/EmptyState";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/contexts/CurrencyContext";
import {
  TARGETING_MATCH_LABEL,
  type TargetingArchiveEntry,
  type TargetingHistoryEntry,
  type TargetingLogProduct,
  type TargetingLogMatchType,
} from "@/data/mockTargetingActions";

/** The old design's timestamp: date | time. */
export const formatLogTime = (iso: string) => format(new Date(iso), "yyyy-MM-dd | hh:mm a");

/** Keyword/Product cell: a keyword in bold, or a product target with its picture, title, id, brand, price and rating. */
function KeywordProductCell({ text, product }: { text: string; product?: TargetingLogProduct }) {
  const { formatCurrency } = useCurrency();
  if (!product) return <span className="whitespace-normal break-words text-sm font-medium leading-snug text-foreground">{text}</span>;
  return (
    <div className="flex w-[300px] min-w-full items-center gap-2.5">
      <ProductThumb src={product.image} info={{ name: product.title, itemId: product.itemId, price: product.price, rating: product.ratings, reviewCount: product.reviews }} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="truncate font-medium text-foreground" title={product.title}>{product.title}</p>
        <p className="flex items-center gap-1.5 whitespace-nowrap text-2xs leading-none text-muted-foreground">
          <span className="tabular-nums">{product.itemId}</span>
          <span>· {product.brandName}</span>
        </p>
        <p className="flex items-center gap-1.5 whitespace-nowrap text-2xs leading-none text-muted-foreground">
          <span className="tabular-nums">{formatCurrency(product.price)}</span>
          <span className="inline-flex items-center gap-0.5 tabular-nums">
            · <Star className="h-3 w-3 fill-current text-warning" /> {product.ratings.toFixed(1)} ({product.reviews.toLocaleString()})
          </span>
        </p>
      </div>
    </div>
  );
}

const MatchTypeCell = ({ matchType }: { matchType: TargetingLogMatchType }) => (
  <span className="inline-flex h-6 items-center rounded-md border border-primary/30 bg-primary/5 px-2 text-2xs font-semibold uppercase tracking-wide text-primary-text">
    {TARGETING_MATCH_LABEL[matchType]}
  </span>
);

const Dash = () => <span className="text-muted-foreground">-</span>;

const STATUS_TONE: Record<TargetingHistoryEntry["status"], StatusTone> = { Success: "positive", Failed: "danger", Pending: "caution" };

/** What a Keyword/Product cell sorts by: the keyword, or the product's title. */
const termOf = (r: { product?: TargetingLogProduct }, text: string) => r.product?.title ?? text;

/**
 * History view (old design: keyword-history-table). Every keyword or product a user added or negated from
 * Targeting Actions, read only: Keyword/Product, Match Type, Campaign Name, AdGroup Name, Bid, User, Created At, Status.
 */
export function TargetingHistoryTable({ rows, searching, onClearSearch }: { rows: TargetingHistoryEntry[]; searching: boolean; onClearSearch: () => void }) {
  const { formatCurrency } = useCurrency();
  const { sp, pin, sort } = useTableSortPin(["matchType", "campaignName", "adGroupName", "bid", "userName", "createdAt", "status"], { field: "createdAt", direction: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const sorted = sort(rows, (r, f) => (f === "keywordText" ? termOf(r, r.keywordText) : f === "matchType" ? TARGETING_MATCH_LABEL[r.matchType] : (r as unknown as Record<string, unknown>)[f]));

  return (
    <div data-table-frame data-table-fill className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-card hover:bg-card">
            <SortableTableHead field="keywordText" {...sp} isFixed className="sticky left-0 z-10 min-w-[300px] bg-card">Keyword/Product</SortableTableHead>
            <SortableTableHead field="matchType" {...sp} {...pin("matchType", "min-w-[150px]", true)}>Match Type</SortableTableHead>
            <SortableTableHead field="campaignName" {...sp} {...pin("campaignName", "min-w-[220px]", true)}>Campaign Name</SortableTableHead>
            <SortableTableHead field="adGroupName" {...sp} {...pin("adGroupName", "min-w-[200px]", true)}>AdGroup Name</SortableTableHead>
            <SortableTableHead field="bid" {...sp} align="right" {...pin("bid", "min-w-[100px] text-right", true)}>Bid</SortableTableHead>
            <SortableTableHead field="userName" {...sp} {...pin("userName", "min-w-[140px]", true)}>User</SortableTableHead>
            <SortableTableHead field="createdAt" {...sp} {...pin("createdAt", "min-w-[190px]", true)}>Created At</SortableTableHead>
            <SortableTableHead field="status" {...sp} {...pin("status", "min-w-[130px]", true)}>Status</SortableTableHead>
          </TableRow>
        </TableHeader>
        <TableBody empty={null}>
          {sorted.slice((page - 1) * pageSize, page * pageSize).map((r) => (
            <TableRow key={r.id} className="group">
              <TableCell className="sticky left-0 z-10 bg-card transition-colors group-hover:bg-hover">
                <div className="w-[300px]"><KeywordProductCell text={r.keywordText} product={r.product} /></div>
              </TableCell>
              <TableCell {...pin("matchType")}><MatchTypeCell matchType={r.matchType} /></TableCell>
              <TableCell {...pin("campaignName", "whitespace-normal text-sm text-muted-foreground")}>{r.campaignName}</TableCell>
              <TableCell {...pin("adGroupName", "whitespace-normal text-sm text-muted-foreground")}>{r.adGroupName}</TableCell>
              <TableCell {...pin("bid", "text-right tabular-nums")}>{r.bid ? formatCurrency(r.bid) : <Dash />}</TableCell>
              <TableCell {...pin("userName", "text-sm")}>{r.userName || <Dash />}</TableCell>
              <TableCell {...pin("createdAt", "text-sm tabular-nums text-muted-foreground")}>{formatLogTime(r.createdAt)}</TableCell>
              <TableCell {...pin("status")}>
                <span className="inline-flex items-center gap-1">
                  <StatusDot tone={STATUS_TONE[r.status]} label={r.status} />
                  {r.reason && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button type="button" aria-label="Why it failed" className="rounded p-0.5 text-muted-foreground hover:bg-hover hover:text-foreground">
                          <Info className="h-3.5 w-3.5" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-[240px]">{r.reason}</TooltipContent>
                    </Tooltip>
                  )}
                </span>
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 &&
            (searching ? (
              <TableEmpty colSpan={8} kind="filtered" title="No history matches the search" tip="Clear the search in the page bar to see every action." action={{ label: "Clear search", onClick: onClearSearch }} />
            ) : (
              <TableEmpty colSpan={8} title="No history yet" tip="Every keyword or product you add or negate from a search term is logged here." />
            ))}
        </TableBody>
      </Table>
      <TablePagination page={page} pageSize={pageSize} totalItems={rows.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}

/**
 * Archive view (old design: keyword-archive-table). Search terms archived from Targeting Actions, one row per
 * match type: Keyword/Product, Match Type, Campaign Name, AdGroup Name, Date Range, User, Created At, Unarchive.
 */
export function TargetingArchiveTable({
  rows,
  editing = false,
  ticked,
  onTick,
  searching,
  onClearSearch,
  onBack,
}: {
  rows: TargetingArchiveEntry[];
  /** Edit mode: a tick column shows first; Unarchive is a bulk action on the ticked rows. */
  editing?: boolean;
  ticked?: Set<string>;
  onTick?: (ids: string[], on: boolean) => void;
  searching: boolean;
  onClearSearch: () => void;
  onBack: () => void;
}) {
  const { sp, pin, sort } = useTableSortPin(["matchType", "campaignName", "adGroupName", "dateRange", "userName", "createdAt"], { field: "createdAt", direction: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pending, setPending] = useState<string | null>(null);
  const sorted = sort(rows, (r, f) => (f === "searchTerm" ? termOf(r, r.searchTerm) : f === "matchType" ? TARGETING_MATCH_LABEL[r.matchType] : (r as unknown as Record<string, unknown>)[f]));

  const shown = sorted.slice((page - 1) * pageSize, page * pageSize);
  return (
    <div data-table-frame data-table-fill className="flex min-h-[360px] flex-1 flex-col rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-card hover:bg-card">
            {editing && (
              <TableHead className="sticky left-0 z-10 w-10 bg-card">
                <Checkbox
                  checked={shown.length > 0 && shown.every((r) => ticked?.has(r.id)) ? true : shown.some((r) => ticked?.has(r.id)) ? "indeterminate" : false}
                  onCheckedChange={(v) => onTick?.(shown.map((r) => r.id), !!v)}
                  aria-label="Tick every archived row on this page"
                />
              </TableHead>
            )}
            <SortableTableHead field="searchTerm" {...sp} isFixed className={cn("sticky z-10 min-w-[300px] bg-card", editing ? "left-10" : "left-0")}>Keyword/Product</SortableTableHead>
            <SortableTableHead field="matchType" {...sp} {...pin("matchType", "min-w-[150px]", true)}>Match Type</SortableTableHead>
            <SortableTableHead field="campaignName" {...sp} {...pin("campaignName", "min-w-[220px]", true)}>Campaign Name</SortableTableHead>
            <SortableTableHead field="adGroupName" {...sp} {...pin("adGroupName", "min-w-[200px]", true)}>AdGroup Name</SortableTableHead>
            <SortableTableHead field="dateRange" {...sp} {...pin("dateRange", "min-w-[140px]", true)}>Date Range</SortableTableHead>
            <SortableTableHead field="userName" {...sp} {...pin("userName", "min-w-[140px]", true)}>User</SortableTableHead>
            <SortableTableHead field="createdAt" {...sp} {...pin("createdAt", "min-w-[190px]", true)}>Created At</SortableTableHead>
          </TableRow>
        </TableHeader>
        <TableBody empty={null}>
          {shown.map((r) => (
            <TableRow key={r.id} data-state={ticked?.has(r.id) ? "selected" : undefined} className="group data-[state=selected]:bg-selected">
              {editing && (
                <TableCell className="sticky left-0 z-10 bg-card transition-colors group-hover:bg-hover group-data-[state=selected]:bg-selected">
                  <Checkbox checked={!!ticked?.has(r.id)} onCheckedChange={(v) => onTick?.([r.id], !!v)} aria-label={`Tick ${r.product?.title ?? r.searchTerm}`} />
                </TableCell>
              )}
              <TableCell className={cn("sticky z-10 bg-card transition-colors group-hover:bg-hover group-data-[state=selected]:bg-selected", editing ? "left-10" : "left-0")}>
                <div className="w-[300px]"><KeywordProductCell text={r.searchTerm} product={r.product} /></div>
              </TableCell>
              <TableCell {...pin("matchType")}><MatchTypeCell matchType={r.matchType} /></TableCell>
              <TableCell {...pin("campaignName", "whitespace-normal text-sm text-muted-foreground")}>{r.campaignName}</TableCell>
              <TableCell {...pin("adGroupName", "whitespace-normal text-sm text-muted-foreground")}>{r.adGroupName}</TableCell>
              <TableCell {...pin("dateRange", "text-sm")}>{r.dateRange}</TableCell>
              <TableCell {...pin("userName", "text-sm")}>{r.userName || <Dash />}</TableCell>
              <TableCell {...pin("createdAt", "text-sm tabular-nums text-muted-foreground")}>{formatLogTime(r.createdAt)}</TableCell>
            </TableRow>
          ))}
          {rows.length === 0 &&
            (searching ? (
              <TableEmpty colSpan={editing ? 8 : 7} kind="filtered" title="Nothing archived matches the search" tip="Clear the search in the page bar to see the whole archive." action={{ label: "Clear search", onClick: onClearSearch }} />
            ) : (
              <TableEmpty colSpan={editing ? 8 : 7} title="Nothing archived" tip="Search terms you archive land here, and you can unarchive them any time." action={{ label: "Back to actions", onClick: onBack }} />
            ))}
        </TableBody>
      </Table>
      <TablePagination page={page} pageSize={pageSize} totalItems={rows.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
    </div>
  );
}
