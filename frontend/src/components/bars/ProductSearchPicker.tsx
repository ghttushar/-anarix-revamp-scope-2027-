import { useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { AnxSearch } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface PickerProduct {
  id: string;
  name: string;
  image?: string;
  /** ASIN on Amazon, Item ID on Walmart. */
  code: string;
  sku: string;
  price: number;
}

/**
 * The page bar's product search. It isn't a plain text filter: typing finds products by ID / name / SKU, and each
 * result can be ticked to keep it. Ticks survive new searches, so you can search "blaze", tick two, search "storm",
 * tick one more — and the page shows exactly those. "Select all" ticks everything the current search found.
 * The field says how many are kept; the menu lists them first when the field is empty.
 */
export function ProductSearchPicker({
  products,
  selected,
  onChange,
  codeLabel = "ASIN",
  placeholder,
}: {
  products: PickerProduct[];
  selected: string[];
  onChange: (ids: string[]) => void;
  codeLabel?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const sel = useMemo(() => new Set(selected), [selected]);

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = s
      ? products.filter((p) => p.name.toLowerCase().includes(s) || p.code.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s))
      : products;
    // With no query, what you've kept comes first.
    return s ? list : [...list.filter((p) => sel.has(p.id)), ...list.filter((p) => !sel.has(p.id))];
  }, [products, q, sel]);

  const allChecked = matches.length > 0 && matches.every((p) => sel.has(p.id));
  const someChecked = !allChecked && matches.some((p) => sel.has(p.id));
  const toggle = (id: string) => onChange(sel.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const toggleAll = () => {
    const ids = matches.map((p) => p.id);
    onChange(allChecked ? selected.filter((x) => !ids.includes(x)) : Array.from(new Set([...selected, ...ids])));
  };
  const money = (n: number) => `$${n.toFixed(2)}`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Anchor asChild>
        <div
          className={cn(
            "relative ml-auto flex h-[var(--k-control-h)] w-80 shrink-0 items-center gap-1.5 rounded-md border border-[hsl(var(--control-border))] bg-control pl-2.5 pr-1.5 transition-colors",
            "focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15",
          )}
          data-bar-search
          data-product-search
          onClick={() => input.current?.focus()}
        >
          <AnxSearch aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          {selected.length > 0 && (
            <span className="flex shrink-0 items-center gap-0.5 rounded bg-tint py-0.5 pl-1.5 pr-0.5 text-2xs font-medium text-primary">
              {selected.length} kept
              <button
                type="button"
                aria-label="Clear kept products"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange([]);
                }}
                className="rounded p-0.5 hover:bg-primary/15"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          )}
          <input
            ref={input}
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setQ("");
                setOpen(false);
              }
              if (e.key === "Enter" && matches[0]) toggle(matches[0].id);
            }}
            placeholder={placeholder ?? `Search by ${codeLabel} / Product name / SKU`}
            aria-label="Search products"
            className="h-full min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverContent
        align="end"
        sideOffset={6}
        className="w-[420px] p-0"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          // clicks in the field itself keep the menu open
          if ((e.target as HTMLElement).closest?.("[data-product-search]")) e.preventDefault();
        }}
      >
        <label className="flex cursor-pointer items-center gap-3 border-b border-border px-3 py-2.5 text-xs font-semibold text-foreground hover:bg-hover">
          <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={toggleAll} />
          {q.trim() ? `Select all results (${matches.length})` : `Select all (${matches.length} products)`}
          {selected.length > 0 && <span className="ml-auto font-normal text-muted-foreground">{selected.length} kept</span>}
        </label>
        <div className="max-h-[340px] overflow-y-auto p-1">
          {matches.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-hover">
              <Checkbox checked={sel.has(p.id)} onCheckedChange={() => toggle(p.id)} />
              {p.image ? (
                <img src={p.image} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
              ) : (
                <span className="h-10 w-10 shrink-0 rounded bg-muted" />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-1.5 text-2xs text-muted-foreground">
                  <span><span className="font-semibold">{codeLabel}</span> {p.code}</span>
                  <span className="h-3 w-px bg-border" />
                  <span><span className="font-semibold">SKU</span> {p.sku}</span>
                  <span className="h-3 w-px bg-border" />
                  <span className="tabular-nums">{money(p.price)}</span>
                </span>
                <span className="block truncate text-xs text-foreground">{p.name}</span>
              </span>
            </label>
          ))}
          {matches.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted-foreground">No products match “{q}”.</p>}
        </div>
        <div className="flex items-center justify-between border-t border-border p-2">
          <Button variant="ghost" size="xs" onClick={() => onChange([])} disabled={selected.length === 0}>
            Clear kept
          </Button>
          <Button size="xs" onClick={() => { setOpen(false); setQ(""); }}>
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
