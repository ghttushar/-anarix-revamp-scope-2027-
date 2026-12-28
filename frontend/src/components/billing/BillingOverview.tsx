import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, CalendarClock, ChevronDown, CreditCard, PiggyBank, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StatusDot } from "@/components/kit/StatusDot";
import { CreditsMeter } from "@/components/billing/CreditsMeter";
import { CardMark } from "@/components/billing/CardPicker";
import { cardExpiringSoon, fmtDate, useBilling, type ChangeTarget, type Scheduled } from "@/contexts/BillingContext";
import { APP_TIERS, INCLUDED_CREDITS, money, priceOf, tierById, tierIndex } from "@/data/billingPlans";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export interface BillingActions {
  checkout: (t: ChangeTarget) => void;
  buyCredits: () => void;
  goTab: (t: "overview" | "plans" | "usage" | "invoices" | "payment") => void;
  openInvoice: (id: string) => void;
}

const scheduledText = (s: Scheduled, renews: string, pausedUntil?: string) =>
  s.kind === "cancel" ? `Ends ${fmtDate(renews)}` :
  s.kind === "pause" ? `Pauses ${fmtDate(renews)}${pausedUntil ? `, back ${fmtDate(pausedUntil)}` : ""}` :
  s.toTier ? `Moves to ${tierById(s.toTier).name} on ${fmtDate(renews)}` :
  s.toCredits ? `Moves to ${s.toCredits.toLocaleString()} credits on ${fmtDate(renews)}` : `Ann Plus ends ${fmtDate(renews)}`;

/** One nudge at a time, the most urgent first: a failed payment, a scheduled end, low credits, then yearly savings. */
function Nudge({ a }: { a: BillingActions }) {
  const b = useBilling();
  const failed = b.invoices.find((i) => i.status === "failed");
  const credLow = b.balance <= (b.credits.monthly.total + b.credits.rollover.left + b.credits.topup.left) * 0.2;
  const yearlySave = b.sub.appCycle === "monthly" ? (priceOf(b.sub.appTier, "monthly") - priceOf(b.sub.appTier, "yearly")) * 12 : 0;

  let tone: "danger" | "caution" | "info" = "info";
  let icon = <PiggyBank className="h-4 w-4" />;
  let title: string;
  let body: string;
  let primary: { label: string; run: () => void };
  let secondary: { label: string; run: () => void } | undefined;

  if (failed) {
    tone = "danger"; icon = <AlertTriangle className="h-4 w-4" />;
    title = `Your last payment of ${money(failed.amount)} didn't go through`;
    body = `${failed.paidWith ?? "Your card"} was declined. Pay now to keep Ann and your automations running.`;
    primary = { label: "Pay now", run: () => a.openInvoice(failed.id) };
    secondary = { label: "Update card", run: () => a.goTab("payment") };
  } else if (b.sub.appScheduled) {
    const s = b.sub.appScheduled;
    tone = "caution"; icon = <CalendarClock className="h-4 w-4" />;
    title = s.kind === "cancel" ? `Your App plan ends on ${fmtDate(b.sub.appRenewsOn)}` : s.kind === "pause" ? `Your App plan pauses on ${fmtDate(b.sub.appRenewsOn)}` : `Your App plan moves to ${s.toTier ? tierById(s.toTier).name : "a lower tier"} on ${fmtDate(b.sub.appRenewsOn)}`;
    body = s.kind === "cancel" ? "You keep everything until then. Your automations, alerts and history are kept for 90 days after." : "Nothing changes until then. You can keep your current plan any time before.";
    primary = {
      label: s.kind === "cancel" ? "Resume plan" : s.kind === "pause" ? "Don't pause" : "Keep current plan",
      run: () => {
        b.undoScheduled("app");
        toast.success(s.kind === "cancel" ? "Welcome back, your plan carries on" : "Your plan stays as it is", { description: `Next charge on ${fmtDate(b.sub.appRenewsOn)}.` });
      },
    };
  } else if (b.sub.aiScheduled) {
    tone = "caution"; icon = <CalendarClock className="h-4 w-4" />;
    title = scheduledText(b.sub.aiScheduled, b.sub.aiRenewsOn);
    body = "Your Ann Plus credits stay until then.";
    primary = { label: "Keep Ann Plus", run: () => { b.undoScheduled("ai"); toast.success("Ann Plus carries on"); } };
  } else if (credLow) {
    tone = "caution"; icon = <Zap className="h-4 w-4" />;
    title = `${b.balance.toLocaleString()} credits left`;
    body = `At your pace that's about ${Math.max(1, Math.round(b.balance / 14))} days. Top up now, or move to a bigger plan for a lower price per credit.`;
    primary = { label: "Buy credits", run: a.buyCredits };
    secondary = { label: "Upgrade Ann Plus", run: () => a.goTab("plans") };
  } else if (yearlySave > 0) {
    title = `Save ${money(yearlySave)} a year`;
    body = `Switch ${tierById(b.sub.appTier).name} to yearly billing and get two months free. We credit what's left of this month.`;
    primary = { label: "Switch to yearly", run: () => a.checkout({ appCycle: "yearly" }) };
  } else if (b.sub.appTier !== "pro") {
    const next = APP_TIERS[tierIndex(b.sub.appTier) + 1];
    icon = <Sparkles className="h-4 w-4" />;
    title = `Get ${next.features[3]} with ${next.name}`;
    body = `Plus ${next.features[0].toLowerCase()} and ${next.features[4].toLowerCase()}, for ${money(priceOf(next.id, b.sub.appCycle) - priceOf(b.sub.appTier, b.sub.appCycle))}/mo more.`;
    primary = { label: `See ${next.name}`, run: () => a.goTab("plans") };
  } else {
    return null;
  }

  const ring = tone === "danger" ? "border-destructive/40 bg-destructive/[0.04]" : tone === "caution" ? "border-warning/40 bg-warning-tint/40" : "border-primary/25 bg-primary-tint/50";
  const iconTone = tone === "danger" ? "text-destructive" : tone === "caution" ? "text-warning" : "text-primary";
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3", ring)}>
      <span className={cn("shrink-0", iconTone)}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground">{body}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {secondary && <Button variant="text" size="sm" onClick={secondary.run}>{secondary.label}</Button>}
        <Button size="sm" variant={tone === "danger" ? "destructive" : "default"} onClick={primary.run}>{primary.label}</Button>
      </div>
    </div>
  );
}

