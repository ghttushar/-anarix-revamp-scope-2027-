import { useSyncExternalStore } from "react";

/**
 * Developer mock states that aren't tied to a context: force every page's content into its loading or empty look.
 * Persisted, shared across components and tabs. Set from Settings › Preferences › Developer.
 */
export type PageMock = "loading" | "empty" | "partial" | "notFound";
const MOCKS: PageMock[] = ["loading", "empty", "partial", "notFound"];
const KEY = "anarix-page-mock";
const EVENT = "anarix-page-mock-changed";

export function readPageMock(): PageMock | null {
  try {
    const v = localStorage.getItem(KEY);
    return MOCKS.includes(v as PageMock) ? (v as PageMock) : null;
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
  return useSyncExternalStore(subscribe, readPageMock, () => null);
}

/*
  Boot loading: every full page load (a refresh, a first visit) plays the loading state for a moment, then the data
  "lands" and rises in. It isn't stored, so the Developer switch above stays as the user left it.
*/
export const BOOT_MS = 2400;
let booting = typeof window !== "undefined";
let bootTimer = 0;
const endBoot = () => {
  if (!booting) return;
  booting = false;
  window.dispatchEvent(new Event(EVENT));
};
// safety net: never longer than this, even if no page ever mounts
if (booting) window.setTimeout(endBoot, 10000);

/** Called when the content area first mounts: the boot plays for BOOT_MS from the moment the page is on screen. */
export function startBoot() {
  if (!booting || bootTimer) return;
  bootTimer = window.setTimeout(endBoot, BOOT_MS);
}

/** True while the boot-time loading is still playing. */
export function isBooting() {
  return booting;
}

/** What the pages should actually show: the stored mock, or "loading" during the boot. */
export function readEffectivePageMock(): PageMock | null {
  return readPageMock() ?? (booting ? "loading" : null);
}

export function useEffectivePageMock(): PageMock | null {
  return useSyncExternalStore(subscribe, readEffectivePageMock, () => null);
}
