import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { SaveButton } from "@/components/motion/SaveButton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { toast } from "@/lib/toast";
import { Field, useFieldValidation } from "@/components/kit/Field";
import { mockRequest } from "@/lib/mockApi";

interface AddCardModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (card: { last4: string; brand: string; exp: string; name: string }) => void;
}

/** Card checks shared by the payment forms: each one says how to fix it (§11). */
export const cardRules = {
  number: (v: string) => {
    const d = v.replace(/\s/g, "");
    if (!d) return "Enter the card number";
    if (!/^\d+$/.test(d)) return "Use digits only";
    return d.length < 12 ? "Card numbers have 12 to 19 digits" : null;
  },
  name: (v: string) => (v.trim() ? null : "Enter the name as it appears on the card"),
  exp: (v: string) => (/^(0[1-9]|1[0-2])\/\d{2}$/.test(v.trim()) ? null : "Use MM/YY, like 04/28"),
  cvc: (v: string) => (/^\d{3,4}$/.test(v.trim()) ? null : "Enter the 3 or 4 digits on the back"),
};

export function AddCardModal({ open, onClose, onSave }: AddCardModalProps) {
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [saving, setSaving] = useState(false);
  const v = useFieldValidation(cardRules);

  const handleSave = async () => {
    if (!v.validateAll({ number, name, exp, cvc })) return false;
    setSaving(true);
    try {
      await mockRequest();
      const last4 = number.replace(/\s/g, "").slice(-4);
      const first = number.replace(/\s/g, "")[0];
      const brand = first === "5" || first === "2" ? "Mastercard" : first === "3" ? "Amex" : "Visa";
      onSave({ last4, brand, exp, name });
      setNumber(""); setName(""); setExp(""); setCvc("");
      v.clear();
      onClose();
    } catch {
      toast.error("Card wasn't saved", { description: "Your details are still here — try again." });
      return false;
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a new payment method</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <Field label="Card number" error={v.error("number")}>
            <Input id="card-number" inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" value={number} onChange={(e) => setNumber(e.target.value)} {...v.bind("number", number)} />
          </Field>
          <Field label="Name on card" error={v.error("name")}>
            <Input id="card-name" autoComplete="cc-name" placeholder="Jane Doe" value={name} onChange={(e) => setName(e.target.value)} {...v.bind("name", name)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry" hint="MM/YY" error={v.error("exp")}>
              <Input id="card-exp" autoComplete="cc-exp" placeholder="04/28" value={exp} onChange={(e) => setExp(e.target.value)} {...v.bind("exp", exp)} />
            </Field>
            <Field label="CVC" hint="3–4 digits on the back" error={v.error("cvc")}>
              <Input id="card-cvc" inputMode="numeric" autoComplete="cc-csc" placeholder="123" value={cvc} onChange={(e) => setCvc(e.target.value)} {...v.bind("cvc", cvc)} />
            </Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="text" onClick={onClose} disabled={saving}>Cancel</Button>
          <SaveButton size="default" onSave={handleSave}>Save card</SaveButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
