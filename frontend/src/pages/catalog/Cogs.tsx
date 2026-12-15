import { useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, FileSpreadsheet, Layers, CalendarRange } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { FilterButton } from "@/components/bars";
import { EmptyState } from "@/components/kit";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { usePersistentState } from "@/hooks/usePersistentState";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { useAccounts } from "@/contexts/AccountContext";
import { useFilter } from "@/contexts/FilterContext";
import { matchesFilters, type FilterGetters, type FilterRule } from "@/lib/tableFilters";
import { FLAG_LABEL, flagsOf, isoOf, needsAttention, periodsOf, settingsOf } from "@/lib/cogs";
import { cogsSkus } from "@/data/mockCogs";
import type { CogsSku } from "@/types/cogs";
import { LegacyPage } from "@legacy/shell/legacy-page";
import { SplitPage } from "@legacy/app/components/signals/common/split-page";
import { useResizableColumn, ResizeHandle } from "@legacy/app/components/signals/common/resizable-column";
import { CollapsedPeek, PEEK_SLIVER_WIDTH } from "@legacy/app/components/signals/common/collapsed-peek";
import { CogsProvider, useCogs } from "@/components/cogs/CogsStore";
import { SkuList } from "@/components/cogs/SkuList";
import { SkuCostDetail } from "@/components/cogs/SkuCostDetail";
import { CogsUploadButton, MethodChangeButton } from "@/components/cogs/CogsActions";
import { DailyCogsTab, InventoryValueTab, NeedsAttentionTab } from "@/components/cogs/ReportTabs";

/**
 * Catalog › COGS: what each product cost, by dated period or by FIFO batch, and the four COGS reports.
 *   /catalog/cogs              Costs: SKUs on the left, the open SKU's method, periods or batches on the right
 *   /catalog/cogs/attention    Needs attention (missing or estimated cost)
 *   /catalog/cogs/inventory    Inventory value (FIFO stock left)
 *   /catalog/cogs/daily        Daily COGS
 * `?sku=` opens a SKU. Search and filters sit in the page level metric bar, as on Signals and Creative Lab.
 */

type Tab = "costs" | "attention" | "inventory" | "daily";
const TABS: Tab[] = ["costs", "attention", "inventory", "daily"];
const FIELDS: Record<Tab, string[]> = {
  costs: ["Method", "Flag", "Cost source"],
  attention: ["Flag", "Event type", "Method"],
  inventory: [],
  daily: ["SKU", "Product"],
};

export default function Cogs() {
  return (
    <CogsProvider>
      <CogsPage />
    </CogsProvider>
  );
}

