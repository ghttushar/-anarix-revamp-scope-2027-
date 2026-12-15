/** Catalog › Creative Lab: a research-first listing workflow (evidence → plan → generate → review → measure). */

export type OpportunityKind = "main-ctr" | "objection" | "coverage" | "spend-cvr";

export interface Opportunity {
  /** catalogProducts id: name, image, SKU and item id come from the catalog. */
  productId: string;
  category: string;
  kind: OpportunityKind;
  priority: "high" | "medium" | "low";
  adSpend: number;
  impressions: number;
  clicks: number;
  ctr: number; // %
  cvr: number; // %
  adSales: number;
  tacos: number; // %
  /** Contribution after ads (profit headroom). Negative = losing money after ads. */
  contribution: number;
  /** Listing completeness 0–100. A diagnostic, never a predicted lift. */
  listingScore: number;
  /** The one-line hypothesis this ASIN opens with. */
  hypothesis: string;
  /** What the listing should answer for the shopper. */
  shopperQuestion: string;
}

/** Where a fact came from: every claim in the plan carries at least one. */
export interface SourceTag {
  label: string;
  kind: "reviews" | "listing" | "catalog" | "ads" | "seller" | "competitor";
}

export interface ShopperTheme {
  id: string;
  title: string;
  detail: string;
  sources: SourceTag[];
  /** verified = backed by listing/catalog/review evidence; confirm = the seller must confirm before it can be shown. */
  status: "verified" | "confirm";
}

export interface SlotPlan {
  id: string;
  /** MAIN, then PT01…PT08. */
  slot: string;
  title: string;
  /** The shopper question this image answers. */
  question: string;
  direction: string;
  sources: SourceTag[];
}

export interface SellerFact {
  id: string;
  label: string;
  why: string;
  value?: string;
}

export type AssetState = "queued" | "rendering" | "ready" | "failed";
export type ApprovalState = "needs-review" | "approved" | "changes-requested";

export interface AssetVersion {
  v: number;
  note: string;
  at: string;
}

export interface GeneratedAsset {
  slotId: string;
  state: AssetState;
  approval: ApprovalState;
  risk: "low" | "medium";
  riskNote: string;
  versions: AssetVersion[];
  feedback?: string;
}

export interface MeasurePoint {
  day: string;
  ctr: number;
  cvr: number;
  sales: number;
  tacos: number;
  profit: number;
}

export type LabStep = "opportunity" | "plan" | "generate" | "review" | "measure";
