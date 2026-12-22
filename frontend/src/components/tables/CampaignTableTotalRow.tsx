import type { CSSProperties } from "react";
import { TableCell, TableTotalsRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Campaign } from "@/types/campaign";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { getDelta } from "@/lib/utils/deltaGenerator";
import { useCurrency } from "@/contexts/CurrencyContext";

interface CampaignTableTotalRowProps {
  campaigns: Campaign[];
  showTotalBudget?: boolean;
  /** Edit mode shows a selection checkbox column before Active. */
  selectable?: boolean;
  viewMode?: "view" | "edit";
  /** Columns hidden by the table's column picker (their total cells are dropped too). */
  hiddenColumns?: Set<string>;
  columnOrder?: string[];
  /** The table's pin helpers, so totals under a pinned column stick with it. */
  pinStyle?: (field: string) => CSSProperties | undefined;
  pinClass?: (field: string) => string;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

export function CampaignTableTotalRow({ campaigns, showTotalBudget = true, viewMode = "view", selectable = false, hiddenColumns, columnOrder, pinStyle, pinClass }: CampaignTableTotalRowProps) {
  const show = (col: string) => !hiddenColumns?.has(col);
  const cell = (field: string, className?: string) => ({ "data-col": field, style: pinStyle?.(field), className: cn(className, pinClass?.(field)) });
  const { formatCurrency } = useCurrency();
  const isEdit = viewMode === "edit";

  const totals = {
    dailyBudget: campaigns.reduce((sum, c) => sum + c.dailyBudget, 0),
    totalBudget: campaigns.reduce((sum, c) => sum + (c.totalBudget || 0), 0),
    spend: campaigns.reduce((sum, c) => sum + c.spend, 0),
    sales: campaigns.reduce((sum, c) => sum + c.sales, 0),
    impressions: campaigns.reduce((sum, c) => sum + c.impressions, 0),
    clicks: campaigns.reduce((sum, c) => sum + c.clicks, 0),
  };

  const derivedTotals = {
    roas: totals.spend > 0 ? totals.sales / totals.spend : 0,
    ctr: totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0,
    acos: totals.sales > 0 ? (totals.spend / totals.sales) * 100 : 0,
  };

  const TotalCell = ({ value, metric }: { value: string; metric: string }) => (
    <div className="flex flex-col items-end">
      <span className="text-foreground">{value}</span>
      <DeltaBadge value={getDelta("total", metric)} />
    </div>
  );

  // Edit mode adds sticky columns before Campaign Name: the selection checkbox (when selectable) and Active. They stay
  // empty (sticky, so they cover what scrolls under them); the label sits in the sticky Campaign Name column.
  const leadColumns = isEdit ? (selectable ? 1 : 0) + (show("active") ? 1 : 0) : 0;

  return (
    <TableTotalsRow columns={columnOrder}>
      {leadColumns > 0 && <TableCell colSpan={leadColumns} className="sticky z-10 bg-card" />}
      {show("name") && <TableCell className="sticky z-10 bg-card">Total ({campaigns.length} campaigns)</TableCell>}
      {/* Start Date, End Date, Bidding Strategy — empty for totals */}
      {show("startDate") && <TableCell {...cell("startDate")} />}
      {show("endDate") && <TableCell {...cell("endDate")} />}
      {show("biddingStrategy") && <TableCell {...cell("biddingStrategy")} />}
      {show("bidAuto") && <TableCell data-col="bidAuto" />}
      {show("dailyBudget") && <TableCell {...cell("dailyBudget", "text-right")}><TotalCell value={formatCurrency(totals.dailyBudget)} metric="dailyBudget" /></TableCell>}
      {showTotalBudget && show("totalBudget") && (
        <TableCell {...cell("totalBudget", "text-right")}><TotalCell value={formatCurrency(totals.totalBudget)} metric="totalBudget" /></TableCell>
      )}
      {show("spend") && <TableCell {...cell("spend", "text-right")}><TotalCell value={formatCurrency(totals.spend)} metric="spend" /></TableCell>}
      {show("sales") && <TableCell {...cell("sales", "text-right")}><TotalCell value={formatCurrency(totals.sales)} metric="sales" /></TableCell>}
      {show("roas") && <TableCell {...cell("roas", "text-right")}><TotalCell value={derivedTotals.roas.toFixed(2)} metric="roas" /></TableCell>}
      {show("impressions") && <TableCell {...cell("impressions", "text-right")}><TotalCell value={formatNumber(totals.impressions)} metric="impressions" /></TableCell>}
      {show("clicks") && <TableCell {...cell("clicks", "text-right")}><TotalCell value={formatNumber(totals.clicks)} metric="clicks" /></TableCell>}
      {show("ctr") && <TableCell {...cell("ctr", "text-right")}><TotalCell value={formatPercent(derivedTotals.ctr)} metric="ctr" /></TableCell>}
      {show("acos") && <TableCell {...cell("acos", "text-right")}><TotalCell value={formatPercent(derivedTotals.acos)} metric="acos" /></TableCell>}
    </TableTotalsRow>
  );
}
