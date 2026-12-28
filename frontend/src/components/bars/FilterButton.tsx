import { useState, type ReactNode } from "react";
import { Filter as Funnel, Plus, X } from "lucide-react"; // the funnel: the table toolbar's Filter tool everywhere
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AppliedChip, AppliedRow } from "@/components/kit/AppliedRow";
import { cn } from "@/lib/utils";
import type { FilterRule } from "@/lib/tableFilters";
import { BarIconButton } from "./BarIconButton";
import { BarChipTrigger } from "./BarChip";
import { BarApplied } from "./BarApplied";

const FILTER_OPERATORS = [
  "is", "is not", "contains", "starts with",
  "is less than", "is greater than",
  "is less than or equal to", "is greater than or equal to",
];

const blank = (fields: string[]): FilterRule => ({ id: crypto.randomUUID(), field: fields[0] || "", operator: "is", value: "" });

interface FilterButtonCommon {
  /**
   * "icon" (default): the table toolbar's Filter tool (funnel, count badge).
   * "chip": the page bar's Filters chip; with rules, what's applied is listed on the page bar's second line.
   */
  variant?: "icon" | "chip";
  /** Spell "Filter" out next to the icon (the toolbar's tool dock already names its tools). */
  named?: boolean;
  /** Controlled open state (e.g. an applied chip outside reopens the editor). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: "start" | "end";
  className?: string;
  /** Extra classes for the popover panel, e.g. a z-index above a custom overlay. */
  contentClassName?: string;
}

/** Rule filters: "Where GMV is greater than 500 · And Status is Live", applied with Apply. */
interface RuleFilterProps extends FilterButtonCommon {
  fields: string[];
  value: FilterRule[];
  onChange: (next: FilterRule[]) => void;
  /** chip variant: list the applied rules on the page bar's second line (default true). */
  showApplied?: boolean;
  count?: undefined;
  onClearAll?: undefined;
  children?: undefined;
}

/** Facet filters: the list's own options (FilterFacet / FilterOption / FilterThreshold) that apply as they're ticked. */
interface FacetFilterProps extends FilterButtonCommon {
  /** How many facets are on (the badge). */
  count: number;
  /** Shows "Clear all" in the footer. */
  onClearAll?: () => void;
  children: ReactNode;
  fields?: undefined;
  value?: undefined;
  onChange?: undefined;
  showApplied?: undefined;
}

export type FilterButtonProps = RuleFilterProps | FacetFilterProps;

/**
 * The app's one Filter control: the same trigger and popover in the table toolbar, the page bar and every list
 * (Signals' alerts, meetings, Work-station, the items modal). Pass `fields` + `value` for the rule editor, or children
 * (FilterFacet sections) for a list's own options.
 */
