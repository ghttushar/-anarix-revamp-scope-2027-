import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PROFILES, type Profile } from "@/lib/cvd/matrices";
import { setProfile, useColourVision } from "@/lib/cvd/store";

/** Developer tab: draw the app the way someone with a colour vision deficiency sees it, to check a design. */
export function ColourVisionPreview() {
  const { profile } = useColourVision();
  return (
    <section className="flex items-center justify-between gap-6 rounded-xl border border-border bg-card p-4">
      <div className="min-w-0">
        <h3 id="cvd-preview" className="text-sm font-medium text-foreground">See the app as</h3>
        <p className="text-xs text-muted-foreground">Shows what a colour-blind person sees, on every screen, until this browser tab closes. For checking designs.</p>
      </div>
      <Select value={profile ?? "normal"} onValueChange={(v) => setProfile(v === "normal" ? null : (v as Profile))}>
        <SelectTrigger className="w-[200px] shrink-0" aria-labelledby="cvd-preview"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="normal">Normal vision</SelectItem>
          {PROFILES.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </section>
  );
}
