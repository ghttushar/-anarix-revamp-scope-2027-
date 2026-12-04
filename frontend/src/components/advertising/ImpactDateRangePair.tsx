import { DateComparePicker } from "@/components/kit/DateComparePicker";
import { DateRange, pairShift } from "@/lib/utils/impactSeries";

interface ImpactDateRangePairProps {
  previous: DateRange;
  impact: DateRange;
  onChange: (next: { previous: DateRange; impact: DateRange }) => void;
}

/** Impact Analysis' period pair, on the one kit comparison picker. Editing either side keeps the two the same length,
 *  back to back (pairShift). */
export function ImpactDateRangePair({ previous, impact, onChange }: ImpactDateRangePairProps) {
  return (
    <DateComparePicker
      value={{ current: impact, previous }}
      labels={{ current: "Impact", previous: "Previous" }}
      pair={(side, r) => {
        const next = pairShift(side === "current" ? "impact" : "previous", r);
        return { current: next.impact, previous: next.previous };
      }}
      onChange={(v) => onChange({ previous: v.previous, impact: v.current })}
    />
  );
}
