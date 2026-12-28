import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field } from "@/components/kit/Field";
import { AXIS, CURSOR_BAND, ChartTooltip, GRID, VALUE_AXIS, barSeries } from "@/components/charts/theme";
import { CueSwatch, useSeriesCues } from "@/components/charts/cues";
import { CardSeriesContext } from "@/components/charts/seriesContext";
import { CreditsMeter } from "@/components/billing/CreditsMeter";
import { fmtDate, useBilling, type AutoTopUp } from "@/contexts/BillingContext";
import { CREDIT_FEATURES, TOP_UPS, money } from "@/data/billingPlans";
import { VIZ } from "@/lib/constants/metrics";
import { toast } from "@/lib/toast";
import type { BillingActions } from "@/components/billing/BillingOverview";
import { cn } from "@/lib/utils";

/** What credits went on, in the palette's fixed order. */
const FEATURE_COLORS: Record<(typeof CREDIT_FEATURES)[number], string> = {
  "Ann chat": VIZ.violet,
  Signals: VIZ.teal,
  "Briefs & reports": VIZ.orange,
  "Automations & campaigns": VIZ.magenta,
};

const KIND_LABEL = { grant: "Monthly credits", topup: "Top-up", usage: "Used", expiry: "Expired", rollover: "Rolled over" } as const;

/** Usage & credits: the balance, a 30-day chart of what credits went on, auto top-up, and the credit history. */
export function BillingUsage({ a }: { a: BillingActions }) {
  const b = useBilling();
  const cueAt = useSeriesCues();
  const [auto, setAuto] = useState<AutoTopUp>(b.autoTopUp);
  const [capError, setCapError] = useState<string | null>(null);
  const dirty = JSON.stringify(auto) !== JSON.stringify(b.autoTopUp);

  const data = useMemo(
    () => b.usage.map((d) => ({ label: new Date(d.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }), ...d.byFeature })),
    [b.usage],
  );
  const totals = useMemo(() => {
    const t = Object.fromEntries(CREDIT_FEATURES.map((f) => [f, 0])) as Record<string, number>;
    b.usage.forEach((d) => CREDIT_FEATURES.forEach((f) => (t[f] += d.byFeature[f])));
    return t;
  }, [b.usage]);
  const used = Object.values(totals).reduce((s, n) => s + n, 0);
  const pack = TOP_UPS.find((p) => p.credits === auto.pack) ?? TOP_UPS[1];

  const saveAuto = () => {
    if (auto.enabled && auto.monthlyCap < pack.price) {
      setCapError(`Set it to at least ${money(pack.price)}, the price of one pack`);
      return;
    }
    b.setAutoTopUp(auto);
    toast.success(auto.enabled ? "Auto top-up is on" : "Auto top-up is off", {
      description: auto.enabled ? `We'll add ${pack.credits.toLocaleString()} credits when you fall to ${auto.threshold}, up to ${money(auto.monthlyCap)} a month.` : "Ann pauses paid actions when you run out, until you top up.",
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Balance</h2>
            <Button size="sm" onClick={a.buyCredits}>Buy credits</Button>
          </div>
          <CreditsMeter credits={b.credits} />
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="auto-topup" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Auto top-up</h2>
            <Switch aria-labelledby="auto-topup" checked={auto.enabled} onCheckedChange={(v) => setAuto({ ...auto, enabled: v })} />
          </div>
          <div className={cn("grid grid-cols-2 gap-3", !auto.enabled && "opacity-60")}>
            <Field label="When credits fall to">
              <Select value={String(auto.threshold)} onValueChange={(v) => setAuto({ ...auto, threshold: Number(v) })} disabled={!auto.enabled}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{[25, 50, 100, 200].map((n) => <SelectItem key={n} value={String(n)}>{n} credits</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Add">
              <Select value={String(auto.pack)} onValueChange={(v) => setAuto({ ...auto, pack: Number(v) })} disabled={!auto.enabled}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TOP_UPS.map((p) => <SelectItem key={p.credits} value={String(p.credits)}>{p.credits.toLocaleString()} · {money(p.price)}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Spend at most" hint="a month" error={capError} className="col-span-2">
              <Input
                inputMode="numeric"
                value={String(auto.monthlyCap)}
                disabled={!auto.enabled}
                onChange={(e) => { setCapError(null); setAuto({ ...auto, monthlyCap: Number(e.target.value.replace(/\D/g, "")) || 0 }); }}
              />
            </Field>
          </div>
          <div className="mt-3 flex justify-end">
            <Button size="sm" variant={dirty ? "default" : "outline"} disabled={!dirty} onClick={saveAuto}>Save</Button>
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground">Credits used, last 30 days</h2>
          <p className="text-sm tabular-nums text-muted-foreground"><span className="font-semibold text-foreground">{used.toLocaleString()}</span> credits</p>
        </div>
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {CREDIT_FEATURES.map((f, i) => (
            <li key={f} className="flex items-center gap-1.5">
              {cueAt(i) ? <CueSwatch color={FEATURE_COLORS[f]} cue={cueAt(i)!} bar /> : <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: FEATURE_COLORS[f] }} />}
              <span className="text-foreground">{f}</span>
              <span className="tabular-nums text-muted-foreground">{totals[f].toLocaleString()}</span>
            </li>
          ))}
        </ul>
        <div className="h-56">
          <CardSeriesContext.Provider value={{ keys: [...CREDIT_FEATURES], bar: true }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis {...AXIS} dataKey="label" interval="preserveStartEnd" minTickGap={24} />
              <YAxis {...VALUE_AXIS} allowDecimals={false} />
              <Tooltip
                cursor={CURSOR_BAND}
                content={<ChartTooltip valueOf={(_k: string, v: number) => `${v} credits`} />}
              />
              {CREDIT_FEATURES.map((f, i) => {
                const s = barSeries(FEATURE_COLORS[f], cueAt(i));
                return (
                  <Bar
                    key={f}
                    dataKey={f}
                    stackId="credits"
                    {...s}
                    stroke="hsl(var(--card))"
                    strokeWidth={1}
                    radius={i === CREDIT_FEATURES.length - 1 ? s.radius : [0, 0, 0, 0]}
                  />
                );
              })}
            </BarChart>
          </ResponsiveContainer>
          </CardSeriesContext.Provider>
        </div>
      </section>

      <section data-table-frame className="rounded-xl border border-border bg-card">
        <div className="px-5 pb-2 pt-4">
          <h2 className="text-sm font-semibold text-foreground">Credit history</h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-card hover:bg-card">
              <TableHead>Date</TableHead>
              <TableHead>What</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Credits</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...b.history].sort((x, y) => +new Date(y.date) - +new Date(x.date)).map((h) => (
              <TableRow key={h.id}>
                <TableCell className="text-foreground">{fmtDate(h.date)}</TableCell>
                <TableCell className="text-foreground">{h.label}</TableCell>
                <TableCell className="text-muted-foreground">{KIND_LABEL[h.kind]}</TableCell>
                <TableCell className={cn("text-right tabular-nums", h.credits > 0 ? "text-success" : "text-foreground")}>
                  {h.credits > 0 ? "+" : "−"}{Math.abs(h.credits).toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
