import { useMemo } from "react";
import { Link } from "react-router-dom";
import { FloatingPanel } from "@/components/kit/FloatingPanel";
import { useCurrency } from "@/contexts/CurrencyContext";
import { cogsEvents, cogsSkus } from "@/data/mockCogs";
import { CLASS_LABEL, EVENT_LABEL, METHOD_LABEL, fmtDate, priceSku } from "@/lib/cogs";
import type { PricedLine } from "@/types/cogs";
import { readCogsData } from "./CogsStore";
import { FlagTag } from "./shared";
import { cn } from "@/lib/utils";

/*
  Profitability › Orders › an order's COGS: where each unit's cost came from. One order can mix SKUs on different
  methods; a damaged return credits the cost back and books the same amount as shrinkage. Opens in the screen (an
  info popup, the page stays usable).
*/

const hash = (s: string) => Math.abs([...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7));

/** Mock: the order's own events if the COGS data has them, else a sale of one of the catalog SKUs. */
function linesFor(orderId: string, returned: boolean): PricedLine[] {
  const data = readCogsData();
  const own = cogsEvents.filter((e) => e.orderId === orderId);
  if (own.length) {
    const skus = [...new Set(own.map((e) => e.sku))];
    return skus.flatMap((sku) => priceSku(cogsSkus.find((s) => s.sku === sku)!, data, cogsEvents).lines.filter((l) => l.event.orderId === orderId));
  }
  const real = cogsSkus.slice(0, 8); // the catalog's own products, not its padding clones
  const sku = real[hash(orderId) % real.length];
  const sales = priceSku(sku, data, cogsEvents).lines.filter((l) => l.event.type === "SALE");
  if (!sales.length) return [];
  const pick = sales[hash(orderId + "x") % sales.length];
  const sameEvent = sales.filter((l) => l.event.id === pick.event.id);
  const lines = sameEvent.map((l) => ({ ...l, event: { ...l.event, orderId } }));
  if (returned) {
    const l = lines[0];
    const ev = { ...l.event, id: `${l.event.id}-ret`, type: "RETURN_UNSELLABLE" as const, units: 1 };
    lines.push({ ...l, id: `${l.id}-c`, event: ev, units: -1, amount: -l.unitCost, cls: "COGS" });
    lines.push({ ...l, id: `${l.id}-s`, event: ev, units: 1, amount: l.unitCost, cls: "SHRINKAGE" });
  }
  return lines;
}

export function OrderCostBreakdown({ orderId, returned, onClose }: { orderId: string; returned?: boolean; onClose: () => void }) {
  const { formatCurrency } = useCurrency();
  const lines = useMemo(() => linesFor(orderId, !!returned), [orderId, returned]);
  const cogs = lines.filter((l) => l.cls === "COGS").reduce((n, l) => n + l.amount, 0);
  const shrink = lines.filter((l) => l.cls === "SHRINKAGE").reduce((n, l) => n + l.amount, 0);
  const bySku = [...new Set(lines.map((l) => l.event.sku))];
  return (
    <FloatingPanel
      title="Order cost breakdown"
      subtitle={orderId}
      onClose={onClose}
      anchorKey={orderId}
      width={460}
      name="order-cost"
      footer={
        <div className="space-y-1 px-4 py-3 text-xs">
          <div className="flex justify-between"><span className="text-muted-foreground">Cost of goods</span><span className="font-semibold tabular-nums">{formatCurrency(cogs)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Shrinkage (loss)</span><span className="font-semibold tabular-nums">{formatCurrency(shrink)}</span></div>
        </div>
      }
    >
      <div className="space-y-4 px-4 py-3">
        {bySku.map((sku) => {
          const s = cogsSkus.find((x) => x.sku === sku);
          const mine = lines.filter((l) => l.event.sku === sku);
          return (
            <div key={sku}>
              <div className="mb-2 flex items-center gap-2">
                {s && <img src={s.image} alt="" className="h-7 w-7 rounded-md bg-white object-contain ring-1 ring-border" />}
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-1 text-xs font-medium text-foreground">{s?.name ?? sku}</div>
                  <div className="text-2xs text-muted-foreground">{sku} · {METHOD_LABEL[mine[0].method]}</div>
                </div>
                <Link to={`/catalog/cogs?sku=${encodeURIComponent(sku)}`} className="shrink-0 text-2xs font-medium text-primary-text hover:underline">Costs</Link>
              </div>
              <ol className="space-y-1.5">
                {mine.map((l) => (
                  <li key={l.id} className="rounded-lg border border-border px-3 py-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-medium text-foreground">{EVENT_LABEL[l.event.type]}</span>
                      <span className={cn("rounded-md px-1.5 py-0.5 text-2xs", l.cls === "SHRINKAGE" ? "bg-warning-tint text-foreground" : "bg-muted text-muted-foreground")}>{CLASS_LABEL[l.cls]}</span>
                      {l.flag && <FlagTag flag={l.flag} />}
                      <span className={cn("ml-auto font-semibold tabular-nums", l.amount < 0 ? "text-success" : "text-foreground")}>{l.amount < 0 ? "−" : ""}{formatCurrency(Math.abs(l.amount))}</span>
                    </div>
                    <div className="mt-0.5 flex justify-between text-2xs text-muted-foreground">
                      <span>{fmtDate(l.event.date)} · {l.source}</span>
                      <span className="tabular-nums">{l.units > 0 ? "+" : ""}{l.units} × {formatCurrency(l.unitCost)}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
        {lines.length === 0 && <div className="py-6 text-center text-xs text-muted-foreground">No cost events for this order yet.</div>}
        <p className="text-2xs text-faint">A return credits its cost back. A damaged one also books the same cost as shrinkage, a loss.</p>
      </div>
    </FloatingPanel>
  );
}
