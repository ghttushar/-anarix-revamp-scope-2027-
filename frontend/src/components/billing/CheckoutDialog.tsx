import { useState } from "react";
import { mockRequest } from "@/lib/mockApi";
import { cardRules } from "./AddCardModal";
import { Field, useFieldValidation } from "@/components/kit/Field";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Lock, Loader2 } from "lucide-react";
import { toast } from "@/lib/toast";

export interface CheckoutPlan {
  name: string;
  sectionLabel: string;
  monthly: number | null;
}

interface CheckoutDialogProps {
  plan: CheckoutPlan | null;
  onClose: () => void;
  onPaid: (plan: CheckoutPlan) => void;
}

/**
 * Dummy checkout: plan summary plus card details. Nothing is charged; after a short
 * "processing" pause it reports the plan as paid.
 */
export function CheckoutDialog({ plan, onClose, onPaid }: CheckoutDialogProps) {
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [paying, setPaying] = useState(false);

  const v = useFieldValidation(cardRules);
  const reset = () => { setNumber(""); setName(""); setExp(""); setCvc(""); setPaying(false); v.clear(); };

  // Errors appear beside the field that needs fixing; the button spins until the (mock) payment actually settles.
  const handlePay = async () => {
    if (!plan || paying) return;
    if (!v.validateAll({ number, name, exp, cvc })) return;
    setPaying(true);
    try {
      await mockRequest(undefined, 1100);
      onPaid(plan);
      reset();
    } catch {
      setPaying(false);
      toast.error("Payment didn't go through", { description: "You weren't charged. Check the card details and try again." });
    }
  };

  const price = plan?.monthly != null ? `$${plan.monthly}/mo` : "Custom pricing";

  return (
    <Dialog open={!!plan} onOpenChange={(v) => { if (!v && !paying) { reset(); onClose(); } }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Checkout</DialogTitle>
          <DialogDescription>Demo billing — no card is charged.</DialogDescription>
        </DialogHeader>

        {plan && (
          <div className="rounded-lg border border-border bg-muted/30 p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-2xs uppercase tracking-wider text-muted-foreground">{plan.sectionLabel}</p>
              <p className="font-semibold text-foreground">{plan.name}</p>
            </div>
            <p className="text-xl font-bold text-foreground shrink-0">{price}</p>
          </div>
        )}

        <div className="space-y-4 py-1">
          <Field label="Card number" error={v.error("number")}>
            <Input id="checkout-card-number" inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" value={number} onChange={(e) => setNumber(e.target.value)} disabled={paying} {...v.bind("number", number)} />
          </Field>
          <Field label="Name on card" error={v.error("name")}>
            <Input id="checkout-card-name" autoComplete="cc-name" placeholder="Jane Doe" value={name} onChange={(e) => setName(e.target.value)} disabled={paying} {...v.bind("name", name)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry" hint="MM/YY" error={v.error("exp")}>
              <Input id="checkout-card-exp" autoComplete="cc-exp" placeholder="04/28" value={exp} onChange={(e) => setExp(e.target.value)} disabled={paying} {...v.bind("exp", exp)} />
            </Field>
            <Field label="CVC" hint="3–4 digits on the back" error={v.error("cvc")}>
              <Input id="checkout-card-cvc" inputMode="numeric" autoComplete="cc-csc" placeholder="123" value={cvc} onChange={(e) => setCvc(e.target.value)} disabled={paying} {...v.bind("cvc", cvc)} />
            </Field>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => { reset(); onClose(); }} disabled={paying}>Cancel</Button>
          <Button onClick={handlePay} disabled={paying} aria-busy={paying || undefined}>
            {paying ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Lock className="h-3.5 w-3.5 mr-1.5" />}
            {paying ? "Processing payment…" : `Pay ${price}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
