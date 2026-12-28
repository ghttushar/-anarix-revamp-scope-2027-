import { useMemo, useState } from "react";
import { ArrowRight, ChevronDown, Info } from "lucide-react";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { StepFooter } from "@/components/kit";
import { TableEmpty } from "@/components/kit/EmptyState";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { HarvestBulkActions } from "./HarvestBulkActions";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { MatchType } from "./MatchTypeAdjust";

export interface HarvestPair {
  id: string;
  source: string;
  target: string;
  adType: "SP" | "SB" | "SD";
  targeting: "Manual" | "Auto";
  matchTypes: MatchType[];
  excludeBranded: boolean;
  negateInSource: boolean;
}

export const ALL_MATCH: MatchType[] = ["broad", "exact", "phrase"];
export const MATCH_LABEL: Record<MatchType, string> = { broad: "Broad", phrase: "Phrase", exact: "Exact" };
export const MATCH_ORDER: MatchType[] = ["broad", "phrase", "exact"];

/** The source → target ad group pairs mapped in Global configuration (mock). */
export const MOCK_HARVEST_PAIRS: HarvestPair[] = [
  ["Test AdGroup B1", "Test AdGroup B11"],
  ["Test AdGroup B11", "Test AdGroup B6"],
  ["Exact Bulk", "Phrase Bulk"],
  ["Phrase Bulk", "Exact Bulk"],
  ["Test AdGroup B6", "Test AdGroup B1"],
  ["Auto Discovery – Snacks", "Exact – Snacks"],
  ["Auto Discovery – Drinks", "Exact – Drinks"],
].map(([source, target], i) => ({
  id: `pair-${i + 1}`,
  source,
  target,
  adType: "SP",
  targeting: source.startsWith("Auto") ? "Auto" : "Manual",
  matchTypes: [...ALL_MATCH],
  excludeBranded: i === 4,
  negateInSource: false,
}));

const UNMAPPED = 224;
const matchText = (m: MatchType[]) => (m.length ? MATCH_ORDER.filter((t) => m.includes(t)).map((t) => MATCH_LABEL[t]).join(", ") : "None");

/** "SP · Manual" under an ad group name. */
function AdGroupCell({ name, pair }: { name: string; pair: HarvestPair }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-sm text-foreground">{name}</p>
      <p className="text-2xs text-muted-foreground">{pair.adType} · {pair.targeting}</p>
    </div>
  );
}

/** Which match types to add the harvested keyword as: a quiet dropdown with a checkbox per type. */
export function MatchTypePicker({ value, onChange, label, className }: { value: MatchType[]; onChange: (m: MatchType[]) => void; label?: string; className?: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className={cn("flex h-7 w-full items-center gap-1.5 rounded-md border border-input bg-card px-2 text-left text-xs hover:border-primary/40 data-[state=open]:border-primary/50", className)}
        >
          <span className={cn("min-w-0 flex-1 truncate", !value.length && "text-muted-foreground")}>{label ?? matchText(value)}</span>
          <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-40 p-1" onClick={(e) => e.stopPropagation()}>
        {MATCH_ORDER.map((t) => (
          <label key={t} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-hover">
            <Checkbox checked={value.includes(t)} onCheckedChange={() => onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t])} />
            {MATCH_LABEL[t]}
          </label>
        ))}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Keyword harvesting › Harvest from: the source → target ad group pairs this rule harvests keywords between. Tick the
 * pairs it should run on; per pair, which match types to add, whether to skip branded terms, and whether to negate the
 * harvested term in the source ad group. Ticked rows take bulk changes from the toolbar.
 */
