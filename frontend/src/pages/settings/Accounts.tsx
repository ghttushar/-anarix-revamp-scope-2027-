import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MoreVertical, Plus, RefreshCw, RotateCcw, Unplug } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { MarketplaceMark } from "@/components/layout/MarketplaceMark";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { HoldButton } from "@/components/motion/HoldButton";
import { EmptyState } from "@/components/kit";
import type { TreeAccount } from "@/components/onboarding/AccountTree";
import { AccountCard } from "@/components/settings/AccountCard";
import { ConsentSheet } from "@/components/onboarding/ConsentSheet";
import { Notes } from "@/components/onboarding/AmazonConnect";
import { useAccounts, kindOf, storesOf, type ConnLink, type ConnectedAccount } from "@/contexts/AccountContext";
import type { FoundCountry } from "@/lib/onboarding/mockDiscovery";
import { mockRequest } from "@/lib/mockApi";
import { toast } from "@/lib/toast";

/** A saved account as the shared tree's shape (one row per store / country). */
function toTree(acc: ConnectedAccount): TreeAccount | null {
  if (acc.marketplace !== "amazon" && acc.marketplace !== "walmart") return null;
  return {
    key: acc.id,
    marketplace: acc.marketplace,
    kind: kindOf(acc),
    region: acc.region,
    name: acc.merchantName,
    merchantId: acc.merchantId,
    linkedKey: acc.linkedAccountId,
    countries: storesOf(acc).map((s) => ({
      id: s.id,
      code: s.region,
      storeName: s.name,
      ads: s.ads ?? { status: "connected", access: "editor" },
      catalog: s.catalog ?? { status: "connected" },
    })),
  };
}

type Fix = { acc: TreeAccount; c: FoundCountry; what: "ads" | "catalog" };

/**
 * Settings › Accounts, on the same hierarchy as onboarding: Marketplace › Account (Seller / Vendor / Supplier, region)
 * › Country rows with their Ads and Catalog connections. Gaps get an inline fix; adding an account runs the
 * onboarding connect steps.
 */
