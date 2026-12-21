import { useState } from "react";
import { CreditCard, Plus } from "lucide-react";
import { AddCardModal } from "@/components/billing/AddCardModal";
import { cardExpiringSoon, useBilling, type Card } from "@/contexts/BillingContext";
import { cn } from "@/lib/utils";

/** A card's brand mark: a small tinted chip with the brand's initials. */
export function CardMark({ brand, className }: { brand: Card["brand"]; className?: string }) {
  const tone = brand === "Visa" ? "text-[#1a3d8f] bg-[#e8edfa]" : brand === "Mastercard" ? "text-[#b4471a] bg-[#fbeee6]" : "text-[#1f6f8b] bg-[#e5f3f8]";
  return (
    <span className={cn("inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-md text-[10px] font-bold uppercase tracking-wide dark:bg-muted dark:text-foreground", tone, className)}>
      {brand === "Mastercard" ? "MC" : brand === "Amex" ? "AMEX" : "VISA"}
    </span>
  );
}

/**
 * Pay with: the cards on file as a radio list (the default picked), and "Use another card", which adds one and picks
 * it. One click to pay for anyone with a card on file.
 */
export function CardPicker({ value, onChange, disabled }: { value: string | undefined; onChange: (id: string) => void; disabled?: boolean }) {
  const { cards, addCard } = useBilling();
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-foreground">Pay with</p>
      <div role="radiogroup" aria-label="Payment method" className="space-y-1.5">
        {cards.map((c) => {
          const on = c.id === value;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => onChange(c.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors",
                on ? "border-primary bg-primary-tint ring-1 ring-primary/40" : "border-border bg-card hover:bg-hover",
              )}
            >
              <span aria-hidden className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", on ? "border-primary" : "border-input")}>
                {on && <span className="h-2 w-2 rounded-full bg-primary" />}
              </span>
              <CardMark brand={c.brand} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-foreground">{c.brand} •••• {c.last4}</span>
                <span className={cn("block text-2xs", cardExpiringSoon(c.exp) ? "text-warning" : "text-muted-foreground")}>
                  Expires {c.exp}{cardExpiringSoon(c.exp) ? " · soon" : ""}{c.isDefault ? " · Default" : ""}
                </span>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          disabled={disabled}
          onClick={() => setAdding(true)}
          className="flex w-full items-center gap-3 rounded-lg border border-dashed border-border px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
        >
          <span className="flex h-7 w-10 items-center justify-center rounded-md bg-muted"><Plus className="h-3.5 w-3.5" /></span>
          {cards.length ? "Use another card" : "Add a card"}
          <CreditCard className="ml-auto h-3.5 w-3.5" />
        </button>
      </div>
      <AddCardModal
        open={adding}
        onClose={() => setAdding(false)}
        onSave={(c) => {
          const card = addCard({ brand: (c.brand as Card["brand"]) ?? "Visa", last4: c.last4, exp: c.exp, name: c.name });
          onChange(card.id);
        }}
      />
    </div>
  );
}
