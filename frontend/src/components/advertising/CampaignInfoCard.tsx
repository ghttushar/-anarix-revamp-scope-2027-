import { useEffect, useState, type ReactNode } from "react";
import { Info, Loader2, Pencil } from "lucide-react";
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
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { BiddingStrategy, Campaign, CampaignStatus } from "@/types/campaign";

interface CampaignInfoCardProps {
  campaign: Campaign;
  onUpdate?: (updates: Partial<Campaign>) => void;
}

const BIDDING: { value: BiddingStrategy; label: string; text: string }[] = [
  { value: "Dynamic Down", label: "Dynamic bids - down only", text: "We'll lower your bids in real time when your ad may be less likely to convert to a sale." },
  {
    value: "Dynamic Up/Down",
    label: "Dynamic bids - up and down",
    text: "We'll raise your bids (by a maximum of 100%) in real time when your ad may be more likely to convert to a sale, and lower your bids when less likely to convert to a sale.",
  },
  { value: "Fixed", label: "Fixed bids", text: "We'll use your exact bid and any manual adjustments you set, and won't change your bids based on likelihood of a sale." },
];

const PLACEMENTS = [
  { key: "top", label: "Top Of Search (First Page)", tip: "Extra bid for the first row of search results." },
  { key: "product", label: "Product Pages", tip: "Extra bid for ads on product detail pages." },
  { key: "rest", label: "Rest of the Search", tip: "Extra bid for search results past the first row." },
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

/** A label with the small ⓘ the settings form uses, explaining the field on hover. */
function Label({ children, tip, htmlFor }: { children: ReactNode; tip?: string; htmlFor?: string }) {
  return (
    <span className="mb-1 flex items-center gap-1 text-2xs font-medium text-muted-foreground">
      <label htmlFor={htmlFor}>{children}</label>
      {tip && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" aria-label={`About ${typeof children === "string" ? children : "this field"}`} className="text-faint hover:text-muted-foreground">
              <Info className="h-3 w-3" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-60 text-xs">{tip}</TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}

/**
 * The campaign's summary bar on Campaign Detail. "Edit" opens the full campaign settings right here in the bar
 * (name, status, dates, budget, bidding strategy, placement bids) instead of a side panel; Save / Cancel close it again.
 */
export function CampaignInfoCard({ campaign, onUpdate }: CampaignInfoCardProps) {
  const { formatCurrency } = useCurrency();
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

  if (!editing) {
    return (
      <div className="flex items-center gap-4 overflow-x-auto rounded-lg border border-border bg-card px-4 py-2.5">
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
        <Button variant="outline" size="sm" className="shrink-0 gap-1.5" onClick={() => setEditing(true)}>
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Button>
      </div>
    );
  }

  const err = (e: string | null) => e && <p className="mt-1 text-2xs text-destructive">{e}</p>;

  return (
    <form
      className="rounded-lg border border-primary/30 bg-card ring-2 ring-primary/10"
      data-campaign-edit
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !saving) setEditing(false);
      }}
    >
      {/* Head: what's being edited + Cancel / Save */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <h2 className="text-sm font-semibold text-foreground">Campaign Settings</h2>
        {dirty && <span className="text-2xs text-muted-foreground">Unsaved changes</span>}
        <div className="flex-1" />
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!dirty || saving} className="min-w-16 gap-1.5">
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {saving ? "Saving" : "Save"}
        </Button>
      </div>

      <div className="space-y-4 p-4">
        {/* Row 1: identity, status, dates, budget */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4 xl:grid-cols-[minmax(220px,2fr)_auto_auto_auto_minmax(130px,1fr)_minmax(140px,1fr)_minmax(140px,1fr)_minmax(120px,1fr)]">
          <div className="col-span-2 md:col-span-4 xl:col-span-1">
            <Label htmlFor="cs-name" tip="The name you see in Campaign Manager and on Amazon.">Campaign Name</Label>
            <Input id="cs-name" value={draft.name} onChange={(e) => set("name", e.target.value)} className="h-8 text-sm" aria-invalid={!!show(errors.name)} />
            {err(show(errors.name))}
          </div>
          <div>
            <Label tip="Amazon's id for this campaign. It can't be changed.">Campaign ID</Label>
            <p className="flex h-8 items-center text-sm tabular-nums text-foreground">{campaign.id}</p>
          </div>
          <div>
            <Label tip="Sponsored Products. Set when the campaign was created.">Type of Ad</Label>
            <div className="flex h-8 items-center">
              <Badge variant="outline" className="border-primary/30 bg-primary/[0.08] text-2xs text-primary">{typeLabel}</Badge>
            </div>
          </div>
          <div>
            <Label tip="Auto lets Amazon pick targets; manual uses your keywords and products. Set when the campaign was created.">Type of Targeting</Label>
            <div className="flex h-8 items-center">
              <Badge variant="outline" className="border-primary/30 bg-primary/[0.08] text-2xs text-primary">{targetingLabel}</Badge>
            </div>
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
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label tip={started ? "The campaign has started, so its start date is fixed." : "When the campaign starts serving ads."}>Start Date</Label>
            {started ? (
              <p className="flex h-8 items-center rounded-md bg-muted px-2.5 text-sm tabular-nums text-muted-foreground">{draft.startDate}</p>
            ) : (
              <DateField value={draft.startDate} onChange={(v) => set("startDate", v)} className="h-8 w-full" />
            )}
          </div>
          <div>
            <Label tip="Leave empty to run with no end date.">End Date</Label>
            <DateField value={draft.endDate} onChange={(v) => set("endDate", v)} className="h-8 w-full" placeholder="No end date" clearable />
            {err(show(errors.endDate))}
          </div>
          <div>
            <Label htmlFor="cs-budget" tip="The most this campaign spends per day, at least $1.00.">Budget</Label>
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

        {/* Row 2: bidding strategy + placement bids */}
        <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
          <fieldset>
            <legend className="contents">
              <Label tip="How Amazon may adjust your bids in each auction.">Campaign Bidding Strategy</Label>
            </legend>
            <RadioGroup value={draft.biddingStrategy} onValueChange={(v) => set("biddingStrategy", v as BiddingStrategy)} className="grid gap-2 md:grid-cols-3">
              {BIDDING.map((b) => {
                const on = draft.biddingStrategy === b.value;
                return (
                  <label
                    key={b.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 transition-colors",
                      on ? "border-primary/40 bg-selected" : "border-border hover:bg-hover",
                    )}
                  >
                    <RadioGroupItem value={b.value} className="mt-0.5 shrink-0" />
                    <span>
                      <span className={cn("block text-xs font-medium", on ? "text-primary" : "text-foreground")}>{b.label}</span>
                      <span className="mt-0.5 block text-2xs leading-snug text-muted-foreground">{b.text}</span>
                    </span>
                  </label>
                );
              })}
            </RadioGroup>
          </fieldset>

          <fieldset>
            <legend className="contents">
              <Label tip="Placement bids replaced Bid+. They raise your bid for a placement on top of the bidding strategy.">Placement Bids (replaced Bid+)</Label>
            </legend>
            <div className="rounded-md border border-border p-2.5">
              <p className="mb-2 text-2xs text-muted-foreground">In addition to your bidding strategy, you can increase bids by up to 900%.</p>
              <div className="grid grid-cols-3 items-end gap-2">
                {PLACEMENTS.map((p) => (
                  <div key={p.key}>
                    <Label htmlFor={`cs-pl-${p.key}`} tip={p.tip}>{p.label}</Label>
                    <div className="relative">
                      <Input
                        id={`cs-pl-${p.key}`}
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max="900"
                        value={draft.placements[p.key]}
                        onChange={(e) => set("placements", { ...draft.placements, [p.key]: e.target.value })}
                        className="h-8 pr-6 text-sm tabular-nums"
                      />
                      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                    </div>
                  </div>
                ))}
              </div>
              {err(show(errors.placements))}
            </div>
          </fieldset>
        </div>
      </div>
    </form>
  );
}
