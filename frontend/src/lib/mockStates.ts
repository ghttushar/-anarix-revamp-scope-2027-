import { useSyncExternalStore } from "react";

/**
 * Developer mock states that aren't tied to a context: force every page's content into its loading or empty look.
 * Persisted, shared across components and tabs. Set from Settings › Preferences › Developer.
 */
export type PageMock = "loading" | "empty";
const KEY = "anarix-page-mock";
const EVENT = "anarix-page-mock-changed";

function read(): PageMock | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "loading" || v === "empty" ? v : null;
  } catch {
    return null;
  }
}

export function setPageMock(v: PageMock | null) {
  try {
    if (v) localStorage.setItem(KEY, v);
    else localStorage.removeItem(KEY);
  } catch { /* noop */ }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function usePageMock(): PageMock | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
