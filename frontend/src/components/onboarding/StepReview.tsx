import { Check, Home, Info, Link2, Unlink } from "lucide-react";
import { EmptyState } from "@/components/kit";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { countryName } from "@/lib/onboarding/regions";
import { cn } from "@/lib/utils";
import { KindBadge, needsLook } from "./parts";
import { importCount, withLinks, type Draft } from "./draft";

type Patch = (p: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => void;

/**
 * Last step, kept light: where you start (one dropdown), then each account with its stores as chips you tap to leave
 * out. The full per-connection detail lives in Settings › Accounts.
 */
export function StepReview({ draft, patch, onBack }: { draft: Draft; patch: Patch; onBack: () => void }) {
  const tree = withLinks(draft);
  const total = importCount(draft);
  const isOn = (k: string, code: string) => !draft.off.includes(`${k}:${code}`);
  const onStores = tree.flatMap((a) => a.countries.filter((c) => isOn(a.key, c.code)).map((c) => ({ key: `${a.key}:${c.code}`, acc: a, c })));
  const defaultStore = draft.defaultStore && onStores.some((s) => s.key === draft.defaultStore) ? draft.defaultStore : onStores[0]?.key;
  const gaps = onStores.filter((s) => needsLook(s.c)).length;
  const toggle = (key: string) => patch((d) => ({ off: d.off.includes(key) ? d.off.filter((x) => x !== key) : [...d.off, key] }));

  if (!tree.length)
    return (
      <EmptyState
        title="Nothing connected yet"
        tip="Go back and connect at least one account, or explore with demo data for now."
        action={{ label: "Back to connect", onClick: onBack }}
      />
    );

  return (
    <div className="space-y-6">
      {/* where you land */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary-text">
          <Home className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">Start on</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Switch stores any time from the top bar.</p>
        </div>
        <Select value={defaultStore} onValueChange={(v) => patch({ defaultStore: v })} disabled={!onStores.length}>
          <SelectTrigger className="w-[240px]">
            <SelectValue placeholder="Pick a store" />
          </SelectTrigger>
          <SelectContent>
            {tree.map((a) => {
              const list = onStores.filter((s) => s.acc.key === a.key);
              if (!list.length) return null;
              return (
                <SelectGroup key={a.key}>
                  <SelectLabel className="text-2xs font-normal text-muted-foreground">{a.name}</SelectLabel>
                  {list.map((s) => (
                    <SelectItem key={s.key} value={s.key}>
                      {s.c.storeName}
                    </SelectItem>
                  ))}
                </SelectGroup>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      {/* what comes in */}
      <div className="space-y-2.5">
        <div className="flex items-end gap-3">
          <h3 className="flex-1 text-sm font-medium text-foreground">Stores to bring in</h3>
          <span className="text-2xs text-muted-foreground">Tap a store to leave it out</span>
        </div>
        {tree.map((a) => {
          const linked = a.linkedKey ? tree.find((x) => x.key === a.linkedKey) : undefined;
          return (
            <div key={a.key} className="rounded-xl border border-border bg-card px-4 py-3.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-background">
                  <MarketplaceMark marketplace={a.marketplace} size={15} />
                </span>
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{a.name}</p>
                <KindBadge kind={a.kind} />
                {linked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 py-0.5 pl-2 pr-1 text-2xs font-medium text-primary-text">
                    <Link2 className="h-3 w-3" /> One brand with {linked.kind === "seller" ? "seller" : linked.kind === "vendor" ? "vendor" : "supplier"}
                    <button type="button" onClick={() => patch({ linked: false })} className="ml-0.5 rounded-full p-0.5 hover:bg-primary/15" aria-label="Keep them separate">
                      <Unlink className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 pl-11">
                {a.countries.map((c) => {
                  const key = `${a.key}:${c.code}`;
                  const on = isOn(a.key, c.code);
                  const look = needsLook(c);
                  const notes = [c.ads.note, c.catalog.note].filter(Boolean).join(" ");
                  const chip = (
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-2xs transition-colors",
                        on ? "border-primary/40 bg-primary/[0.06] text-foreground" : "border-dashed border-border text-muted-foreground line-through decoration-muted-foreground/50",
                      )}
                    >
                      {on ? <Check className="h-3 w-3 text-primary-text" strokeWidth={3} /> : <span className="h-3 w-3" />}
                      {countryName(c.code)}
                      {look && on && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-warning" />}
                      {key === defaultStore && <span className="rounded-full bg-primary px-1.5 text-[10px] font-medium text-primary-foreground">Start</span>}
                    </button>
                  );
                  if (!notes) return <span key={key}>{chip}</span>;
                  return (
                    <Tooltip key={key}>
                      <TooltipTrigger asChild>{chip}</TooltipTrigger>
                      <TooltipContent className="max-w-[260px] text-xs">{notes}</TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-2">
        {gaps > 0 && (
          <p className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2.5 text-2xs text-muted-foreground">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" />
            <span>
              {gaps} {gaps === 1 ? "store has" : "stores have"} something to finish later (the amber dot; hover it to see what). They still come in, and you can finish them in{" "}
              <span className="font-medium text-foreground">Settings › Accounts</span>.
            </span>
          </p>
        )}
        <p className="text-2xs text-muted-foreground">
          {total} {total === 1 ? "store" : "stores"} coming in. First numbers in about 1–2 hours, full history within a day.
          {tree.some((a) => a.marketplace === "amazon") && " Amazon shares the last 60 days of ads."}
        </p>
      </div>
    </div>
  );
}
