import type {
  CogsData, CogsEvent, CogsEventType, CogsFlag, CogsClass, CogsMethod, CogsSku, CostBatch, CostParts, CostPeriod,
  OversoldPolicy, PricedLine, SkuPricing, SkuSettings,
} from "@/types/cogs";

/*
  Catalog › COGS logic, a stand-in for the backend's recalculation (mock data only):
  - Period: a sale costs the period in force on its date; before the first period, the catalog cost; else 0 (No cost).
  - FIFO: sales use the oldest batch first; units beyond every batch are oversold and priced by the oversold policy.
  - Returns credit the cost back; a damaged return also books the same cost as shrinkage.
*/

export const TODAY = "2026-12-14";

export const FLAG_LABEL: Record<CogsFlag, string> = {
  NO_COST: "No cost entered",
  OVERSOLD: "Sold beyond batches",
  UNMATCHED_RETURN: "Return without a sale",
};
export const FLAG_TIP: Record<CogsFlag, string> = {
  NO_COST: "No cost exists for that date, so COGS is 0.",
  OVERSOLD: "FIFO sold more units than the batches entered; priced by the oversold policy.",
  UNMATCHED_RETURN: "A return we can't tie to a sale.",
};
export const EVENT_LABEL: Record<CogsEventType, string> = {
  SALE: "Sale",
  RETURN_SELLABLE: "Return to stock",
  RETURN_UNSELLABLE: "Damaged return",
};
export const CLASS_LABEL: Record<CogsClass, string> = { COGS: "Cost of goods", SHRINKAGE: "Shrinkage" };
export const METHOD_LABEL: Record<CogsMethod, string> = { PERIOD: "Period", FIFO: "FIFO" };
export const POLICY_LABEL: Record<OversoldPolicy, string> = { LAST_BATCH: "Last batch cost", ZERO: "Zero", FIXED: "Fixed cost" };

export const COST_PART_FIELDS: { key: keyof Omit<CostParts, "otherLabel">; label: string; required?: boolean }[] = [
  { key: "product", label: "Product cost", required: true },
  { key: "freight", label: "Freight" },
  { key: "duties", label: "Duties and tariffs" },
  { key: "prep", label: "Prep and packaging" },
  { key: "other", label: "Other" },
];

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
export const unitCost = (p: CostParts) => round6((p.product || 0) + (p.freight || 0) + (p.duties || 0) + (p.prep || 0) + (p.other || 0));

export const DEFAULT_SETTINGS = (sku: string): SkuSettings => ({ sku, method: "PERIOD", oversold: "LAST_BATCH" });
export const settingsOf = (data: CogsData, sku: string) => data.settings[sku] ?? DEFAULT_SETTINGS(sku);

export const periodsOf = (data: CogsData, sku: string) => data.periods.filter((p) => p.sku === sku).sort((a, b) => a.from.localeCompare(b.from));
export const batchesOf = (data: CogsData, sku: string) =>
  data.batches.filter((b) => b.sku === sku).sort((a, b) => a.received.localeCompare(b.received) || a.ref.localeCompare(b.ref));

/** The period in force on a date (latest start on or before it). */
export function periodOn(periods: CostPeriod[], date: string): CostPeriod | null {
  let hit: CostPeriod | null = null;
  for (const p of periods) if (p.from <= date) hit = p;
  return hit;
}

/** "Sep 1, 2026" from yyyy-mm-dd, without timezone drift. */
export function fmtDate(iso: string, withYear = true) {
  const [y, m, d] = iso.split("-").map(Number);
  const s = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC", ...(withYear ? { year: "numeric" } : {}) });
  return s;
}
export const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Up to 6 decimals, never negative. Returns an error phrased as the fix, or null. */
export function moneyError(raw: string, required = false): string | null {
  if (raw.trim() === "") return required ? "Enter the cost per unit" : null;
  if (!/^\d*(\.\d{0,6})?$/.test(raw.trim())) return Number(raw) < 0 ? "Costs can't be below 0" : "Use a number with up to 6 decimals";
  return null;
}

