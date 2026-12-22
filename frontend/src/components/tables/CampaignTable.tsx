import { useState } from "react";
import { isPicked } from "@/lib/adPickerItems";
import { SortableTableHead, usePinning } from "@/components/tables/SortableTableHead";
import { sortRows } from "@/components/tables/sortRows";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Campaign, BiddingStrategy } from "@/types/campaign";
import { StatusMarks } from "@/components/status/StatusBadge";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { cn } from "@/lib/utils";
import { AlertCircle } from "lucide-react";
import { CampaignTablePagination } from "./CampaignTablePagination";
import { CampaignTableTotalRow } from "./CampaignTableTotalRow";
import { useCurrency } from "@/contexts/CurrencyContext";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DateField } from "@/components/kit/DatePicker";
import { Checkbox } from "@/components/ui/checkbox";
import { CampaignTagBar } from "@/components/advertising/CampaignTagBar";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { EditSwitch } from "./AdEntityTable";
import { BudgetInput } from "./BudgetInput";

/** Bid automation, on unless the campaign bids Fixed (until it is set). */
const automationOf = (c: Campaign) => c.bidAutomation ?? c.biddingStrategy !== "Fixed";

interface CampaignTableProps {
  /** Edit mode: campaigns with unsaved changes (marked in coral). */
  editedIds?: Set<string>;
  campaigns: Campaign[];
  onActiveToggle?: (id: string, isActive: boolean) => void;
  onCampaignUpdate?: (id: string, updates: Partial<Campaign>) => void;
  showTotalBudget?: boolean;
  searchQuery?: string;
  /** Rows kept in the page bar's multi-select search; empty = all rows. */
  pickedIds?: string[];
  /** The toolbar's applied filters, as a row test (rows failing it are hidden). */
  rowFilter?: (row: any) => boolean;
  viewMode?: "view" | "edit";
  onRowClick?: (id: string) => void;
  hiddenColumns?: Set<string>;
  /** Every column id in the order the Columns menu set. */
  columnOrder?: string[];
  showDeltas?: boolean;
  /** Edit-mode selection. */
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  /** Sort, shared with the toolbar's Sort menu (header clicks and the menu move the same state). */
  sortField?: string | null;
  sortDirection?: "asc" | "desc";
  onSortChange?: (field: string | null, direction: "asc" | "desc") => void;
}

type SortDirection = "asc" | "desc";

/** Data columns that can be pinned (Campaign Name and the edit-mode lead columns are already fixed). */
const PINNABLE = ["startDate", "endDate", "biddingStrategy", "dailyBudget", "totalBudget", "spend", "sales", "roas", "impressions", "clicks", "ctr", "acos"];

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}
function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

const BIDDING_OPTIONS: BiddingStrategy[] = ["Dynamic Down", "Dynamic Up/Down", "Fixed"];

