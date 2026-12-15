import { Fragment, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronRight, Wrench } from "lucide-react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableTotalsRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { TableEmpty } from "@/components/kit/EmptyState";
import { ChartCard } from "@/components/charts/ChartCard";
import { AXIS, CURSOR_BAND, ChartTooltip, GRID, VALUE_AXIS, barSeries, compactCurrency, lineSeries } from "@/components/charts/theme";
import { useCurrency } from "@/contexts/CurrencyContext";
import { EVENT_LABEL, METHOD_LABEL, batchesOf, fmtDate, settingsOf, unitCost, type AttentionRow, type DailyRow } from "@/lib/cogs";
import { metricHeadClass } from "@/lib/metricTone";
import { ui } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { CogsFlag } from "@/types/cogs";
import { useCogs } from "./CogsStore";
import { SkuCostEditor } from "./SkuCostEditor";
import { FlagTag, RecalcMark, skuOf, useUnitMoney } from "./shared";

/*
  Profitability › COGS reports. Plain report tables in the app's one table card; nothing here is a list-and-detail.
  A Needs-attention row is fixed where it stands: Fix unfolds the same cost editor as the Catalog row, under the row.
*/

const num = "text-right tabular-nums";

export const FLAG_ORDER: CogsFlag[] = ["NO_COST", "OVERSOLD", "UNMATCHED_RETURN"];