let lineSeq = 0;
const line = (event: CogsEvent, method: CogsMethod, units: number, cost: number, cls: CogsClass, source: string, flag?: CogsFlag): PricedLine => ({
  id: `${event.id}-${cls}-${++lineSeq}`, event, method, units, unitCost: cost, amount: round6(units * cost), cls, source, flag,
});

/** Lines for one return at a cost: a COGS credit, plus shrinkage when the unit is damaged. */
function returnLines(ev: CogsEvent, method: CogsMethod, cost: number, source: string, flag?: CogsFlag) {
  const out = [line(ev, method, -ev.units, cost, "COGS", source, flag)];
  if (ev.type === "RETURN_UNSELLABLE") out.push(line(ev, method, ev.units, cost, "SHRINKAGE", source, flag));
  return out;
}

/** Work out one SKU's costs across its history, under its current method. */
export function priceSku(sku: CogsSku, data: CogsData, events: CogsEvent[]): SkuPricing {
  const s = settingsOf(data, sku.sku);
  const evs = events.filter((e) => e.sku === sku.sku).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const lines: PricedLine[] = [];
  const flags: SkuPricing["flags"] = {};
  const bump = (f?: CogsFlag) => { if (f) flags[f] = (flags[f] ?? 0) + 1; };
  let soldUnits = 0;

  if (s.method === "PERIOD") {
    const periods = periodsOf(data, sku.sku);
    const costAt = (date: string): { cost: number; source: string; flag?: CogsFlag } => {
      const p = periodOn(periods, date);
      if (p) return { cost: unitCost(p), source: `Period from ${fmtDate(p.from)}` };
      if (sku.catalogCost != null) return { cost: sku.catalogCost, source: "Catalog cost" };
      return { cost: 0, source: "No cost", flag: "NO_COST" };
    };
    let sold = 0;
    for (const ev of evs) {
      const c = costAt(ev.date);
      if (ev.type === "SALE") { sold += ev.units; soldUnits += ev.units; lines.push(line(ev, "PERIOD", ev.units, c.cost, "COGS", c.source, c.flag)); bump(c.flag); continue; }
      const unmatched = sold <= 0;
      const flag = c.flag ?? (unmatched ? "UNMATCHED_RETURN" : undefined);
      if (!unmatched) sold -= ev.units;
      lines.push(...returnLines(ev, "PERIOD", c.cost, c.source, flag));
      bump(flag);
    }
    const now = costAt(TODAY);
    return { lines, left: {}, nextBatchId: null, oversoldUnits: 0, soldUnits, flags, currentCost: now.flag ? null : now.cost };
  }

  // FIFO
  const batches = batchesOf(data, sku.sku);
  const left: Record<string, number> = Object.fromEntries(batches.map((b) => [b.id, b.qty]));
  const last = batches[batches.length - 1];
  const policyCost = () => (s.oversold === "FIXED" ? s.fixedCost ?? 0 : s.oversold === "ZERO" || !last ? 0 : unitCost(last));
  // What each sold unit cost, newest last, so a return can put it back where it came from.
  const consumed: { batch: CostBatch | null; cost: number }[] = [];
  let oversoldUnits = 0;
  for (const ev of evs) {
    if (ev.type === "SALE") {
      soldUnits += ev.units;
      let need = ev.units;
      for (const b of batches) {
        if (need <= 0) break;
        const take = Math.min(left[b.id], need);
        if (take <= 0) continue;
        left[b.id] -= take; need -= take;
        const c = unitCost(b);
        lines.push(line(ev, "FIFO", take, c, "COGS", `Batch ${b.ref}`));
        for (let i = 0; i < take; i++) consumed.push({ batch: b, cost: c });
      }
      if (need > 0) {
        const c = policyCost();
        oversoldUnits += need;
        lines.push(line(ev, "FIFO", need, c, "COGS", "Oversold policy", "OVERSOLD"));
        bump("OVERSOLD");
        for (let i = 0; i < need; i++) consumed.push({ batch: null, cost: c });
      }
      continue;
    }
    // A return takes back the last units sold.
    let n = ev.units;
    const back: { batch: CostBatch | null; cost: number }[] = [];
    while (n > 0 && consumed.length) { back.push(consumed.pop()!); n--; }
    if (back.length === 0) {
      lines.push(...returnLines(ev, "FIFO", policyCost(), "Oversold policy", "UNMATCHED_RETURN"));
      bump("UNMATCHED_RETURN");
      continue;
    }
    const unit = back[0];
    if (ev.type === "RETURN_SELLABLE") for (const u of back) if (u.batch) left[u.batch.id] += 1;
    lines.push(...returnLines(ev, "FIFO", unit.cost, unit.batch ? `Batch ${unit.batch.ref}` : "Oversold policy"));
  }
  const next = batches.find((b) => left[b.id] > 0) ?? null;
  return {
    lines, left, nextBatchId: next?.id ?? null, oversoldUnits, soldUnits, flags,
    currentCost: next ? unitCost(next) : batches.length ? policyCost() : s.oversold === "FIXED" ? s.fixedCost ?? 0 : null,
  };
}