export default function Accounts() {
  const navigate = useNavigate();
  const { accounts, removeAccount, updateAccount, updateStore } = useAccounts();
  const [fix, setFix] = useState<Fix | null>(null);
  const [disconnect, setDisconnect] = useState<TreeAccount | null>(null);
  const [syncing, setSyncing] = useState<string | null>(null);
  const tree = accounts.map(toTree).filter(Boolean) as TreeAccount[];
  const stores = tree.reduce((n, a) => n + a.countries.length, 0);
  const attention = tree.reduce((n, a) => n + a.countries.filter((c) => c.ads.status !== "connected" || c.catalog.status !== "connected" || c.ads.access === "viewer").length, 0);

  const sync = async (acc: TreeAccount) => {
    setSyncing(acc.key);
    updateAccount(acc.key, { status: "syncing" });
    try {
      await mockRequest(undefined, 1600);
      updateAccount(acc.key, { status: "connected", lastSync: new Date().toISOString() });
      toast.success(`${acc.name} synced`, { description: "Data is up to date as of just now." });
    } catch {
      updateAccount(acc.key, { status: "error" });
      toast.error("Sync didn't finish", { description: "Try again, or reconnect the account if it keeps failing." });
    } finally {
      setSyncing(null);
    }
  };

  const applyFix = (f: Fix) => {
    const link: ConnLink = { status: "connected", id: f.what === "ads" ? f.c.ads.id ?? String(Date.now()).slice(-12) : f.c.catalog.id ?? f.acc.merchantId, access: "editor" };
    if (f.c.id) updateStore(f.acc.key, f.c.id, { [f.what]: link });
    toast.success(`${f.c.storeName}: ${f.what === "ads" ? "ads" : "catalog"} connected`);
  };

  const add = (mp: "amazon" | "walmart") => navigate(`/settings/accounts/connect/${mp}`);

  return (
    <AppLayout>
      <div className="space-y-5">
        <AppTaskbar />
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-medium text-foreground">Connected accounts</h2>
            <p className="text-2xs text-muted-foreground">
              {tree.length} {tree.length === 1 ? "account" : "accounts"} · {stores} {stores === 1 ? "store" : "stores"}
              {attention > 0 && <> · {attention} need a look</>}
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="xs">
                <Plus className="h-3.5 w-3.5" /> Add account
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {(["amazon", "walmart"] as const).map((mp) => (
                <DropdownMenuItem key={mp} onClick={() => add(mp)} className="gap-2.5 text-xs">
                  <MarketplaceMark marketplace={mp} size={14} />
                  <span className="flex-1">{mp === "amazon" ? "Amazon" : "Walmart"}</span>
                  <span className="text-2xs text-muted-foreground">{mp === "amazon" ? "Seller · Vendor · Ads" : "Marketplace · Connect"}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {tree.length === 0 ? (
          <div className="rounded-xl border border-border bg-card py-10">
            <EmptyState
              title="No accounts connected"
              tip="Connect Amazon or Walmart to see sales, ads and profit here."
              action={{ label: "Connect Amazon", onClick: () => add("amazon") }}
              secondary={{ label: "Connect Walmart", onClick: () => add("walmart") }}
            />
          </div>
        ) : (
          // One merchant card per store, in a grid (the old app's account cards).
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
            {tree.flatMap((acc) =>
              acc.countries.map((c) => {
                const fixBtn = (what: Fix["what"]) => {
                  const walmartAds = acc.marketplace === "walmart" && what === "ads";
                  return (
                    <Button size="xs" variant="text" className="h-6 px-1.5 text-primary-text hover:underline" onClick={() => (walmartAds ? add("walmart") : setFix({ acc, c, what }))}>
                      Connect {what === "ads" ? "ads" : "catalog"}
                    </Button>
                  );
                };
                return (
                  <div key={`${acc.key}:${c.id ?? c.code}`} className="flex flex-col gap-1.5">
                    <AccountCard
                      acc={acc}
                      c={c}
                      addedBy="john.doe"
                      adsFix={fixBtn("ads")}
                      catalogFix={fixBtn("catalog")}
                      actions={
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" className="-mr-2 h-7 w-7" aria-label={`Actions for ${acc.name} ${c.code}`} loading={syncing === acc.key}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem className="gap-2 text-xs" onClick={() => sync(acc)}>
                              <RefreshCw className="h-3.5 w-3.5" /> Sync now
                            </DropdownMenuItem>
                            <DropdownMenuItem className="gap-2 text-xs" onClick={() => add(acc.marketplace)}>
                              <RotateCcw className="h-3.5 w-3.5" /> Reconnect or add a region
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="gap-2 text-xs text-destructive focus:text-destructive" onClick={() => setDisconnect(acc)}>
                              <Unplug className="h-3.5 w-3.5" /> Disconnect…
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      }
                    />
                    <Notes notes={[c.ads.note, c.catalog.note]} />
                  </div>
                );
              }),
            )}
          </div>
        )}
      </div>

      {fix && (
        <ConsentSheet
          open
          onOpenChange={(o) => !o && setFix(null)}
          provider={{
            marketplace: fix.acc.marketplace,
            product: fix.what === "ads" ? "Amazon Ads" : fix.acc.marketplace === "walmart" ? "Walmart Marketplace" : fix.acc.kind === "vendor" ? "Vendor Central" : "Seller Central",
            host:
              fix.what === "ads"
                ? "advertising.amazon.com"
                : fix.acc.marketplace === "walmart"
                  ? "login.account.wal-mart.com"
                  : fix.acc.kind === "vendor"
                    ? "vendorcentral.amazon.com"
                    : "sellercentral.amazon.com",
            scopeLabel: `${fix.acc.name} · ${fix.c.code}`,
            permissions:
              fix.what === "ads"
                ? ["Read campaign and search-term reports", "Change bids, budgets and status (Editor access)"]
                : fix.acc.kind === "vendor"
                  ? ["Retail sales, traffic and inventory reports", "Purchase orders and net PPM", "Read-only: Anarix never changes your vendor account"]
                  : ["Orders, sales and fees", "Inventory and catalog listings", "Read-only: Anarix never changes listings"],
          }}
          run={() => mockRequest(fix, 1100)}
          onDone={applyFix}
        />
      )}

      <Dialog open={!!disconnect} onOpenChange={(o) => !o && setDisconnect(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Disconnect {disconnect?.name}?</DialogTitle>
            <DialogDescription className="text-xs">
              Its {disconnect?.countries.length} {disconnect?.countries.length === 1 ? "store stops" : "stores stop"} syncing. Data already synced stays; reconnect any time.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setDisconnect(null)}>
              Keep it
            </Button>
            <HoldButton
              size="sm"
              onConfirm={() => {
                if (!disconnect) return;
                removeAccount(disconnect.key);
                toast.success(`${disconnect.name} disconnected`, { description: "Its data stops syncing. Reconnect any time from Accounts." });
                setDisconnect(null);
              }}
            >
              Hold to disconnect
            </HoldButton>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
