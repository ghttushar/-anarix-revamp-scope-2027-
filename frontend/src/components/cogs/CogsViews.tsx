import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CueSwatch, textureStyle, useSeriesCues } from "@/components/charts/cues";
import { ChartLegend } from "@/components/charts/ChartCard";
import { AXIS, CURSOR_BAND, ChartTooltip, GRID, VALUE_AXIS, barSeries, compactCurrency } from "@/components/charts/theme";
import { useCurrency } from "@/contexts/CurrencyContext";
import { VIZ, VIZ_SEQUENTIAL } from "@/lib/constants/metrics";
import { METHOD_LABEL, TODAY, batchesOf, periodOn, periodsOf, settingsOf } from "@/lib/cogs";
import type { CogsData, CogsMethod, CostParts, SkuPricing } from "@/types/cogs";
import { skuOf } from "./shared";

/*
  The COGS views that live as Glance nuggets: which products the cost comes from, what the cost is made of, and how old
  the FIFO stock is. Bodies only: the nugget frame draws the title and its controls (glance widgets/cogs).
*/

const METHOD_COLOR: Record<CogsMethod, string> = { PERIOD: VIZ.violet, FIFO: VIZ.teal };

// ── Where the cost comes from: products ranked ───────────────────────────────────────────────────────────────────────

