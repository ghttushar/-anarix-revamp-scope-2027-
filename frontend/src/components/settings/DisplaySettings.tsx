import { useEffect, useId, useState } from "react";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { useSeriesCues } from "@/components/charts/cues";
import { ChartLegend } from "@/components/charts/ChartCard";
import { CardSeriesContext } from "@/components/charts/seriesContext";
import { AXIS, VALUE_AXIS, compactCurrency, lineSeries } from "@/components/charts/theme";
import { ToneMark, type MarkTone } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { DeltaBadge } from "@/components/ui/delta-badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { COLOUR_MODES, setColourMode, setHighContrast, setPatterns, useColourMode, useHighContrast, usePatterns, type ColourMode } from "@/lib/colourMode";
import { METRIC_COLORS } from "@/lib/constants/metrics";
import { setTableLines, useTableLines } from "@/lib/tableLines";
import { DEFAULT_UI_SCALE, UI_SCALES, setUiScale, useUiScale } from "@/lib/uiScale";
import { cn } from "@/lib/utils";

const DEFAULT_STEP = UI_SCALES.indexOf(DEFAULT_UI_SCALE);

/** Preferences › General: how large the whole app is drawn. */
export function InterfaceSizeSetting() {
  const size = useUiScale();
  const [step, setStep] = useState<number>(UI_SCALES.indexOf(size));
  useEffect(() => setStep(UI_SCALES.indexOf(size)), [size]);
  const shown = UI_SCALES[step];

  return (
    <section className="space-y-4" id="interface-size">
      <div>
        <h2 className="font-heading text-base font-medium text-foreground">Interface size</h2>
        <p className="text-sm text-muted-foreground">Makes everything smaller or larger: text, numbers, icons, buttons and the sidebar</p>
      </div>
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="mb-4 flex h-8 items-center justify-between gap-3">
          <p className="text-sm font-medium tabular-nums text-foreground" aria-live="polite">
            {shown}%{shown === DEFAULT_UI_SCALE && <span className="font-normal text-muted-foreground"> · Default</span>}
          </p>
          {size !== DEFAULT_UI_SCALE && <Button size="sm" variant="ghost" onClick={() => setUiScale(DEFAULT_UI_SCALE)}>Reset to default</Button>}
        </div>
        <div className="flex items-center gap-4">
          <span aria-hidden className="w-4 shrink-0 text-center text-xs font-medium text-muted-foreground">A</span>
          <div className="min-w-0 flex-1">
            {/* The size changes on release, not while dragging: the slider would move away from the pointer otherwise. */}
            <Slider
              min={0}
              max={UI_SCALES.length - 1}
              step={1}
              value={[step]}
              onValueChange={([v]) => setStep(v)}
              onValueCommit={([v]) => setUiScale(UI_SCALES[v])}
              thumbLabel="Interface size"
              thumbValueText={`${shown}%`}
            />
            {/* 10px each side: the thumb's centre stops half its width short of the track's ends */}
            <div aria-hidden className="mt-2 flex justify-between px-[10px]">
              {UI_SCALES.map((s, i) => (
                <span key={s} className="flex w-0 flex-col items-center gap-1">
                  <span className={cn("h-1.5 w-px", i === DEFAULT_STEP ? "bg-foreground" : "bg-line-strong")} />
                  <span className={cn("text-2xs tabular-nums", i === step ? "font-medium text-foreground" : "text-muted-foreground")}>{s}%</span>
                </span>
              ))}
            </div>
          </div>
          <span aria-hidden className="w-4 shrink-0 text-center text-xl font-medium text-muted-foreground">A</span>
        </div>
      </div>
    </section>
  );
}

/** Preferences › General: how tables are drawn. */
export function TableSetting() {
  const lines = useTableLines();
  return (
    <section className="space-y-4" id="tables">
      <div>
        <h2 className="font-heading text-base font-medium text-foreground">Tables</h2>
        <p className="text-sm text-muted-foreground">Applies to every table in the app</p>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-card [&>label]:border-t-0">
        <Option title="Vertical lines" hint="Draws a line between columns. Row lines always stay." checked={lines} onChange={setTableLines} />
      </div>
    </section>
  );
}

