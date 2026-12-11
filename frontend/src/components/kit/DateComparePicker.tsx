import { useState } from "react";
import { BarChipTrigger } from "@/components/bars";
import { AnxCalendar } from "@/components/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { DateRangePanel, formatRange, type Range } from "./DatePicker";

export interface ComparePair {
  current: Range;
  previous: Range;
}

interface DateComparePickerProps {
  value: ComparePair;
  onChange: (next: ComparePair) => void;
  /** Names of the two periods. Default "Current" / "Previous". */
  labels?: { current: string; previous: string };
  /**
   * Keeps the pair in step when one side changes (e.g. same length, previous right before current).
   * Default: just replace the side that changed.
   */
  pair?: (side: "current" | "previous", range: Range, prev: ComparePair) => ComparePair;
  align?: "start" | "center" | "end";
  className?: string;
}

/**
 * The one date-comparison picker: a single bar chip reading "<current> vs <previous>"; its popover switches between the
 * two periods and edits them with the standard range panel.
 */
export function DateComparePicker({ value, onChange, labels = { current: "Current", previous: "Previous" }, pair, align = "start", className }: DateComparePickerProps) {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<"current" | "previous">("current");

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setSide("current");
      }}
    >
      <PopoverTrigger asChild>
        <BarChipTrigger
          icon={<AnxCalendar />}
          value={`${formatRange(value.current)}  vs  ${formatRange(value.previous)}`}
          aria-label={`Compare ${labels.current} with ${labels.previous}`}
          className={className}
        />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align={align}>
        <div role="tablist" aria-label="Period" className="flex gap-1 border-b border-border p-2">
          {(["current", "previous"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={side === s}
              onClick={() => setSide(s)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs transition-colors",
                side === s ? "bg-selected font-medium text-primary-text" : "text-muted-foreground hover:bg-hover hover:text-foreground",
              )}
            >
              {labels[s]} · <span className="tabular-nums">{formatRange(value[s])}</span>
            </button>
          ))}
        </div>
        <DateRangePanel
          key={side}
          value={value[side]}
          onCancel={() => setOpen(false)}
          onApply={(r) => {
            onChange(pair ? pair(side, r, value) : { ...value, [side]: r });
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
