import { useState, type ReactNode } from "react";
import { Ban, ListChecks, ShieldOff } from "lucide-react";
import { BarIconButton } from "@/components/bars";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { MatchType } from "./MatchTypeAdjust";

const MATCH: { id: MatchType; label: string }[] = [
  { id: "broad", label: "Broad" },
  { id: "phrase", label: "Phrase" },
  { id: "exact", label: "Exact" },
];

export interface HarvestBulkPatch {
  matchTypes?: MatchType[];
  excludeBranded?: boolean;
  negateInSource?: boolean;
}

/**
 * Bulk actions for ad group pairs (Keyword harvesting rule, Configuration › Targeting action), built like Campaign
 * Manager's: icon + name buttons in the toolbar's Bulk actions strip, each opening a small panel that applies to the
 * ticked rows.
 */
export function HarvestBulkActions({ count, noun = "pair", onApply }: { count: number; noun?: string; onApply: (patch: HarvestBulkPatch) => void }) {
  const [open, setOpen] = useState<null | "match" | "branded" | "negate">(null);
  const [match, setMatch] = useState<MatchType[]>(["broad", "phrase", "exact"]);
  const [flag, setFlag] = useState(true);
  const none = count === 0;
  const nouns = `${count} ${noun}${count === 1 ? "" : "s"}`;
  const hint = none ? `Tick ${noun}s first` : `Applies to ${nouns}`;
  const dim = none ? "opacity-45 hover:bg-transparent hover:text-muted-foreground cursor-not-allowed" : undefined;

  const popover = (key: NonNullable<typeof open>) => ({
    open: open === key,
    onOpenChange: (o: boolean) => {
      if (o && none) return;
      setOpen(o ? key : null);
      if (o) setFlag(true);
    },
  });

  const panel = (title: string, body: ReactNode, onApply: () => void, disabled = false) => (
    <PopoverContent className="w-60 space-y-3 p-3" align="end">
      <div>
        <p className="text-xs font-medium text-foreground">{title}</p>
        <p className="text-2xs text-muted-foreground">Applies to {nouns}</p>
      </div>
      {body}
      <div className="flex justify-end gap-1">
        <Button variant="text" size="xs" onClick={() => setOpen(null)}>Cancel</Button>
        <Button size="xs" onClick={onApply} disabled={disabled}>Apply</Button>
      </div>
    </PopoverContent>
  );

  /** On / off for a yes-no column. */
  const onOff = (on: string, off: string) => (
    <div className="grid grid-cols-2 gap-1 rounded-md bg-track p-0.5">
      {[true, false].map((v) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => setFlag(v)}
          className={cn("h-7 rounded-[5px] text-xs font-medium transition-colors", flag === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {v ? on : off}
        </button>
      ))}
    </div>
  );

  const apply = (patch: HarvestBulkPatch, message: string) => {
    onApply(patch);
    toast.success(`${message} on ${nouns}`);
    setOpen(null);
  };

  return (
    <>
      <Popover {...popover("match")}>
        <PopoverTrigger asChild>
          <BarIconButton data-write-action icon={ListChecks} name="Match types" label="Match types to add" hint={hint} aria-disabled={none} className={dim} />
        </PopoverTrigger>
        {panel(
          "Match types to add",
          <div className="space-y-0.5">
            {MATCH.map((m) => (
              <label key={m.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1.5 text-xs hover:bg-hover">
                <Checkbox checked={match.includes(m.id)} onCheckedChange={() => setMatch((x) => (x.includes(m.id) ? x.filter((y) => y !== m.id) : [...x, m.id]))} />
                {m.label}
              </label>
            ))}
          </div>,
          () => apply({ matchTypes: match }, "Match types set"),
          match.length === 0,
        )}
      </Popover>

      <Popover {...popover("branded")}>
        <PopoverTrigger asChild>
          <BarIconButton data-write-action icon={ShieldOff} name="Exclude branded" label="Exclude branded terms" hint={hint} aria-disabled={none} className={dim} />
        </PopoverTrigger>
        {panel("Exclude branded terms", onOff("Exclude", "Include"), () => apply({ excludeBranded: flag }, flag ? "Branded terms excluded" : "Branded terms included"))}
      </Popover>

      <Popover {...popover("negate")}>
        <PopoverTrigger asChild>
          <BarIconButton data-write-action icon={Ban} name="Negate in source" label="Negate in source ad group" hint={hint} aria-disabled={none} className={dim} />
        </PopoverTrigger>
        {panel("Negate in source ad group", onOff("Negate", "Don't negate"), () => apply({ negateInSource: flag }, flag ? "Negate in source on" : "Negate in source off"))}
      </Popover>
    </>
  );
}
