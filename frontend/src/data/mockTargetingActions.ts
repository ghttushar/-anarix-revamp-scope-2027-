import { TargetingAction } from "@/types/advertising";
import { catalogProducts } from "@/data/mockCatalog";

export const mockTargetingActions: TargetingAction[] = [
  {
    id: "ta-1",
    searchTerm: "premium wireless earbuds",
    termType: "branded",
    normalizedTerm: "wireless earbuds premium",
    sourceCampaignId: "1",
    sourceCampaignName: "Brand Awareness - Q1 2026",
    sourceAdGroupId: "ag-1",
    sourceAdGroupName: "Electronics - Top Sellers",
    targetCampaignId: undefined,
    targetAdGroupId: undefined,
    matchTypes: {
      broad: { selected: true, bid: 0.85 },
      exact: { selected: true, bid: 1.25 },
      phrase: { selected: false, bid: 0.95 },
    },
    archived: false,
    impressions: 4567,
    clicks: 62,
    ctr: 1.36,
    cpc: 0.87,
    adSpend: 53.94,
    adSales: 234.56,
    adUnits: 3,
    cvr: 4.84,
    roas: 4.35,
  },
  {
    id: "ta-2",
    searchTerm: "competitor brand xyz headphones",
    termType: "competitor",
    normalizedTerm: "competitor headphones xyz",
    sourceCampaignId: "5",
    sourceCampaignName: "Competitor Targeting",
    sourceAdGroupId: "ag-8",
    sourceAdGroupName: "Competitor Keywords",
    targetCampaignId: undefined,
    targetAdGroupId: undefined,
    matchTypes: {
      broad: { selected: false, bid: 1.50 },
      exact: { selected: true, bid: 2.15 },
      phrase: { selected: true, bid: 1.85 },
    },
    archived: false,
    impressions: 2345,
    clicks: 34,
    ctr: 1.45,
    cpc: 1.54,
    adSpend: 52.36,
    adSales: 112.45,
    adUnits: 1,
    cvr: 2.94,
    roas: 2.15,
  },
  {
    id: "ta-3",
    searchTerm: "best air fryer for family",
    termType: "generic",
    normalizedTerm: "air fryer family best",
    sourceCampaignId: "1",
    sourceCampaignName: "Brand Awareness - Q1 2026",
    sourceAdGroupId: "ag-2",
    sourceAdGroupName: "Kitchen Appliances",
    targetCampaignId: undefined,
    targetAdGroupId: undefined,
    matchTypes: {
      broad: { selected: true, bid: 0.65 },
      exact: { selected: false, bid: 0.95 },
      phrase: { selected: true, bid: 0.78 },
    },
    archived: false,
    impressions: 5678,
    clicks: 78,
    ctr: 1.37,
    cpc: 0.76,
    adSpend: 59.28,
    adSales: 267.89,
    adUnits: 4,
    cvr: 5.13,
    roas: 4.52,
  },
  {
    id: "ta-4",
    searchTerm: "organic matcha green tea",
    termType: "branded",
    normalizedTerm: "green tea matcha organic",
    sourceCampaignId: "4",
    sourceCampaignName: "Organic Products Launch",
    sourceAdGroupId: "ag-5",
    sourceAdGroupName: "Organic Products",
    targetCampaignId: undefined,
    targetAdGroupId: undefined,
    matchTypes: {
      broad: { selected: true, bid: 0.55 },
      exact: { selected: true, bid: 0.85 },
      phrase: { selected: false, bid: 0.68 },
    },
    archived: false,
    impressions: 1987,
    clicks: 31,
    ctr: 1.56,
    cpc: 0.54,
    adSpend: 16.74,
    adSales: 89.45,
    adUnits: 2,
    cvr: 6.45,
    roas: 5.34,
  },
  {
    id: "ta-5",
    searchTerm: "discount running shoes",
    termType: "generic",
    normalizedTerm: "running shoes discount",
    sourceCampaignId: "7",
    sourceCampaignName: "Clearance Items Push",
    sourceAdGroupId: "ag-4",
    sourceAdGroupName: "Clearance Items",
    targetCampaignId: undefined,
    targetAdGroupId: undefined,
    matchTypes: {
      broad: { selected: false, bid: 0.45 },
      exact: { selected: true, bid: 0.65 },
      phrase: { selected: true, bid: 0.55 },
    },
    archived: false,
    impressions: 3456,
    clicks: 60,
    ctr: 1.74,
    cpc: 0.52,
    adSpend: 31.20,
    adSales: 167.89,
    adUnits: 3,
    cvr: 5.00,
    roas: 5.38,
  },
  {
    id: "ta-6",
    searchTerm: "competitor brand abc wireless",
    termType: "competitor",
    normalizedTerm: "wireless competitor abc",
    sourceCampaignId: "5",
    sourceCampaignName: "Competitor Targeting",
    sourceAdGroupId: "ag-8",
    sourceAdGroupName: "Competitor Keywords",
    targetCampaignId: undefined,
    targetAdGroupId: undefined,
    matchTypes: {
      broad: { selected: true, bid: 1.35 },
      exact: { selected: true, bid: 1.95 },
      phrase: { selected: true, bid: 1.65 },
    },
    archived: true,
    impressions: 1890,
    clicks: 27,
    ctr: 1.43,
    cpc: 1.51,
    adSpend: 40.77,
    adSales: 87.34,
    adUnits: 1,
    cvr: 3.70,
    roas: 2.14,
  },
];

