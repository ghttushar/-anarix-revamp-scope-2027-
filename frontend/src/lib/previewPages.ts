import { useSyncExternalStore } from "react";

/**
 * Preview pages: Geographical Data, COGS and Creative Lab are hidden for everyone until switched on in
 * Settings › Preferences › Developer. Off by default; the choice is kept on this browser.
 * Hidden means: gone from the nav and the command palette, their routes send you back to a page next door, and links
 * into them from other pages (Catalog products, the order cost breakdown, Image Studio, Aan's Creative filter) go.
 */
const KEY = "anarix:preview-pages";
const listeners = new Set<() => void>();

/** The pages this switch covers, by path prefix. */
export const PREVIEW_PAGE_URLS = ["/profitability/geo", "/catalog/cogs", "/catalog/creative-lab"];

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function setPreviewPages(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, "on");
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: nothing to keep */
  }
  listeners.forEach((l) => l());
}

export function usePreviewPages(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => false,
  );
}

/** Whether a nav url is one of the hidden preview pages (when they're off). */
export const isPreviewUrl = (url: string) => PREVIEW_PAGE_URLS.some((p) => url === p || url.startsWith(`${p}/`) || url.startsWith(`${p}?`));
