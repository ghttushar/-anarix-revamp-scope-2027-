import { useCurrency } from "@/contexts/CurrencyContext";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { Badge } from "@/components/ui/badge";
import { mockSearchTerms, searchTermsTotals } from "@/data/mockSearchTerms";
import { mockCampaigns } from "@/data/mockCampaigns";
import type { SearchTerm } from "@/types/advertising";
import { cn } from "@/lib/utils";
import { AdEntityTable, perfCells, type AdCell, type AdTableProps } from "./AdEntityTable";
import { matchTypeColors } from "./KeywordTargetingTable";
import { ExternalLink } from "lucide-react";
import { useMarketplace } from "@/contexts/MarketplaceContext";

/** An ASIN target expression (asin="B0…") vs a plain keyword. */
const ASIN_TARGET = /^asin="(B0[A-Z0-9]{8})"$/i;

/** The Targeting cell: a keyword as text; an ASIN target as its expression with a link to the product page (as the old app did). */
function TargetingName({ value }: { value: string }) {
  const { marketplace } = useMarketplace();
  if (!value) return <span className="text-muted-foreground">-</span>;
  const asin = ASIN_TARGET.exec(value)?.[1]?.toUpperCase();
  if (!asin) return <span className="text-foreground">{value}</span>;
  // An ASIN is an Amazon id: the product link shows on Amazon only.
  if (marketplace !== "amazon") return <span className="text-foreground">asin=&quot;{asin}&quot;</span>;
  return (
    <span className="inline-flex items-center gap-1 text-foreground">
      <span className="truncate" title={`asin="${asin}"`}>asin=&quot;{asin}&quot;</span>
      <a
        href={`https://www.amazon.com/dp/${asin}`}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Open ${asin}`}
        className="text-muted-foreground hover:text-foreground"
      >
        <ExternalLink className="h-3 w-3" />
      </a>
    </span>
  );
}

/* The mock rows carry no sales; they're shown as a flat 3.8 ROAS (as before). */
const ROAS = 3.8;
const ACOS = 26.3;

/**
 * Search terms are a report: nothing on a row is edited in place. Edit mode gives the same selection as every other
 * tab, and the bulk actions turn the ticked terms into keywords or negatives.
 */
export function SearchTermsTable({ rows = mockSearchTerms, ...props }: AdTableProps<SearchTerm>) {
  const { formatCurrency } = useCurrency();
  const t = searchTermsTotals;
  const cells: Record<string, AdCell<SearchTerm>> = {
    searchTerm: { cell: (s) => <span className="text-foreground">{s.searchTerm}</span> },
    targeting: { cell: (s) => <TargetingName value={s.targeting} /> },
    matchType: { cell: (s) => <Badge variant="outline" className={cn("text-xs uppercase", matchTypeColors[s.matchType])}>{s.matchType}</Badge> },
    adGroupName: { cell: (s) => <span className="text-foreground">{s.adGroupName}</span> },
    campaignName: {
      cell: (s) => {
        const ct = mockCampaigns.find((c) => c.name === s.campaignName)?.type;
        return (
          <div className="flex items-center gap-2">
            {ct && <CampaignTypeMark type={ct} />}
            <span className="text-foreground">{s.campaignName}</span>
          </div>
        );
      },
    },
    ...perfCells<SearchTerm>(
      formatCurrency,
      { impressions: t.impressions, clicks: t.clicks, ctr: t.ctr, adUnits: t.adUnits, cvr: t.cvr, cpc: t.cpc, adSpend: t.adSpend, adSales: t.adSpend * ROAS, roas: ROAS, acos: ACOS },
      (s) => ({ ...s, adSales: s.adSpend * ROAS, roas: ROAS, acos: ACOS }),
    ),
  };
  return (
    <AdEntityTable
      tab="search-terms"
      rows={rows}
      cells={cells}
      noun="search terms"
      searchText={(s) => `${s.searchTerm} ${s.productName} ${s.targeting}`}
      {...props}
    />
  );
}
