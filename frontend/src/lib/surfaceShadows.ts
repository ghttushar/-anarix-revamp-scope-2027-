import { useSyncExternalStore } from "react";

/**
 * Developer preference: shadows on the page's own surfaces (table frames, chart cards, KPI cards, section cards).
 * Off flattens only those; menus, popovers, dialogs, toasts and the action island keep their shadows in both modes.
 * Stored per browser; applied as <html data-surface-shadows="off"> (index.css does the rest).
 */
const KEY = "anx:surface-shadows";
const listeners = new Set<() => void>();

const read = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};

function apply(on: boolean) {
  if (on) document.documentElement.removeAttribute("data-surface-shadows");
  else document.documentElement.setAttribute("data-surface-shadows", "off");
}

export function installSurfaceShadows() {
  apply(read());
}

export function setSurfaceShadows(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {
    /* private mode: still applies for this page */
  }
  apply(on);
  listeners.forEach((l) => l());
}

export function useSurfaceShadows(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => true,
  );
}
