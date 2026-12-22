import { DELIVERY_LABEL, STATE_LABEL, splitStatus } from "@/components/status/StatusBadge";
import type { FilterGetters } from "@/lib/tableFilters";
import type { AdLevel } from "@/lib/adPickerItems";

/**
 * One source for every Campaign Manager table (Campaign Manager, Campaign → tabs, Ad group → tabs, Product ad):
 * the columns each level shows (order + names, which also feed the toolbar's Columns menu), what Filter and Sort
 * offer, and how a filter reads a row. Tables render from AD_COLUMNS; useAdTableToolbar builds the toolbar from it.
 */
export type AdTab = AdLevel;

export interface AdColumnMeta {
  id: string;
  label: string;
  align?: "left" | "right" | "center";
  /** The identity column (name / keyword…): always sticky, never pinned. */
  fixed?: boolean;
  /** Not offered in the toolbar's Sort menu nor on the header. */
  noSort?: boolean;
  /** Only shown in edit mode (the Active switch, like Campaigns). */
  editOnly?: boolean;
  /** Header width class. */
  width?: string;
}

const r = (id: string, label: string, extra: Partial<AdColumnMeta> = {}): AdColumnMeta => ({ id, label, align: "right", ...extra });
const l = (id: string, label: string, extra: Partial<AdColumnMeta> = {}): AdColumnMeta => ({ id, label, ...extra });

const ACTIVE = l("active", "Active", { editOnly: true, noSort: true, width: "w-16" });
const BID_AUTO = l("bidAuto", "Automation", { align: "center", noSort: true });
const PERF_SHORT = [r("impressions", "Impressions"), r("clicks", "Clicks"), r("ctr", "CTR"), r("adUnits", "Ad Units"), r("cvr", "CVR"), r("cpc", "CPC"), r("adSpend", "Ad Spend")];
const PERF = [...PERF_SHORT, r("adSales", "Ad Sales"), r("roas", "ROAS"), r("acos", "ACOS")];
const MODIFIER_PERF = [r("impressions", "Impressions"), r("clicks", "Clicks"), r("ctr", "CTR"), r("cpc", "CPC"), r("adSpend", "Ad Spend"), r("adSales", "Ad Sales"), r("roas", "ROAS"), r("acos", "ACOS")];

/** Every level's columns in order. Campaigns is drawn by CampaignTable; its list is here for the toolbar. */
export const AD_COLUMNS: Record<AdTab, AdColumnMeta[]> = {
  campaigns: [
    ACTIVE,
    l("name", "Campaign Name", { fixed: true }),
    l("startDate", "Start Date"), l("endDate", "End Date"), l("biddingStrategy", "Bidding Strategy"), BID_AUTO,
    r("dailyBudget", "Budget"), r("totalBudget", "Total Budget"), r("spend", "Spend"), r("sales", "Sales"), r("roas", "ROAS"),
    r("impressions", "Impressions"), r("clicks", "Clicks"), r("ctr", "CTR"), r("acos", "ACOS"),
  ],
  "ad-groups": [
    ACTIVE,
    l("name", "Ad Group", { fixed: true, width: "min-w-[200px]" }),
    l("campaignName", "Campaign", { width: "min-w-[200px]" }),
    BID_AUTO, r("minBid", "Min Bid"), r("maxBid", "Max Bid"), r("targetRoas", "Target ROAS"),
    ...PERF,
  ],
  "product-ads": [
    ACTIVE,
    l("productName", "Product Ad", { fixed: true, width: "min-w-[300px]" }),
    l("adGroupName", "Ad Group", { width: "min-w-[150px]" }),
    l("campaignName", "Campaign", { width: "min-w-[150px]" }),
    ...PERF,
  ],
  keywords: [
    ACTIVE,
    l("keyword", "Keyword", { fixed: true, width: "min-w-[200px]" }),
    l("matchType", "Match Type", { width: "w-24" }),
    l("adGroupName", "Ad Group", { width: "min-w-[150px]" }),
    l("campaignName", "Campaign", { width: "min-w-[180px]" }),
    BID_AUTO, r("minBid", "Min Bid"), r("maxBid", "Max Bid"), r("bid", "Bid"),
    ...PERF_SHORT,
  ],
  "product-targeting": [
    ACTIVE,
    l("targetLabel", "Target", { fixed: true, width: "min-w-[220px]" }),
    l("targetType", "Type", { width: "w-24" }),
    l("adGroupName", "Ad Group", { width: "min-w-[150px]" }),
    l("campaignName", "Campaign", { width: "min-w-[180px]" }),
    BID_AUTO, r("minBid", "Min Bid"), r("maxBid", "Max Bid"), r("targetBid", "Bid"),
    ...PERF,
  ],
  "search-terms": [
    l("searchTerm", "Search Term", { fixed: true, width: "min-w-[200px]" }),
    // The keyword or ASIN target the search term matched (the old app's "Targeting" column, right after Search Term).
    l("targeting", "Targeting", { width: "min-w-[180px]" }),
    l("matchType", "Match Type", { width: "w-24" }),
    l("adGroupName", "Ad Group", { width: "min-w-[150px]" }),
    l("campaignName", "Campaign", { width: "min-w-[180px]" }),
    ...PERF,
  ],
  "page-type": [l("pageType", "Page Type", { fixed: true, width: "min-w-[180px]" }), r("bidModifier", "Bid Modifier %", { width: "w-32" }), ...MODIFIER_PERF],
  platform: [l("platform", "Platform", { fixed: true, width: "min-w-[180px]" }), r("bidModifier", "Bid Modifier %", { width: "w-32" }), ...MODIFIER_PERF],
  "negative-targeting": [
    l("negativeTarget", "Negative Target", { fixed: true, width: "min-w-[220px]" }),
    l("matchType", "Match Type", { width: "w-36" }),
    l("adGroupName", "Ad Group", { width: "min-w-[160px]" }),
    l("addedBy", "Added By", { width: "min-w-[180px]" }),
    l("addedOn", "Added On", { width: "w-32" }),
  ],
  placements: [l("placement", "Placement", { fixed: true, width: "min-w-[220px]" }), r("bidModifier", "Bid Adjustment %", { width: "w-36" }), ...MODIFIER_PERF],
};

