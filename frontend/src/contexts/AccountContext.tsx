import { createContext, useContext, useState, useEffect, ReactNode } from "react";

/*
  The account hierarchy, as the marketplaces model it:

    workspace (SessionContext)
    └─ marketplace: amazon | walmart (…)
       └─ account: one Seller (3P) / Vendor (1P) / Supplier (1P) authorization, per region (Amazon NA / EU / FE)
          ├─ ads      the advertising connection (Amazon Ads profile / Walmart Connect advertiser)
          ├─ catalog  the sales & catalog connection (SP-API / Walmart Marketplace / Supplier One)
          └─ stores:  one per country the account sells in (US, CA, UK…); each has its own ads + catalog link
                      (the page bar's store switcher and Ann's sub-account switcher list these)

  A brand selling both 1P and 3P ("hybrid") has two accounts joined by `linkedAccountId`.
*/

export type ConnStatus = "connected" | "syncing" | "error" | "missing" | "pending";

/** One data connection (ads or catalog) on an account or a country. */
export interface ConnLink {
  status: ConnStatus;
  /** Ads profile / advertiser ID, or the catalog partner / seller ID. */
  id?: string;
  /** Ads only: view-only access can't change bids or budgets. */
  access?: "editor" | "viewer";
  /** Why it's missing or broken, phrased as the fix. */
  note?: string;
}

export type AccountKind = "seller" | "vendor" | "supplier";
export type AccountRegion = "NA" | "EU" | "FE" | "US" | "CA" | "MX";

/** A store: one country of a marketplace account. */
export interface AccountStore {
  id: string;
  name: string;
  /** The country code (US, CA, UK…). */
  region: string;
  status: "connected" | "syncing" | "error";
  ads?: ConnLink;
  catalog?: ConnLink;
}

export interface ConnectedAccount {
  id: string;
  marketplace: "amazon" | "walmart" | "shopify" | "tiktok";
  /** Older saved accounts only; new ones use `kind` plus the ads / catalog links. */
  accountType?: "seller" | "vendor" | "ads" | "connect" | "marketplace";
  kind?: AccountKind;
  merchantName: string;
  /** Seller ID / vendor code / partner ID. */
  merchantId: string;
  /** Amazon: NA / EU / FE. Walmart: the country (US / CA / MX). */
  region: string;
  status: "connected" | "syncing" | "error";
  lastSync?: string;
  bidAutomation?: "ai" | "rule" | "off";
  ads?: ConnLink;
  catalog?: ConnLink;
  /** Hybrid brands: the 1P account linked to this 3P one (and back). */
  linkedAccountId?: string;
  stores?: AccountStore[];
}

export const KIND_LABEL: Record<AccountKind, { name: string; tag: string }> = {
  seller: { name: "Seller", tag: "3P" },
  vendor: { name: "Vendor", tag: "1P" },
  supplier: { name: "Supplier", tag: "1P" },
};

/** The account's kind, read from older `accountType` values when it's missing. */
export function kindOf(acc: ConnectedAccount): AccountKind {
  if (acc.kind) return acc.kind;
  if (acc.accountType === "vendor") return acc.marketplace === "walmart" ? "supplier" : "vendor";
  return "seller";
}

/** An account's stores, filling in defaults for accounts saved before stores existed (the demo account gets three). */
export function storesOf(acc: ConnectedAccount): AccountStore[] {
  if (acc.stores?.length) return acc.stores;
  const ads: ConnLink = { status: acc.status === "error" ? "error" : "connected", access: "editor" };
  if (acc.merchantId === "DEMO123")
    return [
      { id: `${acc.id}:us`, name: "Demo Store US", region: "US", status: acc.status, ads, catalog: { status: "connected" } },
      { id: `${acc.id}:ca`, name: "Demo Store CA", region: "CA", status: "connected", ads, catalog: { status: "connected" } },
      { id: `${acc.id}:outlet`, name: "Demo Outlet", region: "US", status: "syncing", ads, catalog: { status: "missing", note: "Authorize the catalog to see sales and fees" } },
    ];
  return [{ id: `${acc.id}:main`, name: acc.merchantName, region: acc.region, status: acc.status, ads: acc.ads ?? ads, catalog: acc.catalog }];
}

type NewAccount = Omit<ConnectedAccount, "id"> & { id?: string };

