import { useContext, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AppliedChip, AppliedRow } from "@/components/kit/AppliedRow";
import { BarAppliedSlot } from "./appliedSlot";
import { X } from "lucide-react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { AnxSearch } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface PickerItem {
  id: string;
  /** The main line (product name, campaign name, keyword…). */
  name: string;
  image?: string;
  /** Small facts over the name: `{ label: "SKU", value: "AB-12" }`, or a bare value (a price, a match type). */
  meta?: { label?: string; value: string }[];
  /** Extra text the search looks in, beyond the name and meta (ids, parent names). */
  keywords?: string;
}

/** The open search box and the menu under it share one width, so they read as one piece (a caller's w-* sets both). */
const OPEN_WIDTH = "w-[400px]";

/**
 * The page bar's multi-select search. It isn't a plain text filter: typing finds items, and each result can be ticked
 * to keep it. Ticks survive new searches, so you can search "blaze", tick two, search "storm", tick one more — and the
 * page shows exactly those. "Select all" ticks everything the current search found. The field says how many are kept;
 * the menu lists them first when the field is empty. Nothing kept = everything shows.
 */
export function MultiSearchPicker({
  items,
  selected,
  onChange,
  placeholder = "Search…",
  noun = "items",
  ariaLabel,
  className,
  appliedLabel,
  restingPlaceholder = "Search",
}: {
  items: PickerItem[];
  selected: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  /** The text the closed box shows (default "Search"). */
  restingPlaceholder?: string;
  /** Plural noun for the menu's "Select all (12 campaigns)". */
  noun?: string;
  ariaLabel?: string;
  className?: string;
  /** Label of the picks row under the page bar (defaults to the noun). */
  appliedLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  // collapsed to a small "Search" pill until clicked; then the box widens smoothly into the full field
  const [focused, setFocused] = useState(false);
  const expanded = focused || open || q !== "";
  const input = useRef<HTMLInputElement>(null);
  const sel = useMemo(() => new Set(selected), [selected]);
  const hasImages = items.some((i) => i.image);
  const appliedSlot = useContext(BarAppliedSlot);
  const picked = useMemo(() => selected.map((id) => items.find((i) => i.id === id)).filter((i): i is PickerItem => !!i), [selected, items]);

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    const hay = (i: PickerItem) => [i.name, i.keywords ?? "", ...(i.meta ?? []).map((m) => m.value)].join(" ").toLowerCase();
    const list = s ? items.filter((i) => hay(i).includes(s)) : items;
    // With no query, what you've kept comes first.
    return s ? list : [...list.filter((i) => sel.has(i.id)), ...list.filter((i) => !sel.has(i.id))];
  }, [items, q, sel]);

  const allChecked = matches.length > 0 && matches.every((i) => sel.has(i.id));
  const someChecked = !allChecked && matches.some((i) => sel.has(i.id));
  const toggle = (id: string) => onChange(sel.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const toggleAll = () => {
    const ids = matches.map((i) => i.id);
    onChange(allChecked ? selected.filter((x) => !ids.includes(x)) : Array.from(new Set([...selected, ...ids])));
  };

  return (
    <>
    {appliedSlot && picked.length > 0 &&
      createPortal(
        <AppliedRow
          label={appliedLabel ?? noun}
          onAdd={() => { setOpen(true); input.current?.focus(); }}
          addLabel={`Add ${noun}`}
          onClearAll={() => onChange([])}
        >
          {picked.map((i) => (
            <AppliedChip key={i.id} value={i.name} onEdit={() => { setQ(i.name); setOpen(true); input.current?.focus(); }} onRemove={() => toggle(i.id)} />
          ))}
        </AppliedRow>,
        appliedSlot,
      )}
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Anchor asChild>
        <div
          className={cn(
            "relative flex h-[var(--k-control-h)] shrink-0 items-center gap-1.5 overflow-hidden rounded-md border-2 border-primary/40 bg-control pl-2.5 pr-1.5",
            "transition-[width,background-color,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            expanded ? OPEN_WIDTH : cn(restingPlaceholder.length > 8 ? "w-[184px]" : "w-[104px]", "cursor-pointer hover:bg-hover"),
            "focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15",
            className,
          )}
          data-bar-search
          data-product-search
          onClick={() => input.current?.focus()}
        >
          <AnxSearch aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          {expanded && selected.length > 0 && (
            <span className="flex shrink-0 items-center gap-0.5 rounded bg-tint py-0.5 pl-1.5 pr-0.5 text-2xs font-medium text-primary-text">
              {selected.length} kept
              <button
                type="button"
                aria-label={`Clear kept ${noun}`}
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
            onFocus={() => { setFocused(true); setOpen(true); }}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setQ("");
                setOpen(false);
              }
              if (e.key === "Enter" && matches[0]) toggle(matches[0].id);
            }}
            placeholder={expanded ? placeholder : restingPlaceholder}
            aria-label={ariaLabel ?? `Search ${noun}`}
            className="h-full min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverContent
        align="start"
        sideOffset={6}
        className={cn(OPEN_WIDTH, "p-0", className)}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          // clicks in the field itself keep the menu open
          if ((e.target as HTMLElement).closest?.("[data-product-search]")) e.preventDefault();
        }}
      >
        <label className="flex cursor-pointer items-center gap-3 border-b border-border px-3 py-2.5 text-xs font-semibold text-foreground hover:bg-hover">
          <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={toggleAll} />
          {q.trim() ? `Select all results (${matches.length})` : `Select all (${matches.length} ${noun})`}
          {selected.length > 0 && <span className="ml-auto font-normal text-muted-foreground">{selected.length} kept</span>}
        </label>
        <div className="max-h-[340px] overflow-y-auto p-1">
          {matches.map((i) => (
            <label key={i.id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-hover">
              <Checkbox checked={sel.has(i.id)} onCheckedChange={() => toggle(i.id)} />
              {hasImages &&
                (i.image ? (
                  <img src={i.image} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
                ) : (
                  <span className="h-10 w-10 shrink-0 rounded bg-muted" />
                ))}
              <span className="min-w-0 flex-1">
                {i.meta && i.meta.length > 0 && (
                  <span className="flex flex-wrap items-center gap-x-1.5 text-2xs text-muted-foreground">
                    {i.meta.map((m, k) => (
                      <span key={k} className="flex items-center gap-x-1.5">
                        {k > 0 && <span className="h-3 w-px bg-border" />}
                        <span className="tabular-nums">
                          {m.label && <span className="font-semibold">{m.label} </span>}
                          {m.value}
                        </span>
                      </span>
                    ))}
                  </span>
                )}
                <span className="block truncate text-xs text-foreground">{i.name}</span>
              </span>
            </label>
          ))}
          {matches.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted-foreground">Nothing matches “{q}”.</p>}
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
    </>
  );
}
