/**
 * Campaign › Negative Targeting and Placement Percentage sample rows. Negatives sit on an ad group (the old app's
 * "Negative Targeting (Ad Group)"); placements carry the campaign's bid adjustment per placement.
 */
export interface NegativeTarget {
  id: string;
  negativeTarget: string;
  matchType: "Negative Exact" | "Negative Phrase" | "Negative ASIN";
  adGroupName: string;
  campaignName: string;
  addedOn: string;
  addedBy: string;
}

export interface PlacementRow {
  id: string;
  placement: string;
  bidModifier: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  adSpend: number;
  adSales: number;
  roas: number;
  acos: number;
}

const NEG: [string, NegativeTarget["matchType"], string, string][] = [
  ["free", "Negative Phrase", "Manual", "2026-11-02"],
  ["cheap water bottle", "Negative Exact", "Automation · Search Term Harvester", "2026-11-09"],
  ["used", "Negative Phrase", "Manual", "2026-11-12"],
  ['asin="B07XJ8C8F5"', "Negative ASIN", "Ann", "2026-11-18"],
  ["glass bottle", "Negative Exact", "Automation · Search Term Harvester", "2026-11-21"],
  ["kids cup", "Negative Exact", "Manual", "2026-11-27"],
  ['asin="B08L5NP6NG"', "Negative ASIN", "Automation · Low ROAS Pauser", "2026-12-03"],
  ["replacement lid", "Negative Phrase", "Ann", "2026-12-08"],
];
const GROUPS = ["Bottles · Exact", "Bottles · Broad"];

export const negativeTargetsFor = (campaignName: string): NegativeTarget[] =>
  NEG.map(([t, m, by, on], i) => ({ id: `neg-${i + 1}`, negativeTarget: t, matchType: m, adGroupName: GROUPS[i % 2], campaignName, addedOn: on, addedBy: by }));

const perf = (impressions: number, clicks: number, adSpend: number, adSales: number) => ({
  impressions, clicks, adSpend, adSales,
  ctr: +(clicks / impressions * 100).toFixed(2),
  cpc: +(adSpend / clicks).toFixed(2),
  roas: +(adSales / adSpend).toFixed(2),
  acos: +(adSpend / adSales * 100).toFixed(2),
});

export const mockPlacements: PlacementRow[] = [
  { id: "pl-top", placement: "Top of search (first page)", bidModifier: 50, ...perf(184520, 3921, 3412.6, 16890.4) },
  { id: "pl-rest", placement: "Rest of search", bidModifier: 0, ...perf(296110, 2874, 2190.35, 7420.9) },
  { id: "pl-product", placement: "Product pages", bidModifier: 20, ...perf(142870, 1630, 1288.1, 4511.75) },
  { id: "pl-home", placement: "Off Amazon / home page", bidModifier: 0, ...perf(38900, 212, 164.2, 402.6) },
];

const sum = (k: "impressions" | "clicks" | "adSpend" | "adSales") => mockPlacements.reduce((n, r) => n + r[k], 0);
export const placementsTotals = { ...perf(sum("impressions"), sum("clicks"), sum("adSpend"), sum("adSales")) };