interface AccountContextType {
  accounts: ConnectedAccount[];
  /** Adds an account and returns it (with its id). */
  addAccount: (account: NewAccount) => ConnectedAccount;
  /** Adds several at once (one onboarding run); the first becomes current unless `select` names a store. */
  addAccounts: (list: NewAccount[], select?: { accountId: string; storeId: string }) => void;
  updateAccount: (id: string, updates: Partial<ConnectedAccount>) => void;
  updateStore: (accountId: string, storeId: string, updates: Partial<AccountStore>) => void;
  removeAccount: (id: string) => void;
  clearAccounts: () => void;
  hasAccounts: boolean;
  isOnboarding: boolean;
  completeOnboarding: () => void;
  currentAccount: ConnectedAccount | null;
  setCurrentAccount: (id: string) => void;
  /** The current account's stores and the one in use (choosing an account selects its first store). */
  stores: AccountStore[];
  currentStore: AccountStore | null;
  setCurrentStore: (id: string) => void;
}

export const AccountContext = createContext<AccountContextType | null>(null);

export function useAccounts() {
  const context = useContext(AccountContext);
  if (!context) {
    throw new Error("useAccounts must be used within AccountProvider");
  }
  return context;
}

const STORAGE_KEY = "anarix_accounts";
const ONBOARDING_KEY = "anarix_onboarding_complete";
const CURRENT_ACCOUNT_KEY = "anarix_current_account";
const CURRENT_STORE_KEY = "anarix_current_store";

