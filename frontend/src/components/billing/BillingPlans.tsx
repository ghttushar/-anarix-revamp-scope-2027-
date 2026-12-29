import { useState } from "react";
import { Building2, Check, ChevronDown, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { BarSegmented } from "@/components/bars/BarSegmented";
import { SupportPanel } from "@/components/billing/SupportPanel";
import { fmtDate, useBilling } from "@/contexts/BillingContext";
import { AI_FEATURES, AI_TIERS, APP_TIERS, CREDIT_COSTS, ENTERPRISE, INCLUDED_CREDITS, aiPriceOf, money, tierIndex, type Cycle } from "@/data/billingPlans";
import type { BillingActions } from "@/components/billing/BillingOverview";
import { cn } from "@/lib/utils";

/** The comparison grid: one row per capability, a value or a tick per tier. */
const COMPARE: { label: string; values: (string | boolean)[] }[] = [
  { label: "Marketplace accounts", values: ["1", "5", "Unlimited", "Custom"] },
  { label: "Monthly ad spend", values: ["$25K", "$250K", "$1M", "Custom"] },
  { label: "Team members", values: ["3", "10", "Unlimited", "Unlimited"] },
  { label: "Glance, Signals, Profitability", values: [true, true, true, true] },
  { label: "Campaign Manager", values: [true, true, true, true] },
  { label: "Automations, Day Parting, Campaign Creator", values: [false, true, true, true] },
  { label: "Business Intelligence, COGS", values: [false, false, true, true] },
  { label: `Ann credits included / month`, values: [String(INCLUDED_CREDITS), String(INCLUDED_CREDITS), String(INCLUDED_CREDITS), "Custom"] },
  { label: "SSO, audit logs", values: [false, false, false, true] },
  { label: "Support", values: ["Email", "Priority", "Success manager", "Dedicated team"] },
];

/**
 * Plans: the billing cycle on top (yearly first, the saving in dollars), the three App tiers and Enterprise as cards,
 * then Ann Plus with its credits-a-month dropdown. Higher tiers get the main button; lower ones a quiet one.
 */
export function BillingPlans({ a }: { a: BillingActions }) {
  const b = useBilling();
  const { sub } = b;
  const [cycle, setCycle] = useState<Cycle>(sub.appCycle === "monthly" ? "yearly" : sub.appCycle);
  const [aiCredits, setAiCredits] = useState<number>(sub.aiCredits ?? 1000);
  const [aiCycle, setAiCycle] = useState<Cycle>(sub.aiCycle);
  const [support, setSupport] = useState(false);
  const curIdx = tierIndex(sub.appTier);
  const maxSave = Math.max(...APP_TIERS.map((t) => (t.monthly - t.yearly) * 12));

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">App plan</h2>
            <p className="text-sm text-muted-foreground">Everything in Anarix, sized to your stores. Upgrades start today; downgrades wait for {fmtDate(sub.appRenewsOn)}.</p>
          </div>
          <BarSegmented<Cycle>
            aria-label="Billing cycle"
            value={cycle}
            onChange={setCycle}
            items={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: `Yearly · save up to ${money(maxSave)}` }]}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {APP_TIERS.map((t, i) => {
            const isCurrent = t.id === sub.appTier && cycle === sub.appCycle;
            const sameTier = t.id === sub.appTier;
            const price = cycle === "yearly" ? t.yearly : t.monthly;
            const up = i > curIdx || (sameTier && cycle === "yearly" && sub.appCycle === "monthly");
            const scheduledHere = sub.appScheduled?.kind === "downgrade" && sub.appScheduled.toTier === t.id;
            return (
              <div
                key={t.id}
                className={cn(
                  "relative flex flex-col rounded-xl border bg-card p-5",
                  t.popular && !isCurrent ? "border-primary/50 ring-1 ring-primary/25" : "border-border",
                  isCurrent && "border-foreground/30",
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-foreground">{t.name}</h3>
                  {isCurrent ? <Badge variant="secondary">Current plan</Badge> : t.popular ? <Badge>Most popular</Badge> : null}
                </div>
                <p className="min-h-[2.5rem] text-xs text-muted-foreground">{t.tagline}</p>
                <p className="mt-3 text-sm text-muted-foreground">
                  <span className="text-2xl font-semibold tabular-nums text-foreground">{money(price)}</span>/mo
                </p>
                <p className="text-2xs text-muted-foreground">
                  {cycle === "yearly" ? <>{money(price * 12)} billed yearly · <span className="text-success">save {money((t.monthly - t.yearly) * 12)}</span></> : "Billed monthly"}
                </p>
                <ul className="my-4 flex-1 space-y-1.5">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-foreground"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> {f}</li>
                  ))}
                </ul>
                {isCurrent ? (
                  <Button variant="outline" disabled>Your plan</Button>
                ) : scheduledHere ? (
                  <Button variant="outline" onClick={() => b.undoScheduled("app")}>Cancel scheduled move</Button>
                ) : up ? (
                  <Button onClick={() => a.checkout(sameTier ? { appCycle: cycle } : { appTier: t.id, appCycle: cycle })}>
                    {sameTier ? "Switch to yearly" : `Upgrade to ${t.name}`}
                  </Button>
                ) : (
                  <Button variant="text" onClick={() => a.checkout(sameTier ? { appCycle: cycle } : { appTier: t.id, appCycle: cycle })}>
                    {sameTier ? "Switch to monthly" : `Downgrade to ${t.name}`}
                  </Button>
                )}
              </div>
            );
          })}

          <div className="flex flex-col rounded-xl border border-dashed border-border bg-card p-5">
            <div className="mb-1 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-base font-semibold text-foreground">{ENTERPRISE.name}</h3>
            </div>
            <p className="min-h-[2.5rem] text-xs text-muted-foreground">{ENTERPRISE.tagline}</p>
            <p className="mt-3 text-2xl font-semibold text-foreground">Custom</p>
            <p className="text-2xs text-muted-foreground">Priced for your stores and team</p>
            <ul className="my-4 flex-1 space-y-1.5">
              {ENTERPRISE.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-xs text-foreground"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> {f}</li>
              ))}
            </ul>
            <Button variant="outline" onClick={() => setSupport(true)}>Know more</Button>
          </div>
        </div>

        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="text" size="sm" className="group">
              Compare plans <ChevronDown className="ml-1 h-3.5 w-3.5 transition-transform duration-turn group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div data-table-frame className="mt-2 overflow-x-auto rounded-xl border border-border bg-card">
              <table className="pulse-table w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">Feature</th>
                    {[...APP_TIERS.map((t) => t.name), ENTERPRISE.name].map((n) => (
                      <th key={n} className="px-4 py-2 text-left text-xs font-medium text-foreground">{n}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARE.map((r) => (
                    <tr key={r.label} className="border-b border-border last:border-0">
                      <td className="px-4 py-2 text-muted-foreground">{r.label}</td>
                      {r.values.map((v, i) => (
                        <td key={i} className="px-4 py-2 text-foreground">
                          {v === true ? <Check className="h-4 w-4 text-primary" aria-label="Included" /> : v === false ? <Minus className="h-4 w-4 text-faint" aria-label="Not included" /> : v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </section>

      {/* Ann Plus */}
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <h2 className="text-base font-semibold text-foreground">Ann Plus · AI plan</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Every App plan comes with {INCLUDED_CREDITS} Ann credits a month. Ann Plus adds more, for less per credit than top-ups.
            </p>
            <ul className="mt-4 space-y-1.5">
              {AI_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2 text-xs text-foreground"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> {f}</li>
              ))}
            </ul>
            <div className="mt-5">
              <p className="mb-2 text-xs font-medium text-foreground">What a credit buys</p>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {CREDIT_COSTS.map((c) => (
                  <li key={c.label} className="flex justify-between gap-3 rounded-md bg-muted/40 px-3 py-1.5 text-xs">
                    <span className="text-muted-foreground">{c.label}</span>
                    <span className="tabular-nums text-foreground">{c.credits} credit{c.credits > 1 ? "s" : ""}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-border p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-foreground">Credits a month</p>
              <BarSegmented<Cycle> aria-label="Ann Plus billing cycle" value={aiCycle} onChange={setAiCycle} items={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]} />
            </div>
            <Select value={String(aiCredits)} onValueChange={(v) => setAiCredits(Number(v))}>
              <SelectTrigger aria-label="Credits a month"><SelectValue /></SelectTrigger>
              <SelectContent>
                {AI_TIERS.map((t) => (
                  <SelectItem key={t.credits} value={String(t.credits)}>
                    {t.credits.toLocaleString()} credits · {money(aiPriceOf(t.credits, aiCycle))}/mo{sub.aiCredits === t.credits ? " · current" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-3 text-sm text-muted-foreground">
              <span className="text-2xl font-semibold tabular-nums text-foreground">{money(aiPriceOf(aiCredits, aiCycle))}</span>/mo
            </p>
            <p className="text-2xs text-muted-foreground">
              ${((aiPriceOf(aiCredits, aiCycle) / aiCredits) * 100).toFixed(2)} per 100 credits
              {aiCycle === "yearly" ? ` · ${money(aiPriceOf(aiCredits, "yearly") * 12)} billed yearly` : ""}
            </p>
            {(() => {
              const same = sub.aiCredits === aiCredits && sub.aiCycle === aiCycle;
              const up = !sub.aiCredits || aiCredits > sub.aiCredits || (aiCredits === sub.aiCredits && aiCycle === "yearly");
              return same ? (
                <Button className="mt-4 w-full" variant="outline" disabled>Your plan</Button>
              ) : up ? (
                <Button className="mt-4 w-full" onClick={() => a.checkout({ aiCredits, aiCycle })}>{sub.aiCredits ? "Upgrade Ann Plus" : "Get Ann Plus"}</Button>
              ) : (
                <Button className="mt-4 w-full" variant="text" onClick={() => a.checkout({ aiCredits, aiCycle })}>Move to {aiCredits.toLocaleString()} credits</Button>
              );
            })()}
            <button type="button" onClick={a.buyCredits} className="mt-2 w-full text-center text-xs text-primary-text hover:underline hover:underline-offset-2">
              Or buy a one-time top-up
            </button>
          </div>
        </div>
      </section>

      <SupportPanel open={support} onOpenChange={setSupport} topic="Enterprise plan" prefill="We'd like to know more about Enterprise for our team: number of stores, ad spend and what we need (SSO, contracts, onboarding)." />
    </div>
  );
}
