import { useState, type ReactNode } from "react";
import { Ban, Gavel, Percent } from "lucide-react";
import { toast } from "@/lib/toast";
import { removeWithUndo } from "@/lib/undo";
import { exportCsv } from "@/lib/exportCsv";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarDivider, BarIconButton } from "@/components/bars";
import { AnxExport, AnxPause, AnxPlay, AnxPlus, AnxUpload } from "@/components/icons";
import { ScrubInput } from "@/components/motion/ScrubInput";
import { useCurrency } from "@/contexts/CurrencyContext";
import { AD_COLUMNS, isLockedStatus, nounFor, type AdTab } from "@/lib/adTableConfig";
import { ADJUSTMENTS, adjust, type Adjustment } from "./CampaignBulkActionsBar";
import { BulkUploadDialog } from "./BulkUploadDialog";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = { id: string } & Record<string, any>;
export type AdBulkUpdate = Record<string, unknown> | ((row: Row) => Record<string, unknown>);

interface AdBulkActionsProps {
  tab: AdTab;
  selectedIds: string[];
  /** Every row of the level (the selection is looked up here for export). */
  rows: Row[];
  onBulkUpdate: (update: AdBulkUpdate) => void;
}

/** The bid fields each level can adjust in bulk (field, button name, money or percent). */
const BID_FIELDS: Partial<Record<AdTab, { field: string; name: string; pct?: boolean }[]>> = {
  "ad-groups": [{ field: "minBid", name: "Min bid" }, { field: "maxBid", name: "Max bid" }],
  keywords: [{ field: "bid", name: "Bid" }],
  "product-targeting": [{ field: "targetBid", name: "Bid" }],
  "page-type": [{ field: "bidModifier", name: "Bid modifier", pct: true }],
  platform: [{ field: "bidModifier", name: "Bid modifier", pct: true }],
};
const HAS_STATUS: AdTab[] = ["ad-groups", "product-ads", "keywords", "product-targeting"];

/**
 * Edit mode's bulk actions for every Campaign Manager level below Campaigns, in CampaignBulkActions' pattern: each acts
 * on the ticked rows (dimmed until a row is ticked). Status levels get Active / Pause, bid levels a bid adjustment, search
 * terms Add as keyword / Negate; every level ends with Export selected (and Bulk upload where rows are editable).
 */