export const mockTargetCampaigns = [
  { id: "tc-1", name: "Manual Keywords - Electronics" },
  { id: "tc-2", name: "Manual Keywords - Kitchen" },
  { id: "tc-3", name: "Manual Keywords - Organic" },
  { id: "tc-4", name: "Manual Keywords - Clearance" },
  { id: "tc-5", name: "Brand Defense - Main" },
];

export const mockTargetAdGroups = [
  { id: "tag-1", name: "Exact Match - High Intent", campaignId: "tc-1" },
  { id: "tag-2", name: "Phrase Match - Discovery", campaignId: "tc-1" },
  { id: "tag-3", name: "Broad Match - Volume", campaignId: "tc-1" },
  { id: "tag-4", name: "Kitchen Exact", campaignId: "tc-2" },
  { id: "tag-5", name: "Kitchen Phrase", campaignId: "tc-2" },
  { id: "tag-6", name: "Organic Exact", campaignId: "tc-3" },
  { id: "tag-7", name: "Clearance All Match", campaignId: "tc-4" },
  { id: "tag-8", name: "Brand Defense Exact", campaignId: "tc-5" },
];


// ──────────── Synthetic expansion (Phase 3.3) ────────────
// Procedurally clones existing rows to reach 45 total records
// for realistic pagination demos. Generated at module load.
(() => {
  const base = mockTargetingActions.slice();
  const baseLen = base.length;
  if (baseLen === 0) return;
  let nextId = baseLen + 1;
  while (mockTargetingActions.length < 45) {
    const src = base[(mockTargetingActions.length - baseLen) % baseLen];
    const variance = 0.7 + ((mockTargetingActions.length * 37) % 60) / 100;
    const clone: any = { ...src };
    clone.id = "ta-" + nextId;
    if ((clone as any)["searchTerm"]) (clone as any)["searchTerm"] = (clone as any)["searchTerm"] + " #" + nextId;
    for (const k of Object.keys(clone)) {
      const v = (clone as any)[k];
      if (typeof v === "number" && k !== "id" && !k.toLowerCase().includes("date")) {
        (clone as any)[k] = Math.round(v * variance * 100) / 100;
      }
    }
    mockTargetingActions.push(clone);
    nextId++;
  }
})();

// ──────────── History & Archive (old design: keyword-history-table / keyword-archive-table) ────────────

/** Match types a logged action can carry: keywords, negatives, and product (ASIN) targets. */
export type TargetingLogMatchType =
  | "BROAD"
  | "PHRASE"
  | "EXACT"
  | "NEGATIVE_EXACT"
  | "NEGATIVE_PHRASE"
  | "ASIN_SAME_AS"
  | "ASIN_EXPANDED_FROM"
  | "NEGATIVE_ASIN_SAME_AS";

/** How each match type reads in the Match Type column (product targets read as the old design's EXACT / EXPANDED / NEGATIVE-EXACT). */
export const TARGETING_MATCH_LABEL: Record<TargetingLogMatchType, string> = {
  BROAD: "Broad",
  PHRASE: "Phrase",
  EXACT: "Exact",
  NEGATIVE_EXACT: "Negative Exact",
  NEGATIVE_PHRASE: "Negative Phrase",
  ASIN_SAME_AS: "Exact",
  ASIN_EXPANDED_FROM: "Expanded",
  NEGATIVE_ASIN_SAME_AS: "Negative Exact",
};

export const isProductMatch = (m: TargetingLogMatchType) =>
  m === "ASIN_SAME_AS" || m === "ASIN_EXPANDED_FROM" || m === "NEGATIVE_ASIN_SAME_AS";

