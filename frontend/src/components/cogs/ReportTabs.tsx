import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableTotalsRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { BarSegmented } from "@/components/bars";
import { EmptyState } from "@/components/kit";
import { AXIS, CURSOR_BAND, GRID, VALUE_AXIS, barSeries } from "@/components/charts/theme";
import { ChartBar, chartTooltipStyle } from "@/components/charts/ChartCard";
import scrollStyles from "@legacy/app/components/signals/alerts/alerts-scroll.module.scss";
import { useCurrency } from "@/contexts/CurrencyContext";
import { EVENT_LABEL, batchesOf, dailyCogs, fmtDate, needsAttention, settingsOf, unitCost, type AttentionRow } from "@/lib/cogs";
import { matchesFilters, type FilterRule } from "@/lib/tableFilters";
import { cogsSkus } from "@/data/mockCogs";
import { FLAG_LABEL } from "@/lib/cogs";
import { useCogs } from "./CogsStore";
import { FlagTag, MethodChip, skuOf, useUnitMoney } from "./shared";
import { cn } from "@/lib/utils";

/*
  The three standalone COGS reports, read-only, each one full-height card under the page bar (its search, filters and
  date range apply). Needs attention → what's missing or estimated; Inventory value → FIFO stock left and its worth;
  Daily COGS → cost per day for matching the books.
*/

const num = "text-right tabular-nums";

function ReportCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn(scrollStyles.sleekScroll, "flex h-full min-h-0 flex-1 flex-col overflow-y-auto rounded-[18px] border border-border bg-card", className)}>
      {children}
    </div>
  );
}

