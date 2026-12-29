import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrency } from "@/contexts/CurrencyContext";
import { cogsSkus } from "@/data/mockCogs";
import { CLASS_LABEL, EVENT_LABEL, METHOD_LABEL, fmtDate } from "@/lib/cogs";
import { PANEL, ui } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { PricedLine, SkuPricing } from "@/types/cogs";
import { useCogs } from "./CogsStore";
import { FlagTag, skuOf, useUnitMoney } from "./shared";

/*
  Profitability › Orders › an order's COGS, unfolded under the order row (no popup): where each unit's cost came from.
  One order can mix SKUs on different methods; a damaged return credits the cost back and books it as shrinkage.
*/

const hash = (s: string) => Math.abs([...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7));

/** Mock: the order's own events if the COGS data has them, else a sale of one of the catalog SKUs. */
function linesFor(orderId: string, returned: boolean, pricing: Record<string, SkuPricing>): PricedLine[] {
  const own = Object.values(pricing).flatMap((p) => p.lines.filter((l) => l.event.orderId === orderId));
  if (own.length) return own;
  const real = cogsSkus.slice(0, 8); // the catalog's own products, not its padding clones
  const sku = real[hash(orderId) % real.length];
  const sales = (pricing[sku.sku]?.lines ?? []).filter((l) => l.event.type === "SALE");
  if (!sales.length) return [];
  const pick = sales[hash(orderId + "x") % sales.length];
  const lines = sales.filter((l) => l.event.id === pick.event.id).map((l) => ({ ...l, event: { ...l.event, orderId } }));
  if (returned) {
    const l = lines[0];
    const ev = { ...l.event, id: `${l.event.id}-ret`, type: "RETURN_UNSELLABLE" as const, units: 1 };
    lines.push({ ...l, id: `${l.id}-c`, event: ev, units: -1, amount: -l.unitCost, cls: "COGS" });
    lines.push({ ...l, id: `${l.id}-s`, event: ev, units: 1, amount: l.unitCost, cls: "SHRINKAGE" });
  }
  return lines;
}

export function OrderCostRow({ orderId, returned, colSpan, onClose }: { orderId: string; returned?: boolean; colSpan: number; onClose: () => void }) {
  const { pricing } = useCogs();
  const { formatCurrency } = useCurrency();
  const money = useUnitMoney();
  const reduce = useReducedMotion();
  const lines = useMemo(() => linesFor(orderId, !!returned, pricing), [orderId, returned, pricing]);
  const cogs = lines.filter((l) => l.cls === "COGS").reduce((n, l) => n + l.amount, 0);
  const shrink = lines.filter((l) => l.cls === "SHRINKAGE").reduce((n, l) => n + l.amount, 0);
  const flaggedSku = lines.find((l) => l.flag)?.event.sku;

  return (
    <tr className="hover:bg-transparent">
      <td colSpan={colSpan} className="border-b border-border p-0">
        <motion.div
          className="sticky left-0 w-[min(1040px,calc(100vw-140px))] overflow-hidden"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={reduce ? { duration: 0 } : { height: ui(PANEL), opacity: ui(0.24, 0.06) }}
        >
          <div className="bg-muted/40 px-3 py-3">
            <div data-table-panel className="rounded-lg border border-primary/30 bg-card ring-2 ring-primary/10" data-order-cost={orderId}>
              <div className="flex items-center gap-3 border-b border-border px-4 py-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">Cost breakdown</h3>
                  <div className="text-2xs tabular-nums text-muted-foreground">{orderId} · where each unit's cost came from</div>
                </div>
                <div className="flex-1" />
                {flaggedSku && (
                  <Button asChild size="xs" variant="outline" className="gap-1">
                    <Link to={`/profitability/cogs?sku=${encodeURIComponent(flaggedSku)}`}>Fix costs<ArrowUpRight className="h-3 w-3" aria-hidden /></Link>
                  </Button>
                )}
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label="Close cost breakdown" onClick={onClose}><X className="h-3.5 w-3.5" /></Button>
              </div>
              {lines.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-muted-foreground">No sales or returns are priced for this order yet.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-2xs text-muted-foreground">
                      {["Product", "Event", "Date", "Priced from", "Units", "Unit cost", "Amount", "Counts as"].map((h, i) => (
                        <th key={h} className={cn("border-b border-border px-4 py-1.5 text-left font-medium", i >= 4 && i <= 6 && "text-right")}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l) => {
                      const s = skuOf(l.event.sku);
                      return (
                        <tr key={l.id} className="border-b border-border/60 last:border-0">
                          <td className="px-4 py-1.5">
                            <div className="flex items-center gap-2">
                              {s && <img src={s.image} alt="" className="h-6 w-6 shrink-0 rounded bg-white object-contain ring-1 ring-border" />}
                              <div className="min-w-0"><div className="max-w-[200px] truncate text-foreground">{s?.name ?? l.event.sku}</div><div className="text-2xs text-muted-foreground">{l.event.sku} · {METHOD_LABEL[l.method]}</div></div>
                            </div>
                          </td>
                          <td className="px-4 py-1.5 text-foreground">{EVENT_LABEL[l.event.type]}</td>
                          <td className="whitespace-nowrap px-4 py-1.5 text-muted-foreground">{fmtDate(l.event.date)}</td>
                          <td className="px-4 py-1.5"><span className="text-foreground">{l.source}</span>{l.flag && <span className="ml-2"><FlagTag flag={l.flag} /></span>}</td>
                          <td className="px-4 py-1.5 text-right tabular-nums">{l.units}</td>
                          <td className="px-4 py-1.5 text-right tabular-nums">{money(l.unitCost)}</td>
                          <td className="px-4 py-1.5 text-right tabular-nums font-medium text-foreground">{formatCurrency(l.amount)}</td>
                          <td className="px-4 py-1.5 text-muted-foreground">{CLASS_LABEL[l.cls]}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              <div className="flex items-center justify-end gap-6 border-t border-border px-4 py-2 text-xs">
                <span className="text-muted-foreground">Cost of goods <span className="ml-1 font-semibold tabular-nums text-foreground">{formatCurrency(cogs)}</span></span>
                <span className="text-muted-foreground">Shrinkage <span className="ml-1 font-semibold tabular-nums text-foreground">{formatCurrency(shrink)}</span></span>
              </div>
            </div>
          </div>
        </motion.div>
      </td>
    </tr>
  );
}
