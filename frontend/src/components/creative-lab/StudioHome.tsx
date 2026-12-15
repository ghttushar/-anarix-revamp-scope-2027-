import { useMemo } from "react";
import { ArrowRight, Check, ImageIcon, Loader2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/kit";
import { useCurrency } from "@/contexts/CurrencyContext";
import { toast } from "@/lib/toast";
import scrollStyles from "@legacy/app/components/signals/alerts/alerts-scroll.module.scss";
import motion from "@legacy/app/components/signals/alerts/motion.module.scss";
import type { Opportunity } from "@/types/creativeLab";
import { MEASURE_DAYS, markLiveToday, readLabSummary, type LabStage } from "./useLabState";
import { liftOf } from "./MeasurePhase";
import { OpportunityChip, SlotImage, productOf, stageMeta } from "./shared";
import { cn } from "@/lib/utils";

type Summary = ReturnType<typeof readLabSummary>;
type Row = { opp: Opportunity; s: Summary };

/** The board's lanes, left to right: everything after "To plan" (that's the list and the Start next card). */
const LANES: { stage: LabStage; title: string; empty: string }[] = [
  { stage: "rendering", title: "Rendering", empty: "Nothing rendering" },
  { stage: "review", title: "Ready to review", empty: "No images waiting" },
  { stage: "live-wait", title: "Waiting to go live", empty: "Nothing exported yet" },
  { stage: "measuring", title: "Measuring", empty: "Nothing live yet" },
  { stage: "done", title: "Wins", empty: "No results yet" },
];

/**
 * Creative Lab's home when no product is open: a studio pipeline. Up top, what's at stake and the one product to
 * start next; below, a lane per stage so you can see where every gallery is and act on it from here.
 */
export function StudioHome({ items, stageOf, busyId, isWalmart, onOpen, onShowStage, onStageChange }: {
  items: Opportunity[];
  stageOf: (productId: string) => LabStage;
  busyId: string | null;
  isWalmart: boolean;
  onOpen: (productId: string) => void;
  /** Filter the list to one stage (a lane header). */
  onShowStage: (stageLabel: string) => void;
  onStageChange: () => void;
}) {
  const { formatCurrency } = useCurrency();
  const money = (n: number) => formatCurrency(n, { maximumFractionDigits: 0, minimumFractionDigits: 0 });

  // stageOf changes identity whenever a product moves, so the board re-reads then.
  const rows = useMemo<Row[]>(
    () => items.map((opp) => {
      const s = readLabSummary(opp.productId);
      return { opp, s: { ...s, stage: busyId === opp.productId ? "rendering" : stageOf(opp.productId) } };
    }),
    [items, stageOf, busyId],
  );
  const toPlan = rows.filter((r) => r.s.stage === "to-plan");
  const next = toPlan[0];
  const spendUnplanned = toPlan.reduce((sum, r) => sum + r.opp.adSpend, 0);
  const toReview = rows.reduce((n, r) => n + r.s.toReview, 0);
  const waitingLive = rows.filter((r) => r.s.stage === "live-wait").length;

  const markLive = (r: Row) => {
    markLiveToday(r.opp.productId);
    onStageChange();
    toast.success(`${productOf(r.opp.productId)?.name ?? "Product"} is live`, { description: `Measuring ${MEASURE_DAYS} days from today.` });
  };

  return (
    <div className={cn(scrollStyles.sleekScroll, motion.contentFadeIn, "flex h-full min-h-0 flex-1 flex-col overflow-y-auto rounded-[18px] border border-border bg-card")}>
      {/* Hero: what's at stake, what's waiting on you, and the one product to start next */}
      <div className="grid gap-4 border-b border-border px-6 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="flex flex-col justify-center">
          <div className="text-2xs font-semibold uppercase tracking-[0.1em] text-faint">Ad spend on unplanned galleries</div>
          <div className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-foreground">{money(spendUnplanned)}</div>
          <div className="mt-1.5 text-2xs text-muted-foreground">{toPlan.length} product{toPlan.length === 1 ? "" : "s"} still to plan · last 30 days</div>
        </div>
        <div className="flex flex-col justify-center border-border lg:border-l lg:pl-5">
          <div className="text-2xs font-semibold uppercase tracking-[0.1em] text-faint">Waiting on you</div>
          <div className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-foreground">{toReview + waitingLive}</div>
          <div className="mt-1.5 text-2xs text-muted-foreground">
            {toReview} image{toReview === 1 ? "" : "s"} to review · {waitingLive} {waitingLive === 1 ? "gallery" : "galleries"} to put live
          </div>
        </div>
        {next ? (
          <button
            type="button"
            onClick={() => onOpen(next.opp.productId)}
            className={cn(motion.cardHover, "group flex items-center gap-4 rounded-2xl border border-border bg-surface p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/40")}
          >
            <img src={productOf(next.opp.productId)?.image} alt="" className="h-16 w-16 shrink-0 rounded-lg bg-white object-contain ring-1 ring-border" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-2xs font-semibold uppercase tracking-[0.1em] text-primary-text">Start next</span>
                <OpportunityChip kind={next.opp.kind} />
              </div>
              <div className="mt-1 truncate text-sm font-semibold text-foreground">{productOf(next.opp.productId)?.name}</div>
              <div className="mt-0.5 line-clamp-2 text-2xs leading-relaxed text-muted-foreground">{next.opp.hypothesis}</div>
            </div>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:translate-x-0.5">
              <ArrowRight className="h-4 w-4" aria-hidden />
            </span>
          </button>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-3.5 text-2xs text-muted-foreground">
            <Check className="h-4 w-4 text-success" aria-hidden /> Every gallery has a plan. Pick up where the lanes below left off.
          </div>
        )}
      </div>

      {/* The pipeline */}
      <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto px-6 py-5">
        {LANES.map((lane) => {
          const laneRows = rows.filter((r) => r.s.stage === lane.stage);
          const meta = stageMeta(lane.stage);
          const empty = laneRows.length === 0;
          return (
            <section key={lane.stage} className={cn("flex min-w-0 flex-col rounded-2xl bg-muted/50 p-2", empty ? "w-[128px] shrink-0" : "min-w-[150px] flex-1 basis-0")}>
              <button
                type="button"
                onClick={() => onShowStage(meta.label)}
                title={`Show ${meta.label.toLowerCase()} products in the list`}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-hover"
              >
                <StatusDot tone={meta.tone} label={lane.title} className="min-w-0 truncate text-xs font-semibold" />
                <span className="ml-auto text-2xs tabular-nums text-faint">{laneRows.length}</span>
              </button>
              {empty ? (
                <div className="px-2 py-3 text-2xs text-faint">{lane.empty}</div>
              ) : (
                <div className="mt-1 flex flex-col gap-2">
                  {laneRows.map((r) => (
                    <LaneTile key={r.opp.productId} row={r} isWalmart={isWalmart} onOpen={() => onOpen(r.opp.productId)} onMarkLive={() => markLive(r)} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function LaneTile({ row, isWalmart, onOpen, onMarkLive }: { row: Row; isWalmart: boolean; onOpen: () => void; onMarkLive: () => void }) {
  const { opp, s } = row;
  const product = productOf(opp.productId);
  if (!product) return null;
  const lift = s.stage === "measuring" || s.stage === "done" ? liftOf(opp.productId, "ctr", s.stage === "done" ? MEASURE_DAYS : Math.max(1, s.day)) : 0;

  let line: React.ReactNode;
  if (s.stage === "rendering") {
    const done = Math.max(0, s.total - s.rendering);
    line = (
      <div>
        <div className="flex items-center gap-1.5 text-2xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin text-primary" aria-hidden /> {done} of {s.total} ready</div>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${s.total ? (done / s.total) * 100 : 0}%` }} /></div>
      </div>
    );
  } else if (s.stage === "review") {
    line = <div className="flex items-center gap-1.5 text-2xs text-muted-foreground"><ImageIcon className="h-3 w-3" aria-hidden /> {s.toReview ? `${s.toReview} image${s.toReview === 1 ? "" : "s"} to approve` : "Ready to export"}</div>;
  } else if (s.stage === "live-wait") {
    line = (
      <div className="flex items-center gap-2">
        <span className="text-2xs text-muted-foreground">{s.exported} exported</span>
        <Button size="sm" variant="outline" className="ml-auto h-6 px-2 text-2xs" onClick={(e) => { e.stopPropagation(); onMarkLive(); }}>Mark as live</Button>
      </div>
    );
  } else if (s.stage === "measuring") {
    line = (
      <div>
        <div className="flex items-center justify-between text-2xs text-muted-foreground">
          <span>Day {Math.min(s.day, MEASURE_DAYS)} of {MEASURE_DAYS}</span>
          <span className={cn("tabular-nums", lift >= 0 ? "text-success" : "text-destructive-text")}>CTR {lift >= 0 ? "+" : ""}{lift.toFixed(0)}% so far</span>
        </div>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-info-500" style={{ width: `${(Math.min(s.day, MEASURE_DAYS) / MEASURE_DAYS) * 100}%` }} /></div>
      </div>
    );
  } else {
    line = s.verdict === "rollback" ? (
      <div className="text-2xs text-muted-foreground">Rolled back · v{s.iteration}</div>
    ) : (
      <div className="flex items-center gap-1.5 text-2xs">
        <Trophy className="h-3 w-3 text-success" aria-hidden />
        <span className="font-semibold tabular-nums text-success">CTR {lift >= 0 ? "+" : ""}{lift.toFixed(0)}%</span>
        <span className="text-muted-foreground">· kept v{s.iteration}</span>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      aria-label={`Open ${product.name}`}
      className={cn(motion.cardHover, "cursor-pointer rounded-[14px] border border-border bg-surface p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-primary/40")}
    >
      {/* The gallery at a glance: the hero and two tiles */}
      <div className="grid grid-cols-[2fr_1fr] gap-1">
        <SlotImage src={product.image} slot="MAIN" className="row-span-2 ring-1 ring-border" />
        <SlotImage src={product.image} slot="PT01" index={0} />
        <SlotImage src={product.image} slot="PT02" index={1} />
      </div>
      <div className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-foreground">{product.name}</div>
      <div className="mb-2 mt-0.5 text-2xs text-faint">{isWalmart ? "Item" : "ASIN"} {product.itemId}</div>
      {line}
    </div>
  );
}