export function CampaignTable({
  campaigns,
  onActiveToggle,
  onCampaignUpdate,
  showTotalBudget = true,
  searchQuery = "", pickedIds, rowFilter,
  viewMode = "view",
  onRowClick,
  hiddenColumns,
  columnOrder,
  showDeltas = false,
  selectedIds,
  editedIds,
  onSelectionChange,
  sortField: sortFieldProp,
  sortDirection: sortDirectionProp,
  onSortChange,
}: CampaignTableProps) {
  const { formatCurrency } = useCurrency();
  const show = (col: string) => !hiddenColumns?.has(col);
  const filteredCampaigns = campaigns.filter((c) => isPicked(pickedIds, c.id) && (!rowFilter || rowFilter(c)) && (
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  ));
  // Sort: controlled by the page (shared with the toolbar) when given, else local.
  const [localSort, setLocalSort] = useState<{ field: string | null; dir: SortDirection }>({ field: null, dir: "asc" });
  const controlledSort = onSortChange !== undefined;
  const sortField = controlledSort ? sortFieldProp ?? null : localSort.field;
  const sortDirection: SortDirection = controlledSort ? sortDirectionProp ?? "asc" : localSort.dir;
  const setSort = (field: string | null, dir: SortDirection) => (controlledSort ? onSortChange!(field, dir) : setLocalSort({ field, dir }));
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { pinnedColumns, handlePinToggle, ps, pc } = usePinning(PINNABLE);

  const isEdit = viewMode === "edit";

  const handleSort = (field: string) => {
    if (sortField === field) {
      if (sortDirection === "desc") setSort(null, "asc");
      else setSort(field, "desc");
    } else setSort(field, "asc");
  };

  const sortedCampaigns = sortRows(filteredCampaigns, sortField, sortDirection);
  const paginatedCampaigns = sortedCampaigns.slice((page - 1) * pageSize, page * pageSize);

  const sp = { sortField, sortDirection, onSort: handleSort, pinnedColumns, onPinToggle: handlePinToggle };
  /** Pinned body cell: sticky style + opaque background. */
  const pin = (field: string, className?: string) => ({ "data-col": field, style: ps(field), className: cn(className, pc(field)) });

  return (
    <div data-table-frame data-edit-mode={isEdit || undefined} className="rounded-lg border border-border bg-card">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
              <TableRow columns={columnOrder} className="bg-card">
              {isEdit && onSelectionChange && (
                <TableHead className="sticky z-10 w-10 bg-card">
                  <Checkbox
                    checked={paginatedCampaigns.length > 0 && paginatedCampaigns.every((c) => selectedIds?.has(c.id))}
                    onCheckedChange={(checked) => {
                      const next = new Set(selectedIds);
                      paginatedCampaigns.forEach((c) => checked ? next.add(c.id) : next.delete(c.id));
                      onSelectionChange(next);
                    }}
                  />
                </TableHead>
              )}
              {isEdit && show("active") && <TableHead className="sticky z-10 w-16 bg-card">Active</TableHead>}
              {show("name") && <SortableTableHead field="name" {...sp} isFixed className="min-w-[220px] sticky z-10 bg-card">Campaign Name</SortableTableHead>}
              {show("startDate") && <SortableTableHead field="startDate" {...sp} className={pc("startDate", true)} style={ps("startDate")}>Start Date</SortableTableHead>}
              {show("endDate") && <SortableTableHead field="endDate" {...sp} className={pc("endDate", true)} style={ps("endDate")}>End Date</SortableTableHead>}
              {show("biddingStrategy") && <SortableTableHead field="biddingStrategy" {...sp} className={pc("biddingStrategy", true)} style={ps("biddingStrategy")}>Bidding Strategy</SortableTableHead>}
              {show("bidAuto") && <TableHead data-col="bidAuto" className="text-center">Automation</TableHead>}
              {show("dailyBudget") && <SortableTableHead field="dailyBudget" {...sp} align="right" className={cn("text-right", pc("dailyBudget", true))} style={ps("dailyBudget")}>Budget</SortableTableHead>}
              {showTotalBudget && show("totalBudget") && <SortableTableHead field="totalBudget" {...sp} align="right" className={cn("text-right", pc("totalBudget", true))} style={ps("totalBudget")}>Total Budget</SortableTableHead>}
              {show("spend") && <SortableTableHead field="spend" {...sp} align="right" className={cn("text-right", pc("spend", true))} style={ps("spend")}>Spend</SortableTableHead>}
              {show("sales") && <SortableTableHead field="sales" {...sp} align="right" className={cn("text-right", pc("sales", true))} style={ps("sales")}>Sales</SortableTableHead>}
              {show("roas") && <SortableTableHead field="roas" {...sp} align="right" className={cn("text-right", pc("roas", true))} style={ps("roas")}>ROAS</SortableTableHead>}
              {show("impressions") && <SortableTableHead field="impressions" {...sp} align="right" className={cn("text-right", pc("impressions", true))} style={ps("impressions")}>Impressions</SortableTableHead>}
              {show("clicks") && <SortableTableHead field="clicks" {...sp} align="right" className={cn("text-right", pc("clicks", true))} style={ps("clicks")}>Clicks</SortableTableHead>}
              {show("ctr") && <SortableTableHead field="ctr" {...sp} align="right" className={cn("text-right", pc("ctr", true))} style={ps("ctr")}>CTR</SortableTableHead>}
              {show("acos") && <SortableTableHead field="acos" {...sp} align="right" className={cn("text-right", pc("acos", true))} style={ps("acos")}>ACOS</SortableTableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedCampaigns.map((campaign) => (
              <Tooltip key={campaign.id}>
                <TooltipTrigger asChild>
                  <TableRow
                    columns={columnOrder}
                    data-edited={isEdit && editedIds?.has(campaign.id) ? "" : undefined}
                    className={cn(
                      "group transition-colors",
                      onRowClick && "cursor-pointer hover:bg-hover"
                    )}
                    onClick={() => onRowClick?.(campaign.id)}
                  >
                    {isEdit && onSelectionChange && (
                      <TableCell className="sticky z-10 bg-card transition-colors group-hover:bg-hover" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedIds?.has(campaign.id) || false}
                          onCheckedChange={(checked) => {
                            const next = new Set(selectedIds);
                            if (checked) next.add(campaign.id); else next.delete(campaign.id);
                            onSelectionChange(next);
                          }}
                        />
                      </TableCell>
                    )}
                    {isEdit && show("active") && (
                      <TableCell className="sticky z-10 bg-card transition-colors group-hover:bg-hover" onClick={(e) => e.stopPropagation()}>
                        <Switch checked={campaign.isActive} onCheckedChange={(checked) => onActiveToggle?.(campaign.id, checked)} disabled={campaign.status === "archived" || campaign.status === "completed"} />
                      </TableCell>
                    )}
                    {show("name") && <TableCell className="font-medium sticky z-10 bg-card group-hover:bg-hover transition-colors">
                      <div className="min-w-[200px] space-y-1">
                        {isEdit ? (
                          <Input defaultValue={campaign.name} className="h-7 text-xs" onBlur={(e) => onCampaignUpdate?.(campaign.id, { name: e.target.value })} onClick={(e) => e.stopPropagation()} />
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className="max-w-[220px] truncate text-primary-text hover:underline cursor-pointer" title={campaign.name}>{campaign.name}</span>
                            {(campaign.acos > 30 || campaign.status === "out_of_budget") && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); }}
                                title="Open campaign insights"
                                className="inline-flex items-center justify-center h-4 w-4 rounded-full text-warning hover:bg-warning/10 cursor-pointer"
                              >
                                <AlertCircle className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        )}
                        {/* Meta line: status · targeting type · tag, all 11px, no pills. */}
                        <div className="flex items-center gap-1.5 font-normal">
                          <StatusMarks status={campaign.status} />
                          <span aria-hidden className="text-2xs leading-none text-faint">·</span>
                          <CampaignTypeMark type={campaign.type} variant="text" />
                          <CampaignTagBar campaignId={campaign.id} isEdit={isEdit} separator />
                        </div>
                      </div>
                    </TableCell>}
                    {show("startDate") && <TableCell {...pin("startDate")}>
                      {isEdit ? (
                        <span onClick={(e) => e.stopPropagation()}>
                          <DateField
                            value={campaign.startDate ?? ""}
                            onChange={(date) => onCampaignUpdate?.(campaign.id, { startDate: date })}
                            className="h-8 w-[160px]"
                            aria-label="Start date"
                          />
                        </span>
                      ) : <span className="text-foreground whitespace-nowrap">{campaign.startDate}</span>}
                    </TableCell>}
                    {show("endDate") && <TableCell {...pin("endDate")}>
                      {isEdit ? (
                        <span onClick={(e) => e.stopPropagation()}>
                          <DateField
                            value={campaign.endDate ?? ""}
                            onChange={(date) => onCampaignUpdate?.(campaign.id, { endDate: date || undefined })}
                            placeholder="No end date"
                            clearable
                            className="h-8 w-[172px]"
                            aria-label="End date"
                          />
                        </span>
                      ) : <span className="text-foreground whitespace-nowrap">{campaign.endDate || "—"}</span>}
                    </TableCell>}
                    {show("biddingStrategy") && <TableCell {...pin("biddingStrategy")}>
                      {isEdit ? (
                        <span onClick={(e) => e.stopPropagation()}>
                          <Select value={campaign.biddingStrategy} onValueChange={(v) => onCampaignUpdate?.(campaign.id, { biddingStrategy: v as BiddingStrategy })}>
                            <SelectTrigger className="h-8 w-[184px] text-xs cursor-pointer"><SelectValue /></SelectTrigger>
                            <SelectContent>{BIDDING_OPTIONS.map((b) => <SelectItem key={b} value={b} className="text-xs cursor-pointer">{b}</SelectItem>)}</SelectContent>
                          </Select>
                        </span>
                      ) : <span className="text-foreground whitespace-nowrap">{campaign.biddingStrategy}</span>}
                    </TableCell>}
                    {show("bidAuto") && <TableCell data-col="bidAuto" className="text-center"><EditSwitch checked={automationOf(campaign)} isEdit={isEdit} label="Bid automation" onChange={(v) => onCampaignUpdate?.(campaign.id, { bidAutomation: v })} /></TableCell>}
                    {show("dailyBudget") && <TableCell {...pin("dailyBudget", "text-right")}>
                      {isEdit ? (
                        <BudgetInput key={campaign.dailyBudget} value={campaign.dailyBudget} onCommit={(v) => onCampaignUpdate?.(campaign.id, { dailyBudget: v })} />
                      ) : (
                        <div className="flex flex-col items-end">
                          <span className="text-foreground">{formatCurrency(campaign.dailyBudget)}</span>
                          {showDeltas && <DeltaBadge value={getDelta(campaign.id, 'dailyBudget')} />}
                        </div>
                      )}
                    </TableCell>}
                    {showTotalBudget && show("totalBudget") && (
                      <TableCell {...pin("totalBudget", "text-right")}>
                        <div className="flex flex-col items-end">
                          <span className="text-foreground">{campaign.totalBudget ? formatCurrency(campaign.totalBudget) : "—"}</span>
                          {showDeltas && campaign.totalBudget ? <DeltaBadge value={getDelta(campaign.id, "totalBudget")} /> : null}
                        </div>
                      </TableCell>
                    )}
                    {show("spend") && <TableCell {...pin("spend", "text-right")}>
                      <div className="flex flex-col items-end">
                        <span className="text-foreground">{formatCurrency(campaign.spend)}</span>
                        {showDeltas && <DeltaBadge value={getDelta(campaign.id, 'spend')} />}
                      </div>
                    </TableCell>}
                    {show("sales") && <TableCell {...pin("sales", "text-right")}>
                      <div className="flex flex-col items-end">
                        <span className="text-foreground">{formatCurrency(campaign.sales)}</span>
                        {showDeltas && <DeltaBadge value={getDelta(campaign.id, 'sales')} />}
                      </div>
                    </TableCell>}
                    {show("roas") && <TableCell {...pin("roas", "text-right")}>
                      <div className="flex flex-col items-end">
                        <span className="text-foreground">{campaign.roas.toFixed(2)}</span>
                        {showDeltas && <DeltaBadge value={getDelta(campaign.id, 'roas')} />}
                      </div>
                    </TableCell>}
                    {show("impressions") && <TableCell {...pin("impressions", "text-right")}>
                      <div className="flex flex-col items-end">
                        <span className="text-foreground">{formatNumber(campaign.impressions)}</span>
                        {showDeltas && <DeltaBadge value={getDelta(campaign.id, 'impressions')} />}
                      </div>
                    </TableCell>}
                    {show("clicks") && <TableCell {...pin("clicks", "text-right")}>
                      <div className="flex flex-col items-end">
                        <span className="text-foreground">{formatNumber(campaign.clicks)}</span>
                        {showDeltas && <DeltaBadge value={getDelta(campaign.id, 'clicks')} />}
                      </div>
                    </TableCell>}
                    {show("ctr") && <TableCell {...pin("ctr", "text-right")}>
                      <div className="flex flex-col items-end">
                        <span className="text-foreground">{formatPercent(campaign.ctr)}</span>
                        {showDeltas && <DeltaBadge value={getDelta(campaign.id, 'ctr')} />}
                      </div>
                    </TableCell>}
                    {show("acos") && <TableCell {...pin("acos", "text-right")}>
                      <div className="flex flex-col items-end">
                        <span className="text-foreground">{formatPercent(campaign.acos)}</span>
                        {showDeltas && <DeltaBadge value={getDelta(campaign.id, 'acos')} />}
                      </div>
                    </TableCell>}
                  </TableRow>
                </TooltipTrigger>
                {onRowClick && <TooltipContent side="top">Click to view campaign details</TooltipContent>}
              </Tooltip>
            ))}
          </TableBody>
          <TableFooter data-totals-foot>
              <CampaignTableTotalRow columnOrder={columnOrder} campaigns={campaigns} showTotalBudget={showTotalBudget} viewMode={viewMode} selectable={isEdit && !!onSelectionChange} hiddenColumns={hiddenColumns} pinStyle={ps} pinClass={pc} />
          </TableFooter>
        </Table>
      </div>
      <CampaignTablePagination
        page={page}
        pageSize={pageSize}
        totalItems={campaigns.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
      />
    </div>
  );
}
