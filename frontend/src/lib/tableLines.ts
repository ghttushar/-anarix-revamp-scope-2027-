import { useSyncExternalStore } from "react";

/**
 * Preferences › General: vertical lines between table columns, in every table. Off by default (row lines only).
 * Stored per browser; applied as <html data-table-lines="on"> (the end of index.css does the rest).
 */
const KEY = "anx:table-lines";
const listeners = new Set<() => void>();

const read = (): boolean => {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
};
let current = read();

function apply(on: boolean) {
  if (on) document.documentElement.setAttribute("data-table-lines", "on");
  else document.documentElement.removeAttribute("data-table-lines");
}

export function installTableLines() {
  apply(current);
}

export function setTableLines(on: boolean) {
  current = on;
  try {
    if (on) localStorage.setItem(KEY, "on");
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: still applies for this page */
  }
  apply(on);
  listeners.forEach((l) => l());
}

export function useTableLines(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => false,
  );
}
