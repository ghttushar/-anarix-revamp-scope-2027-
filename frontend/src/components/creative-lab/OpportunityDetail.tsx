import { useEffect, useState } from "react";
import { ChevronDown, ClipboardList, Download, Images, LineChart, Loader2, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { JourneySteps, ReasonMark, WithReason, type JourneyStep } from "@/components/kit";
import { AanGlyph } from "@/components/aan/AanGlyph";
import { useCurrency } from "@/contexts/CurrencyContext";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { COST_PER_ASSET, opportunityFor } from "@/data/mockCreativeLab";
import { formatAlertValue } from "@legacy/app/components/signals/alerts/format-money";
import { DetailFooterBar } from "@legacy/app/components/signals/alerts/detail-footer-bar";
import { CloseIcon } from "@legacy/app/components/signals/alerts/icons";
import { RateResults } from "@legacy/app/components/signals/common/rate-results";
import scrollStyles from "@legacy/app/components/signals/alerts/alerts-scroll.module.scss";
import motion from "@legacy/app/components/signals/alerts/motion.module.scss";
import { MEASURE_DAYS, daysLive, useLabState, type LabPhase } from "./useLabState";
import { PlanPhase, planReason } from "./PlanPhase";
import { ReviewPhase } from "./ReviewPhase";
import { MeasurePhase } from "./MeasurePhase";
import { GoLivePhase, liveReason } from "./GoLivePhase";
import { OpportunityChip, PriorityChip, productOf } from "./shared";
import { cn } from "@/lib/utils";

const PHASES: { id: LabPhase; label: string; icon: typeof Images }[] = [
  { id: "plan", label: "Plan", icon: ClipboardList },
  { id: "review", label: "Review", icon: Images },
  { id: "live", label: "Go live", icon: Rocket },
  { id: "measure", label: "Measure", icon: LineChart },
];
const shortDate = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Creative Lab's right pane, laid out like an alert: header, Ann's analysis, the phase at hand, and a pinned footer. */
export function OpportunityDetail({ productId, isWalmart, marketLabel, onClose, onStageChange, onBusyChange }: {
  productId: string;
  isWalmart: boolean;
  marketLabel: string;
  onClose: () => void;
  onStageChange: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const lab = useLabState(productId, onStageChange);
  const product = productOf(productId);
  const opp = opportunityFor(productId);
  const { formatCurrency } = useCurrency();
  const [exporting, setExporting] = useState(false);

  useEffect(() => { onBusyChange(lab.generating); }, [lab.generating, onBusyChange]);

  if (!product || !opp) return null;

  const { phase, setPhase, assets, exported } = lab;
  const reachable: Record<LabPhase, boolean> = { plan: true, review: assets.length > 0, live: exported.length > 0, measure: !!lab.liveDate };
  const stepIndex = PHASES.findIndex((p) => p.id === phase);
  const approvedCount = assets.filter((a) => a.state === "ready" && a.approval === "approved").length;
  const day = Math.min(daysLive(lab.liveDate), MEASURE_DAYS);
  const toRender = lab.slots.filter((s) => lab.selected.includes(s.id)).length;
  const exportIds = assets.filter((a) => a.state === "ready" && a.approval === "approved" && !exported.includes(a.slotId)).map((a) => a.slotId);
  const mp = isWalmart ? "Walmart" : "Amazon";

  const runExport = async () => {
    setExporting(true);
    await mockRequest(undefined, 900);
    setExporting(false);
    lab.markExported(exportIds);
    toast.success(`Exported ${exportIds.length} image${exportIds.length === 1 ? "" : "s"}`, {
      description: `${product.sku}-creative.zip · named for ${mp} slots`,
    });
    setPhase("live");
  };

  // One primary action per phase, at the footer's far right; while it's blocked, the reason is on the button.
  let primary: { label: React.ReactNode; onClick: () => void; reason: string | null; menu?: boolean };
  if (phase === "plan") {
    primary = lab.planApproved && assets.length
      ? { label: "Review images", onClick: () => setPhase("review"), reason: null }
      : { label: `Generate ${toRender} image${toRender === 1 ? "" : "s"} · ${formatCurrency(toRender * COST_PER_ASSET[lab.quality])}`, onClick: lab.generate, reason: planReason(lab) };
  } else if (phase === "review") {
    primary = exportIds.length
      ? { label: <>{exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Download className="h-3.5 w-3.5" aria-hidden />} Export approved ({exportIds.length})</>, onClick: runExport, reason: null, menu: true }
      : exported.length
        ? { label: "Go live", onClick: () => setPhase("live"), reason: null }
        : { label: "Export approved", onClick: () => undefined, reason: lab.generating ? "Images are still rendering" : "Approve at least one image", menu: true };
  } else if (phase === "live") {
    primary = lab.liveDate
      ? { label: "See results", onClick: () => setPhase("measure"), reason: null }
      : { label: "Mark as live", onClick: lab.markLive, reason: liveReason(lab) };
  } else {
    primary = { label: "Try another version", onClick: lab.nextVersion, reason: day < MEASURE_DAYS ? `Wait for the verdict: day ${day} of ${MEASURE_DAYS}` : null };
  }
  const blocked = !!primary.reason || exporting;

  const stats = [
    { label: "Impressions", value: opp.impressions.toLocaleString(), bad: false },
    { label: "CTR", value: `${opp.ctr.toFixed(2)}%`, bad: opp.ctr < 0.6 },
    { label: "CVR", value: `${opp.cvr.toFixed(1)}%`, bad: opp.cvr < 6 },
    { label: "TACoS", value: `${opp.tacos.toFixed(1)}%`, bad: opp.tacos > 12 },
    { label: "Ad spend", value: formatCurrency(opp.adSpend, { maximumFractionDigits: 0, minimumFractionDigits: 0 }), bad: false },
  ];

  const summary: Record<LabPhase, string | null> = {
    plan: `${toRender} image${toRender === 1 ? "" : "s"}${lab.iteration > 1 ? ` · v${lab.iteration}` : ""}`,
    review: `${approvedCount} approved`,
    live: lab.liveDate ? shortDate(lab.liveDate) : `${exported.length} exported`,
    measure: lab.verdict === "keep" ? "Kept" : lab.verdict === "rollback" ? "Rolled back" : day < MEASURE_DAYS ? `Day ${day} of ${MEASURE_DAYS}` : "Verdict ready",
  };
  const steps: JourneyStep[] = PHASES.map((p, i) => {
    const Icon = p.icon;
    const graphic = <span className="ccd-jb-mark"><Icon className="h-3.5 w-3.5" aria-hidden /></span>;
    const go = reachable[p.id] ? () => setPhase(p.id) : undefined;
    if (i < stepIndex) return { id: p.id, label: p.label, state: "done", eyebrow: p.label, value: summary[p.id], graphic, onClick: go };
    if (i === stepIndex) return { id: p.id, label: p.label, state: "active", graphic };
    if (reachable[p.id]) return { id: p.id, label: p.label, state: "ahead", graphic, visited: true, onClick: go };
    return { id: p.id, label: p.label, state: "locked" };
  });

  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[18px] border border-border bg-card">
      <div key={productId} className={cn(scrollStyles.sleekScroll, motion.contentFadeIn, "min-h-0 flex-1 overflow-y-auto")}>
        {/* Header */}
        <div className="border-b border-muted px-6 py-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <PriorityChip priority={opp.priority} />
              <OpportunityChip kind={opp.kind} />
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-2xs text-muted-foreground">{marketLabel}</span>
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-2xs text-muted-foreground">{isWalmart ? "Item ID" : "ASIN"} {product.itemId}</span>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className={cn(motion.pressable, "flex shrink-0 rounded-md p-1 hover:bg-[hsl(var(--tint))]")}>
              <CloseIcon size={15} />
            </button>
          </div>
          <div className="flex items-start justify-between gap-6">
            <div className="flex min-w-0 gap-3">
              <img src={product.image} alt="" className="h-12 w-12 shrink-0 rounded-md bg-white object-contain ring-1 ring-border" />
              <div className="min-w-0">
                <h2 className="text-lg font-semibold leading-snug text-foreground">{product.name}</h2>
                <div className="mt-1 text-xs text-muted-foreground">{opp.category} · SKU {product.sku}</div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className={cn("text-2xl font-semibold leading-none tabular-nums", opp.contribution < 0 ? "text-destructive" : "text-success")}>{formatAlertValue(opp.contribution)}</div>
              <div className="mt-1 text-2xs text-faint">Contribution after ads</div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-[18px] px-6 py-[18px]">
          <div>
            <div className="mb-2 flex items-center gap-1.5">
              <AanGlyph className="h-3.5 w-3.5" staticEyes />
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">Ann's analysis</span>
            </div>
            <p className="text-[13px] leading-relaxed text-[hsl(var(--text-body))]">{opp.hypothesis}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-[hsl(var(--text-body))]">Shoppers ask: “{opp.shopperQuestion}”</p>
            <div className="mt-3 grid grid-cols-5 overflow-hidden rounded-lg border border-border">
              {stats.map((s, i) => (
                <div key={s.label} className={cn("px-3 py-2", i > 0 && "border-l border-border")}>
                  <div className="text-2xs text-muted-foreground">{s.label}</div>
                  <div className={cn("mt-0.5 text-sm font-semibold tabular-nums", s.bad ? "text-destructive-text" : "text-foreground")}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>

          {phase === "plan" && <PlanPhase lab={lab} product={product} />}
          {phase === "review" && <ReviewPhase lab={lab} product={product} isWalmart={isWalmart} />}
          {phase === "live" && <GoLivePhase lab={lab} product={product} isWalmart={isWalmart} />}
          {phase === "measure" && <MeasurePhase lab={lab} productId={productId} isWalmart={isWalmart} />}
        </div>
      </div>

      <DetailFooterBar>
        {/* Where you are (Campaign Creator's journey style); done steps summarise and take you back */}
        <JourneySteps compact steps={steps} ariaLabel={`${product.name}: step ${stepIndex + 1} of ${PHASES.length}`} className="min-w-0 flex-1" />

        <div className="ml-4 flex shrink-0 items-center gap-4">
          <RateResults key={productId} />
          <WithReason reason={primary.reason}>
            <div className="flex">
              <Button size="sm" className={cn("h-9 gap-1.5", primary.menu && "rounded-r-none")} disabled={blocked} onClick={primary.onClick}>
                <ReasonMark show={!!primary.reason} />
                {primary.label}
              </Button>
              {primary.menu && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" className="h-9 rounded-l-none border-l border-primary-foreground/20 px-2" aria-label="More export options" disabled={blocked}>
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem disabled>Publish to {mp} · coming later</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </WithReason>
        </div>
      </DetailFooterBar>
    </div>
  );
}