function SkuCell({ sku }: { sku: string }) {
  const s = skuOf(sku);
  return (
    <div className="flex min-w-[220px] items-center gap-2.5">
      {s && <img src={s.image} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white object-contain ring-1 ring-border" />}
      <div className="min-w-0">
        <div className="line-clamp-1 text-xs font-medium text-foreground">{s?.name ?? sku}</div>
        <div className="text-2xs tabular-nums text-muted-foreground">{sku}</div>
      </div>
    </div>
  );
}

function TableFrame({ children }: { children: React.ReactNode }) {
  return (
    <div data-table-frame className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

/** Unfolds under a row (same motion as the Catalog cost row and the campaign settings card). */
function Unfold({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <tr className="hover:bg-transparent">
      <td colSpan={colSpan} className="border-b border-border p-0">
        <motion.div
          className="overflow-hidden"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={reduce ? { duration: 0 } : { height: ui(0.32), opacity: ui(0.24, 0.06) }}
        >
          <div className="bg-muted/40 px-3 py-3">{children}</div>
        </motion.div>
      </td>
    </tr>
  );
}

export function NeedsAttentionTable({ rows, openSku, onOpenSku, onClearSearch, filtered }: {
  rows: AttentionRow[];
  openSku: string | null;
  onOpenSku: (sku: string | null) => void;
  onClearSearch: () => void;
  filtered: boolean;
}) {
  const { data, recalcOf } = useCogs();
  const money = useUnitMoney();
  const reduce = useReducedMotion();
  // One editor per SKU: it unfolds under that SKU's first row.
  const firstOf = new Map<string, string>();
  for (const r of rows) if (!firstOf.has(r.sku)) firstOf.set(r.sku, r.key);
  const COLS = 9;
  return (
    <TableFrame>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-card">
            <TableHead>Product</TableHead>
            <TableHead>Flag</TableHead>
            <TableHead>Event</TableHead>
            <TableHead>Method</TableHead>
            <TableHead className={num}>Events</TableHead>
            <TableHead className={cn(num, metricHeadClass("Units"))}>Units</TableHead>
            <TableHead className={cn(num, metricHeadClass("COGS"))}>COGS booked</TableHead>
            <TableHead>Last seen</TableHead>
            <TableHead className="w-[120px]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            filtered
              ? <TableEmpty colSpan={COLS} kind="filtered" title="Nothing flagged matches" tip="Clear the search or pick All flags." action={{ label: "Clear search", onClick: onClearSearch }} />
              : <TableEmpty colSpan={COLS} title="Every sale has a cost" tip="Nothing needs attention in this date range." />
          ) : (
            <AnimatePresence initial={false}>
              {rows.map((r) => {
                const open = openSku === r.sku;
                const recalc = recalcOf(r.sku);
                return (
                  <Fragment key={r.key}>
                    <motion.tr
                      layout={reduce ? false : "position"}
                      exit={reduce ? undefined : { opacity: 0 }}
                      transition={ui(0.24)}
                      data-state={open ? "selected" : undefined}
                      className="border-b border-border transition-colors hover:bg-hover data-[state=selected]:bg-selected"
                    >
                      <TableCell><SkuCell sku={r.sku} /></TableCell>
                      <TableCell><FlagTag flag={r.flag} /></TableCell>
                      <TableCell className="text-xs text-foreground">{EVENT_LABEL[r.type]}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{METHOD_LABEL[settingsOf(data, r.sku).method]}</TableCell>
                      <TableCell className={cn(num, "text-xs")}>{r.events}</TableCell>
                      <TableCell className={cn(num, "text-xs")}>{r.units}</TableCell>
                      <TableCell className={cn(num, "text-xs")}>{money(r.amount)}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{fmtDate(r.lastSeen)}</TableCell>
                      <TableCell className="text-right">
                        {recalc ? <RecalcMark state={recalc} /> : (
                          <Button
                            type="button"
                            size="xs"
                            variant={open ? "secondary" : "outline"}
                            className="gap-1"
                            aria-expanded={open}
                            onClick={() => onOpenSku(open ? null : r.sku)}
                          >
                            <Wrench className="h-3 w-3" aria-hidden />{open ? "Close" : r.flag === "NO_COST" ? "Add cost" : r.flag === "OVERSOLD" ? "Add batch" : "Edit costs"}
                          </Button>
                        )}
                      </TableCell>
                    </motion.tr>
                    <AnimatePresence initial={false}>
                      {open && firstOf.get(r.sku) === r.key && (
                        <Unfold key="ed" colSpan={COLS}>
                          <SkuCostEditor sku={skuOf(r.sku)!} onClose={() => onOpenSku(null)} />
                        </Unfold>
                      )}
                    </AnimatePresence>
                  </Fragment>
                );
              })}
            </AnimatePresence>
          )}
        </TableBody>
      </Table>
    </TableFrame>
  );
}

export interface ValuationSku { sku: string; batches: { id: string; ref: string; received: string; qty: number; left: number; unit: number; value: number }[]; left: number; value: number }

export function useValuation(search: string): ValuationSku[] {
  const { data, pricing } = useCogs();
  return useMemo(() => {
    const q = search.trim().toLowerCase();
    const out: ValuationSku[] = [];
    for (const [sku, p] of Object.entries(pricing)) {
      if (settingsOf(data, sku).method !== "FIFO") continue;
      const s = skuOf(sku);
      if (q && !`${sku} ${s?.name ?? ""} ${s?.itemId ?? ""}`.toLowerCase().includes(q)) continue;
      // Only batches with stock left count toward inventory value.
      const batches = batchesOf(data, sku)
        .map((b) => ({ id: b.id, ref: b.ref, received: b.received, qty: b.qty, left: p.left[b.id] ?? 0, unit: unitCost(b), value: 0 }))
        .filter((b) => b.left > 0)
        .map((b) => ({ ...b, value: Math.round(b.left * b.unit * 100) / 100 }));
      if (!batches.length) continue;
      out.push({ sku, batches, left: batches.reduce((n, b) => n + b.left, 0), value: batches.reduce((n, b) => n + b.value, 0) });
    }
    return out.sort((a, b) => b.value - a.value);
  }, [data, pricing, search]);
}

export function InventoryValueTable({ rows, filtered, onClearSearch }: { rows: ValuationSku[]; filtered: boolean; onClearSearch: () => void }) {
  const { formatCurrency } = useCurrency();
  const money = useUnitMoney();
  const [openSkus, setOpenSkus] = useState<Set<string>>(() => new Set(rows.slice(0, 1).map((r) => r.sku)));
  const toggle = (sku: string) => setOpenSkus((s) => { const n = new Set(s); n.has(sku) ? n.delete(sku) : n.add(sku); return n; });
  const total = rows.reduce((n, r) => n + r.value, 0);
  const units = rows.reduce((n, r) => n + r.left, 0);
  return (
    <TableFrame>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-card">
            <TableHead>Product / batch</TableHead>
            <TableHead>Received</TableHead>
            <TableHead className={num}>Received qty</TableHead>
            <TableHead className={cn(num, metricHeadClass("Units"))}>Left</TableHead>
            <TableHead className={cn(num, metricHeadClass("Cost"))}>Unit cost</TableHead>
            <TableHead className={cn(num, metricHeadClass("Cost"))}>Value</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            filtered
              ? <TableEmpty colSpan={6} kind="filtered" title="No stock matches the search" tip="Clear the search to see every batch with stock left." action={{ label: "Clear search", onClick: onClearSearch }} />
              : <TableEmpty colSpan={6} title="No FIFO stock on hand" tip="Inventory value counts FIFO batches with units left. Switch a product to FIFO and add its batches." />
          ) : rows.map((r) => {
            const open = openSkus.has(r.sku);
            return (
              <Fragment key={r.sku}>
                <TableRow className="cursor-pointer hover:bg-hover" onClick={() => toggle(r.sku)}>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <button type="button" aria-expanded={open} aria-label={open ? "Collapse batches" : "Expand batches"} className="rounded p-0.5 text-muted-foreground hover:bg-hover" onClick={(e) => { e.stopPropagation(); toggle(r.sku); }}>
                        <ChevronRight className={cn("h-4 w-4 transition-transform duration-200 ease-out", open && "rotate-90")} />
                      </button>
                      <SkuCell sku={r.sku} />
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.batches.length} batch{r.batches.length === 1 ? "" : "es"}</TableCell>
                  <TableCell />
                  <TableCell className={cn(num, "text-xs font-medium")}>{r.left}</TableCell>
                  <TableCell className={cn(num, "text-xs text-muted-foreground")}>{formatCurrency(r.value / r.left)} avg</TableCell>
                  <TableCell className={cn(num, "text-xs font-semibold")}>{formatCurrency(r.value)}</TableCell>
                </TableRow>
                {open && r.batches.map((b) => (
                  <TableRow key={b.id} className="bg-muted/30 hover:bg-hover">
                    <TableCell className="pl-14 text-xs tabular-nums text-foreground">{b.ref}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{fmtDate(b.received)}</TableCell>
                    <TableCell className={cn(num, "text-xs text-muted-foreground")}>{b.qty}</TableCell>
                    <TableCell className={cn(num, "text-xs")}>{b.left}</TableCell>
                    <TableCell className={cn(num, "text-xs")}>{money(b.unit)}</TableCell>
                    <TableCell className={cn(num, "text-xs")}>{formatCurrency(b.value)}</TableCell>
                  </TableRow>
                ))}
              </Fragment>
            );
          })}
        </TableBody>
        {rows.length > 0 && (
          <TableFooter data-totals-foot>
            <TableTotalsRow>
              <TableCell>Total ({rows.length} product{rows.length === 1 ? "" : "s"})</TableCell>
              <TableCell /><TableCell />
              <TableCell className={num}>{units}</TableCell>
              <TableCell />
              <TableCell className={num}>{formatCurrency(total)}</TableCell>
            </TableTotalsRow>
          </TableFooter>
        )}
      </Table>
    </TableFrame>
  );
}

