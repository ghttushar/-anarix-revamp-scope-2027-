import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BarSegmented } from "@/components/bars";
import { Field, WithReason, ReasonMark } from "@/components/kit";
import { COST_PART_FIELDS, TODAY, batchesOf, fmtDate, moneyError, periodsOf, unitCost } from "@/lib/cogs";
import type { CostBatch, CostParts, CostPeriod, CogsSku } from "@/types/cogs";
import { useCogs } from "./CogsStore";
import { useUnitMoney } from "./shared";

/*
  Add / edit a cost period or a FIFO batch (edits open above the screen, as a Dialog). The five per-unit cost parts sum
  into the unit cost live; the server does the same sum. A batch's freight can be typed as the shipment total, which is
  divided by the quantity received (the backend only takes per-unit amounts).
*/

type PartKey = (typeof COST_PART_FIELDS)[number]["key"];
type Draft = Record<PartKey, string> & { otherLabel: string };

const draftOf = (p?: CostParts): Draft => ({
  product: p ? String(p.product) : "",
  freight: p?.freight ? String(p.freight) : "",
  duties: p?.duties ? String(p.duties) : "",
  prep: p?.prep ? String(p.prep) : "",
  other: p?.other ? String(p.other) : "",
  otherLabel: p?.otherLabel ?? "",
});
const num = (s: string) => (s.trim() === "" ? 0 : Number(s));
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

function CostPartsFields({ draft, set, touched, touch, freightTotal, qty }: {
  draft: Draft;
  set: (k: keyof Draft, v: string) => void;
  touched: Set<string>;
  touch: (k: string) => void;
  /** Batch only: freight typed as the shipment total. */
  freightTotal?: { on: boolean; toggle: (on: boolean) => void };
  qty?: number;
}) {
  const money = useUnitMoney();
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
      {COST_PART_FIELDS.map((f) => {
        const asTotal = f.key === "freight" && freightTotal?.on;
        const err = touched.has(f.key) ? moneyError(draft[f.key], f.required) : null;
        const perUnit = asTotal && qty ? round6(num(draft.freight) / qty) : null;
        return (
          <Field
            key={f.key}
            label={
              f.key === "freight" && freightTotal ? (
                <span className="flex items-center justify-between gap-2">
                  {asTotal ? "Freight, whole shipment" : "Freight"}
                  <BarSegmented
                    aria-label="Freight entered as"
                    className="scale-90"
                    value={freightTotal.on ? "total" : "unit"}
                    onChange={(v) => freightTotal.toggle(v === "total")}
                    items={[{ value: "unit", label: "Per unit" }, { value: "total", label: "Total" }]}
                  />
                </span>
              ) : f.label
            }
            optional={!f.required && !(f.key === "freight" && freightTotal)}
            error={err}
            hint={asTotal ? (qty ? `= ${money(perUnit ?? 0)} per unit over ${qty} units` : "Enter the quantity to split it per unit") : f.key === "product" ? "Per unit" : undefined}
          >
            <Input inputMode="decimal" placeholder="0.00" value={draft[f.key]} onChange={(e) => set(f.key, e.target.value)} onBlur={() => touch(f.key)} className="h-9 tabular-nums" />
          </Field>
        );
      })}
      <Field label="Other cost label" optional>
        <Input placeholder="e.g. Inspection" value={draft.otherLabel} onChange={(e) => set("otherLabel", e.target.value)} className="h-9" />
      </Field>
    </div>
  );
}

function UnitCostReadout({ value }: { value: number }) {
  const money = useUnitMoney();
  return (
    <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2.5">
      <span className="text-xs text-muted-foreground">Unit cost <span className="text-faint">· sum of the five parts</span></span>
      <span className="text-base font-semibold tabular-nums text-foreground">{money(value)}</span>
    </div>
  );
}

function partsOf(d: Draft, freightPerUnit?: number): CostParts {
  return { product: num(d.product), freight: freightPerUnit ?? num(d.freight), duties: num(d.duties), prep: num(d.prep), other: num(d.other), otherLabel: d.otherLabel.trim() || undefined };
}
const partsError = (d: Draft) => COST_PART_FIELDS.map((f) => moneyError(d[f.key], f.required)).find(Boolean) ?? null;

