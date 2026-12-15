import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ChevronDown, Lock, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { BarChip, BarSegmented } from "@/components/bars";
import { WithReason, ReasonMark } from "@/components/kit";
import scrollStyles from "@legacy/app/components/signals/alerts/alerts-scroll.module.scss";
import { TODAY, POLICY_LABEL, batchesOf, fmtDate, moneyError, periodsOf, settingsOf, unitCost } from "@/lib/cogs";
import type { CogsSku, CostBatch, CostParts, CostPeriod, OversoldPolicy } from "@/types/cogs";
import { useCogs } from "./CogsStore";
import { BatchDialog, ConfirmDelete, ConfirmMethod, PeriodDialog } from "./CostDialogs";
import { MethodChip, RecalcMark, useUnitMoney } from "./shared";
import { cn } from "@/lib/utils";

/*
  COGS › Costs, right column: one SKU. Settings first (method, oversold policy), then the method's own table:
  cost periods (with the catalog cost as the base row) or FIFO batches (oldest first, what's left, what sells next).
  The other method's rows stay saved and one click away, marked as not counting.
*/

const POLICIES: { value: OversoldPolicy; label: string; description: string }[] = [
  { value: "LAST_BATCH", label: POLICY_LABEL.LAST_BATCH, description: "Extra units cost what the newest batch cost" },
  { value: "ZERO", label: POLICY_LABEL.ZERO, description: "Extra units cost nothing until a batch is added" },
  { value: "FIXED", label: POLICY_LABEL.FIXED, description: "Extra units cost an amount you set" },
];