export const newAccountId = () => `acc_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;

/**
 * Someone opening a shared link for the first time lands in the app, not in onboarding: with nothing saved yet (or only
 * the demo user's session), they get the demo store, the same as the login screen's "Skip onboarding". A real sign-up
 * (any other email) still goes through onboarding, and "Restart onboarding" still shows it.
 */
function firstVisitSeed(): ConnectedAccount[] | null {
  if (localStorage.getItem(STORAGE_KEY) || localStorage.getItem(ONBOARDING_KEY)) return null;
  try {
    const raw = localStorage.getItem("anarix_session");
    const session = raw ? (JSON.parse(raw) as { user?: { email?: string } | null }) : null;
    if (session && session.user?.email !== "john@demobrand.com") return null;
  } catch {
    return null;
  }
  const demo = normalize({
    id: newAccountId(), marketplace: "walmart", kind: "seller", accountType: "seller", merchantName: "Demo Store", merchantId: "DEMO123",
    region: "US", status: "connected", lastSync: new Date().toISOString(),
  } as ConnectedAccount);
  localStorage.setItem(STORAGE_KEY, JSON.stringify([demo]));
  localStorage.setItem(ONBOARDING_KEY, "true");
  localStorage.setItem(CURRENT_ACCOUNT_KEY, demo.id);
  return [demo];
}

/** Older saved accounts get a kind so every screen can read them the same way. */
function normalize(acc: ConnectedAccount): ConnectedAccount {
  return acc.kind ? acc : { ...acc, kind: kindOf(acc) };
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<ConnectedAccount[]>(() => {
    const seeded = firstVisitSeed();
    if (seeded) return seeded;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? (JSON.parse(stored) as ConnectedAccount[]).map(normalize) : [];
    } catch {
      return [];
    }
  });

  const [isOnboarding, setIsOnboarding] = useState(() => !localStorage.getItem(ONBOARDING_KEY));

  const [currentAccountId, setCurrentAccountId] = useState<string | null>(() => localStorage.getItem(CURRENT_ACCOUNT_KEY));

  const [currentStoreId, setCurrentStoreId] = useState<string | null>(() => localStorage.getItem(CURRENT_STORE_KEY));
  useEffect(() => {
    if (currentStoreId) localStorage.setItem(CURRENT_STORE_KEY, currentStoreId);
  }, [currentStoreId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
  }, [accounts]);

  useEffect(() => {
    if (currentAccountId) localStorage.setItem(CURRENT_ACCOUNT_KEY, currentAccountId);
  }, [currentAccountId]);

  const addAccount = (account: NewAccount) => {
    const created = normalize({ ...account, id: account.id ?? newAccountId() } as ConnectedAccount);
    setAccounts((prev) => {
      if (prev.length === 0) setCurrentAccountId(created.id);
      return [...prev, created];
    });
    return created;
  };

  const addAccounts = (list: NewAccount[], select?: { accountId: string; storeId: string }) => {
    // reconnecting an account that's already here updates it in place (same id) instead of adding a twin
    const same = (x: ConnectedAccount, y: ConnectedAccount) =>
      x.marketplace === y.marketplace && kindOf(x) === kindOf(y) && x.region === y.region && x.merchantId === y.merchantId;
    const remap = new Map<string, string>();
    const created = list.map((a) => {
      const acc = normalize({ ...a, id: a.id ?? newAccountId() } as ConnectedAccount);
      const twin = accounts.find((x) => same(x, acc));
      if (!twin) return acc;
      remap.set(acc.id, twin.id);
      // keep links this reconnect didn't redo (e.g. Walmart Connect ads when only the Marketplace sign-in ran again)
      const keep = (next?: ConnLink, prev?: ConnLink) => (next && next.status !== "missing" ? next : prev ?? next);
      const old = storesOf(twin);
      const stores = acc.stores?.map((s) => {
        const was = old.find((o) => o.region === s.region);
        return { ...s, id: s.id.replace(acc.id, twin.id), ads: keep(s.ads, was?.ads), catalog: keep(s.catalog, was?.catalog) };
      });
      return { ...acc, id: twin.id, stores, ads: keep(acc.ads, twin.ads), catalog: keep(acc.catalog, twin.catalog) };
    });
    if (!created.length) return;
    setAccounts((prev) => [...prev.filter((x) => !created.some((c) => c.id === x.id)), ...created]);
    if (select) {
      const id = remap.get(select.accountId);
      setCurrentAccountId(id ?? select.accountId);
      setCurrentStoreId(id ? select.storeId.replace(select.accountId, id) : select.storeId);
    } else {
      setCurrentAccountId(created[0].id);
      setCurrentStoreId(storesOf(created[0])[0]?.id ?? null);
    }
  };

  const updateAccount = (id: string, updates: Partial<ConnectedAccount>) => {
    setAccounts((prev) => prev.map((acc) => (acc.id === id ? { ...acc, ...updates } : acc)));
  };

  const updateStore = (accountId: string, storeId: string, updates: Partial<AccountStore>) => {
    setAccounts((prev) =>
      prev.map((acc) => (acc.id === accountId ? { ...acc, stores: storesOf(acc).map((st) => (st.id === storeId ? { ...st, ...updates } : st)) } : acc)),
    );
  };

  const removeAccount = (id: string) => {
    setAccounts((prev) => prev.filter((acc) => acc.id !== id).map((acc) => (acc.linkedAccountId === id ? { ...acc, linkedAccountId: undefined } : acc)));
    if (currentAccountId === id) {
      setCurrentAccountId(accounts.find((a) => a.id !== id)?.id || null);
    }
  };

  const clearAccounts = () => {
    setAccounts([]);
    setCurrentAccountId(null);
    setIsOnboarding(true);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ONBOARDING_KEY);
    localStorage.removeItem(CURRENT_ACCOUNT_KEY);
    localStorage.removeItem(CURRENT_STORE_KEY);
    setCurrentStoreId(null);
  };

  const completeOnboarding = () => {
    setIsOnboarding(false);
    localStorage.setItem(ONBOARDING_KEY, "true");
  };

  const setCurrentAccount = (id: string) => {
    setCurrentAccountId(id);
    const acc = accounts.find((a) => a.id === id);
    setCurrentStoreId(acc ? storesOf(acc)[0]?.id ?? null : null);
  };

  const currentAccount = accounts.find((a) => a.id === currentAccountId) || accounts[0] || null;
  const stores = currentAccount ? storesOf(currentAccount) : [];
  const currentStore = stores.find((st) => st.id === currentStoreId) || stores[0] || null;
  const hasAccounts = accounts.length > 0;

  return (
    <AccountContext.Provider
      value={{
        accounts,
        addAccount,
        addAccounts,
        updateAccount,
        updateStore,
        removeAccount,
        clearAccounts,
        hasAccounts,
        isOnboarding,
        completeOnboarding,
        currentAccount,
        setCurrentAccount,
        stores,
        currentStore,
        setCurrentStore: setCurrentStoreId,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
}
