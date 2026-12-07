import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";

export type TrialState = "none" | "syncing" | "active" | "expired" | "paid";

const STORAGE_KEY = "anarix-trial-state";
const SYNC_DURATION_MS = 20_000;
const HOLD_KEY = "anarix-trial-hold";

interface TrialContextType {
  trial: TrialState;
  setTrial: (s: TrialState) => void;
  startSync: () => void;
  forceExpire: () => void;
  reset: () => void;
  /** Developer switches: set a state and keep it there (no auto-progress) until switched off. */
  holdState: (s: TrialState | null) => void;
}

const TrialContext = createContext<TrialContextType>({
  trial: "none",
  setTrial: () => {},
  startSync: () => {},
  forceExpire: () => {},
  reset: () => {},
  holdState: () => {},
});

export function TrialProvider({ children }: { children: ReactNode }) {
  const [trial, setState] = useState<TrialState>(() => {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return (v as TrialState) || "none";
    } catch { return "none"; }
  });

  const [held, setHeld] = useState<boolean>(() => {
    try { return localStorage.getItem(HOLD_KEY) === "1"; } catch { return false; }
  });
  const hold = (on: boolean) => {
    setHeld(on);
    try { if (on) localStorage.setItem(HOLD_KEY, "1"); else localStorage.removeItem(HOLD_KEY); } catch {}
  };

  const persist = (v: TrialState) => {
    setState(v);
    try { localStorage.setItem(STORAGE_KEY, v); } catch {}
  };

  const setTrial = useCallback((s: TrialState) => { hold(false); persist(s); }, []);
  const holdState = useCallback((s: TrialState | null) => { hold(!!s); persist(s ?? "none"); }, []);
  const reset = useCallback(() => { hold(false); persist("none"); }, []);
  const forceExpire = useCallback(() => { hold(false); persist("expired"); }, []);
  const startSync = useCallback(() => { hold(false); persist("syncing"); }, []);

  // Auto-progress: syncing -> active after SYNC_DURATION_MS, then active -> expired after another SYNC_DURATION_MS (demo).
  useEffect(() => {
    if (held) return;
    if (trial === "syncing") {
      const t = setTimeout(() => persist("active"), SYNC_DURATION_MS);
      return () => clearTimeout(t);
    }
    if (trial === "active") {
      const t = setTimeout(() => persist("expired"), SYNC_DURATION_MS);
      return () => clearTimeout(t);
    }
  }, [trial, held]);

  return (
    <TrialContext.Provider value={{ trial, setTrial, startSync, forceExpire, reset, holdState }}>
      {children}
    </TrialContext.Provider>
  );
}

export function useTrial() {
  return useContext(TrialContext);
}
