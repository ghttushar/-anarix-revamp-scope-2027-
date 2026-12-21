import { useState } from "react";
import { MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Field, useFieldValidation } from "@/components/kit/Field";
import { AddCardModal } from "@/components/billing/AddCardModal";
import { CardMark } from "@/components/billing/CardPicker";
import { cardExpiringSoon, useBilling, type BillingDetails, type Card } from "@/contexts/BillingContext";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const rules = {
  company: (v: string) => (v.trim() ? null : "Enter the company name for your invoices"),
  email: (v: string) => (EMAIL.test(v.trim()) ? null : "Use an email like billing@yourbrand.com"),
  ccEmails: (v: string) => (!v.trim() || v.split(",").every((e) => EMAIL.test(e.trim())) ? null : "Separate emails with commas, like a@x.com, b@x.com"),
  address1: (v: string) => (v.trim() ? null : "Enter a street address"),
  city: (v: string) => (v.trim() ? null : "Enter a city"),
  postal: (v: string) => (v.trim() ? null : "Enter a postal code"),
};

/** Payment & details: cards on file (default, expiring soon, set default, remove) and the details on every invoice. */
export function BillingPayment() {
  const b = useBilling();
  const [adding, setAdding] = useState(false);
  const [d, setD] = useState<BillingDetails>(b.details);
  const [saving, setSaving] = useState(false);
  const v = useFieldValidation(rules);
  const dirty = JSON.stringify(d) !== JSON.stringify(b.details);
  const set = (k: keyof BillingDetails) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value });

  const remove = (c: Card) => {
    if (!b.removeCard(c.id)) {
      toast.error("Make another card the default first", { description: "Your plan needs a default card to renew." });
      return;
    }
    toast.success(`${c.brand} •••• ${c.last4} removed`, {
      action: { label: "Undo", onClick: () => b.addCard({ brand: c.brand, last4: c.last4, exp: c.exp, name: c.name }) },
    });
  };

  const save = async () => {
    if (!v.validateAll({ company: d.company, email: d.email, ccEmails: d.ccEmails, address1: d.address1, city: d.city, postal: d.postal })) return;
    setSaving(true);
    try {
      await mockRequest(undefined, 700);
      b.saveDetails(d);
      toast.success("Billing details saved", { description: "Your next invoice uses them." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="self-start rounded-xl border border-border bg-card p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Cards</h2>
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus className="mr-1 h-3.5 w-3.5" /> Add card</Button>
        </div>
        <ul className="divide-y divide-border">
          {b.cards.map((c) => {
            const soon = cardExpiringSoon(c.exp);
            return (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <CardMark brand={c.brand} className="h-9 w-12" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    {c.brand} •••• {c.last4} {c.isDefault && <Badge variant="secondary">Default</Badge>}
                  </div>
                  <p className={cn("text-xs", soon ? "text-warning" : "text-muted-foreground")}>
                    {c.name} · Expires {c.exp}{soon ? " · expires soon" : ""}
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={`Options for ${c.brand} ending ${c.last4}`}><MoreHorizontal className="h-4 w-4" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {!c.isDefault && <DropdownMenuItem onSelect={() => { b.setDefaultCard(c.id); toast.success(`${c.brand} •••• ${c.last4} is now your default`); }}>Make default</DropdownMenuItem>}
                    <DropdownMenuItem onSelect={() => setAdding(true)}>Replace with a new card</DropdownMenuItem>
                    {c.isDefault ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div><DropdownMenuItem disabled>Remove</DropdownMenuItem></div>
                        </TooltipTrigger>
                        <TooltipContent side="left">Make another card the default first</TooltipContent>
                      </Tooltip>
                    ) : (
                      <DropdownMenuItem className="text-destructive" onSelect={() => remove(c)}>Remove</DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">Your default card pays for renewals and auto top-ups. If it fails we'll try your other cards before pausing anything.</p>
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Billing details</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Company name" error={v.error("company")} className="sm:col-span-2">
            <Input value={d.company} onChange={set("company")} {...v.bind("company", d.company)} />
          </Field>
          <Field label="Billing email" error={v.error("email")}>
            <Input type="email" value={d.email} onChange={set("email")} {...v.bind("email", d.email)} />
          </Field>
          <Field label="Also send invoices to" optional error={v.error("ccEmails")}>
            <Input value={d.ccEmails} onChange={set("ccEmails")} placeholder="finance@yourbrand.com" {...v.bind("ccEmails", d.ccEmails)} />
          </Field>
          <Field label="Address" error={v.error("address1")} className="sm:col-span-2">
            <Input value={d.address1} onChange={set("address1")} autoComplete="street-address" {...v.bind("address1", d.address1)} />
          </Field>
          <Field label="City" error={v.error("city")}>
            <Input value={d.city} onChange={set("city")} autoComplete="address-level2" {...v.bind("city", d.city)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="State / region"><Input value={d.region} onChange={set("region")} autoComplete="address-level1" /></Field>
            <Field label="Postal code" error={v.error("postal")}><Input value={d.postal} onChange={set("postal")} autoComplete="postal-code" {...v.bind("postal", d.postal)} /></Field>
          </div>
          <Field label="Country"><Input value={d.country} onChange={set("country")} autoComplete="country-name" /></Field>
          <Field label="Tax ID" optional hint="VAT, GST or EIN, shown on invoices"><Input value={d.taxId} onChange={set("taxId")} /></Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          {dirty && <Button variant="text" onClick={() => { setD(b.details); v.clear(); }} disabled={saving}>Discard</Button>}
          <Button onClick={save} disabled={!dirty} loading={saving}>Save details</Button>
        </div>
      </section>

      <AddCardModal
        open={adding}
        onClose={() => setAdding(false)}
        onSave={(c) => {
          const card = b.addCard({ brand: c.brand as Card["brand"], last4: c.last4, exp: c.exp, name: c.name });
          toast.success(`${card.brand} •••• ${card.last4} added`, {
            description: "Make it your default from its menu.",
            action: { label: "Make default", onClick: () => b.setDefaultCard(card.id) },
          });
        }}
      />
    </div>
  );
}
