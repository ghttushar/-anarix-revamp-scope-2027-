import { useMemo, useState } from "react";
import { Trash2, X } from "lucide-react";
import { CampaignTypeMark } from "@/components/advertising/CampaignTypeMark";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { BarIconButton } from "@/components/bars/BarIconButton";
import { StepFooter } from "@/components/kit";
import { TableEmpty } from "@/components/kit/EmptyState";
import { useRequirementFocus } from "@/components/kit/DisabledReason";
import { NameCell } from "@/components/status/StatusBadge";
import { HoldButton } from "@/components/motion/HoldButton";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCurrency } from "@/contexts/CurrencyContext";
import { mockCampaigns } from "@/data/mockCampaigns";
import type { Campaign } from "@/types/campaign";
import { matchesFilters, type FilterGetters, type FilterRule } from "@/lib/tableFilters";
import { removeWithUndo } from "@/lib/undo";
import { mockRequest } from "@/lib/mockApi";

interface RuleCampaignSelectorProps {
  onBack: () => void;
  onSaveDraft: () => void;
  onApplyRule: () => void;
  ruleName: string;
  isEdit?: boolean;
}

/** The Filter editor's fields (table toolbar), read off a campaign. */
const CAMPAIGN_FILTERS: FilterGetters<Campaign> = {
  Status: (c) => c.status,
  Type: (c) => c.type,
  "Daily budget": (c) => c.dailyBudget,
  Spend: (c) => c.spend,
  Sales: (c) => c.sales,
  ROAS: (c) => c.roas,
  ACOS: (c) => c.acos,
};
const FILTER_FIELDS = Object.keys(CAMPAIGN_FILTERS);
const SEARCH_HINT = "Search by campaign name or ID";
/** The rule starts on live campaigns: a removable "Status is live" filter, shown in the toolbar's Filtered-by row. */
const LIVE_ONLY: FilterRule[] = [{ id: "live-only", field: "Status", operator: "is", value: "live" }];

const bySearch = (q: string) => (c: Campaign) => {
  const s = q.trim().toLowerCase();
  return !s || c.name.toLowerCase().includes(s) || c.id.toLowerCase().includes(s);
};

/** A table's title over its card: "All Campaigns 24". */
function TableTitle({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="mb-2 flex items-baseline gap-1.5 text-sm font-semibold text-foreground">
      {title} <span className="text-xs font-medium tabular-nums text-muted-foreground">{count.toLocaleString()}</span>
    </h2>
  );
}

/**
 * Rules › Choose campaigns: All Campaigns on the left, Added Campaigns on the right. Two compact tables, each with the
 * shared table toolbar (search, Filter, the Filtered-by row) over it as one card; both run to the page's line with blank
 * rows (data-table-fit), no totals or pagination.
 */
