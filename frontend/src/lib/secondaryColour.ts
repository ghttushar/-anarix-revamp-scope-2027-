import { useSyncExternalStore } from "react";
import { contrast } from "@/lib/cvd/contrast";
import { hslToRgb, hslTriplet, parseColour, quantise, rgbToHsl, toHex, type RGB } from "@/lib/cvd/colour";

/**
 * Developer tool: try another secondary colour on the whole app (Preferences › Developer, or its button on the action
 * island). "Secondary" is the light tint behind table heads, fields, hover, selection and soft marks, not the
 * `--secondary` token (a dark ink).
 * Light mode uses the picked colour exactly; hover and lines are worked out from it. Dark mode keeps its own lightness
 * steps and takes the hue. It is one <style> tag, so "Default" removes it and the app is exactly as designed.
 * High contrast and the colour vision modes own their colours, so it waits while one of them is on.
 */
/** The designed periwinkle, then ten relatives of it: paler, greyer, deeper, bluer or more violet. No other hues. */
export const SECONDARY_OPTIONS = [
  { id: "default", label: "Periwinkle", hex: "#E7EBFA" },
  { id: "frost", label: "Frost", hex: "#F2F5FE" },
  { id: "pearl", label: "Pearl", hex: "#ECEEF4" },
  { id: "powder", label: "Powder", hex: "#DDE9FB" },
  { id: "cornflower", label: "Cornflower", hex: "#D0DFFD" },
  { id: "bluebell", label: "Bluebell", hex: "#D6DBFE" },
  { id: "wisteria", label: "Wisteria", hex: "#E0DCFC" },
  { id: "heather", label: "Heather", hex: "#EEEBFD" },
  { id: "dusk", label: "Dusk", hex: "#DBD9EA" },
  { id: "slate", label: "Slate", hex: "#D8DCE7" },
  { id: "steel", label: "Steel", hex: "#D2DEEC" },
] as const;
export type SecondaryId = (typeof SECONDARY_OPTIONS)[number]["id"] | "custom";

interface State {
  id: SecondaryId;
  /** The last colour typed or picked, kept while another option is on. */
  custom: string | null;
  /** The button on the action island: on in a development build, off elsewhere, until switched. */
  onIsland: boolean;
}

const KEY = "anx:secondary-colour";
const ISLAND_KEY = "anx:secondary-colour-island";
const STYLE_ID = "secondary-colour";

