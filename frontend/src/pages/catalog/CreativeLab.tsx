import { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { FilterButton } from "@/components/bars";
import { EmptyState } from "@/components/kit";
import { usePersistentState } from "@/hooks/usePersistentState";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { matchesFilters, type FilterGetters, type FilterRule } from "@/lib/tableFilters";
import { OPPORTUNITY_LABEL, opportunities, opportunityFor } from "@/data/mockCreativeLab";
import { LegacyPage } from "@legacy/shell/legacy-page";
import { SplitPage } from "@legacy/app/components/signals/common/split-page";
import { useResizableColumn, ResizeHandle } from "@legacy/app/components/signals/common/resizable-column";
import { CollapsedPeek, PEEK_SLIVER_WIDTH } from "@legacy/app/components/signals/common/collapsed-peek";
import { OpportunityList } from "@/components/creative-lab/OpportunityList";
import { OpportunityDetail } from "@/components/creative-lab/OpportunityDetail";
import { StudioHome } from "@/components/creative-lab/StudioHome";
import { readLabStage } from "@/components/creative-lab/useLabState";
import { productOf, stageMeta } from "@/components/creative-lab/shared";
import type { Opportunity } from "@/types/creativeLab";

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;
const FIELDS = ["Stage", "Priority", "Opportunity", "Marketplace"];
const stageRule = (label: string): FilterRule => ({ id: `stage-${label}`, field: "Stage", operator: "is", value: label });
/** The list opens on what still needs planning; started work is one click away (remove the rule). */
const DEFAULT_RULES = [stageRule("To plan")];

/**
 * Catalog › Creative Lab, in the Signals frame: products on the left, the studio (or the open product's
 * plan → review → go live → measure) on the right. Search and filters sit in the page level metric bar.
 * `/catalog/creative-lab/:productId` opens with that product selected.
 */
export default function CreativeLab() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { marketplace } = useMarketplace();
  const isWalmart = marketplace === "walmart";
  const marketLabel = isWalmart ? "Walmart US" : "Amazon US";
  const listCol = useResizableColumn({ defaultWidth: 320, minWidth: 260, maxWidth: 480, collapseBelow: 160, collapsedWidth: PEEK_SLIVER_WIDTH });
  const [rules, setRules] = usePersistentState<FilterRule[]>("creative-lab:rules", DEFAULT_RULES);
  const [search, setSearch] = usePersistentState("creative-lab:search", "");
  const [stageVersion, setStageVersion] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Re-read each product's stage when the open one moves (plan approved, exported, live, verdict).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stageOf = useCallback((id: string) => readLabStage(id), [stageVersion]);
  const bumpStage = useCallback(() => setStageVersion((v) => v + 1), []);
  const onBusyChange = useCallback((busy: boolean) => setBusyId(busy ? productId ?? null : null), [productId]);

  const all = useMemo(() => {
    const list = [...opportunities].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || b.adSpend - a.adSpend);
    const linked = productId && !list.some((o) => o.productId === productId) ? opportunityFor(productId) : undefined;
    return linked ? [linked, ...list] : list;
  }, [productId]);

  const shown = useMemo(() => {
    const getters: FilterGetters<Opportunity> = {
      Stage: (o) => stageMeta(busyId === o.productId ? "rendering" : stageOf(o.productId)).label,
      Priority: (o) => o.priority,
      Opportunity: (o) => OPPORTUNITY_LABEL[o.kind],
      Marketplace: () => marketLabel,
    };
    const q = search.trim().toLowerCase();
    return all.filter((o) => {
      // The open product stays in the list while you work on it, even once it moves out of the filtered stage.
      if (o.productId === productId) return true;
      const p = productOf(o.productId);
      if (q && !`${p?.name ?? ""} ${p?.itemId ?? ""} ${p?.sku ?? ""}`.toLowerCase().includes(q)) return false;
      return matchesFilters(o, rules, getters);
    });
  }, [all, rules, search, stageOf, busyId, marketLabel, productId]);

  const select = (id: string) => navigate(`/catalog/creative-lab/${id}`, { replace: !!productId });
  const close = () => navigate("/catalog/creative-lab");
  const found = productId ? !!productOf(productId) && !!opportunityFor(productId) : false;
  const clearFilters = () => { setRules([]); setSearch(""); };

  const list = (
    <OpportunityList
      items={shown}
      stageOf={stageOf}
      selectedId={productId ?? null}
      busyId={busyId}
      onSelect={select}
      onClearFilters={clearFilters}
      marketLabel={marketLabel}
      width={listCol.width}
    />
  );

  const bar = (
    <AppTaskbar showDateRange search={{ value: search, onChange: setSearch, placeholder: "Search name, ID or SKU" }}>
      <FilterButton variant="chip" fields={FIELDS} value={rules} onChange={setRules} />
    </AppTaskbar>
  );

  return (
    <AppLayout fullBleed>
      <div className="relative h-full">
        <div className="absolute inset-0">
          <LegacyPage subHeader={false} fill themed>
            <SplitPage bar={bar}>
              {listCol.collapsed ? <CollapsedPeek col={listCol}>{list}</CollapsedPeek> : list}
              <div className="relative flex h-full min-w-0 flex-1">
                {!productId ? (
                  <StudioHome
                    items={all}
                    stageOf={stageOf}
                    busyId={busyId}
                    isWalmart={isWalmart}
                    onOpen={select}
                    onShowStage={(label) => setRules([stageRule(label)])}
                    onStageChange={bumpStage}
                  />
                ) : found ? (
                  <OpportunityDetail
                    key={productId}
                    productId={productId}
                    isWalmart={isWalmart}
                    marketLabel={marketLabel}
                    onClose={close}
                    onStageChange={bumpStage}
                    onBusyChange={onBusyChange}
                  />
                ) : (
                  <div className="flex flex-1 items-center justify-center rounded-[18px] border border-border bg-card">
                    <EmptyState kind="error" title="Product not found" tip="It may have been removed from the catalog." action={{ label: "Back to Creative Lab", onClick: close }} />
                  </div>
                )}
                <ResizeHandle dragHandleProps={listCol.dragHandleProps} active={listCol.dragging} side="left" />
              </div>
            </SplitPage>
          </LegacyPage>
        </div>
      </div>
    </AppLayout>
  );
}