/** Preferences › General: the app's colours for the person's eyes, with high contrast and patterns usable in any of them. */
export function ColourModeSetting() {
  const mode = useColourMode();
  const patterns = usePatterns();
  const highContrast = useHighContrast();
  const id = useId();

  return (
    <section className="space-y-4" id="colour-mode">
      <div>
        <h2 id={`${id}-title`} className="font-heading text-base font-medium text-foreground">Colour mode</h2>
        <p className="text-sm text-muted-foreground">Changes the app's colours to suit your eyes, in light and dark</p>
      </div>
      <div className="rounded-lg border border-border bg-card">
        <RadioGroup value={mode} onValueChange={(v) => setColourMode(v as ColourMode)} aria-labelledby={`${id}-title`} className="gap-0 divide-y divide-border">
          {COLOUR_MODES.map((m) => (
            <label key={m.id} htmlFor={`${id}-${m.id}`} className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors first:rounded-t-lg hover:bg-hover">
              <RadioGroupItem id={`${id}-${m.id}`} value={m.id} aria-describedby={`${id}-${m.id}-hint`} className="shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground">{m.label}</span>
                <span id={`${id}-${m.id}-hint`} className="block text-xs text-muted-foreground">{m.hint}</span>
              </span>
            </label>
          ))}
        </RadioGroup>
        <Option title="High contrast" hint="Stronger text, outlines and chart colours. Works with every mode." checked={highContrast} onChange={setHighContrast} />
        <Option
          title="Patterns and markers"
          hint="Line styles, markers, bar patterns and status shapes, so nothing depends on colour alone. Works with every mode."
          checked={patterns}
          onChange={setPatterns}
        />
        <Preview />
      </div>
    </section>
  );
}

function Option({ title, hint, checked, onChange }: { title: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-border px-4 py-3 transition-colors hover:bg-hover">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </label>
  );
}

const DAYS = Array.from({ length: 24 }, (_, i) => ({
  day: `Nov ${i + 1}`,
  gmv: 5200 + 900 * Math.sin(i / 2.6) + i * 40,
  authSales: 4300 + 700 * Math.sin(i / 2.2 + 1) + i * 25,
  netProfit: 2500 + 500 * Math.cos(i / 2.9) + i * 12,
  adCost: 1500 + 350 * Math.sin(i / 1.8 + 2),
}));
const LINES = [
  { key: "gmv", label: "GMV", color: METRIC_COLORS.gmv },
  { key: "authSales", label: "Auth Sales", color: METRIC_COLORS.authSales },
  { key: "netProfit", label: "Net Profit", color: METRIC_COLORS.netProfit },
  { key: "adCost", label: "Ad Cost", color: METRIC_COLORS.adCost },
];
const KPIS = [
  { label: "Revenue", value: "$84,210", delta: 12.4 },
  { label: "Net profit", value: "$18,930", delta: -6.8 },
];
const STATUSES: [MarkTone, string][] = [["positive", "Live"], ["warning", "Out of budget"], ["danger", "Failed"], ["primary", "Scheduled"], ["neutral", "Paused"]];

/** The app's own parts with sample figures, so a choice shows what it does before leaving the page. */
function Preview() {
  const cueAt = useSeriesCues();
  return (
    <div className="space-y-4 border-t border-border p-4" data-display-preview>
      <p className="text-xs text-muted-foreground">Preview with sample figures</p>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        {KPIS.map((k) => (
          <div key={k.label}>
            <p className="text-2xs text-muted-foreground">{k.label}</p>
            <div className="flex items-baseline gap-2">
              <p className="text-base font-semibold tabular-nums text-foreground">{k.value}</p>
              <DeltaBadge value={k.delta} />
            </div>
          </div>
        ))}
        <div className="flex flex-wrap gap-x-4 gap-y-2 pb-1">{STATUSES.map(([tone, label]) => <ToneMark key={label} status={label} label={label} tone={tone} />)}</div>
      </div>
      <CardSeriesContext.Provider value={{ keys: LINES.map((l) => l.key), bar: false }}>
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={DAYS} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
            <XAxis {...AXIS} dataKey="day" minTickGap={30} />
            <YAxis {...VALUE_AXIS} tickFormatter={compactCurrency} />
            {LINES.map((l, i) => <Line key={l.key} dataKey={l.key} {...lineSeries(l.color, cueAt(i))} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
        <ChartLegend items={LINES} />
      </CardSeriesContext.Provider>
    </div>
  );
}