export function DailyCogsTable({ rows }: { rows: DailyRow[] }) {
  const { formatCurrency } = useCurrency();
  const sum = (k: "cogs" | "returns" | "shrinkage" | "net") => rows.reduce((n, r) => n + r[k], 0);
  const newest = [...rows].reverse();
  return (
    <TableFrame>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-card">
            <TableHead>Date</TableHead>
            <TableHead className={cn(num, metricHeadClass("COGS"))}>COGS</TableHead>
            <TableHead className={cn(num, metricHeadClass("Returns"))}>Returns credited</TableHead>
            <TableHead className={cn(num, metricHeadClass("Returns"))}>Shrinkage</TableHead>
            <TableHead className={cn(num, metricHeadClass("Cost"))}>Net COGS</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {newest.length === 0 ? <TableEmpty colSpan={5} title="No days in this range" tip="Pick a date range in the page bar." /> : newest.map((r) => (
            <TableRow key={r.date} className={cn("hover:bg-hover", !r.hasEvents && "text-muted-foreground")}>
              <TableCell className="whitespace-nowrap text-xs">{fmtDate(r.date)}{!r.hasEvents && <span className="ml-2 text-2xs text-faint">No sales or returns</span>}</TableCell>
              <TableCell className={cn(num, "text-xs")}>{formatCurrency(r.cogs)}</TableCell>
              <TableCell className={cn(num, "text-xs")}>{r.returns ? `−${formatCurrency(r.returns)}` : formatCurrency(0)}</TableCell>
              <TableCell className={cn(num, "text-xs")}>{formatCurrency(r.shrinkage)}</TableCell>
              <TableCell className={cn(num, "text-xs font-medium", r.hasEvents && "text-foreground")}>{formatCurrency(r.net)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        {rows.length > 0 && (
          <TableFooter data-totals-foot>
            <TableTotalsRow>
              <TableCell>Total ({rows.length} days)</TableCell>
              <TableCell className={num}>{formatCurrency(sum("cogs"))}</TableCell>
              <TableCell className={num}>−{formatCurrency(sum("returns"))}</TableCell>
              <TableCell className={num}>{formatCurrency(sum("shrinkage"))}</TableCell>
              <TableCell className={num}>{formatCurrency(sum("net"))}</TableCell>
            </TableTotalsRow>
          </TableFooter>
        )}
      </Table>
    </TableFrame>
  );
}

const SERIES = [
  { key: "cogs", label: "COGS", color: "hsl(var(--caution-600))" },
  { key: "shrinkage", label: "Shrinkage", color: "hsl(284 30% 52%)" },
  { key: "returnsNeg", label: "Returns credited", color: "hsl(284 36% 78%)" },
  { key: "net", label: "Net COGS", color: "hsl(var(--primary))" },
];

export function DailyCogsChart({ rows, context }: { rows: DailyRow[]; context: string }) {
  const { formatCurrency } = useCurrency();
  // Returns credit cost back, so they draw below the line. Days with no events stay at 0 (never joined over).
  const data = rows.map((r) => ({ ...r, returnsNeg: -r.returns, label: fmtDate(r.date, false) }));
  return (
    <ChartCard
      title="Daily COGS"
      context={context}
      info="Net COGS = COGS − returns credited + shrinkage. Days without a sale or return are 0."
      height={240}
      legend={SERIES.map((s) => ({ key: s.key, label: s.label, color: s.color }))}
    >
      {({ height }) => (
        <ResponsiveContainer width="100%" height={height}>
          <ComposedChart data={data} stackOffset="sign" margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis {...AXIS} dataKey="label" minTickGap={24} />
            <YAxis {...VALUE_AXIS} tickFormatter={compactCurrency} />
            <Tooltip
              cursor={CURSOR_BAND}
              content={<ChartTooltip nameOf={(k: string) => SERIES.find((s) => s.key === k)?.label ?? k} valueOf={(_k: string, v: number) => formatCurrency(Math.abs(v))} />}
            />
            <Bar dataKey="cogs" stackId="c" {...barSeries(SERIES[0].color)} />
            <Bar dataKey="shrinkage" stackId="c" {...barSeries(SERIES[1].color)} />
            <Bar dataKey="returnsNeg" stackId="c" {...barSeries(SERIES[2].color)} />
            <Line dataKey="net" {...lineSeries(SERIES[3].color)} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