export function RuleCampaignSelector({ onBack, onSaveDraft, onApplyRule, ruleName, isEdit = false }: RuleCampaignSelectorProps) {
  const { formatCurrency } = useCurrency();
  const [leftSearch, setLeftSearch] = useState("");
  const [rightSearch, setRightSearch] = useState("");
  const [leftFilters, setLeftFilters] = useState<FilterRule[]>(LIVE_ONLY);
  const [rightFilters, setRightFilters] = useState<FilterRule[]>([]);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [selectedLeft, setSelectedLeft] = useState<Set<string>>(new Set());
  const [selectedRight, setSelectedRight] = useState<Set<string>>(new Set());

  const available = useMemo(
    () => mockCampaigns.filter((c) => !addedIds.has(c.id) && matchesFilters(c, leftFilters, CAMPAIGN_FILTERS) && bySearch(leftSearch)(c)),
    [leftSearch, leftFilters, addedIds],
  );
  const added = useMemo(
    () => mockCampaigns.filter((c) => addedIds.has(c.id) && matchesFilters(c, rightFilters, CAMPAIGN_FILTERS) && bySearch(rightSearch)(c)),
    [rightSearch, rightFilters, addedIds],
  );

  const toggle = (set: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) =>
    set((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allLeft = available.length > 0 && available.every((c) => selectedLeft.has(c.id));
  const allRight = added.length > 0 && added.every((c) => selectedRight.has(c.id));

  const addSelected = () => {
    setAddedIds((prev) => new Set([...prev, ...selectedLeft]));
    setSelectedLeft(new Set());
  };
  const nameOf = (id: string) => mockCampaigns.find((c) => c.id === id)?.name;
  // Removing is reversible: do it, and offer Undo (§23).
  const removeIds = (ids: string[]) =>
    removeWithUndo({
      label: ids.length === 1 ? "Campaign removed" : `${ids.length} campaigns removed`,
      detail: ids.length === 1 ? nameOf(ids[0]) : undefined,
      remove: () => {
        setAddedIds((prev) => { const next = new Set(prev); ids.forEach((id) => next.delete(id)); return next; });
        setSelectedRight((prev) => { const next = new Set(prev); ids.forEach((id) => next.delete(id)); return next; });
      },
      restore: () => setAddedIds((prev) => new Set([...prev, ...ids])),
      restoredLabel: ids.length === 1 ? "Campaign added back" : `${ids.length} campaigns added back`,
    });
  const point = useRequirementFocus();

  const leftDirty = leftSearch.trim() !== "" || leftFilters.length > 0;
  const metrics = (c: Campaign) => (
    <>
      <TableCell><CampaignTypeMark type={c.type} /></TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">{formatCurrency(c.dailyBudget)}</TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">{formatCurrency(c.spend)}</TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">{c.roas.toFixed(2)}</TableCell>
    </>
  );
  const heads = (
    <>
      <TableHead className="w-[150px]">Type</TableHead>
      <TableHead className="w-[100px] text-right">Daily budget</TableHead>
      <TableHead className="w-[90px] text-right">Spend</TableHead>
      <TableHead className="w-[70px] text-right">ROAS</TableHead>
    </>
  );

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-end gap-4">
        <span className="text-xs text-muted-foreground">
          Applying rule: <span className="font-medium text-foreground">{ruleName || "Untitled Rule"}</span>
        </span>
      </div>

      <div data-table-align className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* All campaigns */}
        <div className="min-w-0">
          <TableTitle title="All Campaigns" count={available.length} />
          <DataTableToolbar
            searchValue={leftSearch}
            onSearchChange={setLeftSearch}
            searchPlaceholder={SEARCH_HINT}
            filterFields={FILTER_FIELDS}
            activeFilters={leftFilters}
            onFiltersChange={setLeftFilters}
            primaryAction={{
              label: `Add${selectedLeft.size > 0 ? ` (${selectedLeft.size})` : ""}`,
              onClick: addSelected,
              disabled: selectedLeft.size === 0,
              hint: available.length > 0 ? "Tick campaigns to add them" : undefined,
            }}
          />
          <div data-table-frame data-table-fit className="overflow-hidden rounded-lg border border-border bg-card">
            <Table variant="compact">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[44px]">
                    <Checkbox
                      checked={allLeft}
                      disabled={available.length === 0}
                      aria-label="Select every campaign on this list"
                      onCheckedChange={() => setSelectedLeft(allLeft ? new Set() : new Set(available.map((c) => c.id)))}
                    />
                  </TableHead>
                  <TableHead>Campaign</TableHead>
                  {heads}
                </TableRow>
              </TableHeader>
              <TableBody
                empty={
                  <TableEmpty
                    colSpan={6}
                    kind={leftDirty ? (leftSearch.trim() ? "no-results" : "filtered") : undefined}
                    title={leftDirty ? "No campaigns match" : "Every campaign is added"}
                    tip={leftDirty ? "Try part of the name or the ID, or remove a filter." : "All your campaigns are on the right."}
                    action={leftDirty ? { label: "Clear search and filters", onClick: () => { setLeftSearch(""); setLeftFilters([]); } } : undefined}
                  />
                }
              >
                {available.map((c) => (
                  <TableRow key={c.id} className="group cursor-pointer" data-state={selectedLeft.has(c.id) ? "selected" : undefined} onClick={() => toggle(setSelectedLeft, c.id)}>
                    <TableCell>
                      <Checkbox checked={selectedLeft.has(c.id)} aria-label={`Select ${c.name}`} onClick={(e) => e.stopPropagation()} onCheckedChange={() => toggle(setSelectedLeft, c.id)} />
                    </TableCell>
                    <TableCell><NameCell name={c.name} status={c.status} extra={[c.id]} className="max-w-[260px]" /></TableCell>
                    {metrics(c)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Added campaigns */}
        <div className="min-w-0">
          <TableTitle title="Added Campaigns" count={addedIds.size} />
          <DataTableToolbar
            searchValue={rightSearch}
            onSearchChange={setRightSearch}
            searchPlaceholder={SEARCH_HINT}
            filterFields={FILTER_FIELDS}
            activeFilters={rightFilters}
            onFiltersChange={setRightFilters}
            selection={{
              count: selectedRight.size,
              onClear: () => setSelectedRight(new Set()),
              actions: (
                <HoldButton variant="icon" className="h-7 w-7" onConfirm={() => removeIds(Array.from(selectedRight))} aria-label="Hold to remove the ticked campaigns">
                  <Trash2 className="h-3.5 w-3.5" />
                </HoldButton>
              ),
            }}
            tools={
              <BarIconButton
                icon={Trash2}
                label="Remove every added campaign"
                name="Clear all"
                tone="danger"
                disabled={addedIds.size === 0}
                onClick={() => removeIds(Array.from(addedIds))}
              />
            }
          />
          <div data-table-frame data-table-fit className="overflow-hidden rounded-lg border border-border bg-card">
            <Table variant="compact">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[44px]">
                    <Checkbox
                      checked={allRight}
                      disabled={added.length === 0}
                      aria-label="Select every added campaign"
                      onCheckedChange={() => setSelectedRight(allRight ? new Set() : new Set(added.map((c) => c.id)))}
                    />
                  </TableHead>
                  <TableHead>Campaign</TableHead>
                  {heads}
                  <TableHead className="w-[44px]" aria-label="Remove" />
                </TableRow>
              </TableHeader>
              <TableBody
                empty={
                  addedIds.size === 0 ? (
                    <TableEmpty colSpan={7} title="No campaigns added yet" tip="Tick campaigns on the left and press Add — the rule runs only on these." />
                  ) : (
                    <TableEmpty
                      colSpan={7}
                      kind="filtered"
                      title="No added campaigns match"
                      action={{ label: "Clear search and filters", onClick: () => { setRightSearch(""); setRightFilters([]); } }}
                    />
                  )
                }
              >
                {added.map((c) => (
                  <TableRow key={c.id} className="group cursor-pointer" data-state={selectedRight.has(c.id) ? "selected" : undefined} onClick={() => toggle(setSelectedRight, c.id)}>
                    <TableCell>
                      <Checkbox checked={selectedRight.has(c.id)} aria-label={`Select ${c.name}`} onClick={(e) => e.stopPropagation()} onCheckedChange={() => toggle(setSelectedRight, c.id)} />
                    </TableCell>
                    <TableCell><NameCell name={c.name} status={c.status} extra={[c.id]} className="max-w-[260px]" /></TableCell>
                    {metrics(c)}
                    <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                      <HoldButton variant="icon" className="h-6 w-6" aria-label={`Hold to remove ${c.name}`} onConfirm={() => removeIds([c.id])}>
                        <X className="h-3 w-3" />
                      </HoldButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* Flow footer, as in the Campaign Creator */}
      <StepFooter
        onBack={onBack}
        backLabel="Back to rule"
        step={{ current: 2, total: 2, label: "Choose campaigns" }}
        draft={isEdit ? undefined : { onSave: onSaveDraft, hold: false }}
        onNext={onApplyRule}
        nextDisabled={addedIds.size === 0}
        reason="Add at least one campaign to apply this rule"
        onPointReason={() => point('[data-tb-primary]')}
        nextAction={() => mockRequest()}
        nextHold
        nextLabel={isEdit ? "Update Campaigns" : "Apply Rule"}
        nextMorph={isEdit ? { working: "Updating", done: "Updated" } : { working: "Activating", done: "Activated" }}
      />
    </div>
  );
}
