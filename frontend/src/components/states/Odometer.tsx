import { cn } from "@/lib/utils";

/**
 * A number that hasn't arrived yet, drawn calmly: each digit in `pattern` ("8" marks a digit) is a soft slot that
 * pulses in a slow left-to-right wave. Separators (",", ".") stay as faint punctuation. No digits flicker.
 */
export function Odometer({ pattern = "88,888", className }: { pattern?: string; className?: string }) {
  let col = 0;
  return (
    <span className={cn("inline-flex items-baseline tabular-nums", className)} aria-hidden>
      {pattern.split("").map((ch, i) => {
        if (ch !== "8") return <span key={i} className="mx-[0.04em] opacity-30">{ch}</span>;
        const c = col++;
        return (
          <span
            key={i}
            className="st-slot mx-[0.06em] inline-block h-[0.62em] w-[0.5em] translate-y-[0.06em] rounded-[0.14em] bg-current"
            style={{ animationDelay: `${c * 0.14}s` }}
          />
        );
      })}
    </span>
  );
}
