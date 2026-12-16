import { catalogProducts } from "@/data/mockCatalog";
import { addDays, TODAY } from "@/lib/cogs";
import type { CogsData, CogsEvent, CogsSku, CostParts } from "@/types/cogs";

/*
  Mock COGS for the eight catalog products. The brief's samples sit on two of them:
  - TECH-MOUSE-006 on Period: $9 + $1 freight = $10 from Sep 1, raised to $12 from Oct 1.
  - OUTDOOR-BOTTLE-005 on FIFO: E2E-WM-A (100 units at $5.75, Jun 1) and PO-1042 (20 at $6.50, Nov 1). It sells slowly,
    so E2E-WM-A still has stock and "Sells next". SMARTHOME-HUB-002 sells past its batches (oversold).
  Also: a SKU with no cost at all (HOME-LAMP-007), one on the catalog cost only (TECH-POWER-004), and an unmatched return.
*/

/** HOME-LAMP-007 has never had a cost entered. */
const NO_CATALOG_COST = new Set(["HOME-LAMP-007"]);
/** The Catalog page's single cost for the brief's Period sample. */
const CATALOG_COST_OVERRIDE: Record<string, number> = { "TECH-MOUSE-006": 6.25 };

// The catalog pads itself to 45 rows by cloning its 8 products (same SKU); give each clone its own SKU here.
const seen = new Set<string>();
const uniqueSku = (p: (typeof catalogProducts)[number]) => {
  const sku = seen.has(p.sku) ? `${p.sku}-${p.id.replace(/\D/g, "")}` : p.sku;
  seen.add(sku);
  return sku;
};

export const cogsSkus: CogsSku[] = catalogProducts.map((p) => ({
  sku: uniqueSku(p),
  productId: p.id,
  name: p.name,
  image: p.image,
  itemId: p.itemId,
  catalogCost: NO_CATALOG_COST.has(p.sku) ? null : CATALOG_COST_OVERRIDE[p.sku] ?? p.cogs,
}));

const parts = (product: number, extra: Partial<CostParts> = {}): CostParts => ({ product, freight: 0, duties: 0, prep: 0, other: 0, ...extra });

export const COGS_SEED: CogsData = {
  settings: {
    "SMARTHOME-HUB-002": { sku: "SMARTHOME-HUB-002", method: "FIFO", oversold: "LAST_BATCH" },
    "OUTDOOR-BOTTLE-005": { sku: "OUTDOOR-BOTTLE-005", method: "FIFO", oversold: "LAST_BATCH" },
    "FITNESS-MAT-008": { sku: "FITNESS-MAT-008", method: "FIFO", oversold: "LAST_BATCH" },
  },
  periods: [
    { id: "per-1", sku: "AUDIO-EARBUD-001", from: "2026-08-01", ...parts(22, { freight: 1.5, duties: 1 }) },
    { id: "per-2", sku: "AUDIO-EARBUD-001", from: "2026-11-01", ...parts(24, { freight: 1.6, duties: 1.2, prep: 0.4 }) },
    { id: "per-3", sku: "HOME-BEDSHEET-003", from: "2026-10-15", ...parts(25.5, { freight: 2.1, prep: 0.9 }) },
    { id: "per-4", sku: "TECH-MOUSE-006", from: "2026-09-01", ...parts(9, { freight: 1 }) },
    { id: "per-5", sku: "TECH-MOUSE-006", from: "2026-10-01", ...parts(11, { freight: 1 }) },
  ],
  batches: [
    { id: "bat-1", sku: "SMARTHOME-HUB-002", ref: "HUB-PO-311", received: "2026-06-10", qty: 140, ...parts(46, { freight: 3.2, duties: 2.4 }) },
    { id: "bat-2", sku: "SMARTHOME-HUB-002", ref: "HUB-PO-388", received: "2026-10-20", qty: 50, ...parts(47.5, { freight: 3.1, duties: 2.4 }) },
    { id: "bat-3", sku: "OUTDOOR-BOTTLE-005", ref: "E2E-WM-A", received: "2026-06-01", qty: 100, ...parts(5, { freight: 0.5, prep: 0.25 }) },
    { id: "bat-4", sku: "OUTDOOR-BOTTLE-005", ref: "PO-1042", received: "2026-11-01", qty: 20, ...parts(6.5) },
    { id: "bat-5", sku: "FITNESS-MAT-008", ref: "MAT-0601", received: "2026-06-01", qty: 300, ...parts(10.4, { freight: 1.1, prep: 0.5 }) },
  ],
};

