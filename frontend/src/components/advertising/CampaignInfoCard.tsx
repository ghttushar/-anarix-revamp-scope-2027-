import { useEffect, useState, type ReactNode } from "react";
import { HoldButton } from "@/components/motion/HoldButton";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Pencil } from "lucide-react";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DateField } from "@/components/kit/DatePicker";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { mockRequest } from "@/lib/mockApi";
import { ui } from "@/lib/motion";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { BiddingStrategy, Campaign, CampaignStatus } from "@/types/campaign";

interface CampaignInfoCardProps {
  campaign: Campaign;
  onUpdate?: (updates: Partial<Campaign>) => void;
}

const BIDDING: { value: BiddingStrategy; label: string; text: string }[] = [
  { value: "Dynamic Down", label: "Down only", text: "Lowers your bids in real time when a sale is less likely." },
  { value: "Dynamic Up/Down", label: "Up and down", text: "Raises bids (up to 100%) when a sale is more likely, and lowers them when it's less likely." },
  { value: "Fixed", label: "Fixed", text: "Uses your exact bid and manual adjustments, never changed by likelihood of a sale." },
];

const PLACEMENTS = [
  { key: "top", label: "Top of search" },
  { key: "product", label: "Product pages" },
  { key: "rest", label: "Rest of search" },
] as const;
type PlacementKey = (typeof PLACEMENTS)[number]["key"];

type Draft = {
  name: string;
  status: CampaignStatus;
  startDate: string;
  endDate: string;
  dailyBudget: string;
  biddingStrategy: BiddingStrategy;
  placements: Record<PlacementKey, string>;
};

const draftOf = (c: Campaign, placements: Record<PlacementKey, string>): Draft => ({
  name: c.name,
  status: c.status,
  startDate: c.startDate ?? "",
  endDate: c.endDate ?? "",
  dailyBudget: c.dailyBudget.toFixed(2),
  biddingStrategy: c.biddingStrategy,
  placements,
});

/** A quiet field label. The explanation lives in a tooltip on the label itself, so there's no row of ⓘ icons. */
function Label({ children, tip, htmlFor }: { children: ReactNode; tip?: string; htmlFor?: string }) {
  const text = <label htmlFor={htmlFor} className={cn("text-2xs font-medium text-muted-foreground", tip && "cursor-help")}>{children}</label>;
  return (
    <span className="mb-1 flex items-center">
      {tip ? (
        <Tooltip>
          <TooltipTrigger asChild>{text}</TooltipTrigger>
          <TooltipContent className="max-w-60 text-xs">{tip}</TooltipContent>
        </Tooltip>
      ) : (
        text
      )}
    </span>
  );
}

/**
 * The campaign's summary bar on Campaign Detail. "Edit" unfolds the campaign settings right here in the bar
 * (name, status, dates, budget, bidding strategy, placement bids) instead of a side panel; Save / Cancel fold it away.
 */