function CogsPage() {
  const { tab: routeTab } = useParams<{ tab?: string }>();
  const tab: Tab = TABS.includes(routeTab as Tab) ? (routeTab as Tab) : "costs";
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const openSku = params.get("sku");
  const { marketplace } = useMarketplace();
  const { currentStore } = useAccounts();
  const { dateRange } = useFilter();
  const { data, pricing } = useCogs();
  const isAmazon = marketplace !== "walmart";
  const country = `${isAmazon ? "Amazon" : "Walmart"} ${currentStore?.region ?? "US"}`;
  const from = isoOf(dateRange.from);
  const to = isoOf(dateRange.to);

  const [search, setSearch] = usePersistentState(`cogs:${tab}:search`, "");
  const [rules, setRules] = usePersistentState<FilterRule[]>(`cogs:${tab}:rules`, []);
  const listCol = useResizableColumn({ defaultWidth: 320, minWidth: 260, maxWidth: 480, collapseBelow: 160, collapsedWidth: PEEK_SLIVER_WIDTH });

  const go = (t: Tab, sku?: string | null) => navigate(`/catalog/cogs${t === "costs" ? "" : `/${t}`}${sku ? `?sku=${encodeURIComponent(sku)}` : ""}`);
  const selectSku = (sku: string) => setParams({ sku }, { replace: !!openSku });
  const openFromReport = (sku: string) => go("costs", sku);

  const shown = useMemo(() => {
    const getters: FilterGetters<CogsSku> = {
      Method: (s) => (settingsOf(data, s.sku).method === "FIFO" ? "FIFO" : "Period"),
      Flag: (s) => flagsOf(pricing[s.sku]).map((f) => FLAG_LABEL[f]).join(", ") || "None",
      "Cost source": (s) => (settingsOf(data, s.sku).method === "FIFO" ? "Batches" : periodsOf(data, s.sku).length ? "Periods" : s.catalogCost != null ? "Catalog cost only" : "None"),
    };
    const q = search.trim().toLowerCase();
    return cogsSkus.filter((s) => {
      if (s.sku === openSku) return true;
      if (q && !`${s.name} ${s.sku} ${s.itemId}`.toLowerCase().includes(q)) return false;
      return matchesFilters(s, rules, getters);
    });
  }, [data, pricing, search, rules, openSku]);

  const attentionSkus = useMemo(() => new Set(needsAttention(pricing, from, to).map((r) => r.sku)).size, [pricing, from, to]);
  const sku = openSku ? cogsSkus.find((s) => s.sku === openSku) : undefined;

  const bar = (
    <AppTaskbar
      showDateRange={tab === "attention" || tab === "daily"}
      search={{ value: search, onChange: setSearch, placeholder: tab === "inventory" ? "Search products or SKUs" : "Search name, ID or SKU" }}
    >
      {FIELDS[tab].length > 0 && <FilterButton variant="chip" fields={FIELDS[tab]} value={rules} onChange={setRules} />}
      <span className="inline-flex h-8 items-center rounded-md px-2 text-2xs text-muted-foreground" title="Costs are kept per country. Switch it from the account switcher.">
        Editing <span className="mx-1 font-semibold text-foreground">{country}</span> costs
      </span>
      <div className="ml-auto flex items-center gap-1">
        <MethodChangeButton />
        <CogsUploadButton />
      </div>
    </AppTaskbar>
  );

  const tabs = (
    <UnderlineTabs sticky
      tabs={[
        { value: "costs", label: "Costs", count: cogsSkus.length },
        { value: "attention", label: "Needs attention", count: attentionSkus },
        { value: "inventory", label: "Inventory value" },
        { value: "daily", label: "Daily COGS" },
      ]}
      value={tab}
      onChange={(v) => go(v as Tab)}
    />
  );

  const list = (
    <SkuList items={shown} selected={openSku} onSelect={selectSku} onClearFilters={() => { setRules([]); setSearch(""); }} width={listCol.width} />
  );

  return (
    <AppLayout fullBleed>
      <div className="relative h-full">
        <div className="absolute inset-0">
          <LegacyPage subHeader={false} fill themed>
            <SplitPage bar={bar} tabs={tabs}>
              {tab === "costs" ? (
                <>
                  {listCol.collapsed ? <CollapsedPeek col={listCol}>{list}</CollapsedPeek> : list}
                  <div className="relative flex h-full min-w-0 flex-1">
                    {!openSku ? (
                      <CostsHome attention={attentionSkus} onAttention={() => go("attention")} onOpen={selectSku} />
                    ) : sku ? (
                      <SkuCostDetail key={sku.sku} sku={sku} country={country} isAmazon={isAmazon} onClose={() => setParams({})} />
                    ) : (
                      <div className="flex flex-1 items-center justify-center rounded-[18px] border border-border bg-card">
                        <EmptyState kind="error" title="SKU not found" tip="It isn't listed for this seller in this marketplace." action={{ label: "Back to COGS", onClick: () => setParams({}) }} />
                      </div>
                    )}
                    <ResizeHandle dragHandleProps={listCol.dragHandleProps} active={listCol.dragging} side="left" />
                  </div>
                </>
              ) : tab === "attention" ? (
                <NeedsAttentionTab from={from} to={to} search={search} rules={rules} onOpenSku={openFromReport} />
              ) : tab === "inventory" ? (
                <InventoryValueTab search={search} onOpenSku={openFromReport} />
              ) : (
                <DailyCogsTab from={from} to={to} search={search} rules={rules} />
              )}
            </SplitPage>
          </LegacyPage>
        </div>
      </div>
    </AppLayout>
  );
}