/** The toolbar's Columns menu for a level. */
export const COLUMN_DEFS: Record<AdTab, { id: string; label: string; locked?: boolean }[]> = Object.fromEntries(
  Object.entries(AD_COLUMNS).map(([tab, cols]) => [tab, cols.map(({ id, label, fixed, editOnly }) => ({ id, label, locked: fixed || editOnly }))]),
) as Record<AdTab, { id: string; label: string; locked?: boolean }[]>;

/** The toolbar's Sort menu for a level: every sortable column, in table order. */
export const SORTABLE_FIELDS: Record<AdTab, { id: string; label: string }[]> = Object.fromEntries(
  Object.entries(AD_COLUMNS).map(([tab, cols]) => [tab, cols.filter((c) => !c.noSort).map(({ id, label }) => ({ id, label }))]),
) as Record<AdTab, { id: string; label: string }[]>;

/** The toolbar's Filter fields per level. */
export const FILTER_FIELDS: Record<AdTab, string[]> = {
  campaigns: ["Campaign Status", "Delivery", "Campaign Name", "Campaign Type", "Daily Budget", "Spend", "ROAS", "ACOS", "Bidding Strategy"],
  "ad-groups": ["Status", "Delivery", "Ad Group Name", "Campaign Name", "Min Bid", "Max Bid", "Impressions", "Ad Spend", "ROAS", "ACOS"],
  "product-ads": ["Status", "Delivery", "Product Name", "SKU", "Ad Group", "Campaign", "Impressions", "Ad Spend"],
  keywords: ["Status", "Delivery", "Keyword", "Match Type", "Ad Group", "Campaign", "Bid", "Impressions", "Ad Spend"],
  "product-targeting": ["Status", "Delivery", "Target", "Type", "Ad Group", "Campaign", "Bid", "Impressions", "Ad Spend", "ROAS", "ACOS"],
  "search-terms": ["Search Term", "Targeting", "Match Type", "Ad Group", "Campaign", "Impressions", "Clicks", "Ad Spend"],
  "page-type": ["Page Type", "Bid Modifier", "Impressions", "Ad Spend", "ROAS", "ACOS"],
  platform: ["Platform", "Bid Modifier", "Impressions", "Ad Spend", "ROAS", "ACOS"],
  "negative-targeting": ["Negative Target", "Match Type", "Ad Group", "Added By"],
  placements: ["Placement", "Bid Adjustment", "Impressions", "Ad Spend", "ROAS", "ACOS"],
};

