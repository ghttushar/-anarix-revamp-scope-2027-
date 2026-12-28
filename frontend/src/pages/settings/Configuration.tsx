import { useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowRight, Plus, Trash2, Wand2 } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";
import { StepFooter } from "@/components/kit";
import { TableEmpty } from "@/components/kit/EmptyState";
import { HoldButton } from "@/components/motion/HoldButton";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePersistentState } from "@/hooks/usePersistentState";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { HarvestBulkActions } from "@/components/rules/HarvestBulkActions";
import { MatchTypePicker, MATCH_LABEL, MATCH_ORDER, MOCK_HARVEST_PAIRS, type HarvestPair } from "@/components/rules/HarvestPairs";
import StepProducts from "@/legacy/app/components/pages/advertising-page/campaign-creator/steps/step-products";
import { EMPTY_DRAFT, flattenProducts, productsFor } from "@/legacy/app/components/pages/advertising-page/campaign-creator/campaign-creator.types";
import "@/legacy/app/components/pages/advertising-page/campaign-creator/campaign-creator.css";

type Tab = "metrics" | "hero-items" | "targeting-action";
const TABS: { value: Tab; label: string }[] = [
  { value: "metrics", label: "Metrics" },
  { value: "hero-items", label: "Hero items" },
  { value: "targeting-action", label: "Targeting action" },
];

/* ───────────────────────── Metrics ───────────────────────── */

interface Metrics {
  budget: string;
  marginKind: "percent" | "amount";
  margin: string;
  tacos: string;
  roas: string;
  revenue: string;
}
const EMPTY_METRICS: Metrics = { budget: "", marginKind: "percent", margin: "", tacos: "", roas: "", revenue: "" };

/** A number field with a unit mark inside it ($, %, ×), on the card colour. */
function UnitInput({ id, unit, value, onChange, placeholder, invalid, end }: { id: string; unit: string; value: string; onChange: (v: string) => void; placeholder?: string; invalid?: boolean; end?: boolean }) {
  return (
    <div
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-xs focus-within:border-primary/60 focus-within:ring-1 focus-within:ring-primary/25",
        invalid && "border-destructive focus-within:border-destructive focus-within:ring-destructive/30",
      )}
    >
      {!end && <span className="text-muted-foreground">{unit}</span>}
      <input
        id={id}
        type="number"
        min={0}
        inputMode="decimal"
        value={value}
        placeholder={placeholder ?? "0"}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid || undefined}
        className="min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-faint [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      {end && <span className="text-muted-foreground">{unit}</span>}
    </div>
  );
}

