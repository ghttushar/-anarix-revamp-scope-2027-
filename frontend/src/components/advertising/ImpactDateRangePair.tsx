import { useState } from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import { BarChipTrigger } from "@/components/bars";
import type { DateRange as RDDateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DateRangePanel, formatRange } from "@/components/kit/DatePicker";
import { DateRange, formatShort, pairShift } from "@/lib/utils/impactSeries";

interface ImpactDateRangePairProps {
  previous: DateRange;
  impact: DateRange;
  onChange: (next: { previous: DateRange; impact: DateRange }) => void;
}

function RangePill({
  label,
  range,
  onApply,
}: {
  label: string;
  range: DateRange;
  onApply: (r: DateRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<RDDateRange | undefined>({ from: range.from, to: range.to });

  const apply = () => {
    if (draft?.from && draft?.to) {
      onApply({ from: draft.from, to: draft.to });
      setOpen(false);
    }
  };

  return (
    <Popover
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (o) setDraft({ from: range.from, to: range.to });
        }}
      >
        <PopoverTrigger asChild>
          <BarChipTrigger icon={<CalendarIcon />} label={label} value={formatRange(range)} />
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <DateRangePanel
            value={range}
            presets={false}
            onCancel={() => setOpen(false)}
            onApply={(r) => {
              onApply(r);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
  );
}

export function ImpactDateRangePair({ previous, impact, onChange }: ImpactDateRangePairProps) {
  return (
    <div className="flex items-center gap-1.5">
      <RangePill
        label="Previous"
        range={previous}
        onApply={(r) => onChange(pairShift("previous", r))}
      />
      <span className="text-2xs font-medium text-muted-foreground">vs</span>
      <RangePill
        label="Impact"
        range={impact}
        onApply={(r) => onChange(pairShift("impact", r))}
      />
    </div>
  );
}
