/**
 * Stale screens hide their scrollbars. After 2 seconds with no mouse, wheel, touch or key input, <html> gets
 * data-idle and every scrollbar turns transparent (index.css). Any input fades them back in. The bars keep
 * their space, so nothing shifts when they hide or show.
 *
 * Not on the design system page: the fade restyles every element on each frame, and that page has tens of thousands.
 */
import { onDesignSystemPage } from "@/components/design-system/theme";

const IDLE_MS = 2000;

export function installIdleScrollbars() {
  if (typeof window === "undefined") return;
  const root = document.documentElement;
  let timer = 0;
  const wake = () => {
    if (root.hasAttribute("data-idle")) root.removeAttribute("data-idle");
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (!onDesignSystemPage()) root.setAttribute("data-idle", "");
    }, IDLE_MS);
  };
  for (const e of ["mousemove", "pointerdown", "wheel", "touchstart", "keydown", "scroll"]) {
    window.addEventListener(e, wake, { passive: true, capture: true });
  }
  // While the page itself scrolls (up or down, by any means), the shell's main scrollbar shows its active state.
  let scrolling = 0;
  window.addEventListener(
    "scroll",
    (e) => {
      if (!(e.target instanceof HTMLElement) || e.target.tagName !== "MAIN") return;
      root.setAttribute("data-scrolling", "");
      window.clearTimeout(scrolling);
      scrolling = window.setTimeout(() => root.removeAttribute("data-scrolling"), 700);
    },
    { passive: true, capture: true },
  );
  wake();
}