function MetricField({ id, label, hint, error, children }: { id: string; label: string; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-2xs font-medium text-muted-foreground">{label}</Label>
      {children}
      {error ? <p className="text-2xs text-destructive">{error}</p> : hint ? <p className="text-2xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function MetricsTab() {
  const [saved, setSaved] = usePersistentState<Metrics>("config:metrics", EMPTY_METRICS);
  const [m, setM] = useState<Metrics>(saved);
  const set = (patch: Partial<Metrics>) => setM((x) => ({ ...x, ...patch }));
  const num = (v: string) => (v === "" ? null : Number(v));
  const tacos = num(m.tacos);
  const errors = {
    margin: m.marginKind === "percent" && (num(m.margin) ?? 0) > 100 ? "A margin can't be over 100% of revenue" : null,
    tacos: tacos !== null && tacos > 100 ? "TACOS can't be over 100%" : null,
  };
  const dirty = JSON.stringify(m) !== JSON.stringify(saved);
  const invalid = !!(errors.margin || errors.tacos);

  return (
    <>
      <p className="text-xs text-muted-foreground">
        The goals your account optimises toward. Automations, Ann and the dashboards use them so decisions go beyond ROAS and revenue, toward profit.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 px-4 py-3.5">
            <h3 className="font-heading text-xs font-semibold text-foreground">Spend and revenue</h3>
            <MetricField id="cfg-budget" label="Budget" hint="Spread across every active campaign in this account.">
              <UnitInput id="cfg-budget" unit="$" value={m.budget} onChange={(budget) => set({ budget })} />
            </MetricField>
            <MetricField id="cfg-revenue" label="Target revenue" hint="The revenue you aim for over the same period.">
              <UnitInput id="cfg-revenue" unit="$" value={m.revenue} onChange={(revenue) => set({ revenue })} />
            </MetricField>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-3 px-4 py-3.5">
            <h3 className="font-heading text-xs font-semibold text-foreground">Efficiency targets</h3>
            <MetricField
              id="cfg-margin"
              label="Target profit margin"
              error={errors.margin}
              hint={m.marginKind === "percent" ? "As a percentage of revenue." : "As a profit amount per period."}
            >
              <div className="flex gap-2">
                <Select value={m.marginKind} onValueChange={(v) => set({ marginKind: v as Metrics["marginKind"] })}>
                  <SelectTrigger className="h-8 w-[172px] shrink-0 px-2.5 text-xs" aria-label="Margin as"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent" className="text-xs">Profit percentage</SelectItem>
                    <SelectItem value="amount" className="text-xs">Profit amount</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex-1">
                  <UnitInput id="cfg-margin" unit={m.marginKind === "percent" ? "%" : "$"} end={m.marginKind === "percent"} value={m.margin} onChange={(margin) => set({ margin })} invalid={!!errors.margin} />
                </div>
              </div>
            </MetricField>
            <div className="grid gap-3 sm:grid-cols-2">
              <MetricField id="cfg-tacos" label="TACOS target" error={errors.tacos} hint="Recommended 5% – 15%.">
                <UnitInput id="cfg-tacos" unit="%" end value={m.tacos} onChange={(t) => set({ tacos: t })} invalid={!!errors.tacos} />
              </MetricField>
              <MetricField id="cfg-roas" label="ROAS target" hint="A multiplier: 4.0 = $4 back per $1 spent.">
                <UnitInput id="cfg-roas" unit="×" end value={m.roas} onChange={(roas) => set({ roas })} />
              </MetricField>
            </div>
          </CardContent>
        </Card>
      </div>
      <SaveFooter
        label="Save metrics"
        disabled={!dirty || invalid}
        reason={invalid ? "Fix the highlighted targets" : "No changes to save"}
        onSave={() => mockRequest().then(() => { setSaved(m); toast.success("Metrics saved", { description: "Automations and Ann use the new targets from now on." }); })}
      />
    </>
  );
}

/* ───────────────────────── Hero items ───────────────────────── */

function HeroItemsTab() {
  const products = useMemo(() => productsFor("amazon"), []);
  const [saved, setSaved] = usePersistentState<string[]>("config:hero-items", []);
  const [ids, setIds] = useState<string[]>(saved);
  const draft = useMemo(() => ({ ...EMPTY_DRAFT, marketplace: "amazon" as const, productIds: ids, productGroups: [] }), [ids]);
  const selected = useMemo(() => flattenProducts(products).filter((p) => ids.includes(p.id)), [products, ids]);
  const dirty = [...ids].sort().join() !== [...saved].sort().join();
  return (
    <>
      <StepProducts
        plain
        heading={(dateRange) => (
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">Your hero items get priority in automations, Ann's suggestions and the dashboards. Add the products that matter most.</p>
            {dateRange}
          </div>
        )}
        draft={draft}
        products={products}
        selectedProducts={selected}
        onChange={(patch) => patch.productIds && setIds(patch.productIds)}
      />
      <SaveFooter
        label={`Save hero items${ids.length ? ` (${ids.length})` : ""}`}
        disabled={!dirty}
        reason="No changes to save"
        onSave={() => mockRequest().then(() => { setSaved(ids); toast.success("Hero items saved", { description: `${ids.length} product${ids.length === 1 ? "" : "s"} marked as hero items.` }); })}
      />
    </>
  );
}

/* ───────────────────────── Targeting action ───────────────────────── */

const AD_GROUPS = [...new Set(MOCK_HARVEST_PAIRS.flatMap((p) => [p.source, p.target])), "Broad – Snacks", "Broad – Drinks", "Exact – Protein bars"];
const UNMAPPED = 224;
const newPair = (i: number, source = "", target = ""): HarvestPair => ({
  id: `map-${Date.now()}-${i}`,
  source,
  target,
  adType: "SP",
  targeting: source.startsWith("Auto") ? "Auto" : "Manual",
  matchTypes: ["broad", "phrase", "exact"],
  excludeBranded: false,
  negateInSource: false,
});

function AdGroupSelect({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger className="h-7 px-2 text-xs" aria-label={label} onClick={(e) => e.stopPropagation()}><SelectValue placeholder="Pick an ad group" /></SelectTrigger>
      <SelectContent>
        {AD_GROUPS.map((g) => <SelectItem key={g} value={g} className="text-xs">{g}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function AdGroupText({ pair, name }: { pair: HarvestPair; name: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-xs text-foreground">{name}</p>
      <p className="text-2xs text-muted-foreground">{pair.adType} · {pair.targeting}</p>
    </div>
  );
}

function TargetingActionTab() {
  const [saved, setSaved] = usePersistentState<HarvestPair[]>("config:mappings", MOCK_HARVEST_PAIRS.slice(0, 5));
  const [rows, setRows] = useState<HarvestPair[]>(saved);
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [unmapped, setUnmapped] = useState(UNMAPPED);
  const edit = mode === "edit";
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? rows.filter((r) => r.source.toLowerCase().includes(q) || r.target.toLowerCase().includes(q)) : rows;
  }, [rows, search]);
  const patch = (id: string, u: Partial<HarvestPair>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...u } : r)));
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allShown = shown.length > 0 && shown.every((r) => picked.has(r.id));
  const dirty = JSON.stringify(rows) !== JSON.stringify(saved);

  // Leaving edit mode saves (the toolbar's Edit → Save, as in Campaign Manager). Unfinished rows (no ad group, the same
  // ad group twice, no match type) are left out of the save.
  const save = () => {
    const ok = rows.filter((r) => r.source && r.target && r.source !== r.target && r.matchTypes.length > 0);
    const dropped = rows.length - ok.length;
    return mockRequest().then(() => {
      setRows(ok);
      setSaved(ok);
      toast.success("Mappings saved", { description: dropped ? `${ok.length} pairs saved · ${dropped} unfinished left out` : `${ok.length} source → target pairs.` });
    });
  };

  const generate = () =>
    mockRequest().then(() => {
      const extra = MOCK_HARVEST_PAIRS.filter((p) => !rows.some((r) => r.source === p.source && r.target === p.target));
      setRows((rs) => [...rs, ...extra.map((p, i) => ({ ...p, id: `gen-${Date.now()}-${i}` }))]);
      setUnmapped((n) => Math.max(0, n - extra.length));
      toast.success(extra.length ? `${extra.length} mappings generated` : "Nothing new to map", { description: extra.length ? "Review them, then save." : "Every ad group with a match is already mapped." });
    });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Which ad group each one harvests keywords into, with the match types to add. Keyword harvesting automations run on these pairs.
        </p>
        {unmapped > 0 && (
          <p className="text-xs text-muted-foreground">
            <span className="font-medium tabular-nums text-foreground">{unmapped}</span> ad groups aren't mapped yet
          </p>
        )}
      </div>
      <div>
        <DataTableToolbar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search ad groups"
          showViewToggle
          viewMode={mode}
          onViewModeChange={(v) => { setMode(v); setPicked(new Set()); }}
          editDirty={dirty}
          onEditSave={save}
          onEditDiscard={() => setRows(saved)}
          primaryAction={{ label: "Generate mapping", icon: Wand2, onClick: generate, hint: "Map unmapped ad groups automatically", progress: { working: "Generating", done: "Generated" } }}
          selection={{ count: picked.size, total: rows.length, onClear: () => setPicked(new Set()), onSelectAll: () => setPicked(new Set(rows.map((r) => r.id))) }}
          editActions={
            <>
              <HarvestBulkActions count={picked.size} noun="mapping" onApply={(u) => setRows((rs) => rs.map((r) => (picked.has(r.id) ? { ...r, ...u } : r)))} />
              <HoldButton aria-label="Hold to remove the ticked mappings" disabled={picked.size === 0} onConfirm={() => { setRows((rs) => rs.filter((r) => !picked.has(r.id))); setPicked(new Set()); }}>
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </HoldButton>
            </>
          }
        />
        <div data-table-frame data-table-fit className="overflow-hidden rounded-lg border border-border bg-card">
          <Table variant="compact">
            <TableHeader>
              <TableRow>
                {edit && (
                  <TableHead className="w-[44px]">
                    <Checkbox checked={allShown} aria-label="Tick every mapping" onCheckedChange={() => setPicked(allShown ? new Set() : new Set(shown.map((r) => r.id)))} />
                  </TableHead>
                )}
                <TableHead>Source ad group</TableHead>
                <TableHead className="w-[32px]" aria-label="harvests into" />
                <TableHead>Target ad group</TableHead>
                <TableHead className="w-[200px]">Match types to add</TableHead>
                <TableHead className="w-[150px] text-center">Exclude branded terms</TableHead>
                <TableHead className="w-[150px] text-center">Negate in source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              empty={
                <TableEmpty
                  colSpan={7}
                  kind={search.trim() ? "no-results" : undefined}
                  title={search.trim() ? "No mappings match" : "No mappings yet"}
                  tip={search.trim() ? "Try part of the source or target ad group name." : "Generate mapping, or switch to Edit and add one."}
                  action={search.trim() ? { label: "Clear search", onClick: () => setSearch("") } : undefined}
                />
              }
            >
              {shown.map((r) => (
                <TableRow key={r.id} className={cn(edit && "cursor-pointer")} data-state={picked.has(r.id) ? "selected" : undefined} onClick={edit ? () => toggle(r.id) : undefined}>
                  {edit && (
                    <TableCell>
                      <Checkbox checked={picked.has(r.id)} aria-label={`Tick ${r.source || "new mapping"}`} onClick={(e) => e.stopPropagation()} onCheckedChange={() => toggle(r.id)} />
                    </TableCell>
                  )}
                  <TableCell onClick={edit ? (e) => e.stopPropagation() : undefined}>
                    {edit ? <AdGroupSelect label="Source ad group" value={r.source} onChange={(v) => patch(r.id, { source: v, targeting: v.startsWith("Auto") ? "Auto" : "Manual" })} /> : <AdGroupText pair={r} name={r.source} />}
                  </TableCell>
                  <TableCell className="px-0 text-center"><ArrowRight className="mx-auto h-3.5 w-3.5 text-faint" aria-hidden /></TableCell>
                  <TableCell onClick={edit ? (e) => e.stopPropagation() : undefined}>
                    {edit ? <AdGroupSelect label="Target ad group" value={r.target} onChange={(v) => patch(r.id, { target: v })} /> : <AdGroupText pair={r} name={r.target} />}
                  </TableCell>
                  <TableCell onClick={edit ? (e) => e.stopPropagation() : undefined}>
                    {edit ? (
                      <MatchTypePicker value={r.matchTypes} onChange={(m) => patch(r.id, { matchTypes: m })} />
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        {MATCH_ORDER.filter((t) => r.matchTypes.includes(t)).map((t) => (
                          <span key={t} className="rounded bg-track px-1.5 py-0.5 text-2xs font-medium text-body">{MATCH_LABEL[t]}</span>
                        ))}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-center [&>button]:mx-auto [&>button]:flex" onClick={edit ? (e) => e.stopPropagation() : undefined}>
                    {edit ? <Checkbox checked={r.excludeBranded} aria-label="Exclude branded terms" onCheckedChange={(v) => patch(r.id, { excludeBranded: !!v })} /> : <span className={cn("text-xs", r.excludeBranded ? "text-foreground" : "text-faint")}>{r.excludeBranded ? "Yes" : "—"}</span>}
                  </TableCell>
                  <TableCell className="text-center [&>button]:mx-auto [&>button]:flex" onClick={edit ? (e) => e.stopPropagation() : undefined}>
                    {edit ? <Checkbox checked={r.negateInSource} aria-label="Negate in source ad group" onCheckedChange={(v) => patch(r.id, { negateInSource: !!v })} /> : <span className={cn("text-xs", r.negateInSource ? "text-foreground" : "text-faint")}>{r.negateInSource ? "Yes" : "—"}</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {edit && (
          <button
            type="button"
            onClick={() => setRows((rs) => [...rs, newPair(rs.length)])}
            className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary-text"
          >
            <Plus className="h-3.5 w-3.5" />
            Add mapping
          </button>
        )}
      </div>
    </>
  );
}

/* ───────────────────────── Page ───────────────────────── */

/** The page's footer: one Save on the right (each tab saves its own settings). */
function SaveFooter({ label, disabled, reason, onSave }: { label: string; disabled: boolean; reason: string; onSave: () => Promise<unknown> }) {
  return <StepFooter nextLabel={label} nextDisabled={disabled} reason={reason} nextFinal nextAction={onSave} nextMorph={{ working: "Saving", done: "Saved" }} onNext={() => undefined} />;
}

/**
 * Settings › Configuration: the account's goals. Metrics (budget and targets), Hero items (the products that matter
 * most) and Targeting action (which ad group harvests into which). One tab at a time, each with its own Save.
 */
export default function Configuration() {
  const { tab: param } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const tab: Tab = TABS.some((t) => t.value === param) ? (param as Tab) : "metrics";
  return (
    <AppLayout>
      <div className="flex min-h-full min-w-0 flex-1 flex-col gap-4 [&_.bg-field]:bg-card">
        <PageHeader title="Configuration" subtitle="The goals, hero items and ad group mappings your automations and Ann work toward" />
        <UnderlineTabs sticky tabs={TABS} value={tab} onChange={(v) => navigate(`/settings/configuration/${v}`, { replace: true })} />
        {tab === "metrics" && <MetricsTab />}
        {tab === "hero-items" && <HeroItemsTab />}
        {tab === "targeting-action" && <TargetingActionTab />}
      </div>
    </AppLayout>
  );
}