export function HarvestPairs({
  pairs,
  onPairsChange,
  picked,
  onPickedChange,
  onBack,
  onNext,
  onSaveDraft,
}: {
  pairs: HarvestPair[];
  onPairsChange: (p: HarvestPair[]) => void;
  picked: Set<string>;
  onPickedChange: (s: Set<string>) => void;
  onBack: () => void;
  onNext: () => void;
  onSaveDraft: () => unknown;
}) {
  const [search, setSearch] = useState("");
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? pairs.filter((p) => p.source.toLowerCase().includes(q) || p.target.toLowerCase().includes(q)) : pairs;
  }, [pairs, search]);
  const allShown = shown.length > 0 && shown.every((p) => picked.has(p.id));
  const patch = (ids: string[], u: Partial<HarvestPair>) => onPairsChange(pairs.map((p) => (ids.includes(p.id) ? { ...p, ...u } : p)));
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onPickedChange(next);
  };
  const ticked = pairs.filter((p) => picked.has(p.id));
  const tickedIds = ticked.map((p) => p.id);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Choose what this automation harvests from</h2>
          <p className="text-xs text-muted-foreground">Tick the source → target ad group pairs this automation harvests keywords between. Unticked pairs are ignored.</p>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 text-faint" />
          {UNMAPPED} ad groups aren't mapped yet.
          <button type="button" className="font-medium text-primary-text hover:underline" onClick={() => toast.info("Global configuration", { description: "Map source and target ad groups there; they show up here as pairs." })}>
            Map them in Global configuration
          </button>
        </p>
      </div>

      <div>
        <DataTableToolbar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search ad groups"
          selection={{
            count: picked.size,
            total: pairs.length,
            onClear: () => onPickedChange(new Set()),
            onSelectAll: () => onPickedChange(new Set(pairs.map((p) => p.id))),
            actions: <HarvestBulkActions count={ticked.length} onApply={(patchAll) => patch(tickedIds, patchAll)} />,
          }}
        />
        <div data-table-frame className="rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[44px]">
                  <Checkbox
                    checked={allShown}
                    aria-label="Tick every pair"
                    onCheckedChange={() => {
                      const next = new Set(picked);
                      shown.forEach((p) => (allShown ? next.delete(p.id) : next.add(p.id)));
                      onPickedChange(next);
                    }}
                  />
                </TableHead>
                <TableHead>Source ad group</TableHead>
                <TableHead className="w-[32px]" aria-label="harvests into" />
                <TableHead>Target ad group</TableHead>
                <TableHead className="w-[190px]">Match types to add</TableHead>
                <TableHead className="w-[150px] text-center">Exclude branded terms</TableHead>
                <TableHead className="w-[150px] text-center">Negate in source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              empty={
                <TableEmpty
                  colSpan={7}
                  kind={search.trim() ? "no-results" : undefined}
                  title={search.trim() ? "No pairs match" : "No ad group pairs yet"}
                  tip={search.trim() ? "Try part of the source or target ad group name." : "Map source and target ad groups in Global configuration."}
                  action={search.trim() ? { label: "Clear search", onClick: () => setSearch("") } : undefined}
                />
              }
            >
              {shown.map((p) => (
                <TableRow key={p.id} className="group cursor-pointer" data-state={picked.has(p.id) ? "selected" : undefined} onClick={() => toggle(p.id)}>
                  <TableCell>
                    <Checkbox checked={picked.has(p.id)} aria-label={`Harvest ${p.source} into ${p.target}`} onClick={(e) => e.stopPropagation()} onCheckedChange={() => toggle(p.id)} />
                  </TableCell>
                  <TableCell><AdGroupCell name={p.source} pair={p} /></TableCell>
                  <TableCell className="px-0 text-center"><ArrowRight className="mx-auto h-3.5 w-3.5 text-faint" aria-hidden /></TableCell>
                  <TableCell><AdGroupCell name={p.target} pair={p} /></TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <MatchTypePicker value={p.matchTypes} onChange={(m) => patch([p.id], { matchTypes: m })} className="h-8" />
                  </TableCell>
                  <TableCell className="text-center [&>button]:mx-auto [&>button]:flex" onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={p.excludeBranded} aria-label={`Exclude branded terms for ${p.source}`} onCheckedChange={(v) => patch([p.id], { excludeBranded: !!v })} />
                  </TableCell>
                  <TableCell className="text-center [&>button]:mx-auto [&>button]:flex" onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={p.negateInSource} aria-label={`Negate in ${p.source}`} onCheckedChange={(v) => patch([p.id], { negateInSource: !!v })} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <StepFooter
        onBack={onBack}
        step={{ current: 1, total: 2, label: "Choose harvest pairs" }}
        draft={{ onSave: onSaveDraft }}
        onNext={onNext}
        nextLabel="Build the automation"
        nextDisabled={picked.size === 0 || ticked.some((p) => p.matchTypes.length === 0)}
        reason={picked.size === 0 ? "Tick at least one pair" : "Pick a match type for every ticked pair"}
      />
    </div>
  );
}
