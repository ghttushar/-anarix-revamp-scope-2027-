import { useSyncExternalStore } from "react";
import type { Profile } from "./matrices";

/**
 * Developer tool: the whole app as someone with a colour vision deficiency sees it (Preferences › Developer). The colour
 * modes people choose for themselves are in lib/colourMode.ts.
 * It lasts for the browser session, so nobody gets stuck in it. Applied as an SVG filter on <html>: the root is the one
 * element a filter doesn't turn into the containing block of position:fixed parts, so docks, dialogs and the island stay put.
 */
interface State {
  profile: Profile | null;
  /** "Compare with normal" is held: the filter is off for a moment. */
  lifted: boolean;
}

const KEY = "anx:cvd-profile";

function load(): State {
  try {
    const p = sessionStorage.getItem(KEY);
    if (p === "protan" || p === "deutan" || p === "tritan") return { profile: p, lifted: false };
  } catch {
    /* storage blocked: start from normal vision */
  }
  return { profile: null, lifted: false };
}

let state = load();
const listeners = new Set<() => void>();

function applyFilter() {
  const root = document.documentElement;
  if (state.profile && !state.lifted) root.style.setProperty("filter", `url(#cvd-${state.profile})`);
  else root.style.removeProperty("filter");
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  applyFilter();
  listeners.forEach((l) => l());
}

export function setProfile(profile: Profile | null) {
  try {
    if (profile) sessionStorage.setItem(KEY, profile);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* still applies for this page */
  }
  set({ profile });
}

export function liftSimulation(lifted: boolean) {
  if (state.lifted !== lifted) set({ lifted });
}

export const applyStoredSimulation = applyFilter;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useColourVision = (): State => useSyncExternalStore(subscribe, () => state, () => state);