function DialogHeadFor({ title, sku, country }: { title: string; sku: CogsSku; country: string }) {
  return (
    <DialogHeader>
      <DialogTitle className="text-base">{title}</DialogTitle>
      <DialogDescription className="flex items-center gap-2 text-xs">
        <img src={sku.image} alt="" className="h-6 w-6 rounded bg-white object-contain ring-1 ring-border" />
        <span className="min-w-0 truncate">{sku.name}</span>
        <span className="shrink-0 text-faint">· {sku.sku} · {country}</span>
      </DialogDescription>
    </DialogHeader>
  );
}

export function PeriodDialog({ sku, period, open, onOpenChange, country }: {
  sku: CogsSku; period: CostPeriod | null; open: boolean; onOpenChange: (o: boolean) => void; country: string;
}) {
  const { data, savePeriod } = useCogs();
  const [from, setFrom] = useState(TODAY);
  const [draft, setDraft] = useState<Draft>(draftOf());
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setFrom(period?.from ?? TODAY);
    setDraft(draftOf(period ?? undefined));
    setTouched(new Set(period ? ["product"] : []));
  }, [open, period]);

  const dupe = periodsOf(data, sku.sku).some((p) => p.from === from && p.id !== period?.id);
  const fromErr = !from ? "Pick the date this cost starts" : dupe ? `Cost period exists: ${sku.sku} already has a period from ${fmtDate(from)}. Edit that one instead.` : null;
  const why = fromErr ? (dupe ? "A period already starts on this date" : "Pick the start date") : partsError(draft) ? "Enter a valid product cost" : null;
  const total = unitCost(partsOf(draft));

  const save = async () => {
    setBusy(true);
    await savePeriod({ id: period?.id ?? `per-${Date.now()}`, sku: sku.sku, from, ...partsOf(draft) });
    setBusy(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px]">
        <DialogHeadFor title={period ? "Edit cost period" : "Add cost period"} sku={sku} country={country} />
        <div className="space-y-4">
          <Field label="Effective from" error={fromErr && (dupe || touched.has("from")) ? fromErr : null} hint="Applies until the next period starts. Sales from this date are repriced.">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={() => setTouched((t) => new Set(t).add("from"))} className="h-9 w-[180px]" />
          </Field>
          <CostPartsFields draft={draft} set={(k, v) => setDraft((d) => ({ ...d, [k]: v }))} touched={touched} touch={(k) => setTouched((t) => new Set(t).add(k))} />
          <UnitCostReadout value={total} />
        </div>
        <DialogFooter className="items-center gap-2 sm:space-x-0">
          <Button variant="text" onClick={() => onOpenChange(false)}>Cancel</Button>
          <WithReason reason={why}>
            <Button disabled={!!why} loading={busy} onClick={save}><ReasonMark show={!!why} />{period ? "Save period" : "Add period"}</Button>
          </WithReason>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BatchDialog({ sku, batch, open, onOpenChange, country }: {
  sku: CogsSku; batch: CostBatch | null; open: boolean; onOpenChange: (o: boolean) => void; country: string;
}) {
  const { data, saveBatch } = useCogs();
  const [ref, setRef] = useState("");
  const [received, setReceived] = useState(TODAY);
  const [qty, setQty] = useState("");
  const [draft, setDraft] = useState<Draft>(draftOf());
  const [freightTotal, setFreightTotal] = useState(false);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setRef(batch?.ref ?? "");
    setReceived(batch?.received ?? TODAY);
    setQty(batch ? String(batch.qty) : "");
    setDraft(draftOf(batch ?? undefined));
    setFreightTotal(false);
    setTouched(new Set(batch ? ["product", "ref", "qty"] : []));
  }, [open, batch]);

  const q = Number(qty);
  const qtyOk = /^\d+$/.test(qty.trim()) && q >= 1;
  const dupe = batchesOf(data, sku.sku).some((b) => b.ref.trim().toLowerCase() === ref.trim().toLowerCase() && b.id !== batch?.id);
  const refErr = !ref.trim() ? "Enter the PO or shipment number" : ref.length > 100 ? "Keep it to 100 characters" : dupe ? `Batch exists: ${sku.sku} already has a batch ${ref.trim()}. Edit that one instead.` : null;
  const qtyErr = qtyOk ? null : "Enter a whole number of units, 1 or more";
  const freightPerUnit = freightTotal ? (qtyOk ? round6(num(draft.freight) / q) : 0) : undefined;
  const parts = partsOf(draft, freightPerUnit);
  const why = refErr ? (dupe ? "This reference is already used" : "Enter the reference") : !received ? "Pick the received date" : qtyErr ? "Enter the quantity received" : partsError(draft) ? "Enter a valid product cost" : null;
  const touch = (k: string) => setTouched((t) => new Set(t).add(k));

  const save = async () => {
    setBusy(true);
    await saveBatch({ id: batch?.id ?? `bat-${Date.now()}`, sku: sku.sku, ref: ref.trim(), received, qty: q, ...parts });
    setBusy(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]">
        <DialogHeadFor title={batch ? "Edit batch" : "Add batch"} sku={sku} country={country} />
        <div className="space-y-4">
          <div className="grid grid-cols-[1fr_170px_120px] gap-3">
            <Field label="Reference" error={refErr && (dupe || touched.has("ref")) ? refErr : null}>
              <Input placeholder="e.g. PO-1043" maxLength={100} value={ref} onChange={(e) => setRef(e.target.value)} onBlur={() => touch("ref")} className="h-9" />
            </Field>
            <Field label="Received">
              <Input type="date" value={received} max={TODAY} onChange={(e) => setReceived(e.target.value)} className="h-9" />
            </Field>
            <Field label="Quantity" error={touched.has("qty") ? qtyErr : null}>
              <Input inputMode="numeric" placeholder="0" value={qty} onChange={(e) => setQty(e.target.value)} onBlur={() => touch("qty")} className="h-9 tabular-nums" />
            </Field>
          </div>
          <CostPartsFields
            draft={draft}
            set={(k, v) => setDraft((d) => ({ ...d, [k]: v }))}
            touched={touched}
            touch={touch}
            freightTotal={{ on: freightTotal, toggle: setFreightTotal }}
            qty={qtyOk ? q : undefined}
          />
          <UnitCostReadout value={unitCost(parts)} />
        </div>
        <DialogFooter className="items-center gap-2 sm:space-x-0">
          <Button variant="text" onClick={() => onOpenChange(false)}>Cancel</Button>
          <WithReason reason={why}>
            <Button disabled={!!why} loading={busy} onClick={save}><ReasonMark show={!!why} />{batch ? "Save batch" : "Add batch"}</Button>
          </WithReason>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Delete has a confirm step: there's no undo, and costs recalculate from that date. */
export function ConfirmDelete({ what, from, open, onOpenChange, onConfirm }: {
  what: string; from: string; open: boolean; onOpenChange: (o: boolean) => void; onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-[420px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-base">Delete {what}?</AlertDialogTitle>
          <AlertDialogDescription>There's no undo. Costs recalculate from {fmtDate(from)}, and profit updates once that finishes.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:brightness-95"
            disabled={busy}
            onClick={async (e) => { e.preventDefault(); setBusy(true); await onConfirm(); setBusy(false); onOpenChange(false); }}
          >
            {busy ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Switching method reprices the SKU's whole history: confirm first. */
export function ConfirmMethod({ to, reset, open, onOpenChange, onConfirm }: {
  to: "Period" | "FIFO"; reset?: boolean; open: boolean; onOpenChange: (o: boolean) => void; onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const note = useMemo(() => (to === "FIFO" ? "Sales will use your batches, oldest first. Periods stay saved but stop counting." : "Sales will use your cost periods and the catalog cost. Batches stay saved but stop counting."), [to]);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-[440px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-base">{reset ? "Reset to defaults?" : `Switch to ${to}?`}</AlertDialogTitle>
          <AlertDialogDescription>{reset ? "Saves Period with Last batch cost. " : ""}This reprices the SKU's whole history. {note}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={busy} onClick={async (e) => { e.preventDefault(); setBusy(true); await onConfirm(); setBusy(false); onOpenChange(false); }}>
            {busy ? "Saving…" : reset ? "Reset" : `Switch to ${to}`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
