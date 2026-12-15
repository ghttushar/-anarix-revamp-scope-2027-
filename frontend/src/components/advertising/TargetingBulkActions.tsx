import { useState, type ReactNode } from "react";
import { Archive, Crosshair, DollarSign, ListChecks, Tag } from "lucide-react";
import { BarIconButton } from "@/components/bars";
import { HoldButton } from "@/components/motion/HoldButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type MatchKey = "broad" | "exact" | "phrase";
export type MatchChange = Record<MatchKey, boolean>;
export type BidMode = "increase_pct" | "decrease_pct" | "set_to";
export type TermType = "generic" | "branded" | "competitor";

type Panel = "match" | "bids" | "term" | "target";
const MATCH: { key: MatchKey; label: string }[] = [
  { key: "broad", label: "Broad" },
  { key: "exact", label: "Exact" },
  { key: "phrase", label: "Phrase" },
];

/**
 * Targeting Actions' bulk actions (edit mode only), in the table's column order: Term type (Search Term), Target
 * (Target Campaign + Ad Group), Match types (turn each on or off), Bids (raise, lower or set the bids of the match
 * types that are on), then Archive. Same look as Campaign Manager's: icon buttons in the toolbar's Bulk actions strip, each opening a small
 * panel that applies to the ticked search terms.
 */
export function TargetingBulkActions({
  count, showMatchTypes, showBids, canArchive, campaigns, adGroups,
  onMatchTypes, onBids, onTermType, onTarget, onArchive,
}: {
  count: number;
  showMatchTypes: boolean;
  showBids: boolean;
  canArchive: boolean;
  campaigns: { id: string; name: string }[];
  adGroups: { id: string; name: string }[];
  onMatchTypes: (change: MatchChange) => void;
  onBids: (mode: BidMode, value: number) => void;
  onTermType: (type: TermType) => void;
  onTarget: (campaignId: string | null, adGroupId: string | null) => void;
  onArchive: () => void;
}) {
  const [open, setOpen] = useState<Panel | null>(null);
  const [match, setMatch] = useState<MatchChange>({ broad: false, exact: false, phrase: false });
  const [bidMode, setBidMode] = useState<BidMode>("increase_pct");
  const [bidValue, setBidValue] = useState("");
  const [term, setTerm] = useState<TermType | null>(null);
  const [campaign, setCampaign] = useState<string | null>(null);
  const [adGroup, setAdGroup] = useState<string | null>(null);

  const nouns = `${count} search term${count === 1 ? "" : "s"}`;
  const hint = `Applies to ${nouns}`;
  const popover = (key: Panel) => ({ open: open === key, onOpenChange: (o: boolean) => setOpen(o ? key : null) });
  const done = () => setOpen(null);

  const panel = (title: string, body: ReactNode, apply: () => void, disabled = false) => (
    <PopoverContent className="w-64 space-y-3 p-3" align="end">
      <div>
        <p className="text-xs font-medium text-foreground">{title}</p>
        <p className="text-2xs text-muted-foreground">{hint}</p>
      </div>
      {body}
      <div className="flex justify-end gap-1">
        <Button variant="text" size="xs" onClick={done}>Cancel</Button>
        <Button size="xs" onClick={() => { apply(); done(); }} disabled={disabled}>Apply</Button>
      </div>
    </PopoverContent>
  );

  const bid = parseFloat(bidValue);
  const bidOk = Number.isFinite(bid) && bid > 0 && (bidMode !== "decrease_pct" || bid < 100);

  return (
    <>
      <Popover {...popover("term")}>
        <PopoverTrigger asChild><BarIconButton icon={Tag} label="Term type" hint={hint} /></PopoverTrigger>
        {panel(
          "Term type",
          <div className="space-y-0.5">
            {(["generic", "branded", "competitor"] as const).map((t) => (
              <label key={t} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-hover">
                <input type="radio" name="ta-term" checked={term === t} onChange={() => setTerm(t)} className="accent-[hsl(var(--primary))]" />
                <span className="capitalize">{t}</span>
              </label>
            ))}
          </div>,
          () => { if (term) onTermType(term); setTerm(null); },
          !term,
        )}
      </Popover>
      <Popover {...popover("target")}>
        <PopoverTrigger asChild><BarIconButton icon={Crosshair} label="Target" hint={hint} /></PopoverTrigger>
        {panel(
          "Target campaign and ad group",
          <div className="space-y-2">
            <Select value={campaign ?? undefined} onValueChange={setCampaign}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Campaign (keep)" /></SelectTrigger>
              <SelectContent>{campaigns.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={adGroup ?? undefined} onValueChange={setAdGroup}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Ad group (keep)" /></SelectTrigger>
              <SelectContent>{adGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>,
          () => { onTarget(campaign, adGroup); setCampaign(null); setAdGroup(null); },
          !campaign && !adGroup,
        )}
      </Popover>
      {showMatchTypes && (
        <Popover {...popover("match")}>
          <PopoverTrigger asChild><BarIconButton icon={ListChecks} label="Match types" hint={hint} /></PopoverTrigger>
          {panel(
            "Match types",
            <div className="space-y-1.5">
              {MATCH.map(({ key, label }) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="text-xs text-foreground">{label}</span>
                  {/* On · Off */}
                  <div className="grid grid-cols-2 gap-0.5 rounded-md bg-track p-0.5">
                    {([["on", "On"], ["off", "Off"]] as const).map(([v, text]) => {
                      const current = match[key] ? "on" : "off";
                      return (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setMatch((m) => ({ ...m, [key]: v === "on" }))}
                          className={cn("h-6 rounded-[5px] px-2 text-2xs font-medium transition-colors", current === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                        >
                          {text}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>,
            () => onMatchTypes(match),
          )}
        </Popover>
      )}
      {showBids && (
        <Popover {...popover("bids")}>
          <PopoverTrigger asChild><BarIconButton icon={DollarSign} label="Bids" hint={hint} /></PopoverTrigger>
          {panel(
            "Bids",
            <div className="space-y-2">
              <Select value={bidMode} onValueChange={(v) => setBidMode(v as BidMode)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="increase_pct">Increase by %</SelectItem>
                  <SelectItem value="decrease_pct">Decrease by %</SelectItem>
                  <SelectItem value="set_to">Set to $</SelectItem>
                </SelectContent>
              </Select>
              <Input type="number" min={0} step={bidMode === "set_to" ? 0.01 : 1} placeholder={bidMode === "set_to" ? "0.75" : "10"} value={bidValue} onChange={(e) => setBidValue(e.target.value)} className="h-8 text-xs" />
              <p className="text-2xs text-muted-foreground">Changes the bid of each match type that's on. Spend follows the new bids from the next auction.</p>
            </div>,
            () => { onBids(bidMode, bid); setBidValue(""); },
            !bidOk,
          )}
        </Popover>
      )}
      {canArchive && (
        <HoldButton variant="icon" hint="Hold to archive" aria-label={`Hold to archive ${nouns}`} onConfirm={onArchive}>
          <Archive className="h-3.5 w-3.5" />
        </HoldButton>
      )}
    </>
  );
}