/** A product target's facts, shown in the Keyword/Product cell. */
export interface TargetingLogProduct {
  itemId: string;
  title: string;
  image: string;
  brandName: string;
  price: number;
  ratings: number;
  reviews: number;
}

/** One row of the History table: Keyword/Product, Match Type, Campaign Name, AdGroup Name, Bid, User, Created At, Status. */
export interface TargetingHistoryEntry {
  id: string;
  keywordText: string;
  product?: TargetingLogProduct;
  matchType: TargetingLogMatchType;
  campaignName: string;
  adGroupName: string;
  bid: number | null;
  userName: string;
  createdAt: string;
  status: "Success" | "Failed" | "Pending";
  /** Why it failed; shown as the status tooltip. */
  reason?: string;
}

/** One row of the Archive table: Keyword/Product, Match Type, Campaign Name, AdGroup Name, Date Range, User, Created At, Unarchive. */
export interface TargetingArchiveEntry {
  id: string;
  /** The Targeting Actions row it was archived from, so unarchiving puts it back. */
  actionId?: string;
  searchTerm: string;
  product?: TargetingLogProduct;
  matchType: TargetingLogMatchType;
  campaignName: string;
  adGroupName: string;
  dateRange: string;
  userName: string;
  createdAt: string;
}

/** The date-range options the old filter bar offered, as the Archive's Date Range column shows them. */
export const TARGETING_DATE_RANGES = ["Last 3 days", "Last 7 days", "Last 14 days", "Last 30 days", "Last 60 days"];

export const TARGETING_CURRENT_USER = "Priya Nair";

const logProduct = (i: number, brandName: string): TargetingLogProduct => {
  const p = catalogProducts[i % catalogProducts.length];
  return {
    itemId: p.itemId,
    title: p.name,
    image: p.image,
    brandName,
    price: p.price,
    ratings: p.rating ?? 4.2,
    reviews: p.reviewCount ?? 120,
  };
};

