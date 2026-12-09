import { useCurrency } from "@/contexts/CurrencyContext";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { Badge } from "@/components/ui/badge";
import { StatusLine } from "@/components/status/StatusBadge";
import { mockKeywords, keywordsTotals } from "@/data/mockKeywords";
import type { Keyword } from "@/types/advertising";
import { cn } from "@/lib/utils";
import { AdEntityTable, EditNumber, EditSwitch, perfCells, type AdCell, type AdTableProps } from "./AdEntityTable";

export const matchTypeColors: Record<string, string> = {
  broad: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  exact: "bg-success/10 text-success border-success/20",
  phrase: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
};

/** Keyword targeting. Edit mode: Active, Automation and Bid inline. */
export function KeywordTargetingTable({ rows = mockKeywords, ...props }: AdTableProps<Keyword>) {
  const { formatCurrency } = useCurrency();
  const money = (field: "minBid" | "maxBid"): AdCell<Keyword> => ({ cell: (k) => <span className="text-foreground">{formatCurrency(k[field])}</span> });
  const t = keywordsTotals;
  const cells: Record<string, AdCell<Keyword>> = {
    keyword: { cell: (k) => <div className="space-y-1"><span className="text-foreground">{k.keyword}</span><StatusLine status={k.status} /></div> },
    matchType: { cell: (k) => <Badge variant="outline" className={cn("text-xs uppercase", matchTypeColors[k.matchType])}>{k.matchType}</Badge> },
    adGroupName: { cell: (k) => <span className="text-foreground">{k.adGroupName}</span> },
    campaignName: {
      cell: (k) => (
        <div className="flex items-center gap-2">
          <CampaignTypeMark type={k.campaignType} />
          <span className="text-foreground">{k.campaignName}</span>
        </div>
      ),
    },
    bidAuto: { cell: (k, { isEdit, update }) => <EditSwitch checked={k.bidAutomation} isEdit={isEdit} label="Bid automation" onChange={(v) => update({ bidAutomation: v })} /> },
    minBid: money("minBid"),
    maxBid: money("maxBid"),
    bid: {
      cell: (k, { isEdit, update }) => isEdit
        ? <EditNumber value={k.bid} label="Bid" onCommit={(v) => update({ bid: v })} />
        : <span className="font-medium text-foreground">{formatCurrency(k.bid)}</span>,
    },
    ...perfCells<Keyword>(formatCurrency, { impressions: t.impressions, clicks: t.clicks, ctr: t.ctr, adUnits: t.adUnits, cvr: t.cvr, cpc: t.cpc, adSpend: t.adSpend }),
  };
  return (
    <AdEntityTable
      tab="keywords"
      rows={rows}
      cells={cells}
      noun="keywords"
      searchText={(k) => `${k.keyword} ${k.adGroupName} ${k.campaignName}`}
      {...props}
    />
  );
}
