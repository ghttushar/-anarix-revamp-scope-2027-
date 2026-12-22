import { VIZ_SEQUENTIAL } from "@/lib/constants/metrics";
import { fmtDate, type Credits } from "@/contexts/BillingContext";
import { CueSwatch, textureStyle, useSeriesCues } from "@/components/charts/cues";
import { cn } from "@/lib/utils";

/** The three kinds of credits, in the order they're spent: monthly first, then rollover, then top-ups. Parts of one
 *  whole, so one hue from dark to light (the usage chart's categorical colours stay free for what credits went on). */
export const CREDIT_PARTS = [
  { key: "monthly", label: "Monthly", color: VIZ_SEQUENTIAL[4] },
  { key: "rollover", label: "Rolled over", color: VIZ_SEQUENTIAL[2] },
  { key: "topup", label: "Top-ups", color: VIZ_SEQUENTIAL[1] },
] as const;

/**
 * Credits left, as one bar split into what's left of each kind (monthly, rolled over, top-ups) against everything
 * you had this period. A legend under it says how many of each and when they expire.
 */
export function CreditsMeter({ credits, compact, className }: { credits: Credits; compact?: boolean; className?: string }) {
  const cueAt = useSeriesCues();
  const left = credits.monthly.left + credits.rollover.left + credits.topup.left;
  const had = credits.monthly.total + credits.rollover.left + credits.topup.left;
  const pct = (n: number) => `${Math.max(0, (n / Math.max(1, had)) * 100)}%`;
  const low = credits.monthly.left + credits.rollover.left + credits.topup.left <= had * 0.2;
  const expires: Record<string, string> = {
    monthly: `resets ${fmtDate(credits.monthly.resetsOn)}`,
    rollover: `expires ${fmtDate(credits.rollover.expiresOn)}`,
    topup: `expires ${fmtDate(credits.topup.expiresOn)}`,
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className={cn("text-lg font-semibold tabular-nums", low ? "text-warning" : "text-foreground")}>{left.toLocaleString()}</span> credits left
        </p>
        <p className="text-xs tabular-nums text-muted-foreground">of {had.toLocaleString()} this period</p>
      </div>
      <div
        className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-track"
        role="meter"
        aria-label="Ann credits left"
        aria-valuemin={0}
        aria-valuemax={had}
        aria-valuenow={left}
      >
        {CREDIT_PARTS.map((p, i) => {
          const n = credits[p.key].left;
          return n > 0 ? <span key={p.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: pct(n), backgroundColor: p.color, ...textureStyle(cueAt(i)) }} /> : null;
        })}
      </div>
      {!compact && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {CREDIT_PARTS.map((p, i) => (
            <li key={p.key} className="flex items-center gap-1.5 text-muted-foreground">
              {cueAt(i) ? <CueSwatch color={p.color} cue={cueAt(i)!} bar /> : <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: p.color }} />}
              <span className="text-foreground">{p.label}</span>
              <span className="tabular-nums text-foreground">{credits[p.key].left.toLocaleString()}</span>
              <span>· {expires[p.key]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
