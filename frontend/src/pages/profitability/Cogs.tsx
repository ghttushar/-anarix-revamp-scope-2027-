import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { TriangleAlert } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { BarChip } from "@/components/bars";
import { CogsUploadButton } from "@/components/cogs/CogsActions";
import { useCogs } from "@/components/cogs/CogsStore";
import { DailyCogsTable, FLAG_ORDER, InventoryValueTable, NeedsAttentionTable, useValuation } from "@/components/cogs/CogsReports";
import { skuOf } from "@/components/cogs/shared";
import { SkuCostEditor } from "@/components/cogs/SkuCostEditor";
import { CogsTrendChart, TREND_SERIES } from "@/components/cogs/CogsCharts";
import { InlineKPIStrip } from "@/components/advertising/InlineKPIStrip";
import { VIZ } from "@/lib/constants/metrics";
import type { SkuPricing } from "@/types/cogs";
import { useCurrency } from "@/contexts/CurrencyContext";
import { usePersistentState } from "@/hooks/usePersistentState";
import { exportVisibleTable } from "@/lib/exportCsv";
import { FLAG_LABEL, TODAY, addDays, dailyCogs, isoOf, needsAttention } from "@/lib/cogs";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import type { CogsFlag, CogsMethod } from "@/types/cogs";

/*
  Profitability › COGS: a report page, top to bottom — the page bar (range + default method), four totals, the daily
  COGS chart, then the three reports as tabs over one table card. Needs attention is where costs get fixed: Fix unfolds
  the same in-row cost editor the Catalog uses. Costs themselves are edited per product in Catalog › Products.
*/

type Tab = "attention" | "valuation" | "daily";
type FlagView = "ALL" | CogsFlag;

const MAX_DAYS = 366;

type KpiKey = "net" | "cogs" | "returns" | "shrinkage" | "units" | "unpriced" | "avg";
const trendColor = (k: string) => TREND_SERIES.find((x) => x.key === k)?.color;
const KPI_METRICS: { key: KpiKey; label: string; format: "currency" | "number"; color?: string }[] = [
  { key: "net", label: "Net COGS", format: "currency", color: trendColor("net") },
  { key: "cogs", label: "COGS", format: "currency", color: trendColor("cogs") },
  { key: "returns", label: "Returns credited", format: "currency", color: trendColor("returns") },
  { key: "shrinkage", label: "Shrinkage", format: "currency", color: trendColor("shrinkage") },
  { key: "units", label: "Units sold", format: "number", color: VIZ.sky },
  { key: "unpriced", label: "Units missing a cost", format: "number", color: VIZ.sienna },
  { key: "avg", label: "Avg unit cost", format: "currency", color: VIZ.copper },
];

/** The range's COGS figures (the KPI strip), from the priced lines. */
function summarize(pricing: Record<string, SkuPricing>, from: string, to: string): Record<KpiKey, number> {
  const r: Record<KpiKey, number> = { net: 0, cogs: 0, returns: 0, shrinkage: 0, units: 0, unpriced: 0, avg: 0 };
  for (const p of Object.values(pricing)) {
    for (const l of p.lines) {
      if (l.event.date < from || l.event.date > to) continue;
      if (l.cls === "SHRINKAGE") r.shrinkage += l.amount;
      else if (l.amount >= 0) r.cogs += l.amount;
      else r.returns += -l.amount;
      if (l.cls === "COGS" && l.event.type === "SALE") {
        r.units += l.units;
        if (l.flag) r.unpriced += l.units;
      }
    }
  }
  r.net = r.cogs - r.returns + r.shrinkage;
  r.avg = r.units ? r.cogs / r.units : 0;
  return r;
}

