import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/contexts/CurrencyContext";

type MatchType = "broad" | "exact" | "phrase";

export interface MatchTypeState {
  selected: boolean;
  bid: number;
}

export interface MatchTypesValue {
  broad: MatchTypeState;
  exact: MatchTypeState;
  phrase: MatchTypeState;
}

interface MatchTypePickerProps {
  value: MatchTypesValue;
  onChange?: (next: MatchTypesValue) => void;
  /** "types": only the toggles (the Match Type to Add column); "bids": only a bid per match type (the Bid column); "all": both joined. */
  part?: "all" | "types" | "bids";
  /** Shown, not editable (the table isn't in edit mode): chips can't be toggled and bids can't be typed. */
  readOnly?: boolean;
  /** "product": product targets offer Exact and Expanded (stored in the exact and broad slots) instead of keyword match types. */
  kind?: "keyword" | "product";
}

const KEYWORD_ORDER: MatchType[] = ["broad", "exact", "phrase"];
const PRODUCT_ORDER: MatchType[] = ["exact", "broad"];
const PRODUCT_LABEL: Partial<Record<MatchType, string>> = { exact: "exact", broad: "expanded" };

export function MatchTypePicker({ value, onChange: onChangeProp, part = "all", readOnly = false, kind = "keyword" }: MatchTypePickerProps) {
  const ORDER = kind === "product" ? PRODUCT_ORDER : KEYWORD_ORDER;
  const nameOf = (mt: MatchType) => (kind === "product" ? PRODUCT_LABEL[mt] ?? mt : mt);
  const onChange = readOnly ? undefined : onChangeProp;
  const { currencyConfig } = useCurrency();
  const symbol = currencyConfig.symbol;

  const toggle = (mt: MatchType) => {
    if (!onChange) return;
    onChange({ ...value, [mt]: { ...value[mt], selected: !value[mt].selected } });
  };

  const setBid = (mt: MatchType, bid: number) => {
    if (!onChange) return;
    onChange({ ...value, [mt]: { ...value[mt], bid } });
  };

  // The Bid column: one bid per match type, labelled; an unticked match type keeps its bid but greys out.
  if (part === "bids") {
    return (
      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
        {ORDER.map((mt) => {
          const state = value[mt];
          return (
            <label
              key={mt}
              title={state.selected ? `${nameOf(mt)} bid` : `Tick ${nameOf(mt)} under Match Type to Add to set its bid`}
              className={cn(
                "flex h-7 items-center rounded-md border pl-1.5 transition-colors",
                state.selected ? "border-primary/40 bg-surface" : "border-border bg-muted/30 opacity-60",
              )}
            >
              <span className="select-none text-2xs font-semibold uppercase text-muted-foreground">{nameOf(mt)[0]}</span>
              <span className="ml-1 select-none text-2xs text-muted-foreground">{symbol}</span>
              <Input
                type="number"
                value={state.bid}
                step={0.01}
                min={0}
                disabled={!state.selected}
                aria-label={`${nameOf(mt)} bid`}
                onChange={(e) => setBid(mt, Math.max(0, parseFloat(e.target.value) || 0))}
                className="h-6 w-14 border-0 bg-transparent px-1 text-xs tabular-nums shadow-none focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-100"
              />
            </label>
          );
        })}
      </div>
    );
  }

  // One line: three joined chips (toggle + bid), so a row stays one control tall.
  return (
    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      {ORDER.map((mt) => {
        const state = value[mt];
        const disabled = !state.selected;
        return (
          <div
            key={mt}
            className={cn(
              "flex h-7 items-center overflow-hidden rounded-md border transition-colors",
              state.selected ? "border-primary" : "border-border",
            )}
          >
            <button
              type="button"
              onClick={() => toggle(mt)}
              aria-pressed={state.selected}
              disabled={readOnly}
              title={readOnly ? "Click Edit on the table toolbar to change match types" : undefined}
              className={cn(
                "h-full px-2 text-2xs font-semibold uppercase tracking-wide transition-colors",
                state.selected ? "bg-primary text-primary-foreground" : "bg-surface text-muted-foreground",
                !state.selected && !readOnly && "hover:bg-hover hover:text-foreground",
                state.selected && !readOnly && "hover:bg-primary/90",
                readOnly && "cursor-default",
              )}
            >
              {nameOf(mt)}
            </button>
            {part === "all" && <div className={cn("flex h-full items-center border-l pl-1.5", state.selected ? "border-primary/30 bg-surface" : "border-border bg-muted/30 opacity-60")}>
              <span className="select-none text-2xs text-muted-foreground">{symbol}</span>
              <Input
                type="number"
                value={state.bid}
                step={0.01}
                disabled={disabled}
                readOnly={readOnly}
                tabIndex={readOnly ? -1 : undefined}
                aria-label={`${nameOf(mt)} bid`}
                onChange={(e) => setBid(mt, parseFloat(e.target.value) || 0)}
                className="h-6 w-14 border-0 bg-transparent px-1 text-xs tabular-nums shadow-none focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-100"
              />
            </div>}
          </div>
        );
      })}
    </div>
  );
}
