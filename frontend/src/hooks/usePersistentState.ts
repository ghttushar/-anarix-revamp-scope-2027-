import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useSpecimen } from "@/components/design-system/specimen-context";

/**
 * useState that survives leaving and coming back (§15): search, filters, sort, tab, page. Kept in sessionStorage
 * under a per-view key, so a detail round-trip returns you to exactly what you had. Falls back to plain state if
 * storage is blocked, and on the design system page (its samples never touch what a page remembers). Values must be
 * JSON-serialisable (Sets are handled).
 */
export function usePersistentState<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const storageKey = `anx:view:${key}`;
  const sample = !!useSpecimen();
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sample ? null : sessionStorage.getItem(storageKey);
      if (raw != null) return revive(JSON.parse(raw)) as T;
    } catch {
      /* blocked or bad JSON */
    }
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (sample) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(value, replacer));
    } catch {
      /* ignore */
    }
  }, [storageKey, value, sample]);
  return [value, setValue];
}

/** Forget a view's saved state (e.g. "Reset filters"). */
export function useForgetView(key: string) {
  return useCallback(() => {
    try {
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith(`anx:view:${key}`))
        .forEach((k) => sessionStorage.removeItem(k));
    } catch {
      /* ignore */
    }
  }, [key]);
}

function replacer(_k: string, v: unknown) {
  return v instanceof Set ? { __set: Array.from(v) } : v;
}
function revive(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(revive);
  if (v && typeof v === "object") {
    if ("__set" in (v as Record<string, unknown>)) return new Set((v as { __set: unknown[] }).__set);
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, revive(x)]));
  }
  return v;
}
