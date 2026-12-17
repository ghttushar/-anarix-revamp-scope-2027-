import type { NegativeTarget } from "@/data/mockCampaignExtras";
import { AdEntityTable, type AdCell, type AdTableProps } from "./AdEntityTable";

/** Campaign › Negative Targeting (Ad Group): the keywords and ASINs this campaign's ad groups won't show for. */
export function NegativeTargetingTable({ rows = [], ...props }: AdTableProps<NegativeTarget>) {
  const cells: Record<string, AdCell<NegativeTarget>> = {
    negativeTarget: { cell: (r) => <span className="text-foreground">{r.negativeTarget}</span> },
    matchType: { cell: (r) => <span className="whitespace-nowrap text-muted-foreground">{r.matchType}</span> },
    adGroupName: { cell: (r) => <span className="text-foreground">{r.adGroupName}</span> },
    addedBy: { cell: (r) => <span className="text-muted-foreground">{r.addedBy}</span> },
    addedOn: { cell: (r) => <span className="whitespace-nowrap text-muted-foreground">{r.addedOn}</span> },
  };
  return <AdEntityTable tab="negative-targeting" rows={rows} cells={cells} noun="negative targets" searchText={(r) => `${r.negativeTarget} ${r.adGroupName}`} {...props} />;
}
