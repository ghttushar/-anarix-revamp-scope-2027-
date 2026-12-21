import { useEffect, useState } from "react";
import { Check, Lock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CardPicker } from "@/components/billing/CardPicker";
import { fmtDate, useBilling } from "@/contexts/BillingContext";
import { TOP_UPS, money } from "@/data/billingPlans";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** Buy a top-up pack: pick a pack, the card on file is already picked, Pay. Credits land straight away. */
export function BuyCreditsDialog({ open, onOpenChange, onUpgradeInstead }: { open: boolean; onOpenChange: (o: boolean) => void; onUpgradeInstead?: () => void }) {
  const { defaultCard, buyCredits, balance, sub } = useBilling();
  const [pack, setPack] = useState(500);
  const [cardId, setCardId] = useState<string | undefined>(defaultCard?.id);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (open) { setPack(500); setCardId(defaultCard?.id); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const chosen = TOP_UPS.find((p) => p.credits === pack) ?? TOP_UPS[1];
  const expires = new Date(Date.now() + 365 * 86_400_000).toISOString();

  const pay = async () => {
    if (!cardId) return toast.error("Pick a card to pay with");
    setPaying(true);
    try {
      await mockRequest(undefined, 1000);
      buyCredits(chosen.credits, cardId);
      toast.success(`${chosen.credits.toLocaleString()} credits added`, { description: `You now have ${(balance + chosen.credits).toLocaleString()} credits. Receipt in Invoices.` });
      onOpenChange(false);
    } catch {
      toast.error("Payment didn't go through", { description: "You weren't charged. Try another card." });
    } finally {
      setPaying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !paying && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Buy Ann credits</DialogTitle>
          <DialogDescription>Top-ups are used after your monthly credits and last 12 months, until {fmtDate(expires)}.</DialogDescription>
        </DialogHeader>

        <div role="radiogroup" aria-label="Credit pack" className="grid grid-cols-3 gap-2">
          {TOP_UPS.map((p) => {
            const on = p.credits === pack;
            const per = (p.price / p.credits) * 100;
            return (
              <button
                key={p.credits}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPack(p.credits)}
                className={cn(
                  "relative rounded-lg border px-3 py-3 text-left transition-colors",
                  on ? "border-primary bg-primary-tint ring-1 ring-primary/40" : "border-border bg-card hover:bg-hover",
                )}
              >
                {on && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-primary" />}
                <span className="block text-base font-semibold tabular-nums text-foreground">{p.credits.toLocaleString()}</span>
                <span className="block text-xs text-muted-foreground">credits</span>
                <span className="mt-2 block text-sm font-medium tabular-nums text-foreground">{money(p.price)}</span>
                <span className="block text-2xs tabular-nums text-muted-foreground">${per.toFixed(0)} per 100</span>
              </button>
            );
          })}
        </div>

        {sub.aiCredits !== null && sub.aiCredits < 1000 && onUpgradeInstead && (
          <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            Running out often?{" "}
            <button type="button" className="font-medium text-primary-text hover:underline hover:underline-offset-2" onClick={() => { onOpenChange(false); onUpgradeInstead(); }}>
              A bigger Ann Plus plan
            </button>{" "}
            costs less per credit.
          </p>
        )}

        <CardPicker value={cardId} onChange={setCardId} disabled={paying} />

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="text" onClick={() => onOpenChange(false)} disabled={paying}>Not now</Button>
          <Button onClick={pay} loading={paying}><Lock className="mr-1.5 h-3.5 w-3.5" /> Pay {money(chosen.price)}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
