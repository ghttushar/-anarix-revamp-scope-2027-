import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Plus, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { BarSegmented, FilterButton, FilterFacet, FilterOption } from "@/components/bars";
import { DateField } from "@/components/kit/DatePicker";
import { SaveButton } from "@/components/motion/SaveButton";
import { useMarketplace } from "@/contexts/MarketplaceContext";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { AMAZON_COUNTRIES } from "@/data/mockCogs";
import { TODAY, addDays, batchesOf, moneyError, periodOn, periodsOf, settingsOf, unitCost } from "@/lib/cogs";
import { ui } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { CogsMethod, CogsSku, CostBatch, CostParts, CostPeriod, OversoldPolicy, SkuSettings } from "@/types/cogs";
import { useCogs } from "./CogsStore";
import { RecalcMark, useUnitMoney } from "./shared";

/*
  A SKU's costs, edited in place (Catalog › Products row, Profitability › COGS "Fix" row). Same shape as the campaign
  settings card: a head with what's being edited + Cancel / Save, a body that unfolds under it. Nothing saves until
  Save: added rows, edits and removals are all staged, then land together and the SKU recalculates in the background.
*/

const PARTS = [
  { key: "product", label: "Product", tip: "What you paid the supplier, per unit" },
  { key: "freight", label: "Freight", tip: "Shipping it to you or the warehouse" },
  { key: "duties", label: "Duties", tip: "Duties and tariffs" },
  { key: "prep", label: "Prep", tip: "Prep and packaging" },
  { key: "other", label: "Other", tip: "Anything else; name it in the label" },
] as const;
type PartKey = (typeof PARTS)[number]["key"];
type Parts = Record<PartKey, string>;
// Product, Freight, Duties and Prep get a column each; Other is one joined field: its name on the left, amount on the right.
const MAIN = PARTS.filter((p) => p.key !== "other");
const OTHER_TIP = "Anything else: name it on the left, amount on the right";

type PeriodStatus = "past" | "inEffect" | "upcoming";
type BatchStatus = "inStock" | "soldOut" | "new";
const PERIOD_STATUSES: { value: PeriodStatus; label: string }[] = [{ value: "inEffect", label: "In effect" }, { value: "upcoming", label: "Upcoming" }, { value: "past", label: "Past" }];
const BATCH_STATUSES: { value: BatchStatus; label: string }[] = [{ value: "inStock", label: "In stock" }, { value: "soldOut", label: "Sold out" }, { value: "new", label: "Added now" }];
const periodStatus = (r: { id: string; from: string }, inEffect?: string): PeriodStatus => (r.id === inEffect ? "inEffect" : r.from > TODAY ? "upcoming" : "past");
/** Rows the list shows before it scrolls on its own (and offers a Filter). */
const VISIBLE_ROWS = 5;

interface RowBase { id: string; isNew?: boolean; removed?: boolean; parts: Parts; otherLabel: string }
interface PeriodRow extends RowBase { from: string }
interface BatchRow extends RowBase { ref: string; received: string; qty: string }
interface SettingsDraft { method: CogsMethod; oversold: OversoldPolicy; fixedCost: string; allCountries: boolean }
interface Draft { settings: SettingsDraft; periods: PeriodRow[]; batches: BatchRow[]; batchMode: "unit" | "total" }

const s6 = (n: number) => String(Math.round(n * 1e6) / 1e6);
const partsDraft = (p?: CostParts): Parts => ({
  product: p ? s6(p.product) : "",
  freight: p?.freight ? s6(p.freight) : "",
  duties: p?.duties ? s6(p.duties) : "",
  prep: p?.prep ? s6(p.prep) : "",
  other: p?.other ? s6(p.other) : "",
});
const num = (v: string) => (v.trim() === "" ? 0 : Number(v));
const partsOf = (p: Parts, label: string, divideBy = 1): CostParts => ({
  product: num(p.product) / divideBy,
  freight: num(p.freight) / divideBy,
  duties: num(p.duties) / divideBy,
  prep: num(p.prep) / divideBy,
  other: num(p.other) / divideBy,
  otherLabel: label.trim() || undefined,
});
let seq = 0;
const newId = (k: string) => `${k}-new-${Date.now().toString(36)}-${++seq}`;

