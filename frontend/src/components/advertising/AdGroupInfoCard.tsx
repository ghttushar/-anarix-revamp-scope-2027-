import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Pencil } from "lucide-react";
import { SaveButton } from "@/components/motion/SaveButton";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { mockRequest } from "@/lib/mockApi";
import { PANEL, ui } from "@/lib/motion";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { AdGroup } from "@/types/advertising";
import type { CampaignStatus } from "@/types/campaign";
import { Group, Label } from "./CampaignInfoCard";

interface AdGroupInfoCardProps {
  adGroup: AdGroup;
  onUpdate?: (updates: Partial<AdGroup>) => void;
}

type Draft = { name: string; status: CampaignStatus; minBid: string; maxBid: string; targetRoas: string };

const draftOf = (a: AdGroup): Draft => ({
  name: a.name,
  status: a.status,
  minBid: a.minBid.toFixed(2),
  maxBid: a.maxBid.toFixed(2),
  targetRoas: String(a.targetRoas),
});

/**
 * The ad group's summary bar on Ad Group Detail. Like the campaign bar, "Edit" unfolds the settings right here in the
 * bar (no side panel); Save / Cancel fold them away.
 */
export function AdGroupInfoCard({ adGroup, onUpdate }: AdGroupInfoCardProps) {
  const { formatCurrency } = useCurrency();
  const reduce = useReducedMotion();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => draftOf(adGroup));

  useEffect(() => {
    if (editing) {
      setDraft(draftOf(adGroup));
      setTried(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(draftOf(adGroup));
  useLeaveGuard(dirty, "Your changes to this ad group will be lost.");

  const num = (v: string) => Number(v);
  const errors = {
    name: draft.name.trim() ? null : "Give the ad group a name",
    minBid: num(draft.minBid) >= 0.02 ? null : "At least $0.02",
    maxBid: num(draft.maxBid) >= num(draft.minBid) ? null : "Must be at least the min bid",
    targetRoas: num(draft.targetRoas) > 0 ? null : "Above 0",
  };
  const show = (e: string | null) => (tried ? e : null);
  const err = (e: string | null) => e && <p className="mt-1 text-2xs text-destructive">{e}</p>;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const fade = reduce ? { duration: 0 } : ui(0.18);

  /** False when a field still needs fixing: nothing is saved. */
  const save = () => {
    setTried(true);
    return Object.values(errors).some(Boolean) ? false : send();
  };
  const send = async () => {
    setSaving(true);
    await mockRequest();
    setSaving(false);
    onUpdate?.({
      name: draft.name.trim(),
      status: draft.status,
      minBid: Math.round(num(draft.minBid) * 100) / 100,
      maxBid: Math.round(num(draft.maxBid) * 100) / 100,
      targetRoas: num(draft.targetRoas),
    });
    setEditing(false);
    toast.success("Ad group saved", { description: "Changes are live on Amazon within a few minutes." });
  };

  const fact = (label: string, value: React.ReactNode) => (
    <>
      <div className="h-8 w-px shrink-0 bg-border" />
      <div className="flex shrink-0 flex-col gap-0.5">
        <span className="text-2xs uppercase tracking-wider text-muted-foreground">{label}</span>
        {value}
      </div>
    </>
  );

  const summary = (
    <motion.div key="summary" className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-2xs uppercase tracking-wider text-muted-foreground">Ad Group</span>
        <span className="truncate text-sm font-medium text-foreground">{adGroup.name}</span>
      </div>
      {fact("Status", <StatusBadge status={adGroup.status} />)}
      {fact("Min. Bid", <span className="text-sm font-medium tabular-nums text-foreground">{formatCurrency(adGroup.minBid)}</span>)}
      {fact("Max. Bid", <span className="text-sm font-medium tabular-nums text-foreground">{formatCurrency(adGroup.maxBid)}</span>)}
      {fact("Target ROAS", <span className="text-sm font-medium tabular-nums text-foreground">{adGroup.targetRoas}x</span>)}
      <div className="flex-1" />
      <Button type="button" variant="text" size="sm" className="shrink-0 gap-1.5 px-2 text-primary-text hover:bg-hover hover:text-primary-text" onClick={() => setEditing(true)}>
        <Pencil className="h-3.5 w-3.5" />
        Edit
      </Button>
    </motion.div>
  );

  const editHead = (
    <motion.div key="edit" className="flex min-w-0 flex-1 items-center gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
      <h2 className="text-sm font-semibold text-foreground">Ad group settings</h2>
      <span className="flex min-w-0 items-center gap-1.5 truncate text-2xs text-muted-foreground">
        <span className="tabular-nums">{adGroup.id}</span>
        <span aria-hidden>·</span>
        <span className="truncate">{adGroup.campaignName}</span>
      </span>
      {dirty && <span className="shrink-0 text-2xs text-primary-text">Unsaved changes</span>}
      <div className="flex-1" />
      <Button type="button" variant="text" size="sm" onClick={() => setEditing(false)} disabled={saving}>
        Cancel
      </Button>
      <SaveButton size="sm" disabled={!dirty} className="min-w-16" onSave={save}>
        Save
      </SaveButton>
    </motion.div>
  );

  const money = (k: "minBid" | "maxBid", label: string, tip: string) => (
    <div>
      <Label htmlFor={`ag-${k}`} tip={tip}>{label}</Label>
      <div className="relative">
        <span className="pointer-events-none absolute left-2.5 top-1/2 z-10 -translate-y-1/2 text-sm text-muted-foreground">$</span>
        <Input id={`ag-${k}`} type="number" inputMode="decimal" min="0.02" step="0.01" value={draft[k]} onChange={(e) => set(k, e.target.value)} className="h-8 pl-6 text-sm tabular-nums" aria-invalid={!!show(errors[k])} />
      </div>
      {err(show(errors[k]))}
    </div>
  );

  return (
    <form
      data-settings-card
      className={cn("rounded-lg border bg-card transition-[border-color,box-shadow] duration-300 ease-ui", editing ? "border-primary/30 ring-2 ring-primary/10" : "border-border")}
      onSubmit={(e) => {
        e.preventDefault();
        if (editing) void save();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && editing && !saving) setEditing(false);
      }}
    >
      <div className="flex min-h-[3.75rem] items-center px-4 py-2.5">
        <AnimatePresence mode="wait" initial={false}>
          {editing ? editHead : summary}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {editing && (
          <motion.div
            key="body"
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={reduce ? { duration: 0 } : { height: ui(PANEL), opacity: ui(0.24, 0.06) }}
          >
            <div className="grid border-t border-border lg:grid-cols-2 lg:divide-x lg:divide-border">
              <Group title="Ad group">
                <div className="grid grid-cols-[minmax(0,1fr)_160px] gap-3">
                  <div className="min-w-0">
                    <Label htmlFor="ag-name" tip="The name you see in Campaign Manager and on Amazon.">Name</Label>
                    <Input id="ag-name" value={draft.name} onChange={(e) => set("name", e.target.value)} className="h-8 text-sm" aria-invalid={!!show(errors.name)} />
                    {err(show(errors.name))}
                  </div>
                  <div>
                    <Label tip="Paused ad groups stop serving ads; archived ones can't be turned back on.">Status</Label>
                    <Select value={draft.status} onValueChange={(v) => set("status", v as CampaignStatus)}>
                      <SelectTrigger className="h-8 text-sm" aria-label="Status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="live">Enabled</SelectItem>
                        <SelectItem value="paused">Paused</SelectItem>
                        <SelectItem value="archived">Archived</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </Group>

              <Group title="Bids">
                <div className="grid grid-cols-3 gap-3">
                  {money("minBid", "Min bid", "The lowest bid automation will set for this ad group's targets.")}
                  {money("maxBid", "Max bid", "The highest bid automation will set for this ad group's targets.")}
                  <div>
                    <Label htmlFor="ag-troas" tip="The return on ad spend bids aim for.">Target ROAS</Label>
                    <div className="relative">
                      <Input id="ag-troas" type="number" inputMode="decimal" min="0" step="0.1" value={draft.targetRoas} onChange={(e) => set("targetRoas", e.target.value)} className="h-8 pr-6 text-sm tabular-nums" aria-invalid={!!show(errors.targetRoas)} />
                      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">x</span>
                    </div>
                    {err(show(errors.targetRoas))}
                  </div>
                </div>
              </Group>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