export default function ProfitabilityCogs() {
  const { pricing: allPricing } = useCogs();
  const { formatCurrency } = useCurrency();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = usePersistentState<Tab>("/profitability/cogs:tab", "attention");
  const [range, setRange] = useState<{ from: Date; to: Date }>(() => ({ from: parseISO(addDays(TODAY, -29)), to: parseISO(TODAY) }));
  const [defaultMethod, setDefaultMethod] = usePersistentState<CogsMethod>("cogs:defaultMethod", "PERIOD");
  const [search, setSearch] = useState("");
  const [flagView, setFlagView] = useState<FlagView>("ALL");
  const [openSku, setOpenSku] = useState<string | null>(null);

  // From an order's cost breakdown (Profitability › Orders): ?sku=… opens that product's costs here.
  useEffect(() => {
    const sku = params.get("sku");
    if (!sku) return;
    setTab("attention");
    setSearch(sku);
    setOpenSku(sku);
    params.delete("sku");
    setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const from = isoOf(range.from);
  const to = isoOf(range.to);
  const days = differenceInCalendarDays(range.to, range.from) + 1;
  const tooLong = days > MAX_DAYS;

  const matches = (sku: string) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const s = skuOf(sku);
    return `${sku} ${s?.name ?? ""} ${s?.itemId ?? ""}`.toLowerCase().includes(q);
  };

  // The page search narrows everything on the page: KPIs, charts and the reports.
  const pricing = useMemo(() => {
    if (!search.trim()) return allPricing;
    return Object.fromEntries(Object.entries(allPricing).filter(([sku]) => matches(sku))) as Record<string, SkuPricing>;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allPricing, search]);
  const prevFrom = addDays(from, -days);
  const prevTo = addDays(from, -1);
  const kpiNow = useMemo(() => (tooLong ? null : summarize(pricing, from, to)), [pricing, from, to, tooLong]);
  const kpiPrev = useMemo(() => (tooLong ? null : summarize(pricing, prevFrom, prevTo)), [pricing, prevFrom, prevTo, tooLong]);
  const [kpiKeys, setKpiKeys] = usePersistentState<KpiKey[]>("/profitability/cogs:kpis", ["net", "cogs", "returns", "shrinkage", "unpriced"]);

  const attentionAll = useMemo(() => (tooLong ? [] : needsAttention(pricing, from, to)), [pricing, from, to, tooLong]);
  const attentionSearched = attentionAll;
  const attention = attentionSearched.filter((r) => flagView === "ALL" || r.flag === flagView);
  const daily = useMemo(() => (tooLong ? [] : dailyCogs(pricing, from, to)), [pricing, from, to, tooLong]);
  const valuation = useValuation(search);

  // The SKU asked for may have nothing flagged: show its editor above the table instead.
  const openWithoutRow = openSku && tab === "attention" && !attention.some((r) => r.sku === openSku) ? openSku : null;

  const kpiItems = kpiKeys.map((k) => {
    const m = KPI_METRICS.find((x) => x.key === k)!;
    return { label: m.label, value: kpiNow?.[k] ?? 0, previousValue: kpiPrev?.[k] ?? 0, format: m.format, color: m.color };
  });

  const flagCount = (f: CogsFlag) => attentionSearched.filter((r) => r.flag === f).length;

  return (
    <AppLayout>
      <div className="flex min-h-full flex-col space-y-6 pb-6">
        <PageHeader title="Profitability" accent="COGS" subtitle="What your products cost, and every sale still missing a cost" />

        <AppTaskbar
          search={{ value: search, onChange: setSearch, placeholder: "Search products, SKUs or item IDs…" }}
          showDateRange
          dateRangeOverride={range}
          onDateRangeOverrideChange={setRange}
          showRunButton
          onRun={() => mockRequest()}
        >
          <BarChip<CogsMethod>
            label="Default cost method"
            value={defaultMethod}
            onChange={(v) => { setDefaultMethod(v); toast.success(`New products start on ${v === "FIFO" ? "FIFO" : "Period"}`, { description: "Products you already set up keep their method." }); }}
            options={[
              { value: "PERIOD", label: "Period", description: "One cost from a date until the next" },
              { value: "FIFO", label: "FIFO", description: "Each shipment's own cost, oldest sold first" },
            ]}
          />
        </AppTaskbar>

        {/* The three reports sit right under the page bar; the KPIs and trend belong to Daily COGS only. */}
        <UnderlineTabs
          sticky
          tabs={[
            { value: "attention", label: "Needs attention", count: attentionAll.length },
            { value: "valuation", label: "Inventory value" },
            { value: "daily", label: "Daily COGS" },
          ]}
          value={tab}
          onChange={(v) => { setTab(v as Tab); setOpenSku(null); }}
        />

        {tooLong && (
          <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/[0.06] px-4 py-2.5 text-xs text-foreground">
            <TriangleAlert className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
            COGS reports cover up to {MAX_DAYS} days. This range is {days} days: pick a shorter one in the page bar.
          </div>
        )}

        {/* KPIs and the trend are one card, as on Campaign Manager: each KPI can be swapped for another COGS metric. */}
        {tab === "daily" && <div data-kpi-chart className="overflow-hidden rounded-lg border border-border bg-card">
          <InlineKPIStrip
            items={kpiItems}
            compareLabel={`previous ${days} days`}
            availableMetrics={KPI_METRICS.map((m) => ({ key: m.key, label: m.label, format: m.format, value: kpiNow?.[m.key] }))}
            onMetricChange={(i, key) => setKpiKeys((prev) => prev.map((k, j) => (j === i ? (key as KpiKey) : k)))}
          />
          <CogsTrendChart rows={tooLong ? [] : daily} context={`${days} days${search.trim() ? " · searched products" : " · all products"}`} className="rounded-none border-0 border-t" />
        </div>}


        <div className="space-y-3">
          <DataTableToolbar
            hideSearch
            searchValue={search}
            onSearchChange={setSearch}
            view={tab === "attention" ? {
              value: flagView,
              onChange: (v) => setFlagView(v as FlagView),
              items: [
                { value: "ALL", label: "All flags", count: attentionSearched.length },
                ...FLAG_ORDER.map((f) => ({ value: f, label: FLAG_LABEL[f], count: flagCount(f) })),
              ],
            } : undefined}
            tools={<CogsUploadButton />}
            onDownload={() => exportVisibleTable(null, `cogs-${tab}.csv`, `cogs-${tab}`)}
          />

          {openWithoutRow && skuOf(openWithoutRow) && (
            <NothingFlaggedEditor sku={openWithoutRow} onClose={() => setOpenSku(null)} />
          )}

          {tab === "attention" && (
            <NeedsAttentionTable rows={attention} openSku={openSku} onOpenSku={setOpenSku} filtered={!!search.trim() || flagView !== "ALL"} onClearSearch={() => { setSearch(""); setFlagView("ALL"); }} />
          )}
          {tab === "valuation" && <InventoryValueTable rows={valuation} filtered={!!search.trim()} onClearSearch={() => setSearch("")} />}
          {tab === "daily" && <DailyCogsTable rows={tooLong ? [] : daily} />}
        </div>
      </div>
    </AppLayout>
  );
}

function NothingFlaggedEditor({ sku, onClose }: { sku: string; onClose: () => void }) {
  const s = skuOf(sku)!;
  return (
    <div className="rounded-lg bg-muted/40 p-3">
      <p className="mb-2 px-1 text-2xs text-muted-foreground">Nothing is flagged for {s.name} in this range. Its costs:</p>
      <SkuCostEditor sku={s} onClose={onClose} />
    </div>
  );
}
