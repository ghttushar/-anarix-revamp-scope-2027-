import { useSyncExternalStore } from "react";

/**
 * Preferences › General: the app's colours for the person's eyes. High contrast, and patterns, markers and shapes on
 * charts and statuses, each work with every mode. Kept per browser, applied before the first paint by the script in index.html.
 * Each vision mode is a whole theme (page, cards, nav, logo, Ann, buttons, statuses, charts).
 * The colours are <html data-colour-mode data-contrast> blocks in styles/colour-modes.css; Standard has no attribute.
 */
export type ColourMode = "standard" | "protan" | "deutan" | "tritan";
export const COLOUR_MODES: { id: ColourMode; label: string; hint: string }[] = [
  { id: "standard", label: "Standard", hint: "The colours Anarix is designed in." },
  { id: "protan", label: "Protanopia", hint: "For red-blind vision. A blue and amber app; gains are blue, losses are orange." },
  { id: "deutan", label: "Deuteranopia", hint: "For green-blind vision. A sand and violet app; gains are blue, losses are orange." },
  { id: "tritan", label: "Tritanopia", hint: "For blue-blind vision. A teal and rose app; gains stay green, losses stay red." },
];

const MODE_KEY = "anx:colour-mode";
const CONTRAST_KEY = "anx:contrast";
const PATTERNS_KEY = "anx:patterns";

interface State {
  mode: ColourMode;
  highContrast: boolean;
  /** Null until the person sets it: then it follows the mode (on for the colour vision modes). */
  patterns: boolean | null;
}
const get = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const put = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked: still applies for this page */
  }
};

function load(): State {
  const mode = COLOUR_MODES.find((m) => m.id === get(MODE_KEY))?.id ?? "standard";
  const p = get(PATTERNS_KEY);
  return { mode, highContrast: get(CONTRAST_KEY) === "high", patterns: p === "on" ? true : p === "off" ? false : null };
}

let state = load();
const listeners = new Set<() => void>();

function apply() {
  const root = document.documentElement;
  if (state.mode === "standard") root.removeAttribute("data-colour-mode");
  else root.setAttribute("data-colour-mode", state.mode);
  if (state.highContrast) root.setAttribute("data-contrast", "high");
  else root.removeAttribute("data-contrast");
}
function set(next: Partial<State>) {
  state = { ...state, ...next };
  apply();
  listeners.forEach((l) => l());
}

export const installColourMode = apply;
export function setColourMode(mode: ColourMode) {
  put(MODE_KEY, mode === "standard" ? null : mode);
  set({ mode });
}
export function setHighContrast(on: boolean) {
  put(CONTRAST_KEY, on ? "high" : null);
  set({ highContrast: on });
}
export function setPatterns(on: boolean) {
  put(PATTERNS_KEY, on ? "on" : "off");
  set({ patterns: on });
}

export const patternsOn = (s: State) => s.patterns ?? s.mode !== "standard";

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useColourMode = (): ColourMode => useSyncExternalStore(subscribe, () => state.mode, () => "standard");
export const useHighContrast = (): boolean => useSyncExternalStore(subscribe, () => state.highContrast, () => false);
/** Whether charts and statuses should carry patterns, markers and shapes right now. */
export const usePatterns = (): boolean => useSyncExternalStore(subscribe, () => patternsOn(state), () => false);
