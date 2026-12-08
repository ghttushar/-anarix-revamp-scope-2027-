import { useCurrency } from "@/contexts/CurrencyContext";
import { mockPlatforms, platformsTotals } from "@/data/mockPageTypePlatform";
import type { PlatformData } from "@/types/advertising";
import { AdEntityTable, EditNumber, perfCells, type AdCell, type AdTableProps } from "./AdEntityTable";

/** The Bid modifier % cell (page types and platforms): a figure in view mode, a field in edit mode. */
export function bidModifierCell<T extends { id: string; bidModifier: number }>(): AdCell<T> {
  return {
    cell: (row, { isEdit, update }) => isEdit
      ? <EditNumber value={row.bidModifier} step={1} suffix="%" label="Bid modifier" className="w-20" onCommit={(v) => update({ bidModifier: Math.min(900, Math.round(v)) } as Partial<T>)} />
      : <span className="text-foreground">{row.bidModifier}%</span>,
  };
}

/** Platforms (Walmart). Edit mode: the Bid modifier % inline. */
export function PlatformTable({ rows = mockPlatforms, ...props }: AdTableProps<PlatformData>) {
  const { formatCurrency } = useCurrency();
  const cells: Record<string, AdCell<PlatformData>> = {
    platform: { cell: (p) => <span className="text-foreground">{p.platform}</span> },
    bidModifier: bidModifierCell<PlatformData>(),
    ...perfCells<PlatformData>(formatCurrency, { ...platformsTotals }),
  };
  return (
    <AdEntityTable
      tab="platform"
      rows={rows}
      cells={cells}
      noun="platforms"
      searchText={(p) => p.platform}
      {...props}
    />
  );
}
