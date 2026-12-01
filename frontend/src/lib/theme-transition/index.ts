/**
 * The light/dark switch, run as a wave: the new theme spreads out from the action island in a smooth circle with a
 * soft, feathered front (a radial mask on the view transition's new snapshot), over the untouched old one. Quick —
 * about half a second — and always centred on the island when it's on screen, whichever control flipped it.
 *
 * Rules it follows:
 *  1. Know the setting first: index.html applies the saved theme before the first paint.
 *  2. Fade in, don't flash: one eased reveal; every element's own colour transition is frozen for the swap, so
 *     nothing fades separately ("white, then dark").
 *  3. Match every screen: the whole document (dialogs, popovers, toasts) is one snapshot.
 *  4. Night stays night: the choice is persisted by ThemeContext.
 */

export interface ThemeOrigin {
  x: number;
  y: number;
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => ViewTransitionHandle;
};

interface ViewTransitionHandle {
  finished: Promise<void>;
  ready: Promise<void>;
  skipTransition: () => void;
}

type PropertyCSS = typeof CSS & {
  registerProperty?: (def: { name: string; syntax: string; inherits: boolean; initialValue: string }) => void;
};

const DURATION_MS = 560;

let current: ViewTransitionHandle | null = null;
let registered: boolean | null = null;

/** The wave radius has to be a typed property to animate inside a gradient; where that's missing, clip-path is used. */
function canWave() {
  if (registered !== null) return registered;
  const css = CSS as PropertyCSS;
  if (!css.registerProperty) return (registered = false);
  try {
    css.registerProperty({ name: "--wave-r", syntax: "<length>", inherits: true, initialValue: "0px" });
  } catch {
    /* already registered (HMR) */
  }
  return (registered = true);
}

/** The click point of a toggle; for a keyboard press (no pointer position), the centre of the control. */
export function originFromEvent(e?: { clientX?: number; clientY?: number; currentTarget?: EventTarget | null } | null): ThemeOrigin | undefined {
  if (!e) return undefined;
  if (e.clientX || e.clientY) return { x: e.clientX ?? 0, y: e.clientY ?? 0 };
  const el = e.currentTarget as Element | null;
  if (el && "getBoundingClientRect" in el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return undefined;
}

/** The action island is the epicentre whenever it's on screen. */
function islandOrigin(): ThemeOrigin | undefined {
  const r = document.querySelector<HTMLElement>("[data-island]")?.getBoundingClientRect();
  if (!r || r.width === 0 || r.bottom < 0 || r.top > window.innerHeight) return undefined;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Freeze every element's own transitions while the new state is captured, then release them. */
function freezeTransitions(root: HTMLElement) {
  root.classList.add("theme-switching");
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
}

/**
 * Swap the theme inside `apply` (synchronously: class on <html> + flushed React state) and animate the switch.
 */
export async function runThemeTransition(apply: () => void, origin?: ThemeOrigin): Promise<void> {
  const root = document.documentElement;
  const doc = document as ViewTransitionDoc;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!doc.startViewTransition) {
    freezeTransitions(root);
    apply();
    return;
  }

  const o = islandOrigin() ?? origin ?? { x: window.innerWidth - 24, y: 24 };
  const mode = reduce ? "fade" : canWave() ? "wave" : "circle";
  // reach the farthest corner, plus the feather, so the edge never stops on screen
  const r = Math.ceil(Math.hypot(Math.max(o.x, window.innerWidth - o.x), Math.max(o.y, window.innerHeight - o.y))) + 40;

  root.style.setProperty("--wave-x", `${Math.round(o.x)}px`);
  root.style.setProperty("--wave-y", `${Math.round(o.y)}px`);
  root.style.setProperty("--wave-end", `${r}px`);
  root.setAttribute("data-theme-wave", mode);

  // A second switch while one is running: jump the first to its end, then run the new one.
  current?.skipTransition();

  const t = doc.startViewTransition(() => {
    freezeTransitions(root);
    apply();
  });
  current = t;
  const safety = window.setTimeout(() => t.skipTransition(), DURATION_MS + 600);
  try {
    await t.finished;
  } catch {
    /* skipped or aborted: the theme is applied either way */
  } finally {
    window.clearTimeout(safety);
    if (current === t) {
      current = null;
      root.removeAttribute("data-theme-wave");
    }
  }
}

export const THEME_TRANSITION_MS = DURATION_MS;
