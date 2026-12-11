import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link2, Unlink } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import type { FoundAccount, FoundCountry } from "@/lib/onboarding/mockDiscovery";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { ConnChip, CountryCode, KindBadge } from "./parts";

export interface TreeAccount extends FoundAccount {
  /** The other half of a hybrid (1P + 3P) brand. */
  linkedKey?: string;
}

const MP_NAME = { amazon: "Amazon", walmart: "Walmart" } as const;

/**
 * The account hierarchy as one tree: Marketplace › Account (Seller / Vendor / Supplier, region) › Country rows with
 * their Ads and Catalog connections. Onboarding uses it to pick what to import and the default store; Settings ›
 * Accounts uses it with row actions (sync, reconnect, disconnect).
 */
export function AccountTree({
  accounts,
  isOn,
  onToggle,
  defaultStore,
  onDefault,
  onUnlink,
  accountActions,
  rowActions,
  rowFooter,
}: {
  accounts: TreeAccount[];
  isOn?: (accKey: string, code: string) => boolean;
  onToggle?: (accKey: string, code: string) => void;
  /** "accKey:code" */
  defaultStore?: string;
  onDefault?: (storeKey: string) => void;
  onUnlink?: (accKey: string) => void;
  accountActions?: (acc: TreeAccount) => ReactNode;
  rowActions?: (acc: TreeAccount, c: FoundCountry) => ReactNode;
  rowFooter?: (acc: TreeAccount, c: FoundCountry) => ReactNode;
}) {
  const reduce = useReducedMotion();
  const groups = (["amazon", "walmart"] as const).map((mp) => ({ mp, list: accounts.filter((a) => a.marketplace === mp) })).filter((g) => g.list.length);
  const byKey = new Map(accounts.map((a) => [a.key, a]));

  return (
    <div className="space-y-6">
      {groups.map(({ mp, list }) => (
        <div key={mp}>
          <p className="mb-2 flex items-center gap-2 text-2xs font-medium uppercase tracking-wide text-muted-foreground">
            <MarketplaceMark marketplace={mp} size={13} />
            {MP_NAME[mp]}
            <span className="font-normal normal-case tracking-normal">
              · {list.length} {list.length === 1 ? "account" : "accounts"}
            </span>
          </p>
          <div className="space-y-2">
            {list.map((acc, ai) => {
              const linked = acc.linkedKey ? byKey.get(acc.linkedKey) : undefined;
              const onCount = isOn ? acc.countries.filter((c) => isOn(acc.key, c.code)).length : acc.countries.length;
              return (
                <motion.div
                  key={acc.key}
                  initial={reduce ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: ai * 0.05, ease: EASE }}
                  className="overflow-hidden rounded-xl border border-border bg-card"
                >
                  <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                      <MarketplaceMark marketplace={acc.marketplace} size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                        <span className="truncate">{acc.name}</span>
                        <KindBadge kind={acc.kind} />
                      </p>
                      <p className="mt-0.5 truncate text-2xs text-muted-foreground">
                        {acc.marketplace === "amazon" ? `Region ${acc.region}` : acc.region} · <span className="font-mono">{acc.merchantId}</span>
                        {isOn && (
                          <>
                            {" "}
                            · {onCount} of {acc.countries.length} {acc.countries.length === 1 ? "country" : "countries"}
                          </>
                        )}
                      </p>
                    </div>
                    {linked && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 py-0.5 pl-2 pr-1 text-2xs font-medium text-primary-text">
                        <Link2 className="h-3 w-3" /> Hybrid with {linked.kind === "seller" ? "Seller" : linked.kind === "vendor" ? "Vendor" : "Supplier"}
                        {onUnlink && (
                          <button type="button" onClick={() => onUnlink(acc.key)} className="ml-0.5 rounded-full p-0.5 hover:bg-primary/15" aria-label="Unlink">
                            <Unlink className="h-3 w-3" />
                          </button>
                        )}
                      </span>
                    )}
                    {accountActions?.(acc)}
                  </header>
                  <ul className="divide-y divide-border">
                    {acc.countries.map((c) => {
                      const on = isOn ? isOn(acc.key, c.code) : true;
                      const storeKey = `${acc.key}:${c.code}`;
                      const isDefault = defaultStore === storeKey;
                      return (
                        <li key={c.id ?? c.code} className={cn("px-4 py-2.5 transition-opacity", !on && "opacity-50")}>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                            {onToggle && (
                              <Checkbox checked={on} onCheckedChange={() => onToggle(acc.key, c.code)} aria-label={`Import ${c.storeName}`} />
                            )}
                            <span className="flex min-w-[180px] flex-1 items-center gap-2">
                              <CountryCode code={c.code} />
                              <span className="truncate text-xs text-foreground">{c.storeName}</span>
                            </span>
                            <span className="flex w-[260px] items-center gap-4">
                              <span className="w-[120px]">
                                <ConnChip label="Ads" link={c.ads} />
                              </span>
                              <ConnChip label="Catalog" link={c.catalog} />
                            </span>
                            {onDefault && (
                              <button
                                type="button"
                                disabled={!on}
                                onClick={() => onDefault(storeKey)}
                                className={cn(
                                  "w-[92px] shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-2xs font-medium transition-colors",
                                  isDefault ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-hover hover:text-foreground disabled:hover:bg-transparent",
                                )}
                                aria-pressed={isDefault}
                              >
                                {isDefault ? "Default" : "Make default"}
                              </button>
                            )}
                            {rowActions?.(acc, c)}
                          </div>
                          {rowFooter?.(acc, c)}
                        </li>
                      );
                    })}
                  </ul>
                </motion.div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
