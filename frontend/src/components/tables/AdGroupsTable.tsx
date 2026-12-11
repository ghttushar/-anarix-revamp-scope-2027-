import { useCurrency } from "@/contexts/CurrencyContext";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { StatusLine } from "@/components/status/StatusBadge";
import { mockAdGroups, adGroupsTotals } from "@/data/mockAdGroups";
import type { AdGroup } from "@/types/advertising";
import { AdEntityTable, EditNumber, EditSwitch, perfCells, type AdCell, type AdTableProps } from "./AdEntityTable";

/** Ad groups. Edit mode: Active, Automation, Min / Max bid and Target ROAS inline. */
export function AdGroupsTable({ rows = mockAdGroups, ...props }: AdTableProps<AdGroup>) {
  const { formatCurrency } = useCurrency();
  const bid = (field: "minBid" | "maxBid", label: string): AdCell<AdGroup> => ({
    cell: (g, { isEdit, update }) => isEdit
      ? <EditNumber value={g[field]} label={label} onCommit={(v) => update({ [field]: v } as Partial<AdGroup>)} />
      : <span className="text-foreground">{formatCurrency(g[field])}</span>,
  });
  const cells: Record<string, AdCell<AdGroup>> = {
    name: { cell: (g) => <div className="space-y-1"><span className="text-primary-text hover:underline">{g.name}</span><StatusLine status={g.status} /></div> },
    campaignName: {
      cell: (g) => (
        <div className="flex items-center gap-2">
          <CampaignTypeMark type={g.campaignType} />
          <span className="text-foreground">{g.campaignName}</span>
        </div>
      ),
    },
    bidAuto: { cell: (g, { isEdit, update }) => <EditSwitch checked={g.bidAutomation} isEdit={isEdit} label="Bid automation" onChange={(v) => update({ bidAutomation: v })} /> },
    minBid: bid("minBid", "Min bid"),
    maxBid: bid("maxBid", "Max bid"),
    targetRoas: {
      cell: (g, { isEdit, update }) => isEdit
        ? <EditNumber value={g.targetRoas} step={0.1} label="Target ROAS" onCommit={(v) => update({ targetRoas: v })} />
        : <span className="text-foreground">{g.targetRoas.toFixed(1)}</span>,
    },
    ...perfCells<AdGroup>(formatCurrency, adGroupsTotals),
  };
  return (
    <AdEntityTable
      tab="ad-groups"
      rows={rows}
      cells={cells}
      noun="ad groups"
      searchText={(g) => `${g.name} ${g.campaignName}`}
      {...props}
    />
  );
}
