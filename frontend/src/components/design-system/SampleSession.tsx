import { useMemo, useState, type ReactNode } from "react";
import { AccountContext, storesOf, useAccounts, type ConnectedAccount } from "@/contexts/AccountContext";
import { MarketplaceContext, type Marketplace } from "@/contexts/MarketplaceContext";
import { SessionContext, useSession } from "@/contexts/SessionContext";

const ACCOUNTS: ConnectedAccount[] = [
  { id: "ds-amazon", marketplace: "amazon", kind: "seller", merchantName: "Demo Store", merchantId: "DEMO123", region: "NA", status: "connected", lastSync: "2026-12-14T09:15:00Z" },
  { id: "ds-amazon-1p", marketplace: "amazon", kind: "vendor", merchantName: "Demo Brand", merchantId: "DEMO456", region: "NA", status: "syncing", lastSync: "2026-12-14T08:40:00Z" },
  { id: "ds-walmart", marketplace: "walmart", kind: "seller", merchantName: "Demo Store", merchantId: "DEMO789", region: "US", status: "connected", lastSync: "2026-12-14T09:10:00Z" },
];

/**
 * The samples show the same made-up person and stores to everyone, signed in or not, and picking another store or
 * marketplace in one never touches what this browser has saved.
 */
export function SampleSession({ children }: { children: ReactNode }) {
  const session = useSession();
  const real = useAccounts();
  const [marketplace, setMarketplace] = useState<Marketplace>("amazon");
  const [accountId, setAccountId] = useState(ACCOUNTS[0].id);
  const [storeId, setStoreId] = useState<string | null>(null);

  const accounts = useMemo(() => {
    const currentAccount = ACCOUNTS.find((a) => a.id === accountId) ?? ACCOUNTS[0];
    const stores = storesOf(currentAccount);
    const none = () => undefined;
    return {
      ...real,
      accounts: ACCOUNTS, hasAccounts: true, isOnboarding: false,
      currentAccount, stores, currentStore: stores.find((s) => s.id === storeId) ?? stores[0],
      setCurrentAccount: (id: string) => { setAccountId(id); setStoreId(null); },
      setCurrentStore: setStoreId,
      addAccount: () => currentAccount,
      addAccounts: none, updateAccount: none, updateStore: none, removeAccount: none, clearAccounts: none, completeOnboarding: none,
    };
  }, [real, accountId, storeId]);

  const market = {
    marketplace, setMarketplace,
    isWalmart: marketplace === "walmart", isAmazon: marketplace === "amazon", isShopify: marketplace === "shopify", isTikTok: marketplace === "tiktok",
  };

  return (
    <SessionContext.Provider value={{ ...session, user: { firstName: "John", lastName: "Doe", email: "john@demobrand.com" }, signOut: () => undefined }}>
      <MarketplaceContext.Provider value={market}>
        <AccountContext.Provider value={accounts}>{children}</AccountContext.Provider>
      </MarketplaceContext.Provider>
    </SessionContext.Provider>
  );
}
