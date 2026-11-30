import { ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DryRun } from "@/data/ruleDraft";

/** "If this ran now": what the rule would change today, with a few examples. Slides up over the canvas foot. */
export function DryRunPanel({ result, onClose, onContinue }: { result: DryRun; onClose: () => void; onContinue: () => void }) {
  const pct = Math.round((result.wouldChange / result.evaluated) * 100);
  return (
    <div className="rounded-xl border border-border bg-card shadow-[0_-12px_32px_-24px_rgb(16_20_40/0.45)] animate-in fade-in-0 slide-in-from-bottom-4 duration-300" data-dry-run>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border px-4 py-3">
        <div>
          <p className="text-2xs font-semibold uppercase tracking-wider text-faint">If this ran now</p>
          <p className="mt-0.5 text-sm text-foreground">
            Would change <span className="font-semibold text-success">{result.wouldChange.toLocaleString()}</span> of{" "}
            <span className="font-semibold">{result.evaluated.toLocaleString()}</span> {result.entityLabel}
            <span className="text-muted-foreground"> · {result.wouldSkip.toLocaleString()} left alone</span>
          </p>
        </div>
        <div className="hidden h-1.5 w-40 overflow-hidden rounded-full bg-track sm:block" aria-hidden>
          <div className="h-full rounded-full bg-success" style={{ width: `${Math.max(3, pct)}%` }} />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button size="xs" className="gap-1.5" onClick={onContinue}>
            Choose campaigns <ArrowRight className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close preview">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="max-h-[220px] overflow-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-card text-2xs uppercase tracking-wide text-faint">
            <tr className="border-b border-border">
              <th className="px-4 py-2 text-left font-medium">Example</th>
              <th className="px-3 py-2 text-left font-medium">Now</th>
              <th className="px-3 py-2 text-left font-medium">After</th>
              <th className="px-4 py-2 text-left font-medium">Why</th>
            </tr>
          </thead>
          <tbody>
            {result.examples.map((e, i) => (
              <tr key={i} className="border-b border-border/60 last:border-0">
                <td className="px-4 py-2">
                  <p className="font-medium text-foreground">{e.name}</p>
                  <p className="font-mono text-2xs text-muted-foreground">{e.id}</p>
                </td>
                <td className="px-3 py-2 tabular-nums text-muted-foreground">{e.current}</td>
                <td className="px-3 py-2 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <ArrowRight className="h-3 w-3 text-faint" />
                    <span className="font-medium text-foreground">{e.next}</span>
                    {e.changePct !== null && e.changePct !== 0 && (
                      <span className={cn("text-2xs font-medium", e.changePct > 0 ? "text-success" : "text-destructive")}>
                        {e.changePct > 0 ? "+" : ""}
                        {e.changePct}%
                      </span>
                    )}
                  </span>
                </td>
                <td className="px-4 py-2 text-muted-foreground">{e.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