export function CampaignInfoCard({ campaign, onUpdate }: CampaignInfoCardProps) {
  const { formatCurrency } = useCurrency();
  const reduce = useReducedMotion();
  const [placements, setPlacements] = useState<Record<PlacementKey, string>>({ top: "0", product: "0", rest: "0" });
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => draftOf(campaign, placements));
  const [tried, setTried] = useState(false);

  // Re-seed the form from the campaign whenever editing starts.
  useEffect(() => {
    if (editing) {
      setDraft(draftOf(campaign, placements));
      setTried(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const base = draftOf(campaign, placements);
  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(base);
  useLeaveGuard(dirty, "Your changes to this campaign will be lost.");

  const budgetNum = Number(draft.dailyBudget);
  const errors = {
    name: draft.name.trim() ? null : "Give the campaign a name",
    budget: Number.isFinite(budgetNum) && budgetNum >= 1 ? null : "Budget must be at least $1.00",
    endDate: draft.endDate && draft.startDate && draft.endDate < draft.startDate ? "End date must be after the start date" : null,
    placements: PLACEMENTS.some((p) => {
      const n = Number(draft.placements[p.key]);
      return !Number.isFinite(n) || n < 0 || n > 900;
    })
      ? "Use 0–900% for each placement"
      : null,
  };
  const show = (e: string | null) => (tried ? e : null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    setSaving(true);
    await mockRequest();
    setSaving(false);
    setPlacements(draft.placements);
    onUpdate?.({
      name: draft.name.trim(),
      status: draft.status,
      startDate: draft.startDate,
      endDate: draft.endDate || undefined,
      dailyBudget: Math.round(budgetNum * 100) / 100,
      biddingStrategy: draft.biddingStrategy,
    });
    setEditing(false);
    toast.success("Campaign saved", { description: "Changes are live on Amazon within a few minutes." });
  };

  const typeLabel = "SP";
  const targetingLabel = campaign.type === "auto" ? "AUTO" : "MANUAL";
  const biddingLabel = campaign.biddingStrategy === "Dynamic Down" ? "Down Only" : campaign.biddingStrategy === "Dynamic Up/Down" ? "Up & Down" : "Fixed";
  const schedule = campaign.startDate ? `${campaign.startDate}${campaign.endDate ? ` — ${campaign.endDate}` : " — No End Date"}` : "—";
  // A campaign that has already started can't move its start date.
  const started = !!campaign.startDate && new Date(campaign.startDate) <= new Date();
  const strategy = BIDDING.find((b) => b.value === draft.biddingStrategy);

  const err = (e: string | null) => e && <p className="mt-1 text-2xs text-destructive">{e}</p>;
  const fade = reduce ? { duration: 0 } : ui(0.18);

  const summary = (
    <motion.div key="summary" className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-2xs uppercase tracking-wider text-muted-foreground">Campaign</span>
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium text-foreground">{campaign.name}</span>
          <Badge variant="outline" className="h-4 shrink-0 border-primary/20 bg-primary/[0.08] px-1.5 text-2xs text-primary">{typeLabel}</Badge>
          <Badge variant="outline" className="h-4 shrink-0 bg-muted px-1.5 text-2xs text-muted-foreground">{targetingLabel}</Badge>
        </div>
      </div>
      <div className="h-8 w-px shrink-0 bg-border" />
      <div className="flex shrink-0 flex-col gap-0.5">
        <span className="text-2xs uppercase tracking-wider text-muted-foreground">Status</span>
        <StatusBadge status={campaign.status} />
      </div>
      <div className="h-8 w-px shrink-0 bg-border" />
      <div className="flex shrink-0 flex-col gap-0.5">
        <span className="text-2xs uppercase tracking-wider text-muted-foreground">Daily Budget</span>
        <span className="text-sm font-medium text-foreground tabular-nums">{formatCurrency(campaign.dailyBudget)}</span>
      </div>
      <div className="h-8 w-px shrink-0 bg-border" />
      <div className="flex shrink-0 flex-col gap-0.5">
        <span className="text-2xs uppercase tracking-wider text-muted-foreground">Bidding Strategy</span>
        <span className="text-sm text-foreground">{biddingLabel}</span>
      </div>
      <div className="h-8 w-px shrink-0 bg-border" />
      <div className="flex shrink-0 flex-col gap-0.5">
        <span className="text-2xs uppercase tracking-wider text-muted-foreground">Schedule</span>
        <span className="text-xs text-muted-foreground">{schedule}</span>
      </div>
      <div className="flex-1" />
      <Button type="button" variant="outline" size="sm" className="shrink-0 gap-1.5" onClick={() => setEditing(true)}>
        <Pencil className="h-3.5 w-3.5" />
        Edit
      </Button>
    </motion.div>
  );

  const editHead = (
    <motion.div key="edit" className="flex min-w-0 flex-1 items-center gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
      <h2 className="text-sm font-semibold text-foreground">Campaign settings</h2>
      {/* Fixed facts live up here as a quiet meta line instead of taking up form columns. */}
      <span className="flex min-w-0 items-center gap-1.5 truncate text-2xs text-muted-foreground">
        <span className="tabular-nums">{campaign.id}</span>
        <span aria-hidden>·</span>
        <span>{typeLabel}</span>
        <span aria-hidden>·</span>
        <span>{targetingLabel === "AUTO" ? "Auto" : "Manual"} targeting</span>
      </span>
      {dirty && <span className="shrink-0 text-2xs text-primary">Unsaved changes</span>}
      <div className="flex-1" />
      <Button type="button" variant="text" size="sm" onClick={() => setEditing(false)} disabled={saving}>
        Cancel
      </Button>
      <HoldButton tone="primary" size="sm" disabled={!dirty} className="min-w-16" onConfirm={save}>
        Save
      </HoldButton>
    </motion.div>
  );

  return (
    <form
      className={cn("rounded-lg border bg-card transition-[border-color,box-shadow] duration-300 ease-ui", editing ? "border-primary/30 ring-2 ring-primary/10" : "border-border")}
      data-campaign-edit={editing || undefined}
      onSubmit={(e) => {
        e.preventDefault();
        if (editing) void save();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && editing && !saving) setEditing(false);
      }}
    >
      {/* Head: the summary, or what's being edited + Cancel / Save. Same height either way, so nothing jumps. */}
      <div className="flex min-h-[3.75rem] items-center px-4 py-2.5">
        <AnimatePresence mode="wait" initial={false}>
          {editing ? editHead : summary}
        </AnimatePresence>
      </div>

      {/* Body: unfolds under the head. */}
      <AnimatePresence initial={false}>
        {editing && (
          <motion.div
            key="body"
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={reduce ? { duration: 0 } : { height: ui(0.32), opacity: ui(0.24, 0.06) }}
          >
            <div className="space-y-4 border-t border-border px-4 pb-4 pt-3">
              {/* Row 1: name, status, dates, budget */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-3 md:grid-cols-4 xl:grid-cols-[minmax(220px,2fr)_repeat(4,minmax(130px,1fr))]">
                <div className="col-span-2 md:col-span-4 xl:col-span-1">
                  <Label htmlFor="cs-name" tip="The name you see in Campaign Manager and on Amazon.">Name</Label>
                  <Input id="cs-name" value={draft.name} onChange={(e) => set("name", e.target.value)} className="h-8 text-sm" aria-invalid={!!show(errors.name)} />
                  {err(show(errors.name))}
                </div>
                <div>
                  <Label tip="Paused campaigns stop serving ads; archived ones can't be turned back on.">Status</Label>
                  <Select value={draft.status} onValueChange={(v) => set("status", v as CampaignStatus)}>
                    <SelectTrigger className="h-8 text-sm" aria-label="Status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="live">Enabled</SelectItem>
                      <SelectItem value="paused">Paused</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                      {/* A system status (completed, out of budget…) still shows as the current value, but can't be picked. */}
                      {!["live", "paused", "archived"].includes(base.status) && (
                        <SelectItem value={base.status} disabled>
                          {base.status.charAt(0).toUpperCase() + base.status.slice(1).replace(/[-_]/g, " ")}
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label tip={started ? "The campaign has started, so its start date is fixed." : "When the campaign starts serving ads."}>Start date</Label>
                  {started ? (
                    <p className="flex h-8 items-center text-sm tabular-nums text-muted-foreground">{draft.startDate}</p>
                  ) : (
                    <DateField value={draft.startDate} onChange={(v) => set("startDate", v)} className="h-8 w-full" />
                  )}
                </div>
                <div>
                  <Label tip="Leave empty to run with no end date.">End date</Label>
                  <DateField value={draft.endDate} onChange={(v) => set("endDate", v)} className="h-8 w-full" placeholder="No end date" clearable />
                  {err(show(errors.endDate))}
                </div>
                <div>
                  <Label htmlFor="cs-budget" tip="The most this campaign spends per day, at least $1.00.">Daily budget</Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                    <Input
                      id="cs-budget"
                      type="number"
                      inputMode="decimal"
                      min="1"
                      step="0.01"
                      value={draft.dailyBudget}
                      onChange={(e) => set("dailyBudget", e.target.value)}
                      className="h-8 pl-6 text-sm tabular-nums"
                      aria-invalid={!!show(errors.budget)}
                    />
                  </div>
                  {err(show(errors.budget))}
                </div>
              </div>

              {/* Row 2: bidding strategy (one joined control, the chosen one explained underneath) + placement bids */}
              <div className="grid gap-x-6 gap-y-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <fieldset className="min-w-0">
                  <legend className="contents">
                    <Label tip="How Amazon may adjust your bids in each auction.">Bidding strategy</Label>
                  </legend>
                  <RadioGroup
                    value={draft.biddingStrategy}
                    onValueChange={(v) => set("biddingStrategy", v as BiddingStrategy)}
                    className="grid grid-cols-3 gap-0 overflow-hidden rounded-md border border-border"
                  >
                    {BIDDING.map((b, i) => {
                      const on = draft.biddingStrategy === b.value;
                      return (
                        <label
                          key={b.value}
                          className={cn(
                            "flex h-8 cursor-pointer items-center justify-center gap-2 px-3 text-xs transition-colors duration-200",
                            i > 0 && "border-l border-border",
                            on ? "bg-selected font-medium text-primary" : "text-muted-foreground hover:bg-hover hover:text-foreground",
                          )}
                        >
                          <RadioGroupItem value={b.value} className="sr-only" />
                          {b.label}
                        </label>
                      );
                    })}
                  </RadioGroup>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={strategy?.value}
                      className="mt-1.5 text-2xs leading-snug text-muted-foreground"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={reduce ? { duration: 0 } : ui(0.14)}
                    >
                      {strategy?.text}
                    </motion.p>
                  </AnimatePresence>
                </fieldset>

                <fieldset className="min-w-0">
                  <legend className="contents">
                    <Label tip="Placement bids replaced Bid+. On top of your bidding strategy, raise bids for a placement by up to 900%.">Placement bids</Label>
                  </legend>
                  <div className="grid grid-cols-3 gap-2">
                    {PLACEMENTS.map((p) => (
                      <div key={p.key} className="relative">
                        <Input
                          id={`cs-pl-${p.key}`}
                          type="number"
                          inputMode="numeric"
                          min="0"
                          max="900"
                          aria-label={`${p.label} bid increase, percent`}
                          value={draft.placements[p.key]}
                          onChange={(e) => set("placements", { ...draft.placements, [p.key]: e.target.value })}
                          className="h-8 pr-6 text-sm tabular-nums"
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                        <label htmlFor={`cs-pl-${p.key}`} className="mt-1.5 block truncate text-2xs text-muted-foreground">{p.label}</label>
                      </div>
                    ))}
                  </div>
                  {err(show(errors.placements))}
                </fieldset>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