/** Status filters read the state (Live / Paused / Archived); Delivery reads the note (Scheduled / Out of budget / Ended). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const stateOf = (r: any) => STATE_LABEL[splitStatus(r.status ?? "live").state];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const deliveryOf = (r: any) => { const d = splitStatus(r.status ?? "live").delivery; return d ? DELIVERY_LABEL[d] : ""; };

/** How each filter field (FILTER_FIELDS) reads its value off a row, per level. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const FILTER_GETTERS: Record<AdTab, FilterGetters<any>> = {
  campaigns: {
    "Campaign Status": stateOf, Delivery: deliveryOf, "Campaign Name": (r) => r.name, "Campaign Type": (r) => r.type,
    "Daily Budget": (r) => r.dailyBudget, Spend: (r) => r.spend, ROAS: (r) => r.roas, ACOS: (r) => r.acos,
    "Bidding Strategy": (r) => r.biddingStrategy,
  },
  "ad-groups": {
    Status: stateOf, Delivery: deliveryOf, "Ad Group Name": (r) => r.name, "Campaign Name": (r) => r.campaignName,
    "Min Bid": (r) => r.minBid, "Max Bid": (r) => r.maxBid, Impressions: (r) => r.impressions,
    "Ad Spend": (r) => r.adSpend, ROAS: (r) => r.roas, ACOS: (r) => r.acos,
  },
  "product-ads": {
    Status: stateOf, Delivery: deliveryOf, "Product Name": (r) => r.productName, SKU: (r) => r.sku,
    "Ad Group": (r) => r.adGroupName, Campaign: (r) => r.campaignName, Impressions: (r) => r.impressions, "Ad Spend": (r) => r.adSpend,
  },
  keywords: {
    Status: stateOf, Delivery: deliveryOf, Keyword: (r) => r.keyword, "Match Type": (r) => r.matchType,
    "Ad Group": (r) => r.adGroupName, Campaign: (r) => r.campaignName, Bid: (r) => r.bid,
    Impressions: (r) => r.impressions, "Ad Spend": (r) => r.adSpend,
  },
  "product-targeting": {
    Status: stateOf, Delivery: deliveryOf, Target: (r) => `${r.targetValue} ${r.targetLabel ?? ""}`, Type: (r) => r.targetType,
    "Ad Group": (r) => r.adGroupName, Campaign: (r) => r.campaignName, Bid: (r) => r.targetBid,
    Impressions: (r) => r.impressions, "Ad Spend": (r) => r.adSpend, ROAS: (r) => r.roas, ACOS: (r) => r.acos,
  },
  "search-terms": {
    "Search Term": (r) => r.searchTerm, Targeting: (r) => r.targeting, "Match Type": (r) => r.matchType,
    "Ad Group": (r) => r.adGroupName, Campaign: (r) => r.campaignName, Impressions: (r) => r.impressions,
    Clicks: (r) => r.clicks, "Ad Spend": (r) => r.adSpend,
  },
  "page-type": {
    "Page Type": (r) => r.pageType, "Bid Modifier": (r) => r.bidModifier, Impressions: (r) => r.impressions,
    "Ad Spend": (r) => r.adSpend, ROAS: (r) => r.roas, ACOS: (r) => r.acos,
  },
  platform: {
    Platform: (r) => r.platform, "Bid Modifier": (r) => r.bidModifier, Impressions: (r) => r.impressions,
    "Ad Spend": (r) => r.adSpend, ROAS: (r) => r.roas, ACOS: (r) => r.acos,
  },
  "negative-targeting": {
    "Negative Target": (r) => r.negativeTarget, "Match Type": (r) => r.matchType, "Ad Group": (r) => r.adGroupName, "Added By": (r) => r.addedBy,
  },
  placements: {
    Placement: (r) => r.placement, "Bid Adjustment": (r) => r.bidModifier, Impressions: (r) => r.impressions,
    "Ad Spend": (r) => r.adSpend, ROAS: (r) => r.roas, ACOS: (r) => r.acos,
  },
};

/** What one row of a level is called, singular and plural ("1 keyword", "3 keywords"). */
export const AD_TAB_NOUN: Record<AdTab, [string, string]> = {
  campaigns: ["campaign", "campaigns"],
  "ad-groups": ["ad group", "ad groups"],
  "product-ads": ["product ad", "product ads"],
  keywords: ["keyword", "keywords"],
  "product-targeting": ["product target", "product targets"],
  "search-terms": ["search term", "search terms"],
  "page-type": ["page type", "page types"],
  platform: ["platform", "platforms"],
  "negative-targeting": ["negative target", "negative targets"],
  placements: ["placement", "placements"],
};

export const nounFor = (tab: AdTab, n: number) => `${n} ${AD_TAB_NOUN[tab][n === 1 ? 0 : 1]}`;

/** Whether a status reads as switched on (the edit-mode Active switch). */
export const isActiveStatus = (status: string) => status !== "paused" && status !== "archived" && status !== "completed";
/** Ended rows can't be switched back on. */
export const isLockedStatus = (status: string) => status === "archived" || status === "completed";