export function SkuCostEditor({ sku, onlyBatch, onClose, onSaved, onDirtyChange, className }: {
  sku: CogsSku;
  /** Edit just this batch (Inventory value › a batch's unit cost): the other batches stay as they are, out of view. */
  onlyBatch?: string;
  onClose: () => void;
  onSaved?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  className?: string;
}) {
  const { data, pricing, recalcOf, saveSku } = useCogs();
  const { isAmazon } = useMarketplace();
  const money = useUnitMoney();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLFormElement>(null);

  const base = useMemo<Draft>(() => {
    const s = settingsOf(data, sku.sku);
    return {
      settings: { method: s.method, oversold: s.oversold, fixedCost: s.fixedCost != null ? s6(s.fixedCost) : "", allCountries: !!s.allCountries },
      periods: periodsOf(data, sku.sku).map((p) => ({ id: p.id, from: p.from, parts: partsDraft(p), otherLabel: p.otherLabel ?? "" })),
      batches: batchesOf(data, sku.sku).map((b) => ({ id: b.id, ref: b.ref, received: b.received, qty: String(b.qty), parts: partsDraft(b), otherLabel: b.otherLabel ?? "" })),
      batchMode: "unit",
    };
    // Seed once per open; a save closes the editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sku.sku]);
  const [draft, setDraft] = useState<Draft>(base);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  // Past five rows the list scrolls on its own and a Filter shows; these are the statuses it can narrow to.
  const [periodShow, setPeriodShow] = useState<Set<PeriodStatus>>(new Set());
  const [batchShow, setBatchShow] = useState<Set<BatchStatus>>(new Set());

  const dirty = JSON.stringify({ ...draft, batchMode: "unit" }) !== JSON.stringify(base) || draft.batchMode !== "unit";
  useLeaveGuard(dirty, `Your cost changes to ${sku.sku} will be lost.`);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const method = draft.settings.method;
  const setSettings = (p: Partial<SettingsDraft>) => setDraft((d) => ({ ...d, settings: { ...d.settings, ...p } }));
  const setPeriod = (id: string, p: Partial<PeriodRow>) => setDraft((d) => ({ ...d, periods: d.periods.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
  const setBatch = (id: string, p: Partial<BatchRow>) => setDraft((d) => ({ ...d, batches: d.batches.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
  // A removed new row simply goes; a removed saved row is struck through until Save (it can be put back).
  const removePeriod = (r: PeriodRow) => setDraft((d) => ({ ...d, periods: r.isNew ? d.periods.filter((x) => x.id !== r.id) : d.periods.map((x) => (x.id === r.id ? { ...x, removed: !x.removed } : x)) }));
  const removeBatch = (r: BatchRow) => setDraft((d) => ({ ...d, batches: r.isNew ? d.batches.filter((x) => x.id !== r.id) : d.batches.map((x) => (x.id === r.id ? { ...x, removed: !x.removed } : x)) }));

  const addPeriod = () => setDraft((d) => {
    const last = [...d.periods].filter((p) => !p.removed).sort((a, b) => a.from.localeCompare(b.from)).pop();
    const from = last && last.from >= TODAY ? addDays(last.from, 1) : TODAY;
    return { ...d, periods: [...d.periods, { id: newId("per"), isNew: true, from, parts: partsDraft(), otherLabel: "" }] };
  });
  const addBatch = () => setDraft((d) => ({ ...d, batches: [...d.batches, { id: newId("bat"), isNew: true, ref: "", received: TODAY, qty: "", parts: partsDraft(), otherLabel: "" }] }));

  // Switching how batch costs are typed converts what's already there, so nothing changes meaning.
  const setBatchMode = (mode: "unit" | "total") => setDraft((d) => {
    if (mode === d.batchMode) return d;
    const conv = (r: BatchRow): BatchRow => {
      const q = num(r.qty);
      if (!(q > 0)) return r;
      const f = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? v : s6(mode === "total" ? Number(v) * q : Number(v) / q));
      return { ...r, parts: { product: f(r.parts.product), freight: f(r.parts.freight), duties: f(r.parts.duties), prep: f(r.parts.prep), other: f(r.parts.other) } };
    };
    return { ...d, batchMode: mode, batches: d.batches.map(conv) };
  });

  // ---- validation (phrased as the fix) ----
  const left = pricing[sku.sku]?.left ?? {};
  const savedQty = Object.fromEntries(batchesOf(data, sku.sku).map((b) => [b.id, b.qty]));
  const periodErrors = (r: PeriodRow) => {
    const e: Partial<Record<PartKey | "from", string>> = {};
    if (!r.from) e.from = "Pick a start date";
    else if (draft.periods.some((x) => x.id !== r.id && !x.removed && x.from === r.from)) e.from = "Another period starts that day";
    for (const p of PARTS) { const m = moneyError(r.parts[p.key], p.key === "product"); if (m) e[p.key] = m; }
    return e;
  };
  const batchErrors = (r: BatchRow) => {
    const e: Partial<Record<PartKey | "ref" | "received" | "qty", string>> = {};
    const refT = r.ref.trim();
    if (!refT) e.ref = "Enter the PO or shipment number";
    else if (refT.length > 100) e.ref = "Keep it to 100 characters";
    else if (draft.batches.some((x) => x.id !== r.id && !x.removed && x.ref.trim().toLowerCase() === refT.toLowerCase())) e.ref = "Another batch has this reference";
    if (!r.received) e.received = "Pick the received date";
    const q = Number(r.qty);
    const used = r.isNew ? 0 : (savedQty[r.id] ?? 0) - (left[r.id] ?? savedQty[r.id] ?? 0);
    if (!/^\d+$/.test(r.qty.trim()) || q < 1) e.qty = "Use a whole number, 1 or more";
    else if (q < used) e.qty = `${used} already sold from this batch`;
    for (const p of PARTS) { const m = moneyError(r.parts[p.key], p.key === "product"); if (m) e[p.key] = m; }
    return e;
  };
  const fixedErr = draft.settings.oversold === "FIXED" ? moneyError(draft.settings.fixedCost, true) : null;
  const livePeriods = draft.periods.filter((r) => !r.removed);
  const liveBatches = draft.batches.filter((r) => !r.removed);
  const errorCount =
    (method === "PERIOD" ? livePeriods : []).reduce((n, r) => n + Object.keys(periodErrors(r)).length, 0) +
    (method === "FIFO" ? liveBatches : []).reduce((n, r) => n + Object.keys(batchErrors(r)).length, 0) +
    (method === "FIFO" && fixedErr ? 1 : 0);

  /** False when a field still needs fixing: nothing is saved. */
  const save = () => {
    setTried(true);
    return errorCount > 0 ? false : send();
  };
  const send = async () => {
    setSaving(true);
    const settings: SkuSettings = {
      sku: sku.sku,
      method,
      oversold: draft.settings.oversold,
      fixedCost: draft.settings.oversold === "FIXED" ? num(draft.settings.fixedCost) : undefined,
      allCountries: isAmazon ? draft.settings.allCountries : undefined,
    };
    // Rows of the other method stay saved as they were (switching back finds them again).
    const periods: CostPeriod[] = livePeriods.map((r) => ({ id: r.isNew ? r.id.replace("-new", "") : r.id, sku: sku.sku, from: r.from, ...partsOf(r.parts, r.otherLabel) }));
    const batches: CostBatch[] = liveBatches.map((r) => ({
      id: r.isNew ? r.id.replace("-new", "") : r.id, sku: sku.sku, ref: r.ref.trim(), received: r.received, qty: Number(r.qty),
      ...partsOf(r.parts, r.otherLabel, draft.batchMode === "total" ? Number(r.qty) : 1),
    }));
    await saveSku(sku.sku, { settings, periods, batches });
    setSaving(false);
    onSaved?.();
    onClose();
  };

  const country = isAmazon ? `Amazon · ${AMAZON_COUNTRIES[0]}` : "Walmart · US";
  const inEffect = periodOn([...livePeriods].sort((a, b) => a.from.localeCompare(b.from)).map((r) => ({ id: r.id, sku: sku.sku, from: r.from, ...partsOf(r.parts, "") })), TODAY)?.id;
  const nextBatch = pricing[sku.sku]?.nextBatchId;
  const recalc = recalcOf(sku.sku);
  const fade = reduce ? { duration: 0 } : ui(0.18);

  return (
    <form
      ref={ref}
      data-table-panel
      className={cn("rounded-lg border border-primary/30 bg-card ring-2 ring-primary/10", className)}
      data-cost-editor={sku.sku}
      onSubmit={(e) => { e.preventDefault(); void save(); }}
      onKeyDown={(e) => {
        // Escape cancels, but not when it closes a date or select popover opened from inside.
        if (e.key === "Escape" && !saving && ref.current?.contains(e.target as Node)) { e.stopPropagation(); onClose(); }
      }}
    >
      {/* Head: what's being edited + Cancel / Save */}
      <div className="flex min-h-[3.25rem] items-center gap-3 border-b border-border px-4 py-2">
        <img src={sku.image} alt="" className="h-7 w-7 shrink-0 rounded bg-white object-contain ring-1 ring-border" />
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">Costs</h3>
          <div className="flex min-w-0 items-center gap-1.5 truncate text-2xs text-muted-foreground">
            <span className="tabular-nums">{sku.sku}</span><span aria-hidden>·</span>
            <span className="tabular-nums">{sku.itemId}</span><span aria-hidden>·</span>
            <span className="font-medium text-foreground">{country}</span>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {dirty && <motion.span key="d" className="shrink-0 text-2xs text-primary-text" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>Unsaved changes</motion.span>}
        </AnimatePresence>
        <div className="flex-1" />
        {tried && errorCount > 0 && <span className="shrink-0 text-2xs text-destructive" role="alert">Fix {errorCount} field{errorCount === 1 ? "" : "s"} to save</span>}
        <Button type="button" variant="text" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
        <SaveButton size="sm" disabled={!dirty} className="min-w-16" onSave={save}>Save</SaveButton>
      </div>

      {/* Body: how cost is worked out | the method's own rows */}
      <div className="grid gap-0 md:grid-cols-[240px_minmax(0,1fr)]">
        <div className="space-y-4 border-b border-border p-4 md:border-b-0 md:border-r">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-foreground">Method</div>
            <BarSegmented<CogsMethod> aria-label="Cost method" value={method} onChange={(v) => setSettings({ method: v })} items={[{ value: "PERIOD", label: "Period" }, { value: "FIFO", label: "FIFO" }]} />
            <p className="text-2xs leading-relaxed text-muted-foreground">
              {method === "PERIOD" ? "One cost from a date until the next period starts." : "Each shipment's own cost; sales use the oldest batch first."}
            </p>
          </div>

          <AnimatePresence initial={false} mode="wait">
            {method === "FIFO" ? (
              <motion.div key="fifo" className="space-y-1.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
                <label className="text-xs font-medium text-foreground" htmlFor={`os-${sku.sku}`}>When stock runs out</label>
                <Select value={draft.settings.oversold} onValueChange={(v) => setSettings({ oversold: v as OversoldPolicy })}>
                  <SelectTrigger id={`os-${sku.sku}`} className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LAST_BATCH">Last batch cost</SelectItem>
                    <SelectItem value="ZERO">Zero</SelectItem>
                    <SelectItem value="FIXED">Fixed cost</SelectItem>
                  </SelectContent>
                </Select>
                {draft.settings.oversold === "FIXED" && (
                  <div>
                    <Input aria-label="Fixed cost per unit" inputMode="decimal" placeholder="0.00" value={draft.settings.fixedCost} onChange={(e) => setSettings({ fixedCost: e.target.value })} className={cn("h-8 text-xs tabular-nums", tried && fixedErr && "border-destructive")} />
                    {tried && fixedErr && <p className="mt-1 text-2xs text-destructive">{fixedErr}</p>}
                  </div>
                )}
                <p className="text-2xs leading-relaxed text-muted-foreground">Prices units sold beyond every batch entered. They're flagged Oversold.</p>
              </motion.div>
            ) : (
              <motion.p key="period" className="rounded-md bg-muted/60 px-2.5 py-2 text-2xs leading-relaxed text-muted-foreground" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
                {sku.catalogCost != null
                  ? <>Before your first period, the catalog cost <span className="font-medium tabular-nums text-foreground">{money(sku.catalogCost)}</span> is used.</>
                  : <>No catalog cost: sales before your first period have no cost and are flagged.</>}
              </motion.p>
            )}
          </AnimatePresence>

          {isAmazon && (
            <label className="flex cursor-pointer items-start gap-2 text-xs text-foreground">
              <Checkbox checked={draft.settings.allCountries} onCheckedChange={(v) => setSettings({ allCountries: v === true })} className="mt-0.5" />
              <span>Apply method to all countries<span className="block text-2xs text-muted-foreground">Costs stay per country</span></span>
            </label>
          )}
        </div>

        <div className="min-w-0 p-4">
          {method === "PERIOD" ? (
            <RowsTable
              title="Cost periods"
              head={["Effective from", ...MAIN.map((p) => p.label), "Other", "Unit cost"]}
              tips={[undefined, ...MAIN.map((p) => p.tip), OTHER_TIP, "Sum of the five parts"]}
              rowCount={draft.periods.length}
              filter={<StatusFilter options={PERIOD_STATUSES} value={periodShow} onChange={setPeriodShow} />}
              empty="No periods yet. Add one to start a dated cost."
              addLabel="Add period"
              onAdd={addPeriod}
            >
              {draft.periods.filter((r) => periodShow.size === 0 || periodShow.has(periodStatus(r, inEffect))).map((r) => {
                const e = tried ? periodErrors(r) : {};
                const total = unitCost(partsOf(r.parts, ""));
                return (
                  <EditorRow key={r.id} removed={r.removed} isNew={r.isNew} onRemove={() => removePeriod(r)}>
                    <td className="py-1 pr-2 align-top">
                      <div className="flex items-center gap-1.5">
                        <DateField value={r.from} onChange={(v) => setPeriod(r.id, { from: v })} aria-label="Effective from" className={cn("h-8 w-[156px] text-xs", e.from && "border-destructive")} />
                        {inEffect === r.id && !r.removed && <span className="whitespace-nowrap rounded bg-positive-50 px-1.5 py-0.5 text-2xs font-medium text-positive-600">In effect</span>}
                      </div>
                      {e.from && <p className="mt-1 text-2xs text-destructive">{e.from}</p>}
                    </td>
                    {MAIN.map((p) => <MoneyCell key={p.key} label={p.label} value={r.parts[p.key]} error={e[p.key]} onChange={(v) => setPeriod(r.id, { parts: { ...r.parts, [p.key]: v } })} />)}
                    <OtherCell label={r.otherLabel} value={r.parts.other} error={e.other} onLabel={(v) => setPeriod(r.id, { otherLabel: v })} onValue={(v) => setPeriod(r.id, { parts: { ...r.parts, other: v } })} />
                    <td className="py-1 pr-2 text-right align-top"><span className="inline-block pt-2 text-xs font-semibold tabular-nums text-foreground">{money(total)}</span></td>
                  </EditorRow>
                );
              })}
            </RowsTable>
          ) : (
            <RowsTable
              title={onlyBatch ? "Batch" : "Batches"}
              aside={
                <span className="flex items-center gap-2 text-2xs text-muted-foreground">
                  Costs typed
                  <BarSegmented aria-label="Batch costs typed as" value={draft.batchMode} onChange={setBatchMode} items={[{ value: "unit", label: "Per unit" }, { value: "total", label: "Shipment total" }]} />
                </span>
              }
              head={["Reference", "Received", "Qty", "Left", ...MAIN.map((p) => p.label), "Other", "Unit cost"]}
              tips={["PO or shipment number", undefined, "Units received", "Units still on hand", ...[...MAIN.map((p) => p.tip), OTHER_TIP].map((t) => (draft.batchMode === "total" ? `${t}, for the whole shipment` : t)), draft.batchMode === "total" ? "Shipment total ÷ qty" : "Sum of the five parts"]}
              rowCount={onlyBatch ? 1 : draft.batches.length}
              filter={<StatusFilter options={BATCH_STATUSES} value={batchShow} onChange={setBatchShow} />}
              empty="No batches yet. Add each shipment you received."
              addLabel="Add batch"
              onAdd={onlyBatch ? undefined : addBatch}
            >
              {draft.batches.map((r) => {
                const e = tried ? batchErrors(r) : {};
                const q = num(r.qty);
                const per = draft.batchMode === "total" ? (q > 0 ? unitCost(partsOf(r.parts, "", q)) : null) : unitCost(partsOf(r.parts, ""));
                const leftNow = r.isNew ? q || null : left[r.id] != null ? left[r.id] + (q - (savedQty[r.id] ?? q)) : null;
                if (onlyBatch && r.id !== onlyBatch) return null;
                if (batchShow.size > 0 && !batchShow.has(r.isNew ? "new" : leftNow === 0 ? "soldOut" : "inStock")) return null;
                return (
                  <EditorRow key={r.id} removed={r.removed} isNew={r.isNew} onRemove={() => removeBatch(r)}>
                    <td className="py-1 pr-2 align-top">
                      <div className="flex items-center gap-1.5">
                        <Input aria-label="Reference" placeholder="PO-1043" value={r.ref} maxLength={120} onChange={(ev) => setBatch(r.id, { ref: ev.target.value })} className={cn("h-8 w-[126px] text-xs", e.ref && "border-destructive")} />
                        {nextBatch === r.id && !r.removed && <span className="whitespace-nowrap rounded bg-positive-50 px-1.5 py-0.5 text-2xs font-medium text-positive-600">Sells next</span>}
                      </div>
                      {e.ref && <p className="mt-1 max-w-[160px] text-2xs text-destructive">{e.ref}</p>}
                    </td>
                    <td className="py-1 pr-2 align-top">
                      <DateField value={r.received} onChange={(v) => setBatch(r.id, { received: v })} aria-label="Received" className={cn("h-8 w-[144px] text-xs", e.received && "border-destructive")} />
                      {e.received && <p className="mt-1 text-2xs text-destructive">{e.received}</p>}
                    </td>
                    <td className="py-1 pr-2 align-top">
                      <Input aria-label="Quantity" inputMode="numeric" placeholder="0" value={r.qty} onChange={(ev) => setBatch(r.id, { qty: ev.target.value })} className={cn("h-8 w-[66px] text-right text-xs tabular-nums", e.qty && "border-destructive")} />
                      {e.qty && <p className="mt-1 max-w-[120px] text-2xs text-destructive">{e.qty}</p>}
                    </td>
                    <td className="py-1 pr-3 text-right align-top"><span className="inline-block pt-2 text-xs tabular-nums text-muted-foreground">{leftNow ?? "—"}</span></td>
                    {MAIN.map((p) => <MoneyCell key={p.key} label={p.label} value={r.parts[p.key]} error={e[p.key]} onChange={(v) => setBatch(r.id, { parts: { ...r.parts, [p.key]: v } })} />)}
                    <OtherCell label={r.otherLabel} value={r.parts.other} error={e.other} onLabel={(v) => setBatch(r.id, { otherLabel: v })} onValue={(v) => setBatch(r.id, { parts: { ...r.parts, other: v } })} />
                    <td className="py-1 pr-2 text-right align-top">
                      <span className="inline-block pt-2 text-xs font-semibold tabular-nums text-foreground">{per == null ? "—" : money(per)}</span>
                    </td>
                  </EditorRow>
                );
              })}
            </RowsTable>
          )}
        </div>
      </div>

      {recalc && (
        <div className="flex items-center gap-2 border-t border-border px-4 py-2 text-2xs text-muted-foreground">
          <RecalcMark state={recalc} />
        </div>
      )}
    </form>
  );
}

function RowsTable({ title, aside, filter, rowCount, head, tips, empty, addLabel, onAdd, children }: {
  title: string; aside?: ReactNode; filter?: ReactNode; rowCount: number; head: string[]; tips: (string | undefined)[]; empty: string; addLabel: string; onAdd?: () => void; children: ReactNode[];
}) {
  // Up to five rows sit in the card as they are; past five the list gets its own scroll (head pinned, five rows tall)
  // and a Filter to narrow it.
  const many = rowCount > VISIBLE_ROWS;
  const box = useRef<HTMLDivElement>(null);
  const [maxH, setMaxH] = useState<number>();
  useLayoutEffect(() => {
    const el = box.current;
    if (!many || !el) return setMaxH(undefined);
    const headH = el.querySelector("thead")?.getBoundingClientRect().height ?? 0;
    const rows = [...el.querySelectorAll<HTMLElement>("tbody > tr")].slice(0, VISIBLE_ROWS);
    if (rows.length < VISIBLE_ROWS) return; // filtered down: keep the height so the card doesn't jump
    setMaxH(Math.ceil(headH + rows.reduce((h, r) => h + r.getBoundingClientRect().height, 0)) + 1);
  }, [many, rowCount]);
  const shown = children.filter(Boolean);
  return (
    <div>
      <div className="mb-2 flex min-h-8 items-center gap-2">
        <span className="text-xs font-medium text-foreground">{title}</span>
        {many && <span className="text-2xs tabular-nums text-muted-foreground">{rowCount}</span>}
        <span className="flex-1" />
        {aside}
        {many && filter}
      </div>
      <div ref={box} className={cn("overflow-x-auto", many && "overflow-y-auto overscroll-contain")} style={many && maxH ? { maxHeight: maxH } : undefined} data-cost-rows>
        <table className="w-full border-separate border-spacing-0 text-xs">
          <thead className={cn(many && "sticky top-0 z-[2] bg-card")}>
            <tr>
              {head.map((h, i) => (
                <th key={h} className={cn("whitespace-nowrap border-b border-border pb-1.5 pr-2 text-left text-2xs font-medium text-muted-foreground", (h === "Unit cost" || h === "Left") && "text-right")}>
                  {tips[i] ? (
                    <Tooltip><TooltipTrigger asChild><span tabIndex={0} className="cursor-help outline-none decoration-dotted underline-offset-2 hover:underline">{h}</span></TooltipTrigger><TooltipContent className="text-xs">{tips[i]}</TooltipContent></Tooltip>
                  ) : h}
                </th>
              ))}
              <th className="w-8 border-b border-border pb-1.5" aria-label="Remove" />
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr><td colSpan={head.length + 1} className="py-4 text-center text-2xs text-muted-foreground">{rowCount === 0 ? empty : "No rows match the filter."}</td></tr>
            ) : shown}
          </tbody>
        </table>
      </div>
      {onAdd && (
        <Button type="button" variant="text" size="sm" className="mt-1.5 h-7 gap-1 px-1.5 text-xs text-primary hover:text-primary" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" />{addLabel}
        </Button>
      )}
    </div>
  );
}

/** The rows' Filter (shown once a list passes five rows): tick statuses to show only those. */
function StatusFilter<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: Set<T>; onChange: (next: Set<T>) => void }) {
  return (
    <FilterButton count={value.size} onClearAll={() => onChange(new Set())} align="end">
      <FilterFacet label="Status">
        {options.map((o) => (
          <FilterOption
            key={o.value}
            label={o.label}
            checked={value.has(o.value)}
            onToggle={() => { const n = new Set(value); if (n.has(o.value)) n.delete(o.value); else n.add(o.value); onChange(n); }}
          />
        ))}
      </FilterFacet>
    </FilterButton>
  );
}

/** Other: one field, its name on the left and the amount on the right (like a match type's name and value). */
function OtherCell({ label, value, error, onLabel, onValue }: { label: string; value: string; error?: string; onLabel: (v: string) => void; onValue: (v: string) => void }) {
  return (
    <td className="py-1 pr-2 align-top">
      <div className={cn("flex h-8 w-[176px] items-stretch overflow-hidden rounded-md border border-input bg-field focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15", error && "border-destructive")}>
        <input aria-label="Other cost name" placeholder="Name" value={label} maxLength={60} onChange={(e) => onLabel(e.target.value)} className="min-w-0 flex-1 bg-transparent px-2 text-xs text-foreground outline-none placeholder:text-muted-foreground" />
        <span aria-hidden className="w-px shrink-0 bg-border" />
        <input aria-label="Other cost" inputMode="decimal" placeholder="0.00" value={value} onChange={(e) => onValue(e.target.value)} className="w-[72px] shrink-0 bg-transparent px-2 text-right text-xs tabular-nums text-foreground outline-none placeholder:text-muted-foreground" />
      </div>
      {error && <p className="mt-1 max-w-[176px] text-2xs leading-tight text-destructive">{error}</p>}
    </td>
  );
}

function EditorRow({ removed, isNew, onRemove, children }: { removed?: boolean; isNew?: boolean; onRemove: () => void; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.tr
      layout="position"
      initial={isNew && !reduce ? { opacity: 0, y: -4 } : false}
      animate={{ opacity: removed ? 0.45 : 1, y: 0 }}
      transition={ui(0.2)}
      className={cn("[&>td]:border-b [&>td]:border-border/60", removed && "line-through [&_input]:pointer-events-none [&_button[aria-haspopup]]:pointer-events-none")}
      aria-disabled={removed || undefined}
    >
      {children}
      <td className="py-1 align-top">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="mt-0.5 h-7 w-7 text-muted-foreground hover:text-foreground" aria-label={removed ? "Keep this row" : "Remove this row"} onClick={onRemove}>
              {removed ? <RotateCcw className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent className="text-xs">{removed ? "Keep it" : isNew ? "Remove" : "Remove on save"}</TooltipContent>
        </Tooltip>
      </td>
    </motion.tr>
  );
}

function MoneyCell({ label, value, error, onChange }: { label: string; value: string; error?: string; onChange: (v: string) => void }) {
  return (
    <td className="py-1 pr-2 align-top">
      <Input aria-label={label} inputMode="decimal" placeholder="0.00" value={value} onChange={(e) => onChange(e.target.value)} className={cn("h-8 w-[78px] text-right text-xs tabular-nums", error && "border-destructive")} />
      {error && <p className="mt-1 max-w-[96px] text-2xs leading-tight text-destructive">{error}</p>}
    </td>
  );
}

