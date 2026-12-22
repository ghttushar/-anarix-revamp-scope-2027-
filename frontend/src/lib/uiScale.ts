import { useSyncExternalStore } from "react";

/**
 * Interface size: the whole app (text, numbers, icons, buttons, sidebar, tables, charts) drawn smaller or larger, the way
 * the browser's own zoom does it. Set in Preferences › General, kept per browser, applied before the first paint by the
 * script in index.html.
 *
 * It is CSS `zoom` on <html>, because sizes here are px as much as rem: nothing else reaches all of them. Zoom leaves
 * two measuring systems in the page. Styles, offsetWidth and scrollTop stay in the app's px, while element boxes,
 * pointer positions and the window's size come back in screen px. Every menu, resizer and drag mixes the two, so
 * `install()` turns the second group into the app's px once, here, and no component has to know about the size.
 * CSS is handled by postcss.config.js (vh/vw are divided by --ui-scale) and `scaleMedia` (breakpoints).
 * At 100% nothing is installed and nothing changes.
 */
export const UI_SCALES = [80, 90, 100, 110, 120, 130] as const;
export type UiScale = (typeof UI_SCALES)[number];
export const DEFAULT_UI_SCALE: UiScale = 100;
const KEY = "anx:ui-scale";

const read = (): UiScale => {
  try {
    const v = Number(localStorage.getItem(KEY));
    return (UI_SCALES as readonly number[]).includes(v) ? (v as UiScale) : DEFAULT_UI_SCALE;
  } catch {
    return DEFAULT_UI_SCALE;
  }
};

let scale: UiScale = DEFAULT_UI_SCALE;
/** What to divide screen px by: 1 at 100%, and in browsers that already answer in the app's px. */
let z = 1;
const listeners = new Set<() => void>();

/* ---- Measuring ---- */

type Getter = (this: unknown) => number;
/** Wrap a read-only number so `when` it applies, it comes back in the app's px. */
function divide(proto: object, name: string, when?: (self: unknown) => boolean) {
  const d = Object.getOwnPropertyDescriptor(proto, name);
  if (!d?.get || !d.configurable) return;
  const get = d.get as Getter;
  Object.defineProperty(proto, name, {
    ...d,
    get(this: unknown) {
      const v = get.call(this);
      return z === 1 || (when && !when(this)) ? v : v / z;
    },
  });
}

const box = (r: DOMRect) => (z === 1 ? r : new DOMRect(r.x / z, r.y / z, r.width / z, r.height / z));

let nativeRect: ((this: Element) => DOMRect) | null = null;
function install() {
  if (nativeRect) return;
  nativeRect = Element.prototype.getBoundingClientRect;
  for (const proto of [Element.prototype, Range.prototype] as { getBoundingClientRect(): DOMRect; getClientRects(): DOMRectList }[]) {
    const { getBoundingClientRect: one, getClientRects: all } = proto;
    proto.getBoundingClientRect = function () {
      return box(one.call(this));
    };
    proto.getClientRects = function () {
      const list = all.call(this);
      if (z === 1) return list;
      const out = Array.from(list, box);
      return Object.assign(out, { item: (i: number) => out[i] ?? null }) as unknown as DOMRectList;
    };
  }
  // Events the app makes itself (isTrusted false) were given the app's px to begin with.
  const real = (e: unknown) => (e as Event).isTrusted;
  for (const k of ["clientX", "clientY", "x", "y", "pageX", "pageY", "offsetX", "offsetY", "movementX", "movementY"]) divide(MouseEvent.prototype, k, real);
  if (typeof Touch !== "undefined") for (const k of ["clientX", "clientY", "pageX", "pageY"]) divide(Touch.prototype, k);

  for (const k of ["innerWidth", "innerHeight", "scrollX", "scrollY", "pageXOffset", "pageYOffset"]) divide(window, k);
  if (typeof VisualViewport !== "undefined") for (const k of ["width", "height", "offsetLeft", "offsetTop", "pageLeft", "pageTop"]) divide(VisualViewport.prototype, k);
  // <html> itself answers for the window; every other element's own sizes are already in the app's px.
  const root = (el: unknown) => el === document.documentElement;
  for (const k of ["clientWidth", "clientHeight", "scrollWidth", "scrollHeight"]) divide(Element.prototype, k, root);

  const doc = Document.prototype;
  const { elementFromPoint, elementsFromPoint } = doc;
  doc.elementFromPoint = function (x, y) {
    return elementFromPoint.call(this, x * z, y * z);
  };
  doc.elementsFromPoint = function (x, y) {
    return elementsFromPoint.call(this, x * z, y * z);
  };

  const { matchMedia } = window;
  window.matchMedia = (q) => matchMedia.call(window, scaleQuery(q, z));

  // Styles arrive later too: each page brings its own.
  new MutationObserver(scaleMedia).observe(document.head, { childList: true, subtree: true, characterData: true });
  document.head.addEventListener("load", scaleMedia, true);
}

/** Older engines answer in the app's px already: measure a known box before deciding. */
function screenPxPerPx(wanted: number) {
  if (wanted === 1 || !nativeRect || !document.body) return wanted;
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;width:100px;height:1px";
  document.body.appendChild(probe);
  const w = nativeRect.call(probe).width;
  probe.remove();
  return Math.abs(w - 100) < 1 ? 1 : wanted;
}

/* ---- Breakpoints ---- */

/** A media query for the app at this size: larger type runs out of room sooner, as with the browser's zoom. */
export const scaleQuery = (q: string, by: number) =>
  by === 1 ? q : q.replace(/((?:width|height)[^()]*?)([\d.]+)px/g, (_, head: string, n: string) => `${head}${+(Number(n) * by).toFixed(2)}px`);

const originals = new WeakMap<CSSMediaRule, string>();
function scaleRules(rules: CSSRuleList) {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSMediaRule) {
      const own = originals.get(rule) ?? rule.media.mediaText;
      if (/(width|height)/.test(own)) {
        originals.set(rule, own);
        const next = scaleQuery(own, z);
        if (rule.media.mediaText !== next) rule.media.mediaText = next;
      }
    }
    if ("cssRules" in rule && !(rule instanceof CSSStyleRule)) scaleRules(rule.cssRules as CSSRuleList);
  }
}
function scaleMedia() {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      scaleRules(sheet.cssRules);
    } catch {
      /* another site's stylesheet can't be read */
    }
  }
}

/* ---- The setting ---- */

function apply() {
  const root = document.documentElement;
  const wanted = scale / 100;
  if (wanted !== 1) install();
  if (wanted === 1) {
    root.style.removeProperty("zoom");
    root.style.removeProperty("--ui-scale");
  } else {
    root.style.setProperty("zoom", String(wanted));
    root.style.setProperty("--ui-scale", String(wanted));
  }
  z = screenPxPerPx(wanted);
  if (nativeRect) scaleMedia();
}

export function installUiScale() {
  scale = read();
  apply();
}

export function setUiScale(next: UiScale) {
  if (next === scale) return;
  scale = next;
  try {
    if (next === DEFAULT_UI_SCALE) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(next));
  } catch {
    /* storage blocked: still applies for this page */
  }
  apply();
  listeners.forEach((l) => l());
  // whatever measured itself measures again
  window.dispatchEvent(new Event("resize"));
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useUiScale = (): UiScale => useSyncExternalStore(subscribe, () => scale, () => DEFAULT_UI_SCALE);
