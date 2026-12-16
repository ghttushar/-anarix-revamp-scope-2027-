import { useSyncExternalStore } from "react";

/**
 * Developer preference: "Soft page". Same palette, but the page sits on a soft grey behind the cards and nav,
 * cards lose their outline (inner section dividers stay), fields and search keep a soft outline, and every
 * rounded corner is a squircle. On by default; turning it off is stored per browser ("off"). Applied as
 * <html data-soft-page> (index.css does the rest).
 */
const KEY = "anx:soft-page";
const listeners = new Set<() => void>();

const read = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};

function apply(on: boolean) {
  if (on) document.documentElement.setAttribute("data-soft-page", "");
  else document.documentElement.removeAttribute("data-soft-page");
}

export function installSoftPage() {
  try {
    localStorage.removeItem("anx:theme-preset"); // the retired Zinc preset
  } catch {
    /* ignore */
  }
  apply(read());
}

export function setSoftPage(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {
    /* private mode: still applies for this page */
  }
  apply(on);
  listeners.forEach((l) => l());
}

export function useSoftPage(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => true,
  );
}
