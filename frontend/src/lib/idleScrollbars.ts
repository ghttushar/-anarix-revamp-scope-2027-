/**
 * Stale screens hide their scrollbars. After 5 seconds with no mouse, wheel, touch or key input, <html> gets
 * data-idle and every scrollbar turns transparent (index.css). Any input brings them back at once. The bars keep
 * their space, so nothing shifts when they hide or show.
 */
const IDLE_MS = 5000;

export function installIdleScrollbars() {
  if (typeof window === "undefined") return;
  const root = document.documentElement;
  let timer = 0;
  const wake = () => {
    if (root.hasAttribute("data-idle")) root.removeAttribute("data-idle");
    window.clearTimeout(timer);
    timer = window.setTimeout(() => root.setAttribute("data-idle", ""), IDLE_MS);
  };
  for (const e of ["mousemove", "pointerdown", "wheel", "touchstart", "keydown"]) {
    window.addEventListener(e, wake, { passive: true, capture: true });
  }
  wake();
}
