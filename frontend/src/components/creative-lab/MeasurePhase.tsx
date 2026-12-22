import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FlaskConical, RotateCcw, Sparkles, ThumbsUp, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BarSegmented } from "@/components/bars";
import { AXIS, CURSOR_LINE, GRID, VALUE_AXIS, lineSeries } from "@/components/charts/theme";
import { ChartBar, chartTooltipStyle } from "@/components/charts/ChartCard";
import { useCurrency } from "@/contexts/CurrencyContext";
import { toast } from "@/lib/toast";
import { measureContext, measureSeries } from "@/data/mockCreativeLab";
import type { MeasurePoint } from "@/types/creativeLab";
import { MEASURE_DAYS, daysLive, type LabState } from "./useLabState";
import { cn } from "@/lib/utils";
import { VIZ } from "@/lib/constants/metrics";

type MetricKey = "ctr" | "cvr" | "sales" | "tacos" | "profit";
const METRICS: { value: MetricKey; label: string; fmt: (n: number, c: (v: number) => string) => string; lowerBetter?: boolean }[] = [
  { value: "ctr", label: "CTR", fmt: (n) => `${n.toFixed(2)}%` },
  { value: "cvr", label: "CVR", fmt: (n) => `${n.toFixed(1)}%` },
  { value: "sales", label: "Sales", fmt: (n, c) => c(n) },
  { value: "tacos", label: "TACoS", fmt: (n) => `${n.toFixed(1)}%`, lowerBetter: true },
  { value: "profit", label: "Profit", fmt: (n, c) => c(n) },
];

const avg = (rows: MeasurePoint[], k: MetricKey) => (rows.length ? rows.reduce((s, r) => s + r[k], 0) / rows.length : 0);

/** The change in one metric's daily average: the 14 days before going live vs the first `days` after (percent). */
export function liftOf(productId: string, metric: MetricKey, days: number) {
  const data = measureSeries(productId);
  const b = avg(data.slice(0, MEASURE_DAYS), metric);
  const a = avg(data.slice(MEASURE_DAYS, MEASURE_DAYS + Math.max(1, Math.min(days, MEASURE_DAYS))), metric);
  return b ? ((a - b) / Math.abs(b)) * 100 : 0;
}

/**
 * Measure: counts from the day the images went live. For the first 14 days it collects (the early trend is dashed,
 * no verdict yet); then it gives a verdict with three ways forward: keep, roll back, or try another version.
 */
