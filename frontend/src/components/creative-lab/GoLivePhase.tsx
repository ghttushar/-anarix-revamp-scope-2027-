import { CheckCircle2, Download } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/toast";
import type { CatalogProduct } from "@/types/catalog";
import { MEASURE_DAYS, todayIso, type LabState } from "./useLabState";
import { SlotImage } from "./shared";

/** Why Mark as live can't run yet (null = ready). */
export function liveReason(lab: LabState): string | null {
  if (!lab.uploaded) return "Confirm the images are uploaded to the listing";
  if (!lab.liveDraft) return "Pick the day they went live";
  if (lab.liveDraft > todayIso()) return "The live date can't be in the future";
  return null;
}

/**
 * Go live: exporting isn't going live. The images wait here until they're on the listing, and Measure counts from the
 * day they went up, so before/after compares the right days.
 */
export function GoLivePhase({ lab, product, isWalmart }: { lab: LabState; product: CatalogProduct; isWalmart: boolean }) {
  const exported = lab.slots.filter((s) => lab.exported.includes(s.id));
  const where = isWalmart ? "Walmart Seller Center" : "Seller Central";
  return (
    <section className="overflow-hidden rounded-lg border-[1.5px] border-primary shadow-[0_0_0_3px_hsl(var(--primary)/0.07)]">
      <header className="flex items-center gap-2.5 border-b border-primary/15 bg-[hsl(var(--tint))] px-3.5 py-3">
        <span className="text-xs font-semibold text-foreground">Put the new gallery live</span>
        <span className="text-2xs text-muted-foreground">{exported.length} image{exported.length === 1 ? "" : "s"} exported · version {lab.iteration}</span>
      </header>

      <div className="flex gap-1.5 overflow-x-auto px-3.5 py-3">
        {exported.map((s, i) => (
          <div key={s.id} className="w-[72px] shrink-0">
            <SlotImage src={product.image} slot={s.slot} index={i} className="ring-1 ring-border" />
            <div className="mt-1 truncate text-[10px] font-semibold text-muted-foreground">{s.slot}</div>
          </div>
        ))}
      </div>

      <ol className="border-t border-muted">
        <li className="flex items-start gap-3 px-3.5 py-3">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-foreground">Exported</div>
            <div className="mt-0.5 text-2xs text-muted-foreground">{product.sku}-creative.zip, named for {isWalmart ? "Walmart" : "Amazon"} image slots</div>
          </div>
          <button type="button" onClick={() => toast.success("Downloaded again", { description: `${product.sku}-creative.zip` })} className="flex items-center gap-1 text-2xs font-medium text-primary-text hover:underline">
            <Download className="h-3 w-3" aria-hidden /> Download again
          </button>
        </li>
        <li className="flex items-start gap-3 border-t border-muted px-3.5 py-3">
          <Checkbox id="cl-uploaded" checked={lab.uploaded} onCheckedChange={(v) => lab.setUploaded(v === true)} className="mt-0.5" />
          <label htmlFor="cl-uploaded" className="min-w-0 flex-1 cursor-pointer">
            <div className="text-xs font-semibold text-foreground">Uploaded to {where}</div>
            <div className="mt-0.5 text-2xs text-muted-foreground">Replace the listing's images in the same order as the slots above.</div>
          </label>
        </li>
        <li className="flex items-start gap-3 border-t border-muted px-3.5 py-3">
          <span className="mt-0.5 w-4 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <label htmlFor="cl-live-date" className="text-xs font-semibold text-foreground">Live since</label>
            <div className="mt-0.5 text-2xs text-muted-foreground">Measure compares the {MEASURE_DAYS} days before this date with the {MEASURE_DAYS} after.</div>
          </div>
          <Input id="cl-live-date" type="date" value={lab.liveDraft} max={todayIso()} onChange={(e) => lab.setLiveDraft(e.target.value)} className="h-8 w-[150px] text-xs" />
        </li>
      </ol>
    </section>
  );
}