/** With no SKU open: how costs are set up, and where to start. */
function CostsHome({ attention, onAttention, onOpen }: { attention: number; onAttention: () => void; onOpen: (sku: string) => void }) {
  const { data, pricing } = useCogs();
  const onFifo = cogsSkus.filter((s) => settingsOf(data, s.sku).method === "FIFO").length;
  const noCost = cogsSkus.filter((s) => pricing[s.sku].currentCost == null);
  const methods = [
    { icon: CalendarRange, title: "Cost periods", count: cogsSkus.length - onFifo, body: "A cost from a date until the next one starts. Use it when a supplier changes price: past sales keep the old cost.", example: "$9 from Sep 1, then $12 from Oct 1" },
    { icon: Layers, title: "FIFO batches", count: onFifo, body: "Each shipment received with its own cost. Sales use up the oldest batch first, so profit follows what you actually paid.", example: "PO-1042: 60 units at $5.75, then 20 at $6.50" },
  ];
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-y-auto rounded-[18px] border border-border bg-card px-8 py-7">
      <div className="max-w-[720px]">
        <h2 className="text-[22px] font-semibold leading-tight text-foreground">What each product cost you</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">Profitability takes COGS off revenue. Give each SKU a cost by date or by shipment, and old sales stop drifting when prices change.</p>
      </div>
      <div className="mt-6 grid max-w-[880px] grid-cols-2 gap-4">
        {methods.map((m) => (
          <div key={m.title} className="rounded-[14px] border border-border p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary-text"><m.icon className="h-4 w-4" /></span>
              <span className="text-sm font-semibold text-foreground">{m.title}</span>
              <span className="ml-auto text-2xs text-muted-foreground">{m.count} SKU{m.count === 1 ? "" : "s"}</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{m.body}</p>
            <div className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-2xs text-foreground">{m.example}</div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid max-w-[880px] grid-cols-2 gap-4">
        <button type="button" onClick={onAttention} className="group flex items-center gap-4 rounded-[14px] border border-border p-5 text-left transition-colors hover:bg-hover">
          <div className="min-w-0 flex-1">
            <div className={attention ? "text-[22px] font-bold leading-none text-warning" : "text-[22px] font-bold leading-none text-success"}>{attention}</div>
            <div className="mt-1.5 text-xs font-medium text-foreground">SKUs need attention</div>
            <div className="mt-0.5 text-2xs text-muted-foreground">Missing or estimated cost in the date range</div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </button>
        <div className="flex items-center gap-4 rounded-[14px] border border-border p-5">
          <FileSpreadsheet className="h-5 w-5 shrink-0 text-muted-foreground" />
          <div className="text-2xs text-muted-foreground">
            <div className="text-xs font-medium text-foreground">Many SKUs?</div>
            Upload cost periods or batches as CSV from the upload button in the bar. Each file has a blank template.
          </div>
        </div>
      </div>
      {noCost.length > 0 && (
        <div className="mt-6 max-w-[880px]">
          <div className="text-xs font-semibold text-foreground">No cost entered</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {noCost.map((s) => (
              <button key={s.sku} type="button" onClick={() => onOpen(s.sku)} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-left hover:bg-hover">
                <img src={s.image} alt="" className="h-7 w-7 rounded bg-white object-contain ring-1 ring-border" />
                <span className="text-xs text-foreground">{s.sku}</span>
                <span className="text-2xs text-destructive">COGS counts as 0</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
