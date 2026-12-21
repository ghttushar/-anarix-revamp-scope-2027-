import { useEffect, useMemo, useState } from "react";
import { ArrowDown, Check, Lock, PartyPopper } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BarSegmented } from "@/components/bars/BarSegmented";
import { CardPicker } from "@/components/billing/CardPicker";
import { fmtDate, useBilling, type ChangeTarget } from "@/contexts/BillingContext";
import { useTrial } from "@/contexts/TrialContext";
import { APP_TIERS, aiPriceOf, money, priceOf, tierById, type Cycle } from "@/data/billingPlans";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const PROMO = { code: "ANN10", off: 0.1 };

/** What the target is called: "Pro, yearly" / "Ann Plus 1,000". */
function targetName(t: ChangeTarget, cur: { appTier: string; appCycle: Cycle; aiCredits: number | null; aiCycle: Cycle }) {
  if (t.appTier || t.appCycle) return `${tierById((t.appTier ?? cur.appTier) as never).name}, billed ${t.appCycle ?? cur.appCycle}`;
  const c = t.aiCredits !== undefined ? t.aiCredits : cur.aiCredits;
  return c ? `Ann Plus ${c.toLocaleString()} credits, billed ${t.aiCycle ?? cur.aiCycle}` : "the credits included with your App plan";
}

/**
 * Change a plan, in-app. Going up: an order summary with the prorated charge for today and the price after, the
 * billing cycle switch, the card on file picked (or another), a promo code, then Pay and a success state that lists
 * what just unlocked. Going down: what changes and when (end of the period), with keeping the plan as the main
 * button and scheduling the downgrade beside it.
 */
