import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Bell, Bot, CalendarClock, Check, Headphones, Layers, PauseCircle, Plug, Sparkles, TrendingDown, Zap } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StepIndicator } from "@/components/kit/StepIndicator";
import { BarSegmented } from "@/components/bars/BarSegmented";
import { SupportPanel } from "@/components/billing/SupportPanel";
import { PlanCheckout } from "@/components/billing/PlanCheckout";
import { useConnections } from "@/components/integrations/IntegrationTile";
import { fmtDate, useBilling, type ChangeTarget, type PlanKind } from "@/contexts/BillingContext";
import { AI_TIERS, APP_TIERS, aiPriceOf, money, priceOf, tierById, tierIndex } from "@/data/billingPlans";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Reason = "price" | "low_use" | "missing" | "hard" | "switching" | "other";
const REASONS: { id: Reason; label: string }[] = [
  { id: "price", label: "It costs too much" },
  { id: "low_use", label: "I'm not using it enough" },
  { id: "missing", label: "It's missing something I need" },
  { id: "hard", label: "It's too hard to use" },
  { id: "switching", label: "I'm moving to another tool" },
  { id: "other", label: "Something else" },
];

type Step = "plan" | "lose" | "reason" | "offer" | "confirm";

type Offer =
  | { kind: "downgrade"; plan: PlanKind; target: ChangeTarget; title: string; body: string; saves: number; keeps: string[]; cta: string }
  | { kind: "yearly"; title: string; body: string; saves: number; cta: string }
  | { kind: "drop_ai"; title: string; body: string; saves: number; cta: string }
  | { kind: "pause"; title: string; body: string; cta: string }
  | { kind: "support"; title: string; body: string; cta: string };

/**
 * Cancel, as one page with steps instead of a chain of popups. Every step keeps the same layout: the way to keep
 * your plan (or take the offer) is the main button on the right; the way onward is a quiet text button on the left
 * whose words move forward — "Continue to cancel" → "No thanks, cancel" → "Cancel plan". One reason, then one offer
 * matched to it, with our team one click away, and cancelling always in plain sight.
 */