/** "#abc", "abc" or "#AABBCC" as "#AABBCC"; null when it isn't a colour yet. */
export function readHex(input: string): string | null {
  const v = input.trim().replace(/^#/, "");
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return null;
  const c = parseColour(`#${v}`);
  return c && toHex([c[0], c[1], c[2]]);
}
const rgb = (hex: string) => (parseColour(hex) as number[]).slice(0, 3) as RGB;

/** The colours one secondary turns into. */
export function secondaryTokens(hex: string) {
  const base = rgb(hex);
  const [h, s, l] = rgbToHsl(base);
  const halfway = quantise(base.map((v) => (v + 1) / 2) as RGB);
  const line = hslToRgb(h, s, Math.max(0.12, l - 0.123));
  // How colourful it is next to the default, so a grey stays grey in the dark and a strong colour isn't garish.
  const amount = Math.min(1.5, (Math.max(...base) - Math.min(...base)) / (19 / 255));
  // A deeper colour stands out more from the page in light mode, so it is a step lighter in the dark, and a tint a step darker.
  const step = Math.max(-4, Math.min(7, ((1 - l) / 0.057 - 1) * 6));
  const dark = (sat: number, light: number) => `${Math.round(h)} ${Math.round(sat * amount)}% ${Math.round(light * 10) / 10}%`;
  return {
    light: { fill: hslTriplet(base), hover: hslTriplet(halfway), line: hslTriplet(line) },
    dark: { fill: dark(28, 22 + step), hover: dark(18, 17 + step * 0.5), tint: dark(30, 18 + step * 0.7), quiet: dark(16, 16 + step * 0.6), line: dark(25, 36 + step) },
  };
}

const block = (scope: string, tokens: Record<string, string>) => {
  const own = `html${scope}:not([data-colour-mode]):not([data-contrast])`;
  return `${own}, ${own} [data-kit="pro"] {${Object.entries(tokens).map(([k, v]) => `--${k}:${v} !important`).join(";")}}`;
};
const spread = (names: string[], value: string) => Object.fromEntries(names.map((n) => [n, value]));

/** Soft marks are written as a pale primary (bg-primary/10): they follow the secondary while one is picked. */
const on = "html:not([data-colour-mode]):not([data-contrast])";
const each = (steps: number[], cls: (n: number) => string) => steps.map((n) => `${on} ${cls(n)}`).join(",");
const WASHES = `
${each([5, 10, 15, 20], (n) => `[class~="bg-primary/${n}"]`)}, ${on} [class~="bg-primary/[0.08]"] {background-color:hsl(var(--wash))}
${each([5, 10, 15, 20], (n) => `[class~="hover:bg-primary/${n}"]:hover`)},
${each([10], (n) => `.group:hover [class~="group-hover:bg-primary/${n}"]`)},
${each([15], (n) => `[class~="data-[state=open]:bg-primary/${n}"][data-state="open"]`)} {background-color:hsl(var(--wash-strong))}`;

export function secondaryCss(hex: string): string {
  const { light, dark } = secondaryTokens(hex);
  return [
    block(":not(.dark)", {
      ...spread(["selected", "muted", "table-head", "field", "track", "tint", "primary-tint"], light.fill),
      ...spread(["hover", "sidebar-accent"], light.hover),
      "secondary-line": light.line,
      "row-hover": `${light.line} / 0.22`,
      wash: `${light.line} / 0.35`,
      "wash-strong": `${light.line} / 0.55`,
    }),
    block(".dark", {
      selected: dark.fill,
      ...spread(["hover", "sidebar-accent"], dark.hover),
      ...spread(["tint", "primary-tint"], dark.tint),
      ...spread(["table-head", "field", "track"], dark.quiet),
      "secondary-line": dark.line,
      "row-hover": `${dark.line} / 0.25`,
      wash: `${dark.line} / 0.45`,
      "wash-strong": `${dark.line} / 0.7`,
    }),
    WASHES,
  ].join("\n");
}

/* ---- Readability (light mode, where the colour is used exactly) ---- */

const GREY_TEXT = rgb("#5F5F69"); // --muted-foreground, the lightest text that sits on it
export const secondaryContrast = (hex: string) => contrast(GREY_TEXT, rgb(hex));
/** The same colour, mixed with white just until grey text reads on it. */
export function readableTint(hex: string): string {
  const c = rgb(hex);
  for (let i = 0; i <= 100; i++) {
    const next = toHex(c.map((v) => v + (1 - v) * (i / 100)) as RGB);
    if (secondaryContrast(next) >= 4.5) return next;
  }
  return "#FFFFFF";
}

/* ---- The setting ---- */

function load(): State {
  let id: SecondaryId = "default";
  let custom: string | null = null;
  let onIsland: boolean = import.meta.env.DEV;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { id?: string; custom?: string };
    custom = readHex(saved.custom ?? "");
    if (saved.id === "custom" ? custom : SECONDARY_OPTIONS.some((o) => o.id === saved.id)) id = saved.id as SecondaryId;
    const island = localStorage.getItem(ISLAND_KEY);
    if (island) onIsland = island === "on";
  } catch {
    /* storage blocked or unreadable: the default */
  }
  return { id, custom, onIsland };
}

let state = load();
const listeners = new Set<() => void>();

export const secondaryHex = (s: Pick<State, "id" | "custom">): string =>
  (s.id === "custom" ? s.custom : SECONDARY_OPTIONS.find((o) => o.id === s.id)?.hex) ?? SECONDARY_OPTIONS[0].hex;

function apply() {
  let style = document.getElementById(STYLE_ID);
  if (state.id === "default") {
    style?.remove();
    return;
  }
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = secondaryCss(secondaryHex(state));
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  apply();
  listeners.forEach((l) => l());
}

export function installSecondaryColour() {
  apply();
  // another tab changed it
  window.addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === ISLAND_KEY) set(load());
  });
}

export function setSecondary(id: SecondaryId, custom: string | null = state.custom) {
  try {
    if (id === "default" && !custom) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ id, custom }));
  } catch {
    /* storage blocked: still applies for this page */
  }
  set({ id, custom });
}

export function setSecondaryOnIsland(onIsland: boolean) {
  try {
    localStorage.setItem(ISLAND_KEY, onIsland ? "on" : "off");
  } catch {
    /* storage blocked: still applies for this page */
  }
  set({ onIsland });
}

export const useSecondary = (): State =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
    () => state,
  );
