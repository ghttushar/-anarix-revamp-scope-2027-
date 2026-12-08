import { useCurrency } from "@/contexts/CurrencyContext";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/status/StatusBadge";
import { mockProductTargets, productTargetsTotals } from "@/data/mockProductTargeting";
import type { ProductTarget } from "@/types/advertising";
import { cn } from "@/lib/utils";
import { AdEntityTable, EditNumber, EditSwitch, perfCells, type AdCell, type AdTableProps } from "./AdEntityTable";

const targetTypeColors: Record<string, string> = {
  asin: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
  category: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
};

/** Product targeting. Edit mode: Active, Bid auto and Bid inline. */
export function ProductTargetingTable({ rows = mockProductTargets, ...props }: AdTableProps<ProductTarget>) {
  const { formatCurrency } = useCurrency();
  const money = (field: "minBid" | "maxBid"): AdCell<ProductTarget> => ({ cell: (p) => <span className="text-foreground">{formatCurrency(p[field])}</span> });
  const cells: Record<string, AdCell<ProductTarget>> = {
    status: { cell: (p) => <StatusBadge status={p.status} /> },
    targetLabel: {
      cell: (p) => (
        <div className="flex flex-col">
          <span className="font-medium text-foreground">{p.targetLabel}</span>
          <span className="text-xs font-normal text-muted-foreground">{p.targetValue}</span>
        </div>
      ),
    },
    targetType: { cell: (p) => <Badge variant="outline" className={cn("text-xs uppercase", targetTypeColors[p.targetType])}>{p.targetType}</Badge> },
    adGroupName: { cell: (p) => <span className="text-foreground">{p.adGroupName}</span> },
    campaignName: {
      cell: (p) => (
        <div className="flex items-center gap-2">
          <CampaignTypeMark type={p.campaignType} />
          <span className="text-foreground">{p.campaignName}</span>
        </div>
      ),
    },
    bidAuto: { cell: (p, { isEdit, update }) => <EditSwitch checked={p.bidAutomation} isEdit={isEdit} label="Bid automation" onChange={(v) => update({ bidAutomation: v })} /> },
    minBid: money("minBid"),
    maxBid: money("maxBid"),
    targetBid: {
      cell: (p, { isEdit, update }) => isEdit
        ? <EditNumber value={p.targetBid} label="Bid" onCommit={(v) => update({ targetBid: v })} />
        : <span className="font-medium text-foreground">{formatCurrency(p.targetBid)}</span>,
    },
    ...perfCells<ProductTarget>(formatCurrency, { ...productTargetsTotals }),
  };
  return (
    <AdEntityTable
      tab="product-targeting"
      rows={rows}
      cells={cells}
      noun="targets"
      searchText={(p) => `${p.targetLabel} ${p.targetValue} ${p.adGroupName} ${p.campaignName}`}
      {...props}
    />
  );
}
