import { useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BarChip } from "@/components/bars";
import { useCurrency } from "@/contexts/CurrencyContext";
import { COST_PER_ASSET } from "@/data/mockCreativeLab";
import motion from "@legacy/app/components/signals/alerts/motion.module.scss";
import { toast } from "@/lib/toast";
import type { CatalogProduct } from "@/types/catalog";
import type { SlotPlan } from "@/types/creativeLab";
import type { LabState, Quality } from "./useLabState";
import { SlotImage, SourceChip } from "./shared";
import { cn } from "@/lib/utils";

const MAX_TILES = 8;

/** Why Generate can't run yet, in the order the user should fix things (null = ready). */
export function planReason(lab: LabState): string | null {
  const open = lab.facts.filter((f) => !f.value && !f.excluded);
  if (open.length) return open.length === 1 ? `Confirm \u201c${open[0].label}\u201d first` : `Confirm ${open.length} facts first`;
  const blank = lab.slots.find((s) => !s.title.trim() || !s.question.trim());
  if (blank) return `Give ${blank.slot} a title and a shopper question`;
  if (!lab.slots.some((s) => lab.selected.includes(s.id))) return "Tick at least one image";
  return null;
}

/** Plan: the image checklist (tick what to render, open a row to edit it), facts to confirm, and the evidence behind it. */
export function PlanPhase({ lab, product }: { lab: LabState; product: CatalogProduct }) {
  const { slots, setSlots, selected, setSelected, facts, setFacts, quality, setQuality, planApproved, generating, res } = lab;
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const { formatCurrency } = useCurrency();
  // The live gallery: the research slots stand for the images on the listing now; added tiles are new images.
  const liveIds = new Set((res?.slots ?? []).map((x) => x.id));
  const tiles = slots.filter((s) => s.slot !== "MAIN");
  const locked = planApproved;

  const update = (id: string, patch: Partial<SlotPlan>) => setSlots((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const addTile = () => {
    const id = `pt-${Date.now().toString(36)}`;
    setSlots((prev) => [...prev, { id, slot: `PT${String(tiles.length + 1).padStart(2, "0")}`, title: "", question: "", direction: "", sources: [] }]);
    setSelected((prev) => [...prev, id]);
    setOpenId(id);
  };

  const removeTile = (s: SlotPlan) => {
    const before = slots;
    const beforeSel = selected;
    let i = 0;
    setSlots((prev) => prev.filter((x) => x.id !== s.id).map((x) => (x.slot === "MAIN" ? x : { ...x, slot: `PT${String(++i).padStart(2, "0")}` })));
    setSelected((prev) => prev.filter((x) => x !== s.id));
    setOpenId(null);
    toast.message(`Removed ${s.slot}${s.title ? ` · ${s.title}` : ""}`, { action: { label: "Undo", onClick: () => { setSlots(before); setSelected(beforeSel); } } });
  };

  return (
    <div className="flex flex-col gap-[18px]">
      {/* The decision card: same weight as Alerts' "Suggested actions" */}
      <section className="overflow-hidden rounded-lg border-[1.5px] border-primary shadow-[0_0_0_3px_hsl(var(--primary)/0.07)]">
        <header className="flex flex-wrap items-center gap-2.5 border-b border-primary/15 bg-[hsl(var(--tint))] px-3.5 py-3">
          <span className="text-xs font-semibold text-foreground">Image plan</span>
          <span className="text-2xs text-muted-foreground">{selected.length} of {slots.length} ticked</span>
          <div className="ml-auto flex items-center gap-2">
            {locked ? (
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={lab.editPlan} disabled={generating}>Edit plan</Button>
            ) : (
              <BarChip<Quality>
                label="Quality"
                align="end"
                value={quality}
                onChange={setQuality}
                options={[
                  { value: "standard", label: "Standard", description: `${formatCurrency(COST_PER_ASSET.standard)} an image · good for tiles and drafts` },
                  { value: "high", label: "High quality", description: `${formatCurrency(COST_PER_ASSET.high)} an image · sharper detail for the MAIN image` },
                ]}
              />
            )}
          </div>
        </header>

        <ul>
          {slots.map((s, i) => {
            const on = selected.includes(s.id);
            const open = openId === s.id;
            const blank = !s.title.trim() || !s.question.trim();
            return (
              <li key={s.id} className="border-b border-muted bg-card">
                <div className={cn(motion.rowHover, "flex cursor-pointer items-start gap-3 px-3.5 py-3")} onClick={() => setOpenId(open ? null : s.id)}>
                  <span onClick={(e) => e.stopPropagation()} className="mt-0.5">
                    <Checkbox checked={on} onCheckedChange={() => toggle(s.id)} disabled={locked} aria-label={`Render ${s.slot}`} />
                  </span>
                  {/* What it swaps: the image on the listing now → the planned one (added tiles have nothing to replace) */}
                  <span className="flex shrink-0 items-center gap-1" title={liveIds.has(s.id) ? `Replaces the live ${s.slot}` : "A new image for the gallery"}>
                    {liveIds.has(s.id) ? (
                      <SlotImage src={product.image} slot={s.slot} index={i + 2} state="original" className={cn("w-7 ring-1 ring-border", !on && "opacity-50")} />
                    ) : (
                      <span className="flex aspect-square w-7 items-center justify-center rounded-md border border-dashed border-border text-[9px] font-semibold text-faint">NEW</span>
                    )}
                    <ArrowRight className="h-3 w-3 text-faint" aria-hidden />
                    <SlotImage src={product.image} slot={s.slot} index={i} className={cn("w-10 ring-1 ring-border", !on && "opacity-50")} />
                  </span>
                  <div className={cn("min-w-0 flex-1", !on && "opacity-60")}>
                    <div className="flex items-center gap-2">
                      <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold", s.slot === "MAIN" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground")}>{s.slot}</span>
                      <span className={cn("truncate text-xs font-semibold", s.title ? "text-foreground" : "text-faint")}>{s.title || "Untitled image"}</span>
                      {blank && <span className="rounded-md bg-warning-tint px-1.5 py-0.5 text-2xs text-foreground">Needs a question</span>}
                    </div>
                    <div className="mt-0.5 truncate text-2xs text-faint">{s.question || "Which shopper question does it answer?"}</div>
                  </div>
                  <ChevronDown className={cn("mt-1 h-3.5 w-3.5 shrink-0 text-faint transition-transform duration-turn", open && "rotate-180")} aria-hidden />
                </div>
                {open && (
                  <div className={cn(motion.contentFadeIn, "space-y-2 px-3.5 pb-3.5 pl-[148px]")}>
                    <Input value={s.title} onChange={(e) => update(s.id, { title: e.target.value })} disabled={locked} placeholder="Title" aria-label="Title" className="h-8 text-xs" />
                    <Input value={s.question} onChange={(e) => update(s.id, { question: e.target.value })} disabled={locked || s.slot === "MAIN"} placeholder="Shopper question it answers" aria-label="Shopper question" className="h-8 text-xs" />
                    <Textarea value={s.direction} onChange={(e) => update(s.id, { direction: e.target.value })} disabled={locked} placeholder="What's in the frame, and what stays out" aria-label="Direction" className="min-h-[56px] resize-none text-xs" />
                    <div className="flex flex-wrap items-center gap-1">
                      {s.sources.map((src) => <SourceChip key={src.label} source={src} />)}
                      {s.slot !== "MAIN" && !locked && (
                        <Button size="sm" variant="text" className="ml-auto h-7 gap-1 text-xs text-muted-foreground hover:text-destructive" onClick={() => removeTile(s)}>
                          <Trash2 className="h-3 w-3" aria-hidden /> Remove
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}

          {facts.map((f) => (
            <li key={f.id} className={cn("flex items-start gap-3 border-b border-muted px-3.5 py-3", f.value || f.excluded ? "bg-card" : "bg-warning-tint/40")}>
              {f.value || f.excluded ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning-graphic" aria-hidden />}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-foreground">{f.value || f.excluded ? f.label : `Confirm: ${f.label}`}</div>
                {f.value ? (
                  <div className="mt-0.5 text-2xs text-muted-foreground"><span className="text-foreground">{f.value}</span> · seller-confirmed</div>
                ) : f.excluded ? (
                  <div className="mt-0.5 text-2xs text-muted-foreground">Left out of the images</div>
                ) : (
                  <>
                    <div className="mt-0.5 text-2xs text-muted-foreground">{f.why}</div>
                    <div className="mt-2 flex items-center gap-1.5">
                      <Input value={draft[f.id] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [f.id]: e.target.value }))} placeholder="Verified value" aria-label={`${f.label} value`} className="h-7 max-w-[220px] text-xs" />
                      <Button size="sm" className="h-7 px-2.5 text-xs" disabled={!(draft[f.id] ?? "").trim()} onClick={() => setFacts((prev) => prev.map((x) => (x.id === f.id ? { ...x, value: draft[f.id].trim() } : x)))}>Confirm</Button>
                      <Button size="sm" variant="text" className="h-7 text-xs" onClick={() => setFacts((prev) => prev.map((x) => (x.id === f.id ? { ...x, excluded: true } : x)))}>Leave out</Button>
                    </div>
                  </>
                )}
              </div>
            </li>
          ))}

          {!locked && (
            <li>
              <button type="button" onClick={addTile} disabled={tiles.length >= MAX_TILES} className={cn(motion.rowHover, "flex w-full items-center gap-2 bg-muted/50 px-3.5 py-3 text-xs font-semibold text-primary-text disabled:cursor-not-allowed disabled:text-faint")}>
                <Plus className="h-3.5 w-3.5" aria-hidden /> {tiles.length >= MAX_TILES ? `${MAX_TILES} images is the most a gallery shows` : "Add image"}
              </button>
            </li>
          )}
        </ul>
      </section>

      {/* Evidence: the same quiet table look as Alerts' "Affected items" */}
      {res && (
        <section className="overflow-hidden rounded-lg border border-border">
          <button type="button" onClick={() => setEvidenceOpen((v) => !v)} aria-expanded={evidenceOpen} className={cn(motion.rowHover, "flex w-full items-center justify-between px-3.5 py-3")}>
            <span className="text-xs font-semibold text-foreground">Evidence</span>
            <span className="flex items-center gap-2 text-2xs text-muted-foreground">
              {res.themes.length} themes · {res.reviewCount} reviews
              <ChevronDown className={cn("h-3.5 w-3.5 text-faint transition-transform duration-turn", evidenceOpen && "rotate-180")} aria-hidden />
            </span>
          </button>
          {evidenceOpen && (
            <ul className={motion.contentFadeIn}>
              {res.themes.map((t) => (
                <li key={t.id} className="flex items-start gap-2.5 border-t border-muted px-3.5 py-2.5">
                  {t.status === "verified" ? <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-success" aria-hidden /> : <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0 text-warning-graphic" aria-hidden />}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-foreground">{t.title}</div>
                    <div className="mt-0.5 text-2xs text-faint">{t.detail}</div>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1">{t.sources.map((s) => <SourceChip key={s.label} source={s} />)}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