export const flagsOf = (p: SkuPricing) => (Object.keys(p.flags) as CogsFlag[]).filter((f) => (p.flags[f] ?? 0) > 0);

/** Needs attention rows: one per SKU, flag and event type within the range. */
export interface AttentionRow { key: string; sku: string; flag: CogsFlag; type: CogsEventType; events: number; units: number; amount: number; lastSeen: string }
export function needsAttention(pricing: Record<string, SkuPricing>, from: string, to: string): AttentionRow[] {
  const rows = new Map<string, AttentionRow>();
  for (const [sku, p] of Object.entries(pricing)) {
    const seen = new Set<string>();
    for (const l of p.lines) {
      if (!l.flag || l.event.date < from || l.event.date > to) continue;
      const key = `${sku}|${l.flag}|${l.event.type}`;
      const r = rows.get(key) ?? { key, sku, flag: l.flag, type: l.event.type, events: 0, units: 0, amount: 0, lastSeen: l.event.date };
      if (!seen.has(`${key}|${l.event.id}`)) { r.events += 1; seen.add(`${key}|${l.event.id}`); if (l.cls === "COGS") r.units += Math.abs(l.units); }
      r.amount = round6(r.amount + (l.cls === "COGS" ? l.amount : 0));
      if (l.event.date > r.lastSeen) r.lastSeen = l.event.date;
      rows.set(key, r);
    }
  }
  return [...rows.values()].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
}

/** Daily COGS for every day in the range: days without events are 0 (never joined across in a chart). */
export interface DailyRow { date: string; cogs: number; returns: number; shrinkage: number; net: number; hasEvents: boolean }
export function dailyCogs(pricing: Record<string, SkuPricing>, from: string, to: string, skus?: string[]): DailyRow[] {
  const by = new Map<string, DailyRow>();
  for (let d = from; d <= to; d = addDays(d, 1)) by.set(d, { date: d, cogs: 0, returns: 0, shrinkage: 0, net: 0, hasEvents: false });
  for (const [sku, p] of Object.entries(pricing)) {
    if (skus && skus.length && !skus.includes(sku)) continue;
    for (const l of p.lines) {
      const r = by.get(l.event.date);
      if (!r) continue;
      r.hasEvents = true;
      if (l.cls === "SHRINKAGE") r.shrinkage += l.amount;
      else if (l.amount >= 0) r.cogs += l.amount;
      else r.returns += -l.amount;
    }
  }
  return [...by.values()].map((r) => ({ ...r, cogs: round6(r.cogs), returns: round6(r.returns), shrinkage: round6(r.shrinkage), net: round6(r.cogs - r.returns + r.shrinkage) }));
}