export function SkuCostDetail({ sku, country, isAmazon, onClose }: { sku: CogsSku; country: string; isAmazon: boolean; onClose: () => void }) {
  const { data, pricing, recalcOf, saveSettings } = useCogs();
  const money = useUnitMoney();
  const s = settingsOf(data, sku.sku);
  const p = pricing[sku.sku];
  const [switchTo, setSwitchTo] = useState<"PERIOD" | "FIFO" | "RESET" | null>(null);
  const [showOther, setShowOther] = useState(false);
  const [fixed, setFixed] = useState(s.fixedCost != null ? String(s.fixedCost) : "");
  const fixedErr = moneyError(fixed, true);
  const fixedWhy = fixedErr ? fixedErr : Number(fixed) === s.fixedCost ? "Change the amount to save it" : null;
  const isDefault = s.method === "PERIOD" && s.oversold === "LAST_BATCH";

  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[18px] border border-border bg-card">
      {/* Header */}
      <div className="flex items-start gap-3 border-b border-border px-6 py-4">
        <img src={sku.image} alt="" className="h-11 w-11 shrink-0 rounded-lg bg-white object-contain ring-1 ring-border" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
            <MethodChip method={s.method} />
            <span>{sku.sku}</span><span aria-hidden>·</span><span>{sku.itemId}</span><span aria-hidden>·</span>
            <span className="font-medium text-foreground">Editing {country} costs</span>
          </div>
          <div className="mt-1 line-clamp-1 text-[17.6px] font-semibold leading-snug text-foreground">{sku.name}</div>
        </div>
        <div className="shrink-0 text-right">
          <div className={cn("text-[22px] font-bold leading-none tabular-nums", p.currentCost == null ? "text-destructive" : "text-foreground")}>{p.currentCost == null ? "No cost" : money(p.currentCost)}</div>
          <div className="mt-1 flex items-center justify-end gap-2 text-2xs text-muted-foreground">
            <RecalcMark state={recalcOf(sku.sku)} />
            <span>Unit cost today</span>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 rounded-md p-1.5 text-muted-foreground hover:bg-hover hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>

      <div className={cn(scrollStyles.sleekScroll, "min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5")}>
        {/* Settings */}
        <section className="rounded-[14px] border border-border">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-foreground">Method</span>
              <BarSegmented
                aria-label="Cost method"
                value={s.method}
                onChange={(m) => m !== s.method && setSwitchTo(m)}
                items={[{ value: "PERIOD", label: "Period" }, { value: "FIFO", label: "FIFO" }]}
              />
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-foreground">If oversold</span>
              <WithReason reason={s.method === "PERIOD" ? "Only used on FIFO, when sales outrun the batches entered" : null}>
                <BarChip<OversoldPolicy>
                  label="Price at"
                  value={s.oversold}
                  options={POLICIES}
                  disabled={s.method === "PERIOD"}
                  onChange={(v) => saveSettings({ ...s, oversold: v, fixedCost: v === "FIXED" ? s.fixedCost : undefined })}
                />
              </WithReason>
            </div>
            {s.method === "FIFO" && s.oversold === "FIXED" && (
              <div className="flex items-center gap-2">
                <Input aria-label="Fixed cost per unit" inputMode="decimal" placeholder="0.00" value={fixed} onChange={(e) => setFixed(e.target.value)} className="h-8 w-[110px] text-xs tabular-nums" />
                <WithReason reason={fixedWhy}>
                  <Button size="sm" variant="outline" className="h-8" disabled={!!fixedWhy} onClick={() => saveSettings({ ...s, fixedCost: Number(fixed) })}><ReasonMark show={!!fixedWhy} />Save</Button>
                </WithReason>
              </div>
            )}
            {isAmazon && (
              <label className="flex items-center gap-2 text-xs text-foreground">
                <Switch checked={!!s.allCountries} onCheckedChange={(v) => saveSettings({ ...s, allCountries: v })} />
                All countries
              </label>
            )}
            <WithReason reason={isDefault ? "Already on Period with Last batch cost" : null} className="ml-auto">
              <Button size="sm" variant="ghost" className="h-8 text-xs" disabled={isDefault} onClick={() => setSwitchTo("RESET")}>
                {isDefault ? <ReasonMark show /> : <RotateCcw className="h-3.5 w-3.5" />}Reset to defaults
              </Button>
            </WithReason>
          </div>
        </section>

        {s.method === "PERIOD" ? (
          <>
            {p.currentCost == null && (
              <Banner tone="danger" title="No cost entered. Sales count COGS as 0.">
                Add a period below, or set a cost on the <Link to="/catalog/products" className="font-medium text-primary-text hover:underline">Products</Link> page.
              </Banner>
            )}
            <CostLadder sku={sku} periods={periodsOf(data, sku.sku)} />
            <PeriodsTable sku={sku} country={country} />
            <OtherMethod label="Batches" count={batchesOf(data, sku.sku).length} open={showOther} onToggle={() => setShowOther((o) => !o)} note="Saved, but not used while this SKU is on Period.">
              <BatchesTable sku={sku} country={country} inactive />
            </OtherMethod>
          </>
        ) : (
          <>
            {p.oversoldUnits > 0 && (
              <Banner tone="caution" title={`${p.oversoldUnits} units sold beyond your batches`}>
                They're priced at {s.oversold === "LAST_BATCH" ? "the last batch's cost" : s.oversold === "ZERO" ? "zero" : `the fixed cost (${money(s.fixedCost ?? 0)})`}. Add the missing batch and those sales are repriced.
              </Banner>
            )}
            <StockStrip sku={sku} />
            <BatchesTable sku={sku} country={country} />
            <OtherMethod label="Cost periods" count={periodsOf(data, sku.sku).length} open={showOther} onToggle={() => setShowOther((o) => !o)} note="Saved, but not used while this SKU is on FIFO.">
              <PeriodsTable sku={sku} country={country} inactive />
            </OtherMethod>
          </>
        )}
      </div>

      {switchTo && (
        <ConfirmMethod
          to={switchTo === "FIFO" ? "FIFO" : "Period"}
          reset={switchTo === "RESET"}
          open
          onOpenChange={(o) => !o && setSwitchTo(null)}
          onConfirm={() => saveSettings(switchTo === "RESET" ? { ...s, method: "PERIOD", oversold: "LAST_BATCH", fixedCost: undefined } : { ...s, method: switchTo })}
        />
      )}
    </div>
  );
}