export type CogsRank = "net" | "units" | "unit";
export function CogsByProduct({ pricing, data, from, to, rank, top, onPick }: {
  pricing: Record<string, SkuPricing>; data: CogsData; from: string; to: string; rank: CogsRank; top: number; onPick?: (sku: string) => void;
}) {
  const { formatCurrency } = useCurrency();
  const rows = useMemo(() => {
    const out: { sku: string; name: string; method: CogsMethod; net: number; units: number; unit: number }[] = [];
    for (const [sku, p] of Object.entries(pricing)) {
      let net = 0, units = 0;
      for (const l of p.lines) {
        if (l.event.date < from || l.event.date > to) continue;
        net += l.amount;
        if (l.cls === "COGS") units += l.units;
      }
      if (!net && !units) continue;
      out.push({ sku, name: skuOf(sku)?.name ?? sku, method: settingsOf(data, sku).method, net, units, unit: units > 0 ? net / units : 0 });
    }
    return out.sort((a, b) => b[rank] - a[rank]);
  }, [pricing, data, from, to, rank]);
  const shown = rows.slice(0, top);
  const max = Math.max(...shown.map((r) => r[rank]), 1);
  const fmt = (r: (typeof rows)[number]) => (rank === "units" ? r.units.toLocaleString() : formatCurrency(r[rank]));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {shown.length === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">No sales in this range</p>
      ) : (
        <ul className="space-y-1">
          {shown.map((r) => (
            <li key={r.sku}>
              <button
                type="button"
                onClick={() => onPick?.(r.sku)}
                title={`${r.name} · ${METHOD_LABEL[r.method]}`}
                className="group w-full rounded-md px-1.5 py-1 text-left transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-baseline justify-between gap-2 text-2xs">
                  <span className="min-w-0 truncate text-foreground">{r.name} <span className="text-muted-foreground">· {r.sku}</span></span>
                  <span className="shrink-0 tabular-nums font-medium text-foreground">{fmt(r)}</span>
                </span>
                <span className="mt-1 block h-2 w-full rounded-full bg-muted/60">
                  <span
                    className="block h-2 rounded-full transition-[width] duration-500"
                    style={{ width: `${Math.max(2, (r[rank] / max) * 100)}%`, background: METHOD_COLOR[r.method] }}
                  />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <ChartLegend items={(["PERIOD", "FIFO"] as CogsMethod[]).map((m) => ({ key: m, label: METHOD_LABEL[m], color: METHOD_COLOR[m] }))} className="mt-auto" />
    </div>
  );
}

// ── What the cost is made of ─────────────────────────────────────────────────────────────────────────────────────────

type PartKey = keyof Omit<CostParts, "otherLabel"> | "catalog" | "oversold";
const PARTS: { key: PartKey; label: string; color: string }[] = [
  { key: "product", label: "Product", color: VIZ.violet },
  { key: "freight", label: "Freight", color: VIZ.teal },
  { key: "duties", label: "Duties and tariffs", color: VIZ.orange },
  { key: "prep", label: "Prep and packaging", color: VIZ.magenta },
  { key: "other", label: "Other", color: VIZ.azure },
  { key: "catalog", label: "Catalog cost (not split)", color: VIZ.sienna },
  { key: "oversold", label: "Oversold estimate", color: VIZ.slate },
];

export function CostMix({ pricing, data, from, to }: { pricing: Record<string, SkuPricing>; data: CogsData; from: string; to: string }) {
  const { formatCurrency } = useCurrency();
  const cueAt = useSeriesCues();
  const cueOf = (key: PartKey) => cueAt(PARTS.findIndex((p) => p.key === key));
  const parts = useMemo(() => {
    const sum: Record<PartKey, number> = { product: 0, freight: 0, duties: 0, prep: 0, other: 0, catalog: 0, oversold: 0 };
    for (const [sku, p] of Object.entries(pricing)) {
      const periods = periodsOf(data, sku);
      const batches = batchesOf(data, sku);
      for (const l of p.lines) {
        if (l.cls !== "COGS" || !l.amount || l.event.date < from || l.event.date > to) continue;
        const src: CostParts | null = l.source.startsWith("Batch ")
          ? batches.find((b) => `Batch ${b.ref}` === l.source) ?? null
          : l.source.startsWith("Period") ? periodOn(periods, l.event.date) : null;
        if (src) {
          for (const k of ["product", "freight", "duties", "prep", "other"] as const) sum[k] += (src[k] || 0) * l.units;
        } else if (l.source === "Catalog cost") sum.catalog += l.amount;
        else sum.oversold += l.amount;
      }
    }
    const total = Object.values(sum).reduce((n, v) => n + Math.max(0, v), 0);
    return { total, rows: PARTS.map((pt) => ({ ...pt, value: Math.max(0, sum[pt.key]), share: total ? Math.max(0, sum[pt.key]) / total : 0 })).filter((r) => r.value > 0.005) };
  }, [pricing, data, from, to]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {parts.total === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">No cost booked in this range</p>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="text-2xs text-muted-foreground">Cost of goods</p>
            <p className="font-heading text-xl font-semibold tabular-nums text-foreground">{formatCurrency(parts.total)}</p>
          </div>
          {/* One 100% bar, a 2px surface gap between parts. */}
          <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Cost mix">
            {parts.rows.map((r) => (
              <span key={r.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${r.share * 100}%`, backgroundColor: r.color, ...textureStyle(cueOf(r.key)) }} title={`${r.label}: ${(r.share * 100).toFixed(1)}%`} />
            ))}
          </div>
          <ul className="space-y-1.5">
            {parts.rows.map((r) => (
              <li key={r.key} className="flex items-center gap-2 text-2xs">
                {cueOf(r.key) ? <CueSwatch color={r.color} cue={cueOf(r.key)!} bar /> : <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: r.color }} aria-hidden />}
                <span className="min-w-0 flex-1 truncate text-primary-text">{r.label}</span>
                <span className="tabular-nums text-muted-foreground">{(r.share * 100).toFixed(1)}%</span>
                <span className="w-20 text-right tabular-nums font-medium text-foreground">{formatCurrency(r.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── How old the stock is ─────────────────────────────────────────────────────────────────────────────────────────────

const AGES = [
  { key: "30", label: "0–30 d", max: 30, color: VIZ_SEQUENTIAL[0] },
  { key: "60", label: "31–60 d", max: 60, color: VIZ_SEQUENTIAL[1] },
  { key: "90", label: "61–90 d", max: 90, color: VIZ_SEQUENTIAL[2] },
  { key: "180", label: "91–180 d", max: 180, color: VIZ_SEQUENTIAL[3] },
  { key: "old", label: "180+ d", max: Infinity, color: VIZ_SEQUENTIAL[4] },
];
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export function InventoryAge({ batches }: { batches: { received: string; left: number; value: number }[] }) {
  const { formatCurrency } = useCurrency();
  const rows = AGES.map((a, i) => {
    const min = i === 0 ? -Infinity : AGES[i - 1].max;
    const hit = batches.filter((b) => { const d = daysBetween(b.received, TODAY); return d > min && d <= a.max; });
    return { ...a, value: hit.reduce((n, b) => n + b.value, 0), units: hit.reduce((n, b) => n + b.left, 0) };
  });
  const total = rows.reduce((n, r) => n + r.value, 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="text-2xs text-muted-foreground">FIFO stock on hand</p>
      <p className="mb-2 font-heading text-xl font-semibold tabular-nums text-foreground">{formatCurrency(total)}</p>
      {total === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">No FIFO stock left</p>
      ) : (
        <div className="min-h-[140px] flex-1"><ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis {...AXIS} dataKey="label" />
            <YAxis {...VALUE_AXIS} tickFormatter={compactCurrency} />
            <Tooltip
              cursor={CURSOR_BAND}
              content={<ChartTooltip nameOf={() => "Stock value"} valueOf={(_k: string, v: number, p?: { units?: number }) => `${formatCurrency(v)}${p?.units != null ? ` · ${p.units} units` : ""}`} />}
            />
            <Bar dataKey="value" {...barSeries(VIZ.violet)} maxBarSize={36}>
              {rows.map((r) => <Cell key={r.key} fill={r.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer></div>
      )}
    </div>
  );
}
