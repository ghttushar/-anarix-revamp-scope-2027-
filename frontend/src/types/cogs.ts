/** Catalog › COGS: per-SKU cost by dated period or by FIFO batch (see the COGS period and FIFO design brief). */

export type CogsMethod = "PERIOD" | "FIFO";
export type OversoldPolicy = "LAST_BATCH" | "ZERO" | "FIXED";
export type CogsEventType = "SALE" | "RETURN_SELLABLE" | "RETURN_UNSELLABLE";
export type CogsFlag = "NO_COST" | "OVERSOLD" | "UNMATCHED_RETURN";
export type CogsClass = "COGS" | "SHRINKAGE";

/** Per-unit cost parts. The unit cost is their sum, worked out by the server (and `unitCost` here). */
export interface CostParts {
  product: number;
  freight: number;
  duties: number;
  prep: number;
  other: number;
  otherLabel?: string;
}

/** A unit cost from a start date until the next period starts (no end date). */
export interface CostPeriod extends CostParts {
  id: string;
  sku: string;
  /** yyyy-mm-dd. One period per SKU per start date. */
  from: string;
}

/** One received shipment. Units sell oldest batch first. */
export interface CostBatch extends CostParts {
  id: string;
  sku: string;
  /** PO or shipment number, unique per SKU, up to 100 characters. */
  ref: string;
  /** yyyy-mm-dd */
  received: string;
  qty: number;
}

export interface SkuSettings {
  sku: string;
  method: CogsMethod;
  oversold: OversoldPolicy;
  fixedCost?: number;
  /** Amazon only: the setting applies in every country the seller sells in. */
  allCountries?: boolean;
}

/** A sale or a return, as imported from the marketplace. */
export interface CogsEvent {
  id: string;
  sku: string;
  orderId: string;
  /** yyyy-mm-dd, Pacific time. */
  date: string;
  type: CogsEventType;
  units: number;
}

/** A SKU on the COGS page: the catalog product plus its legacy single cost. */
export interface CogsSku {
  sku: string;
  productId: string;
  name: string;
  image: string;
  itemId: string;
  /** The single cost from the Catalog page: the base before the first dated period. Null when never entered. */
  catalogCost: number | null;
}

/** Everything the seller has entered, the part a save changes. */
export interface CogsData {
  settings: Record<string, SkuSettings>;
  periods: CostPeriod[];
  batches: CostBatch[];
}

/** One priced line: how much of an event counts as cost of goods or as shrinkage, and where the cost came from. */
export interface PricedLine {
  id: string;
  event: CogsEvent;
  method: CogsMethod;
  /** Signed: a return credits units back (negative). */
  units: number;
  unitCost: number;
  amount: number;
  cls: CogsClass;
  flag?: CogsFlag;
  /** "Batch PO-1042", "Period from Sep 1, 2026", "Catalog cost", "Oversold policy". */
  source: string;
}

/** A SKU's costs worked out across its history. */
export interface SkuPricing {
  lines: PricedLine[];
  /** FIFO: units still on hand per batch id. */
  left: Record<string, number>;
  /** FIFO: the batch the next sale takes from. */
  nextBatchId: string | null;
  oversoldUnits: number;
  soldUnits: number;
  flags: Partial<Record<CogsFlag, number>>;
  /** The cost the next unit sold would carry today. Null = no cost (COGS 0). */
  currentCost: number | null;
}