function Banner({ tone, title, children }: { tone: "caution" | "danger"; title: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex items-start gap-2.5 rounded-[14px] px-4 py-3", tone === "danger" ? "bg-destructive-tint" : "bg-warning-tint")}>
      <AlertTriangle className={cn("mt-0.5 h-4 w-4 shrink-0", tone === "danger" ? "text-destructive" : "text-warning")} aria-hidden />
      <div className="text-xs text-foreground"><div className="font-semibold">{title}</div><div className="mt-0.5 text-muted-foreground">{children}</div></div>
    </div>
  );
}

function OtherMethod({ label, count, open, onToggle, note, children }: { label: string; count: number; open: boolean; onToggle: () => void; note: string; children: React.ReactNode }) {
  if (count === 0) return null;
  return (
    <div>
      <button type="button" onClick={onToggle} className="inline-flex items-center gap-1 text-2xs font-medium text-muted-foreground hover:text-foreground" aria-expanded={open}>
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", !open && "-rotate-90")} />{label} ({count}) · not counting
      </button>
      {open && (
        <div className="mt-2 space-y-2 opacity-80">
          <div className="text-2xs text-muted-foreground">{note}</div>
          {children}
        </div>
      )}
    </div>
  );
}

/** The unit cost over time as steps: the catalog cost first, then each period from its start date. */
function CostLadder({ sku, periods }: { sku: CogsSku; periods: CostPeriod[] }) {
  const money = useUnitMoney();
  if (periods.length === 0) return null;
  const start = "2026-06-01";
  const days = (a: string, b: string) => Math.max(1, (Date.parse(b) - Date.parse(a)) / 864e5);
  const steps = [
    ...(periods[0].from > start ? [{ key: "base", from: start, cost: sku.catalogCost, base: true }] : []),
    ...periods.map((p) => ({ key: p.id, from: p.from < start ? start : p.from, cost: unitCost(p) as number | null, base: false })),
  ];
  const max = Math.max(...steps.map((s) => s.cost ?? 0), 1);
  return (
    <section className="rounded-[14px] border border-border px-4 pb-3 pt-3.5">
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="font-semibold text-foreground">Unit cost over time</span>
        <span className="text-2xs text-muted-foreground">Since {fmtDate(start)}</span>
      </div>
      <div className="flex h-[76px] items-end gap-1">
        {steps.map((s, i) => {
          const to = steps[i + 1]?.from ?? TODAY;
          return (
            <div key={s.key} className="flex min-w-[64px] flex-col justify-end" style={{ flexGrow: days(s.from, to), flexBasis: 0 }}>
              <div className="mb-1 truncate text-2xs font-semibold tabular-nums text-foreground">{s.cost == null ? "No cost" : money(s.cost)}</div>
              <div
                className={cn("rounded-t-md", s.base ? "bg-muted" : "bg-primary/25", i === steps.length - 1 && !s.base && "bg-primary/50")}
                style={{ height: `${Math.max(6, ((s.cost ?? 0) / max) * 44)}px` }}
              />
              <div className="mt-1 truncate text-2xs text-muted-foreground">{s.base ? "Catalog cost" : fmtDate(s.from, false)}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function StockStrip({ sku }: { sku: CogsSku }) {
  const { data, pricing } = useCogs();
  const money = useUnitMoney();
  const p = pricing[sku.sku];
  const batches = batchesOf(data, sku.sku);
  const onHand = batches.reduce((n, b) => n + (p.left[b.id] ?? 0), 0);
  const value = batches.reduce((n, b) => n + (p.left[b.id] ?? 0) * unitCost(b), 0);
  const cells = [
    { label: "Units on hand", value: onHand.toLocaleString() },
    { label: "Stock value", value: money(Math.round(value * 100) / 100) },
    { label: "Units sold", value: p.soldUnits.toLocaleString() },
    { label: "Sold beyond batches", value: p.oversoldUnits.toLocaleString(), warn: p.oversoldUnits > 0 },
  ];
  return (
    <section className="grid grid-cols-4 divide-x divide-border rounded-[14px] border border-border">
      {cells.map((c) => (
        <div key={c.label} className="px-4 py-3">
          <div className="text-2xs text-muted-foreground">{c.label}</div>
          <div className={cn("mt-1 text-base font-semibold tabular-nums", c.warn ? "text-warning" : "text-foreground")}>{c.value}</div>
        </div>
      ))}
    </section>
  );
}

const PART_COLS: { key: keyof CostParts; label: string }[] = [
  { key: "product", label: "Product" },
  { key: "freight", label: "Freight" },
  { key: "duties", label: "Duties" },
  { key: "prep", label: "Prep" },
  { key: "other", label: "Other" },
];

function TableCard({ title, sub, action, children }: { title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-[14px] border border-border">
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <span className="text-xs font-semibold text-foreground">{title}</span>
          {sub && <span className="ml-2 text-2xs text-muted-foreground">{sub}</span>}
        </div>
        {action}
      </div>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

function RowActions({ onEdit, onDelete, label }: { onEdit: () => void; onDelete: () => void; label: string }) {
  return (
    <div className="flex justify-end gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
      <button type="button" onClick={onEdit} aria-label={`Edit ${label}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-hover hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={onDelete} aria-label={`Delete ${label}`} className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive-tint hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
    </div>
  );
}

const num = "text-right tabular-nums";

function PeriodsTable({ sku, country, inactive }: { sku: CogsSku; country: string; inactive?: boolean }) {
  const { data, deletePeriod } = useCogs();
  const money = useUnitMoney();
  const periods = periodsOf(data, sku.sku);
  const [editing, setEditing] = useState<CostPeriod | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<CostPeriod | null>(null);
  const part = (n: number) => (n ? money(n) : <span className="text-faint">—</span>);
  return (
    <>
      <TableCard
        title="Cost periods"
        sub={periods.length ? `${periods.length} period${periods.length === 1 ? "" : "s"} · each runs until the next starts` : "None yet"}
        action={<Button size="sm" variant={inactive ? "ghost" : "outline"} className="h-8 text-xs" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" />Add period</Button>}
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-[150px]">Effective from</TableHead>
              {PART_COLS.map((c) => <TableHead key={c.key} className={num}>{c.label}</TableHead>)}
              <TableHead className={num}>Unit cost</TableHead>
              <TableHead className="w-[76px]"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* The catalog cost: the base before the first period (edited on the Products page). */}
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableCell>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="h-3 w-3" aria-hidden />Catalog cost</div>
                <div className="text-2xs text-faint">{periods.length ? `Before ${fmtDate(periods[0].from)}` : "Used for every sale"}</div>
              </TableCell>
              <TableCell colSpan={PART_COLS.length} className="text-2xs text-muted-foreground">
                The single cost from the Catalog. <Link to="/catalog/products" className="font-medium text-primary-text hover:underline">Edit in Products</Link>
              </TableCell>
              <TableCell className={cn(num, "font-semibold")}>{sku.catalogCost == null ? <span className="text-destructive">No cost</span> : money(sku.catalogCost)}</TableCell>
              <TableCell />
            </TableRow>
            {periods.map((p) => (
              <TableRow key={p.id} className="group">
                <TableCell className="text-xs font-medium text-foreground">{fmtDate(p.from)}</TableCell>
                {PART_COLS.map((c) => (
                  <TableCell key={c.key} className={cn(num, "text-xs")}>
                    {part(p[c.key] as number)}
                    {c.key === "other" && p.otherLabel && <div className="text-2xs text-faint">{p.otherLabel}</div>}
                  </TableCell>
                ))}
                <TableCell className={cn(num, "text-xs font-semibold text-foreground")}>{money(unitCost(p))}</TableCell>
                <TableCell><RowActions label={`period from ${fmtDate(p.from)}`} onEdit={() => setEditing(p)} onDelete={() => setDeleting(p)} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
      <PeriodDialog sku={sku} country={country} period={editing} open={adding || !!editing} onOpenChange={(o) => { if (!o) { setAdding(false); setEditing(null); } }} />
      {deleting && (
        <ConfirmDelete what={`the period from ${fmtDate(deleting.from)}`} from={deleting.from} open onOpenChange={(o) => !o && setDeleting(null)} onConfirm={() => deletePeriod(deleting.id)} />
      )}
    </>
  );
}

function BatchesTable({ sku, country, inactive }: { sku: CogsSku; country: string; inactive?: boolean }) {
  const { data, pricing, deleteBatch } = useCogs();
  const money = useUnitMoney();
  const p = pricing[sku.sku];
  const batches = batchesOf(data, sku.sku);
  const [editing, setEditing] = useState<CostBatch | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<CostBatch | null>(null);
  const part = (n: number) => (n ? money(n) : <span className="text-faint">—</span>);
  return (
    <>
      <TableCard
        title="Batches"
        sub={batches.length ? "Oldest first: sales use up the oldest batch, then the next" : "None yet: every sale is oversold until one is added"}
        action={<Button size="sm" variant={inactive ? "ghost" : "outline"} className="h-8 text-xs" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" />Add batch</Button>}
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-[150px]">Reference</TableHead>
              <TableHead>Received</TableHead>
              <TableHead className={num}>Qty</TableHead>
              <TableHead className="min-w-[120px]">Left</TableHead>
              {PART_COLS.map((c) => <TableHead key={c.key} className={num}>{c.label}</TableHead>)}
              <TableHead className={num}>Unit cost</TableHead>
              <TableHead className={num}>Value left</TableHead>
              <TableHead className="w-[76px]"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batches.map((b) => {
              const left = inactive ? b.qty : p.left[b.id] ?? b.qty;
              const next = !inactive && p.nextBatchId === b.id;
              return (
                <TableRow key={b.id} className="group">
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                      {b.ref}
                      {next && <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-2xs font-medium text-primary-text">Sells next</span>}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{fmtDate(b.received)}</TableCell>
                  <TableCell className={cn(num, "text-xs")}>{b.qty.toLocaleString()}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-muted">
                        <span className={cn("absolute inset-y-0 left-0 rounded-full", left === 0 ? "bg-muted-foreground/30" : "bg-primary")} style={{ width: `${(left / b.qty) * 100}%` }} />
                      </span>
                      <span className={cn("text-xs tabular-nums", left === 0 ? "text-muted-foreground" : "text-foreground")}>{left === 0 ? "Sold out" : left.toLocaleString()}</span>
                    </div>
                  </TableCell>
                  {PART_COLS.map((c) => <TableCell key={c.key} className={cn(num, "text-xs")}>{part(b[c.key] as number)}</TableCell>)}
                  <TableCell className={cn(num, "text-xs font-semibold text-foreground")}>{money(unitCost(b))}</TableCell>
                  <TableCell className={cn(num, "text-xs")}>{money(Math.round(left * unitCost(b) * 100) / 100)}</TableCell>
                  <TableCell><RowActions label={`batch ${b.ref}`} onEdit={() => setEditing(b)} onDelete={() => setDeleting(b)} /></TableCell>
                </TableRow>
              );
            })}
            {batches.length === 0 && (
              <TableRow className="hover:bg-transparent"><TableCell colSpan={PART_COLS.length + 7} className="py-8 text-center text-xs text-muted-foreground">No batches yet. Add the shipments you've received, with what each cost.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableCard>
      <BatchDialog sku={sku} country={country} batch={editing} open={adding || !!editing} onOpenChange={(o) => { if (!o) { setAdding(false); setEditing(null); } }} />
      {deleting && (
        <ConfirmDelete what={`batch ${deleting.ref}`} from={deleting.received} open onOpenChange={(o) => !o && setDeleting(null)} onConfirm={() => deleteBatch(deleting.id)} />
      )}
    </>
  );
}