export function FilterButton(props: FilterButtonProps) {
  const { variant = "icon", named, open: openProp, onOpenChange, className, contentClassName } = props;
  const align = props.align ?? (variant === "chip" ? "start" : "end");
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = (o: boolean) => {
    if (openProp === undefined) setOwnOpen(o);
    onOpenChange?.(o);
  };

  const rules = props.fields !== undefined ? props : null;
  const count = rules ? rules.value.length : props.count ?? 0;

  // The rule editor works on a draft, seeded from what's applied each time it opens (however it was opened).
  const [draft, setDraft] = useState<FilterRule[]>([]);
  const [seeded, setSeeded] = useState(false);
  if (rules && open && !seeded) {
    setSeeded(true);
    setDraft(rules.value.length ? [...rules.value] : [blank(rules.fields)]);
  } else if (!open && seeded) {
    setSeeded(false);
  }
  const update = (id: string, key: keyof FilterRule, v: string) => setDraft((d) => d.map((r) => (r.id === id ? { ...r, [key]: v } : r)));
  const apply = () => {
    rules?.onChange(draft.filter((r) => r.field && r.value));
    setOpen(false);
  };

  const trigger =
    variant === "chip" ? (
      <BarChipTrigger icon={<Funnel />} label="Filters" value={count ? String(count) : "None"} className={className} />
    ) : (
      <BarIconButton
        icon={Funnel}
        label="Filter"
        name={named ? "Filter" : undefined}
        value={count > 0 ? String(count) : undefined}
        hint={count > 0 ? `${count} applied` : undefined}
        active={count > 0}
        badge={count}
        className={className}
      />
    );

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        {rules ? (
          /* The rule editor: one line per rule, Add + Cancel/Apply in the footer. */
          <PopoverContent align={align} className={cn("w-auto max-w-[92vw] p-0", contentClassName)}>
            <div className="space-y-2 p-2.5">
              {draft.map((rule, idx) => (
                <div key={rule.id} className="flex items-center gap-1.5">
                  <span className="w-11 shrink-0 pl-1 text-xs text-muted-foreground">{idx === 0 ? "Where" : "And"}</span>
                  <Select value={rule.field} onValueChange={(v) => update(rule.id, "field", v)}>
                    <SelectTrigger className="h-[var(--k-control-h)] w-[160px] px-2 text-xs"><SelectValue placeholder="Field" /></SelectTrigger>
                    <SelectContent>
                      {rules.fields.map((f) => (<SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>))}
                    </SelectContent>
                  </Select>
                  <Select value={rule.operator} onValueChange={(v) => update(rule.id, "operator", v)}>
                    <SelectTrigger className="h-[var(--k-control-h)] w-[132px] px-2 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {FILTER_OPERATORS.map((op) => (<SelectItem key={op} value={op} className="text-xs">{op}</SelectItem>))}
                    </SelectContent>
                  </Select>
                  <Input
                    value={rule.value}
                    onChange={(e) => update(rule.id, "value", e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") apply(); }}
                    placeholder="Value"
                    className="h-[var(--k-control-h)] w-[160px] px-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft((d) => d.filter((r) => r.id !== rule.id))}
                    className="flex h-[var(--k-control-h)] w-[var(--k-control-h)] shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground"
                    title="Remove filter"
                    aria-label="Remove filter"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1 border-t border-border px-2.5 py-2">
              <button type="button" onClick={() => setDraft((d) => [...d, blank(rules.fields)])} className="flex h-[var(--k-control-h)] items-center gap-1 rounded-md px-2 text-xs font-medium text-primary-text hover:bg-hover">
                <Plus className="h-3.5 w-3.5" />Add filter
              </button>
              <span className="flex-1" />
              <Button variant="text" size="xs" onClick={() => setOpen(false)}>Cancel</Button>
              <Button size="xs" onClick={apply}>Apply</Button>
            </div>
          </PopoverContent>
        ) : (
          <PopoverContent align={align} className={cn("w-[320px] max-w-[92vw] p-0", contentClassName)}>
            <div className="max-h-[400px] space-y-3 overflow-y-auto p-3">{props.children}</div>
            <div className="flex items-center gap-1 border-t border-border px-1.5 py-1">
              <span className="flex-1" />
              {props.onClearAll && (
                <Button variant="text" size="xs" onClick={props.onClearAll} disabled={count === 0}>Clear all</Button>
              )}
              <Button size="xs" onClick={() => setOpen(false)}>Done</Button>
            </div>
          </PopoverContent>
        )}
      </Popover>
      {rules && variant === "chip" && (rules.showApplied ?? true) && rules.value.length > 0 && (
        <BarApplied>
          <AppliedRow onAdd={() => setOpen(true)} onClearAll={() => rules.onChange([])}>
            {rules.value.map((r) => (
              <AppliedChip
                key={r.id}
                field={r.field}
                operator={r.operator}
                value={r.value}
                onEdit={() => setOpen(true)}
                onRemove={() => rules.onChange(rules.value.filter((x) => x.id !== r.id))}
              />
            ))}
          </AppliedRow>
        </BarApplied>
      )}
    </>
  );
}

/** One facet in a FilterButton panel: a small heading over its options. */
export function FilterFacet({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="space-y-px">{children}</div>
    </div>
  );
}

/** A tickable option in a facet, with an optional coloured dot (priority, status). */
export function FilterOption({ label, checked, onToggle, dot }: { label: ReactNode; checked: boolean; onToggle: () => void; dot?: string }) {
  return (
    <label className="-mx-1.5 flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-foreground hover:bg-hover">
      <Checkbox checked={checked} onCheckedChange={onToggle} className="h-3.5 w-3.5" />
      {dot && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dot }} />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </label>
  );
}

/** A value threshold facet: [> < =] $ [amount]. */
export function FilterThreshold<Op extends string>({
  ops, op, onOpChange, value, onValueChange, prefix = "$", placeholder = "1,000", ariaLabel = "Amount",
}: {
  ops: readonly Op[];
  op: NoInfer<Op>;
  onOpChange: (op: NoInfer<Op>) => void;
  value: string;
  onValueChange: (value: string) => void;
  prefix?: string;
  placeholder?: string;
  ariaLabel?: string;
}) {
  return (
    <div className="flex h-7 items-center overflow-hidden rounded-md border border-control-border bg-control focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
      {ops.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={op === o}
          onClick={() => onOpChange(o)}
          className={cn("h-full w-7 shrink-0 text-xs font-bold text-body transition-colors hover:bg-hover", op === o && "bg-selected text-primary-text hover:bg-selected")}
        >
          {o}
        </button>
      ))}
      <span aria-hidden className="h-4 w-px shrink-0 bg-border" />
      {prefix && <span className="pl-2 text-xs font-semibold text-faint">{prefix}</span>}
      <input
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent pl-0.5 pr-2 text-xs text-foreground outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}
