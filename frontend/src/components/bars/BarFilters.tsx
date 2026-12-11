import { useState } from "react";
import { Filter, Plus, X } from "lucide-react"; // the funnel: the same icon as the table toolbar's Filter tool
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AppliedChip, AppliedRow } from "@/components/kit/AppliedRow";
import type { FilterRule } from "@/lib/tableFilters";
import { BarChipTrigger } from "./BarChip";
import { BarApplied } from "./BarApplied";

const OPERATORS = [
  "is", "is not", "contains", "starts with",
  "is less than", "is greater than",
  "is less than or equal to", "is greater than or equal to",
];

const blank = (fields: string[]): FilterRule => ({ id: crypto.randomUUID(), field: fields[0] || "", operator: "is", value: "" });

/**
 * The page bar's Filters chip: the same compact rule editor as the table toolbar's Filter tool ("Where GMV is greater
 * than 500"), and what's applied listed on the page bar's second line (BarApplied) with edit / remove / clear all.
 */
export function BarFilters({ fields, value, onChange }: { fields: string[]; value: FilterRule[]; onChange: (next: FilterRule[]) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterRule[]>(value);

  const openEditor = (o: boolean) => {
    if (o) setDraft(value.length ? [...value] : [blank(fields)]);
    setOpen(o);
  };
  const update = (id: string, key: keyof FilterRule, v: string) => setDraft((d) => d.map((r) => (r.id === id ? { ...r, [key]: v } : r)));
  const apply = () => {
    onChange(draft.filter((r) => r.field && r.value));
    setOpen(false);
  };

  return (
    <>
      <Popover open={open} onOpenChange={openEditor}>
        <PopoverTrigger asChild>
          <BarChipTrigger icon={<Filter />} label="Filters" value={value.length ? String(value.length) : "None"} />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto max-w-[92vw] p-0">
          <div className="space-y-1 p-1.5">
            {draft.map((rule, idx) => (
              <div key={rule.id} className="flex items-center gap-1">
                <span className="w-9 shrink-0 pl-1 text-2xs text-muted-foreground">{idx === 0 ? "Where" : "And"}</span>
                <Select value={rule.field} onValueChange={(v) => update(rule.id, "field", v)}>
                  <SelectTrigger className="h-6 w-[112px] px-2 text-2xs"><SelectValue placeholder="Field" /></SelectTrigger>
                  <SelectContent>
                    {fields.map((f) => (<SelectItem key={f} value={f} className="text-xs">{f}</SelectItem>))}
                  </SelectContent>
                </Select>
                <Select value={rule.operator} onValueChange={(v) => update(rule.id, "operator", v)}>
                  <SelectTrigger className="h-6 w-[96px] px-2 text-2xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {OPERATORS.map((op) => (<SelectItem key={op} value={op} className="text-xs">{op}</SelectItem>))}
                  </SelectContent>
                </Select>
                <Input
                  value={rule.value}
                  onChange={(e) => update(rule.id, "value", e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") apply(); }}
                  placeholder="Value"
                  className="h-6 w-[96px] px-2 text-2xs"
                />
                <button
                  type="button"
                  onClick={() => setDraft((d) => d.filter((r) => r.id !== rule.id))}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-hover hover:text-foreground"
                  title="Remove rule"
                  aria-label="Remove rule"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-1 border-t border-border px-1.5 py-1">
            <button type="button" onClick={() => setDraft((d) => [...d, blank(fields)])} className="flex h-6 items-center gap-1 rounded px-1.5 text-2xs font-medium text-primary-text hover:bg-hover">
              <Plus className="h-3 w-3" />Add rule
            </button>
            <span className="flex-1" />
            <Button variant="text" size="xs" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="xs" onClick={apply}>Apply</Button>
          </div>
        </PopoverContent>
      </Popover>
      {value.length > 0 && (
        <BarApplied>
          <AppliedRow onAdd={() => openEditor(true)} onClearAll={() => onChange([])}>
            {value.map((r) => (
              <AppliedChip
                key={r.id}
                field={r.field}
                operator={r.operator}
                value={r.value}
                onEdit={() => openEditor(true)}
                onRemove={() => onChange(value.filter((x) => x.id !== r.id))}
              />
            ))}
          </AppliedRow>
        </BarApplied>
      )}
    </>
  );
}
