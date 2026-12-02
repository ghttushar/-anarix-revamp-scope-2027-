import { createContext, useContext, useState, useEffect, ReactNode } from "react";

/** A store (sub-account) inside a marketplace account. */
export interface AccountStore {
  id: string;
  name: string;
  region: string;
  status: "connected" | "syncing" | "error";
}

/**
 * The account hierarchy: one Anarix profile holds every marketplace; each marketplace has many accounts (the nav's
 * sub-menu); each account has many stores (the page bar's store switcher).
 */
export interface ConnectedAccount {
  id: string;
  marketplace: "amazon" | "walmart" | "shopify" | "tiktok";
  accountType: "seller" | "vendor" | "ads" | "connect" | "marketplace";
  merchantName: string;
  merchantId: string;
  region: string;
  status: "connected" | "syncing" | "error";
  lastSync?: string;
  bidAutomation?: "ai" | "rule" | "off";
  /** Stores under this account. Older saved accounts have none: they read as one store named after the account. */
  stores?: AccountStore[];
}

/** An account's stores, filling in defaults for accounts saved before stores existed (the demo account gets three). */
export function storesOf(acc: ConnectedAccount): AccountStore[] {
  if (acc.stores?.length) return acc.stores;
  if (acc.merchantId === "DEMO123")
    return [
      { id: `${acc.id}:us`, name: "Demo Store US", region: "US", status: acc.status },
      { id: `${acc.id}:ca`, name: "Demo Store CA", region: "CA", status: "connected" },
      { id: `${acc.id}:outlet`, name: "Demo Outlet", region: "US", status: "syncing" },
    ];
  return [{ id: `${acc.id}:main`, name: acc.merchantName, region: acc.region, status: acc.status }];
}

interface AccountContextType {
  accounts: ConnectedAccount[];
  addAccount: (account: Omit<ConnectedAccount, "id">) => void;
  updateAccount: (id: string, updates: Partial<ConnectedAccount>) => void;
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

const AccountContext = createContext<AccountContextType | null>(null);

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

export function AccountProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<ConnectedAccount[]>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  });

  const [isOnboarding, setIsOnboarding] = useState(() => {
    const completed = localStorage.getItem(ONBOARDING_KEY);
    return !completed;
  });

  const [currentAccountId, setCurrentAccountId] = useState<string | null>(() => {
    return localStorage.getItem(CURRENT_ACCOUNT_KEY);
  });

  const [currentStoreId, setCurrentStoreId] = useState<string | null>(() => localStorage.getItem(CURRENT_STORE_KEY));
  useEffect(() => {
    if (currentStoreId) localStorage.setItem(CURRENT_STORE_KEY, currentStoreId);
  }, [currentStoreId]);

  // Persist accounts to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
  }, [accounts]);

  // Persist current account
  useEffect(() => {
    if (currentAccountId) {
      localStorage.setItem(CURRENT_ACCOUNT_KEY, currentAccountId);
    }
  }, [currentAccountId]);

  const addAccount = (account: Omit<ConnectedAccount, "id">) => {
    const newAccount: ConnectedAccount = {
      ...account,
      id: `acc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };
    setAccounts((prev) => [...prev, newAccount]);
    
    // Set as current if first account
    if (accounts.length === 0) {
      setCurrentAccountId(newAccount.id);
    }
  };

  const updateAccount = (id: string, updates: Partial<ConnectedAccount>) => {
    setAccounts((prev) =>
      prev.map((acc) => (acc.id === id ? { ...acc, ...updates } : acc))
    );
  };

  const removeAccount = (id: string) => {
    setAccounts((prev) => prev.filter((acc) => acc.id !== id));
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
        updateAccount,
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
