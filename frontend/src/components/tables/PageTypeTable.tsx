import { useCurrency } from "@/contexts/CurrencyContext";
import { mockPageTypes, pageTypesTotals } from "@/data/mockPageTypePlatform";
import type { PageTypeData } from "@/types/advertising";
import { AdEntityTable, perfCells, type AdCell, type AdTableProps } from "./AdEntityTable";
import { bidModifierCell } from "./PlatformTable";

/** Page types (Walmart). Edit mode: the Bid modifier % inline. */
export function PageTypeTable({ rows = mockPageTypes, ...props }: AdTableProps<PageTypeData>) {
  const { formatCurrency } = useCurrency();
  const cells: Record<string, AdCell<PageTypeData>> = {
    pageType: { cell: (p) => <span className="text-foreground">{p.pageType}</span> },
    bidModifier: bidModifierCell<PageTypeData>(),
    ...perfCells<PageTypeData>(formatCurrency, { ...pageTypesTotals }),
  };
  return (
    <AdEntityTable
      tab="page-type"
      rows={rows}
      cells={cells}
      noun="page types"
      searchText={(p) => p.pageType}
      {...props}
    />
  );
}