export function AdBulkActions({ tab, selectedIds, rows, onBulkUpdate }: AdBulkActionsProps) {
  const { currencyConfig } = useCurrency();
  const count = selectedIds.length;
  const none = count === 0;
  const noun = nounFor(tab, count);
  const hint = none ? `Select ${nounFor(tab, 2).replace(/^2 /, "")} first` : `Applies to ${noun}`;
  const dim = none ? "opacity-45 hover:bg-transparent hover:text-muted-foreground cursor-not-allowed" : undefined;

  const [open, setOpen] = useState<string | null>(null);
  const [how, setHow] = useState<Adjustment>("set");
  const [amount, setAmount] = useState("");
  const [matchType, setMatchType] = useState("exact");
  const [uploadOpen, setUploadOpen] = useState(false);

  const popover = (key: string) => ({
    open: open === key,
    onOpenChange: (o: boolean) => {
      if (o && none) return;
      setOpen(o ? key : null);
      if (o) { setHow("set"); setAmount(""); }
    },
  });

  const applyActive = (on: boolean) => {
    onBulkUpdate((row) => (isLockedStatus(String(row.status)) ? {} : { status: on ? "live" : "paused" }));
    toast.success(`${on ? "Set active on" : "Paused"} ${noun}`);
  };

  const applyBid = (field: string, name: string) => {
    const n = parseFloat(amount);
    if (!Number.isFinite(n) || n < 0 || (how === "set" && n === 0)) {
      toast.error("Enter a valid amount");
      return;
    }
    onBulkUpdate((row) => ({ [field]: adjust(Number(row[field] ?? 0), how, n) }));
    toast.success(`${name} updated on ${noun}`);
    setOpen(null);
  };

  const exportSelected = () => {
    const picked = rows.filter((r) => selectedIds.includes(r.id));
    const cols = AD_COLUMNS[tab].filter((c) => !c.editOnly);
    exportCsv(`${tab}-selected.csv`, cols.map((c) => c.label), picked.map((r) => cols.map((c) => {
      const v = r[c.id === "bidAuto" ? "bidAutomation" : c.id];
      return typeof v === "number" ? v : String(v ?? "");
    })), nounFor(tab, picked.length).replace(/^\d+ /, ""));
  };

  const adjustBody = (pct?: boolean) => (
    <div className="space-y-2">
      <Select value={how} onValueChange={(v) => setHow(v as Adjustment)}>
        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          {ADJUSTMENTS.map((a) => <SelectItem key={a.id} value={a.id} className="text-xs">{a.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <div className="relative">
        <span className="pointer-events-none absolute left-6 top-1/2 z-[1] -translate-y-1/2 text-xs text-muted-foreground">
          {pct || how.endsWith("pct") ? "%" : currencyConfig.symbol}
        </span>
        <ScrubInput value={amount === "" ? undefined : parseFloat(amount)} onChange={(v) => setAmount(v === undefined ? "" : String(v))} step={pct || how.endsWith("pct") ? 1 : 0.05} min={0} placeholder="0.00" aria-label="Amount" className="[&_input]:pl-10" />
      </div>
      <p className="text-2xs text-muted-foreground">Changing bids can affect spend.</p>
    </div>
  );

  const panel = (title: string, body: ReactNode, onApply: () => void, applyDisabled = false) => (
    <PopoverContent className="w-64 space-y-3 p-3" align="end">
      <div>
        <p className="text-xs font-medium text-foreground">{title}</p>
        <p className="text-2xs text-muted-foreground">Applies to {noun}</p>
      </div>
      {body}
      <div className="flex justify-end gap-1">
        <Button variant="text" size="xs" onClick={() => setOpen(null)}>Cancel</Button>
        <Button size="xs" onClick={onApply} disabled={applyDisabled}>Apply</Button>
      </div>
    </PopoverContent>
  );

  const hasStatus = HAS_STATUS.includes(tab);
  const bids = BID_FIELDS[tab] ?? [];
  const editable = hasStatus || bids.length > 0;

  return (
    <>
      {hasStatus && (
        <>
          <BarIconButton data-write-action icon={AnxPlay} name="Active" label="Set active" hint={hint} aria-disabled={none} className={dim} onClick={() => !none && applyActive(true)} />
          <BarIconButton data-write-action icon={AnxPause} name="Pause" label="Pause" hint={hint} aria-disabled={none} className={dim} onClick={() => !none && applyActive(false)} />
        </>
      )}

      {bids.map(({ field, name, pct }) => (
        <Popover key={field} {...popover(field)}>
          <PopoverTrigger asChild>
            <BarIconButton data-write-action icon={pct ? Percent : Gavel} name={name} label={`Adjust ${name.toLowerCase()}`} hint={hint} aria-disabled={none} className={dim} />
          </PopoverTrigger>
          {panel(`Adjust ${name.toLowerCase()}`, adjustBody(pct), () => applyBid(field, name), amount === "")}
        </Popover>
      ))}

      {tab === "search-terms" && (
        <>
          <Popover {...popover("keyword")}>
            <PopoverTrigger asChild>
              <BarIconButton data-write-action icon={AnxPlus} name="Add as keyword" label="Add as keyword" hint={hint} aria-disabled={none} className={dim} />
            </PopoverTrigger>
            {panel(
              "Add as keywords",
              <Select value={matchType} onValueChange={setMatchType}>
                <SelectTrigger className="h-8 text-xs" aria-label="Match type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["exact", "phrase", "broad"].map((m) => <SelectItem key={m} value={m} className="text-xs capitalize">{m} match</SelectItem>)}
                </SelectContent>
              </Select>,
              () => {
                setOpen(null);
                removeWithUndo({
                  label: `Added ${noun} as ${matchType} keywords`,
                  detail: "In the ad groups they came from",
                  remove: () => {},
                  restore: () => {},
                  restoredLabel: "Keywords removed",
                });
              },
            )}
          </Popover>
          <BarIconButton
            data-write-action
            icon={Ban}
            name="Negate"
            label="Add as negative exact"
            hint={hint}
            aria-disabled={none}
            className={dim}
            onClick={() => !none && removeWithUndo({
              label: `Negated ${noun}`,
              detail: "Added as negative exact in their ad groups",
              remove: () => {},
              restore: () => {},
              restoredLabel: "Negatives removed",
            })}
          />
        </>
      )}

      <BarDivider className="mx-0.5" />

      <BarIconButton icon={AnxExport} name="Export selected" label="Export selected rows" hint={hint} aria-disabled={none} className={dim} onClick={() => !none && exportSelected()} />
      {editable && (
        <>
          <BarIconButton
            data-write-action
            icon={AnxUpload}
            name="Bulk upload"
            label="Bulk edit upload"
            hint="Download, edit offline, upload CSVs"
            onClick={() => setUploadOpen(true)}
          />
          <BulkUploadDialog open={uploadOpen} onOpenChange={setUploadOpen} />
        </>
      )}
    </>
  );
}