export default function CancelPlan() {
  const navigate = useNavigate();
  const location = useLocation();
  const reduce = useReducedMotion();
  const b = useBilling();
  const { sub } = b;
  const connections = useConnections();
  const bothPaid = !!sub.aiCredits && !sub.aiScheduled && !sub.appScheduled;
  const asked = (location.state as { plan?: PlanKind } | null)?.plan;

  const [plan, setPlan] = useState<PlanKind>(asked ?? (sub.appScheduled ? "ai" : "app"));
  const steps: Step[] = useMemo(() => [...(bothPaid && !asked ? (["plan"] as Step[]) : []), "lose", "reason", "offer", "confirm"], [bothPaid, asked]);
  const [step, setStep] = useState<Step>(steps[0]);
  const [reason, setReason] = useState<Reason | null>(null);
  const [note, setNote] = useState("");
  const [pauseMonths, setPauseMonths] = useState<"1" | "2" | "3">("2");
  const [support, setSupport] = useState(false);
  const [supportSent, setSupportSent] = useState(false);
  const [checkout, setCheckout] = useState<ChangeTarget | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!started.current) { started.current = true; b.noteFunnel("started"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const idx = steps.indexOf(step);
  const next = () => setStep(steps[Math.min(steps.length - 1, idx + 1)]);
  const back = () => (idx > 0 ? setStep(steps[idx - 1]) : navigate("/settings/billing/overview"));
  const endsOn = plan === "app" ? sub.appRenewsOn : sub.aiRenewsOn;
  const planName = plan === "app" ? `${tierById(sub.appTier).name} plan` : `Ann Plus ${sub.aiCredits?.toLocaleString() ?? ""}`;

  const keep = () => {
    b.noteFunnel("saved");
    toast.success(plan === "app" ? "Your plan carries on" : "Ann Plus carries on", { description: "Nothing changed. Thanks for sticking with us." });
    navigate("/settings/billing/overview");
  };

  // Your own numbers: what stops if you go.
  const integrationCount = Object.values(connections).reduce((s, l) => s + l.length, 0);
  const expiringCredits = b.credits.monthly.left + b.credits.rollover.left;
  const loses = plan === "app"
    ? [
        { icon: Bot, value: "14", label: "automations running on your campaigns" },
        { icon: Bell, value: "38", label: "Signals alerts sent this month" },
        { icon: Layers, value: "126", label: "campaigns Ann watches" },
        { icon: Plug, value: String(integrationCount), label: integrationCount === 1 ? "connected integration stops" : "connected integrations stop" },
        { icon: Zap, value: expiringCredits.toLocaleString(), label: "Ann credits expire" },
        { icon: CalendarClock, value: "13 months", label: "of history and reports, kept 90 days" },
      ]
    : [
        { icon: Zap, value: (sub.aiCredits ?? 0).toLocaleString(), label: "Ann credits a month, back to 100" },
        { icon: Sparkles, value: b.credits.rollover.left.toLocaleString(), label: "rolled-over credits expire" },
        { icon: Bot, value: "212", label: "Ann answers and actions last month" },
      ];

  // One offer, picked by the reason.
  const offer: Offer | null = useMemo(() => {
    if (!reason) return null;
    if (plan === "ai") {
      const lower = [...AI_TIERS].reverse().find((t) => t.credits < (sub.aiCredits ?? 0));
      if ((reason === "price" || reason === "low_use") && lower) {
        const saves = b.aiMonthly - aiPriceOf(lower.credits, sub.aiCycle);
        return { kind: "downgrade", plan: "ai", target: { aiCredits: lower.credits }, title: `Move to ${lower.credits.toLocaleString()} credits a month`, body: `Pay ${money(aiPriceOf(lower.credits, sub.aiCycle))}/mo instead of ${money(b.aiMonthly)}. Unused credits still roll over, and top-ups are there when you need more.`, saves, keeps: ["Ann in every page", "Rollover credits", "Top-ups and auto top-up"], cta: `Move to ${lower.credits.toLocaleString()} credits` };
      }
      return { kind: "support", title: "Tell us what Ann got wrong", body: "A product specialist will look at what you tried and either fix it or show you a faster way. Most replies land within 2 hours.", cta: "Talk to our team" };
    }
    if (reason === "price") {
      const lower = APP_TIERS[tierIndex(sub.appTier) - 1];
      if (lower) {
        const saves = b.appMonthly - priceOf(lower.id, sub.appCycle);
        const keeps = lower.features.filter((f) => !f.startsWith("Everything")).slice(0, 4);
        return { kind: "downgrade", plan: "app", target: { appTier: lower.id }, title: `Move to ${lower.name} for ${money(priceOf(lower.id, sub.appCycle))}/mo`, body: `Save ${money(saves)} a month from ${fmtDate(sub.appRenewsOn)}. Your data, automations and history stay right where they are.`, saves, keeps, cta: `Move to ${lower.name}` };
      }
      if (sub.appCycle === "monthly") {
        const saves = (priceOf(sub.appTier, "monthly") - priceOf(sub.appTier, "yearly")) * 12;
        return { kind: "yearly", title: `Pay yearly and save ${money(saves)}`, body: `Two months free on ${tierById(sub.appTier).name}. We credit what's left of this month.`, saves, cta: "Switch to yearly" };
      }
      if (sub.aiCredits) return { kind: "drop_ai", title: "Keep Anarix, drop Ann Plus", body: `Save ${money(b.aiMonthly)} a month and keep the 100 Ann credits every App plan includes.`, saves: b.aiMonthly, cta: "Drop Ann Plus only" };
    }
    if (reason === "low_use" || reason === "price") {
      return { kind: "pause", title: "Pause instead", body: `No charges while paused. Your automations, data and settings wait for you, and the plan restarts on its own. You can come back early any time.`, cta: "Pause my plan" };
    }
    const bodies: Record<Reason, string> = {
      missing: "Tell us what you need. It may already be there, on the roadmap, or something we can set up for you.",
      hard: "Book a free 30-minute setup session. We'll build your first automations and alerts with you.",
      switching: "Tell us what the other tool does better. We often match it, and we'll help you move your data either way.",
      other: "A real person reads every message. Tell us what's going on and we'll see what we can do.",
      price: "", low_use: "",
    };
    return { kind: "support", title: reason === "hard" ? "Let us set it up with you" : "Talk to our team first", body: bodies[reason], cta: reason === "hard" ? "Book a setup session" : "Talk to our team" };
  }, [reason, plan, sub, b.aiMonthly, b.appMonthly]);

  const prefill = `I'm thinking of cancelling my ${planName}. Reason: ${REASONS.find((r) => r.id === reason)?.label ?? "—"}.${note.trim() ? `\n\n${note.trim()}` : ""}`;

  const takeOffer = () => {
    if (!offer) return;
    if (offer.kind === "support") return setSupport(true);
    if (offer.kind === "yearly") return setCheckout({ appCycle: "yearly" });
    b.noteFunnel("saved");
    if (offer.kind === "downgrade") {
      b.scheduleDowngrade(offer.plan, offer.target);
      toast.success(`Done. ${offer.cta.replace("Move to", "You move to")} on ${fmtDate(endsOn)}`, { description: `You save ${money(offer.saves)} a month.`, action: { label: "Undo", onClick: () => b.undoScheduled(offer.plan) } });
    } else if (offer.kind === "drop_ai") {
      b.cancelAtPeriodEnd("ai", reason ?? undefined);
      toast.success(`Ann Plus ends ${fmtDate(sub.aiRenewsOn)}; your App plan carries on`, { action: { label: "Undo", onClick: () => b.undoScheduled("ai") } });
    } else if (offer.kind === "pause") {
      b.pausePlan(Number(pauseMonths));
      toast.success(`Your plan pauses on ${fmtDate(sub.appRenewsOn)} for ${pauseMonths} month${pauseMonths === "1" ? "" : "s"}`, { action: { label: "Undo", onClick: () => b.undoScheduled("app") } });
    }
    navigate("/settings/billing/overview");
  };

  // After the yearly checkout closes: if the switch went through, we're done here.
  const wasMonthly = useRef(sub.appCycle === "monthly");
  useEffect(() => {
    if (wasMonthly.current && sub.appCycle === "yearly" && !checkout) { b.noteFunnel("saved"); navigate("/settings/billing/overview"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub.appCycle, checkout]);

  const cancel = () => {
    b.cancelAtPeriodEnd(plan, reason ?? undefined);
    toast.success(`${planName} ends ${fmtDate(endsOn)}`, {
      description: "You keep everything until then. Resume any time from Billing.",
      action: { label: "Undo", onClick: () => b.undoScheduled(plan) },
    });
    navigate("/settings/billing/overview");
  };

  // The footer: onward (quiet, left) and keep / take the offer (main, right). Same places on every step.
  const footer: { onward: { label: string; run: () => void; disabled?: boolean; destructive?: boolean }; main: { label: string; run: () => void } } =
    step === "plan" ? { onward: { label: "Continue", run: next }, main: { label: "Keep my plans", run: keep } } :
    step === "lose" ? { onward: { label: "Continue to cancel", run: next }, main: { label: "Keep my plan", run: keep } } :
    step === "reason" ? { onward: { label: "Continue", run: next, disabled: !reason }, main: { label: "Keep my plan", run: keep } } :
    step === "offer" ? { onward: { label: "No thanks, cancel", run: next }, main: offer?.kind === "support" && supportSent ? { label: "Keep my plan", run: keep } : { label: offer?.cta ?? "Keep my plan", run: takeOffer } } :
    { onward: { label: "Cancel plan", run: cancel, destructive: true }, main: { label: "Keep my plan", run: keep } };

  const titles: Record<Step, string> = {
    plan: "Which plan do you want to cancel?",
    lose: `Here's what stops on ${fmtDate(endsOn)}`,
    reason: "What's the main reason?",
    offer: offer?.kind === "support" ? "Before you go, can we help?" : "Before you go, one option",
    confirm: `Cancel your ${planName}?`,
  };
  const labels: Record<Step, string> = { plan: "Plan", lose: "What stops", reason: "Reason", offer: "One option", confirm: "Confirm" };

  return (
    <AppLayout showWhenLapsed>
      <div className="w-full space-y-4">
        <div className="mx-auto w-full max-w-2xl">
          <div className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-3">
              <Button variant="text" size="sm" onClick={back}><ArrowLeft className="mr-1 h-3.5 w-3.5" /> Back</Button>
              <StepIndicator current={idx + 1} total={steps.length} label={labels[step]} />
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                initial={reduce ? false : { opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? undefined : { opacity: 0, x: -12 }}
                transition={{ duration: 0.18 }}
                className="px-6 py-6"
              >
                <h1 className="text-lg font-semibold text-foreground">{titles[step]}</h1>

                {step === "plan" && (
                  <div role="radiogroup" aria-label="Plan to cancel" className="mt-4 space-y-2">
                    {([
                      { id: "app", title: `App plan · ${tierById(sub.appTier).name}`, body: `${money(b.appMonthly)}/mo. Ann Plus ends with it, since it runs on the App plan.` },
                      { id: "ai", title: `Ann Plus · ${sub.aiCredits?.toLocaleString()} credits`, body: `${money(b.aiMonthly)}/mo. Your App plan carries on with its 100 included credits.` },
                    ] as const).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={plan === o.id}
                        onClick={() => setPlan(o.id)}
                        className={cn("flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left transition-colors", plan === o.id ? "border-primary bg-primary-tint ring-1 ring-primary/40" : "border-border hover:bg-hover")}
                      >
                        <span aria-hidden className={cn("mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", plan === o.id ? "border-primary" : "border-input")}>
                          {plan === o.id && <span className="h-2 w-2 rounded-full bg-primary" />}
                        </span>
                        <span>
                          <span className="block text-sm font-medium text-foreground">{o.title}</span>
                          <span className="block text-xs text-muted-foreground">{o.body}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {step === "lose" && (
                  <>
                    <p className="mt-1 text-sm text-muted-foreground">You keep full access until {fmtDate(endsOn)}. After that, here's what you'd be giving up:</p>
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                      {loses.map((l) => (
                        <li key={l.label} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><l.icon className="h-4 w-4" /></span>
                          <span className="min-w-0">
                            <span className="block text-base font-semibold tabular-nums text-foreground">{l.value}</span>
                            <span className="block text-xs text-muted-foreground">{l.label}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                {step === "reason" && (
                  <>
                    <p className="mt-1 text-sm text-muted-foreground">Pick one. It helps us make Anarix better, and lets us show you the one thing most likely to help.</p>
                    <div role="radiogroup" aria-label="Reason for cancelling" className="mt-4 grid gap-2 sm:grid-cols-2">
                      {REASONS.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          role="radio"
                          aria-checked={reason === r.id}
                          onClick={() => setReason(r.id)}
                          className={cn("flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors", reason === r.id ? "border-primary bg-primary-tint text-foreground ring-1 ring-primary/40" : "border-border text-foreground hover:bg-hover")}
                        >
                          <span aria-hidden className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", reason === r.id ? "border-primary" : "border-input")}>
                            {reason === r.id && <span className="h-2 w-2 rounded-full bg-primary" />}
                          </span>
                          {r.label}
                        </button>
                      ))}
                    </div>
                    <label className="mt-4 block text-xs font-medium text-foreground" htmlFor="cancel-note">Anything else? <span className="font-normal text-muted-foreground">(optional)</span></label>
                    <Textarea id="cancel-note" rows={3} className="mt-1" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What would have made you stay?" />
                  </>
                )}

                {step === "offer" && offer && (
                  <>
                    <div className="mt-4 rounded-xl border border-primary/30 bg-primary-tint/40 p-5">
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card text-primary">
                          {offer.kind === "pause" ? <PauseCircle className="h-5 w-5" /> : offer.kind === "support" ? <Headphones className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-base font-semibold text-foreground">{offer.title}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{offer.body}</p>
                          {offer.kind === "downgrade" && (
                            <ul className="mt-3 grid gap-1 sm:grid-cols-2">
                              {offer.keeps.map((k) => <li key={k} className="flex items-start gap-1.5 text-xs text-foreground"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /> {k}</li>)}
                            </ul>
                          )}
                          {offer.kind === "pause" && (
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <span className="text-xs text-muted-foreground">Pause for</span>
                              <BarSegmented<"1" | "2" | "3"> aria-label="Pause length" value={pauseMonths} onChange={setPauseMonths} items={[{ value: "1", label: "1 month" }, { value: "2", label: "2 months" }, { value: "3", label: "3 months" }]} />
                              <span className="text-xs text-muted-foreground">from {fmtDate(sub.appRenewsOn)}</span>
                            </div>
                          )}
                          {offer.kind === "support" && supportSent && (
                            <p className="mt-3 flex items-center gap-1.5 text-xs text-success"><Check className="h-3.5 w-3.5" /> Sent. We'll be in touch in about 2 hours. Your plan doesn't change meanwhile.</p>
                          )}
                        </div>
                      </div>
                    </div>
                    {offer.kind !== "support" && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
                        <p className="text-sm text-muted-foreground">
                          {supportSent ? <span className="text-success">Message sent. We'll reply in about 2 hours.</span> : "Rather talk it through? Our team replies in about 2 hours."}
                        </p>
                        <Button variant="outline" size="sm" onClick={() => setSupport(true)} disabled={supportSent}><Headphones className="mr-1.5 h-3.5 w-3.5" /> Talk to our team</Button>
                      </div>
                    )}
                  </>
                )}

                {step === "confirm" && (
                  <ul className="mt-4 space-y-2.5">
                    {[
                      `Your ${planName} ends on ${fmtDate(endsOn)}. You keep full access until then and won't be charged again.`,
                      plan === "app" ? "Automations and alerts stop on that date. Your data is kept for 90 days." : "You go back to the 100 credits a month included with your App plan.",
                      b.credits.topup.left > 0 ? `Your ${b.credits.topup.left.toLocaleString()} top-up credits stay valid until ${fmtDate(b.credits.topup.expiresOn)}.` : "Monthly and rolled-over credits expire on that date.",
                      "Changed your mind? Resume with one click from Billing, any time before then.",
                    ].map((t) => (
                      <li key={t} className="flex items-start gap-2 text-sm text-foreground"><Check className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /> {t}</li>
                    ))}
                  </ul>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-between gap-3 border-t border-border px-6 py-4">
              <Button
                variant={footer.onward.destructive ? "outline" : "text"}
                className={cn(footer.onward.destructive && "border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive")}
                onClick={footer.onward.run}
                disabled={footer.onward.disabled}
              >
                {footer.onward.label}
              </Button>
              <Button onClick={footer.main.run}>{footer.main.label}</Button>
            </div>
          </div>
          {step === "reason" && !reason && <p className="mt-2 text-center text-xs text-muted-foreground">Pick a reason to continue.</p>}
        </div>
      </div>

      <SupportPanel open={support} onOpenChange={setSupport} topic="Before you cancel" prefill={prefill} onSent={() => { setSupportSent(true); b.noteFunnel("saved"); }} />
      <PlanCheckout target={checkout} onClose={() => setCheckout(null)} />
    </AppLayout>
  );
}
