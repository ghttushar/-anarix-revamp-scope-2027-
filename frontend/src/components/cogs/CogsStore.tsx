import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { COGS_SEED, cogsEvents, cogsSkus } from "@/data/mockCogs";
import { priceSku } from "@/lib/cogs";
import type { CogsData, CostBatch, CostPeriod, SkuPricing, SkuSettings } from "@/types/cogs";

/*
  The COGS page's one store. Saves land at once (the row shows straight away), then that SKU "recalculates" in the
  background: its mark reads Recalculating for ~15 s (what testing measured for one SKU), then Updated.
*/

const STORE_KEY = "cogs:data";
export const RECALC_MS = 15000;
const UPDATED_MS = 20000;

/** The saved data outside React (Profitability's order breakdown reads it). */
export function readCogsData(): CogsData {
  try {
    const raw = sessionStorage.getItem(`anx:view:${STORE_KEY}`);
    if (raw) return JSON.parse(raw) as CogsData;
  } catch { /* fall through */ }
  return COGS_SEED;
}

export type RecalcState = "recalculating" | "updated" | null;

interface CogsStore {
  data: CogsData;
  pricing: Record<string, SkuPricing>;
  recalcOf: (sku: string) => RecalcState;
  saveSettings: (s: SkuSettings, opts?: { quiet?: boolean }) => Promise<void>;
  savePeriod: (p: CostPeriod) => Promise<void>;
  deletePeriod: (id: string) => Promise<void>;
  saveBatch: (b: CostBatch) => Promise<void>;
  deleteBatch: (id: string) => Promise<void>;
  /** One SKU, all at once: its settings plus the full set of its periods and batches (the in-row editor saves this way). */
  saveSku: (sku: string, next: { settings: SkuSettings; periods: CostPeriod[]; batches: CostBatch[] }) => Promise<void>;
  /** Many SKUs to one method (the bulk Method action). */
  setMethods: (skus: string[], method: SkuSettings["method"]) => Promise<void>;
  /** Mark SKUs as recalculating after a bulk save (CSV, bulk method change). */
  touch: (skus: string[]) => void;
}

const Ctx = createContext<CogsStore | null>(null);

export function CogsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = usePersistentState<CogsData>(STORE_KEY, COGS_SEED);
  const [touched, setTouched] = useState<Record<string, number>>({});
  const [now, setNow] = useState(() => Date.now());

  // Tick while anything is recalculating or freshly updated, so the marks flip on their own.
  const live = Object.values(touched).some((t) => now - t < RECALC_MS + UPDATED_MS);
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [live]);

  const touch = useCallback((skus: string[]) => {
    const t = Date.now();
    setNow(t);
    setTouched((m) => ({ ...m, ...Object.fromEntries(skus.map((s) => [s, t])) }));
  }, []);

  const recalcOf = useCallback((sku: string): RecalcState => {
    const t = touched[sku];
    if (!t) return null;
    const age = now - t;
    return age < RECALC_MS ? "recalculating" : age < RECALC_MS + UPDATED_MS ? "updated" : null;
  }, [touched, now]);

  const pricing = useMemo(() => Object.fromEntries(cogsSkus.map((s) => [s.sku, priceSku(s, data, cogsEvents)])), [data]);

  const saved = useCallback((sku: string, quiet?: boolean) => {
    touch([sku]);
    if (!quiet) toast.success("Saved", { description: "Costs are recalculating. Profit updates within a minute." });
  }, [touch]);

  const store = useMemo<CogsStore>(() => ({
    data,
    pricing,
    recalcOf,
    touch,
    saveSku: async (sku, next) => {
      await mockRequest();
      setData((d) => ({
        settings: { ...d.settings, [sku]: next.settings },
        periods: [...d.periods.filter((p) => p.sku !== sku), ...next.periods],
        batches: [...d.batches.filter((b) => b.sku !== sku), ...next.batches],
      }));
      saved(sku);
    },
    setMethods: async (skus, method) => {
      await mockRequest();
      setData((d) => ({ ...d, settings: { ...d.settings, ...Object.fromEntries(skus.map((k) => [k, { ...(d.settings[k] ?? { sku: k, method: "PERIOD", oversold: "LAST_BATCH" }), method }])) } }));
      touch(skus);
      toast.success(`${skus.length} SKU${skus.length === 1 ? "" : "s"} switched to ${method === "FIFO" ? "FIFO" : "Period"}`, { description: "Costs are recalculating. Profit updates within a few minutes." });
    },
    saveSettings: async (s, opts) => {
      await mockRequest();
      setData((d) => ({ ...d, settings: { ...d.settings, [s.sku]: s } }));
      saved(s.sku, opts?.quiet);
    },
    savePeriod: async (p) => {
      await mockRequest();
      setData((d) => ({ ...d, periods: d.periods.some((x) => x.id === p.id) ? d.periods.map((x) => (x.id === p.id ? p : x)) : [...d.periods, p] }));
      saved(p.sku);
    },
    deletePeriod: async (id) => {
      const sku = data.periods.find((p) => p.id === id)?.sku;
      await mockRequest();
      setData((d) => ({ ...d, periods: d.periods.filter((p) => p.id !== id) }));
      if (sku) saved(sku);
    },
    saveBatch: async (b) => {
      await mockRequest();
      setData((d) => ({ ...d, batches: d.batches.some((x) => x.id === b.id) ? d.batches.map((x) => (x.id === b.id ? b : x)) : [...d.batches, b] }));
      saved(b.sku);
    },
    deleteBatch: async (id) => {
      const sku = data.batches.find((b) => b.id === id)?.sku;
      await mockRequest();
      setData((d) => ({ ...d, batches: d.batches.filter((b) => b.id !== id) }));
      if (sku) saved(sku);
    },
  }), [data, pricing, recalcOf, touch, setData, saved]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useCogs() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useCogs must be used inside CogsProvider");
  return s;
}
