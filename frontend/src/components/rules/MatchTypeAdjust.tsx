import { Minus, Plus } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type MatchType = "broad" | "phrase" | "exact";
export interface MatchAdjust { basis: "cpc" | "bid"; pct: number }
export type MatchAdjustments = Record<MatchType, MatchAdjust>;

/** Defaults: harvested keywords start at the source's CPC, −20% for Broad, ±0% for Phrase, +20% for Exact. */
export const DEFAULT_MATCH_ADJUST: MatchAdjustments = {
  broad: { basis: "cpc", pct: -20 },
  phrase: { basis: "cpc", pct: 0 },
  exact: { basis: "cpc", pct: 20 },
};
const LABEL: Record<MatchType, string> = { broad: "Broad", phrase: "Phrase", exact: "Exact" };
const STEP = 5;
const clamp = (n: number) => Math.max(-90, Math.min(900, n));

/** One match type: the bid it starts from (CPC or the source's bid) and a ± % stepper. */
function AdjustField({ type, value, onChange }: { type: MatchType; value: MatchAdjust; onChange: (v: MatchAdjust) => void }) {
  const set = (pct: number) => onChange({ ...value, pct: clamp(pct) });
  return (
    <div className="space-y-1">
      <p className="text-2xs font-medium text-muted-foreground">{LABEL[type]}</p>
      <div className="flex items-center gap-1.5">
        <Select value={value.basis} onValueChange={(b) => onChange({ ...value, basis: b as MatchAdjust["basis"] })}>
          <SelectTrigger className="h-8 w-[76px] px-2.5 text-xs" aria-label={`${LABEL[type]}: start from`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="cpc" className="text-xs">CPC</SelectItem>
            <SelectItem value="bid" className="text-xs">Bid</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex h-8 items-center rounded-md border border-input bg-card">
          <button type="button" className="flex h-full w-7 items-center justify-center rounded-l-md text-muted-foreground hover:bg-hover hover:text-foreground" onClick={() => set(value.pct - STEP)} aria-label={`Lower ${LABEL[type]} by ${STEP}%`}>
            <Minus className="h-3 w-3" />
          </button>
          <label className="flex items-center">
            <input
              type="number"
              value={value.pct}
              onChange={(e) => set(parseFloat(e.target.value) || 0)}
              className={cn(
                "w-10 bg-transparent text-right text-xs tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none",
                value.pct > 0 ? "text-positive-600" : value.pct < 0 ? "text-danger-500" : "text-foreground",
              )}
              aria-label={`${LABEL[type]} adjustment in percent`}
            />
            <span className="pl-0.5 pr-1 text-xs text-muted-foreground">%</span>
          </label>
          <button type="button" className="flex h-full w-7 items-center justify-center rounded-r-md text-muted-foreground hover:bg-hover hover:text-foreground" onClick={() => set(value.pct + STEP)} aria-label={`Raise ${LABEL[type]} by ${STEP}%`}>
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Keyword harvesting › Match type bid adjustment: what a harvested keyword's bid starts at, per match type — the
 * source's CPC or bid, moved by a percentage.
 */
export function MatchTypeAdjust({ value, onChange }: { value: MatchAdjustments; onChange: (v: MatchAdjustments) => void }) {
  const isDefault = JSON.stringify(value) === JSON.stringify(DEFAULT_MATCH_ADJUST);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-foreground">Match type bid adjustment</p>
        {!isDefault && (
          <button type="button" className="text-2xs font-medium text-primary-text hover:underline" onClick={() => onChange(DEFAULT_MATCH_ADJUST)}>
            Reset to defaults
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {(Object.keys(LABEL) as MatchType[]).map((t) => (
          <AdjustField key={t} type={t} value={value[t]} onChange={(v) => onChange({ ...value, [t]: v })} />
        ))}
      </div>
      <p className="text-2xs text-muted-foreground">
        A harvested keyword's bid starts from the source's CPC or bid, adjusted by these amounts. Defaults: Broad −20%, Phrase ±0%, Exact +20%.
      </p>
    </div>
  );
}