export function MeasurePhase({ lab, productId, isWalmart }: { lab: LabState; productId: string; isWalmart: boolean }) {
  const { formatCurrency } = useCurrency();
  const money = (n: number) => formatCurrency(n, { maximumFractionDigits: 0, minimumFractionDigits: 0 });
  const [metric, setMetric] = useState<MetricKey>("ctr");
  const day = Math.min(daysLive(lab.liveDate), MEASURE_DAYS);
  const collecting = day < MEASURE_DAYS;
  const full = useMemo(() => measureSeries(productId), [productId]);
  // Before: solid. After: only the days that have happened, dashed while it's still collecting.
  const data = useMemo(
    () => full.slice(0, MEASURE_DAYS + (collecting ? Math.max(day, 1) : MEASURE_DAYS)).map((p, i) => (
      i < MEASURE_DAYS
        ? { ...p, early: collecting && i === MEASURE_DAYS - 1 ? p[metric] : undefined }
        : { ...p, early: collecting ? p[metric] : undefined, [metric]: collecting ? undefined : p[metric] }
    )),
    [full, collecting, day, metric],
  );
  const m = METRICS.find((x) => x.value === metric)!;
  const before = full.slice(0, MEASURE_DAYS);
  const after = full.slice(MEASURE_DAYS, MEASURE_DAYS + Math.max(day, 1));
  const ctrLift = liftOf(productId, "ctr", day);
  const cvrLift = liftOf(productId, "cvr", day);
  const profitDelta = avg(after, "profit") - avg(before, "profit");
  const won = ctrLift > 3 && profitDelta > 0;
  const fmtDate = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const liveMs = lab.liveDate ? new Date(lab.liveDate + "T00:00:00").getTime() : Date.now();

  return (
    <div className="flex flex-col gap-[18px]">
      {collecting ? (
        <section className="rounded-lg border border-border px-3.5 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-foreground">Collecting data · day {day} of {MEASURE_DAYS}</span>
            <span className="ml-auto text-2xs text-muted-foreground">Live since {fmtDate(liveMs)} · version {lab.iteration}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(day / MEASURE_DAYS) * 100}%` }} />
          </div>
          <p className="mt-2 text-2xs text-muted-foreground">
            The early trend is dashed: a few days is too few to call. The verdict comes on {fmtDate(liveMs + MEASURE_DAYS * 864e5)}.
          </p>
        </section>
      ) : (
        <VerdictCard lab={lab} won={won} ctrLift={ctrLift} cvrLift={cvrLift} profitDelta={money(Math.abs(profitDelta))} profitUp={profitDelta >= 0} />
      )}

      <section className="overflow-hidden rounded-lg border border-border">
        <div className="px-3.5 pt-3">
          <ChartBar
            title="Before and after"
            context={collecting ? `14 days before · ${day} after` : "14 days either side"}
            info={`Observational, not an A/B test. ${measureContext.map((c) => `${c.label}: ${c.detail.toLowerCase()}`).join(". ")}.`}
            controls={<BarSegmented<MetricKey> value={metric} onChange={setMetric} items={METRICS.map((x) => ({ value: x.value, label: x.label }))} />}
          />
        </div>
        <div className="h-[220px] px-2 pb-2 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 12, right: 16, left: 4, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="day" {...AXIS} interval={3} />
              <YAxis {...VALUE_AXIS} tickFormatter={(v: number) => m.fmt(v, money)} />
              <Tooltip contentStyle={chartTooltipStyle} cursor={CURSOR_LINE} formatter={(v: number) => [m.fmt(v, money), m.label]} />
              <ReferenceLine x="D+1" stroke={VIZ.slate} strokeDasharray="4 4" label={{ value: "Images live", position: "insideTopRight", fontSize: 11, fill: VIZ.slate }} />
              <Line dataKey={metric} {...lineSeries(VIZ.violet)} connectNulls={false} />
              {collecting && <Line dataKey="early" {...lineSeries(VIZ.violet)} strokeDasharray="4 4" connectNulls={false} />}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-border bg-border sm:grid-cols-5">
          {METRICS.map((x) => {
            const b = avg(before, x.value);
            const a = avg(after, x.value);
            const d = b ? ((a - b) / Math.abs(b)) * 100 : 0;
            const good = x.lowerBetter ? d < 0 : d > 0;
            return (
              <div key={x.value} className={cn("bg-card px-3.5 py-2.5", metric === x.value && "bg-[hsl(var(--tint))]")}>
                <div className="text-2xs text-muted-foreground">{x.label}{collecting && " so far"}</div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">{x.fmt(a, money)}</div>
                <div className="text-2xs tabular-nums text-faint">
                  was {x.fmt(b, money)} · <span className={good ? "text-success" : "text-destructive-text"}>{d > 0 ? "+" : ""}{d.toFixed(1)}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="flex items-center gap-3 rounded-lg border border-border px-3.5 py-3">
        <FlaskConical className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-foreground">Want proof, not a trend? {isWalmart ? "Run a controlled test" : "Manage Your Experiments"}</div>
          <div className="mt-0.5 text-2xs text-muted-foreground">{isWalmart ? "Change one image at a time; hold ads and price steady" : "Brand-registered · main image · 4–10 weeks"}</div>
        </div>
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => prepareExperiment(isWalmart)}>{isWalmart ? "Save a test plan" : "Prepare experiment"}</Button>
      </section>
    </div>
  );
}

/** After 14 days: what happened, and the three ways forward. Once chosen, it says what was decided. */
function VerdictCard({ lab, won, ctrLift, cvrLift, profitDelta, profitUp }: { lab: LabState; won: boolean; ctrLift: number; cvrLift: number; profitDelta: string; profitUp: boolean }) {
  const sign = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
  const decided = lab.verdict;
  return (
    <section className={cn("overflow-hidden rounded-lg border-[1.5px]", won ? "border-success/50" : "border-border")}>
      <div className="flex items-start gap-3 px-3.5 py-3">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", won ? "bg-success-tint text-success" : "bg-muted text-muted-foreground")}>
          {won ? <Trophy className="h-4 w-4" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-foreground">
            {decided === "keep" ? `Kept · version ${lab.iteration}` : decided === "rollback" ? `Rolled back · version ${lab.iteration}` : won ? "The new gallery is winning" : "No clear lift"}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted-foreground">
            <span>CTR <b className={cn("font-semibold tabular-nums", ctrLift >= 0 ? "text-success" : "text-destructive-text")}>{sign(ctrLift)}</b></span>
            <span>CVR <b className={cn("font-semibold tabular-nums", cvrLift >= 0 ? "text-success" : "text-destructive-text")}>{sign(cvrLift)}</b></span>
            <span>Profit <b className={cn("font-semibold tabular-nums", profitUp ? "text-success" : "text-destructive-text")}>{profitUp ? "+" : "−"}{profitDelta}/day</b></span>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/40 px-3.5 py-2.5">
        {!decided && (
          <>
            <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs" onClick={() => { lab.setVerdict("keep"); toast.success("Kept the new gallery"); }}>
              <ThumbsUp className="h-3.5 w-3.5" aria-hidden /> Keep
            </Button>
            <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs" onClick={() => { lab.setVerdict("rollback"); toast.info("Marked for roll back", { description: "Restore the old images in the listing; they're in the export folder." }); }}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Roll back
            </Button>
          </>
        )}
        <span className="ml-auto text-2xs text-muted-foreground">{decided ? "Want a bigger lift? Try another version from the footer." : "Or try another version from the footer."}</span>
      </div>
    </section>
  );
}

/** Hand off to the marketplace's own testing. */
export function prepareExperiment(isWalmart: boolean) {
  toast.info(isWalmart ? "Test plan saved" : "Experiment draft prepared", {
    description: isWalmart ? "We'll remind you before you change anything else." : "Finish it in Seller Central › Manage Your Experiments.",
  });
}
