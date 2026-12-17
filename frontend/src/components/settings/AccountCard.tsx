import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { CountryCode } from "@/components/onboarding/parts";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { KIND_LABEL, type ConnLink } from "@/contexts/AccountContext";
import type { TreeAccount } from "@/components/onboarding/AccountTree";
import type { FoundCountry } from "@/lib/onboarding/mockDiscovery";
import { cn } from "@/lib/utils";

function Tip({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="inline-flex text-muted-foreground hover:text-foreground" aria-label={text}>
          <Info className="h-3 w-3" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-[240px] text-xs">{text}</TooltipContent>
    </Tooltip>
  );
}

/** One connection (Advertising / Product Catalog): its id once connected, otherwise what's wrong and the fix. */
function Connection({ title, tip, idLabel, link, fix, fallbackId }: { title: string; tip: string; idLabel: string; link: ConnLink; fix?: ReactNode; fallbackId?: string }) {
  const ok = link.status === "connected" || link.status === "syncing";
  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1 text-xs font-medium text-foreground">
        {title} <Tip text={tip} />
        {ok && link.access === "viewer" && <span className="ml-1 rounded bg-caution-50 px-1 text-2xs font-normal text-caution-600">View only</span>}
      </div>
      {ok ? (
        <div className="flex items-center gap-1.5 text-2xs">
          <span className="font-medium text-muted-foreground">{idLabel}</span>
          <span className="h-3 w-px bg-border" aria-hidden />
          <span className="truncate font-mono text-muted-foreground">{link.id ?? fallbackId ?? "—"}</span>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <span className={cn("text-2xs", link.status === "error" ? "text-destructive" : "text-muted-foreground")}>
            {link.status === "error" ? "Connection broken" : link.status === "pending" ? "Waiting for approval" : "Not connected"}
          </span>
          {fix}
        </div>
      )}
    </div>
  );
}

const initials = (name: string) => name.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

/**
 * Settings › Accounts: one store as a merchant card. Marketplace and country, the store and merchant ID, the account
 * type, then its Advertising and Product Catalog connections, and who added it.
 */
export function AccountCard({ acc, c, actions, adsFix, catalogFix, addedBy }: {
  acc: TreeAccount;
  c: FoundCountry;
  actions?: ReactNode;
  adsFix?: ReactNode;
  catalogFix?: ReactNode;
  addedBy: string;
}) {
  const kind = KIND_LABEL[acc.kind];
  const isWalmart = acc.marketplace === "walmart";
  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="space-y-2.5 px-4 pb-3 pt-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            Merchant <Tip text="The seller or vendor account this store belongs to." />
          </span>
          {actions}
        </div>
        <div className="flex items-center gap-2.5">
          <MarketplaceMark marketplace={acc.marketplace} size={18} />
          <span className="h-5 w-px bg-border" aria-hidden />
          <CountryCode code={c.code} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold uppercase text-foreground" title={c.storeName}>{acc.name} ({c.code})</div>
            <div className="truncate font-mono text-2xs text-muted-foreground">{acc.merchantId}</div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 border-y border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
        Account Type: <Tip text="Seller (3P) sells on the marketplace; Vendor or Supplier (1P) sells to it." />
        <span className="font-semibold text-foreground">{isWalmart && acc.kind === "seller" ? "Marketplace" : kind.name}</span>
        <span className="h-3.5 w-px bg-foreground/60" aria-hidden />
        <span className="font-semibold text-foreground">{kind.tag}</span>
      </div>

      <div className="flex-1 space-y-3 px-4 py-3">
        <Connection
          title="Advertising"
          tip={isWalmart ? "Walmart Connect advertiser: lets Anarix read reports and change bids and budgets." : "Amazon Ads profile: lets Anarix read reports and change bids and budgets."}
          idLabel={isWalmart ? "Advertiser ID" : "Profile Id"}
          link={c.ads}
          fix={adsFix}
        />
        <Connection
          title="Product Catalog"
          tip="Orders, inventory and listings for this store. Read-only."
          idLabel="Partner ID"
          link={c.catalog}
          fallbackId={acc.merchantId}
          fix={catalogFix}
        />
      </div>

      <div className="flex items-center gap-2 border-t border-border px-4 py-2.5">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-2xs font-semibold text-primary-text">{initials(addedBy)}</span>
        <span className="text-xs text-muted-foreground">Added by <span className="font-semibold text-foreground">{addedBy}</span></span>
      </div>
    </article>
  );
}
