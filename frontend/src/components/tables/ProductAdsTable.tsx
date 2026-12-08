import { ProductThumb } from "@/components/kit/ProductThumb";
import { useCurrency } from "@/contexts/CurrencyContext";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { StatusBadge } from "@/components/status/StatusBadge";
import { mockProductAds, productAdsTotals } from "@/data/mockProductAds";
import { mockCampaigns } from "@/data/mockCampaigns";
import type { ProductAd } from "@/types/advertising";
import { AdEntityTable, perfCells, type AdCell, type AdTableProps } from "./AdEntityTable";

/* The mock rows carry no sales; they're shown as a flat 4.2 ROAS (as before). */
const ROAS = 4.2;
const ACOS = 23.8;

interface ProductAdsTableProps extends AdTableProps<ProductAd> {
  /** Kept for callers; adding product ads is the toolbar's primary action. */
  showAddButton?: boolean;
}

/** Product ads. Edit mode: Active (enable / pause the ad) inline, plus selection for bulk Active / Pause. */
export function ProductAdsTable({ rows = mockProductAds, showAddButton: _showAddButton, ...props }: ProductAdsTableProps) {
  const { formatCurrency } = useCurrency();
  const t = productAdsTotals;
  const cells: Record<string, AdCell<ProductAd>> = {
    status: { cell: (ad) => <StatusBadge status={ad.status} /> },
    productName: {
      cell: (ad) => (
        <div className="flex items-center gap-3">
          <ProductThumb src={ad.productImage} info={{ name: ad.productName, sku: ad.sku, itemId: ad.itemId }} />
          <div className="flex flex-col">
            <span className="font-medium text-foreground">{ad.productName}</span>
            <span className="text-xs font-normal text-muted-foreground">{ad.itemId} · {ad.sku}</span>
          </div>
        </div>
      ),
    },
    adGroupName: { cell: (ad) => <span className="text-foreground">{ad.adGroupName}</span> },
    campaignName: {
      cell: (ad) => {
        const ct = mockCampaigns.find((c) => c.name === ad.campaignName)?.type;
        return (
          <div className="flex items-center gap-2">
            {ct && <CampaignTypeMark type={ct} />}
            <span className="text-foreground">{ad.campaignName}</span>
          </div>
        );
      },
    },
    ...perfCells<ProductAd>(
      formatCurrency,
      { impressions: t.impressions, clicks: t.clicks, ctr: t.ctr, adUnits: t.adUnits, cvr: t.cvr, cpc: t.cpc, adSpend: t.adSpend, adSales: t.adSpend * ROAS, roas: ROAS, acos: ACOS },
      (ad) => ({ ...ad, adSales: ad.adSpend * ROAS, roas: ROAS, acos: ACOS }),
    ),
  };
  return (
    <AdEntityTable
      tab="product-ads"
      rows={rows}
      cells={cells}
      noun="product ads"
      searchText={(ad) => `${ad.productName} ${ad.sku} ${ad.itemId}`}
      {...props}
    />
  );
}