/** Product Action rows: the product a search term led to (one per row, steady across renders). */
export const targetingActionProduct = (index: number, walmart = false): TargetingLogProduct => {
  // Only the hand-written catalog products (the synthetic clones carry "#n" names and scaled ratings/reviews).
  const base = catalogProducts.filter((p) => !/#\d+$/.test(p.name));
  const p = base[(index * 3 + 1) % base.length];
  const CH = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let seed = (index + 1) * 2654435761 >>> 0;
  let asin = "B0";
  for (let k = 0; k < 8; k++) { seed = (seed * 1103515245 + 12345) >>> 0; asin += CH[(seed >>> 16) % CH.length]; }
  return {
    itemId: walmart ? p.itemId : asin,
    title: p.name,
    image: p.image,
    brandName: "",
    price: p.price,
    ratings: Math.min(5, Math.round((p.rating ?? 4.2) * 10) / 10),
    reviews: Math.round(p.reviewCount ?? 120),
  };
};

const hoursAgo = (h: number) => new Date(Date.UTC(2026, 11, 14, 9, 30) - h * 3_600_000).toISOString();

export const mockTargetingHistory: TargetingHistoryEntry[] = [
  { id: "th-1", keywordText: "premium wireless earbuds", matchType: "EXACT", campaignName: "Manual Keywords - Electronics", adGroupName: "Exact Match - High Intent", bid: 1.25, userName: "Priya Nair", createdAt: hoursAgo(2), status: "Success" },
  { id: "th-2", keywordText: "premium wireless earbuds", matchType: "BROAD", campaignName: "Manual Keywords - Electronics", adGroupName: "Broad Match - Volume", bid: 0.85, userName: "Priya Nair", createdAt: hoursAgo(2), status: "Success" },
  { id: "th-3", keywordText: "best air fryer for family", matchType: "PHRASE", campaignName: "Manual Keywords - Kitchen", adGroupName: "Kitchen Phrase", bid: 0.78, userName: "Daniel Okafor", createdAt: hoursAgo(5), status: "Success" },
  { id: "th-4", keywordText: "cheap earbuds free", matchType: "NEGATIVE_EXACT", campaignName: "Brand Awareness - Q1 2026", adGroupName: "Electronics - Top Sellers", bid: null, userName: "Daniel Okafor", createdAt: hoursAgo(7), status: "Success" },
  { id: "th-5", keywordText: "", product: logProduct(1, "HomeLink"), matchType: "ASIN_SAME_AS", campaignName: "Manual Keywords - Electronics", adGroupName: "Phrase Match - Discovery", bid: 1.1, userName: "Priya Nair", createdAt: hoursAgo(9), status: "Success" },
  { id: "th-6", keywordText: "competitor brand xyz headphones", matchType: "EXACT", campaignName: "Brand Defense - Main", adGroupName: "Brand Defense Exact", bid: 2.15, userName: "Meera Iyer", createdAt: hoursAgo(20), status: "Failed", reason: "Bid is below the marketplace minimum for this ad group." },
  { id: "th-7", keywordText: "organic cotton sheets queen", matchType: "PHRASE", campaignName: "Manual Keywords - Organic", adGroupName: "Organic Exact", bid: 0.92, userName: "Meera Iyer", createdAt: hoursAgo(26), status: "Success" },
  { id: "th-8", keywordText: "", product: logProduct(3, "VoltCore"), matchType: "NEGATIVE_ASIN_SAME_AS", campaignName: "Competitor Targeting", adGroupName: "Competitor Keywords", bid: null, userName: "Daniel Okafor", createdAt: hoursAgo(30), status: "Success" },
  { id: "th-9", keywordText: "insulated water bottle 32 oz", matchType: "EXACT", campaignName: "Manual Keywords - Clearance", adGroupName: "Clearance All Match", bid: 0.64, userName: "Priya Nair", createdAt: hoursAgo(44), status: "Pending" },
  { id: "th-10", keywordText: "free shipping headphones", matchType: "NEGATIVE_PHRASE", campaignName: "Competitor Targeting", adGroupName: "Competitor Keywords", bid: null, userName: "Meera Iyer", createdAt: hoursAgo(52), status: "Success" },
  { id: "th-11", keywordText: "", product: logProduct(0, "SoundPeak"), matchType: "ASIN_EXPANDED_FROM", campaignName: "Manual Keywords - Electronics", adGroupName: "Broad Match - Volume", bid: 0.95, userName: "Priya Nair", createdAt: hoursAgo(70), status: "Failed", reason: "The product is no longer advertisable (listing suppressed)." },
  { id: "th-12", keywordText: "ergonomic bluetooth mouse", matchType: "BROAD", campaignName: "Manual Keywords - Electronics", adGroupName: "Broad Match - Volume", bid: 0.55, userName: "Daniel Okafor", createdAt: hoursAgo(96), status: "Success" },
  { id: "th-13", keywordText: "led desk lamp usb", matchType: "EXACT", campaignName: "Manual Keywords - Organic", adGroupName: "Organic Exact", bid: 0.72, userName: "Meera Iyer", createdAt: hoursAgo(120), status: "Success" },
  { id: "th-14", keywordText: "", product: logProduct(4, "AquaTrail"), matchType: "ASIN_SAME_AS", campaignName: "Manual Keywords - Kitchen", adGroupName: "Kitchen Exact", bid: 0.88, userName: "Priya Nair", createdAt: hoursAgo(150), status: "Success" },
];

/** Archive rows for the Targeting Actions rows the mock starts archived, one per ticked match type. */
export const mockTargetingArchive: TargetingArchiveEntry[] = [
  ...mockTargetingActions
    .filter((a) => a.archived)
    .flatMap((a, i) =>
      (["broad", "exact", "phrase"] as const)
        .filter((m) => a.matchTypes[m].selected)
        .map((m) => ({
          id: `tar-${a.id}-${m}`,
          actionId: a.id,
          searchTerm: a.searchTerm,
          matchType: m.toUpperCase() as TargetingLogMatchType,
          campaignName: a.sourceCampaignName,
          adGroupName: a.sourceAdGroupName,
          dateRange: TARGETING_DATE_RANGES[(i + 1) % TARGETING_DATE_RANGES.length],
          userName: i % 2 ? "Daniel Okafor" : "Meera Iyer",
          createdAt: hoursAgo(30 + i * 17),
        })),
    ),
  { id: "tar-p-1", searchTerm: "", product: logProduct(2, "DreamWeave"), matchType: "ASIN_SAME_AS", campaignName: "Manual Keywords - Organic", adGroupName: "Organic Exact", dateRange: "Last 30 days", userName: "Priya Nair", createdAt: hoursAgo(80) },
  { id: "tar-p-2", searchTerm: "", product: logProduct(5, "ClickWell"), matchType: "NEGATIVE_ASIN_SAME_AS", campaignName: "Competitor Targeting", adGroupName: "Competitor Keywords", dateRange: "Last 14 days", userName: "Daniel Okafor", createdAt: hoursAgo(110) },
];