function Card({ title, children, className, action }: { title: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-5", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function BillingOverview({ a }: { a: BillingActions }) {
  const b = useBilling();
  const navigate = useNavigate();
  const { sub } = b;
  const tier = tierById(sub.appTier);
  const nextTier = APP_TIERS[tierIndex(sub.appTier) + 1];
  const nextDate = new Date(sub.aiRenewsOn) < new Date(sub.appRenewsOn) ? sub.aiRenewsOn : sub.appRenewsOn;
  const nextLines = [
    ...(sub.aiCredits && sub.aiScheduled?.kind !== "cancel" && nextDate === sub.aiRenewsOn ? [{ label: `Ann Plus · ${sub.aiCredits.toLocaleString()} credits`, amount: b.aiMonthly * (sub.aiCycle === "yearly" ? 12 : 1) }] : []),
    ...(nextDate === sub.appRenewsOn && sub.appScheduled?.kind !== "cancel" ? [{ label: `App plan · ${tier.name}, ${sub.appCycle}`, amount: b.appMonthly * (sub.appCycle === "yearly" ? 12 : 1) }] : []),
  ];
  const appStatus = sub.appScheduled
    ? { tone: "caution" as const, label: scheduledText(sub.appScheduled, sub.appRenewsOn, sub.pausedUntil) }
    : b.pastDue ? { tone: "danger" as const, label: "Past due" } : { tone: "positive" as const, label: "Active" };

  return (
    <div className="space-y-4">
      <Nudge a={a} />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* App plan */}
        <Card
          title="App plan"
          action={
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">Manage <ChevronDown className="ml-1 h-3.5 w-3.5" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {nextTier && <DropdownMenuItem onSelect={() => a.checkout({ appTier: nextTier.id })}>Upgrade to {nextTier.name}</DropdownMenuItem>}
                <DropdownMenuItem onSelect={() => a.goTab("plans")}>Compare plans</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => a.checkout({ appCycle: sub.appCycle === "yearly" ? "monthly" : "yearly" })}>
                  Switch to {sub.appCycle === "yearly" ? "monthly" : "yearly"} billing
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {sub.appScheduled ? (
                  <DropdownMenuItem onSelect={() => { b.undoScheduled("app"); toast.success("Your plan stays as it is"); }}>
                    {sub.appScheduled.kind === "cancel" ? "Resume plan" : "Cancel the scheduled change"}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem className="text-muted-foreground" onSelect={() => navigate("/settings/billing/cancel", { state: { plan: "app" } })}>
                    Cancel plan
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          }
        >
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-xl font-semibold text-foreground">{tier.name}</p>
            <p className="text-sm text-muted-foreground"><span className="text-lg font-semibold tabular-nums text-foreground">{money(b.appMonthly)}</span>/mo</p>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Billed {sub.appCycle}{sub.appCycle === "yearly" ? ` · ${money(b.appMonthly * 12)} a year` : ""}</span>
            <StatusDot tone={appStatus.tone} label={appStatus.label} />
          </div>
          <ul className="mt-4 grid grid-cols-1 gap-1.5 border-t border-border pt-4 text-xs text-muted-foreground sm:grid-cols-2">
            {tier.features.slice(0, 4).map((f) => <li key={f} className="truncate">· {f}</li>)}
          </ul>
          {!sub.appScheduled && (
            <p className="mt-4 text-xs text-muted-foreground">Renews {fmtDate(sub.appRenewsOn)}</p>
          )}
        </Card>

        {/* AI plan */}
        <Card
          title="AI plan"
          action={
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={a.buyCredits}>Buy credits</Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon-sm" aria-label="Manage Ann Plus"><ChevronDown className="h-3.5 w-3.5" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onSelect={() => a.goTab("plans")}>Change credits a month</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => a.goTab("usage")}>See usage</DropdownMenuItem>
                  {sub.aiCredits && (
                    <>
                      <DropdownMenuSeparator />
                      {sub.aiScheduled ? (
                        <DropdownMenuItem onSelect={() => { b.undoScheduled("ai"); toast.success("Ann Plus carries on"); }}>Keep Ann Plus</DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem className="text-muted-foreground" onSelect={() => navigate("/settings/billing/cancel", { state: { plan: "ai" } })}>Cancel Ann Plus</DropdownMenuItem>
                      )}
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          }
        >
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-xl font-semibold text-foreground">{sub.aiCredits ? `${sub.aiCredits.toLocaleString()} credits` : "Included credits"}</p>
            <p className="text-sm text-muted-foreground">
              {sub.aiCredits ? <><span className="text-lg font-semibold tabular-nums text-foreground">{money(b.aiMonthly)}</span>/mo</> : `${INCLUDED_CREDITS} a month with your App plan`}
            </p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {sub.aiCredits ? `+ ${INCLUDED_CREDITS} included with your App plan · billed ${sub.aiCycle}` : "Add Ann Plus for more each month"}
            {sub.aiScheduled ? ` · ${scheduledText(sub.aiScheduled, sub.aiRenewsOn)}` : ""}
          </p>
          <CreditsMeter credits={b.credits} className="mt-4 border-t border-border pt-4" />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Next invoice" action={<Button variant="text" size="sm" onClick={() => a.goTab("invoices")}>All invoices <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button>}>
          {nextLines.length ? (
            <>
              <ul className="space-y-1.5 text-sm">
                {nextLines.map((l) => (
                  <li key={l.label} className="flex justify-between gap-4"><span className="text-muted-foreground">{l.label}</span><span className="tabular-nums text-foreground">{money(l.amount)}</span></li>
                ))}
              </ul>
              <div className="mt-3 flex items-baseline justify-between border-t border-border pt-3">
                <span className="text-sm text-muted-foreground">{fmtDate(nextDate)}</span>
                <span className="text-lg font-semibold tabular-nums text-foreground">{money(nextLines.reduce((s, l) => s + l.amount, 0))}</span>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing is due. Your plan ends on {fmtDate(sub.appRenewsOn)}.</p>
          )}
        </Card>

        <Card title="Payment method" action={<Button variant="text" size="sm" onClick={() => a.goTab("payment")}>Manage <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button>}>
          {b.defaultCard ? (
            <div className="flex items-center gap-3">
              <CardMark brand={b.defaultCard.brand} className="h-9 w-12" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{b.defaultCard.brand} •••• {b.defaultCard.last4}</p>
                <p className={cn("text-xs", cardExpiringSoon(b.defaultCard.exp) ? "text-warning" : "text-muted-foreground")}>
                  Expires {b.defaultCard.exp}{cardExpiringSoon(b.defaultCard.exp) ? " · update it before then" : ""}
                </p>
              </div>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => a.goTab("payment")}><CreditCard className="mr-1.5 h-3.5 w-3.5" /> Add a card</Button>
          )}
          <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
            Invoices go to <span className="text-foreground">{b.details.email}</span>{b.details.ccEmails ? <> and {b.details.ccEmails}</> : null}
          </p>
        </Card>
      </div>
    </div>
  );
}
