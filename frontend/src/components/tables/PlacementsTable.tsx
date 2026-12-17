import { useCurrency } from "@/contexts/CurrencyContext";
import { mockPlacements, placementsTotals, type PlacementRow } from "@/data/mockCampaignExtras";
import { AdEntityTable, perfCells, type AdCell, type AdTableProps } from "./AdEntityTable";
import { bidModifierCell } from "./PlatformTable";

/** Campaign › Placement Percentage (Amazon): the bid adjustment per placement. Edit mode: the % inline. */
export function PlacementsTable({ rows = mockPlacements, ...props }: AdTableProps<PlacementRow>) {
  const { formatCurrency } = useCurrency();
  const cells: Record<string, AdCell<PlacementRow>> = {
    placement: { cell: (p) => <span className="text-foreground">{p.placement}</span> },
    bidModifier: bidModifierCell<PlacementRow>(),
    ...perfCells<PlacementRow>(formatCurrency, { ...placementsTotals }),
  };
  return <AdEntityTable tab="placements" rows={rows} cells={cells} noun="placements" searchText={(p) => p.placement} {...props} />;
}