function SkuCell({ sku }: { sku: string }) {
  const s = skuOf(sku);
  return (
    <div className="flex min-w-[220px] items-center gap-2.5">
      {s && <img src={s.image} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white object-contain ring-1 ring-border" />}
      <div className="min-w-0">
        <div className="line-clamp-1 text-xs font-medium text-foreground">{s?.name ?? sku}</div>
        <div className="text-2xs text-muted-foreground">{sku}</div>
      </div>
    </div>
  );
}

const matchSearch = (sku: string, q: string) => {
  if (!q.trim()) return true;
  const s = skuOf(sku);
  return `${sku} ${s?.name ?? ""} ${s?.itemId ?? ""}`.toLowerCase().includes(q.trim().toLowerCase());
};

export function NeedsAttentionTab({ from, to, search, rules, onOpenSku }: { from: string; to: string; search: string; rules: FilterRule[]; onOpenSku: (sku: string) => void }) {
  const { data, pricing } = useCogs();
  const money = useUnitMoney();
  const rows = useMemo(
    () => needsAttention(pricing, from, to).filter((r) => matchSearch(r.sku, search) && matchesFilters(r, rules, {
      Flag: (x: AttentionRow) => FLAG_LABEL[x.flag],
      "Event type": (x: AttentionRow) => EVENT_LABEL[x.type],
      Method: (x: AttentionRow) => (settingsOf(data, x.sku).method === "FIFO" ? "FIFO" : "Period"),
    })),
    [pricing, from, to, search, rules, data],
  );
  const skus = new Set(rows.map((r) => r.sku)).size;
  return (
    <ReportCard>
      <div className="border-b border-border px-5 py-3.5">
        <div className="text-sm font-semibold text-foreground">Needs attention</div>
        <div className="mt-0.5 text-2xs text-muted-foreground">
          {rows.length ? `${skus} SKU${skus === 1 ? "" : "s"} with missing or estimated cost between ${fmtDate(from)} and ${fmtDate(to)}. Their profit is off until the cost is fixed.` : `Between ${fmtDate(from)} and ${fmtDate(to)}.`}
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-16">
          <EmptyState title="Every sale has a cost" tip="No missing or estimated cost in this date range." />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Product</TableHead>
              <TableHead>Flag</TableHead>
              <TableHead>Event type</TableHead>
              <TableHead className={num}>Events</TableHead>
              <TableHead className={num}>Units</TableHead>
              <TableHead className={num}>COGS booked</TableHead>
              <TableHead>Last seen</TableHead>
              <TableHead className="w-[120px]"><span className="sr-only">Fix</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const fifo = settingsOf(data, r.sku).method === "FIFO";
              return (
                <TableRow key={r.key} className="group cursor-pointer" onClick={() => onOpenSku(r.sku)}>
                  <TableCell><SkuCell sku={r.sku} /></TableCell>
                  <TableCell><FlagTag flag={r.flag} /></TableCell>
                  <TableCell className="text-xs">{EVENT_LABEL[r.type]}</TableCell>
                  <TableCell className={cn(num, "text-xs")}>{r.events.toLocaleString()}</TableCell>
                  <TableCell className={cn(num, "text-xs")}>{r.units.toLocaleString()}</TableCell>
                  <TableCell className={cn(num, "text-xs")}>{money(Math.round(r.amount * 100) / 100)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{fmtDate(r.lastSeen)}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" className="h-7 text-2xs" onClick={(e) => { e.stopPropagation(); onOpenSku(r.sku); }}>
                      {r.flag === "UNMATCHED_RETURN" ? "Open SKU" : fifo ? "Add batch" : "Add cost"}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </ReportCard>
  );
}

export function InventoryValueTab({ search, onOpenSku }: { search: string; onOpenSku: (sku: string) => void }) {
  const { data, pricing } = useCogs();
  const money = useUnitMoney();
  const { formatCurrency } = useCurrency();
  const groups = useMemo(() => cogsSkus
    .filter((s) => settingsOf(data, s.sku).method === "FIFO" && matchSearch(s.sku, search))
    .map((s) => {
      const p = pricing[s.sku];
      const batches = batchesOf(data, s.sku).filter((b) => (p.left[b.id] ?? 0) > 0).map((b) => ({ b, left: p.left[b.id], value: p.left[b.id] * unitCost(b) }));
      return { sku: s.sku, batches, units: batches.reduce((n, x) => n + x.left, 0), value: batches.reduce((n, x) => n + x.value, 0) };
    })
    .filter((g) => g.batches.length > 0), [data, pricing, search]);
  const fifoSkus = cogsSkus.filter((s) => settingsOf(data, s.sku).method === "FIFO").length;
  const total = groups.reduce((n, g) => n + g.value, 0);
  const units = groups.reduce((n, g) => n + g.units, 0);
  return (
    <ReportCard>
      <div className="grid grid-cols-3 divide-x divide-border border-b border-border">
        {[
          { label: "Stock value (at cost)", value: formatCurrency(total) },
          { label: "Units on hand", value: units.toLocaleString() },
          { label: "SKUs on FIFO", value: `${fifoSkus} of ${cogsSkus.length}` },
        ].map((k) => (
          <div key={k.label} className="px-5 py-4">
            <div className="text-2xs text-muted-foreground">{k.label}</div>
            <div className="mt-1 text-[22px] font-bold leading-none tabular-nums text-foreground">{k.value}</div>
          </div>
        ))}
      </div>
      {groups.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-16">
          <EmptyState title="No FIFO stock left" tip="Only batches that still have units show here. Periods-based SKUs don't track stock." />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Product / batch</TableHead>
              <TableHead>Received</TableHead>
              <TableHead className={num}>Qty received</TableHead>
              <TableHead className={num}>Qty left</TableHead>
              <TableHead className={num}>Unit cost</TableHead>
              <TableHead className={num}>Value left</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((g) => (
              <GroupRows key={g.sku} g={g} money={money} onOpenSku={onOpenSku} />
            ))}
          </TableBody>
          <TableFooter data-totals-foot>
            <TableTotalsRow>
              <TableCell className="text-xs font-semibold">Total</TableCell>
              <TableCell /><TableCell />
              <TableCell className={cn(num, "text-xs font-semibold")}>{units.toLocaleString()}</TableCell>
              <TableCell />
              <TableCell className={cn(num, "text-xs font-semibold")}>{formatCurrency(total)}</TableCell>
            </TableTotalsRow>
          </TableFooter>
        </Table>
      )}
    </ReportCard>
  );
}

function GroupRows({ g, money, onOpenSku }: {
  g: { sku: string; batches: { b: ReturnType<typeof batchesOf>[number]; left: number; value: number }[]; units: number; value: number };
  money: (n: number) => string;
  onOpenSku: (sku: string) => void;
}) {
  const { formatCurrency } = useCurrency();
  return (
    <>
      <TableRow className="cursor-pointer bg-muted/40 hover:bg-muted/60" onClick={() => onOpenSku(g.sku)}>
        <TableCell><SkuCell sku={g.sku} /></TableCell>
        <TableCell><MethodChip method="FIFO" /></TableCell>
        <TableCell />
        <TableCell className={cn(num, "text-xs font-semibold")}>{g.units.toLocaleString()}</TableCell>
        <TableCell />
        <TableCell className={cn(num, "text-xs font-semibold")}>{formatCurrency(g.value)}</TableCell>
      </TableRow>
      {g.batches.map(({ b, left, value }) => (
        <TableRow key={b.id}>
          <TableCell className="text-xs text-foreground"><span className="ml-[42px] inline-block">{b.ref}</span></TableCell>
          <TableCell className="whitespace-nowrap text-xs">{fmtDate(b.received)}</TableCell>
          <TableCell className={cn(num, "text-xs")}>{b.qty.toLocaleString()}</TableCell>
          <TableCell className={cn(num, "text-xs")}>{left.toLocaleString()}</TableCell>
          <TableCell className={cn(num, "text-xs")}>{money(unitCost(b))}</TableCell>
          <TableCell className={cn(num, "text-xs")}>{formatCurrency(value)}</TableCell>
        </TableRow>
      ))}
    </>
  );
}

type DailyMetric = "net" | "cogs" | "returns" | "shrinkage";
const DAILY_METRICS: { value: DailyMetric; label: string; color: string }[] = [
  { value: "net", label: "Net COGS", color: "hsl(var(--primary))" },
  { value: "cogs", label: "COGS", color: "hsl(var(--caution-600))" },
  { value: "returns", label: "Returns", color: "hsl(284 30% 52%)" },
  { value: "shrinkage", label: "Shrinkage", color: "hsl(var(--warning))" },
];

export function DailyCogsTab({ from, to, search, rules }: { from: string; to: string; search: string; rules: FilterRule[] }) {
  const { pricing } = useCogs();
  const { formatCurrency } = useCurrency();
  const [metric, setMetric] = useState<DailyMetric>("net");
  const skus = useMemo(() => {
    const picked = cogsSkus.filter((s) => matchSearch(s.sku, search) && matchesFilters(s, rules, { SKU: (x) => x.sku, Product: (x) => x.name })).map((s) => s.sku);
    return picked.length === cogsSkus.length ? undefined : picked.length ? picked : ["__none__"];
  }, [search, rules]);
  const rows = useMemo(() => dailyCogs(pricing, from, to, skus), [pricing, from, to, skus]);
  const m = DAILY_METRICS.find((x) => x.value === metric)!;
  const totals = rows.reduce((t, r) => ({ cogs: t.cogs + r.cogs, returns: t.returns + r.returns, shrinkage: t.shrinkage + r.shrinkage, net: t.net + r.net }), { cogs: 0, returns: 0, shrinkage: 0, net: 0 });
  const chart = rows.map((r) => ({ ...r, label: fmtDate(r.date, false) }));
  const tableRows = rows.filter((r) => r.hasEvents).reverse();
  return (
    <ReportCard>
      <div className="border-b border-border px-5 pb-3 pt-4">
        <ChartBar
          title="Daily COGS"
          context={`${fmtDate(from)} – ${fmtDate(to)}${skus ? ` · ${skus[0] === "__none__" ? 0 : skus.length} SKU${skus.length === 1 ? "" : "s"}` : " · all SKUs"}`}
          info="Net COGS = COGS − returns credited + shrinkage. Days are Pacific time; Profitability uses UTC days, so a monthly total can differ by a unit or two. Per-order COGS always matches."
          controls={<BarSegmented<DailyMetric> value={metric} onChange={setMetric} items={DAILY_METRICS.map((x) => ({ value: x.value, label: x.label }))} />}
        />
        <div className="mt-3 h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" minTickGap={24} />
              <YAxis {...VALUE_AXIS} tickFormatter={(v: number) => formatCurrency(v, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} />
              <Tooltip
                contentStyle={chartTooltipStyle}
                cursor={CURSOR_BAND}
                formatter={(v: number, _n, item) => [(item?.payload as { hasEvents?: boolean })?.hasEvents ? formatCurrency(v) : `${formatCurrency(0)} · no sales or returns`, m.label]}
              />
              <Bar dataKey={metric} {...barSeries(m.color)} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Date</TableHead>
            <TableHead className={num}>COGS</TableHead>
            <TableHead className={num}>Returns credited</TableHead>
            <TableHead className={num}>Shrinkage</TableHead>
            <TableHead className={num}>Net COGS</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tableRows.map((r) => (
            <TableRow key={r.date}>
              <TableCell className="whitespace-nowrap text-xs">{fmtDate(r.date)}</TableCell>
              <TableCell className={cn(num, "text-xs")}>{formatCurrency(r.cogs)}</TableCell>
              <TableCell className={cn(num, "text-xs", r.returns > 0 && "text-foreground")}>{r.returns ? `−${formatCurrency(r.returns)}` : <span className="text-faint">—</span>}</TableCell>
              <TableCell className={cn(num, "text-xs")}>{r.shrinkage ? formatCurrency(r.shrinkage) : <span className="text-faint">—</span>}</TableCell>
              <TableCell className={cn(num, "text-xs font-semibold text-foreground")}>{formatCurrency(r.net)}</TableCell>
            </TableRow>
          ))}
          {tableRows.length === 0 && (
            <TableRow className="hover:bg-transparent"><TableCell colSpan={5} className="py-10 text-center text-xs text-muted-foreground">No sales or returns in this date range.</TableCell></TableRow>
          )}
        </TableBody>
        <TableFooter data-totals-foot>
          <TableTotalsRow>
            <TableCell className="text-xs font-semibold">Total · {rows.length} days</TableCell>
            <TableCell className={cn(num, "text-xs font-semibold")}>{formatCurrency(totals.cogs)}</TableCell>
            <TableCell className={cn(num, "text-xs font-semibold")}>{totals.returns ? `−${formatCurrency(totals.returns)}` : "—"}</TableCell>
            <TableCell className={cn(num, "text-xs font-semibold")}>{formatCurrency(totals.shrinkage)}</TableCell>
            <TableCell className={cn(num, "text-xs font-semibold")}>{formatCurrency(totals.net)}</TableCell>
          </TableTotalsRow>
        </TableFooter>
      </Table>
      <div className="px-5 py-3 text-2xs text-faint">Days without sales or returns are left out of the table and drawn as 0 in the chart. Days are Pacific time.</div>
    </ReportCard>
  );
}
