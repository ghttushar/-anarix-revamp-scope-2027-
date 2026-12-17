import type { PickerItem } from "@/components/bars/MultiSearchPicker";
import type { Campaign } from "@/types/campaign";
import { mockAdGroups } from "@/data/mockAdGroups";
import { mockProductAds } from "@/data/mockProductAds";
import { mockKeywords } from "@/data/mockKeywords";
import { mockProductTargets } from "@/data/mockProductTargeting";
import { mockSearchTerms } from "@/data/mockSearchTerms";
import { mockPageTypes, mockPlatforms } from "@/data/mockPageTypePlatform";
import { mockPlacements, negativeTargetsFor } from "@/data/mockCampaignExtras";

/** The advertising levels the page-bar picker can search. */
export type AdLevel = "campaigns" | "ad-groups" | "product-ads" | "keywords" | "product-targeting" | "search-terms" | "page-type" | "platform" | "negative-targeting" | "placements";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What the page-bar multi-select offers on each level, built from the same rows the level's table shows. */
export function adPickerItems(level: AdLevel, campaigns: Campaign[] = []): PickerItem[] {
  switch (level) {
    case "campaigns":
      return campaigns.map((c) => ({ id: c.id, name: c.name, meta: [{ value: cap(String(c.type)) }, { value: cap(String(c.status)) }] }));
    case "ad-groups":
      return mockAdGroups.map((g) => ({ id: g.id, name: g.name, meta: [{ label: "Campaign", value: g.campaignName }], keywords: g.id }));
    case "product-ads":
      return mockProductAds.map((a) => ({
        id: a.id,
        name: a.productName,
        image: a.productImage,
        meta: [{ label: "Item ID", value: a.itemId }, { label: "SKU", value: a.sku }],
        keywords: a.adGroupName,
      }));
    case "keywords":
      return mockKeywords.map((k) => ({ id: k.id, name: k.keyword, meta: [{ value: cap(k.matchType) }, { label: "Ad group", value: k.adGroupName }], keywords: k.campaignName }));
    case "product-targeting":
      return mockProductTargets.map((t) => ({ id: t.id, name: t.targetLabel, meta: [{ label: t.targetType.toUpperCase(), value: t.targetValue }, { label: "Ad group", value: t.adGroupName }], keywords: t.campaignName }));
    case "search-terms":
      return mockSearchTerms.map((s) => ({ id: s.id, name: s.searchTerm, meta: [{ label: "Targeting", value: s.targeting }, { value: cap(s.matchType) }], keywords: `${s.productName} ${s.campaignName}` }));
    case "page-type":
      return mockPageTypes.map((p) => ({ id: p.id, name: p.pageType }));
    case "platform":
      return mockPlatforms.map((p) => ({ id: p.id, name: p.platform }));
    case "negative-targeting":
      return negativeTargetsFor("").map((n) => ({ id: n.id, name: n.negativeTarget, meta: [{ value: n.matchType }, { label: "Ad group", value: n.adGroupName }] }));
    case "placements":
      return mockPlacements.map((p) => ({ id: p.id, name: p.placement }));
  }
}

/** Plural noun per level, for "Search campaigns…" and "Select all (12 campaigns)". */
export const AD_LEVEL_NOUN: Record<AdLevel, string> = {
  campaigns: "campaigns",
  "ad-groups": "ad groups",
  "product-ads": "product ads",
  keywords: "keywords",
  "product-targeting": "product targets",
  "search-terms": "search terms",
  "page-type": "page types",
  platform: "platforms",
  "negative-targeting": "negative targets",
  placements: "placements",
};

/** A row passes when nothing is kept, or it is one of the kept ones. */
export const isPicked = (picked: string[] | undefined, id: string) => !picked || picked.length === 0 || picked.includes(id);