export function PlanCheckout({ target, onClose }: { target: ChangeTarget | null; onClose: () => void }) {
  const billing = useBilling();
  const { setTrial } = useTrial();
  const { sub, defaultCard } = billing;
  const [t, setT] = useState<ChangeTarget | null>(target);
  const [cardId, setCardId] = useState<string | undefined>(defaultCard?.id);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promo, setPromo] = useState("");
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [done, setDone] = useState<null | { title: string; unlocked: string[]; paid: number }>(null);

  useEffect(() => {
    if (!target) return;
    setT(target);
    setCardId(defaultCard?.id);
    setPromo(""); setPromoApplied(false); setPromoError(null); setPromoOpen(false); setPaying(false); setDone(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const preview = useMemo(() => (t ? billing.previewChange(t) : null), [t, billing]);
  if (!target || !t || !preview) return null;

  const isApp = !!(t.appTier || t.appCycle);
  const cycle: Cycle = isApp ? t.appCycle ?? sub.appCycle : t.aiCycle ?? sub.aiCycle;
  const setCycle = (c: Cycle) => setT((prev) => (prev ? (isApp ? { ...prev, appCycle: c } : { ...prev, aiCycle: c }) : prev));
  const yearlySaving = isApp
    ? (priceOf(t.appTier ?? sub.appTier, "monthly") - priceOf(t.appTier ?? sub.appTier, "yearly")) * 12
    : (aiPriceOf(t.aiCredits ?? sub.aiCredits, "monthly") - aiPriceOf(t.aiCredits ?? sub.aiCredits, "yearly")) * 12;
  const discount = promoApplied ? Math.round(preview.today * PROMO.off * 100) / 100 : 0;
  const dueToday = Math.max(0, preview.today - discount);
  const name = targetName(t, sub);

  const close = () => { if (!paying) onClose(); };

  // Going down: nothing is charged; it waits for the period end.
  if (preview.isDowngrade) {
    const from = isApp ? tierById(sub.appTier) : null;
    const to = isApp ? tierById(t.appTier ?? sub.appTier) : null;
    const lose = from && to ? from.features.filter((f) => !f.startsWith("Everything in") && !to.features.includes(f)) : [`${((sub.aiCredits ?? 0) - (t.aiCredits ?? 0)).toLocaleString()} fewer Ann credits each month`];
    const on = isApp ? sub.appRenewsOn : sub.aiRenewsOn;
    return (
      <Dialog open onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Move to {name}?</DialogTitle>
            <DialogDescription>
              Nothing changes until {fmtDate(on)}. You keep everything you have now until then, and you can undo this any time before.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <p className="mb-2 text-xs font-medium text-foreground">From {fmtDate(on)} you'd lose</p>
            <ul className="space-y-1.5">
              {lose.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <ArrowDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" /> {f}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              New price: <span className="font-medium text-foreground">{money(preview.thenMonthly)}/mo</span> in total from {fmtDate(on)}.
            </p>
          </div>
          <DialogFooter className="gap-2 sm:justify-between sm:gap-0">
            <Button
              variant="text"
              onClick={() => {
                billing.scheduleDowngrade(isApp ? "app" : "ai", t);
                toast.success(`Downgrade scheduled for ${fmtDate(on)}`, {
                  description: "Changed your mind? Keep your plan from Billing any time before then.",
                  action: { label: "Undo", onClick: () => billing.undoScheduled(isApp ? "app" : "ai") },
                });
                onClose();
              }}
            >
              Schedule downgrade
            </Button>
            <Button onClick={close}>Keep my current plan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  const pay = async () => {
    if (!cardId) {
      toast.error("Pick a card to pay with", { description: "Or add one with “Use another card”." });
      return;
    }
    setPaying(true);
    try {
      await mockRequest(undefined, 1200);
      const beforeTier = sub.appTier;
      const paid = dueToday;
      billing.changePlan(t, cardId, promoApplied ? { label: `Promo ${PROMO.code} · 10% off`, amount: -discount } : undefined);
      setTrial("paid");
      const unlocked = isApp && t.appTier && t.appTier !== beforeTier
        ? tierById(t.appTier).features.filter((f) => !f.startsWith("Everything in") && !tierById(beforeTier).features.includes(f))
        : isApp
          ? [`Billed ${cycle} from today`, cycle === "yearly" ? `${money(yearlySaving)} saved over the year` : "Cancel any month"]
          : [`${(t.aiCredits ?? 0).toLocaleString()} Ann credits every month`, "Unused credits roll over for a month"];
      setDone({ title: isApp ? `You're on ${tierById(t.appTier ?? beforeTier).name}` : `Ann Plus ${(t.aiCredits ?? 0).toLocaleString()} is on`, unlocked, paid });
    } catch {
      toast.error("Payment didn't go through", { description: "You weren't charged. Try another card." });
    } finally {
      setPaying(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-lg">
        {done ? (
          <div className="flex flex-col items-center py-4 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-success/10 text-success"><PartyPopper className="h-6 w-6" /></span>
            <DialogTitle className="text-lg">{done.title}</DialogTitle>
            <DialogDescription className="mt-1">Paid {money(done.paid, true)}. The receipt is in Billing › Invoices.</DialogDescription>
            <ul className="mt-4 w-full space-y-1.5 rounded-lg border border-border bg-muted/30 p-4 text-left">
              {done.unlocked.slice(0, 5).map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-foreground"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {f}</li>
              ))}
            </ul>
            <Button className="mt-5 w-full" onClick={onClose}>Done</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{isApp && t.appTier && t.appTier !== sub.appTier ? `Upgrade to ${tierById(t.appTier).name}` : isApp ? "Change billing" : "Ann Plus"}</DialogTitle>
              <DialogDescription>Demo billing: no card is charged.</DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-foreground">{name.charAt(0).toUpperCase() + name.slice(1)}</p>
                <BarSegmented<Cycle>
                  aria-label="Billing cycle"
                  value={cycle}
                  onChange={setCycle}
                  items={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: yearlySaving > 0 ? `Yearly · save ${money(yearlySaving)}` : "Yearly" }]}
                />
              </div>

              <div className="rounded-lg border border-border">
                <ul className="divide-y divide-border text-sm">
                  {preview.lines.map((l, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-4 px-4 py-2">
                      <span className="text-muted-foreground">{l.label}{l.period ? <span className="text-faint"> · {l.period}</span> : null}</span>
                      <span className={cn("tabular-nums", l.amount < 0 ? "text-success" : "text-foreground")}>{l.amount < 0 ? "−" : ""}{money(Math.abs(l.amount), true)}</span>
                    </li>
                  ))}
                  {promoApplied && (
                    <li className="flex items-baseline justify-between gap-4 px-4 py-2">
                      <span className="text-muted-foreground">Promo {PROMO.code} · 10% off</span>
                      <span className="tabular-nums text-success">−{money(discount, true)}</span>
                    </li>
                  )}
                  <li className="flex items-baseline justify-between gap-4 px-4 py-2">
                    <span className="text-muted-foreground">Estimated tax</span>
                    <span className="tabular-nums text-foreground">{money(0, true)}</span>
                  </li>
                  <li className="flex items-baseline justify-between gap-4 bg-muted/30 px-4 py-3">
                    <span className="font-medium text-foreground">Due today</span>
                    <span className="text-lg font-semibold tabular-nums text-foreground">{money(dueToday, true)}</span>
                  </li>
                </ul>
                <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
                  Then {money(preview.nextCharge)} on {fmtDate(preview.nextOn)}{cycle === "yearly" ? " for the year" : " each month"}. Cancel any time.
                </p>
              </div>

              {promoOpen ? (
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <Input
                      value={promo}
                      onChange={(e) => { setPromo(e.target.value); setPromoError(null); }}
                      placeholder="Promo code"
                      aria-label="Promo code"
                      aria-invalid={promoError ? true : undefined}
                      disabled={promoApplied || paying}
                    />
                    {promoError && <p className="mt-1 text-xs text-destructive">{promoError}</p>}
                  </div>
                  <Button
                    variant="outline"
                    disabled={!promo.trim() || promoApplied || paying}
                    onClick={() => (promo.trim().toUpperCase() === PROMO.code ? setPromoApplied(true) : setPromoError("That code isn't valid. Check it and try again."))}
                  >
                    {promoApplied ? "Applied" : "Apply"}
                  </Button>
                </div>
              ) : (
                <button type="button" onClick={() => setPromoOpen(true)} className="text-xs text-primary-text hover:underline hover:underline-offset-2">
                  Have a promo code?
                </button>
              )}

              <CardPicker value={cardId} onChange={setCardId} disabled={paying} />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="text" onClick={close} disabled={paying}>Not now</Button>
              <Button onClick={pay} loading={paying}>
                <Lock className="mr-1.5 h-3.5 w-3.5" /> Pay {money(dueToday, true)}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export { APP_TIERS };