// More FIFO stock for Inventory value: ten of the catalog's cloned products, 2–4 shipments each, sized so most still
// have units on hand. Two are big-ticket (5-digit unit costs) so the cost chips are tried at their widest.
(() => {
  const clones = cogsSkus.slice(8, 18);
  const PO = ["PO", "SHP", "INB", "WM-PO"];
  clones.forEach((c, i) => {
    COGS_SEED.settings[c.sku] = { sku: c.sku, method: "FIFO", oversold: "LAST_BATCH" };
    const base = i === 3 ? 12450 : i === 7 ? 18990.5 : (c.catalogCost ?? 10) * 0.9;
    const n = 2 + (i % 3);
    for (let k = 0; k < n; k++) {
      const received = addDays("2026-06-05", k * 48 + i * 3);
      COGS_SEED.batches.push({
        id: `bat-x${i}-${k}`,
        sku: c.sku,
        ref: `${PO[(i + k) % PO.length]}-${2100 + i * 10 + k}`,
        received,
        qty: 120 + ((i * 37 + k * 53) % 160),
        ...parts(Math.round(base * (1 + k * 0.04) * 100) / 100, { freight: Math.round(base * 0.06 * 100) / 100, prep: k % 2 ? 0.35 : 0 }),
      });
    }
  });
})();

/** Average units a day, per SKU. */
const RATE: Record<string, number> = {
  "AUDIO-EARBUD-001": 1.6, "SMARTHOME-HUB-002": 1.4, "HOME-BEDSHEET-003": 0.9, "TECH-POWER-004": 1.2,
  "OUTDOOR-BOTTLE-005": 0.75, "TECH-MOUSE-006": 1.1, "HOME-LAMP-007": 0.5, "FITNESS-MAT-008": 1.0,
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/** Sales and returns from Jun 1 to today. Some days have none (Daily COGS shows them as 0). */
export const cogsEvents: CogsEvent[] = (() => {
  const out: CogsEvent[] = [];
  let order = 4100;
  // The brief's order: a sale of 1 from E2E-WM-A, then a damaged return. Plus a return with no sale before it.
  out.push({ id: "ev-brief-sale", sku: "OUTDOOR-BOTTLE-005", orderId: "WMT-ORD-78234500", date: "2026-06-03", type: "SALE", units: 1 });
  out.push({ id: "ev-brief-ret", sku: "OUTDOOR-BOTTLE-005", orderId: "WMT-ORD-78234500", date: "2026-06-12", type: "RETURN_UNSELLABLE", units: 1 });
  out.push({ id: "ev-unmatched", sku: "FITNESS-MAT-008", orderId: "WMT-ORD-77990012", date: "2026-06-01", type: "RETURN_SELLABLE", units: 1 });
  for (const s of cogsSkus) {
    const r = rng(hash(s.sku));
    for (let d = "2026-06-01"; d <= TODAY; d = addDays(d, 1)) {
      const roll = r();
      if (roll < (s.sku === "OUTDOOR-BOTTLE-005" ? 0.62 : 0.28)) continue; // a quiet day (the bottle sells slowly: E2E-WM-A still has stock)
      const units = Math.max(1, Math.round((RATE[s.sku] ?? RATE[s.sku.replace(/-\d+$/, "")] ?? 0.8) * (0.4 + r() * 1.4)));
      const orderId = `WMT-ORD-${78300000 + order++}`;
      out.push({ id: `ev-${s.sku}-${d}`, sku: s.sku, orderId, date: d, type: "SALE", units });
      if (r() < 0.05) out.push({ id: `ev-${s.sku}-${d}-r`, sku: s.sku, orderId, date: addDays(d, 6) > TODAY ? TODAY : addDays(d, 6), type: r() < 0.5 ? "RETURN_SELLABLE" : "RETURN_UNSELLABLE", units: 1 });
    }
  }
  return out;
})();

/** The country being edited on Amazon (costs are kept per country). */
export const AMAZON_COUNTRIES = ["US", "CA", "MX"] as const;

/** A catalog product's SKU on the COGS page (clones get their own). */
export const cogsSkuOfProduct = (productId: string) => cogsSkus.find((s) => s.productId === productId)?.sku;
